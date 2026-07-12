import {
  EmbedBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
} from "discord.js";

export const SYSTEM_BLUE = 0x1b2e6b;
export const SYSTEM_RED  = 0x6b1b2e;
export const SYSTEM_GOLD = 0xb8952c;

export { MessageFlags };

export const REJECTION_MESSAGE = "❌ The System rejects you. This is not your instance!";

/** Classic embed — kept for DM sends and plain followUps that have no interactive components. */
export function systemEmbed({ title, description, color = SYSTEM_BLUE, fields, footer, image }) {
  const embed = new EmbedBuilder().setColor(color);
  if (title)       embed.setTitle(title);
  if (description) embed.setDescription(description);
  if (fields)      embed.addFields(fields);
  if (footer)      embed.setFooter({ text: footer });
  if (image)       embed.setImage(image);
  return embed;
}

/**
 * Build a Components V2 container — replaces the classic embed + ActionRow pattern.
 * Groups text, an optional image, and interactive rows inside one container component.
 *
 * Use in message payloads as:
 *   { components: [container], files: [...], flags: MessageFlags.IsComponentsV2 }
 *
 * @param {{ title?, description?, color?, footer?, image? }} opts
 * @param {import("discord.js").ActionRowBuilder[]} rows
 * @returns {ContainerBuilder}
 */
export function buildContainer({ title, description, color = SYSTEM_BLUE, footer, image } = {}, rows = []) {
  const container = new ContainerBuilder();
  if (color != null) container.setAccentColor(color);

  const textParts = [];
  if (title)       textParts.push(`### ${title}`);
  if (description) textParts.push(description);
  if (footer)      textParts.push(`-# ${footer}`);
  if (textParts.length) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(textParts.join("\n")));
  }

  if (image) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(image))
    );
  }

  for (const row of rows) container.addActionRowComponents(row);
  return container;
}
