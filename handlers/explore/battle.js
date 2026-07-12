import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { generateGameScene, generateMonsterScene } from "../../canvas/sceneAssembler.js";
import { buildContainer, SYSTEM_BLUE, SYSTEM_RED, REJECTION_MESSAGE, MessageFlags } from "../../utils/embeds.js";
import { EMOJIS } from "../../config/emojis.js";
import { toButtonEmoji } from "../../utils/parseEmoji.js";
import { getInventoryItem, getInventory, addItem } from "../../database/inventory.js";
import { rollLoot, rollBossLoot, rollMobRelic, rollPassiveRelic } from "../../config/loot.js";
import { grantExp, updateGold, updateHp, updateMana, getPlayer, getActiveBuffs, setZone, setDeathCooldown, clearDeathCooldown } from "../../database/players.js";
import { getItem } from "../../config/items.js";
import { getRankForLevel } from "../../config/ranks.js";
import { ZONES } from "../../config/zones.js";
import { postBattleGateRow, nextMobRow, gateExploreRow } from "./gate.js";
import { getKillStreak, incrementKillStreak, resetKillStreak } from "./session.js";
import { incrementQuestProgress } from "../../database/quests.js";
import { getPlayerGuildBuffs } from "../../database/guilds.js";
import { getUnlockedPassiveEffects, isSkillUnlocked } from "../../database/skills.js";
import { getActiveSkill } from "../../config/skills.js";

// ── Relic passive helpers ────────────────────────────────────────────────────

function getRelicAdaptReduction(player, hitsTakenSoFar) {
  if (player.equipped_relic !== "mahoraga_wheel") return 0;
  const relic = getItem("mahoraga_wheel");
  return Math.min(relic.adaptStep * hitsTakenSoFar, relic.adaptMax);
}

function getArcaneBonusDamage(player, surgeMult = 1) {
  if (player.equipped_relic !== "frieren_staff") return 0;
  const relic = getItem("frieren_staff");
  return Math.round(player.int * relic.intScale * surgeMult);
}

function getStockpileBonusDamage(player, turnsSurvived) {
  if (player.equipped_relic !== "one_for_all") return 0;
  const relic = getItem("one_for_all");
  return turnsSurvived * relic.stackStep;
}

function getLifestealHeal(player, damageDealt) {
  if (player.equipped_relic !== "kubikiribocho") return 0;
  const relic = getItem("kubikiribocho");
  return Math.round(damageDealt * relic.lifestealPct);
}

function rollForesightDodge(player) {
  if (player.equipped_relic !== "sharingan") return false;
  const relic = getItem("sharingan");
  return Math.random() < relic.dodgeChance;
}

function isDomainStunTurn(player, turnsSurvived) {
  return player.equipped_relic === "domain_expansion" && turnsSurvived === 1;
}

function checkExecute(player, monsterHp, monsterMaxHp, threshold = null) {
  if (player.equipped_relic !== "death_note" && threshold === null) return false;
  if (monsterHp <= 0) return false;
  const relic = threshold !== null ? { executeThreshold: threshold } : getItem("death_note");
  return monsterHp / monsterMaxHp <= relic.executeThreshold;
}

function rollRinneganWeaken(player, forcedAmount = null) {
  if (player.equipped_relic !== "rinnegan" && forcedAmount === null) return 0;
  if (forcedAmount !== null) return forcedAmount;
  const relic = getItem("rinnegan");
  return Math.random() < relic.weakenChance ? relic.weakenAmount : 0;
}

function rollByakuganCrit(player, damage, guaranteed = false) {
  if (player.equipped_relic !== "byakugan" && !guaranteed) return { damage, crit: false };
  const relic = getItem("byakugan");
  if (guaranteed || Math.random() < relic.critChance) {
    return { damage: Math.round(damage * relic.critMultiplier), crit: true };
  }
  return { damage, crit: false };
}

function applyKamehamehaCharge(player, damage, attackNumber, forced = false) {
  if (player.equipped_relic !== "kamehameha" && !forced) return { damage, charged: false };
  const relic = getItem("kamehameha");
  if (forced || attackNumber % relic.chargeInterval === 0) {
    return { damage: Math.round(damage * relic.chargeMultiplier), charged: true };
  }
  return { damage, charged: false };
}

function rollDualStrike(player, firstHitDamage, guaranteed = false) {
  if (player.equipped_relic !== "elucidator" && !guaranteed) return 0;
  const relic = getItem("elucidator");
  if (guaranteed || Math.random() < relic.secondHitChance) {
    return Math.max(1, Math.round(firstHitDamage * relic.secondHitPct));
  }
  return 0;
}

function getTransmuteGold(player, damageDealt, fullTransmute = false) {
  if (player.equipped_relic !== "alchemist_gauntlets" && !fullTransmute) return 0;
  const relic = getItem("alchemist_gauntlets");
  const pct = fullTransmute ? 1.0 : relic.goldConvertPct;
  return Math.round(damageDealt * pct);
}

function getVanguardShield(player) {
  if (player.equipped_relic !== "titan_serum") return 0;
  const relic = getItem("titan_serum");
  return Math.round(player.max_hp * relic.shieldPct);
}

function rollBindReduction(player, guaranteed = false) {
  if (player.equipped_relic !== "adamantine_chains" && !guaranteed) return 0;
  const relic = getItem("adamantine_chains");
  if (guaranteed || Math.random() < relic.bindChance) return relic.bindReduction;
  return 0;
}

function applyExcaliburPhantasm(player, damage, isFirstAttack, forced = false) {
  if (player.equipped_relic !== "excalibur" && !forced) return { damage, phantasm: false };
  if (forced || isFirstAttack) {
    const relic = getItem("excalibur");
    return { damage: Math.round(damage * relic.firstStrikeMultiplier), phantasm: true };
  }
  return { damage, phantasm: false };
}

// ── Passive relic helpers (equipped_passive_relic slot) ──────────────────────

function getPassiveRelic(player) {
  const id = player.equipped_passive_relic;
  if (!id) return null;
  return getItem(id);
}

/** Multiplier to add to outgoing damage (atk_bonus relic). Returns 0 if none. */
export function getPassiveAtkBonus(player, baseDamage) {
  const r = getPassiveRelic(player);
  if (!r || r.passiveEffect?.type !== "atk_bonus") return 0;
  return Math.round(baseDamage * r.passiveEffect.value);
}

/** Flat damage reduction from passive relic (dmg_reduction). Returns 0 if none. */
export function getPassiveDmgReduction(player, incomingDamage) {
  const r = getPassiveRelic(player);
  if (!r || r.passiveEffect?.type !== "dmg_reduction") return 0;
  return Math.round(incomingDamage * r.passiveEffect.value);
}

/** HP to regenerate at end of turn (hp_regen). Returns 0 if none. */
export function getPassiveHpRegen(player) {
  const r = getPassiveRelic(player);
  if (!r || r.passiveEffect?.type !== "hp_regen") return 0;
  return Math.max(1, Math.round(player.max_hp * r.passiveEffect.value));
}

/** Gold bonus multiplier for kill rewards (gold_bonus). Returns 0 if none. */
function getPassiveGoldBonus(player, baseGold) {
  const r = getPassiveRelic(player);
  if (!r || r.passiveEffect?.type !== "gold_bonus") return 0;
  return Math.round(baseGold * r.passiveEffect.value);
}

/** XP bonus for kill rewards (xp_bonus). Returns 0 if none. */
function getPassiveXpBonus(player, baseXp) {
  const r = getPassiveRelic(player);
  if (!r || r.passiveEffect?.type !== "xp_bonus") return 0;
  return Math.round(baseXp * r.passiveEffect.value);
}

// ── Skill Tree passive helpers (permanent, unlocked via /skills) ────────────
// Mirrors the passive-relic helpers above but sums across every unlocked
// passive skill for the player's class instead of a single equipped item.

function sumSkillEffect(player, type) {
  return getUnlockedPassiveEffects(player)
    .filter((e) => e?.type === type)
    .reduce((sum, e) => sum + e.value, 0);
}

export function getSkillAtkBonus(player, baseDamage) {
  const pct = sumSkillEffect(player, "atk_bonus");
  return pct > 0 ? Math.round(baseDamage * pct) : 0;
}

export function getSkillDmgReduction(player, incomingDamage) {
  const pct = sumSkillEffect(player, "dmg_reduction");
  return pct > 0 ? Math.round(incomingDamage * pct) : 0;
}

export function getSkillHpRegen(player) {
  const pct = sumSkillEffect(player, "hp_regen");
  return pct > 0 ? Math.max(1, Math.round(player.max_hp * pct)) : 0;
}

function getSkillGoldBonus(player, baseGold) {
  const pct = sumSkillEffect(player, "gold_bonus");
  return pct > 0 ? Math.round(baseGold * pct) : 0;
}

function getSkillXpBonus(player, baseXp) {
  const pct = sumSkillEffect(player, "xp_bonus");
  return pct > 0 ? Math.round(baseXp * pct) : 0;
}

// ── Legendary weapon passive helpers ─────────────────────────────────────────
// Crafted class weapons live in a separate `equipped_weapon` slot, so they
// stack alongside any equipped relic rather than competing for one slot.
// All 72 legendary weapons share one of 6 generic `effect` types (read from
// the item's data in config/items.js), so a single set of helpers here
// covers every weapon instead of one function per item.

export function getEquippedWeapon(player) {
  return player.equipped_weapon ? getItem(player.equipped_weapon) : null;
}

export function getWeaponFlatBonus(player) {
  const weapon = getEquippedWeapon(player);
  if (!weapon || weapon.effect !== "flat_bonus") return { bonus: 0, weapon: null };
  const statVal = player[weapon.scaleStat] ?? 0;
  return { bonus: Math.round(statVal * weapon.scaleAmount), weapon };
}

export function rollWeaponCrit(player, damage) {
  const weapon = getEquippedWeapon(player);
  if (!weapon || weapon.effect !== "crit") return { damage, crit: false, weapon: null };
  if (Math.random() < weapon.critChance) {
    return { damage: Math.round(damage * weapon.critMultiplier), crit: true, weapon };
  }
  return { damage, crit: false, weapon: null };
}

export function getWeaponLifesteal(player, damageDealt) {
  const weapon = getEquippedWeapon(player);
  if (!weapon || weapon.effect !== "lifesteal") return { heal: 0, weapon: null };
  return { heal: Math.round(damageDealt * weapon.lifestealPct), weapon };
}

function getWeaponShield(player) {
  const weapon = getEquippedWeapon(player);
  if (!weapon || weapon.effect !== "shield") return { shield: 0, weapon: null };
  return { shield: Math.round(player.max_hp * weapon.shieldPct), weapon };
}

export function rollWeaponDodge(player) {
  const weapon = getEquippedWeapon(player);
  if (!weapon || weapon.effect !== "dodge") return { dodged: false, weapon: null };
  return { dodged: Math.random() < weapon.dodgeChance, weapon };
}

export function getWeaponRegen(player) {
  const weapon = getEquippedWeapon(player);
  if (!weapon || weapon.effect !== "regen") return { heal: 0, weapon: null };
  return { heal: Math.round(player.max_hp * weapon.regenPct), weapon };
}

// ── Relic burst definitions ──────────────────────────────────────────────────
// Each relic can be manually activated once per battle for a stronger or
// different one-time effect. The "burst" is separate from the passive.

const RELIC_BURST_DESC = {
  mahoraga_wheel:      "Force max adaptation — next hit you take is reduced by 70%.",
  frieren_staff:       "Mana Surge — your next attack gets 3× arcane bonus damage.",
  sharingan:           "Foresight Lock — the next enemy attack is completely dodged.",
  one_for_all:         "Detroit Smash — your next attack gains +100 flat bonus damage.",
  kubikiribocho:       "Blood Feast — instantly heals you for 50% of your max HP.",
  domain_expansion:    "Domain Burst — enemy is stunned and cannot act this turn.",
  death_note:          "Name Written — instantly execute if enemy is below 25% HP.",
  rinnegan:            "Six Paths Seal — permanently strip 10 from the enemy's attack.",
  byakugan:            "Weak Point — your next attack is a guaranteed critical strike.",
  kamehameha:          "Full Charge — your next attack fires a fully charged blast (×2).",
  elucidator:          "Dual Flash — your next attack automatically strikes twice.",
  alchemist_gauntlets: "Full Transmute — your next attack converts 100% of damage to Gold.",
  titan_serum:         "Shield Burst — immediately restores your Titan Serum shield to full.",
  adamantine_chains:   "Sealing Bind — the next enemy attack is guaranteed to be halved.",
  excalibur:           "Noble Phantasm — your next attack deals 3× damage.",
};

// ── Item select menu helpers ─────────────────────────────────────────────────

// IDs of inventory items usable in battle (in priority order for display).
export const BATTLE_CONSUMABLES = [
  "health_potion",
  "xp_potion",
  "luck_potion",
  "power_potion",
];

function buildItemOptions(userId, player, relicBurstUsed, skillBurstUsed) {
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

  if (player.equipped_relic && !relicBurstUsed) {
    const desc = RELIC_BURST_DESC[player.equipped_relic];
    if (desc) {
      const relic = getItem(player.equipped_relic);
      options.push(
        new StringSelectMenuOptionBuilder()
          .setLabel(`${relic.name}  [Activate]`)
          .setDescription(desc.slice(0, 100))
          .setValue("relic")
          .setEmoji(toButtonEmoji(EMOJIS.SPARKLE))
      );
    }
  }

  const activeSkill = getActiveSkill(player.hunter_class);
  if (activeSkill && !skillBurstUsed && isSkillUnlocked(player.user_id, activeSkill.id)) {
    options.push(
      new StringSelectMenuOptionBuilder()
        .setLabel(`${activeSkill.name}  [Skill]`)
        .setDescription(activeSkill.description.slice(0, 100))
        .setValue("skill")
        .setEmoji(toButtonEmoji(EMOJIS.SPARKLE))
    );
  }

  options.push(
    new StringSelectMenuOptionBuilder()
      .setLabel("Cancel")
      .setDescription("Go back to battle actions.")
      .setValue("cancel")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_DECLINE))
  );

  return options;
}

// ── UI rows ──────────────────────────────────────────────────────────────────

// Mana is now spent automatically on every Attack (no separate button/cost
// to manage). Cost scales with hunter rank; ~10-14 MP at E-Rank, growing as
// the player ranks up. Mana bonus damage scales the same way, so investing
// in a bigger mana pool (AGI) keeps paying off at higher ranks.
const RANK_MANA_MULT = { e: 1, d: 1.25, c: 1.5, b: 1.75, a: 2, s: 2.25, national: 2.5 };

function getRankManaMult(player) {
  const rank = getRankForLevel(player.level ?? 1);
  return RANK_MANA_MULT[rank.id] ?? 1;
}

/** Mana cost of a single Attack: 10-14 at E-Rank, scaling up with rank. */
export function getAttackManaCost(player) {
  const mult = getRankManaMult(player);
  const base = 10 + Math.random() * 4; // 10–14
  return Math.round(base * mult);
}

/** Cheapest a single Attack can possibly cost this rank — used to gate the button/action. */
export function getMinAttackManaCost(player) {
  return Math.round(10 * getRankManaMult(player));
}

/**
 * Bonus damage from channeling mana into the attack. Scales with INT and
 * rank the same way the cost does, and is pro-rated if the player didn't
 * have enough mana to cover the full cost (partial channel).
 */
export function getAttackManaBonus(player, manaCost, manaSpent) {
  if (manaSpent <= 0) return 0;
  const mult = getRankManaMult(player);
  const fullBonus = Math.round((player.int ?? 0) * 3 * mult);
  return Math.round(fullBonus * (manaSpent / manaCost));
}

function battleRow(ownerId, encounterId, disabled = false, player = null) {
  const attackDisabled = disabled || (player && (player.mana ?? 0) < getMinAttackManaCost(player));
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`battle:attack:${ownerId}:${encounterId}`)
      .setLabel("Attack")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ATTACK))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(attackDisabled),
    new ButtonBuilder()
      .setCustomId(`battle:defend:${ownerId}:${encounterId}`)
      .setLabel("Defend")
      .setEmoji(toButtonEmoji(EMOJIS.SHIELD))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`battle:item:${ownerId}:${encounterId}`)
      .setLabel("Use Item")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ITEM))
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled)
  );
}

function itemSelectRow(ownerId, encounterId, options) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`battle_item:${ownerId}:${encounterId}`)
    .setPlaceholder("Choose an item to use…")
    .addOptions(options);
  return new ActionRowBuilder().addComponents(menu);
}

// ── Active battle state ──────────────────────────────────────────────────────

const activeBattles = new Map();
let encounterCounter = 0;
function nextEncounterId() {
  encounterCounter += 1;
  return `${Date.now()}-${encounterCounter}`;
}

/** Whether a user is currently mid-encounter (PvE). Used by the PvP duel
 * system to block starting/accepting a duel while busy fighting a monster. */
export function isUserInBattle(userId) {
  return activeBattles.has(userId);
}

// ── Scene rendering ──────────────────────────────────────────────────────────

async function renderMonsterScene(monster, zoneBackground, { dead = false } = {}) {
  const sceneFile = dead ? monster.sceneDead : monster.sceneAlive;
  if (sceneFile) return generateMonsterScene(sceneFile);
  return generateGameScene(zoneBackground, monster.sprite);
}

// ── Battle embed ─────────────────────────────────────────────────────────────

function battleEmbed(state, log, rows = []) {
  const player   = getPlayer(state.userId);
  const streak   = getKillStreak(state.userId);
  const streakLine = streak > 0 ? `${EMOJIS.STAT_STR} Kill Streak **${streak}** (+${Math.round(streak * 7)}% scaling)` : "";
  const mana     = player.mana ?? 50;
  const maxMana  = player.max_mana ?? (50 + player.agi * 5); // mana scales with AGI
  return buildContainer({
    title: `${EMOJIS.SWORD} Encounter: ${state.monster.name}`,
    description: [
      "```yaml",
      `${state.monster.name} HP : ${Math.max(0, state.monsterHp)} / ${state.monster.hp}`,
      `Your HP           : ${player.hp} / ${player.max_hp}`,
      `Your Mana         : ${mana} / ${maxMana}`,
      "```",
      streakLine,
      log ? `\n${log}` : "",
    ].filter(l => l !== "").join("\n"),
    image: "attachment://scene.png",
  }, rows);
}

// ── startBattle ──────────────────────────────────────────────────────────────

export async function startBattle(interaction, monster, zoneBackground, zoneName = "Sanctuary City") {
  const userId      = interaction.user.id;
  const encounterId = nextEncounterId();
  const state = {
    userId,
    encounterId,
    monster,
    zoneBackground,
    zoneName,
    monsterHp:   monster.hp,
    defending:   false,
    adaptHits:   0,
    turnsSurvived: 0,
    attackCount: 0,
    weakenTotal: 0,
    shieldHp:    0,
    relicBurstUsed: false,
    skillBurstUsed: false,
    // One-shot burst flags (set by relic active use, consumed on next relevant event):
    burst: null, // see RELIC_BURST_DESC keys for what can be here
    classSkillBurst: null, // { kind, value } — set by class Skill Tree active use
  };

  const player       = getPlayer(userId);
  const vanguardShield = getVanguardShield(player);
  const { shield: weaponShield, weapon: shieldWeapon } = getWeaponShield(player);
  let openingLog = "A wild challenger appears!";
  if (vanguardShield > 0) {
    state.shieldHp += vanguardShield;
    openingLog += ` Your Titan Serum shields you for **${vanguardShield}** HP.`;
  }
  if (weaponShield > 0) {
    state.shieldHp += weaponShield;
    openingLog += ` Your **${shieldWeapon.name}** shields you for **${weaponShield}** HP.`;
  }

  activeBattles.set(userId, state);

  state.lastLog = openingLog;

  const attachment = await renderMonsterScene(monster, zoneBackground);
  const row        = battleRow(userId, encounterId, false, player);
  const embed      = battleEmbed(state, openingLog, [row]);

  await interaction.editReply({ components: [embed], files: [attachment], flags: MessageFlags.IsComponentsV2 });
}

// ── Shared turn processor ─────────────────────────────────────────────────────
// Handles attack / defend / item and the monster counter-attack.
// Called from both handleBattleButton and handleBattleItemSelect.

async function processTurn(interaction, action, ownerId, encounterId, selectedItem = null) {
  const state = activeBattles.get(ownerId);
  if (!state || state.encounterId !== encounterId) {
    await interaction.editReply({ components: [battleRow(ownerId, encounterId, true)], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({ content: "This battle has already ended.", ephemeral: true });
    return;
  }

  let log     = "";
  const player  = getPlayer(ownerId);
  const buffs   = getActiveBuffs(player);

  // ── Guild buffs ─────────────────────────────────────────────────────────────
  const guildBuffs   = getPlayerGuildBuffs(ownerId);
  const guildDmgPct  = guildBuffs.filter(b => b.type === "dmg_pct").reduce((s, b) => s + b.value, 0);
  const guildDefFlat = guildBuffs.filter(b => b.type === "defense_flat").reduce((s, b) => s + b.value, 0);
  const guildGoldPct = guildBuffs.filter(b => b.type === "gold_pct").reduce((s, b) => s + b.value, 0);
  const guildExpPct  = guildBuffs.filter(b => b.type === "exp_pct").reduce((s, b) => s + b.value, 0);

  // ── Player action ──────────────────────────────────────────────────────────
  if (action === "attack") {
    // Mana gate: you cannot Attack at all without enough mana. No turn is
    // consumed and the monster doesn't get a free hit — the player just
    // has to Defend, use an item, or wait for mana to regenerate.
    const manaCost = getAttackManaCost(player);
    if ((player.mana ?? 0) < manaCost) {
      log += `${EMOJIS.STAT_INT} Not enough Mana to Attack! You need **${manaCost}** MP (have **${player.mana ?? 0}**).\n`;
      state.lastLog = log;
      const gatedRow = battleRow(ownerId, encounterId, false, player);
      await interaction.editReply({ components: [battleEmbed(state, log, [gatedRow])], flags: MessageFlags.IsComponentsV2 });
      return;
    }

    state.attackCount += 1;
    const isFirstAttack = state.attackCount === 1;

    // Burst: surge multiplier for arcane (frieren_staff burst)
    const surgeMult = state.burst === "arcaneSurge" ? 3 : 1;

    let damage = Math.max(1, Math.round(5 + player.str * 1.5 + Math.random() * 6));
    if (buffs.dmg) damage *= 2;
    if (guildDmgPct > 0) damage = Math.round(damage * (1 + guildDmgPct));

    // Mana: every attack channels a bit of mana automatically (no separate
    // button). Cost scales with rank; damage bonus scales with INT + rank.
    const manaSpent = manaCost;
    const manaBonus = getAttackManaBonus(player, manaCost, manaSpent);
    updateMana(ownerId, -manaSpent);
    damage += manaBonus;

    const arcaneBonus    = getArcaneBonusDamage(player, surgeMult);
    const stockpileBonus = getStockpileBonusDamage(player, state.turnsSurvived);
    const { bonus: weaponFlatBonus, weapon: flatBonusWeapon } = getWeaponFlatBonus(player);
    const passiveAtkBonus = getPassiveAtkBonus(player, damage);
    const skillAtkBonus   = getSkillAtkBonus(player, damage);

    // Burst: flat smash bonus (one_for_all burst)
    const smashBonus = state.burst === "smash" ? 100 : 0;

    // Class Skill Tree active (tier 3): flat_bonus / int_scaled_bonus kinds.
    let classSkillFlatBonus = 0;
    let skillName = null;
    if (state.classSkillBurst?.kind === "flat_bonus") {
      classSkillFlatBonus = state.classSkillBurst.value;
      skillName = state.classSkillBurst.name;
    } else if (state.classSkillBurst?.kind === "int_scaled_bonus") {
      classSkillFlatBonus = Math.round(player.int * state.classSkillBurst.value);
      skillName = state.classSkillBurst.name;
    }

    damage += arcaneBonus + stockpileBonus + smashBonus + weaponFlatBonus + passiveAtkBonus + skillAtkBonus + classSkillFlatBonus;

    // Class Skill Tree active: guaranteed_crit kind (multiplies total damage so far).
    let skillCrit = false;
    if (state.classSkillBurst?.kind === "guaranteed_crit") {
      damage = Math.round(damage * state.classSkillBurst.value);
      skillCrit = true;
      skillName = state.classSkillBurst.name;
    }

    // Burst: guaranteed crit (byakugan burst)
    const guaranteedCrit = state.burst === "crit";
    const { damage: critDamage, crit } = rollByakuganCrit(player, damage, guaranteedCrit);
    damage = critDamage;

    // Legendary weapon: crit-type weapon
    const { damage: weaponCritDamage, crit: weaponCrit, weapon: critWeapon } = rollWeaponCrit(player, damage);
    damage = weaponCritDamage;

    // Burst: guaranteed charge (kamehameha burst)
    const guaranteedCharge = state.burst === "charge";
    const { damage: chargedDamage, charged } = applyKamehamehaCharge(player, damage, state.attackCount, guaranteedCharge);
    damage = chargedDamage;

    // Burst: guaranteed phantasm (excalibur burst)
    const guaranteedPhantasm = state.burst === "phantasm";
    const { damage: phantasmDamage, phantasm } = applyExcaliburPhantasm(player, damage, isFirstAttack, guaranteedPhantasm);
    damage = phantasmDamage;

    state.monsterHp -= damage;
    state.defending = false;

    log +=
      `You strike for **${damage}** damage!` +
      `${buffs.dmg ? " (x2 DMG buff)" : ""}` +
      `${manaSpent > 0 ? ` (-${manaSpent} MP${manaBonus > 0 ? ` • ${EMOJIS.STAT_INT} mana-infused strike` : ""})` : ""}` +
      `${arcaneBonus > 0 ? ` (+${arcaneBonus} ${surgeMult > 1 ? EMOJIS.STAT_INT + " Mana Surge" : "Frieren's Staff"})` : ""}` +
      `${stockpileBonus > 0 ? ` (+${stockpileBonus} One For All)` : ""}` +
      `${weaponFlatBonus > 0 ? ` (+${weaponFlatBonus} ${flatBonusWeapon.name})` : ""}` +
      `${passiveAtkBonus > 0 ? ` (+${passiveAtkBonus} War Brand)` : ""}` +
      `${skillAtkBonus > 0 ? ` (+${skillAtkBonus} Skill Tree)` : ""}` +
      `${classSkillFlatBonus > 0 ? ` (+${classSkillFlatBonus} ${EMOJIS.SPARKLE} ${skillName})` : ""}` +
      `${skillCrit ? ` ${EMOJIS.SPARKLE} ${skillName} CRIT!` : ""}` +
      `${smashBonus > 0 ? ` ${EMOJIS.BTN_ATTACK} Detroit Smash!` : ""}` +
      `${crit ? ` ${EMOJIS.BTN_ATTACK} ${guaranteedCrit ? "Byakugan Burst" : "Byakugan"} CRIT!` : ""}` +
      `${weaponCrit ? ` ${EMOJIS.SWORD} ${critWeapon.name} CRIT!` : ""}` +
      `${charged ? ` ${EMOJIS.BTN_ATTACK} ${guaranteedCharge ? "Kamehameha Burst" : "Kamehameha"} fully charged!` : ""}` +
      `${phantasm ? ` ${EMOJIS.SWORD} ${guaranteedPhantasm ? "Excalibur Burst:" : "Excalibur:"} Noble Phantasm!` : ""}` +
      "\n";

    // Burst: guaranteed dual strike (elucidator burst)
    const guaranteedDual = state.burst === "dual";
    const dualDamage = rollDualStrike(player, damage, guaranteedDual);
    if (dualDamage > 0) {
      state.monsterHp -= dualDamage;
      log += `Elucidator ${guaranteedDual ? "Burst" : "flashes"} for **${dualDamage}** bonus damage!\n`;
      damage += dualDamage;
    }

    // Class Skill Tree active: dual_strike kind (auto second hit).
    if (state.classSkillBurst?.kind === "dual_strike") {
      const skillDualDamage = Math.max(1, Math.round(damage * state.classSkillBurst.value));
      state.monsterHp -= skillDualDamage;
      log += `${EMOJIS.SPARKLE} **${state.classSkillBurst.name}** strikes again for **${skillDualDamage}** bonus damage!\n`;
      damage += skillDualDamage;
    }

    // Consume the class Skill Tree active burst — it only affects one attack.
    if (state.classSkillBurst) state.classSkillBurst = null;

    const lifesteal = getLifestealHeal(player, damage);
    if (lifesteal > 0) {
      updateHp(ownerId, lifesteal);
      log += `Kubikiribōchō drinks deep, healing you for **${lifesteal}** HP!\n`;
    }

    const { heal: weaponLifesteal, weapon: lifestealWeapon } = getWeaponLifesteal(player, damage);
    if (weaponLifesteal > 0) {
      updateHp(ownerId, weaponLifesteal);
      log += `${lifestealWeapon.name} drinks deep, healing you for **${weaponLifesteal}** HP!\n`;
    }

    // Burst: full transmute (alchemist_gauntlets burst)
    const fullTransmute = state.burst === "transmuteFull";
    const transmuteGold = getTransmuteGold(player, damage, fullTransmute);
    if (transmuteGold > 0) {
      updateGold(ownerId, transmuteGold);
      log += `Alchemist's Gauntlets ${fullTransmute ? "Burst" : "transmute"} the blow into **+${transmuteGold}** Gold!\n`;
    }

    // Death Note passive execute
    if (checkExecute(player, state.monsterHp, state.monster.hp)) {
      log += `Death Note claims **${state.monster.name}**'s name — executed instantly!\n`;
      state.monsterHp = 0;
    }

    // Consume attack-phase burst flag
    if (["arcaneSurge", "smash", "crit", "charge", "phantasm", "dual", "transmuteFull"].includes(state.burst)) {
      state.burst = null;
    }

  } else if (action === "defend") {
    state.defending = true;
    log += `You brace yourself, reducing incoming damage.\n`;

  } else if (action === "use_item" && selectedItem) {
    state.defending = false;

    if (selectedItem === "relic") {
      // ── Relic burst activation ────────────────────────────────────────────
      const relicId = player.equipped_relic;
      state.relicBurstUsed = true;

      switch (relicId) {
        case "mahoraga_wheel":
          state.burst = "maxAdapt";
          log += `${EMOJIS.STATS} **Mahoraga's Wheel Burst** — Maximum adaptation engaged. Next hit reduced by 70%.\n`;
          break;
        case "frieren_staff":
          state.burst = "arcaneSurge";
          log += `${EMOJIS.SPARKLE} **Mana Surge** — Arcane power surges. Next attack hits with 3× arcane force.\n`;
          break;
        case "sharingan":
          state.burst = "dodge";
          log += `${EMOJIS.BTN_AGENT} **Foresight Lock** — You read the next strike before it happens.\n`;
          break;
        case "one_for_all":
          state.burst = "smash";
          log += `${EMOJIS.BTN_ATTACK} **Detroit Smash** — Next attack channels 100 bonus damage.\n`;
          break;
        case "kubikiribocho": {
          const healAmt = Math.round(player.max_hp * 0.5);
          updateHp(ownerId, healAmt);
          log += `${EMOJIS.BTN_ATTACK} **Blood Feast** — Kubikiribōchō feasts, restoring **${healAmt}** HP!\n`;
          break;
        }
        case "domain_expansion":
          state.burst = "stunNow";
          log += `${EMOJIS.BTN_GATE} **Domain Burst** — Unlimited Void expands — ${state.monster.name} is stunned!\n`;
          break;
        case "death_note": {
          if (checkExecute(player, state.monsterHp, state.monster.hp, 0.25)) {
            log += `${EMOJIS.BTN_ACCEPT_DEATH} **Name Written** — ${state.monster.name}'s name is written. Executed!\n`;
            state.monsterHp = 0;
          } else {
            const pct = Math.round((state.monsterHp / state.monster.hp) * 100);
            log += `${EMOJIS.BTN_ACCEPT_DEATH} **Death Note** — ${state.monster.name} is at **${pct}%** HP — not below 25% yet.\n`;
          }
          break;
        }
        case "rinnegan": {
          const strip = 10;
          state.monster.minDmg = Math.max(1, state.monster.minDmg - strip);
          state.monster.maxDmg = Math.max(state.monster.minDmg, state.monster.maxDmg - strip);
          state.weakenTotal += strip;
          log += `${EMOJIS.BTN_AGENT} **Six Paths Seal** — Permanently stripped **${strip}** attack from ${state.monster.name}!\n`;
          break;
        }
        case "byakugan":
          state.burst = "crit";
          log += `${EMOJIS.BTN_AGENT} **Weak Point Revealed** — Next attack is a guaranteed critical strike.\n`;
          break;
        case "kamehameha":
          state.burst = "charge";
          log += `${EMOJIS.BTN_ATTACK} **Full Charge** — Kamehameha energy fully charged. Next attack fires at maximum.\n`;
          break;
        case "elucidator":
          state.burst = "dual";
          log += `${EMOJIS.SWORD} **Dual Flash** — Elucidator primes for a guaranteed second strike.\n`;
          break;
        case "alchemist_gauntlets":
          state.burst = "transmuteFull";
          log += `${EMOJIS.BTN_FORGE} **Full Transmute** — Next attack converts 100% of damage directly to Gold.\n`;
          break;
        case "titan_serum": {
          const shield = getVanguardShield(player);
          state.shieldHp = shield;
          log += `${EMOJIS.SHIELD} **Shield Burst** — Titan Serum reinjects! Shield restored to **${shield}** HP.\n`;
          break;
        }
        case "adamantine_chains":
          state.burst = "bind";
          log += `${EMOJIS.SHIELD} **Sealing Bind** — Adamantine Chains set. Next hit is guaranteed to be halved.\n`;
          break;
        case "excalibur":
          state.burst = "phantasm";
          log += `${EMOJIS.SWORD} **Noble Phantasm Primed** — Next attack channels the sword of promised victory (×3).\n`;
          break;
        default:
          log += `You try to activate the relic but nothing happens.\n`;
          state.relicBurstUsed = false;
      }

    } else if (selectedItem === "skill") {
      // ── Class Skill Tree active ability (tier 3) ──────────────────────────
      const activeSkill = getActiveSkill(player.hunter_class);
      if (!activeSkill || !isSkillUnlocked(ownerId, activeSkill.id)) {
        log += `You try to use a skill, but you haven't unlocked one yet.\n`;
      } else {
        state.skillBurstUsed = true;
        const effect = activeSkill.activeEffect;
        if (effect.kind === "instant_heal") {
          const healAmt = Math.round(player.max_hp * effect.value);
          updateHp(ownerId, healAmt);
          log += `${EMOJIS.SPARKLE} **${activeSkill.name}** — restores **${healAmt}** HP instantly!\n`;
        } else {
          // Attack-modifying effects (flat_bonus, dual_strike, int_scaled_bonus,
          // guaranteed_crit) are consumed on the player's next Attack.
          state.classSkillBurst = { ...effect, name: activeSkill.name };
          log += `${EMOJIS.SPARKLE} **${activeSkill.name}** primed — ${activeSkill.description}\n`;
        }
      }

    } else {
      // ── Consumable item use ───────────────────────────────────────────────
      const inv = getInventoryItem(ownerId, selectedItem);
      if (!inv || inv.quantity <= 0) {
        log += `You have no **${getItem(selectedItem).name}** left!\n`;
      } else {
        addItem(ownerId, selectedItem, -1);
        const item = getItem(selectedItem);
        if (item.heal) {
          updateHp(ownerId, item.heal);
          updateMana(ownerId, 50);
          log += `You drink a **${item.name}**, restoring **${item.heal}** HP and **50** Mana.\n`;
        } else if (item.buff) {
          const { activateBuff } = await import("../../database/players.js");
          activateBuff(ownerId, item.buff, item.durationMs);
          log += `You consume a **${item.name}**! ${item.description}\n`;
        } else {
          log += `You use **${item.name}**.\n`;
        }
      }
    }
  }

  // ── Victory check ──────────────────────────────────────────────────────────
  if (state.monsterHp <= 0) {
    activeBattles.delete(ownerId);

    const streak = incrementKillStreak(ownerId);

    let expReward = state.monster.expReward;
    if (buffs.xp) expReward *= 2;
    const passiveXpBonus = getPassiveXpBonus(player, expReward);
    expReward += passiveXpBonus;
    const skillXpBonus = getSkillXpBonus(player, expReward);
    expReward += skillXpBonus;
    if (guildExpPct > 0) expReward = Math.round(expReward * (1 + guildExpPct));
    const { levelsGained } = grantExp(ownerId, expReward);

    // Gold reward directly from the monster kill (uses goldReward: [min, max] in enemies.js)
    const [minGold, maxGold] = state.monster.goldReward ?? [0, 0];
    let goldReward = Math.floor(Math.random() * (maxGold - minGold + 1)) + minGold;
    if (buffs.gold) goldReward = Math.round(goldReward * 2);
    const passiveGoldBonus = getPassiveGoldBonus(player, goldReward);
    goldReward += passiveGoldBonus;
    const skillGoldBonus = getSkillGoldBonus(player, goldReward);
    goldReward += skillGoldBonus;
    if (guildGoldPct > 0) goldReward = Math.round(goldReward * (1 + guildGoldPct));
    if (goldReward > 0) updateGold(ownerId, goldReward);

    // Mana regenerates after each victory (20% of max, minimum 10)
    const manaPlayer = getPlayer(ownerId);
    const manaRegen  = Math.max(10, Math.round((manaPlayer.max_mana ?? 50) * 0.2));
    updateMana(ownerId, manaRegen);

    // Roll loot drops — items the player must sell for Gold instead of direct reward.
    const drops = rollLoot(state.zoneName);
    for (const { itemId, qty } of drops) {
      addItem(ownerId, itemId, qty);
    }

    // ── Boss exclusive drops ────────────────────────────────────────────
    let bossPotion = null;
    let bossRelic  = null;
    let mobRelic   = null;
    if (state.monster.isBoss) {
      const bossLoot = rollBossLoot();
      bossPotion = bossLoot.potion;
      bossRelic  = bossLoot.relic;
      addItem(ownerId, bossPotion, 1);
      if (bossRelic) addItem(ownerId, bossRelic, 1);
    } else {
      // Regular kills have a small independent chance to drop a rare relic too.
      mobRelic = rollMobRelic();
      if (mobRelic) addItem(ownerId, mobRelic, 1);
    }

    // Passive relics (formerly craftable) now drop from A-Rank+ zones only —
    // higher odds on a boss kill, low odds on a regular kill in that zone.
    let passiveRelic = rollPassiveRelic(state.zoneName, state.monster.isBoss);
    if (passiveRelic) addItem(ownerId, passiveRelic, 1);

    // ── Quest progress hooks ────────────────────────────────────────────
    incrementQuestProgress(ownerId, "kills");
    if (state.monster.isBoss) incrementQuestProgress(ownerId, "boss_kills");
    if (goldReward > 0) incrementQuestProgress(ownerId, "gold_earned", goldReward);

    // Build loot lines for the embed (max 4 shown to keep the box tidy).
    const { getItem: _gi } = await import("../../config/items.js");
    const lootLines = drops
      .slice(0, 4)
      .map(({ itemId, qty }) => {
        const it = _gi(itemId);
        return `  ${it.name.padEnd(18)} ×${qty}`;
      });

    // Boss drop lines shown separately so they stand out.
    const bossDropLines = [];
    if (bossPotion) {
      bossDropLines.push(`  ${EMOJIS.SPARKLE} ${_gi(bossPotion).name.padEnd(16)} ×1  (boss drop)`);
    }
    if (bossRelic) {
      bossDropLines.push(`  ${EMOJIS.SPARKLE} ${_gi(bossRelic).name.padEnd(16)} ×1  (rare relic!)`);
    }
    if (mobRelic) {
      bossDropLines.push(`  ${EMOJIS.SPARKLE} ${_gi(mobRelic).name.padEnd(16)} ×1  (rare relic drop!)`);
    }
    if (passiveRelic) {
      bossDropLines.push(`  ${EMOJIS.BTN_ITEM} ${_gi(passiveRelic).name.padEnd(16)} ×1  (passive relic!)`);
    }

    const deadAttachment = await renderMonsterScene(state.monster, state.zoneBackground, { dead: true });
    const inGate = state.zoneName !== "Sanctuary City";

    // ── Explore session cap: every 10 kills ends the run automatically ─────
    const sessionComplete = streak > 0 && streak % 10 === 0;
    let sessionBonus = 0;
    if (sessionComplete) {
      const zone = ZONES[state.zoneName] ?? ZONES["Sanctuary City"];
      sessionBonus = 100 * (zone.tier ?? 1);
      if (sessionBonus > 0) updateGold(ownerId, sessionBonus);
      resetKillStreak(ownerId);
      if (inGate) setZone(ownerId, "Sanctuary City");
    }

    const victoryRow = sessionComplete
      ? gateExploreRow(ownerId, { label: "Explore Again" })
      : (inGate ? postBattleGateRow(ownerId) : nextMobRow(ownerId));

    const victoryEmbed = buildContainer({
      title: `${EMOJIS.SWORD} Victory!`,
      color: SYSTEM_BLUE,
      description: [
        `You defeated the **${state.monster.name}**!`,
        "```yaml",
        `EXP Gained   : ${expReward}${buffs.xp ? " (x2 buff)" : ""}`,
        goldReward > 0 ? `Gold Gained  : ${goldReward}${buffs.gold ? " (x2 buff)" : ""}` : "",
        `Loot dropped :`,
        ...lootLines,
        ...(bossDropLines.length ? ["", "[ BOSS DROPS ]", ...bossDropLines] : []),
        levelsGained > 0 ? `LEVEL UP!    : +${levelsGained} (+${levelsGained * 5} Stat Points)` : "",
        `Sell loot via /loot`,
        "```",
        sessionComplete
          ? `${EMOJIS.SPARKLE} **10 kills complete!** You return to **Sanctuary City** with a bonus of **${sessionBonus}** Gold.`
          : (streak > 0 ? `${EMOJIS.STAT_STR} Kill Streak **${streak}** — next mob +${Math.round(streak * 7)}% HP & DMG` : ""),
      ].filter(l => l !== "").join("\n"),
      image: "attachment://scene.png",
    }, [victoryRow]);
    await interaction.editReply({
      components: [victoryEmbed],
      files: [deadAttachment],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  state.turnsSurvived += 1;

  // ── Monster action ─────────────────────────────────────────────────────────
  const freshPlayer = getPlayer(ownerId);

  // Burst: stun overrides monster turn
  if (state.burst === "stunNow") {
    log += `\n${EMOJIS.BTN_GATE} **${state.monster.name}** is trapped in the Unlimited Void — it cannot act!`;
    state.burst = null;
  } else if (isDomainStunTurn(freshPlayer, state.turnsSurvived)) {
    log += `\n**Domain Expansion: Unlimited Void** traps ${state.monster.name} — it cannot act!`;
  } else {
    // Burst: guaranteed dodge (sharingan burst)
    const guaranteedDodge = state.burst === "dodge";
    if (state.burst === "dodge") state.burst = null;

    const { dodged: weaponDodged, weapon: dodgeWeapon } = rollWeaponDodge(freshPlayer);
    if (guaranteedDodge || rollForesightDodge(freshPlayer)) {
      log += `\nYour **${guaranteedDodge ? "Sharingan Burst" : "Sharingan"}** reads the attack coming — you dodge completely!`;
    } else if (weaponDodged) {
      log += `\nYour **${dodgeWeapon.name}** moves like the wind — you dodge completely!`;
    } else {
      let monsterDamage = Math.max(1,
        Math.floor(Math.random() * (state.monster.maxDmg - state.monster.minDmg + 1)) + state.monster.minDmg
      );
      if (state.defending) monsterDamage = Math.round(monsterDamage * 0.4);
      monsterDamage = Math.max(1, monsterDamage - freshPlayer.defense - guildDefFlat);

      // Burst: maxAdapt (mahoraga_wheel burst) — 70% reduction on this one hit
      if (state.burst === "maxAdapt") {
        const reduced = Math.round(monsterDamage * 0.7);
        monsterDamage = Math.max(1, monsterDamage - reduced);
        log += `\n${EMOJIS.STATS} **Mahoraga Burst** absorbed ${reduced} damage (70%)!`;
        state.burst = null;
      } else {
        const adaptReduction = getRelicAdaptReduction(freshPlayer, state.adaptHits);
        let relicLog = "";
        if (adaptReduction > 0) {
          const reduced = Math.round(monsterDamage * adaptReduction);
          monsterDamage = Math.max(1, monsterDamage - reduced);
          relicLog += ` (Mahoraga's Wheel adapted: -${Math.round(adaptReduction * 100)}% dmg)`;
        }
        if (freshPlayer.equipped_relic === "mahoraga_wheel") state.adaptHits += 1;

        // Burst: guaranteed bind (adamantine_chains burst)
        const guaranteedBind = state.burst === "bind";
        if (state.burst === "bind") state.burst = null;

        const bindReduction = rollBindReduction(freshPlayer, guaranteedBind);
        if (bindReduction > 0) {
          const reduced = Math.round(monsterDamage * bindReduction);
          monsterDamage = Math.max(1, monsterDamage - reduced);
          relicLog += ` (${guaranteedBind ? `${EMOJIS.SHIELD} Adamantine Chains Burst` : "Adamantine Chains"}: -${Math.round(bindReduction * 100)}% dmg)`;
        }

        if (state.shieldHp > 0) {
          const absorbed = Math.min(state.shieldHp, monsterDamage);
          state.shieldHp  -= absorbed;
          monsterDamage   -= absorbed;
          if (absorbed > 0) relicLog += ` (Titan Serum shield absorbed ${absorbed})`;
        }

        // Passive relic: flat damage reduction
        const passiveDmgReduced = getPassiveDmgReduction(freshPlayer, monsterDamage);
        if (passiveDmgReduced > 0) {
          monsterDamage = Math.max(1, monsterDamage - passiveDmgReduced);
          relicLog += ` (Relic Ward: -${passiveDmgReduced} dmg)`;
        }

        // Skill Tree: flat damage reduction from unlocked passives.
        const skillDmgReduced = getSkillDmgReduction(freshPlayer, monsterDamage);
        if (skillDmgReduced > 0) {
          monsterDamage = Math.max(1, monsterDamage - skillDmgReduced);
          relicLog += ` (Skill Tree: -${skillDmgReduced} dmg)`;
        }

        if (monsterDamage > 0) updateHp(ownerId, -monsterDamage);
        log += `\n${state.monster.name} hits you for **${monsterDamage}** damage!${freshPlayer.defense > 0 ? ` (-${freshPlayer.defense} armor)` : ""}${relicLog}`;
      }

      const weakenAmount = rollRinneganWeaken(freshPlayer);
      if (weakenAmount > 0) {
        state.monster.minDmg = Math.max(1, state.monster.minDmg - weakenAmount);
        state.monster.maxDmg = Math.max(state.monster.minDmg, state.monster.maxDmg - weakenAmount);
        state.weakenTotal += weakenAmount;
        log += `\nYour **Rinnegan** pulls at ${state.monster.name}'s strength — its attack is permanently weakened by ${weakenAmount}!`;
      }
    }
  }

  // Legendary weapon + passive relic: regen at end of turn.
  const postDamagePlayer = getPlayer(ownerId);
  const { heal: regenAmount, weapon: regenWeapon } = getWeaponRegen(postDamagePlayer);
  if (regenAmount > 0 && postDamagePlayer.hp > 0) {
    updateHp(ownerId, regenAmount);
    log += `\nYour **${regenWeapon.name}** mends your wounds, restoring **${regenAmount}** HP.`;
  }
  const passiveRegen = getPassiveHpRegen(postDamagePlayer);
  if (passiveRegen > 0 && postDamagePlayer.hp > 0) {
    updateHp(ownerId, passiveRegen);
    log += `\n${EMOJIS.HEAL} Blood Stone pulses, restoring **${passiveRegen}** HP.`;
  }
  const skillRegen = getSkillHpRegen(postDamagePlayer);
  if (skillRegen > 0 && postDamagePlayer.hp > 0) {
    updateHp(ownerId, skillRegen);
    log += `\n${EMOJIS.SPARKLE} Skill Tree passive restores **${skillRegen}** HP.`;
  }

  // ── Defeat check ───────────────────────────────────────────────────────────
  const afterPlayer = getPlayer(ownerId);
  if (afterPlayer.hp <= 0) {
    activeBattles.delete(ownerId);
    resetKillStreak(ownerId);

    const aliveAttachment = await renderMonsterScene(state.monster, state.zoneBackground);
    const potionRow = getInventoryItem(ownerId, "health_potion");
    const hasPotion = potionRow && potionRow.quantity > 0;

    if (hasPotion) {
      // Player has a potion — offer the choice
      const reviveRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`revive:use_potion:${ownerId}`)
          .setLabel("Use Health Potion")
          .setEmoji(toButtonEmoji(EMOJIS.POTION))
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`revive:accept:${ownerId}`)
          .setLabel("Accept Death")
          .setEmoji(toButtonEmoji(EMOJIS.BTN_ACCEPT_DEATH))
          .setStyle(ButtonStyle.Danger),
      );
      const defeatEmbed = buildContainer({
        title: `${EMOJIS.SHIELD} You have fallen...`,
        color: SYSTEM_RED,
        description: `The **${state.monster.name}** overwhelmed you.\n_Kill streak lost._\n\nYou have a **Health Potion** — use it to revive, or accept death and wait **5 minutes** before exploring again.`,
        image: "attachment://scene.png",
      }, [reviveRow]);
      await interaction.editReply({ components: [defeatEmbed], files: [aliveAttachment], flags: MessageFlags.IsComponentsV2 });
    } else {
      // No potion — 5-minute death cooldown
      setDeathCooldown(ownerId, Date.now() + 5 * 60 * 1000);
      updateHp(ownerId, afterPlayer.max_hp);
      if (state.zoneName !== "Sanctuary City") setZone(ownerId, "Sanctuary City");
      const defeatEmbed = buildContainer({
        title: `${EMOJIS.SHIELD} You have fallen...`,
        color: SYSTEM_RED,
        description: `The **${state.monster.name}** overwhelmed you. You wake up back in Sanctuary City.\n_Kill streak lost._\n\n⏳ You have no Health Potions. You must rest for **5 minutes** before exploring again.`,
        image: "attachment://scene.png",
      });
      await interaction.editReply({ components: [defeatEmbed], files: [aliveAttachment], flags: MessageFlags.IsComponentsV2 });
    }
    return;
  }

  state.lastLog = log;
  const freshForRow = getPlayer(ownerId);
  const row   = battleRow(ownerId, encounterId, false, freshForRow);
  const embed = battleEmbed(state, log, [row]);
  await interaction.editReply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
}

// ── Public button handler ────────────────────────────────────────────────────

export async function handleBattleButton(interaction) {
  const [, action, ownerId, encounterId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  const state = activeBattles.get(ownerId);
  if (!state || state.encounterId !== encounterId) {
    await interaction.update({ components: [battleRow(ownerId, encounterId, true)], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({ content: "This battle has already ended.", ephemeral: true });
    return;
  }

  // "Use Item" — show item/relic select menu instead of processing a turn.
  if (action === "item") {
    const player  = getPlayer(ownerId);
    const options = buildItemOptions(ownerId, player, state.relicBurstUsed, state.skillBurstUsed);

    const embed = battleEmbed(state, state.lastLog, [
      battleRow(ownerId, encounterId, true),
      itemSelectRow(ownerId, encounterId, options),
    ]);
    await interaction.update({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  // Attack / Defend / Mana Strike — disable buttons while processing.
  const disablePlayer = getPlayer(ownerId);
  const embed = battleEmbed(state, state.lastLog, [battleRow(ownerId, encounterId, true)]);
  await interaction.update({ components: [embed], flags: MessageFlags.IsComponentsV2 });
  await processTurn(interaction, action, ownerId, encounterId);
}

// ── Public select menu handler ───────────────────────────────────────────────

export async function handleBattleItemSelect(interaction) {
  const [, ownerId, encounterId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  const selected = interaction.values[0];

  // Cancel — restore the normal battle buttons without processing a turn.
  if (selected === "cancel") {
    const state = activeBattles.get(ownerId);
    const id    = state?.encounterId ?? encounterId;
    const cPlayer = getPlayer(ownerId);
    if (state) {
      const embed = battleEmbed(state, state.lastLog, [battleRow(ownerId, id, false, cPlayer)]);
      await interaction.update({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    } else {
      await interaction.update({ components: [battleRow(ownerId, id, true)], flags: MessageFlags.IsComponentsV2 });
    }
    return;
  }

  // Disable both rows while processing.
  const state = activeBattles.get(ownerId);
  if (!state || state.encounterId !== encounterId) {
    await interaction.update({ components: [battleRow(ownerId, encounterId, true)], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({ content: "This battle has already ended.", ephemeral: true });
    return;
  }
  const isPlayer = getPlayer(ownerId);
  const disabledEmbed = battleEmbed(state, state.lastLog, [battleRow(ownerId, encounterId, true)]);
  await interaction.update({ components: [disabledEmbed], flags: MessageFlags.IsComponentsV2 });

  // Map the select value to the unified action name.
  await processTurn(interaction, "use_item", ownerId, encounterId, selected);
}

// ── Revive button handler ────────────────────────────────────────────────────

export async function handleReviveButton(interaction) {
  const [, action, ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  if (action === "use_potion") {
    const potionRow = getInventoryItem(ownerId, "health_potion");
    if (!potionRow || potionRow.quantity <= 0) {
      // Race condition — potion gone, apply cooldown instead
      setDeathCooldown(ownerId, Date.now() + 5 * 60 * 1000);
      const player = getPlayer(ownerId);
      updateHp(ownerId, player.max_hp);
      setZone(ownerId, "Sanctuary City");
      await interaction.update({
        components: [buildContainer({
          description: "❌ Your Health Potion is gone! You must rest for **5 minutes** before exploring again.",
          color: SYSTEM_RED,
        })],
        files: [], flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    addItem(ownerId, "health_potion", -1);
    const player = getPlayer(ownerId);
    updateHp(ownerId, player.max_hp); // full heal on revival
    clearDeathCooldown(ownerId);
    setZone(ownerId, "Sanctuary City");

    await interaction.update({
      components: [buildContainer({
        description: `🧪 You used a **Health Potion** and recovered! You wake up in Sanctuary City at full HP.`,
        color: SYSTEM_BLUE,
      })],
      files: [], flags: MessageFlags.IsComponentsV2,
    });
  } else {
    // accept death — apply 5-min cooldown
    const player = getPlayer(ownerId);
    setDeathCooldown(ownerId, Date.now() + 5 * 60 * 1000);
    updateHp(ownerId, player.max_hp);
    setZone(ownerId, "Sanctuary City");

    await interaction.update({
      components: [buildContainer({
        description: `💀 You accepted death and wake up in Sanctuary City.\n⏳ You must rest for **5 minutes** before exploring again.`,
        color: SYSTEM_RED,
      })],
      files: [], flags: MessageFlags.IsComponentsV2,
    });
  }
}
