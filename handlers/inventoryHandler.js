import {
  StringSelectMenuBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
} from "discord.js";
import { getItem, isArmor, isRelic, isSellable, isLegendaryWeapon, isMagicWeapon } from "../config/items.js";
import { getOrCreatePlayer, updateHp, updateMana, activateBuff, equipArmor, equipRelic, equipPassiveRelic, equipWeapon, updateGold, getActiveBuffs } from "../database/players.js";
import { getInventory, addItem, getInventoryItem } from "../database/inventory.js";
import { buildContainer, systemEmbed, SYSTEM_BLUE, REJECTION_MESSAGE } from "../utils/embeds.js";
import { EMOJIS, ITEM_EMOJIS } from "../config/emojis.js";
import { parseEmoji, toButtonEmoji } from "../utils/parseEmoji.js";
import { renderInventoryImage } from "../canvas/inventoryRenderer.js";

// ── Constants ──────────────────────────────────────────────────────────────

const ITEMS_PER_PAGE = 20;

// ── Helpers ────────────────────────────────────────────────────────────────

function isConsumable(item) {
  return Boolean(item.heal || item.buff);
}

/** Group inventory rows by category. */
function categorize(rows) {
  const consumables  = [];
  const armors       = [];
  const relics       = [];
  const magicWeapons = [];
  const weapons      = [];
  const loot         = [];
  const misc         = [];

  for (const row of rows) {
    const item = getItem(row.item_id);
    if (isConsumable(item))              consumables.push({ row, item });
    else if (isArmor(row.item_id))       armors.push({ row, item });
    else if (isRelic(row.item_id))       relics.push({ row, item });
    else if (isMagicWeapon(row.item_id)) magicWeapons.push({ row, item });
    else if (isLegendaryWeapon(row.item_id)) weapons.push({ row, item });
    else if (isSellable(row.item_id))    loot.push({ row, item });
    else misc.push({ row, item });
  }

  return { consumables, armors, relics, magicWeapons, weapons, loot, misc };
}

function formatMinutes(ms) {
  return Math.round(ms / 60000);
}

// ── Grid item ordering (matches what's drawn in the inventory image) ───────
// Consumables → Armor → Relics → Magic weapons → Legendary weapons → Loot →
// leftover misc. Starter weapons (item.weapon === true) are excluded — they
// live in the equipment row image, not the paginated grid.

function buildGridEntries(rows) {
  const { consumables, armors, relics, magicWeapons, weapons, loot, misc } = categorize(rows);
  const nonWeaponMisc = misc.filter(({ item }) => !item.weapon);
  return [...consumables, ...armors, ...relics, ...magicWeapons, ...weapons, ...loot, ...nonWeaponMisc];
}

// ── Build a select option for a single grid entry (or null if not actionable) ─

function buildOptionForEntry(player, row, item) {
  const emoji = parseEmoji(row.item_id);
  let opt;

  if (isConsumable(item)) {
    opt = {
      label:       `Use: ${item.name} ×${row.quantity}`.slice(0, 100),
      description: item.description.slice(0, 100),
      value:       `use:${row.item_id}`,
    };
  } else if (isArmor(row.item_id)) {
    const equipped = player.equipped_armor === row.item_id;
    opt = equipped
      ? { label: `Unequip: ${item.name}`.slice(0, 100),
          description: `Currently equipped (+${item.defense} DEF). Click to remove.`,
          value: `unequip_armor:${row.item_id}` }
      : { label: `Equip: ${item.name}`.slice(0, 100),
          description: `+${item.defense} DEF. Replaces current armor.`,
          value: `equip_armor:${row.item_id}` };
  } else if (isRelic(row.item_id)) {
    const equipped = player.equipped_passive_relic === row.item_id;
    opt = equipped
      ? { label: `Unequip: ${item.name}`.slice(0, 100),
          description: "Currently equipped. Click to remove.",
          value: `unequip_passive_relic:${row.item_id}` }
      : { label: `Equip: ${item.name}`.slice(0, 100),
          description: item.description.slice(0, 100),
          value: `equip_passive_relic:${row.item_id}` };
  } else if (isMagicWeapon(row.item_id)) {
    const equipped = player.equipped_relic === row.item_id;
    opt = equipped
      ? { label: `Unequip: ${item.name}`.slice(0, 100),
          description: "Currently equipped. Click to remove.",
          value: `unequip_relic:${row.item_id}` }
      : { label: `Equip: ${item.name}`.slice(0, 100),
          description: item.description.slice(0, 100),
          value: `equip_relic:${row.item_id}` };
  } else if (isLegendaryWeapon(row.item_id)) {
    const equipped = player.equipped_weapon === row.item_id;
    opt = equipped
      ? { label: `Unequip: ${item.name}`.slice(0, 100),
          description: "Currently equipped. Click to remove.",
          value: `unequip_weapon:${row.item_id}` }
      : { label: `Equip: ${item.name}`.slice(0, 100),
          description: item.description.slice(0, 100),
          value: `equip_weapon:${row.item_id}` };
  } else if (isSellable(row.item_id)) {
    const price = item.sellPrice ?? 30;
    opt = {
      label:       `Sell: ${item.name} ×${row.quantity}`.slice(0, 100),
      description: `Sell for ${price} gold each.`.slice(0, 100),
      value:       `sell:${row.item_id}`,
    };
  } else {
    return null; // no action available for this item
  }

  if (emoji) opt.emoji = emoji;
  return opt;
}

/** Build select options for a page's worth of grid entries. */
function buildOptionsForPage(player, pageEntries) {
  const options = [];
  for (const { row, item } of pageEntries) {
    const opt = buildOptionForEntry(player, row, item);
    if (opt) options.push(opt);
  }
  return options;
}

// ── Navigation row (◀ / ▶) ────────────────────────────────────────────────

function buildNavRow(ownerId, page, totalPages) {
  const prevBtn = new ButtonBuilder()
    .setCustomId(`inventory:page:${ownerId}:${page - 1}`)
    .setLabel("◀")
    .setStyle(ButtonStyle.Primary)
    .setDisabled(page === 0);

  const pageIndicator = new ButtonBuilder()
    .setCustomId(`inventory:noop:${ownerId}`)
    .setLabel(`${page + 1} / ${totalPages}`)
    .setStyle(ButtonStyle.Secondary)
    .setDisabled(true);

  const nextBtn = new ButtonBuilder()
    .setCustomId(`inventory:page:${ownerId}:${page + 1}`)
    .setLabel("▶")
    .setStyle(ButtonStyle.Primary)
    .setDisabled(page >= totalPages - 1);

  return new ActionRowBuilder().addComponents(prevBtn, pageIndicator, nextBtn);
}

// ── Select menu for current page ───────────────────────────────────────────

function buildSelectRow(ownerId, pageOptions) {
  if (!pageOptions.length) return null;
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`inventory:action:${ownerId}`)
      .setPlaceholder("Use, equip, or unequip an item…")
      .addOptions(pageOptions)
  );
}

// ── Embed builder (text fallback) ──────────────────────────────────────────

export function buildInventoryEmbed(player, rows) {
  const { consumables, armors, relics, magicWeapons, weapons, misc } = categorize(rows);
  const lines = [];

  if (consumables.length) {
    lines.push(`**${EMOJIS.BTN_FORGE} Consumables**`);
    for (const { row, item } of consumables) {
      const qty = row.quantity > 1 ? ` ×${row.quantity}` : "";
      lines.push(`  ${item.name}${qty} — ${item.description}`);
    }
  }

  if (armors.length || relics.length) {
    if (lines.length) lines.push("");
    lines.push(`**${EMOJIS.SHIELD} Equipment**`);
    for (const { row, item } of armors) {
      const qty = row.quantity > 1 ? ` ×${row.quantity}` : "";
      const tag = player.equipped_armor === row.item_id ? " ✦ EQUIPPED" : "";
      lines.push(`  ${item.name}${qty}${tag} — DEF +${item.defense}`);
    }
    for (const { row, item } of relics) {
      const qty = row.quantity > 1 ? ` ×${row.quantity}` : "";
      const tag = player.equipped_passive_relic === row.item_id ? " ✦ EQUIPPED" : "";
      lines.push(`  ${item.name}${qty}${tag}`);
    }
  }

  if (magicWeapons.length) {
    if (lines.length) lines.push("");
    lines.push(`**${EMOJIS.SPARKLE} Magic Weapons**`);
    for (const { row, item } of magicWeapons) {
      const tag = player.equipped_relic === row.item_id ? " ✦ EQUIPPED" : "";
      const emojiStr = ITEM_EMOJIS[row.item_id] ?? EMOJIS.STAT_INT;
      lines.push(`  ${emojiStr} ${item.name}${tag} — ${item.description}`);
    }
  }

  if (weapons.length) {
    if (lines.length) lines.push("");
    lines.push(`**${EMOJIS.SWORD} Legendary Weapons**`);
    for (const { row, item } of weapons) {
      const tag = player.equipped_weapon === row.item_id ? " ✦ EQUIPPED" : "";
      const emojiStr = ITEM_EMOJIS[row.item_id] ?? EMOJIS.SWORD;
      lines.push(`  ${emojiStr} ${item.name}${tag} — ${item.description}`);
    }
  }

  if (misc.length) {
    if (lines.length) lines.push("");
    lines.push(`**${EMOJIS.STATS} Materials**`);
    for (const { row, item } of misc) {
      lines.push(`  ${item.name} ×${row.quantity}`);
    }
  }

  return systemEmbed({
    title: `${EMOJIS.SHIELD} Inventory`,
    description: lines.length
      ? lines.join("\n")
      : "Your inventory is empty.\nDefeat monsters or visit the shop to collect items.",
    color: SYSTEM_BLUE,
    footer: `HP ${player.hp}/${player.max_hp}  •  ${EMOJIS.GOLD} ${player.gold} Gold`,
  });
}

// ── Container builder ──────────────────────────────────────────────────────

function buildInventoryContainer(selectRow, navRow) {
  const container = new ContainerBuilder()
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL("attachment://inventory.png")
      )
    );
  if (navRow)    container.addActionRowComponents(navRow);
  if (selectRow) container.addActionRowComponents(selectRow);
  return container;
}

// ── Shared reply helper ────────────────────────────────────────────────────

async function refreshInventoryReply(interaction, player, rows, page) {
  const gridEntries = buildGridEntries(rows);
  const totalPages  = Math.max(1, Math.ceil(gridEntries.length / ITEMS_PER_PAGE));
  const safePage    = Math.min(page, totalPages - 1);
  const pageEntries = gridEntries.slice(safePage * ITEMS_PER_PAGE, (safePage + 1) * ITEMS_PER_PAGE);
  const pageOptions = buildOptionsForPage(player, pageEntries);
  const pageRows    = pageEntries.map((e) => e.row);

  const selectRow = buildSelectRow(interaction.user.id, pageOptions);
  const navRow    = buildNavRow(interaction.user.id, safePage, totalPages);

  try {
    const attachment = await renderInventoryImage(player, rows, pageRows);
    const container  = buildInventoryContainer(selectRow, navRow);
    await interaction.editReply({
      components: [container],
      files:      [attachment],
      flags:      MessageFlags.IsComponentsV2,
    });
  } catch (err) {
    console.error("[inventoryHandler] Image render failed, falling back to embed:", err);
    const embed = buildInventoryEmbed(player, rows);
    const extraRows = [
      ...(navRow    ? [navRow]    : []),
      ...(selectRow ? [selectRow] : []),
    ];
    await interaction.editReply({
      components: [buildContainer({
        title:       embed.data.title,
        description: embed.data.description,
        footer:      embed.data.footer?.text,
        color:       embed.data.color,
      }, extraRows)],
      flags: MessageFlags.IsComponentsV2,
    });
  }
}

// ── Open inventory ─────────────────────────────────────────────────────────

export async function openInventory(interaction) {
  await interaction.deferReply();
  const player = getOrCreatePlayer(interaction.user.id);
  const rows   = getInventory(interaction.user.id);
  await refreshInventoryReply(interaction, player, rows, 0);
}

// ── Handle page button ─────────────────────────────────────────────────────

export async function handleInventoryPage(interaction) {
  const [, , ownerId, pageStr] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  await interaction.deferUpdate();
  const player = getOrCreatePlayer(ownerId);
  const rows   = getInventory(ownerId);
  await refreshInventoryReply(interaction, player, rows, parseInt(pageStr, 10) || 0);
}

// ── Handle select-menu action ──────────────────────────────────────────────

export async function handleInventorySelect(interaction) {
  const [, , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  await interaction.deferUpdate();

  const value    = interaction.values[0];
  const colonIdx = value.indexOf(":");
  const action   = value.slice(0, colonIdx);
  const itemId   = value.slice(colonIdx + 1);
  const item     = getItem(itemId);
  let resultText;

  if (action === "use") {
    const removed = addItem(ownerId, itemId, -1);
    if (!removed) {
      resultText = `${EMOJIS.BTN_DECLINE} You don't have any **${item.name}** left.`;
    } else if (item.heal) {
      updateHp(ownerId, item.heal);
      updateMana(ownerId, 50);
      const after = getOrCreatePlayer(ownerId);
      resultText = `${EMOJIS.BTN_ACCEPT} You used **${item.name}** and restored ${item.heal} HP and 50 Mana. (${after.hp}/${after.max_hp} HP, ${after.mana}/${after.max_mana} MP)`;
    } else if (item.buff) {
      activateBuff(ownerId, item.buff, item.durationMs);
      resultText = `${EMOJIS.BTN_ACCEPT} You used **${item.name}**! ×${item.multiplier} ${item.buff.toUpperCase()} for ${formatMinutes(item.durationMs)} minutes.`;
    } else {
      resultText = `${EMOJIS.BTN_ACCEPT} You used **${item.name}**.`;
    }
  } else if (action === "equip_armor") {
    equipArmor(ownerId, itemId, item.defense);
    resultText = `${EMOJIS.BTN_ACCEPT} Equipped **${item.name}** (+${item.defense} DEF).`;
  } else if (action === "unequip_armor") {
    equipArmor(ownerId, null, 0);
    resultText = `${EMOJIS.BTN_ACCEPT} Unequipped **${item.name}**.`;
  } else if (action === "equip_relic") {
    equipRelic(ownerId, itemId);
    resultText = `${EMOJIS.BTN_ACCEPT} Equipped **${item.name}**.`;
  } else if (action === "unequip_relic") {
    equipRelic(ownerId, null);
    resultText = `${EMOJIS.BTN_ACCEPT} Unequipped **${item.name}**.`;
  } else if (action === "equip_passive_relic") {
    equipPassiveRelic(ownerId, itemId);
    resultText = `${EMOJIS.BTN_ACCEPT} Equipped **${item.name}**.`;
  } else if (action === "unequip_passive_relic") {
    equipPassiveRelic(ownerId, null);
    resultText = `${EMOJIS.BTN_ACCEPT} Unequipped **${item.name}**.`;
  } else if (action === "equip_weapon") {
    equipWeapon(ownerId, itemId);
    const afterEquip = getOrCreatePlayer(ownerId);
    resultText = afterEquip.equipped_weapon === itemId
      ? `${EMOJIS.SWORD} Equipped **${item.name}**.`
      : `${EMOJIS.BTN_DECLINE} You can't equip **${item.name}** — it isn't forged for your class.`;
  } else if (action === "unequip_weapon") {
    equipWeapon(ownerId, null);
    resultText = `${EMOJIS.BTN_ACCEPT} Unequipped **${item.name}**.`;
  } else if (action === "sell") {
    const invRow = getInventoryItem(ownerId, itemId);
    if (!invRow || invRow.quantity <= 0) {
      resultText = `${EMOJIS.BTN_DECLINE} You have no **${item.name}** to sell.`;
    } else {
      const price     = item.sellPrice ?? 30;
      const qty       = invRow.quantity;
      const seller    = getOrCreatePlayer(ownerId);
      const buffs     = getActiveBuffs(seller);
      const totalGold = buffs.gold ? price * qty * 2 : price * qty;
      addItem(ownerId, itemId, -qty);
      updateGold(ownerId, totalGold);
      resultText = buffs.gold
        ? `${EMOJIS.GOLD} Sold **${item.name}** ×${qty} for **${totalGold} Gold**! *(×2 Gold Buff active)*`
        : `${EMOJIS.GOLD} Sold **${item.name}** ×${qty} for **${totalGold} Gold**!`;
    }
  } else {
    resultText = `${EMOJIS.BTN_DECLINE} Unknown action.`;
  }

  await interaction.followUp({ content: resultText, ephemeral: true });

  const updatedPlayer = getOrCreatePlayer(ownerId);
  const updatedRows   = getInventory(ownerId);
  // Stay on page 0 after action — list may have shifted
  await refreshInventoryReply(interaction, updatedPlayer, updatedRows, 0);
}
