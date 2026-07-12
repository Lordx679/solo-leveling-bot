import { StringSelectMenuBuilder, ActionRowBuilder } from "discord.js";
import { purchaseListing, getActiveListings } from "../database/market.js";
import { getItem } from "../config/items.js";
import { buildContainer, SYSTEM_GOLD, REJECTION_MESSAGE, MessageFlags } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { parseEmoji } from "../utils/parseEmoji.js";

const MAX_SELECT_OPTIONS = 25;
// Discord caps a message at 5 action rows, so at most 5 category dropdowns can
// be shown at once. Order here also controls display order in the container.
const MAX_CATEGORY_ROWS = 5;

// Section definitions used to split listings into separate dropdowns/blocks
// instead of one flat mixed list. `test` runs against the item config.
const CATEGORIES = [
  { key: "armor",         label: `🛡️ Armor`,               test: (i) => Boolean(i.armor) },
  { key: "weapon",        label: `⚔️ Weapons`,              test: (i) => Boolean(i.weapon || i.magicWeapon) },
  { key: "relic",         label: `🔮 Relics`,               test: (i) => Boolean(i.relic) },
  { key: "potion",        label: `🧪 Potions & Buffs`,      test: (i) => Boolean(i.heal || i.buff) },
  { key: "tome",          label: `📘 Tomes`,                test: (i) => Boolean(i.statUp || i.classChange) },
  { key: "material",      label: `📦 Materials & Other`,    test: () => true }, // catch-all, must stay last
];

function categorize(itemId) {
  const item = getItem(itemId);
  return CATEGORIES.find((c) => c.test(item)) ?? CATEGORIES[CATEGORIES.length - 1];
}

/** Groups active listings by category, preserving CATEGORIES order; drops empty groups. */
function groupListings(listings) {
  const groups = new Map();
  for (const listing of listings) {
    const cat = categorize(listing.item_id);
    if (!groups.has(cat.key)) groups.set(cat.key, { ...cat, listings: [] });
    groups.get(cat.key).listings.push(listing);
  }
  return CATEGORIES
    .map((c) => groups.get(c.key))
    .filter(Boolean);
}

function buildCategorySelectRow(group, ownerId) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`market:buy:${group.key}:${ownerId}`)
      .setPlaceholder(`${group.label} — select a listing to purchase...`)
      .addOptions(
        group.listings.slice(0, MAX_SELECT_OPTIONS).map((l) => {
          const item  = getItem(l.item_id);
          const emoji = parseEmoji(l.item_id);
          const option = {
            label:       `${item.name} x${l.quantity} — ${l.price * l.quantity} Gold`,
            description: `Listing #${l.listing_id} • sold by another Hunter`,
            value:       String(l.listing_id),
          };
          if (emoji) option.emoji = emoji;
          return option;
        })
      )
  );
}

export function buildMarketContainer(listings, ownerId) {
  if (listings.length === 0) {
    return buildContainer({
      title: `${EMOJIS.GOLD} Global Market`,
      description: "No active listings right now. Be the first to `/market list`!",
      color: SYSTEM_GOLD,
    });
  }

  const groups = groupListings(listings);

  const description = groups
    .map((g) => [
      `**${g.label}**`,
      "```yaml",
      ...g.listings.map((l) => {
        const item = getItem(l.item_id);
        return `#${l.listing_id} ${item.name.padEnd(16)} x${l.quantity} @ ${l.price}g`;
      }),
      "```",
    ].join("\n"))
    .join("\n");

  const rows = groups.slice(0, MAX_CATEGORY_ROWS).map((g) => buildCategorySelectRow(g, ownerId));

  return buildContainer({
    title: `${EMOJIS.GOLD} Global Market`,
    description,
    color: SYSTEM_GOLD,
  }, rows);
}


export async function handleMarketBuySelect(interaction) {
  // customId format: market:buy:<category>:<ownerId>
  const [, , , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // Defer immediately — avoids reconstructing the old container to disable it.
  await interaction.deferUpdate();

  const listingId = Number(interaction.values[0]);
  const result    = purchaseListing(ownerId, listingId);

  if (!result.ok) {
    await interaction.followUp({ content: `❌ ${result.reason}`, ephemeral: true });
  } else {
    const item = getItem(result.itemId);
    await interaction.followUp({
      content: `✅ Purchased **${item.name}** x${result.quantity} for ${result.totalCost} Gold.`,
      ephemeral: true,
    });
  }

  const listings = getActiveListings();
  await interaction.editReply({
    components: [buildMarketContainer(listings, ownerId)],
    flags: MessageFlags.IsComponentsV2,
  });
}
