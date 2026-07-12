import { allocateStatPoint, getPlayer } from "../database/players.js";
import { buildStatusContainer, buildStatusRow } from "../commands/status.js";
import { REJECTION_MESSAGE, MessageFlags } from "../utils/embeds.js";

/**
 * Handle `stat:<str|agi|int>:<ownerId>` button clicks from /status.
 */
export async function handleStatButton(interaction) {
  const [, stat, ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // Defer immediately — prevents double-clicks while the DB write processes.
  await interaction.deferUpdate();

  const spent = allocateStatPoint(ownerId, stat);
  if (!spent) {
    await interaction.followUp({
      content: "You have no unallocated Stat Points remaining.",
      ephemeral: true,
    });
  }

  const player = getPlayer(ownerId);
  const row    = buildStatusRow(ownerId, player.stat_points <= 0);
  await interaction.editReply({
    components: [buildStatusContainer(player, [row])],
    flags: MessageFlags.IsComponentsV2,
  });
}
