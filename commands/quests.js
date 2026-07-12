import {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { DAILY_QUESTS, WEEKLY_QUESTS, getQuest } from "../config/quests.js";
import { getQuestProgress, claimQuest } from "../database/quests.js";
import { grantExp, updateGold } from "../database/players.js";
import { buildContainer, systemEmbed, SYSTEM_GOLD, MessageFlags } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { toButtonEmoji } from "../utils/parseEmoji.js";
import { renderQuestBoard } from "../canvas/questsRenderer.js";

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildClaimRows(userId) {
  const allQuests = [...DAILY_QUESTS, ...WEEKLY_QUESTS];
  const claimable = allQuests.filter(q => {
    const p = getQuestProgress(userId, q.id);
    return p.progress >= q.target && !p.claimed;
  });
  if (!claimable.length) return [];
  const rows = [];
  for (let i = 0; i < claimable.length; i += 5) {
    rows.push(
      new ActionRowBuilder().addComponents(
        claimable.slice(i, i + 5).map(q =>
          new ButtonBuilder()
            .setCustomId(`quest:claim:${q.id}`)
            .setLabel(`Claim: ${q.title}`)
            .setEmoji(toButtonEmoji(EMOJIS.BTN_QUEST))
            .setStyle(ButtonStyle.Success)
        )
      )
    );
  }
  return rows;
}

async function buildQuestContainer(userId) {
  const daily  = DAILY_QUESTS.map(q => ({ quest: q, progress: getQuestProgress(userId, q.id) }));
  const weekly = WEEKLY_QUESTS.map(q => ({ quest: q, progress: getQuestProgress(userId, q.id) }));
  const rows = buildClaimRows(userId);

  const attachment = await renderQuestBoard(userId, daily, weekly);
  const container = buildContainer({
    image: "attachment://quest_board.png",
  }, rows);
  return { container, attachment };
}

// ── Command ──────────────────────────────────────────────────────────────────

export const data = new SlashCommandBuilder()
  .setName("quests")
  .setDescription("View your daily and weekly quest progress.");

export async function execute(interaction) {
  const { container, attachment } = await buildQuestContainer(interaction.user.id);
  await interaction.reply({
    components: [container],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

// ── Claim button handler ─────────────────────────────────────────────────────

export async function handleQuestClaim(interaction) {
  const [, , questId] = interaction.customId.split(":");
  const userId        = interaction.user.id;

  const result = claimQuest(userId, questId);
  if (!result.success) {
    await interaction.reply({ content: `${EMOJIS.BTN_DECLINE} ${result.reason}`, ephemeral: true });
    return;
  }

  grantExp(userId, result.rewards.exp);
  updateGold(userId, result.rewards.gold);

  const quest = getQuest(questId);

  // Refresh the board (may still have claimable buttons)
  const { container, attachment } = await buildQuestContainer(userId);
  await interaction.update({
    components: [container],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });

  // Reward summary — no interactive components, plain embed is fine
  await interaction.followUp({
    embeds: [systemEmbed({
      title: `${EMOJIS.BTN_QUEST} Quest Complete!`,
      color: SYSTEM_GOLD,
      description: [
        `**${quest.title}** has been completed!`,
        "",
        "```yaml",
        `EXP Gained : +${result.rewards.exp}`,
        `Gold Gained: +${result.rewards.gold}`,
        "```",
      ].join("\n"),
    })],
    ephemeral: true,
  });
}
