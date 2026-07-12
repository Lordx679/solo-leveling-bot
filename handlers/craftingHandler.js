// -----------------------------------------------------------------------
// Crafting — forge legendary weapons from monster-drop materials + Gold.
// Weapons are gated by INT — as a player's INT grows, higher-tier weapons
// unlock. Tier INT thresholds: 0=always, 8=tier1, 13=tier2, 18=tier3, 23=tier4
// -----------------------------------------------------------------------
import { StringSelectMenuBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import {
  getItem,
  LEGENDARY_WEAPON_STOCK,
  isLegendaryWeapon,
  describeWeaponEffect,
} from "../config/items.js";
import { getOrCreatePlayer } from "../database/players.js";
import { getInventoryItem, addItem } from "../database/inventory.js";
import { getClass, classEmoji } from "../config/classes.js";
import { buildContainer, SYSTEM_GOLD, REJECTION_MESSAGE, MessageFlags } from "../utils/embeds.js";
import { EMOJIS, ITEM_EMOJIS } from "../config/emojis.js";
import { parseEmoji, toButtonEmoji } from "../utils/parseEmoji.js";
import { db } from "../database/db.js";
import { HUNTER_RANKS, getRankForLevel } from "../config/ranks.js";

// Rank order index for comparison (higher index = higher rank).
const RANK_ORDER = Object.fromEntries(HUNTER_RANKS.map((r, i) => [r.id, i]));

function rankLabel(rankId) {
  return HUNTER_RANKS.find(r => r.id === rankId)?.label ?? rankId.toUpperCase();
}

/** Returns true if playerRankId >= requiredRankId */
function meetsRank(playerRankId, requiredRankId) {
  return (RANK_ORDER[playerRankId] ?? 0) >= (RANK_ORDER[requiredRankId] ?? 0);
}

// ── Helpers ──────────────────────────────────────────────────────────────

/** Weapons unlocked for this class at the player's current rank. */
function getUnlockedWeapons(classId, playerRankId) {
  return LEGENDARY_WEAPON_STOCK
    .filter((wid) => {
      const w = getItem(wid);
      return w.classOnly === classId && meetsRank(playerRankId, w.rankRequired ?? "e");
    })
    .map((wid) => getItem(wid));
}

/** Weapons that require a higher rank than the player currently has. */
function getLockedWeapons(classId, playerRankId) {
  return LEGENDARY_WEAPON_STOCK
    .filter((wid) => {
      const w = getItem(wid);
      return w.classOnly === classId && !meetsRank(playerRankId, w.rankRequired ?? "e");
    })
    .sort((a, b) => (RANK_ORDER[getItem(a).rankRequired] ?? 0) - (RANK_ORDER[getItem(b).rankRequired] ?? 0))
    .map((wid) => getItem(wid));
}

function weaponEmoji(weapon) {
  if (ITEM_EMOJIS[weapon.id]) return ITEM_EMOJIS[weapon.id];
  const fallbacks = {
    swordsman: EMOJIS.SWORD,
    archer:    EMOJIS.SWORD,
    mage:      EMOJIS.STAT_INT,
    warrior:   EMOJIS.BTN_FORGE,
    shadow:    EMOJIS.SWORD,
    priest:    EMOJIS.POTION,
  };
  return fallbacks[weapon.classOnly] ?? EMOJIS.SWORD;
}

// Returns a full-size CDN URL for the item's synced emoji, or null.
function itemImageUrl(item) {
  const emoji = parseEmoji(item.id);
  if (!emoji) return null;
  return `https://cdn.discordapp.com/emojis/${emoji.id}.png?size=256`;
}

function missingMaterials(ownerId, recipe) {
  const missing = [];
  for (const [itemId, need] of Object.entries(recipe.materials)) {
    const row  = getInventoryItem(ownerId, itemId);
    const have = row?.quantity ?? 0;
    if (have < need) missing.push({ itemId, need, have });
  }
  return missing;
}

const craftWeapon = db.transaction((ownerId, weaponId) => {
  const player = getOrCreatePlayer(ownerId);
  const weapon = getItem(weaponId);

  if (!weapon || !isLegendaryWeapon(weaponId)) return { ok: false, reason: "Unknown weapon." };
  if (!player.hunter_class || weapon.classOnly !== player.hunter_class) {
    return { ok: false, reason: "This weapon isn't forged for your class." };
  }

  // Rank gate check
  const rankReq     = weapon.rankRequired ?? "e";
  const playerRank  = getRankForLevel(player.level ?? 1);
  if (!meetsRank(playerRank.id, rankReq)) {
    return { ok: false, reason: `You need **${rankLabel(rankReq)}** to forge **${weapon.name}** (you are ${playerRank.label}).` };
  }

  const existing = getInventoryItem(ownerId, weaponId);
  if (existing && existing.quantity > 0) {
    return { ok: false, reason: "You already own this weapon." };
  }

  const missing = missingMaterials(ownerId, weapon.recipe);
  if (missing.length) return { ok: false, reason: "missing_materials", missing };
  if (player.gold < weapon.recipe.gold) {
    return { ok: false, reason: `You need ${weapon.recipe.gold} Gold (have ${player.gold}).` };
  }

  for (const [itemId, need] of Object.entries(weapon.recipe.materials)) {
    addItem(ownerId, itemId, -need);
  }
  db.prepare(`UPDATE players SET gold = gold - ? WHERE user_id = ?`).run(weapon.recipe.gold, ownerId);
  addItem(ownerId, weaponId, 1);

  return { ok: true, weapon };
});

// ── Container builders ────────────────────────────────────────────────────

function buildCraftContainer(player, selectedId, row) {
  const cls = player.hunter_class ? getClass(player.hunter_class) : null;

  if (!cls) {
    return buildContainer({
      title:       `${EMOJIS.SHIELD} Forge`,
      color:       SYSTEM_GOLD,
      description: "You must register and pick a class before you can forge.",
    });
  }

  const playerRank  = getRankForLevel(player.level ?? 1);
  const weapons     = getUnlockedWeapons(cls.id, playerRank.id);
  const locked      = getLockedWeapons(cls.id, playerRank.id);
  const forged      = weapons.filter((w) => (getInventoryItem(player.user_id, w.id)?.quantity ?? 0) > 0);
  const forgeable   = weapons.filter((w) => !forged.includes(w));

  const weaponLines = [
    ...forged.map((w) => `  ${weaponEmoji(w)} ${w.name} — forged`),
    ...forgeable.map((w) => `  ${weaponEmoji(w)} ${w.name} — ${w.recipe.gold}g`),
  ];

  // Locked weapons — just show a hint if any exist, no details
  const hasLocked = locked.length > 0;

  // Selected item detail block
  const selectedItem = selectedId ? getItem(selectedId) : null;
  let detailBlock = [];
  if (selectedItem?.recipe) {
    const missing = missingMaterials(player.user_id, selectedItem.recipe);
    const materialLines = Object.entries(selectedItem.recipe.materials).map(([itemId, need]) => {
      const row  = getInventoryItem(player.user_id, itemId);
      const have = row?.quantity ?? 0;
      const mat  = getItem(itemId);
      const check = have >= need ? EMOJIS.BTN_ACCEPT : EMOJIS.BTN_DECLINE;
      return `  ${check} ${mat.name} — ${have}/${need}`;
    });
    const goldCheck = player.gold >= selectedItem.recipe.gold ? EMOJIS.BTN_ACCEPT : EMOJIS.BTN_DECLINE;
    detailBlock = [
      "",
      `**${selectedItem.name}**`,
      selectedItem.description,
      "```yaml",
      "Materials needed:",
      ...materialLines,
      "",
      `${goldCheck} Gold — ${player.gold}/${selectedItem.recipe.gold}`,
      "```",
      missing.length ? "Kill monsters to gather the missing materials." : "You have everything — forge it below!",
    ];
  }

  return buildContainer({
    title:       `${classEmoji(cls)} ${cls.nameEn} — Forge`,
    color:       SYSTEM_GOLD,
    description: [
      `**Unlocked Weapons** (${forged.length}/${weapons.length} forged) · ${playerRank.label}:`,
      ...(weaponLines.length ? weaponLines : ["  (none available)"]),
      ...(hasLocked ? ["", `${EMOJIS.LOCK} Raise your rank to unlock new weapons.`] : []),
      ...detailBlock,
    ].join("\n"),
    footer: `${EMOJIS.GOLD} ${player.gold} Gold`,
  }, row ? [row] : []);
}

function buildCraftPreviewContainer(player, item, row) {
  const missing = missingMaterials(player.user_id, item.recipe);
  const materialLines = Object.entries(item.recipe.materials).map(([itemId, need]) => {
    const inv  = getInventoryItem(player.user_id, itemId);
    const have = inv?.quantity ?? 0;
    const mat  = getItem(itemId);
    const check = have >= need ? EMOJIS.BTN_ACCEPT : EMOJIS.BTN_DECLINE;
    return `  ${check} ${mat.name} — ${have}/${need}`;
  });
  const goldCheck = player.gold >= item.recipe.gold ? EMOJIS.BTN_ACCEPT : EMOJIS.BTN_DECLINE;
  const imageUrl  = itemImageUrl(item);

  return buildContainer({
    title: `${weaponEmoji(item)} ${item.name}`,
    color: SYSTEM_GOLD,
    description: [
      item.description,
      "",
      "**Materials needed:**",
      ...materialLines,
      "",
      `${goldCheck} Gold — ${player.gold}/${item.recipe.gold}`,
      "",
      missing.length ? "Kill monsters to gather the missing materials." : "You have everything — hit Forge below!",
    ].join("\n"),
    footer: `${EMOJIS.GOLD} ${player.gold} Gold`,
    image: imageUrl ?? undefined,
  }, [row]);
}

function buildConfirmRow(ownerId, itemId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`craft:confirm:${ownerId}:craft:${itemId}`)
      .setLabel("Forge")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_FORGE))
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`craft:back:${ownerId}`)
      .setLabel("Back")
      .setStyle(ButtonStyle.Secondary)
  );
}

function buildCraftRow(ownerId, player) {
  const cls = player.hunter_class ? getClass(player.hunter_class) : null;
  if (!cls) return null;

  const playerRank = getRankForLevel(player.level ?? 1);

  const weaponOptions = getUnlockedWeapons(cls.id, playerRank.id)
    .filter((w) => (getInventoryItem(player.user_id, w.id)?.quantity ?? 0) === 0)
    .map((weapon) => {
      const emoji = parseEmoji(weapon.id);
      const opt = {
        label:       `⚔ Forge: ${weapon.name}`.slice(0, 100),
        description: `${weapon.recipe.gold}g + materials`.slice(0, 100),
        value:       `craft:${weapon.id}`,
      };
      if (emoji) opt.emoji = emoji;
      return opt;
    });

  if (!weaponOptions.length) return null;

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`craft:action:${ownerId}`)
      .setPlaceholder("Forge a legendary weapon…")
      .addOptions(weaponOptions.slice(0, 25))
  );
}

// ── Open / handle ────────────────────────────────────────────────────────

export async function openCraft(interaction) {
  const player = getOrCreatePlayer(interaction.user.id);
  const row    = buildCraftRow(interaction.user.id, player);
  await interaction.reply({
    components: [buildCraftContainer(player, null, row)],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function handleCraftSelect(interaction) {
  const [, , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  const [, itemId] = interaction.values[0].split(":");
  const item = getItem(itemId);
  if (!item) {
    await interaction.reply({ content: "❌ Unknown item.", ephemeral: true });
    return;
  }

  const player = getOrCreatePlayer(ownerId);
  const row    = buildConfirmRow(ownerId, itemId);
  await interaction.update({
    components: [buildCraftPreviewContainer(player, item, row)],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function handleCraftButton(interaction) {
  const [, action, ownerId, , itemId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  if (action === "back") {
    const player = getOrCreatePlayer(ownerId);
    const row    = buildCraftRow(ownerId, player);
    await interaction.update({
      components: [buildCraftContainer(player, null, row)],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  if (action !== "confirm") {
    await interaction.reply({ content: "❌ Unknown action.", ephemeral: true });
    return;
  }

  // Defer immediately — avoids reconstructing the old container to disable it.
  await interaction.deferUpdate();

  let resultText;
  let selectedId = null;

  const result = craftWeapon(ownerId, itemId);
  if (!result.ok) {
    if (result.reason === "missing_materials") {
      const lines = result.missing.map((m) => {
        const mat = getItem(m.itemId);
        return `❌  **${mat.name}** — have ${m.have}, need ${m.need}`;
      });
      resultText = [
        `## 🔨 You can't craft this weapon yet`,
        ``,
        `**Missing materials:**`,
        ...lines,
        ``,
        `Kill monsters in the right zones to gather the materials.`,
      ].join("\n");
      selectedId = itemId;
    } else {
      resultText = `❌ ${result.reason}`;
    }
  } else {
    const statLine = describeWeaponEffect(result.weapon);
    resultText = `✅ Crafted! You obtained **${result.weapon.name}**! Equip it from \`/inventory\`.`
      + (statLine ? `\n${statLine}` : "");
  }

  await interaction.followUp({ content: resultText, ephemeral: true });

  const updatedPlayer = getOrCreatePlayer(ownerId);
  const row           = buildCraftRow(ownerId, updatedPlayer);
  await interaction.editReply({
    components: [buildCraftContainer(updatedPlayer, selectedId, row)],
    flags: MessageFlags.IsComponentsV2,
  });
}
