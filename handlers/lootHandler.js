// -----------------------------------------------------------------------
// Loot inventory — shows only mob drop items and lets the player sell them.
// -----------------------------------------------------------------------
import { StringSelectMenuBuilder, ActionRowBuilder } from "discord.js";
import { getItem, isSellable } from "../config/items.js";
import { getOrCreatePlayer, updateGold, getActiveBuffs } from "../database/players.js";
import { getInventory, getInventoryItem, addItem } from "../database/inventory.js";
import { EMOJIS, ITEM_EMOJIS } from "../config/emojis.js";
import { buildContainer, MessageFlags, REJECTION_MESSAGE } from "../utils/embeds.js";
import { toButtonEmoji } from "../utils/parseEmoji.js";

/** Returns the Gold Sigil sell bonus multiplier (additive on top of 1.0). */
function getGoldSigilBonus(player) {
  if (!player.equipped_passive_relic) return 0;
  const relic = getItem(player.equipped_passive_relic);
  if (relic?.passiveEffect?.type !== "gold_bonus") return 0;
  return relic.passiveEffect.value;
}

// ── Helpers ─────────────────────────────────────────────────────────────

function getLootRows(userId) {
  return getInventory(userId).filter((row) => isSellable(row.item_id));
}

function totalWorth(rows, goldBuff) {
  return rows.reduce((sum, row) => {
    const item  = getItem(row.item_id);
    const price = item.sellPrice ?? 30;
    return sum + price * row.quantity * (goldBuff ? 2 : 1);
  }, 0);
}

// ── Container builder ────────────────────────────────────────────────────

function buildLootContainer(player, lootRows, selectRow) {
  const buffs  = getActiveBuffs(player);
  const buffed = Boolean(buffs.gold);

  if (!lootRows.length) {
    return buildContainer({
      title: `${EMOJIS.BTN_ITEM} Loot Bag`,
      description: "Your loot bag is empty.\nKill monsters to collect drops, then sell them here for Gold.",
      footer: `${EMOJIS.GOLD} ${player.gold} Gold`,
    });
  }

  const lines = lootRows.map((row) => {
    const item   = getItem(row.item_id);
    const price  = item.sellPrice ?? 30;
    const actual = buffed ? price * 2 : price;
    const total  = actual * row.quantity;
    const emoji  = ITEM_EMOJIS[row.item_id] ?? EMOJIS.BTN_ITEM;
    return `${emoji} **${item.name}** ×${row.quantity} — ${actual}g each *(${total}g total)*`;
  });

  const worth = totalWorth(lootRows, buffed);

  return buildContainer({
    title: `${EMOJIS.BTN_ITEM} Loot Bag`,
    description: lines.join("\n"),
    footer: [
      `Total worth: ${worth}g`,
      buffed ? " (×2 Gold Buff active!)" : "",
      `  •  ${EMOJIS.GOLD} ${player.gold} Gold in wallet`,
    ].join(""),
  }, selectRow ? [selectRow] : []);
}

// ── Select menu ──────────────────────────────────────────────────────────

function buildLootSelectRow(ownerId, lootRows, buffs) {
  if (!lootRows.length) return null;

  const buffed  = Boolean(buffs.gold);
  const options = [];

  for (const row of lootRows) {
    const item      = getItem(row.item_id);
    const price     = item.sellPrice ?? 30;
    const total     = (buffed ? price * 2 : price) * row.quantity;
    const emojiStr  = ITEM_EMOJIS[row.item_id];
    const emojiMatch = emojiStr?.match(/^<a?:(\w+):(\d+)>$/);
    const emoji = emojiMatch ? { name: emojiMatch[1], id: emojiMatch[2] } : { name: "💰" };
    options.push({
      label:       `Sell: ${item.name} ×${row.quantity}`,
      description: `${total}g${buffed ? " (×2 buff)" : ""}`,
      value:       `sell:${row.item_id}`,
      emoji,
    });
  }

  if (lootRows.length > 1) {
    const grand = totalWorth(lootRows, buffed);
    options.push({
      label:       "Sell Everything",
      description: `${grand}g total${buffed ? " (×2 buff)" : ""}`,
      value:       "sell_all",
      emoji:       toButtonEmoji(EMOJIS.GEM),
    });
  }

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`loot:action:${ownerId}`)
      .setPlaceholder("Choose loot to sell…")
      .addOptions(options.slice(0, 25))
  );
}

// ── Open ─────────────────────────────────────────────────────────────────

export async function openLoot(interaction) {
  const player   = getOrCreatePlayer(interaction.user.id);
  const lootRows = getLootRows(interaction.user.id);
  const buffs    = getActiveBuffs(player);
  const row      = buildLootSelectRow(interaction.user.id, lootRows, buffs);

  await interaction.reply({
    components: [buildLootContainer(player, lootRows, row)],
    flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
  });
}

// ── Handle select ─────────────────────────────────────────────────────────

export async function handleLootSelect(interaction) {
  const [, , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    return interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
  }

  // Defer immediately — avoids reconstructing the old container to disable it.
  await interaction.deferUpdate();

  const player = getOrCreatePlayer(ownerId);
  const buffs  = getActiveBuffs(player);
  const buffed = Boolean(buffs.gold);
  const choice = interaction.values[0];

  let resultText;

  const sigilBonus = getGoldSigilBonus(player);
  const sellMult   = (buffed ? 2 : 1) * (1 + sigilBonus);
  const sigilTag   = sigilBonus > 0 ? ` *(+${Math.round(sigilBonus * 100)}% Gold Sigil)*` : "";

  if (choice === "sell_all") {
    const lootRows = getLootRows(ownerId);
    if (!lootRows.length) {
      resultText = `${EMOJIS.BTN_DECLINE} You have no loot to sell.`;
    } else {
      let grand = 0;
      for (const row of lootRows) {
        const item  = getItem(row.item_id);
        const price = item.sellPrice ?? 30;
        const earn  = Math.round(price * sellMult) * row.quantity;
        addItem(ownerId, row.item_id, -row.quantity);
        grand += earn;
      }
      updateGold(ownerId, grand);
      resultText = `${EMOJIS.GOLD} Sold everything for **${grand} Gold**!${buffed ? " *(×2 Gold Buff)*" : ""}${sigilTag}`;
    }
  } else {
    const itemId = choice.slice(5);
    const invRow = getInventoryItem(ownerId, itemId);
    const item   = getItem(itemId);

    if (!invRow || invRow.quantity <= 0) {
      resultText = `${EMOJIS.BTN_DECLINE} You have no **${item.name}** to sell.`;
    } else {
      const price = item.sellPrice ?? 30;
      const earn  = Math.round(price * sellMult) * invRow.quantity;
      addItem(ownerId, itemId, -invRow.quantity);
      updateGold(ownerId, earn);
      resultText = `${EMOJIS.GOLD} Sold **${item.name}** ×${invRow.quantity} for **${earn} Gold**!${buffed ? " *(×2 buff)*" : ""}${sigilTag}`;
    }
  }

  await interaction.followUp({ content: resultText, ephemeral: true });

  // Refresh the loot bag
  const updated   = getOrCreatePlayer(ownerId);
  const freshRows = getLootRows(ownerId);
  const freshBufs = getActiveBuffs(updated);
  const newRow    = buildLootSelectRow(ownerId, freshRows, freshBufs);

  await interaction.editReply({
    components: [buildLootContainer(updated, freshRows, newRow)],
    flags: MessageFlags.IsComponentsV2,
  });
}
