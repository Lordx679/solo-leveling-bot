import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { generateGameScene } from "../../canvas/sceneAssembler.js";
import { buildContainer, REJECTION_MESSAGE, MessageFlags } from "../../utils/embeds.js";
import { EMOJIS } from "../../config/emojis.js";
import { toButtonEmoji } from "../../utils/parseEmoji.js";
import { ZONES, getNextZone, resolveZone } from "../../config/zones.js";
import { updateGold, setZone, getPlayer } from "../../database/players.js";
import { startBattle } from "./battle.js";
import { getMonsterPool, rollMonster, getEligiblePool, lowestRecommendedLevel, scaleMonsterToPlayer } from "../../config/enemies.js";
import { gateExploreRow } from "./gate.js";

function travelRow(ownerId, nextZone, disabled = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`travel:go:${ownerId}`)
      .setLabel(nextZone ? `Travel to ${nextZone}` : "No further gates")
      .setEmoji(toButtonEmoji(EMOJIS.BTN_EXIT))
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled || !nextZone)
  );
}

export async function openTravelGate(interaction) {
  const player   = getPlayer(interaction.user.id);
  const nextZone = getNextZone(resolveZone(player.current_zone));
  const zoneData = nextZone ? ZONES[nextZone] : null;

  const attachment = await generateGameScene("dungeon_gate.png");
  await interaction.editReply({
    components: [buildContainer({
      title: `${EMOJIS.SHIELD} Travel Gate`,
      description: nextZone
        ? [
            `A shimmering gate to **${nextZone}** has opened.`,
            "```yaml",
            `Gate Fee : ${zoneData.gateFee} Gold`,
            `Tier     : ${zoneData.tier}`,
            "```",
          ].join("\n")
        : "You have already unlocked every known gate.",
      image: "attachment://scene.png",
    }, [travelRow(interaction.user.id, nextZone)])],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function handleTravelButton(interaction) {
  const [, , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // Defer immediately — processing + possible scene render takes time.
  await interaction.deferUpdate();

  const player   = getPlayer(ownerId);
  const nextZone = getNextZone(resolveZone(player.current_zone));
  if (!nextZone) {
    await interaction.editReply({
      components: [buildContainer({ description: "There are no further gates beyond this zone." })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }
  const zoneData = ZONES[nextZone];

  if (zoneData.gateFee > 0 && player.gold < zoneData.gateFee) {
    await interaction.editReply({
      components: [buildContainer({
        title: `${EMOJIS.SHIELD} Travel Gate`,
        description: `You need ${zoneData.gateFee} Gold to pass through this gate. You only have ${player.gold}.`,
      })],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  if (zoneData.gateFee > 0) updateGold(ownerId, -zoneData.gateFee);
  setZone(ownerId, nextZone);

  const pool         = getMonsterPool(nextZone);
  const eligiblePool = getEligiblePool(pool, player.level);

  if (eligiblePool.length === 0) {
    const minLevel   = lowestRecommendedLevel(pool);
    const attachment = await generateGameScene(zoneData.background);
    await interaction.editReply({
      components: [buildContainer({
        title: `${EMOJIS.SHIELD} ${nextZone}`,
        description: minLevel === null
          ? "This area has no monsters configured right now."
          : `You step through, but everything here is far too dangerous. Come back at level **${minLevel}** or higher.`,
        image: "attachment://scene.png",
      }, [gateExploreRow(ownerId)])],
      files: [attachment],
      flags: MessageFlags.IsComponentsV2,
    });
    return;
  }

  const baseMonster = rollMonster(eligiblePool);
  const monster     = scaleMonsterToPlayer(baseMonster, player.level);
  await startBattle(interaction, monster, zoneData.background, nextZone);
}
