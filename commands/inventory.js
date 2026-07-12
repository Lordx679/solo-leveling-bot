import { SlashCommandBuilder } from "discord.js";
import { openInventory } from "../handlers/inventoryHandler.js";

export const data = new SlashCommandBuilder()
  .setName("inventory")
  .setDescription("Open your inventory to use consumables or equip gear.");

export async function execute(interaction) {
  await openInventory(interaction);
}
