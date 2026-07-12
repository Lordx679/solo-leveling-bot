// -----------------------------------------------------------------------
// Mob Stats — easy tuning file for health and attack damage.
// -----------------------------------------------------------------------
// Edit the values below to change how tough each mob is.
//
//   hp     — hit-points the mob starts with in battle.
//   minDmg — lowest damage the mob can deal in one hit.
//   maxDmg — highest damage the mob can deal in one hit.
//
// Regular mobs are clamped to [MOB_STAT_MIN, MOB_STAT_MAX].
// Boss mobs (isBoss: true in enemies.js) use [MOB_STAT_MIN, BOSS_STAT_MAX]
// so they can have much higher HP and damage values.
// minDmg is also capped to maxDmg so the range is always valid.
// -----------------------------------------------------------------------

const MOB_STATS = {
  // ── Sanctuary City ────────────────────────────────────────────────────
  slime:              { hp: 60,  minDmg: 105, maxDmg: 18 },
  mushroom_sporeling: { hp: 62,  minDmg: 105, maxDmg: 19 },
  wild_boar:          { hp: 68,  minDmg: 16,  maxDmg: 22 },
  giant_slime:          { hp: 59,  minDmg: 15,  maxDmg: 17 },
  stray_wolf:         { hp: 66,  minDmg: 16,  maxDmg: 21 },
  venomous_snake:     { hp: 61,  minDmg: 15,  maxDmg: 19 },
  horned_beetle:      { hp: 60,  minDmg: 15,  maxDmg: 18 },
  mud_crab:           { hp: 65,  minDmg: 15,  maxDmg: 20 },
  forest_sprite:      { hp: 70,  minDmg: 17,  maxDmg: 23 },
  bandit:             { hp: 69,  minDmg: 17,  maxDmg: 22 },

  // ── Dungeon Gate: E-Rank ──────────────────────────────────────────────
  shadow_bat:         { hp: 70,  minDmg: 17,  maxDmg: 23 },
  giant_spider:       { hp: 74,  minDmg: 21,  maxDmg: 29 },
  skeleton_warrior:   { hp: 72,  minDmg: 19,  maxDmg: 26 },
  cave_stalker:       { hp: 76,  minDmg: 20,  maxDmg: 28 },
  orc:                { hp: 74,  minDmg: 19,  maxDmg: 27 },
  kobold:             { hp: 68,  minDmg: 16,  maxDmg: 21 },
  goblin_skirmisher:  { hp: 70,  minDmg: 17,  maxDmg: 23 },
  rock_worm:          { hp: 72,  minDmg: 18,  maxDmg: 24 },
  dark_dwarf:         { hp: 75,  minDmg: 19,  maxDmg: 26 },

  // ── Dungeon Gate: A-Rank ──────────────────────────────────────────────
  cave_troll:         { hp: 150, minDmg: 27,  maxDmg: 45 },
  crystal_golem:      { hp: 200, minDmg: 30,  maxDmg: 55 },
  gargoyle:           { hp: 160, minDmg: 25,  maxDmg: 43 },
  imp:                { hp: 140, minDmg: 23,  maxDmg: 39 },
  hellhound:          { hp: 170, minDmg: 29,  maxDmg: 47 },
  shadow_assassin:    { hp: 145, minDmg: 31,  maxDmg: 49 },
  naga:               { hp: 180, minDmg: 27,  maxDmg: 45 },
  medusa:             { hp: 155, minDmg: 27,  maxDmg: 45 },
  minotaur:           { hp: 195, minDmg: 31,  maxDmg: 53 },
  beholder:           { hp: 165, minDmg: 25,  maxDmg: 43 },

  // ── Dungeon Gate: S-Rank ──────────────────────────────────────────────
  necromancer:        { hp: 250, minDmg: 43,  maxDmg: 65 },
  lich:               { hp: 280, minDmg: 47,  maxDmg: 73 },
  cyclops:            { hp: 310, minDmg: 51,  maxDmg: 80 },
  manticore:          { hp: 330, minDmg: 55,  maxDmg: 85 },

  // ── Boss ──────────────────────────────────────────────────────────────
  black_dragon:       { hp: 850, minDmg: 85,  maxDmg: 135 },
  orc_king:           { hp: 250, minDmg: 35,  maxDmg: 65 },
};

// Hard limits for regular mobs.
export const MOB_STAT_MIN  = 10;
export const MOB_STAT_MAX  = 300;  // regular cap — bosses use BOSS_STAT_MAX
export const BOSS_STAT_MAX = 9999; // bosses can have arbitrarily high HP

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Returns clamped { hp, minDmg, maxDmg } for a given mob key.
 * Boss mobs (isBoss flag forwarded via second arg) use a much higher ceiling.
 * Falls back to minimum values if the key isn't listed so new enemies added
 * to enemies.js don't crash.
 */
export function getMobStats(key, isBoss = false) {
  const statMax = isBoss ? BOSS_STAT_MAX : MOB_STAT_MAX;
  const raw = MOB_STATS[key] ?? { hp: MOB_STAT_MIN, minDmg: MOB_STAT_MIN, maxDmg: MOB_STAT_MIN };
  const hp     = clamp(raw.hp,     MOB_STAT_MIN, statMax);
  const maxDmg = clamp(raw.maxDmg, MOB_STAT_MIN, statMax);
  const minDmg = clamp(raw.minDmg, MOB_STAT_MIN, maxDmg);
  return { hp, minDmg, maxDmg };
}
