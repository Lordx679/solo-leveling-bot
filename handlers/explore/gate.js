import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { generateGameScene, generateMonsterScene } from "../../canvas/sceneAssembler.js";
import { buildContainer, REJECTION_MESSAGE, MessageFlags } from "../../utils/embeds.js";
import { EMOJIS } from "../../config/emojis.js";
import { toButtonEmoji } from "../../utils/parseEmoji.js";
import { ZONES, resolveZone } from "../../config/zones.js";
import {
  getMonsterPool,
  rollMonster,
  getEligiblePool,
  lowestRecommendedLevel,
  scaleMonsterToPlayer,
} from "../../config/enemies.js";
import { getPlayer, setZone } from "../../database/players.js";
import { startBattle } from "./battle.js";
import { getKillStreak, resetKillStreak } from "./session.js";

// ── Boss-door pending state ──────────────────────────────────────────────────
const pendingBosses = new Map();
let bossNonceCounter = 0;
function nextBossNonce() {
  bossNonceCounter += 1;
  return `${Date.now()}-${bossNonceCounter}`;
}

// ── Kill-streak mob scaling ──────────────────────────────────────────────────

function applyKillStreakScale(monster, streak) {
  if (streak === 0) return monster;
  const mult = 1 + streak * 0.07;
  return {
    ...monster,
    hp:         Math.ceil(monster.hp     * mult),
    minDmg:     Math.ceil(monster.minDmg * mult),
    maxDmg:     Math.ceil(monster.maxDmg * mult),
    expReward:  Math.ceil(monster.expReward        * mult),
    goldReward: [
      Math.ceil(monster.goldReward[0] * mult),
      Math.ceil(monster.goldReward[1] * mult),
    ],
  };
}

// ── Button rows ─────────────────────────────────────────────────────────────

export function gateExploreRow(ownerId, { label = "Explore", disabled = false } = {}) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gate:explore:${ownerId}`)
      .setLabel(label)
      .setEmoji(toButtonEmoji(EMOJIS.BTN_GATE))
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled)
  );
}

export function postBattleGateRow(ownerId, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gate:explore:${ownerId}`)
      .setLabel("Next Mob")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ATTACK))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`gate:exit:${ownerId}`)
      .setLabel("Exit Gate")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_EXIT))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  );
}

export function nextMobRow(ownerId, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gate:explore:${ownerId}`)
      .setLabel("Next Mob")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_ATTACK))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled)
  );
}

function bossDoorRow(ownerId, nonce, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`gate:boss_open:${ownerId}:${nonce}`)
      .setLabel("Open the Door")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_AGENT))
      .setStyle(ButtonStyle.Danger)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`gate:boss_leave:${ownerId}:${nonce}`)
      .setLabel("Leave")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_EXIT))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  );
}

// ── Rank label helpers ───────────────────────────────────────────────────────

function zoneRankLabel(zoneName) {
  if (zoneName === "Sanctuary City") return "Safe Zone";
  const match = zoneName.match(/:\s*(.+)$/);
  return match ? match[1] : zoneName;
}

function rankBadge(zoneName) {
  if (zoneName === "Sanctuary City")       return EMOJIS.HOME;
  if (zoneName === "Dungeon Gate: E-Rank") return "🟢";
  if (zoneName === "Dungeon Gate: A-Rank") return "🔵";
  if (zoneName === "Dungeon Gate: S-Rank") return "🔴";
  return "⚪";
}

// ── Gate entry ───────────────────────────────────────────────────────────────

export async function openGateEntry(interaction, zoneName) {
  const resolvedZone = resolveZone(zoneName);
  const zone     = ZONES[resolvedZone];
  const player   = getPlayer(interaction.user.id);
  const pool     = getMonsterPool(resolvedZone);
  const eligible = getEligiblePool(pool, player.level);
  const streak   = getKillStreak(interaction.user.id);

  const attachment = await generateGameScene(zone.background);
  await interaction.editReply({
    components: [buildContainer({
      title: `${rankBadge(resolvedZone)} ${resolvedZone}`,
      description: [
        "```yaml",
        `Rank        : ${zoneRankLabel(resolvedZone)}`,
        `Tier        : ${zone.tier}`,
        `Monsters    : ${eligible.length} available`,
        `Your Lv     : ${player.level}`,
        streak > 0 ? `Kill Streak : ${streak} 🔥  (+${Math.round(streak * 7)}% mob scaling)` : "",
        "```",
        "Press **Explore** to search the area for monsters.",
      ].filter(l => l !== "").join("\n"),
      image: "attachment://scene.png",
    }, [gateExploreRow(interaction.user.id)])],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

// ── Boss door ────────────────────────────────────────────────────────────────

async function showBossDoor(interaction, monster, zoneBackground, zoneName) {
  const ownerId = interaction.user.id;
  const nonce   = nextBossNonce();

  pendingBosses.set(`${ownerId}:${nonce}`, { monster, zoneBackground, zoneName });

  const attachment = await generateMonsterScene("boss_door_cave_closed.jpg");
  await interaction.editReply({
    components: [buildContainer({
      title: "🚪 Boss Chamber",
      description: [
        "You find a **heavy door** at the end of the corridor.",
        "Something enormous stirs on the other side...",
        "",
        `${EMOJIS.WARNING} **${monster.name}** awaits within.`,
        "",
        "Will you **open the door** and face the beast, or turn back?",
      ].join("\n"),
      image: "attachment://scene.png",
    }, [bossDoorRow(ownerId, nonce)])],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

// ── Button handler ───────────────────────────────────────────────────────────

export async function handleGateButton(interaction) {
  const parts   = interaction.customId.split(":");
  const action  = parts[1];
  const ownerId = parts[2];
  const nonce   = parts[3];

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // ── Boss door: leave ────────────────────────────────────────────────────
  if (action === "boss_leave") {
    pendingBosses.delete(`${ownerId}:${nonce}`);
    await interaction.deferUpdate();

    const player   = getPlayer(ownerId);
    const zoneName = ZONES[player.current_zone] ? player.current_zone : "Sanctuary City";
    const zone     = ZONES[zoneName];
    const pool     = getMonsterPool(zoneName);
    const eligible = getEligiblePool(pool, player.level);
    const streak   = getKillStreak(ownerId);
    const attachment = await generateGameScene(zone.background);
    await interaction.editReply({
      components: [buildContainer({
        title: `${rankBadge(zoneName)} ${zoneName}`,
        description: [
          "```yaml",
          `Rank        : ${zoneRankLabel(zoneName)}`,
          `Tier        : ${zone.tier}`,
          `Monsters    : ${eligible.length} available`,
          `Your Lv     : ${player.level}`,
          streak > 0 ? `Kill Streak : ${streak} 🔥  (+${Math.round(streak * 7)}% mob scaling)` : "",
          "```",
          "You step away from the door. Press **Explore** to search the area.",
        ].filter(l => l !== "").join("\n"),
        image: "attachment://scene.png",
      }, [gateExploreRow(ownerId)])],
      files: [attachment],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  // ── Boss door: open and fight ───────────────────────────────────────────
  if (action === "boss_open") {
    const pendingKey = `${ownerId}:${nonce}`;
    const pending    = pendingBosses.get(pendingKey);
    pendingBosses.delete(pendingKey);

    await interaction.deferUpdate();

    if (!pending) {
      await interaction.editReply({
        components: [buildContainer({
          title: `${EMOJIS.SHIELD} The door is gone`,
          description: "This encounter has already expired. Press **Explore** to search again.",
        }, [gateExploreRow(ownerId)])],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    await startBattle(interaction, pending.monster, pending.zoneBackground, pending.zoneName);
    return;
  }

  // ── Standard exit ───────────────────────────────────────────────────────
  if (action === "exit") {
    await interaction.deferUpdate();
    resetKillStreak(ownerId);
    setZone(ownerId, "Sanctuary City");
    await interaction.editReply({
      components: [buildContainer({
        title: `${EMOJIS.SHIELD} Gate Exited`,
        description: "You step back through the gate and return to **Sanctuary City**.\n_Kill streak reset._",
      })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  // ── Explore: roll monster, scale, start battle or boss door ────────────
  if (action === "explore") {
    await interaction.deferUpdate();
    const player   = getPlayer(ownerId);
    const zoneName = ZONES[player.current_zone] ? player.current_zone : "Sanctuary City";
    const zone     = ZONES[zoneName];
    const pool     = getMonsterPool(zoneName);
    const eligible = getEligiblePool(pool, player.level);

    if (eligible.length === 0) {
      const minLevel = lowestRecommendedLevel(pool);
      await interaction.editReply({
        components: [buildContainer({
          title: `${rankBadge(zoneName)} ${zoneName}`,
          description: minLevel === null
            ? "This area has no monsters configured right now."
            : `${EMOJIS.LOCK} You're not strong enough for what lurks here yet. Come back at level **${minLevel}** or higher.`,
        }, [gateExploreRow(ownerId)])],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }

    const streak      = getKillStreak(ownerId);
    const baseMonster = rollMonster(eligible);
    const monster     = applyKillStreakScale(
      scaleMonsterToPlayer(baseMonster, player.level),
      streak
    );

    if (monster.isBoss) {
      await showBossDoor(interaction, monster, zone.background, zoneName);
      return;
    }

    await startBattle(interaction, monster, zone.background, zoneName);
  }
}
