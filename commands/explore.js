import { SlashCommandBuilder } from "discord.js";
import { EMOJIS } from "../config/emojis.js";
import { checkCooldown } from "../handlers/explore/cooldown.js";
import { openGateEntry } from "../handlers/explore/gate.js";
import { getOrCreatePlayer, setLastExplore } from "../database/players.js";
import { incrementQuestProgress } from "../database/quests.js";

export const data = new SlashCommandBuilder()
  .setName("explore")
  .setDescription("Search your current zone for monsters to fight.");

export async function execute(interaction) {
  const { onCooldown, remainingMs } = checkCooldown(interaction.user.id);
  if (onCooldown) {
    await interaction.reply({
      content: `${EMOJIS.STATS} The System is recalibrating. Try again in ${(remainingMs / 1000).toFixed(1)}s.`,
      ephemeral: true,
    });
    return;
  }

  const player = getOrCreatePlayer(interaction.user.id);

  // Death cooldown check
  const deathExpiry = player.death_cooldown || 0;
  if (deathExpiry > Date.now()) {
    const remaining = Math.ceil((deathExpiry - Date.now()) / 1000);
    const mins = Math.floor(remaining / 60);
    const secs = remaining % 60;
    await interaction.reply({
      content: `${EMOJIS.BTN_ACCEPT_DEATH} You are still recovering from death. You can explore again in **${mins}m ${secs}s**.`,
      ephemeral: true,
    });
    return;
  }

  await interaction.deferReply();
  setLastExplore(interaction.user.id, Date.now());
  incrementQuestProgress(interaction.user.id, "explores");

  await openGateEntry(interaction, player.current_zone);
}
