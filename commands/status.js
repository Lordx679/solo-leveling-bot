import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { getOrCreatePlayer, NextLevelEXP, getActiveBuffs } from "../database/players.js";
import { EMOJIS } from "../config/emojis.js";
import { toButtonEmoji } from "../utils/parseEmoji.js";
import { buildContainer, MessageFlags } from "../utils/embeds.js";
import { getItem } from "../config/items.js";
import { getRankForLevel } from "../config/ranks.js";

export const data = new SlashCommandBuilder()
  .setName("status")
  .setDescription("View your Hunter status window.");

export function buildStatusContainer(player, rows = []) {
  const needed = NextLevelEXP(player.level);
  const buffs  = getActiveBuffs(player);
  const activeBuffLines = [];
  if (buffs.xp)   activeBuffLines.push(`EXP x2 (${Math.ceil((player.buff_xp_expires - Date.now()) / 60000)}m)`);
  if (buffs.gold) activeBuffLines.push(`Gold x2 (${Math.ceil((player.buff_gold_expires - Date.now()) / 60000)}m)`);
  if (buffs.dmg)  activeBuffLines.push(`DMG x2 (${Math.ceil((player.buff_dmg_expires - Date.now()) / 60000)}m)`);

  const rank = getRankForLevel(player.level);

  return buildContainer({
    title: `${EMOJIS.STATS} System Window — Hunter Status`,
    color: rank.color,
    description: [
      "```yaml",
      `Level      : ${player.level}`,
      `EXP        : ${player.exp} / ${needed}`,
      `Rank       : ${rank.label}`,
      `Zone       : ${player.current_zone}`,
      "",
      `STR        : ${player.str}`,
      `AGI        : ${player.agi}`,
      `INT        : ${player.int}`,
      `Stat Points: ${player.stat_points}`,
      "",
      `Armor      : ${player.equipped_armor  ? getItem(player.equipped_armor).name  : "None"}`,
      `Defense    : ${player.defense}`,
      `Relic      : ${player.equipped_relic  ? getItem(player.equipped_relic).name  : "None"}`,
      `Weapon     : ${player.equipped_weapon ? getItem(player.equipped_weapon).name : "None"}`,
      "```",
      activeBuffLines.length ? `**Active buffs:** ${activeBuffLines.join(", ")}` : "",
    ].filter(Boolean).join("\n"),
    footer: `HP ${player.hp}/${player.max_hp}  •  ${EMOJIS.GOLD} ${player.gold} Gold`,
  }, rows);
}

export function buildStatusRow(userId, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`stat:str:${userId}`)
      .setLabel("+ STR")
      .setEmoji(toButtonEmoji(EMOJIS.STAT_STR))
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`stat:agi:${userId}`)
      .setLabel("+ AGI")
      .setEmoji(toButtonEmoji(EMOJIS.STAT_AGI))
      .setStyle(ButtonStyle.Success)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId(`stat:int:${userId}`)
      .setLabel("+ INT")
      .setEmoji(toButtonEmoji(EMOJIS.STAT_INT))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled)
  );
}

export async function execute(interaction) {
  const player = getOrCreatePlayer(interaction.user.id);
  const row    = buildStatusRow(interaction.user.id, player.stat_points <= 0);
  await interaction.reply({
    components: [buildStatusContainer(player, [row])],
    flags: MessageFlags.IsComponentsV2,
  });
}
