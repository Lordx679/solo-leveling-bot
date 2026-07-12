import { SlashCommandBuilder } from "discord.js";
import { getOrCreatePlayer } from "../database/players.js";
import { getRankForLevel, getNextRank, HUNTER_RANKS } from "../config/ranks.js";
import { systemEmbed } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { NextLevelEXP } from "../database/players.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

function levelBar(current, max, length = 14) {
  const filled = Math.min(Math.round((current / max) * length), length);
  const empty  = length - filled;
  return `[${"█".repeat(filled)}${"░".repeat(empty)}] Lv.${current}/${max}`;
}

function buildRankEmbed(player) {
  const rank     = getRankForLevel(player.level);
  const nextRank = getNextRank(rank.id);

  const lines = [
    "```yaml",
    `Hunter     : ${player.hunter_name ?? "Unknown"}`,
    `Class      : ${player.hunter_class ?? "—"}`,
    `Level      : ${player.level}`,
    ``,
    `Rank       : ${rank.label}`,
    rank.description,
    "```",
  ];

  if (nextRank) {
    const levelsNeeded = nextRank.minLevel - player.level;
    lines.push(
      "",
      `**Next Rank → ${nextRank.label}**`,
      `\`${levelBar(player.level, nextRank.minLevel)}\``,
      `_${levelsNeeded} level${levelsNeeded !== 1 ? "s" : ""} until promotion_`
    );
  } else {
    lines.push("", "**You have reached the pinnacle. No rank above you exists.**");
  }

  // Full rank ladder
  lines.push("", "**─── Rank Ladder ───**");
  for (const r of HUNTER_RANKS) {
    const current  = rank.id === r.id;
    const unlocked = player.level >= r.minLevel;
    const icon     = current ? "▶" : unlocked ? EMOJIS.UNLOCK : EMOJIS.LOCK;
    lines.push(`\`${icon}\` **${r.label}** — Level ${r.minLevel}+`);
  }

  return systemEmbed({
    title: `${EMOJIS.TROPHY} Hunter Rank — ${rank.label}`,
    color: rank.color,
    description: lines.join("\n"),
  });
}

// ── Command ──────────────────────────────────────────────────────────────────

export const data = new SlashCommandBuilder()
  .setName("rank")
  .setDescription("View your Hunter Rank and promotion requirements.");

export async function execute(interaction) {
  const player = getOrCreatePlayer(interaction.user.id);
  await interaction.reply({ embeds: [buildRankEmbed(player)] });
}
