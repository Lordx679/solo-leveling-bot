import { ITEM_EMOJIS } from "../config/emojis.js";

/**
 * Resolves the emoji to show for an item in a select menu option.
 * Looks up the item's synced custom emoji (populated by syncEmojis() from
 * the bot application's Developer Portal emojis) and returns it as a
 * ComponentEmojiResolvable ({ name, id }). Returns undefined if the item has
 * no synced emoji, so callers can simply omit the `emoji` field.
 *
 * @param {string} itemId
 * @returns {{ name: string, id: string } | undefined}
 */
export function parseEmoji(itemId) {
  const emojiStr = ITEM_EMOJIS[itemId];
  if (!emojiStr) return undefined;
  const match = emojiStr.match(/^<a?:(\w+):(\d+)>$/);
  if (!match) return undefined;
  return { name: match[1], id: match[2] };
}

/**
 * Converts an EMOJIS value (plain unicode OR `<:name:id>` custom emoji string)
 * into a ComponentEmojiResolvable accepted by ButtonBuilder.setEmoji() and
 * StringSelectMenuOptionBuilder.setEmoji().
 *
 * Returns undefined gracefully when emojiStr is falsy, so callers can spread
 * it without crashing even if a key is temporarily unresolved.
 *
 * @param {string | undefined} emojiStr  Value from the EMOJIS map.
 * @returns {{ name: string, id?: string, animated?: boolean } | undefined}
 */
export function toButtonEmoji(emojiStr) {
  if (!emojiStr) return undefined;
  const match = emojiStr.match(/^<(a?):(\w+):(\d+)>$/);
  if (!match) return { name: emojiStr };                        // plain unicode
  return { animated: match[1] === "a", name: match[2], id: match[3] };
}
