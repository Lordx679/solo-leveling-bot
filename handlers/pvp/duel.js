// -----------------------------------------------------------------------
// PvP Duel System
// Two registered hunters fight head-to-head in a canvas-rendered versus
// scene. Duels use a temporary HP/Mana pool (snapshotted at full from each
// player's real max_hp/max_mana) so a casual duel never leaves your real
// character wounded or on a death cooldown — only the winner is rewarded.
// -----------------------------------------------------------------------
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { buildContainer, SYSTEM_BLUE, SYSTEM_GOLD, REJECTION_MESSAGE, MessageFlags } from "../../utils/embeds.js";
import { EMOJIS } from "../../config/emojis.js";
import { toButtonEmoji } from "../../utils/parseEmoji.js";
import { generateDuelScene } from "../../canvas/pvpDuelRenderer.js";
import { getClass } from "../../config/classes.js";
import { getItem } from "../../config/items.js";
import { getInventoryItem, addItem } from "../../database/inventory.js";
import {
  getPlayer, isRegistered, getActiveBuffs, activateBuff,
  updateGold, grantExp, recordPvpWin, recordPvpLoss,
} from "../../database/players.js";
import { isUserInBattle, BATTLE_CONSUMABLES } from "../explore/battle.js";
import {
  getWeaponFlatBonus, rollWeaponCrit, getWeaponLifesteal, rollWeaponDodge, getWeaponRegen,
  getPassiveAtkBonus, getPassiveDmgReduction, getPassiveHpRegen,
  getSkillAtkBonus, getSkillDmgReduction, getSkillHpRegen,
  getAttackManaCost, getMinAttackManaCost, getAttackManaBonus,
} from "../explore/battle.js";

const ARENA_BACKGROUND = "city.png";
const CHALLENGE_TTL_MS = 2 * 60 * 1000; // 2 minutes to accept/decline

// ── Pending challenges ────────────────────────────────────────────────────────
// challengeId -> { challengerId, targetId, expiresAt }
const pendingChallenges = new Map();
let challengeCounter = 0;
function nextChallengeId() {
  challengeCounter += 1;
  return `${Date.now()}-${challengeCounter}`;
}
setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of pendingChallenges) if (entry.expiresAt < now) pendingChallenges.delete(id);
}, 60 * 1000);

// ── Active duels ──────────────────────────────────────────────────────────────
// duelId -> state. userToDuel maps a userId to the duel they're currently in.
const activeDuels = new Map();
const userToDuel = new Map();
let duelCounter = 0;
function nextDuelId() {
  duelCounter += 1;
  return `duel-${Date.now()}-${duelCounter}`;
}

/** Whether a user is currently busy (already dueling or mid PvE encounter). */
function isBusy(userId) {
  return userToDuel.has(userId) || isUserInBattle(userId);
}

function makeFighter(player, avatarUrl) {
  const cls = getClass(player.hunter_class);
  return {
    id: player.user_id,
    name: player.hunter_name || `Hunter ${player.user_id.slice(-4)}`,
    classId: player.hunter_class,
    className: cls?.nameEn ?? "Hunter",
    color: cls?.color ?? "#94A3B8",
    avatarUrl,
    hp: player.max_hp,
    maxHp: player.max_hp,
    mana: player.max_mana ?? 50,
    maxMana: player.max_mana ?? 50,
    defending: false,
  };
}

// ── UI builders ────────────────────────────────────────────────────────────

function challengeRow(challengeId, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`duel_challenge:accept:${challengeId}`)
      .setLabel("Accept Duel")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ACCEPT))
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`duel_challenge:decline:${challengeId}`)
      .setLabel("Decline")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_DECLINE))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
  );
}

function duelRow(duelId, disabled = false, attackDisabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`duel:attack:${duelId}`)
      .setLabel("Attack")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ATTACK))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled || attackDisabled),
    new ButtonBuilder()
      .setCustomId(`duel:defend:${duelId}`)
      .setLabel("Defend")
      .setEmoji(toButtonEmoji(EMOJIS.SHIELD))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`duel:item:${duelId}`)
      .setLabel("Use Item")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ITEM))
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`duel:forfeit:${duelId}`)
      .setLabel("Forfeit")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_EXIT))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
  );
}

function itemSelectRow(duelId, fighterId, options) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`duel_item:${duelId}:${fighterId}`)
    .setPlaceholder("Choose an item to use…")
    .addOptions(options);
  return new ActionRowBuilder().addComponents(menu);
}

function buildDuelItemOptions(userId) {
  const options = [];
  for (const itemId of BATTLE_CONSUMABLES) {
    const inv = getInventoryItem(userId, itemId);
    if (!inv || inv.quantity <= 0) continue;
    const item = getItem(itemId);
    options.push(
      new StringSelectMenuOptionBuilder()
        .setLabel(`${item.name}  (×${inv.quantity})`)
        .setDescription(item.description.slice(0, 100))
        .setValue(itemId)
        .setEmoji(toButtonEmoji(item.heal ? EMOJIS.HEAL : EMOJIS.POTION))
    );
  }
  options.push(
    new StringSelectMenuOptionBuilder()
      .setLabel("Cancel")
      .setDescription("Go back to duel actions.")
      .setValue("cancel")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_DECLINE))
  );
  return options;
}

async function duelEmbed(state, log, rows = []) {
  const [a, b] = state.fighters;
  const activeSide = state.winner ? null : (state.turn === 0 ? "left" : "right");
  const attachment = await generateDuelScene(state.background, a, b, activeSide);
  const embed = buildContainer({
    title: `${EMOJIS.SWORD} Duel: ${a.name} vs ${b.name}`,
    description: log ? log : undefined,
    image: `attachment://${attachment.name}`,
  }, rows);
  return { embed, attachment };
}

// ── Challenge flow ────────────────────────────────────────────────────────────

export async function startDuelChallenge(interaction, opponent) {
  const challengerId = interaction.user.id;
  const targetId = opponent.id;

  if (opponent.bot) {
    await interaction.reply({ content: "❌ You can't duel a bot.", ephemeral: true });
    return;
  }
  if (targetId === challengerId) {
    await interaction.reply({ content: "❌ You can't duel yourself.", ephemeral: true });
    return;
  }
  if (!isRegistered(challengerId)) {
    await interaction.reply({ content: "❌ You need to `/start` your journey before dueling.", ephemeral: true });
    return;
  }
  if (!isRegistered(targetId)) {
    await interaction.reply({ content: `❌ **${opponent.username}** hasn't registered as a hunter yet.`, ephemeral: true });
    return;
  }
  if (isBusy(challengerId)) {
    await interaction.reply({ content: "❌ You're already busy with a duel or battle.", ephemeral: true });
    return;
  }
  if (isBusy(targetId)) {
    await interaction.reply({ content: `❌ **${opponent.username}** is already busy with a duel or battle.`, ephemeral: true });
    return;
  }

  const challengeId = nextChallengeId();
  pendingChallenges.set(challengeId, {
    challengerId,
    targetId,
    expiresAt: Date.now() + CHALLENGE_TTL_MS,
  });

  const embed = buildContainer({
    title: `${EMOJIS.SWORD} Duel Challenge!`,
    description:
      `<@${challengerId}> challenges <@${targetId}> to a duel!\n\n` +
      `_This is a friendly sparring match — no real HP or items are lost, only the winner is rewarded._\n\n` +
      `<@${targetId}>, do you accept? (expires in 2 minutes)`,
    color: SYSTEM_GOLD,
  }, [challengeRow(challengeId)]);

  await interaction.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
}

export async function handleDuelChallengeButton(interaction) {
  const [, action, challengeId] = interaction.customId.split(":");
  const challenge = pendingChallenges.get(challengeId);

  if (!challenge || challenge.expiresAt < Date.now()) {
    pendingChallenges.delete(challengeId);
    await interaction.update({
      components: [buildContainer({ description: "⌛ This duel challenge has expired.", color: SYSTEM_GOLD })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  if (interaction.user.id !== challenge.targetId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  pendingChallenges.delete(challengeId);

  if (action === "decline") {
    await interaction.update({
      components: [buildContainer({ description: `❌ <@${challenge.targetId}> declined the duel.`, color: SYSTEM_GOLD })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  // Re-check busy state at accept-time (either side may have started something else meanwhile).
  if (isBusy(challenge.challengerId) || isBusy(challenge.targetId)) {
    await interaction.update({
      components: [buildContainer({ description: "❌ One of you is already busy — the duel can't start.", color: SYSTEM_GOLD })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  const playerA = getPlayer(challenge.challengerId);
  const playerB = getPlayer(challenge.targetId);
  const [userA, userB] = await Promise.all([
    interaction.client.users.fetch(challenge.challengerId),
    interaction.client.users.fetch(challenge.targetId),
  ]);

  const duelId = nextDuelId();
  const fighters = [
    makeFighter(playerA, userA.displayAvatarURL({ extension: "png", size: 128 })),
    makeFighter(playerB, userB.displayAvatarURL({ extension: "png", size: 128 })),
  ];
  const state = {
    duelId,
    fighters,
    turn: Math.random() < 0.5 ? 0 : 1,
    background: ARENA_BACKGROUND,
    winner: null,
  };
  activeDuels.set(duelId, state);
  userToDuel.set(fighters[0].id, duelId);
  userToDuel.set(fighters[1].id, duelId);

  const startPlayer = fighters[state.turn];
  const log = `A duel begins in the streets of Sanctuary City! **${startPlayer.name}** moves first.`;
  const activeFighter = getPlayer(startPlayer.id);
  const attackDisabled = (activeFighter.mana ?? 0) < getMinAttackManaCost(activeFighter);
  const { embed, attachment } = await duelEmbed(state, log, [duelRow(duelId, false, attackDisabled)]);

  await interaction.update({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
}

// ── Turn processing ───────────────────────────────────────────────────────────

function endDuel(state, winnerIdx) {
  const loserIdx = 1 - winnerIdx;
  const winner = state.fighters[winnerIdx];
  const loser = state.fighters[loserIdx];
  state.winner = winner.id;

  activeDuels.delete(state.duelId);
  userToDuel.delete(winner.id);
  userToDuel.delete(loser.id);

  const winnerPlayer = getPlayer(winner.id);
  const loserPlayer = getPlayer(loser.id);
  const avgLevel = Math.max(1, Math.round(((winnerPlayer.level || 1) + (loserPlayer.level || 1)) / 2));
  const goldReward = 20 + avgLevel * 4;
  const expReward = 15 + avgLevel * 3;

  updateGold(winner.id, goldReward);
  const { levelsGained } = grantExp(winner.id, expReward);
  recordPvpWin(winner.id);
  recordPvpLoss(loser.id);

  return { goldReward, expReward, levelsGained };
}

async function processDuelAction(interaction, duelId, actorId, action, selectedItem = null) {
  const state = activeDuels.get(duelId);
  if (!state) {
    await interaction.followUp({ content: "This duel has already ended.", ephemeral: true });
    return;
  }

  const actorIdx = state.fighters.findIndex((f) => f.id === actorId);
  const opponentIdx = 1 - actorIdx;
  const actor = state.fighters[actorIdx];
  const opponent = state.fighters[opponentIdx];
  let log = "";

  if (action === "attack") {
    const actorPlayer = getPlayer(actorId);
    const manaCost = getAttackManaCost(actorPlayer);

    if ((actor.mana ?? 0) < manaCost) {
      log = `${EMOJIS.STAT_INT} **${actor.name}** doesn't have enough Mana to Attack! Needs **${manaCost}** MP (has **${actor.mana}**).`;
      const row = duelRow(duelId, false, (actor.mana ?? 0) < getMinAttackManaCost(actorPlayer));
      const { embed, attachment } = await duelEmbed(state, log, [row]);
      await interaction.editReply({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
      return;
    }

    const buffs = getActiveBuffs(actorPlayer);
    let damage = Math.max(1, Math.round(5 + actorPlayer.str * 1.5 + Math.random() * 6));
    if (buffs.dmg) damage *= 2;

    actor.mana -= manaCost;
    const manaBonus = getAttackManaBonus(actorPlayer, manaCost, manaCost);
    damage += manaBonus;

    const { bonus: weaponFlatBonus, weapon: flatBonusWeapon } = getWeaponFlatBonus(actorPlayer);
    const passiveAtkBonus = getPassiveAtkBonus(actorPlayer, damage);
    const skillAtkBonus = getSkillAtkBonus(actorPlayer, damage);
    damage += weaponFlatBonus + passiveAtkBonus + skillAtkBonus;

    const { damage: weaponCritDamage, crit: weaponCrit, weapon: critWeapon } = rollWeaponCrit(actorPlayer, damage);
    damage = weaponCritDamage;

    log =
      `**${actor.name}** strikes for **${damage}** damage!` +
      `${buffs.dmg ? " (×2 DMG buff)" : ""}` +
      ` (-${manaCost} MP${manaBonus > 0 ? " • mana-infused" : ""})` +
      `${weaponFlatBonus > 0 ? ` (+${weaponFlatBonus} ${flatBonusWeapon.name})` : ""}` +
      `${passiveAtkBonus > 0 ? ` (+${passiveAtkBonus} Relic)` : ""}` +
      `${skillAtkBonus > 0 ? ` (+${skillAtkBonus} Skill Tree)` : ""}` +
      `${weaponCrit ? ` ${EMOJIS.SWORD} ${critWeapon.name} CRIT!` : ""}`;

    const opponentPlayer = getPlayer(opponent.id);
    const { dodged, weapon: dodgeWeapon } = rollWeaponDodge(opponentPlayer);

    if (dodged) {
      log += `\n**${opponent.name}**'s **${dodgeWeapon.name}** moves like the wind — dodged completely!`;
    } else {
      if (opponent.defending) {
        damage = Math.round(damage * 0.4);
        log += `\n**${opponent.name}** braces and absorbs most of the blow.`;
      }
      damage = Math.max(1, damage - (opponentPlayer.defense || 0));

      const passiveDmgReduced = getPassiveDmgReduction(opponentPlayer, damage);
      if (passiveDmgReduced > 0) {
        damage = Math.max(1, damage - passiveDmgReduced);
        log += ` (Relic Ward: -${passiveDmgReduced})`;
      }
      const skillDmgReduced = getSkillDmgReduction(opponentPlayer, damage);
      if (skillDmgReduced > 0) {
        damage = Math.max(1, damage - skillDmgReduced);
        log += ` (Skill Tree: -${skillDmgReduced})`;
      }

      opponent.hp = Math.max(0, opponent.hp - damage);
      opponent.defending = false;

      const { heal: lifesteal, weapon: lifestealWeapon } = getWeaponLifesteal(actorPlayer, damage);
      if (lifesteal > 0) {
        actor.hp = Math.min(actor.maxHp, actor.hp + lifesteal);
        log += `\n**${lifestealWeapon.name}** drains **${lifesteal}** HP for **${actor.name}**!`;
      }
    }
    actor.defending = false;

  } else if (action === "defend") {
    actor.defending = true;
    log = `**${actor.name}** braces for the next attack.`;

  } else if (action === "use_item" && selectedItem) {
    actor.defending = false;
    const inv = getInventoryItem(actorId, selectedItem);
    const item = getItem(selectedItem);
    if (!inv || inv.quantity <= 0) {
      log = `**${actor.name}** has no **${item.name}** left!`;
    } else {
      addItem(actorId, selectedItem, -1);
      if (item.heal) {
        actor.hp = Math.min(actor.maxHp, actor.hp + item.heal);
        actor.mana = Math.min(actor.maxMana, actor.mana + 50);
        log = `**${actor.name}** drinks a **${item.name}**, restoring **${item.heal}** HP and **50** Mana.`;
      } else if (item.buff) {
        activateBuff(actorId, item.buff, item.durationMs);
        log = `**${actor.name}** consumes a **${item.name}**! ${item.description}`;
      } else {
        log = `**${actor.name}** uses **${item.name}**.`;
      }
    }
  } else if (action === "forfeit") {
    log = `**${actor.name}** forfeits the duel!`;
    const { goldReward, expReward, levelsGained } = endDuel(state, opponentIdx);
    const { embed, attachment } = await duelEmbed(state, log, []);
    await interaction.editReply({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({
      components: [buildContainer({
        title: `${EMOJIS.TROPHY} Duel Victory!`,
        color: SYSTEM_GOLD,
        description:
          `**${opponent.name}** wins by forfeit!\n` +
          `\`\`\`yaml\nGold Gained : ${goldReward}\nEXP Gained  : ${expReward}\n\`\`\`` +
          (levelsGained > 0 ? `${EMOJIS.BTN_LEVELUP} LEVEL UP! +${levelsGained}` : ""),
      })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  // ── End-of-turn regen for the acting fighter ────────────────────────────
  if (actor.hp > 0) {
    const freshActorPlayer = getPlayer(actorId);
    const { heal: regenAmount, weapon: regenWeapon } = getWeaponRegen(freshActorPlayer);
    if (regenAmount > 0) {
      actor.hp = Math.min(actor.maxHp, actor.hp + regenAmount);
      log += `\n**${regenWeapon.name}** mends **${actor.name}**'s wounds, restoring **${regenAmount}** HP.`;
    }
    const passiveRegen = getPassiveHpRegen(freshActorPlayer);
    if (passiveRegen > 0) {
      actor.hp = Math.min(actor.maxHp, actor.hp + passiveRegen);
      log += `\n${EMOJIS.HEAL} **${actor.name}**'s relic pulses, restoring **${passiveRegen}** HP.`;
    }
    const skillRegen = getSkillHpRegen(freshActorPlayer);
    if (skillRegen > 0) {
      actor.hp = Math.min(actor.maxHp, actor.hp + skillRegen);
      log += `\n${EMOJIS.SPARKLE} **${actor.name}**'s Skill Tree restores **${skillRegen}** HP.`;
    }
  }

  // ── Win check ────────────────────────────────────────────────────────────
  if (opponent.hp <= 0) {
    const { goldReward, expReward, levelsGained } = endDuel(state, actorIdx);
    const { embed, attachment } = await duelEmbed(state, log, []);
    await interaction.editReply({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({
      components: [buildContainer({
        title: `${EMOJIS.TROPHY} Duel Victory!`,
        color: SYSTEM_GOLD,
        description:
          `**${actor.name}** defeats **${opponent.name}**!\n` +
          `\`\`\`yaml\nGold Gained : ${goldReward}\nEXP Gained  : ${expReward}\n\`\`\`` +
          (levelsGained > 0 ? `${EMOJIS.BTN_LEVELUP} LEVEL UP! +${levelsGained}` : ""),
      })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  // ── Pass the turn ────────────────────────────────────────────────────────
  state.turn = opponentIdx;
  const nextPlayer = getPlayer(opponent.id);
  const attackDisabled = (opponent.mana ?? 0) < getMinAttackManaCost(nextPlayer);
  const row = duelRow(duelId, false, attackDisabled);
  const { embed, attachment } = await duelEmbed(state, log, [row]);
  await interaction.editReply({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
}

// ── Public handlers ───────────────────────────────────────────────────────────

export async function handleDuelButton(interaction) {
  const [, action, duelId] = interaction.customId.split(":");
  const state = activeDuels.get(duelId);

  if (!state) {
    await interaction.reply({ content: "This duel has already ended.", ephemeral: true });
    return;
  }

  const participantIds = state.fighters.map((f) => f.id);
  if (!participantIds.includes(interaction.user.id)) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // Forfeit can be used any time by either participant.
  if (action !== "forfeit") {
    const currentTurnId = state.fighters[state.turn].id;
    if (interaction.user.id !== currentTurnId) {
      await interaction.reply({ content: "⌛ It's not your turn yet!", ephemeral: true });
      return;
    }
  }

  if (action === "item") {
    const options = buildDuelItemOptions(interaction.user.id);
    const { embed, attachment } = await duelEmbed(state, null, [
      duelRow(duelId, true),
      itemSelectRow(duelId, interaction.user.id, options),
    ]);
    await interaction.update({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  const { embed, attachment } = await duelEmbed(state, null, [duelRow(duelId, true)]);
  await interaction.update({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
  await processDuelAction(interaction, duelId, interaction.user.id, action);
}

export async function handleDuelItemSelect(interaction) {
  const [, duelId, fighterId] = interaction.customId.split(":");
  const state = activeDuels.get(duelId);

  if (interaction.user.id !== fighterId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  if (!state) {
    await interaction.update({ components: [duelRow(duelId, true)], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({ content: "This duel has already ended.", ephemeral: true });
    return;
  }

  const selected = interaction.values[0];

  if (selected === "cancel") {
    const { embed, attachment } = await duelEmbed(state, null, [duelRow(duelId, false)]);
    await interaction.update({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  const { embed, attachment } = await duelEmbed(state, null, [duelRow(duelId, true)]);
  await interaction.update({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
  await processDuelAction(interaction, duelId, fighterId, "use_item", selected);
}
