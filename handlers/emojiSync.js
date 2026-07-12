import { EMOJIS, EMOJI_NAME_MAP, EMOJI_FALLBACKS, EMOJI_HOST_GUILD_ID, ITEM_EMOJIS, CLASS_EMOJIS } from "../config/emojis.js";
import { ITEMS } from "../config/items.js";
import { CLASSES } from "../config/classes.js";

/**
 * Dynamically resolve the bot's custom "System" emojis at boot.
 *
 * First tries the bot application's own emojis (uploaded via the Discord
 * Developer Portal -> Emojis tab). Then, if an Emoji Host Server is
 * configured, falls back to looking up any still-missing emoji by name in
 * that guild's emoji cache. If found, EMOJIS[key] is rewritten to the
 * strict `<:name:id>` (or `<a:name:id>` for animated) Discord syntax. If
 * not found anywhere, the unicode fallback is kept and a warning is
 * logged, so the game never breaks on a missing emoji.
 *
 * @param {import('discord.js').Client} client
 */
export async function syncEmojis(client) {
  // 1. Application emojis (Developer Portal -> Emojis), available regardless
  // of guild membership.
  let appEmojis;
  try {
    appEmojis = await client.application.emojis.fetch();
  } catch (err) {
    console.warn(
      `[System Warning] Failed to fetch application emojis. Falling back to guild/unicode where needed.`
    );
  }

  // 2. Emoji Host Server (guild), used as a secondary source.
  let guild;
  if (EMOJI_HOST_GUILD_ID) {
    try {
      guild = await client.guilds.fetch(EMOJI_HOST_GUILD_ID);
      await guild.emojis.fetch();
    } catch (err) {
      console.warn(
        `[System Warning] Could not reach Emoji Host Server (${EMOJI_HOST_GUILD_ID}). Falling back to unicode for any emoji not found on the application.`
      );
      guild = undefined;
    }
  }

  for (const [key, emojiName] of Object.entries(EMOJI_NAME_MAP)) {
    const found =
      appEmojis?.find((e) => e.name === emojiName) ??
      guild?.emojis.cache.find((e) => e.name === emojiName);

    if (found) {
      const prefix = found.animated ? "a" : "";
      EMOJIS[key] = `<${prefix}:${found.name}:${found.id}>`;
    } else {
      EMOJIS[key] = EMOJI_FALLBACKS[emojiName];
      console.warn(
        `[System Warning] Custom emoji '${emojiName}' not found on application${guild ? " or Emoji Host Server" : ""}. Falling back to unicode.`
      );
    }
  }

  // 3. Per-item emojis for shop/market select menus, keyed by each item's
  // `emojiName` in items.js. Items without an uploaded emoji (or without an
  // `emojiName` set) simply have no entry, so menus show no emoji for them.
  // Clear stale entries first so a re-sync after removing/renaming an emoji
  // in Discord doesn't leave a dangling, now-invalid reference behind.
  for (const key of Object.keys(ITEM_EMOJIS)) delete ITEM_EMOJIS[key];

  for (const item of Object.values(ITEMS)) {
    if (!item.emojiName) continue;
    const found =
      appEmojis?.find((e) => e.name === item.emojiName) ??
      guild?.emojis.cache.find((e) => e.name === item.emojiName);

    if (found) {
      const prefix = found.animated ? "a" : "";
      ITEM_EMOJIS[item.id] = `<${prefix}:${found.name}:${found.id}>`;
    } else {
      console.warn(
        `[System Warning] Item emoji '${item.emojiName}' (for ${item.id}) not found on application${guild ? " or Emoji Host Server" : ""}.`
      );
    }
  }

  // 4. Per-class emojis, keyed by each class's `emojiName` in classes.js.
  // Classes without a matching emoji simply have no entry, so callers fall
  // back to the unicode `symbol` via `classEmoji()`.
  for (const key of Object.keys(CLASS_EMOJIS)) delete CLASS_EMOJIS[key];

  for (const cls of Object.values(CLASSES)) {
    if (!cls.emojiName) continue;
    const found =
      appEmojis?.find((e) => e.name === cls.emojiName) ??
      guild?.emojis.cache.find((e) => e.name === cls.emojiName);

    if (found) {
      const prefix = found.animated ? "a" : "";
      CLASS_EMOJIS[cls.id] = `<${prefix}:${found.name}:${found.id}>`;
    } else {
      console.warn(
        `[System Warning] Class emoji '${cls.emojiName}' (for ${cls.id}) not found on application${guild ? " or Emoji Host Server" : ""}.`
      );
    }
  }
}
