// -----------------------------------------------------------------------
// Loot tables — drop pools per zone tier.
// When a monster is defeated its zone is used to roll 1–3 random items
// from this table. Each entry has a weight (higher = more common) and
// a min/max quantity range.
// -----------------------------------------------------------------------

// ── Boss loot ────────────────────────────────────────────────────────────
// Bosses ALWAYS drop one random potion from this list.
export const BOSS_POTION_POOL = [
  "health_potion",
  "xp_potion",
  "luck_potion",
  "power_potion",
];

// Bosses have a LOW chance to drop one relic (weighted — rarer ones are lower).
// Total weight = 100; effective drop chance is controlled by BOSS_RELIC_CHANCE.
export const BOSS_RELIC_POOL = [
  { itemId: "mahoraga_wheel",       weight: 6  },
  { itemId: "frieren_staff",        weight: 10 },
  { itemId: "sharingan",            weight: 8  },
  { itemId: "one_for_all",          weight: 7  },
  { itemId: "kubikiribocho",        weight: 10 },
  { itemId: "domain_expansion",     weight: 4  },
  { itemId: "death_note",           weight: 7  },
  { itemId: "rinnegan",             weight: 8  },
  { itemId: "byakugan",             weight: 10 },
  { itemId: "kamehameha",           weight: 8  },
  { itemId: "elucidator",           weight: 10 },
  { itemId: "alchemist_gauntlets",  weight: 10 },
  { itemId: "adamantine_chains",    weight: 10 },
  { itemId: "excalibur",            weight: 5  },
  { itemId: "titan_serum",          weight: 7  },
];

// Overall probability that a relic drops at all (0.0 – 1.0).
export const BOSS_RELIC_CHANCE = 0.15; // 15 %

/**
 * Rolls boss-exclusive loot on top of the normal zone drops.
 * Returns { potion: string, relic: string | null }
 *   potion — item ID of the guaranteed potion reward
 *   relic  — item ID of the rare relic, or null if the roll missed
 */
export function rollBossLoot() {
  // Guaranteed potion
  const potion = BOSS_POTION_POOL[Math.floor(Math.random() * BOSS_POTION_POOL.length)];

  // Rare relic roll
  let relic = null;
  if (Math.random() < BOSS_RELIC_CHANCE) {
    const totalWeight = BOSS_RELIC_POOL.reduce((s, e) => s + e.weight, 0);
    let rand = Math.random() * totalWeight;
    for (const entry of BOSS_RELIC_POOL) {
      rand -= entry.weight;
      if (rand <= 0) { relic = entry.itemId; break; }
    }
    if (!relic) relic = BOSS_RELIC_POOL[BOSS_RELIC_POOL.length - 1].itemId;
  }

  return { potion, relic };
}

// Regular (non-boss) kills have a very low chance to drop a relic too.
export const MOB_RELIC_CHANCE = 0.02; // 2 %

/**
 * Rolls a chance for a random relic to drop from a normal (non-boss) kill.
 * Returns the relic item ID, or null if the roll missed.
 */
export function rollMobRelic() {
  if (Math.random() >= MOB_RELIC_CHANCE) return null;
  const totalWeight = BOSS_RELIC_POOL.reduce((s, e) => s + e.weight, 0);
  let rand = Math.random() * totalWeight;
  for (const entry of BOSS_RELIC_POOL) {
    rand -= entry.weight;
    if (rand <= 0) return entry.itemId;
  }
  return BOSS_RELIC_POOL[BOSS_RELIC_POOL.length - 1].itemId;
}

// ── Passive relics ───────────────────────────────────────────────────────
// No longer craftable — dropped by A-Rank+ monsters and bosses instead.
// Weighted like the magic-weapon boss pool; rarer/stronger relics are lower.
export const PASSIVE_RELIC_POOL = [
  { itemId: "gold_sigil",     weight: 22 },
  { itemId: "scholars_mark",  weight: 20 },
  { itemId: "iron_ward",      weight: 18 },
  { itemId: "war_brand",      weight: 14 },
  { itemId: "blood_stone",    weight: 10 },
  { itemId: "void_prism",     weight: 6  },
];

// Zones whose kills are eligible to drop a passive relic ("A-Rank or upper").
export const RELIC_DROP_ZONES = new Set([
  "Dungeon Gate: A-Rank",
  "Dungeon Gate: S-Rank",
]);

export const PASSIVE_RELIC_BOSS_CHANCE = 0.25; // 25% on an A-Rank+ boss kill
export const PASSIVE_RELIC_MOB_CHANCE = 0.05;  // 5% on a regular A-Rank+ kill

/**
 * Rolls a chance for a passive relic to drop, gated to A-Rank+ zones only.
 * Returns the relic item ID, or null if the roll missed or the zone doesn't qualify.
 */
export function rollPassiveRelic(zoneName, isBoss) {
  if (!RELIC_DROP_ZONES.has(zoneName)) return null;

  const chance = isBoss ? PASSIVE_RELIC_BOSS_CHANCE : PASSIVE_RELIC_MOB_CHANCE;
  if (Math.random() >= chance) return null;

  const totalWeight = PASSIVE_RELIC_POOL.reduce((s, e) => s + e.weight, 0);
  let rand = Math.random() * totalWeight;
  for (const entry of PASSIVE_RELIC_POOL) {
    rand -= entry.weight;
    if (rand <= 0) return entry.itemId;
  }
  return PASSIVE_RELIC_POOL[PASSIVE_RELIC_POOL.length - 1].itemId;
}

export const LOOT_TABLES = {
  "Sanctuary City": [
    { itemId: "slime_gel",      weight: 40, minQty: 1, maxQty: 2 },
    { itemId: "mushroom_spore", weight: 35, minQty: 1, maxQty: 2 },
    { itemId: "goblin_tooth",   weight: 30, minQty: 1, maxQty: 2 },
    { itemId: "boar_tusk",      weight: 20, minQty: 1, maxQty: 1 },
    { itemId: "monster_core",   weight: 15, minQty: 1, maxQty: 1 },
  ],
  "Dungeon Gate: E-Rank": [
    { itemId: "shadow_fang",    weight: 30, minQty: 1, maxQty: 2 },
    { itemId: "spider_silk",    weight: 25, minQty: 1, maxQty: 2 },
    { itemId: "bone_shard",     weight: 35, minQty: 1, maxQty: 3 },
    { itemId: "bat_wing",       weight: 30, minQty: 1, maxQty: 2 },
    { itemId: "kobold_claw",    weight: 25, minQty: 1, maxQty: 2 },
    { itemId: "orc_hide",       weight: 20, minQty: 1, maxQty: 1 },
    { itemId: "cave_shard",     weight: 22, minQty: 1, maxQty: 2 },
    { itemId: "monster_core",   weight: 20, minQty: 1, maxQty: 2 },
  ],
  "Dungeon Gate: A-Rank": [
    { itemId: "troll_hide",      weight: 28, minQty: 1, maxQty: 2 },
    { itemId: "crystal_fragment",weight: 22, minQty: 1, maxQty: 2 },
    { itemId: "hellfire_fang",   weight: 22, minQty: 1, maxQty: 2 },
    { itemId: "medusa_scale",    weight: 16, minQty: 1, maxQty: 1 },
    { itemId: "shadow_essence",  weight: 20, minQty: 1, maxQty: 2 },
    { itemId: "gargoyle_stone",  weight: 20, minQty: 1, maxQty: 2 },
    { itemId: "minotaur_horn",   weight: 14, minQty: 1, maxQty: 1 },
    { itemId: "monster_core",    weight: 25, minQty: 1, maxQty: 2 },
  ],
  "Dungeon Gate: S-Rank": [
    { itemId: "dark_crystal",    weight: 28, minQty: 1, maxQty: 2 },
    { itemId: "lich_essence",    weight: 20, minQty: 1, maxQty: 1 },
    { itemId: "dragon_scale",    weight: 10, minQty: 1, maxQty: 1 },
    { itemId: "void_shard",      weight: 25, minQty: 1, maxQty: 2 },
    { itemId: "monster_core",    weight: 30, minQty: 1, maxQty: 3 },
  ],
};

/**
 * Roll loot drops for a given zone.
 * Returns an array of { itemId, qty } objects — may have duplicates merged.
 * Number of rolls: 1–3 chosen randomly.
 */
export function rollLoot(zoneName) {
  const table = LOOT_TABLES[zoneName] ?? LOOT_TABLES["Sanctuary City"];
  const totalWeight = table.reduce((sum, e) => sum + e.weight, 0);
  const numRolls = Math.floor(Math.random() * 3) + 1; // 1, 2 or 3 rolls

  /** Weighted-random pick from the table. */
  function pickOne() {
    let rand = Math.random() * totalWeight;
    for (const entry of table) {
      rand -= entry.weight;
      if (rand <= 0) return entry;
    }
    return table[table.length - 1];
  }

  const drops = [];
  for (let i = 0; i < numRolls; i++) {
    const entry = pickOne();
    const qty   = Math.floor(Math.random() * (entry.maxQty - entry.minQty + 1)) + entry.minQty;
    const existing = drops.find(d => d.itemId === entry.itemId);
    if (existing) {
      existing.qty += qty;
    } else {
      drops.push({ itemId: entry.itemId, qty });
    }
  }

  return drops;
}
