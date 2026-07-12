import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import {
  getUserGuild,
  getAllOpenGuilds,
  getGuildMembers,
  getGuildBuffs,
} from "../database/guilds.js";
import {
  guildLevelCost,
  earnedBuffCount,
  MAX_GUILD_MEMBERS,
} from "../config/guilds.js";
import { buildContainer, systemEmbed, SYSTEM_GOLD, MessageFlags } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { toButtonEmoji } from "../utils/parseEmoji.js";

// ── Embed builders (kept for DM sends) ───────────────────────────────────────

export function buildGuildViewEmbed(guild, members, buffs) {
  const roleIcon = { owner: EMOJIS.CROWN, admin: EMOJIS.ADMIN, member: "•" };
  const memberLines = members.map(m => `${roleIcon[m.role] ?? "•"} <@${m.user_id}>`);
  const buffsLine = buffs.length
    ? buffs.map(b => `${b.icon} ${b.name}`).join("  ·  ")
    : "None yet";
  const pendingBuff = earnedBuffCount(guild.level) > buffs.length;

  return systemEmbed({
    title: `${EMOJIS.STATS} ${guild.name}`,
    color: SYSTEM_GOLD,
    description: [
      "```yaml",
      `Level    : ${guild.level}`,
      `Treasury : ${guild.treasury.toLocaleString()} Gold`,
      `Members  : ${members.length}/${guild.max_members ?? MAX_GUILD_MEMBERS}`,
      `Status   : ${guild.is_open ? "Open" : "Closed"}`,
      "```",
      `**Active Buffs:** ${buffsLine}`,
      pendingBuff ? `\n${EMOJIS.STATS} **A buff pick is pending — owner must choose via Manage!**` : "",
      "",
      "**─── Members ───**",
      memberLines.join("\n"),
    ].filter(l => l !== "").join("\n"),
  });
}

// ── Container builders (used for interaction replies with components) ─────────

export function buildGuildViewContainer(guild, members, buffs, rows = []) {
  const roleIcon = { owner: EMOJIS.CROWN, admin: EMOJIS.ADMIN, member: "•" };
  const memberLines = members.map(m => `${roleIcon[m.role] ?? "•"} <@${m.user_id}>`);
  const buffsLine = buffs.length
    ? buffs.map(b => `${b.icon} ${b.name}`).join("  ·  ")
    : "None yet";
  const pendingBuff = earnedBuffCount(guild.level) > buffs.length;

  return buildContainer({
    title: `${EMOJIS.STATS} ${guild.name}`,
    color: SYSTEM_GOLD,
    description: [
      "```yaml",
      `Level    : ${guild.level}`,
      `Treasury : ${guild.treasury.toLocaleString()} Gold`,
      `Members  : ${members.length}/${guild.max_members ?? MAX_GUILD_MEMBERS}`,
      `Status   : ${guild.is_open ? "Open" : "Closed"}`,
      "```",
      `**Active Buffs:** ${buffsLine}`,
      pendingBuff ? `\n${EMOJIS.STATS} **A buff pick is pending — owner must choose via Manage!**` : "",
      "",
      "**─── Members ───**",
      memberLines.join("\n"),
    ].filter(l => l !== "").join("\n"),
  }, rows);
}

export function buildGuildBrowserContainer(guilds, rows = []) {
  if (!guilds.length) {
    return buildContainer({
      title: `${EMOJIS.STATS} Guild Browser`,
      color: SYSTEM_GOLD,
      description: "No guilds are open right now.\nPress **Create Guild** to start one!",
    }, rows);
  }
  const lines = guilds.map(
    g => `**${g.name}** — Lv.${g.level}  ·  ${g.member_count}/${MAX_GUILD_MEMBERS} members`
  );
  return buildContainer({
    title: `${EMOJIS.STATS} Guild Browser`,
    color: SYSTEM_GOLD,
    description: [
      "Select a guild below to send a join request to its owner.",
      "",
      ...lines,
    ].join("\n"),
  }, rows);
}

// ── Row builders (unchanged) ──────────────────────────────────────────────────

export function buildGuildViewRows(userId, role) {
  const btns = [
    new ButtonBuilder()
      .setCustomId(`guild:donate:${userId}`)
      .setLabel("Donate")
      .setEmoji(toButtonEmoji(EMOJIS.GOLD))
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`guild:buffs:${userId}`)
      .setLabel("Active Buffs")
      .setEmoji(toButtonEmoji(EMOJIS.SPARKLE))
      .setStyle(ButtonStyle.Secondary),
  ];

  if (role === "owner" || role === "admin") {
    btns.push(
      new ButtonBuilder()
        .setCustomId(`guild:manage:${userId}`)
        .setLabel("Manage")
        .setEmoji(toButtonEmoji(EMOJIS.STATS))
        .setStyle(ButtonStyle.Primary)
    );
  }

  if (role !== "owner") {
    btns.push(
      new ButtonBuilder()
        .setCustomId(`guild:leave:${userId}`)
        .setLabel("Leave Guild")
        .setEmoji(toButtonEmoji(EMOJIS.BTN_EXIT))
        .setStyle(ButtonStyle.Danger)
    );
  }

  return [new ActionRowBuilder().addComponents(btns)];
}

export function buildGuildBrowserRows(guilds, userId) {
  const rows = [];
  if (guilds.length) {
    rows.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`guild:browse:${userId}`)
          .setPlaceholder("Choose a guild to request joining…")
          .addOptions(
            guilds.slice(0, 25).map(g =>
              new StringSelectMenuOptionBuilder()
                .setValue(String(g.guild_id))
                .setLabel(`${g.name}  ·  Lv.${g.level}`)
                .setDescription(`${g.member_count}/${MAX_GUILD_MEMBERS} members`)
            )
          )
      )
    );
  }
  rows.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`guild:create:${userId}`)
        .setLabel("Create Guild")
        .setEmoji(toButtonEmoji(EMOJIS.STATS))
        .setStyle(ButtonStyle.Primary)
    )
  );
  return rows;
}

// ── Command ──────────────────────────────────────────────────────────────────

export const data = new SlashCommandBuilder()
  .setName("guild")
  .setDescription("View your guild or browse available guilds.");

export async function execute(interaction) {
  const userId     = interaction.user.id;
  const membership = getUserGuild(userId);

  if (membership) {
    const members = getGuildMembers(membership.guild_id);
    const buffs   = getGuildBuffs(membership.guild_id);
    await interaction.reply({
      components: [buildGuildViewContainer(membership, members, buffs, buildGuildViewRows(userId, membership.role))],
      flags: MessageFlags.IsComponentsV2,
    });
  } else {
    const guilds = getAllOpenGuilds();
    await interaction.reply({
      components: [buildGuildBrowserContainer(guilds, buildGuildBrowserRows(guilds, userId))],
      flags: MessageFlags.IsComponentsV2,
    });
  }
}
