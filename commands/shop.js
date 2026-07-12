import { SlashCommandBuilder } from "discord.js";
import { openMarketShop } from "../handlers/marketShop.js";

export const data = new SlashCommandBuilder()
  .setName("shop")
  .setDescription("Buy buff potions, armor, and relics from the NPC market using Gold.");

export async function execute(interaction) {
  await openMarketShop(interaction);
}
