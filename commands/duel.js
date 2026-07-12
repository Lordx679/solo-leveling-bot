import { SlashCommandBuilder } from "discord.js";
import { startDuelChallenge } from "../handlers/pvp/duel.js";

export const data = new SlashCommandBuilder()
  .setName("duel")
  .setDescription("Challenge another Hunter to a PvP duel.")
  .addUserOption((opt) =>
    opt.setName("opponent")
      .setDescription("The Hunter you want to challenge")
      .setRequired(true)
  );

export async function execute(interaction) {
  const opponent = interaction.options.getUser("opponent");
  await startDuelChallenge(interaction, opponent);
}
