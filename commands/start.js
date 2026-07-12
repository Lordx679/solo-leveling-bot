import {
  SlashCommandBuilder,
  ModalBuilder,
  ActionRowBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
} from "discord.js";
import { isRegistered } from "../database/players.js";
import { EMOJIS } from "../config/emojis.js";

export const data = new SlashCommandBuilder()
  .setName("start")
  .setDescription("Log in to the Hunters' world and create your hunter card.");

export async function execute(interaction) {
  // Already registered? Show their card instead of re-registering
  if (isRegistered(interaction.user.id)) {
    // Defer immediately — canvas rendering can exceed the 3-second acknowledgment window.
    await interaction.deferReply({ ephemeral: true });
    const { renderHunterCard } = await import("../canvas/hunterCardRenderer.js");
    const { getPlayer } = await import("../database/players.js");
    const player = getPlayer(interaction.user.id);
    const attachment = await renderHunterCard(player);
    await interaction.editReply({
      content: `${EMOJIS.BTN_ACCEPT} You're already registered! Here's your hunter card:`,
      files: [attachment],
    });
    return;
  }

  // Show registration modal
  const modal = new ModalBuilder()
    .setCustomId("register_modal")
    .setTitle("⚔️ Hunter Registration");

  const nameInput = new TextInputBuilder()
    .setCustomId("hunter_name")
    .setLabel("Your Name")
    .setPlaceholder("Enter your name...")
    .setStyle(TextInputStyle.Short)
    .setMinLength(2)
    .setMaxLength(32)
    .setRequired(true);

  const ageInput = new TextInputBuilder()
    .setCustomId("hunter_age")
    .setLabel("Your Age")
    .setPlaceholder("e.g. 20")
    .setStyle(TextInputStyle.Short)
    .setMinLength(1)
    .setMaxLength(3)
    .setRequired(true);

  modal.addComponents(
    new ActionRowBuilder().addComponents(nameInput),
    new ActionRowBuilder().addComponents(ageInput)
  );

  await interaction.showModal(modal);
}
