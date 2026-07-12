// -----------------------------------------------------------------------
// Hunter Rank catalog — rank is derived from player level automatically.
// No manual upgrade needed; call getRankForLevel(player.level) anywhere.
// -----------------------------------------------------------------------

export const HUNTER_RANKS = [
  {
    id: "e",
    label: "E-Rank",
    minLevel: 1,
    color: 0x94a3b8,
    description: "The weakest hunters. Most never make it past this.",
  },
  {
    id: "d",
    label: "D-Rank",
    minLevel: 10,
    color: 0x22c55e,
    description: "Capable fighters. Trusted with low-tier gate clearance.",
  },
  {
    id: "c",
    label: "C-Rank",
    minLevel: 20,
    color: 0x3b82f6,
    description: "Mid-tier hunters. Can handle A-Rank dungeon support roles.",
  },
  {
    id: "b",
    label: "B-Rank",
    minLevel: 35,
    color: 0xa855f7,
    description: "Elite hunters. Respected throughout the association.",
  },
  {
    id: "a",
    label: "A-Rank",
    minLevel: 50,
    color: 0xf97316,
    description: "Top-class hunters. Capable of solo S-Rank gate entries.",
  },
  {
    id: "s",
    label: "S-Rank",
    minLevel: 75,
    color: 0xef4444,
    description: "The pinnacle. Only a handful exist in the entire world.",
  },
  {
    id: "national",
    label: "National Level",
    minLevel: 100,
    color: 0xfcd34d,
    description: "A power capable of destroying nations. A legend.",
  },
];

/**
 * Returns the highest rank the given level qualifies for.
 */
export function getRankForLevel(level) {
  let rank = HUNTER_RANKS[0];
  for (const r of HUNTER_RANKS) {
    if (level >= r.minLevel) rank = r;
  }
  return rank;
}

/**
 * Returns the next rank above the given rank id, or null if already maxed.
 */
export function getNextRank(rankId) {
  const idx = HUNTER_RANKS.findIndex(r => r.id === rankId);
  if (idx === -1 || idx === HUNTER_RANKS.length - 1) return null;
  return HUNTER_RANKS[idx + 1];
}
