// -----------------------------------------------------------------------
// Enemy catalog — spawn zones, rewards, visuals, and progression gates.
// -----------------------------------------------------------------------
// For each monster:
//   hp / dmg          -> kept for reference only; actual combat stats now
//                        come from src/config/mob-stats.js (see below).
//                        Edit that file to change health and attack damage.
//   gate               -> the zone name (must match a key in zones.js)
//                          where this monster can be encountered.
//   recommendedLevel   -> the player level required to fight it. Players
//                          below this level will not encounter it at all
//                          (see canFight()/getEligiblePool() below).
//   isBoss             -> if true, encountering this mob shows the Boss
//                          Door screen before combat starts. Boss stat
//                          caps are also raised (see mob-stats.js).
//   expReward/goldReward -> unchanged reward fields, tune freely too.
//   sprite/sceneAlive/sceneDead -> unchanged visual asset fields.
// -----------------------------------------------------------------------
import { getMobStats } from "./mob-stats.js";
export const ENEMIES = {
  // --- Sanctuary City ---
  slime: {
    name: "Slime",
    sprite: "slime.png",
    sceneAlive: "slime_alive.png",
    sceneDead: "slime_dead.png",
    hp: 1,
    dmg: 4,
    gate: "Sanctuary City",
    recommendedLevel: 1,
    expReward: 15,
    goldReward: [5, 20],
  },
  mushroom_sporeling: {
    name: "Mushroom Sporeling",
    sprite: "mushroom_sporeling.png",
    sceneAlive: "mushroom_sporeling_alive.png",
    sceneDead: "mushroom_sporeling_dead.png",
    hp: 2,
    dmg: 5,
    gate: "Sanctuary City",
    recommendedLevel: 1,
    expReward: 20,
    goldReward: [8, 25],
  },
  wild_boar: {
    name: "Wild Boar",
    sprite: "wild_boar.png",
    sceneAlive: "wild_boar_alive.png",
    sceneDead: "wild_boar_dead.png",
    hp: 5,
    dmg: 8,
    gate: "Sanctuary City",
    recommendedLevel: 2,
    expReward: 35,
    goldReward: [15, 40],
  },
  giant_rat: {
    name: "Giant slime",
    sceneAlive: "slime_alive.png",
    sceneDead: "slime_dead.png",
    gate: "Sanctuary City",
    recommendedLevel: 1,
    expReward: 12,
    goldReward: [4, 15],
  },
  stray_wolf: {
    name: "Stray Wolf",
    sceneAlive: "wild_boar_alive.png",
    sceneDead: "wild_boar_dead.png",
    gate: "Sanctuary City",
    recommendedLevel: 2,
    expReward: 30,
    goldReward: [12, 35],
  },
  venomous_snake: {
    name: "Venomous Snake",
    sceneAlive: "kobold_alive.jpg",
    sceneDead: "kobold_dead.jpg",
    gate: "Sanctuary City",
    recommendedLevel: 1,
    expReward: 18,
    goldReward: [6, 20],
  },
  horned_beetle: {
    name: "Horned Beetle",
    sceneAlive: "rock_worm_alive.jpg",
    sceneDead: "rock_worm_dead.jpg",
    gate: "Sanctuary City",
    recommendedLevel: 1,
    expReward: 14,
    goldReward: [5, 16],
  },
  mud_crab: {
    name: "Mud Crab",
    sceneAlive: "shadow_bat_alive.png",
    sceneDead: "shadow_bat_dead.png",
    gate: "Sanctuary City",
    recommendedLevel: 2,
    expReward: 28,
    goldReward: [10, 30],
  },
  forest_sprite: {
    name: "Forest Sprite",
    sceneAlive: "mushroom_sporeling_alive.png",
    sceneDead: "mushroom_sporeling_dead.png",
    gate: "Sanctuary City",
    recommendedLevel: 3,
    expReward: 40,
    goldReward: [18, 45],
  },
  bandit: {
    name: "Bandit",
    sceneAlive: "goblin_skirmisher_alive.jpg",
    sceneDead: "goblin_skirmisher_dead.jpg",
    gate: "Sanctuary City",
    recommendedLevel: 3,
    expReward: 38,
    goldReward: [16, 42],
  },

  // --- Dungeon Gate: E-Rank ---
  shadow_bat: {
    name: "Shadow Bat",
    sprite: "shadow_bat.png",
    sceneAlive: "shadow_bat_alive.png",
    sceneDead: "shadow_bat_dead.png",
    hp: 4,
    dmg: 10,
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 4,
    expReward: 30,
    goldReward: [15, 35],
  },
  kobold: {
    name: "Kobold",
    sceneAlive: "kobold_alive.jpg",
    sceneDead: "kobold_dead.jpg",
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 4,
    expReward: 35,
    goldReward: [18, 40],
  },
  goblin_skirmisher: {
    name: "Goblin Skirmisher",
    sceneAlive: "goblin_skirmisher_alive.jpg",
    sceneDead: "goblin_skirmisher_dead.jpg",
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 5,
    expReward: 45,
    goldReward: [22, 50],
  },
  rock_worm: {
    name: "Rock Worm",
    sceneAlive: "rock_worm_alive.jpg",
    sceneDead: "rock_worm_dead.jpg",
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 5,
    expReward: 50,
    goldReward: [25, 55],
  },
  giant_spider: {
    name: "Giant Spider",
    sprite: "giant_spider.png",
    sceneAlive: "giant_spider_alive.png",
    sceneDead: "giant_spider_dead.png",
    hp: 9,
    dmg: 16,
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 5,
    expReward: 75,
    goldReward: [40, 100],
  },
  skeleton_warrior: {
    name: "Skeleton Warrior",
    sprite: "skeleton_warrior.png",
    sceneAlive: "skeleton_warrior_alive.png",
    sceneDead: "skeleton_warrior_dead.png",
    hp: 8,
    dmg: 13,
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 6,
    expReward: 60,
    goldReward: [35, 80],
  },
  cave_stalker: {
    name: "Cave Stalker",
    sprite: "cave_stalker.png",
    sceneAlive: "cave_stalker_alive.png",
    sceneDead: "cave_stalker_dead.png",
    hp: 10,
    dmg: 15,
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 6,
    expReward: 72,
    goldReward: [40, 90],
  },
  orc: {
    name: "Orc",
    sprite: "orc.png",
    sceneAlive: "orc_alive.png",
    sceneDead: "orc_dead.png",
    hp: 11,
    dmg: 14,
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 6,
    expReward: 70,
    goldReward: [40, 90],
  },
  dark_dwarf: {
    name: "Dark Dwarf",
    sceneAlive: "dark_dwarf_alive.jpg",
    sceneDead: "dark_dwarf_dead.jpg",
    gate: "Dungeon Gate: E-Rank",
    recommendedLevel: 7,
    expReward: 80,
    goldReward: [45, 100],
  },

  // --- Dungeon Gate: A-Rank ---
  cave_troll: {
    name: "Cave Troll",
    sprite: "cave_troll.png",
    sceneAlive: "cave_troll_alive.png",
    sceneDead: "cave_troll_dead.png",
    hp: 19,
    dmg: 20,
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 12,
    expReward: 130,
    goldReward: [80, 160],
  },
  gargoyle: {
    name: "Gargoyle",
    sceneAlive: "gargoyle_alive.jpg",
    sceneDead: "gargoyle_dead.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 12,
    expReward: 140,
    goldReward: [85, 170],
  },
  imp: {
    name: "Imp",
    sceneAlive: "imp_alive_cave.jpg",
    sceneDead: "imp_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 13,
    expReward: 150,
    goldReward: [90, 180],
  },
  hellhound: {
    name: "Hellhound",
    sceneAlive: "hellhound_alive_cave.jpg",
    sceneDead: "hellhound_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 13,
    expReward: 160,
    goldReward: [95, 190],
  },
  shadow_assassin: {
    name: "Shadow Assassin",
    sceneAlive: "shadow_assassin_alive_cave.jpg",
    sceneDead: "shadow_assassin_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 14,
    expReward: 170,
    goldReward: [100, 200],
  },
  crystal_golem: {
    name: "Crystal Golem",
    sprite: "crystal_golem.png",
    sceneAlive: "crystal_golem_alive.png",
    sceneDead: "crystal_golem_dead.png",
    hp: 24,
    dmg: 22,
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 14,
    expReward: 180,
    goldReward: [120, 250],
  },
  naga: {
    name: "Naga",
    sceneAlive: "naga_alive_cave.jpg",
    sceneDead: "naga_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 15,
    expReward: 190,
    goldReward: [120, 230],
  },
  medusa: {
    name: "Medusa",
    sceneAlive: "medusa_alive_cave.jpg",
    sceneDead: "medusa_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 15,
    expReward: 200,
    goldReward: [130, 250],
  },
  minotaur: {
    name: "Minotaur",
    sceneAlive: "minotaur_alive_cave.jpg",
    sceneDead: "minotaur_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 16,
    expReward: 210,
    goldReward: [140, 270],
  },
  beholder: {
    name: "Beholder",
    sceneAlive: "beholder_alive_cave.jpg",
    sceneDead: "beholder_dead_cave.jpg",
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 16,
    expReward: 200,
    goldReward: [135, 260],
  },
  orc_king: {
    name: "Orc King",
    sprite: "orc_king.png",
    sceneAlive: "orc_king_alive.png",
    sceneDead: "orc_king_dead.png",
    hp: 30,
    dmg: 26,
    gate: "Dungeon Gate: A-Rank",
    recommendedLevel: 17,
    expReward: 220,
    goldReward: [150, 300],
  },

  // --- Dungeon Gate: S-Rank ---
  necromancer: {
    name: "Necromancer",
    sceneAlive: "necromancer_alive_cave.jpg",
    sceneDead: "necromancer_dead_cave.jpg",
    gate: "Dungeon Gate: S-Rank",
    recommendedLevel: 20,
    expReward: 350,
    goldReward: [250, 500],
  },
  lich: {
    name: "Lich",
    sceneAlive: "lich_alive_cave.jpg",
    sceneDead: "lich_dead_cave.jpg",
    gate: "Dungeon Gate: S-Rank",
    recommendedLevel: 22,
    expReward: 400,
    goldReward: [300, 600],
  },
  cyclops: {
    name: "Cyclops",
    sceneAlive: "cyclops_alive_cave.jpg",
    sceneDead: "cyclops_dead_cave.jpg",
    gate: "Dungeon Gate: S-Rank",
    recommendedLevel: 24,
    expReward: 450,
    goldReward: [350, 700],
  },
  manticore: {
    name: "Manticore",
    sceneAlive: "manticore_alive_cave.jpg",
    sceneDead: "manticore_dead_cave.jpg",
    gate: "Dungeon Gate: S-Rank",
    recommendedLevel: 26,
    expReward: 500,
    goldReward: [400, 800],
  },
  black_dragon: {
    name: "Black Dragon",
    sceneAlive: "black_dragon_alive_cave.jpg",
    sceneDead: "black_dragon_dead_cave.jpg",
    gate: "Dungeon Gate: S-Rank",
    recommendedLevel: 28,
    isBoss: true,
    expReward: 1500,
    goldReward: [1000, 2000],
  },
};

function toBattleStats(key) {
  const enemy = ENEMIES[key];
  // hp and atk come from mob-stats.js. Boss flag is forwarded so the stat
  // ceiling is raised for boss-tier enemies.
  const stats = getMobStats(key, enemy.isBoss ?? false);
  return {
    key,
    ...enemy,
    hp: stats.hp,
    minDmg: stats.minDmg,
    maxDmg: stats.maxDmg,
  };
}

/** Returns every monster key that spawns in the given gate/zone. */
export function getMonsterPool(gateName) {
  return Object.entries(ENEMIES)
    .filter(([, enemy]) => enemy.gate === gateName)
    .map(([key]) => key);
}

/** Picks a random monster from a pool of keys, resolved to full battle stats. */
export function rollMonster(pool) {
  const key = pool[Math.floor(Math.random() * pool.length)];
  return toBattleStats(key);
}

/** True if a player of the given level is allowed to fight this monster. */
export function canFight(playerLevel, enemyKey) {
  const enemy = ENEMIES[enemyKey];
  if (!enemy) return false; // unknown/malformed key -- never eligible
  return playerLevel >= enemy.recommendedLevel;
}

/**
 * Narrows a pool of monster keys down to ones the player's level allows.
 * Returns an empty array if the player isn't strong enough for anything in
 * the pool yet (or the pool itself is empty).
 */
export function getEligiblePool(pool, playerLevel) {
  return pool.filter((key) => canFight(playerLevel, key));
}

/**
 * Lowest recommended level among a pool of monster keys, for messaging.
 * Returns null if the pool is empty (e.g. a zone has no enemies mapped to
 * it), so callers can show a distinct "nothing configured here" message
 * instead of a broken "level Infinity" one.
 */
export function lowestRecommendedLevel(pool) {
  if (pool.length === 0) return null;
  return Math.min(...pool.map((key) => ENEMIES[key].recommendedLevel));
}

/**
 * Scales a resolved monster's HP, damage, and rewards based on the player's
 * level, using two stacked multipliers:
 *
 *   1. Level curve  — every mob gets steadily tougher as the player levels
 *      up overall, even one sitting exactly at its recommendedLevel. Adds
 *      5% per player level above 1, capped at ×3.
 *   2. Overlevel gap — on top of that, each level the player exceeds the
 *      mob's own recommendedLevel by adds another 10%, capped at ×5. This
 *      keeps low-level zones from trivializing once you outgrow them.
 *
 * The two multipliers stack (multiplicatively) and the combined result is
 * capped at ×12 so numbers stay sane. Gold/EXP scale with the same
 * multiplier so the extra challenge stays worth it.
 *
 * @param {object} monster  - fully resolved monster from rollMonster()
 * @param {number} playerLevel
 * @returns {object} a new monster object with scaled stats
 */
export function scaleMonsterToPlayer(monster, playerLevel) {
  const levelMult    = Math.min(1 + Math.max(0, playerLevel - 1) * 0.05, 3.0);
  const gap           = Math.max(0, playerLevel - monster.recommendedLevel);
  const overlevelMult = Math.min(1 + gap * 0.10, 5.0);
  const mult = Math.min(levelMult * overlevelMult, 12.0);
  if (mult === 1) return monster;
  return {
    ...monster,
    hp:         Math.ceil(monster.hp     * mult),
    minDmg:     Math.ceil(monster.minDmg * mult),
    maxDmg:     Math.ceil(monster.maxDmg * mult),
    expReward:  Math.ceil(monster.expReward        * mult),
    goldReward: [
      Math.ceil(monster.goldReward[0] * mult),
      Math.ceil(monster.goldReward[1] * mult),
    ],
  };
}
