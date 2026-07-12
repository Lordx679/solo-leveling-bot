// Zones the player can travel to. Each zone unlocks stronger monsters and
// requires gold to travel to (gate fee), gating access to higher tiers.
// The set of monsters that spawn in a zone is no longer listed here -- it's
// derived from each monster's own `gate` field in config/enemies.js, so
// adding/moving a monster between zones only requires editing enemies.js.
export const ZONES = {
  "Sanctuary City": {
    tier: 1,
    gateFee: 0,
    background: "city.png",
  },
  "Dungeon Gate: E-Rank": {
    tier: 2,
    gateFee: 0,
    background: "dungeon_gate.png",
  },
  "Dungeon Gate: A-Rank": {
    tier: 3,
    gateFee: 500,
    background: "dungeon_gate.png",
  },
  "Dungeon Gate: S-Rank": {
    tier: 4,
    gateFee: 2000,
    background: "dungeon_gate.png",
  },
};

export const ZONE_ORDER = Object.keys(ZONES);

export function getNextZone(currentZone) {
  const idx = ZONE_ORDER.indexOf(currentZone);
  if (idx === -1 || idx === ZONE_ORDER.length - 1) return null;
  return ZONE_ORDER[idx + 1];
}

/**
 * Resolves a possibly stale/unknown zone name to a valid ZONES key, falling
 * back to Sanctuary City. Use this anywhere a player's stored `current_zone`
 * is read before looking up zone data, so a corrupted/renamed zone can never
 * crash gate entry, exploration, or travel.
 */
export function resolveZone(zoneName) {
  return ZONES[zoneName] ? zoneName : "Sanctuary City";
}
