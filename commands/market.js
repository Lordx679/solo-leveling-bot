import { SlashCommandBuilder } from "discord.js";
import { getItem, ITEMS, isLegendaryWeapon } from "../config/items.js";
import { getInventoryItem, getInventory } from "../database/inventory.js";
import { listItem, getActiveListings } from "../database/market.js";
import { systemEmbed, SYSTEM_GOLD, MessageFlags } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { buildMarketContainer } from "../handlers/marketSelect.js";

export const data = new SlashCommandBuilder()
  .setName("market")
  .setDescription("The player-to-player marketplace.")
  .addSubcommand((sub) =>
    sub
      .setName("list")
      .setDescription("List an item for sale.")
      .addStringOption((opt) =>
        opt
          .setName("item_id")
          .setDescription("Item to sell (start typing to search)")
          .setRequired(true)
          .setAutocomplete(true)
      )
      .addIntegerOption((opt) =>
        opt.setName("quantity").setDescription("Quantity to sell").setRequired(true).setMinValue(1)
      )
      .addIntegerOption((opt) =>
        opt.setName("price").setDescription("Price per unit (Gold)").setRequired(true).setMinValue(1)
      )
  )
  .addSubcommand((sub) => sub.setName("view").setDescription("View active market listings."));

/** Autocomplete: show items the player actually owns, filtered by query. */
export async function autocomplete(interaction) {
  const focused = interaction.options.getFocused().toLowerCase();
  const rows    = getInventory(interaction.user.id);
  const choices = rows
    .filter(r => r.quantity > 0 && !isLegendaryWeapon(r.item_id))
    .map(r => ({ name: `${getItem(r.item_id).name} ×${r.quantity}`, value: r.item_id }))
    .filter(c => c.name.toLowerCase().includes(focused))
    .slice(0, 25);
  await interaction.respond(choices);
}

export async function execute(interaction) {
  const sub = interaction.options.getSubcommand();

  if (sub === "list") {
    const itemId = interaction.options.getString("item_id");
    const quantity = interaction.options.getInteger("quantity");
    const price = interaction.options.getInteger("price");

    if (isLegendaryWeapon(itemId)) {
      await interaction.reply({
        content: `${EMOJIS.BTN_DECLINE} Legendary class weapons are class-bound and cannot be traded on the market.`,
        ephemeral: true,
      });
      return;
    }

    const owned = getInventoryItem(interaction.user.id, itemId);
    if (!owned || owned.quantity < quantity) {
      await interaction.reply({
        content: `${EMOJIS.BTN_DECLINE} You don't have ${quantity}x **${getItem(itemId).name}** to sell.`,
        ephemeral: true,
      });
      return;
    }

    const listed = listItem(interaction.user.id, itemId, quantity, price);
    if (!listed) {
      await interaction.reply({ content: `${EMOJIS.BTN_DECLINE} Inventory error. Try again.`, ephemeral: true });
      return;
    }

    const embed = systemEmbed({
      title: `${EMOJIS.GOLD} Listing Created`,
      color: SYSTEM_GOLD,
      description: `Listed **${quantity}x ${getItem(itemId).name}** at ${price} Gold each.`,
    });
    await interaction.reply({ embeds: [embed] });
    return;
  }

  if (sub === "view") {
    const listings = getActiveListings();
    await interaction.reply({
      components: [buildMarketContainer(listings, interaction.user.id)],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

}
