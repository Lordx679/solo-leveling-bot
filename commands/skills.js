import {
  SlashCommandBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from "discord.js";
import { getSkillTree, getSkill } from "../config/skills.js";
import { getUnlockedSkillIds, unlockSkill } from "../database/skills.js";
import { getOrCreatePlayer } from "../database/players.js";
import { renderSkillTree } from "../canvas/skillTreeRenderer.js";
import { buildContainer, systemEmbed, SYSTEM_GOLD, SYSTEM_RED, MessageFlags } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { toButtonEmoji } from "../utils/parseEmoji.js";

async function buildSkillTreeReply(userId) {
  const player = getOrCreatePlayer(userId);
  if (!player.hunter_class) {
    return {
      content: `${EMOJIS.WARNING ?? "⚠️"} You must register with \`/start\` before viewing your Skill Tree.`,
      onlyContent: true,
    };
  }

  const tree = getSkillTree(player.hunter_class);
  const unlocked = getUnlockedSkillIds(userId);
  const attachment = await renderSkillTree(player, tree, unlocked);

  const unlockable = tree.filter((s) => {
    if (unlocked.has(s.id)) return false;
    const levelOk = player.level >= s.requiresLevel;
    const prereqOk = !s.requires || unlocked.has(s.requires);
    return levelOk && prereqOk;
  });

  const rows = [];
  if (unlockable.length) {
    const menu = new StringSelectMenuBuilder()
      .setCustomId(`skills:unlock:${userId}`)
      .setPlaceholder("Unlock a skill...")
      .addOptions(
        unlockable.map((s) =>
          new StringSelectMenuOptionBuilder()
            .setValue(s.id)
            .setLabel(`${s.name}  (Tier ${s.tier} — ${s.cost} SP)`)
            .setDescription(s.description.slice(0, 100))
            .setEmoji(toButtonEmoji(EMOJIS.SPARKLE))
        )
      );
    rows.push(new ActionRowBuilder().addComponents(menu));
  }

  const container = buildContainer({
    image: "attachment://skill_tree.png",
    footer: unlockable.length
      ? "Select a skill below to unlock it."
      : "No skills available to unlock right now — earn more levels or unlock prerequisites.",
  }, rows);

  return { container, attachment };
}

// ── Command ──────────────────────────────────────────────────────────────────

export const data = new SlashCommandBuilder()
  .setName("skills")
  .setDescription("View and unlock your class Skill Tree.");

export async function execute(interaction) {
  const reply = await buildSkillTreeReply(interaction.user.id);
  if (reply.onlyContent) {
    await interaction.reply({ content: reply.content, ephemeral: true });
    return;
  }
  await interaction.reply({
    components: [reply.container],
    files: [reply.attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

// ── Unlock select handler ────────────────────────────────────────────────────

export async function handleSkillUnlockSelect(interaction) {
  const [, , ownerId] = interaction.customId.split(":");
  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: `${EMOJIS.WARNING ?? "⚠️"} This isn't your Skill Tree.`, ephemeral: true });
    return;
  }

  const skillId = interaction.values[0];
  const result = unlockSkill(ownerId, skillId);

  if (!result.success) {
    await interaction.reply({ content: `${EMOJIS.BTN_DECLINE ?? "❌"} ${result.reason}`, ephemeral: true });
    return;
  }

  const reply = await buildSkillTreeReply(ownerId);
  await interaction.update({
    components: [reply.container],
    files: [reply.attachment],
    flags: MessageFlags.IsComponentsV2,
  });

  await interaction.followUp({
    embeds: [systemEmbed({
      title: `${EMOJIS.SPARKLE ?? "✨"} Skill Unlocked!`,
      color: SYSTEM_GOLD,
      description: `**${result.skill.name}** has been permanently unlocked.\n${result.skill.description}`,
    })],
    ephemeral: true,
  });
}
