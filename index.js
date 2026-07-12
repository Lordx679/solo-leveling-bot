import {
  Client,
  GatewayIntentBits,
  Collection,
  Events,
  EmbedBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ActionRowBuilder,
  AttachmentBuilder,
} from "discord.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { initDatabase } from "./database/db.js";
import { buildContainer, MessageFlags } from "./utils/embeds.js";
import { EMOJIS } from "./config/emojis.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Intro GIF shown while a new hunter's registration is being "processed",
// before their hunter card is revealed. Full-length (not trimmed), but
// re-encoded/compressed to ~4MB so Discord fully uploads and caches it as
// an attachment before the message is sent — linking the raw external URL
// directly caused partial/incomplete playback since Discord has to fetch
// it live and doesn't reliably finish loading large remote GIFs in embeds.
const REGISTER_INTRO_GIF = path.join(__dirname, "assets", "gifs", "register_intro.gif");
const REGISTER_INTRO_DURATION_MS = 30880; // second-half clip runtime
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// initDatabase() must run before any module that prepares SQLite statements
// at import time (players/inventory/market repositories), otherwise
// better-sqlite3 throws "no such table" on module load.
initDatabase();

const { syncEmojis } = await import("./handlers/emojiSync.js");
const { handleStatButton } = await import("./handlers/statButtons.js");
const { handleBattleButton, handleBattleItemSelect, handleReviveButton } = await import("./handlers/explore/battle.js");
const { handleDuelChallengeButton, handleDuelButton, handleDuelItemSelect } = await import("./handlers/pvp/duel.js");
const { handleShopSelect } = await import("./handlers/explore/shop.js");
const { handleTravelButton } = await import("./handlers/explore/travel.js");
const { handleGateButton } = await import("./handlers/explore/gate.js");
const { handleMarketShopSelect } = await import("./handlers/marketShop.js");
const { handleInventorySelect, handleInventoryPage } = await import("./handlers/inventoryHandler.js");
const { handleLootSelect } = await import("./handlers/lootHandler.js");
const { handleCraftSelect, handleCraftButton } = await import("./handlers/craftingHandler.js");
const { handleQuestClaim } = await import("./commands/quests.js");
const { handleSkillUnlockSelect } = await import("./commands/skills.js");
const {
  handleGuildButton,
  handleGuildSelect,
  handleGuildManageSelect,
  handleGuildRequestButton,
  handleGuildCreateModal,
  handleGuildDonateModal,
} = await import("./handlers/guildHandler.js");
const { registerHunterWithWeapon, isRegistered } = await import("./database/players.js");
const { renderHunterCard } = await import("./canvas/hunterCardRenderer.js");
const { CLASSES, getClass, classStatLine, classEmoji } = await import("./config/classes.js");
const statusCommand    = await import("./commands/status.js");
const exploreCommand   = await import("./commands/explore.js");
const shopCommand      = await import("./commands/shop.js");
const inventoryCommand = await import("./commands/inventory.js");
const lootCommand      = await import("./commands/loot.js");
const startCommand     = await import("./commands/start.js");
const craftCommand     = await import("./commands/craft.js");
const questsCommand    = await import("./commands/quests.js");
const rankCommand      = await import("./commands/rank.js");
const guildCommand     = await import("./commands/guild.js");
const marketCommand    = await import("./commands/market.js");
const skillsCommand    = await import("./commands/skills.js");
const duelCommand      = await import("./commands/duel.js");
const { handleMarketBuySelect } = await import("./handlers/marketSelect.js");
const { handleTextCommand } = await import("./handlers/textCommands.js");

// ── Pending registrations ────────────────────────────────────────────────────
// Stores { name, age } between modal submit and class selection.
// TTL: 10 minutes; cleaned every 5 minutes.
const pendingRegistrations = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [id, entry] of pendingRegistrations)
    if (entry.expiresAt < now) pendingRegistrations.delete(id);
}, 5 * 60 * 1000);

// Per-user in-flight guard — prevents concurrent class_select submissions
// from both passing the isRegistered() check before the first write finishes.
const registrationInFlight = new Set();

// ── Class selector builders ──────────────────────────────────────────────────

function buildClassSelectorEmbed(hunterName) {
  const lines = Object.values(CLASSES).map((cls) =>
    `**${classEmoji(cls)} ${cls.nameEn}**\n` +
    `\`${classStatLine(cls).padEnd(22)}\`  ${cls.description}`
  );
  return new EmbedBuilder()
    .setColor(0x1e293b)
    .setTitle(`${EMOJIS.SWORD} Choose Your Hunter Path`)
    .setDescription(
      `Welcome **${hunterName}**, you're about to join the world of Hunters.\n` +
      `Choose your path carefully — each path has its own weapon.\n\n` +
      lines.join("\n\n")
    )
    .setFooter({ text: "This choice is permanent and cannot be changed later." });
}

function buildClassSelectorRow() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("class_select")
    .setPlaceholder("Choose your path...")
    .addOptions(
      Object.values(CLASSES).map((cls) =>
        new StringSelectMenuOptionBuilder()
          .setValue(cls.id)
          .setLabel(cls.nameEn)
          .setDescription(`${classStatLine(cls)}  —  ${cls.description.slice(0, 60)}`)
      )
    );
  return new ActionRowBuilder().addComponents(menu);
}

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  console.error(
    "[System] Missing DISCORD_BOT_TOKEN secret. Set it and restart the bot."
  );
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// Channel where plain-text commands (no leading slash) are accepted, e.g.
// typing "explore" instead of using /explore. Requires the "Message
// Content" privileged intent to be enabled for the bot in the Discord
// Developer Portal, or the bot will receive empty message.content.
const TEXT_COMMAND_CHANNEL_ID = process.env.TEXT_COMMAND_CHANNEL_ID || null;

client.commands = new Collection();
for (const cmd of [startCommand, statusCommand, exploreCommand, shopCommand, inventoryCommand, lootCommand, craftCommand, questsCommand, rankCommand, guildCommand, marketCommand, skillsCommand, duelCommand]) {
  client.commands.set(cmd.data.name, cmd);
}

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`[System] Logged in as ${readyClient.user.tag}`);
  await syncEmojis(readyClient);
  console.log("[System] Emoji sync complete. The Gate is open.");
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (!TEXT_COMMAND_CHANNEL_ID || message.channelId !== TEXT_COMMAND_CHANNEL_ID) return;
  try {
    await handleTextCommand(message, client);
  } catch (err) {
    console.error("[System] Unhandled text-command error:", err);
  }
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (command?.autocomplete) await command.autocomplete(interaction);
      return;
    }

    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction);
      return;
    }

    // ── Guild modals ─────────────────────────────────────────────────────────────
    if (interaction.isModalSubmit() && interaction.customId === "guild_create") {
      return await handleGuildCreateModal(interaction);
    }
    if (interaction.isModalSubmit() && interaction.customId.startsWith("guild_donate:")) {
      return await handleGuildDonateModal(interaction);
    }

    // ── Step 1: Modal submission — validate, store pending, show class selector ──
    if (interaction.isModalSubmit() && interaction.customId === "register_modal") {
      // Server-side idempotency guard — rejects stale modal submissions
      if (isRegistered(interaction.user.id)) {
        await interaction.reply({ content: "✅ You're already registered! Use `/start` to view your card.", ephemeral: true });
        return;
      }

      const rawName = interaction.fields.getTextInputValue("hunter_name").trim();
      const rawAge  = interaction.fields.getTextInputValue("hunter_age").trim();

      if (!rawName || rawName.length < 2) {
        await interaction.reply({ content: "❌ Your name must be at least 2 characters long.", ephemeral: true });
        return;
      }
      // Strict numeric validation — no partial parses like "20abc"
      if (!/^\d+$/.test(rawAge)) {
        await interaction.reply({ content: "❌ Please enter a valid numeric age.", ephemeral: true });
        return;
      }
      const age = Number(rawAge);
      if (age < 1 || age > 150) {
        await interaction.reply({ content: "❌ Please enter a valid age (1–150).", ephemeral: true });
        return;
      }

      // Store pending with 10-minute TTL, then show class selector
      pendingRegistrations.set(interaction.user.id, {
        name: rawName,
        age,
        expiresAt: Date.now() + 10 * 60 * 1000,
      });

      const classLines = Object.values(CLASSES).map((cls) =>
        `**${classEmoji(cls)} ${cls.nameEn}**  ·  *${cls.nameEn}*\n` +
        `\`${classStatLine(cls).padEnd(22)}\`  ${cls.description}`
      );
      await interaction.reply({
        components: [buildContainer({
          title: `${EMOJIS.SWORD} Choose Your Hunter Path`,
          description:
            `Welcome **${rawName}**, you're about to join the world of Hunters.\n` +
            `Choose your path carefully — each path has its own weapon.\n\n` +
            classLines.join("\n\n") +
            `\n\n-# This choice is permanent and cannot be changed later.`,
          color: 0x1e293b,
        }, [buildClassSelectorRow()])],
        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      });
      return;
    }

    if (interaction.isButton()) {
      const [namespace] = interaction.customId.split(":");
      if (namespace === "stat")    return await handleStatButton(interaction);
      if (namespace === "battle")  return await handleBattleButton(interaction);
      if (namespace === "revive")  return await handleReviveButton(interaction);
      if (namespace === "travel")  return await handleTravelButton(interaction);
      if (namespace === "gate")    return await handleGateButton(interaction);
      if (namespace === "craft")     return await handleCraftButton(interaction);
      if (namespace === "quest")     return await handleQuestClaim(interaction);
      if (namespace === "guild")     return await handleGuildButton(interaction);
      if (namespace === "guild_req") return await handleGuildRequestButton(interaction);
      if (namespace === "inventory") return await handleInventoryPage(interaction);
      if (namespace === "duel_challenge") return await handleDuelChallengeButton(interaction);
      if (namespace === "duel")        return await handleDuelButton(interaction);
      return;
    }

    if (interaction.isStringSelectMenu()) {
      const [namespace] = interaction.customId.split(":");

      // ── Step 2: Class selection — complete registration ──────────────────
      if (namespace === "class_select") {
        const pending = pendingRegistrations.get(interaction.user.id);
        if (!pending || pending.expiresAt < Date.now()) {
          await interaction.reply({
            content: "⌛ Registration expired (10 minutes). Use `/start` again.",
            ephemeral: true,
          });
          return;
        }

        // Double-check not already registered (stale select after a second /start)
        if (isRegistered(interaction.user.id)) {
          pendingRegistrations.delete(interaction.user.id);
          await interaction.reply({ content: "✅ You're already registered! Use `/start` to view your card.", ephemeral: true });
          return;
        }

        const classId = interaction.values[0];
        const cls = getClass(classId);
        if (!cls) {
          await interaction.reply({ content: "❌ Invalid selection.", ephemeral: true });
          return;
        }

        // In-flight guard: reject duplicate concurrent submissions
        if (registrationInFlight.has(interaction.user.id)) {
          await interaction.reply({ content: "⌛ Your request is already being processed...", ephemeral: true });
          return;
        }
        registrationInFlight.add(interaction.user.id);

        // Defer update so we can edit the original ephemeral message with the card
        await interaction.deferUpdate();

        try {
          pendingRegistrations.delete(interaction.user.id);

          // Single atomic transaction: register + grant weapon (idempotent inside)
          const { player, alreadyRegistered } = registerHunterWithWeapon(
            interaction.user.id,
            pending.name,
            pending.age,
            cls.id,
            cls.statBonuses,
            cls.hpBonus,
            cls.startingWeapon
          );

          if (alreadyRegistered) {
            await interaction.editReply({
              content: "✅ You're already registered! Here's your card:",
              embeds: [],
              components: [],
              files: [await renderHunterCard(player)],
            });
            return;
          }

          // Play a short intro GIF while the hunter card is "forged", then
          // swap it out for the actual card once the clip finishes playing.
          await interaction.editReply({
            components: [buildContainer({
              description: `${EMOJIS.SWORD} Forging **${pending.name}**'s hunter card...`,
              image: "attachment://register_intro.gif",
            })],
            files: [new AttachmentBuilder(REGISTER_INTRO_GIF, { name: "register_intro.gif" })],
            flags: MessageFlags.IsComponentsV2,
          });

          await sleep(REGISTER_INTRO_DURATION_MS);

          const attachment = await renderHunterCard(player);
          await interaction.editReply({
            components: [buildContainer({
              description:
                `✅ **Welcome ${pending.name}!** You've joined the world of Hunters as a **${cls.nameEn}**.\n` +
                `Your weapon: **${cls.startingWeapon.replace(/_/g, " ")}**  —  use \`/explore\` to begin! ⚔️`,
              image: "attachment://hunter_card.png",
            })],
            files: [attachment],
            flags: MessageFlags.IsComponentsV2,
          });
        } finally {
          registrationInFlight.delete(interaction.user.id);
        }
        return;
      }

      if (namespace === "shop")        return await handleShopSelect(interaction);
      if (namespace === "marketshop")  return await handleMarketShopSelect(interaction);
      if (namespace === "inventory")   return await handleInventorySelect(interaction);
      if (namespace === "battle_item") return await handleBattleItemSelect(interaction);
      if (namespace === "loot")        return await handleLootSelect(interaction);
      if (namespace === "craft")        return await handleCraftSelect(interaction);
      if (namespace === "guild")        return await handleGuildSelect(interaction);
      if (namespace === "guild_manage") return await handleGuildManageSelect(interaction);
      if (namespace === "market")      return await handleMarketBuySelect(interaction);
      if (namespace === "skills")      return await handleSkillUnlockSelect(interaction);
      if (namespace === "duel_item")   return await handleDuelItemSelect(interaction);
      return;
    }
  } catch (err) {
    console.error("[System] Unhandled interaction error:", err);
    const payload = { content: `${EMOJIS.WARNING} The System encountered an error processing that action.`, ephemeral: true };
    try {
      if (interaction.deferred || interaction.replied) {
        await interaction.followUp(payload);
      } else {
        await interaction.reply(payload);
      }
    } catch {
      // Interaction may have already timed out; nothing more we can do.
    }
  }
});

client.login(token);
