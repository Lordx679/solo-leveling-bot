// ---------------------------------------------------------------------------
// EMOJIS configuration
// ---------------------------------------------------------------------------
// IDs are NOT hardcoded. This object is populated dynamically at boot time by
// `syncEmojis()` (see src/handlers/emojiSync.js), which looks up real custom
// emojis from a configured "Emoji Host Server" and falls back to unicode
// placeholders for anything it can't find. Until sync runs, every key holds
// its unicode fallback so the bot never crashes on a missing emoji.
// ---------------------------------------------------------------------------

// The guild (server) that hosts the bot's custom emojis. Set this to your
// emoji host server's ID, either here or via the EMOJI_HOST_GUILD_ID env var.
export const EMOJI_HOST_GUILD_ID = process.env.EMOJI_HOST_GUILD_ID || null;

// Unicode fallbacks used until/unless a matching custom emoji is found.
export const EMOJI_FALLBACKS = {
  // System / stat display
  sl_sword:         "⚔️",
  sl_shield:        "🛡️",
  sl_potion:        "🧪",
  sl_gold:          "💰",
  sl_system:        "📜",
  // Battle / action buttons
  btn_attack:       "⚔️",
  btn_accept:       "✅",
  btn_decline:      "❌",
  btn_exit:         "🚪",
  btn_gate:         "🔍",
  btn_levelup:      "⬆️",
  btn_quest:        "🎁",
  btn_forge:        "⚒️",
  btn_accept_death: "💀",
  btn_item:         "🎒",
  btn_agent:        "🔍",
  // Stat allocation buttons
  stat_str:         "💪",
  stat_agi:         "🏃",
  stat_int:         "🧠",
  // Decorative / system icons
  sl_sparkle:       "✨",
  sl_star:          "⭐",
  sl_gem:           "💎",
  sl_diamond:       "💠",
  sl_guild:         "🏰",
  sl_crown:         "👑",
  sl_admin:         "🛠️",
  sl_warning:       "⚠️",
  sl_home:          "🏙️",
  sl_lock:          "🔒",
  sl_unlock:        "🔓",
  sl_shop:          "🏪",
  sl_heal:          "❤️",
  sl_trophy:        "🏆",
  sl_tome:          "📖",
};

// Mutable global emoji map. Keys mirror EMOJI_FALLBACKS. Consumers should
// always read through this object (not cache values) so they automatically
// pick up the resolved custom emoji once `syncEmojis()` completes.
export const EMOJIS = {
  // System / stat display
  SWORD:            EMOJI_FALLBACKS.sl_sword,
  SHIELD:           EMOJI_FALLBACKS.sl_shield,
  POTION:           EMOJI_FALLBACKS.sl_potion,
  GOLD:             EMOJI_FALLBACKS.sl_gold,
  STATS:            EMOJI_FALLBACKS.sl_system,
  // Battle / action buttons
  BTN_ATTACK:       EMOJI_FALLBACKS.btn_attack,
  BTN_ACCEPT:       EMOJI_FALLBACKS.btn_accept,
  BTN_DECLINE:      EMOJI_FALLBACKS.btn_decline,
  BTN_EXIT:         EMOJI_FALLBACKS.btn_exit,
  BTN_GATE:         EMOJI_FALLBACKS.btn_gate,
  BTN_LEVELUP:      EMOJI_FALLBACKS.btn_levelup,
  BTN_QUEST:        EMOJI_FALLBACKS.btn_quest,
  BTN_FORGE:        EMOJI_FALLBACKS.btn_forge,
  BTN_ACCEPT_DEATH: EMOJI_FALLBACKS.btn_accept_death,
  BTN_ITEM:         EMOJI_FALLBACKS.btn_item,
  BTN_AGENT:        EMOJI_FALLBACKS.btn_agent,
  // Stat allocation buttons
  STAT_STR:         EMOJI_FALLBACKS.stat_str,
  STAT_AGI:         EMOJI_FALLBACKS.stat_agi,
  STAT_INT:         EMOJI_FALLBACKS.stat_int,
  // Decorative / system icons
  SPARKLE:          EMOJI_FALLBACKS.sl_sparkle,
  STAR:             EMOJI_FALLBACKS.sl_star,
  GEM:              EMOJI_FALLBACKS.sl_gem,
  DIAMOND:          EMOJI_FALLBACKS.sl_diamond,
  GUILD:            EMOJI_FALLBACKS.sl_guild,
  CROWN:            EMOJI_FALLBACKS.sl_crown,
  ADMIN:            EMOJI_FALLBACKS.sl_admin,
  WARNING:          EMOJI_FALLBACKS.sl_warning,
  HOME:             EMOJI_FALLBACKS.sl_home,
  LOCK:             EMOJI_FALLBACKS.sl_lock,
  UNLOCK:           EMOJI_FALLBACKS.sl_unlock,
  SHOP:             EMOJI_FALLBACKS.sl_shop,
  HEAL:             EMOJI_FALLBACKS.sl_heal,
  TROPHY:           EMOJI_FALLBACKS.sl_trophy,
  TOME:             EMOJI_FALLBACKS.sl_tome,
};

// Maps the internal EMOJIS key to the emoji *name* we search guild.emojis for.
export const EMOJI_NAME_MAP = {
  // System / stat display
  SWORD:            "sl_sword",
  SHIELD:           "sl_shield",
  POTION:           "sl_potion",
  GOLD:             "sl_gold",
  STATS:            "sl_system",
  // Battle / action buttons
  BTN_ATTACK:       "btn_attack",
  BTN_ACCEPT:       "btn_accept",
  BTN_DECLINE:      "btn_decline",
  BTN_EXIT:         "btn_exit",
  BTN_GATE:         "btn_gate",
  BTN_LEVELUP:      "btn_levelup",
  BTN_QUEST:        "btn_quest",
  BTN_FORGE:        "hammer_anvil_pixel",
  BTN_ACCEPT_DEATH: "btn_accept_death",
  BTN_ITEM:         "sl_bag",
  BTN_AGENT:        "btn_agent",
  // Stat allocation buttons
  STAT_STR:         "stat_str",
  STAT_AGI:         "wing_only",
  STAT_INT:         "brain_only",
  // Decorative / system icons
  SPARKLE:          "sl_sparkle",
  STAR:             "sl_star",
  GEM:              "sl_gem",
  DIAMOND:          "sl_diamond",
  GUILD:            "sl_guild",
  CROWN:            "sl_crown",
  ADMIN:            "sl_admin",
  WARNING:          "sl_warning",
  HOME:             "sl_home",
  LOCK:             "sl_lock",
  UNLOCK:           "sl_unlock",
  SHOP:             "sl_shop",
  HEAL:             "sl_heal",
  TROPHY:           "sl_trophy",
  TOME:             "sl_tome",
};

// Mutable map of itemId -> resolved `<:name:id>` emoji string, used to show a
// per-item icon in shop/market select menus. Populated by `syncEmojis()` from
// the bot application's own emojis (Developer Portal -> Emojis tab), matched
// against each item's `emojiName` in src/config/items.js. Items with no
// matching emoji simply have no entry here, so menu options fall back to no
// emoji rather than crashing.
export const ITEM_EMOJIS = {};

// Mutable map of classId -> resolved `<:name:id>` emoji string, used to show a
// per-class icon instead of the unicode `symbol` in embeds/canvas cards.
// Populated by `syncEmojis()` from the bot application's own emojis, matched
// against each class's `emojiName` in src/config/classes.js. Classes with no
// matching emoji simply have no entry here, so callers fall back to
// `cls.symbol` rather than crashing.
export const CLASS_EMOJIS = {};
