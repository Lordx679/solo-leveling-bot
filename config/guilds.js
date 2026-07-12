// -----------------------------------------------------------------------
// Guild system configuration — buffs, level costs, milestone rules.
// -----------------------------------------------------------------------

export const GUILD_BUFFS = [
  {
    id: "war_pact",
    name: "War Pact",
    icon: "⚔️",
    description: "+10% damage for all members",
    type: "dmg_pct",
    value: 0.10,
  },
  {
    id: "iron_wall",
    name: "Iron Wall",
    icon: "🛡️",
    description: "+10 flat defense for all members",
    type: "defense_flat",
    value: 10,
  },
  {
    id: "trade_network",
    name: "Trade Network",
    icon: "💰",
    description: "+10% Gold from battles for all members",
    type: "gold_pct",
    value: 0.10,
  },
  {
    id: "scholars_oath",
    name: "Scholar's Oath",
    icon: "✨",
    description: "+10% EXP from battles for all members",
    type: "exp_pct",
    value: 0.10,
  },
  {
    id: "blood_bond",
    name: "Blood Bond",
    icon: "❤️",
    description: "+15% effective HP in battle for all members",
    type: "hp_pct",
    value: 0.15,
  },
];

/** Gold cost to go from `currentLevel` → `currentLevel + 1`. */
export function guildLevelCost(currentLevel) {
  return currentLevel * 1_000;
}

/** One buff pick earned every N levels (at level 10, 20, 30, …). */
export const BUFF_MILESTONE = 10;

/** How many buff picks the guild has earned so far based on its level. */
export function earnedBuffCount(level) {
  return Math.floor(level / BUFF_MILESTONE);
}

export function getGuildBuff(id) {
  return GUILD_BUFFS.find(b => b.id === id) ?? null;
}

/** Starting member cap for every new guild. */
export const BASE_GUILD_MEMBERS = 20;

/** Kept for backwards compat — use guild.max_members at runtime. */
export const MAX_GUILD_MEMBERS = BASE_GUILD_MEMBERS;

/** Members added per capacity expansion. */
export const EXPANSION_STEP = 5;

/** Absolute ceiling on guild capacity. */
export const MAX_CAPACITY = 50;

/**
 * Gold cost (from treasury) to expand guild capacity by EXPANSION_STEP.
 * Scales with current cap: 20→25 costs 5,000 g, 25→30 costs 10,000 g, …
 */
export function expansionCost(currentMax) {
  return (currentMax - 15) * 1_000;
}
