import { SlashCommandBuilder } from "discord.js";
import { openCraft } from "../handlers/craftingHandler.js";

export const data = new SlashCommandBuilder()
  .setName("craft")
  .setDescription("Forge your class's legendary weapon from monster drop materials and Gold.");

export async function execute(interaction) {
  await openCraft(interaction);
}
