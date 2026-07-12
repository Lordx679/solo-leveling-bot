import { ActionRowBuilder, StringSelectMenuBuilder } from "discord.js";
import { generateNpcScene } from "../../canvas/sceneAssembler.js";
import { buildContainer, REJECTION_MESSAGE, MessageFlags } from "../../utils/embeds.js";
import { EMOJIS } from "../../config/emojis.js";
import { SHOP_STOCK, getItem } from "../../config/items.js";
import { getInventory } from "../../database/inventory.js";
import { addItem } from "../../database/inventory.js";
import { updateGold, getPlayer } from "../../database/players.js";
import { parseEmoji } from "../../utils/parseEmoji.js";

function shopSelectRow(ownerId) {
  const buyOptions = SHOP_STOCK.map((itemId) => {
    const item  = getItem(itemId);
    const emoji = parseEmoji(itemId);
    const option = {
      label:       `Buy: ${item.name} — ${item.buyPrice} Gold`,
      description: item.description.slice(0, 100),
      value:       `buy:${itemId}`,
    };
    if (emoji) option.emoji = emoji;
    return option;
  });

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`shop:trade:${ownerId}`)
      .setPlaceholder("Buy or sell an item...")
      .addOptions(buyOptions)
  );
}

export async function openMerchantShop(interaction) {
  const attachment = await generateNpcScene("market_man.png");
  await interaction.editReply({
    components: [buildContainer({
      title: `${EMOJIS.GOLD} NPC Merchant`,
      description: [
        "The merchant eyes your coin purse.",
        "```yaml",
        ...SHOP_STOCK.map((id) => {
          const item = getItem(id);
          return `${item.name.padEnd(16)} : ${item.buyPrice} Gold`;
        }),
        "```",
      ].join("\n"),
      image: "attachment://scene.png",
    }, [shopSelectRow(interaction.user.id)])],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function handleShopSelect(interaction) {
  const [, , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // Defer immediately — avoids reconstructing the old container to disable it.
  await interaction.deferUpdate();

  const [action, itemId] = interaction.values[0].split(":");
  const item   = getItem(itemId);
  const player = getPlayer(ownerId);

  let resultText;
  if (action === "buy") {
    if (player.gold < item.buyPrice) {
      resultText = `You can't afford **${item.name}** (${item.buyPrice} Gold).`;
    } else {
      updateGold(ownerId, -item.buyPrice);
      addItem(ownerId, itemId, 1);
      resultText = `You bought **${item.name}** for ${item.buyPrice} Gold.`;
    }
  } else {
    resultText = "Unknown transaction.";
  }

  await interaction.editReply({
    components: [buildContainer({
      title:       `${EMOJIS.GOLD} NPC Merchant`,
      description: resultText,
      image:       "attachment://scene.png",
    }, [shopSelectRow(ownerId)])],
    flags: MessageFlags.IsComponentsV2,
  });
}
