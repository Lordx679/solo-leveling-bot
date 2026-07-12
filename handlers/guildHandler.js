import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import {
  getUserGuild,
  getGuild,
  getGuildMembers,
  getGuildBuffs,
  getGuildMemberCount,
  getAllOpenGuilds,
  donateToGuild,
  levelUpGuild,
  expandGuildCapacity,
  addGuildBuff,
  setGuildOpen,
  removeMember,
  setMemberRole,
  createGuild,
  disbandGuild,
  createJoinRequest,
  acceptJoinRequest,
  declineJoinRequest,
} from "../database/guilds.js";
import { getOrCreatePlayer } from "../database/players.js";
import { getRankForLevel } from "../config/ranks.js";
import {
  GUILD_BUFFS,
  guildLevelCost,
  earnedBuffCount,
  getGuildBuff,
  MAX_GUILD_MEMBERS,
  MAX_CAPACITY,
  EXPANSION_STEP,
  expansionCost,
} from "../config/guilds.js";
import {
  buildContainer,
  systemEmbed,
  SYSTEM_GOLD,
  SYSTEM_RED,
  REJECTION_MESSAGE,
  MessageFlags,
} from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { toButtonEmoji } from "../utils/parseEmoji.js";
import {
  buildGuildViewEmbed,
  buildGuildViewContainer,
  buildGuildViewRows,
  buildGuildBrowserContainer,
  buildGuildBrowserRows,
} from "../commands/guild.js";

// ── Management panel builder (async — fetches Discord usernames) ──────────────

async function buildManagePanel(interaction, guild) {
  const members    = getGuildMembers(guild.guild_id);
  const buffs      = getGuildBuffs(guild.guild_id);
  const earned     = earnedBuffCount(guild.level);
  const pending    = earned > buffs.length;
  const levelCost  = guildLevelCost(guild.level);
  const currentMax = guild.max_members ?? 20;
  const expCost    = expansionCost(currentMax);
  const canExpand  = currentMax < MAX_CAPACITY;
  const userId     = interaction.user.id;

  const rows = [];

  // Row 1 — level up / expand / buff pick / toggle
  rows.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`guild:levelup:${userId}`)
        .setLabel(`Level Up  (${levelCost.toLocaleString()}g)`)
        .setEmoji(toButtonEmoji(EMOJIS.BTN_LEVELUP))
        .setStyle(ButtonStyle.Success)
        .setDisabled(guild.treasury < levelCost),
      new ButtonBuilder()
        .setCustomId(`guild:expand:${userId}`)
        .setLabel(canExpand ? `Expand  (${expCost.toLocaleString()}g)` : "At Max Cap")
        .setEmoji(toButtonEmoji(EMOJIS.BTN_LEVELUP))
        .setStyle(ButtonStyle.Success)
        .setDisabled(!canExpand || guild.treasury < expCost),
      new ButtonBuilder()
        .setCustomId(`guild:buff_pick:${userId}`)
        .setLabel("Choose Buff")
        .setEmoji(toButtonEmoji(EMOJIS.SPARKLE))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(!pending),
      new ButtonBuilder()
        .setCustomId(`guild:toggle_open:${userId}`)
        .setLabel(guild.is_open ? "Close Guild" : "Open Guild")
        .setEmoji(guild.is_open ? toButtonEmoji(EMOJIS.BTN_AGENT) : toButtonEmoji(EMOJIS.BTN_GATE))
        .setStyle(ButtonStyle.Secondary)
    )
  );

  // Rows 2–3 — kick / role management (fetch usernames)
  const nonOwner = members.filter(m => m.role !== "owner");
  if (nonOwner.length) {
    const opts = await Promise.all(
      nonOwner.slice(0, 25).map(async m => {
        let name = `User ${m.user_id.slice(0, 8)}`;
        try {
          const u = await interaction.client.users.fetch(m.user_id);
          name = u.username;
        } catch { /* ignore */ }
        return { label: `${name}  [${m.role}]`.slice(0, 100), value: m.user_id, role: m.role };
      })
    );

    rows.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`guild_manage:kick:${userId}`)
          .setPlaceholder("Kick a member…")
          .addOptions(opts.map(o => ({ label: o.label, value: o.value })))
      )
    );

    rows.push(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`guild_manage:role:${userId}`)
          .setPlaceholder("Promote / Demote a member…")
          .addOptions(
            opts.map(o => ({
              label:       o.label,
              description: o.role === "admin" ? "→ Demote to Member" : "→ Promote to Admin",
              value:       o.value,
            }))
          )
      )
    );
  }

  // Last row — disband
  rows.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`guild:disband_start:${userId}`)
        .setLabel("Disband Guild")
        .setEmoji(toButtonEmoji(EMOJIS.STATS))
        .setStyle(ButtonStyle.Danger)
    )
  );

  return buildContainer({
    title: `${EMOJIS.STATS} Guild Management — ${guild.name}`,
    color: 0x1e293b,
    description: [
      "```yaml",
      `Level        : ${guild.level}`,
      `Treasury     : ${guild.treasury.toLocaleString()} Gold`,
      `Level-Up Cost: ${levelCost.toLocaleString()} Gold`,
      `Capacity     : ${members.length}/${currentMax} members`,
      `Expand Cost  : ${canExpand ? `${expCost.toLocaleString()} Gold → +${EXPANSION_STEP} slots` : "MAX REACHED"}`,
      `Buff Pick    : ${pending ? `${EMOJIS.STATS} PENDING` : "None pending"}`,
      `Status       : ${guild.is_open ? "Open" : "Closed"}`,
      "```",
    ].join("\n"),
  }, rows);
}

// ── Button handler ────────────────────────────────────────────────────────────

export async function handleGuildButton(interaction) {
  const parts  = interaction.customId.split(":");
  const action = parts[1];
  const userId = parts[2];

  if (interaction.user.id !== userId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // ── Create guild — open modal ────────────────────────────────────────────
  if (action === "create") {
    const modal = new ModalBuilder()
      .setCustomId("guild_create")
      .setTitle("Create a Guild");
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("guild_name")
          .setLabel("Guild Name (2–24 characters)")
          .setStyle(TextInputStyle.Short)
          .setMinLength(2)
          .setMaxLength(24)
          .setRequired(true)
      )
    );
    await interaction.showModal(modal);
    return;
  }

  // ── Donate — open modal ──────────────────────────────────────────────────
  if (action === "donate") {
    const membership = getUserGuild(userId);
    if (!membership) {
      await interaction.reply({ content: `${EMOJIS.BTN_DECLINE} You are not in a guild.`, ephemeral: true });
      return;
    }
    const modal = new ModalBuilder()
      .setCustomId(`guild_donate:${membership.guild_id}`)
      .setTitle("Donate to Guild Treasury");
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId("amount")
          .setLabel("Amount (Gold)")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("e.g. 500")
          .setRequired(true)
      )
    );
    await interaction.showModal(modal);
    return;
  }

  // ── Show active buffs (ephemeral, no buttons needed — plain embed) ───────
  if (action === "buffs") {
    const membership = getUserGuild(userId);
    if (!membership) {
      await interaction.reply({ content: `${EMOJIS.BTN_DECLINE} You are not in a guild.`, ephemeral: true });
      return;
    }
    const buffs = getGuildBuffs(membership.guild_id);
    const buffIconMap = { "⚔️": EMOJIS.SWORD, "🛡️": EMOJIS.SHIELD, "💰": EMOJIS.GOLD, "✨": EMOJIS.SPARKLE, "❤️": EMOJIS.POTION };
    const lines = buffs.length
      ? buffs.map(b => `${buffIconMap[b.icon] ?? EMOJIS.STATS} **${b.name}** — ${b.description}`)
      : ["No buffs active yet. Level the guild to earn buff picks!"];
    await interaction.reply({
      embeds: [systemEmbed({
        title: `${EMOJIS.SPARKLE} ${membership.name} — Active Buffs`,
        color: SYSTEM_GOLD,
        description: lines.join("\n"),
      })],
      ephemeral: true,
    });
    return;
  }

  // ── Leave — show confirmation ────────────────────────────────────────────
  if (action === "leave") {
    const confirmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`guild:leave_confirm:${userId}`)
        .setLabel("Yes, Leave")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`guild:leave_cancel:${userId}`)
        .setLabel("Cancel")
        .setStyle(ButtonStyle.Secondary)
    );
    await interaction.reply({
      components: [buildContainer({ description: "Are you sure you want to leave your guild?" }, [confirmRow])],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
    });
    return;
  }

  if (action === "leave_cancel") {
    await interaction.update({
      components: [buildContainer({ description: "Cancelled." })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  if (action === "leave_confirm") {
    const membership = getUserGuild(userId);
    if (!membership) {
      await interaction.update({
        components: [buildContainer({ description: "You are not in a guild." })],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    removeMember(membership.guild_id, userId);
    await interaction.update({
      components: [buildContainer({
        description: `✅ You left **${membership.name}**. Run \`/guild\` to browse available guilds.`,
      })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  // ── Open management panel — defer first (buildManagePanel is async) ──────
  if (action === "manage") {
    const membership = getUserGuild(userId);
    if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
      await interaction.reply({ content: "❌ You do not have permission.", ephemeral: true });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.editReply({ content: "❌ Guild no longer exists." });
      return;
    }
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  // ── Level up — defer (buildManagePanel is async) ─────────────────────────
  if (action === "levelup") {
    const membership = getUserGuild(userId);
    if (!membership || membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the guild owner can level up.", ephemeral: true });
      return;
    }
    await interaction.deferUpdate();
    const result = levelUpGuild(membership.guild_id);
    if (!result.ok) {
      await interaction.followUp({ content: `❌ ${result.reason}`, ephemeral: true });
      return;
    }
    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "❌ Guild not found.", ephemeral: true });
      return;
    }
    const buffsEarned = earnedBuffCount(result.newLevel) > getGuildBuffs(membership.guild_id).length;
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({
      content: [
        `✅ Guild leveled up to **Lv.${result.newLevel}**! (${result.cost.toLocaleString()} Gold spent from treasury)`,
        buffsEarned ? `${EMOJIS.SPARKLE} **New buff pick available! Click Choose Buff.**` : "",
      ].filter(Boolean).join("\n"),
      ephemeral: true,
    });
    return;
  }

  // ── Buff picker — rebuild manage panel and append buff select row ────────
  if (action === "buff_pick") {
    const membership = getUserGuild(userId);
    if (!membership || membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the guild owner can choose buffs.", ephemeral: true });
      return;
    }
    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.reply({ content: "❌ Guild not found.", ephemeral: true });
      return;
    }
    const chosenIds = JSON.parse(guild.buffs || "[]");
    const available = GUILD_BUFFS.filter(b => !chosenIds.includes(b.id));
    if (!available.length) {
      await interaction.reply({ content: "✅ All available buffs have already been chosen!", ephemeral: true });
      return;
    }
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`guild_manage:buff_select:${userId}`)
      .setPlaceholder("Pick a buff for your entire guild…")
      .addOptions(
        available.map(b =>
          new StringSelectMenuOptionBuilder()
            .setValue(b.id)
            .setLabel(`${b.icon} ${b.name}`)
            .setDescription(b.description)
        )
      );

    // Rebuild the manage panel and append the buff-select row to it.
    await interaction.deferUpdate();
    const container = await buildManagePanel(interaction, guild);
    container.addActionRowComponents(new ActionRowBuilder().addComponents(menu));
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  // ── Expand capacity — defer (buildManagePanel is async) ─────────────────
  if (action === "expand") {
    const membership = getUserGuild(userId);
    if (!membership || membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the guild owner can expand capacity.", ephemeral: true });
      return;
    }
    await interaction.deferUpdate();
    const result = expandGuildCapacity(membership.guild_id);
    if (!result.ok) {
      await interaction.followUp({ content: `❌ ${result.reason}`, ephemeral: true });
      return;
    }
    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "❌ Guild not found.", ephemeral: true });
      return;
    }
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({
      content: `✅ Guild capacity expanded to **${result.newMax} members**! (${result.cost.toLocaleString()} Gold spent from treasury)`,
      ephemeral: true,
    });
    return;
  }

  // ── Toggle open/closed — defer (buildManagePanel is async) ───────────────
  if (action === "toggle_open") {
    const membership = getUserGuild(userId);
    if (!membership || membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the guild owner can change this.", ephemeral: true });
      return;
    }
    await interaction.deferUpdate();
    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "❌ Guild not found.", ephemeral: true });
      return;
    }
    setGuildOpen(membership.guild_id, !guild.is_open);
    const updated   = getGuild(membership.guild_id);
    const container = await buildManagePanel(interaction, updated);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  // ── Disband — confirm step ───────────────────────────────────────────────
  if (action === "disband_start") {
    const membership = getUserGuild(userId);
    if (!membership || membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the owner can disband.", ephemeral: true });
      return;
    }
    const confirmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`guild:disband_confirm:${userId}`)
        .setLabel("Yes, Disband Forever")
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`guild:disband_cancel:${userId}`)
        .setLabel("Cancel")
        .setStyle(ButtonStyle.Secondary)
    );
    await interaction.update({
      components: [buildContainer({
        title: `${EMOJIS.WARNING} Disband Guild`,
        color: SYSTEM_RED,
        description: `Are you sure you want to disband **${membership.name}**?\n\nAll members will be removed. The treasury will be refunded to you. **This cannot be undone.**`,
      }, [confirmRow])],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  if (action === "disband_cancel") {
    const membership = getUserGuild(userId);
    if (!membership) {
      await interaction.update({
        components: [buildContainer({ description: "Guild no longer exists." })],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    await interaction.deferUpdate();
    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "Guild no longer exists.", ephemeral: true });
      return;
    }
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    return;
  }

  if (action === "disband_confirm") {
    const membership = getUserGuild(userId);
    if (!membership || membership.role !== "owner") {
      await interaction.update({
        components: [buildContainer({ description: "❌ Only the owner can disband." })],
        flags: MessageFlags.IsComponentsV2,
      });
      return;
    }
    const guildName = membership.name;
    disbandGuild(membership.guild_id);
    await interaction.update({
      components: [buildContainer({
        description: `💀 **${guildName}** has been disbanded.`,
        color: SYSTEM_RED,
      })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }
}

// ── Guild browser select handler ──────────────────────────────────────────────

export async function handleGuildSelect(interaction) {
  const [, action, userId] = interaction.customId.split(":");

  if (interaction.user.id !== userId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  if (action === "browse") {
    const guildId   = Number(interaction.values[0]);
    const guild     = getGuild(guildId);
    const alreadyIn = getUserGuild(userId);

    if (alreadyIn) {
      await interaction.reply({ content: "❌ You are already in a guild.", ephemeral: true });
      return;
    }
    if (!guild) {
      await interaction.reply({ content: "❌ Guild not found.", ephemeral: true });
      return;
    }
    if (!guild.is_open) {
      await interaction.reply({ content: "❌ This guild is not accepting requests.", ephemeral: true });
      return;
    }
    const maxAllowed = guild.max_members ?? MAX_GUILD_MEMBERS;
    const count      = getGuildMemberCount(guildId);
    if (count >= maxAllowed) {
      await interaction.reply({ content: "❌ This guild is full.", ephemeral: true });
      return;
    }

    const reqResult = createJoinRequest(guildId, userId);
    if (!reqResult.ok) {
      await interaction.reply({ content: `❌ ${reqResult.reason}`, ephemeral: true });
      return;
    }

    // Defer before async user fetches and DM send
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const player = getOrCreatePlayer(userId);
    const rank   = getRankForLevel(player.level);
    const power  = (player.str ?? 0) + (player.agi ?? 0) + (player.int ?? 0);

    let requesterTag = `User ${userId.slice(0, 8)}`;
    try {
      const u = await interaction.client.users.fetch(userId);
      requesterTag = u.username;
    } catch { /* ignore */ }

    const dmEmbed = systemEmbed({
      title: `${EMOJIS.GUILD} Guild Join Request — ${guild.name}`,
      color: SYSTEM_GOLD,
      description: [
        `**${requesterTag}** wants to join your guild!`,
        "",
        "```yaml",
        `Name   : ${player.hunter_name ?? requesterTag}`,
        `Class  : ${player.hunter_class ?? "Unknown"}`,
        `Level  : ${player.level}`,
        `Rank   : ${rank?.label ?? "Unranked"}`,
        `Power  : ${power}  (STR ${player.str ?? 0}  AGI ${player.agi ?? 0}  INT ${player.int ?? 0})`,
        `Gold   : ${(player.gold ?? 0).toLocaleString()}`,
        "```",
      ].join("\n"),
    });

    const dmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`guild_req:accept:${reqResult.requestId}`)
        .setLabel("Accept")
        .setEmoji(toButtonEmoji(EMOJIS.BTN_ACCEPT))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`guild_req:decline:${reqResult.requestId}`)
        .setLabel("Decline")
        .setEmoji(toButtonEmoji(EMOJIS.BTN_DECLINE))
        .setStyle(ButtonStyle.Danger)
    );

    try {
      const owner = await interaction.client.users.fetch(guild.owner_id);
      await owner.send({ embeds: [dmEmbed], components: [dmRow] });
    } catch {
      await interaction.editReply({
        content: "❌ Could not send a DM to the guild owner. They may have DMs disabled.",
      });
      return;
    }

    await interaction.editReply({
      content: `✅ Join request sent to the owner of **${guild.name}**! You will receive a DM when they respond.`,
    });
    return;
  }
}

// ── Guild management select handler ──────────────────────────────────────────

export async function handleGuildManageSelect(interaction) {
  const [, action, userId] = interaction.customId.split(":");

  if (interaction.user.id !== userId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  const membership = getUserGuild(userId);
  if (!membership || (membership.role !== "owner" && membership.role !== "admin")) {
    await interaction.reply({ content: "❌ No permission.", ephemeral: true });
    return;
  }

  // ── Kick ────────────────────────────────────────────────────────────────
  if (action === "kick") {
    const targetId  = interaction.values[0];
    const members   = getGuildMembers(membership.guild_id);
    const targetRow = members.find(m => m.user_id === targetId);

    if (!targetRow) {
      await interaction.reply({ content: "❌ Member not found.", ephemeral: true });
      return;
    }
    if (targetRow.role === "owner") {
      await interaction.reply({ content: "❌ Cannot kick the owner.", ephemeral: true });
      return;
    }
    if (targetRow.role === "admin" && membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the owner can kick admins.", ephemeral: true });
      return;
    }

    await interaction.deferUpdate();
    removeMember(membership.guild_id, targetId);

    try {
      const kicked = await interaction.client.users.fetch(targetId);
      await kicked.send(`❌ You have been kicked from **${membership.name}**.`).catch(() => {});
    } catch { /* ignore */ }

    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "Guild no longer exists.", ephemeral: true });
      return;
    }
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({ content: "✅ Member kicked.", ephemeral: true });
    return;
  }

  // ── Promote / Demote ────────────────────────────────────────────────────
  if (action === "role") {
    if (membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the owner can change roles.", ephemeral: true });
      return;
    }
    const targetId  = interaction.values[0];
    const members   = getGuildMembers(membership.guild_id);
    const targetRow = members.find(m => m.user_id === targetId);

    if (!targetRow || targetRow.role === "owner") {
      await interaction.reply({ content: "❌ Cannot change this member's role.", ephemeral: true });
      return;
    }

    await interaction.deferUpdate();
    const newRole = targetRow.role === "admin" ? "member" : "admin";
    setMemberRole(membership.guild_id, targetId, newRole);

    try {
      const target = await interaction.client.users.fetch(targetId);
      await target.send(`${EMOJIS.STAR} Your role in **${membership.name}** has changed to **${newRole}**.`).catch(() => {});
    } catch { /* ignore */ }

    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "Guild no longer exists.", ephemeral: true });
      return;
    }
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({ content: `✅ Role updated to **${newRole}**.`, ephemeral: true });
    return;
  }

  // ── Buff selection ───────────────────────────────────────────────────────
  if (action === "buff_select") {
    if (membership.role !== "owner") {
      await interaction.reply({ content: "❌ Only the owner can pick buffs.", ephemeral: true });
      return;
    }
    const buffId = interaction.values[0];
    const buff   = getGuildBuff(buffId);
    if (!buff) {
      await interaction.reply({ content: "❌ Invalid buff.", ephemeral: true });
      return;
    }

    await interaction.deferUpdate();
    addGuildBuff(membership.guild_id, buffId);

    const guild = getGuild(membership.guild_id);
    if (!guild) {
      await interaction.followUp({ content: "Guild no longer exists.", ephemeral: true });
      return;
    }
    const container = await buildManagePanel(interaction, guild);
    await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    await interaction.followUp({
      content: `✅ **${buff.icon} ${buff.name}** is now active for all guild members!`,
      ephemeral: true,
    });
    return;
  }
}

// ── Join request buttons (received via DM to guild owner) ─────────────────────

export async function handleGuildRequestButton(interaction) {
  const [, action, requestId] = interaction.customId.split(":");

  if (action === "accept") {
    const result = acceptJoinRequest(Number(requestId));
    if (!result.ok) {
      await interaction.update({ content: `❌ ${result.reason}`, embeds: [], components: [] });
      return;
    }
    const guild = getGuild(result.guildId);
    try {
      const newMember = await interaction.client.users.fetch(result.requesterId);
      await newMember
        .send(`✅ Your request to join **${guild?.name ?? "the guild"}** has been **accepted**! Use \`/guild\` to see your guild.`)
        .catch(() => {});
    } catch { /* ignore */ }
    await interaction.update({
      content: `✅ Member accepted into **${guild?.name ?? "your guild"}**.`,
      embeds: [],
      components: [],
    });
    return;
  }

  if (action === "decline") {
    const result = declineJoinRequest(Number(requestId));
    if (!result.ok) {
      await interaction.update({ content: `❌ ${result.reason}`, embeds: [], components: [] });
      return;
    }
    const guild = getGuild(result.guildId);
    try {
      const requester = await interaction.client.users.fetch(result.requesterId);
      await requester
        .send(`❌ Your request to join **${guild?.name ?? "the guild"}** has been **declined**.`)
        .catch(() => {});
    } catch { /* ignore */ }
    await interaction.update({ content: "❌ Request declined.", embeds: [], components: [] });
    return;
  }
}

// ── Modal handlers ────────────────────────────────────────────────────────────

export async function handleGuildCreateModal(interaction) {
  const name   = interaction.fields.getTextInputValue("guild_name").trim();
  const userId = interaction.user.id;

  const result = createGuild(userId, name);
  if (!result.ok) {
    await interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });
    return;
  }

  const membership = getUserGuild(userId);
  if (!membership) {
    await interaction.reply({ content: "❌ Something went wrong creating the guild.", ephemeral: true });
    return;
  }
  const members = [{ user_id: userId, role: "owner" }];
  const buffs   = [];
  await interaction.reply({
    components: [buildGuildViewContainer(membership, members, buffs, buildGuildViewRows(userId, "owner"))],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function handleGuildDonateModal(interaction) {
  const [, guildIdStr] = interaction.customId.split(":");
  const userId         = interaction.user.id;
  const rawAmount      = interaction.fields.getTextInputValue("amount").trim();

  if (!/^\d+$/.test(rawAmount)) {
    await interaction.reply({ content: "❌ Enter a valid number.", ephemeral: true });
    return;
  }
  const amount = Number(rawAmount);
  if (amount < 1) {
    await interaction.reply({ content: "❌ Minimum donation is 1 Gold.", ephemeral: true });
    return;
  }

  const guildId = Number(guildIdStr);
  const result  = donateToGuild(userId, guildId, amount);
  if (!result.ok) {
    await interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true });
    return;
  }

  const guild = getGuild(guildId);
  await interaction.reply({
    content: `✅ Donated **${amount.toLocaleString()} Gold** to **${guild?.name ?? "the guild"}**! New treasury: **${guild ? getGuild(guildId).treasury.toLocaleString() : "??"} Gold**.`,
    ephemeral: true,
  });
}
