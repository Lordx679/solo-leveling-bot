import { StringSelectMenuBuilder, ActionRowBuilder } from "discord.js";
import {
  getItem,
  POTION_STOCK,
  ARMOR_STOCK,
  CLASS_SHOP_STOCK,
  REINCARNATION_STOCK,
  isMagicWeapon,
  describeWeaponEffect,
} from "../config/items.js";
import { getOrCreatePlayer } from "../database/players.js";
import { purchaseNpcItem, purchaseRotationItem } from "../database/npcShop.js";
import { getShopRotation, getRotationMsRemaining } from "../database/shopRotation.js";
import { generateNpcScene } from "../canvas/sceneAssembler.js";
import { buildContainer, SYSTEM_GOLD, REJECTION_MESSAGE, MessageFlags } from "../utils/embeds.js";
import { EMOJIS } from "../config/emojis.js";
import { parseEmoji, toButtonEmoji } from "../utils/parseEmoji.js";
import { getClass, classEmoji } from "../config/classes.js";

function formatMinutes(ms) {
  return Math.round(ms / 60000);
}

function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

/** Attach a custom emoji to a select option if one is available. */
function withEmoji(option, itemId) {
  const emoji = parseEmoji(itemId);
  if (emoji) option.emoji = emoji;
  return option;
}

export function buildShopSelectRow(ownerId, playerClass, rotation = []) {
  // Class tomes are rare stock: only a 10% chance to appear each time the
  // shop is opened/refreshed, instead of always being available.
  const classItems = playerClass
    ? (CLASS_SHOP_STOCK[playerClass] ?? []).filter(
        (id) => !getItem(id).statUp || Math.random() < 0.1
      )
    : [];
  const cls = playerClass ? getClass(playerClass) : null;

  // Reincarnation tomes: rare stock, only a 10% chance each to appear per
  // shop open/refresh (same rarity model as the stat-up class tomes above).
  // Current class is always excluded regardless (no point buying it).
  const reincarItems = REINCARNATION_STOCK
    .filter((id) => getItem(id).classChange !== playerClass && Math.random() < 0.1)
    .map((id) => ({ id, category: "reincarnation" }));

  const entries = [
    ...classItems.map((id) => ({ id, category: "class" })),
    ...POTION_STOCK.map((id) => ({ id, category: "potion" })),
    ...ARMOR_STOCK.map((id) => ({ id, category: "armor" })),
    ...reincarItems,
  ].sort((a, b) => (getItem(a.id).buyPrice ?? 0) - (getItem(b.id).buyPrice ?? 0));

  const options = entries.map(({ id, category }) => {
    const item = getItem(id);

    if (category === "class") {
      const statTag = item.statUp
        ? `  [+${item.statUpAmount ?? 1} ${item.statUp.toUpperCase()}]`
        : "";
      return withEmoji(
        {
          label:       `${item.name} — ${item.buyPrice}g${statTag}`.slice(0, 100),
          description: item.description.slice(0, 100),
          value:       `buy:${id}`,
        },
        id
      );
    }

    if (category === "reincarnation") {
      return withEmoji(
        {
          label:       `${item.name} — ${item.buyPrice}g  [⚠️ CLASS CHANGE]`.slice(0, 100),
          description: item.description.slice(0, 100),
          value:       `buy:${id}`,
        },
        id
      );
    }

    if (category === "armor") {
      return withEmoji(
        {
          label:       `${item.name} — ${item.buyPrice}g  [+${item.defense} DEF]`,
          description: item.description.slice(0, 100),
          value:       `buyarmor:${id}`,
        },
        id
      );
    }

    return withEmoji(
      {
        label:       `${item.name} — ${item.buyPrice}g`,
        description: item.description.slice(0, 100),
        value:       `buy:${id}`,
      },
      id
    );
  });

  // Rotating stock: mob-drop loot marked up for resale, plus an occasional
  // bonus magic weapon. Refreshes automatically every 10 minutes.
  const rotationOptions = rotation.map(({ itemId, price, kind }) => {
    const item = getItem(itemId);
    // NOTE: select option label/description are plain text -- Discord never
    // renders custom emoji tags there (only literal unicode, or the
    // dedicated .emoji field used below via withEmoji). Keep this tag as
    // plain unicode, not a synced custom-emoji string, or it shows as raw
    // "<:name:id>" text in the dropdown.
    const tag = kind === "weapon" ? "  ⚔️ Magic Weapon!" : "  🔄 Limited Stock";
    return withEmoji(
      {
        label:       `${item.name} — ${price}g${tag}`.slice(0, 100),
        description: item.description.slice(0, 100),
        value:       `buyrot:${itemId}`,
      },
      itemId
    );
  });

  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`marketshop:buy:${ownerId}`)
      .setPlaceholder(
        cls
          ? `${cls.symbol} ${cls.nameEn} · Pick something from the shop…`
          : `${EMOJIS.GOLD} Pick something from the shop…`
      )
      .addOptions([...options, ...rotationOptions])
  );
}

export async function openMarketShop(interaction) {
  // Defer immediately — NPC scene generation can exceed the 3-second acknowledgment window.
  await interaction.deferReply();
  const player     = getOrCreatePlayer(interaction.user.id);
  const attachment = await generateNpcScene("market_man.png");
  const rotation   = getShopRotation();
  const row        = buildShopSelectRow(interaction.user.id, player.hunter_class, rotation);
  const cls        = player.hunter_class ? getClass(player.hunter_class) : null;

  await interaction.editReply({
    components: [buildContainer({
      title: cls ? `${classEmoji(cls)} ${EMOJIS.SHOP}  ${cls.nameEn} Shop  ·  General Market` : `${EMOJIS.SHOP} General Market`,
      footer: `${EMOJIS.GOLD} ${player.gold} Gold  ·  ${EMOJIS.SHOP} Stock refreshes in ${formatCountdown(getRotationMsRemaining())}`,
      color:  SYSTEM_GOLD,
      image:  "attachment://scene.png",
    }, [row])],
    files: [attachment],
    flags: MessageFlags.IsComponentsV2,
  });
}

export async function handleMarketShopSelect(interaction) {
  const [, , ownerId] = interaction.customId.split(":");

  if (interaction.user.id !== ownerId) {
    await interaction.reply({ content: REJECTION_MESSAGE, ephemeral: true });
    return;
  }

  // Defer immediately — avoids reconstructing the old container to disable it.
  await interaction.deferUpdate();

  const [kind, itemId] = interaction.values[0].split(":");
  const result = kind === "buyrot"
    ? purchaseRotationItem(ownerId, itemId)
    : purchaseNpcItem(ownerId, itemId);

  let resultText;
  if (!result.ok) {
    resultText = `${EMOJIS.BTN_DECLINE} ${result.reason}`;
  } else {
    const { item, price } = result;
    const paidPrice = price ?? item.buyPrice;
    if (isMagicWeapon(item.id)) {
      const statLine = describeWeaponEffect(item);
      resultText = `${EMOJIS.SPARKLE} Bought and equipped **${item.name}** for ${paidPrice} Gold! (rare magic weapon)`
        + (statLine ? `\n${statLine}` : "");
    } else if (item.classChange) {
      const { getClass: gc } = await import("../config/classes.js");
      const newCls = gc(item.classChange);
      resultText = `${EMOJIS.SPARKLE} You changed into **${newCls?.nameEn ?? item.classChange}**! Your level and equipment have been reset. Start your journey anew!`;
    } else if (item.statUp) {
      resultText = `${EMOJIS.STATS} You studied **${item.name}**! Your ${item.statUp.toUpperCase()} stat permanently increased by **+${item.statUpAmount ?? 1}**.`;
    } else if (item.buff) {
      resultText = `${EMOJIS.SPARKLE} You drank **${item.name}**! ×${item.multiplier} ${item.buff.toUpperCase()} for ${formatMinutes(item.durationMs)} minutes.`;
    } else if (item.heal) {
      resultText = `${EMOJIS.POTION} You used **${item.name}**, restoring **${item.heal} HP**.`;
    } else if (item.armor) {
      resultText = `${EMOJIS.SHIELD} Bought and equipped **${item.name}** (+${item.defense} DEF) for ${paidPrice} Gold.`;
    } else if (item.relic) {
      resultText = `${EMOJIS.SPARKLE} Bought and equipped **${item.name}** for ${paidPrice} Gold!`;
    } else {
      resultText = `Bought **${item.name}** for ${paidPrice} Gold.`;
    }
  }

  await interaction.followUp({ content: resultText, ephemeral: true });

  const updatedPlayer = getOrCreatePlayer(ownerId);
  const rotation       = getShopRotation();
  const row           = buildShopSelectRow(ownerId, updatedPlayer.hunter_class, rotation);
  const cls           = updatedPlayer.hunter_class ? getClass(updatedPlayer.hunter_class) : null;
  const footer        = `${EMOJIS.GOLD} ${updatedPlayer.gold} Gold  ·  ${EMOJIS.SHOP} Stock refreshes in ${formatCountdown(getRotationMsRemaining())}`;

  if (result.ok) {
    const soldAttachment = await generateNpcScene("market_man_sold.png");
    await interaction.editReply({
      components: [buildContainer({
        title:  cls ? `${classEmoji(cls)} ${EMOJIS.SHOP}  ${cls.nameEn} Shop  ·  General Market` : `${EMOJIS.SHOP} General Market`,
        footer,
        color:  SYSTEM_GOLD,
        image:  "attachment://scene.png",
      }, [row])],
      files: [soldAttachment],
      flags: MessageFlags.IsComponentsV2,
    });
  } else {
    await interaction.editReply({
      components: [buildContainer({
        title:  cls ? `${classEmoji(cls)} ${EMOJIS.SHOP}  ${cls.nameEn} Shop  ·  General Market` : `${EMOJIS.SHOP} General Market`,
        footer,
        color:  SYSTEM_GOLD,
        image:  "attachment://scene.png",
      }, [row])],
      flags: MessageFlags.IsComponentsV2,
    });
  }
}
