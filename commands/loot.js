import { SlashCommandBuilder } from "discord.js";
import { openLoot } from "../handlers/lootHandler.js";

export const data = new SlashCommandBuilder()
  .setName("loot")
  .setDescription("View and sell loot dropped by monsters.");

export async function execute(interaction) {
  await openLoot(interaction);
}
