// -----------------------------------------------------------------------
// Quest catalog — daily quests reset every UTC midnight, weekly on Monday.
// All players share the same quest pool; progress is tracked per user per period.
// -----------------------------------------------------------------------

export const DAILY_QUESTS = [
  {
    id: "daily_kills_5",
    title: "Hunting Quota",
    description: "Defeat 5 monsters.",
    type: "kills",
    target: 5,
    rewards: { exp: 200, gold: 100 },
  },
  {
    id: "daily_explore_3",
    title: "Into the Gate",
    description: "Explore 3 times.",
    type: "explores",
    target: 3,
    rewards: { exp: 150, gold: 75 },
  },
  {
    id: "daily_gold_300",
    title: "Gold Rush",
    description: "Earn 300 Gold from battles.",
    type: "gold_earned",
    target: 300,
    rewards: { exp: 200, gold: 150 },
  },
];

export const WEEKLY_QUESTS = [
  {
    id: "weekly_kills_30",
    title: "Mass Purge",
    description: "Defeat 30 monsters this week.",
    type: "kills",
    target: 30,
    rewards: { exp: 1500, gold: 500 },
  },
  {
    id: "weekly_boss_1",
    title: "Boss Slayer",
    description: "Defeat 1 Boss this week.",
    type: "boss_kills",
    target: 1,
    rewards: { exp: 2000, gold: 1000 },
  },
  {
    id: "weekly_gold_2000",
    title: "Merchant's Path",
    description: "Earn 2000 Gold from battles this week.",
    type: "gold_earned",
    target: 2000,
    rewards: { exp: 1200, gold: 800 },
  },
];

export const ALL_QUESTS = [...DAILY_QUESTS, ...WEEKLY_QUESTS];

export function getQuest(id) {
  return ALL_QUESTS.find(q => q.id === id) ?? null;
}

/**
 * Returns the period key for a quest:
 *   daily  → "YYYY-MM-DD"  (UTC day)
 *   weekly → "YYYY-WNN"    (ISO week number, UTC)
 */
export function getPeriodKey(questId) {
  const now = new Date();
  if (questId.startsWith("daily_")) {
    return now.toISOString().slice(0, 10);
  }
  // ISO week: Jan 1 of the year, then floor-divide elapsed days.
  const startOfYear = new Date(Date.UTC(now.getUTCFullYear(), 0, 1));
  const dayOfYear   = Math.floor((now - startOfYear) / 86_400_000);
  const weekNum     = Math.floor(dayOfYear / 7) + 1;
  return `${now.getUTCFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}
