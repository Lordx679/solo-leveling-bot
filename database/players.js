import { db } from "./db.js";
import { getItem } from "../config/items.js";
import { getClass } from "../config/classes.js";

const insertPlayer = db.prepare(`
  INSERT OR IGNORE INTO players (user_id) VALUES (?)
`);
const getPlayerStmt = db.prepare(`SELECT * FROM players WHERE user_id = ?`);

/**
 * Fetch a player row, creating a fresh one (defaults) if it doesn't exist.
 */
export function getOrCreatePlayer(userId) {
  insertPlayer.run(userId);
  return getPlayerStmt.get(userId);
}

export function getPlayer(userId) {
  return getPlayerStmt.get(userId);
}

export const NextLevelEXP = (level) => Math.floor(100 * Math.pow(level, 1.5));

const updateStatsStmt = db.prepare(`
  UPDATE players SET level = ?, exp = ?, stat_points = stat_points + ?, skill_points = skill_points + ?
  WHERE user_id = ?
`);

/**
 * Add EXP to a player, cascading through as many level-ups as the overflow
 * allows. Returns { player, levelsGained } so callers can report level-ups.
 */
export const grantExp = db.transaction((userId, amount) => {
  let player = getOrCreatePlayer(userId);
  let level = player.level;
  let exp = player.exp + amount;
  let levelsGained = 0;

  let needed = NextLevelEXP(level);
  while (exp >= needed) {
    exp -= needed;
    level += 1;
    levelsGained += 1;
    needed = NextLevelEXP(level);
  }

  if (levelsGained > 0) {
    // 5 stat points + 1 skill point per level gained.
    updateStatsStmt.run(level, exp, levelsGained * 5, levelsGained * 1, userId);
  } else {
    db.prepare(`UPDATE players SET exp = ? WHERE user_id = ?`).run(exp, userId);
  }

  return { player: getPlayer(userId), levelsGained };
});

const allocateStatStmt = {
  str: db.prepare(
    `UPDATE players SET str = str + 1, stat_points = stat_points - 1 WHERE user_id = ? AND stat_points > 0`
  ),
  agi: db.prepare(
    `UPDATE players SET agi = agi + 1, stat_points = stat_points - 1 WHERE user_id = ? AND stat_points > 0`
  ),
  int: db.prepare(
    `UPDATE players SET int = int + 1, stat_points = stat_points - 1 WHERE user_id = ? AND stat_points > 0`
  ),
};

/**
 * Spend one unallocated stat point on STR/AGI/INT. Returns true if a point
 * was actually spent (i.e. the player had points remaining).
 */
export function allocateStatPoint(userId, stat) {
  const stmt = allocateStatStmt[stat];
  if (!stmt) throw new Error(`Unknown stat: ${stat}`);
  const result = stmt.run(userId);
  // AGI drives mana — sync max_mana whenever AGI changes
  if (result.changes > 0 && stat === "agi") syncMaxMana(userId);
  return result.changes > 0;
}

export function updateGold(userId, delta) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET gold = MAX(0, gold + ?) WHERE user_id = ?`).run(delta, userId);
}

export function updateHp(userId, delta) {
  getOrCreatePlayer(userId);
  db.prepare(
    `UPDATE players SET hp = MIN(max_hp, MAX(0, hp + ?)) WHERE user_id = ?`
  ).run(delta, userId);
}

export function setZone(userId, zone) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET current_zone = ? WHERE user_id = ?`).run(zone, userId);
}

export function setLastExplore(userId, timestamp) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET last_explore = ? WHERE user_id = ?`).run(timestamp, userId);
}

export function fullHeal(userId) {
  db.prepare(`UPDATE players SET hp = max_hp WHERE user_id = ?`).run(userId);
}

const BUFF_COLUMN = {
  xp: "buff_xp_expires",
  gold: "buff_gold_expires",
  dmg: "buff_dmg_expires",
};

/**
 * Activate a timed buff (xp/gold/dmg), extending from the current time (or
 * from the existing expiry if the buff is already active, so re-buying
 * before it runs out stacks duration instead of wasting it). The
 * read-then-write is wrapped in a transaction so two concurrent purchases
 * can never both read the same base expiry and clobber each other.
 */
export const activateBuff = db.transaction((userId, buffType, durationMs) => {
  const column = BUFF_COLUMN[buffType];
  if (!column) throw new Error(`Unknown buff type: ${buffType}`);
  const player = getOrCreatePlayer(userId);
  const now = Date.now();
  const base = Math.max(now, player[column] || 0);
  const expiresAt = base + durationMs;
  db.prepare(`UPDATE players SET ${column} = ? WHERE user_id = ?`).run(expiresAt, userId);
  return expiresAt;
});

/**
 * Returns { xp, gold, dmg } booleans for whether each buff is currently
 * active on the player (i.e. its expiry timestamp is still in the future).
 */
export function getActiveBuffs(player) {
  const now = Date.now();
  return {
    xp: (player.buff_xp_expires || 0) > now,
    gold: (player.buff_gold_expires || 0) > now,
    dmg: (player.buff_dmg_expires || 0) > now,
  };
}

/**
 * Equip an owned armor item, recalculating the player's defense stat from
 * its `defense` value. Pass null to unequip.
 */
export function equipArmor(userId, itemId, defense) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET equipped_armor = ?, defense = ? WHERE user_id = ?`).run(
    itemId,
    itemId ? defense : 0,
    userId
  );
}

/**
 * Equip a magic weapon into the equipped_relic slot (same DB column, renamed
 * conceptually). Magic weapons provide active combat effects during battle.
 */
export function equipRelic(userId, itemId) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET equipped_relic = ? WHERE user_id = ?`).run(itemId, userId);
}

/**
 * Equip a crafted passive relic into the equipped_passive_relic slot.
 * Passive relics give permanent stat boosts (gold%, xp%, dmg reduction, etc.)
 */
export function equipPassiveRelic(userId, itemId) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET equipped_passive_relic = ? WHERE user_id = ?`).run(itemId, userId);
}

/**
 * Equip a class-exclusive legendary weapon (crafted, not bought) into the
 * dedicated weapon slot — separate from the relic slot, so both can be
 * equipped at once. Pass null to unequip.
 */
export function equipWeapon(userId, itemId) {
  const player = getOrCreatePlayer(userId);
  if (itemId) {
    const item = getItem(itemId);
    if (!item?.legendary || item.classOnly !== player.hunter_class) {
      // Server-side guard: never equip a legendary weapon that doesn't
      // belong to this player's class, no matter how it entered inventory.
      return;
    }
  }
  db.prepare(`UPDATE players SET equipped_weapon = ? WHERE user_id = ?`).run(itemId, userId);
}

// Pre-prepared statements for stat increments (whitelisted columns — safe)
const statIncrStmts = {
  str: db.prepare(`UPDATE players SET str = str + ? WHERE user_id = ?`),
  agi: db.prepare(`UPDATE players SET agi = agi + ? WHERE user_id = ?`),
  int: db.prepare(`UPDATE players SET int = int + ? WHERE user_id = ?`),
};

/**
 * Permanently add `amount` to one of a player's base stats (str / agi / int).
 * Used by class tome purchases. Throws on unknown stat name.
 */
export function incrementStat(userId, stat, amount = 1) {
  const stmt = statIncrStmts[stat];
  if (!stmt) throw new Error(`Unknown stat: ${stat}`);
  stmt.run(amount, userId);
  // AGI drives mana — sync max_mana whenever AGI changes
  if (stat === "agi") syncMaxMana(userId);
}

export function updateMana(userId, delta) {
  db.prepare(
    `UPDATE players SET mana = MIN(max_mana, MAX(0, mana + ?)) WHERE user_id = ?`
  ).run(delta, userId);
}

/**
 * Recompute and persist max_mana from the player's current INT stat.
 * Called whenever INT changes (tome purchase, class change, etc.).
 */
/** Recompute max_mana from current AGI (mana scales with agility). */
export function syncMaxMana(userId) {
  const p = getPlayer(userId);
  if (!p) return;
  const newMax = 50 + p.agi * 5;
  db.prepare(
    `UPDATE players SET max_mana = ?, mana = MIN(mana, ?) WHERE user_id = ?`
  ).run(newMax, newMax, userId);
}

/**
 * Change a hunter's class: reset level/exp/stats to the new class base,
 * clear all equipped slots, delete weapon/relic inventory, and grant the
 * new class's starting weapon. Costs must be validated before calling.
 */
export const changeClass = db.transaction((userId, newClassId) => {
  const cls = getClass(newClassId);
  if (!cls) throw new Error(`Unknown class: ${newClassId}`);

  const newStr   = 5 + (cls.statBonuses.str || 0);
  const newAgi   = 5 + (cls.statBonuses.agi || 0);
  const newInt   = 5 + (cls.statBonuses.int || 0);
  const newMaxHp = 100 + (cls.hpBonus || 0);
  const newMaxMana = 50 + newAgi * 5;           // mana scales with AGI

  // Reset core stats + clear all equipment slots
  db.prepare(`
    UPDATE players SET
      hunter_class         = ?,
      level                = 1,
      exp                  = 0,
      str                  = ?,
      agi                  = ?,
      int                  = ?,
      max_hp               = ?,
      hp                   = ?,
      mana                 = ?,
      max_mana             = ?,
      stat_points          = 0,
      defense              = 0,
      equipped_weapon      = NULL,
      equipped_armor       = NULL,
      equipped_relic       = NULL,
      equipped_passive_relic = NULL
    WHERE user_id = ?
  `).run(newClassId, newStr, newAgi, newInt, newMaxHp, newMaxHp, newMaxMana, newMaxMana, userId);

  // Remove all weapons and relics from inventory
  const inventoryRows = db.prepare(`SELECT item_id FROM inventories WHERE user_id = ?`).all(userId);
  for (const row of inventoryRows) {
    const item = getItem(row.item_id);
    if (item?.weapon || item?.magicWeapon || item?.legendary || item?.relic) {
      db.prepare(`DELETE FROM inventories WHERE user_id = ? AND item_id = ?`).run(userId, row.item_id);
    }
  }

  // Grant starting weapon of the new class
  db.prepare(`
    INSERT INTO inventories (user_id, item_id, quantity)
    VALUES (?, ?, 1)
    ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + 1
  `).run(userId, cls.startingWeapon);

  return db.prepare(`SELECT * FROM players WHERE user_id = ?`).get(userId);
});

/** Record a PvP duel win for the winner. */
export function recordPvpWin(userId) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET pvp_wins = pvp_wins + 1 WHERE user_id = ?`).run(userId);
}

/** Record a PvP duel loss for the loser. */
export function recordPvpLoss(userId) {
  getOrCreatePlayer(userId);
  db.prepare(`UPDATE players SET pvp_losses = pvp_losses + 1 WHERE user_id = ?`).run(userId);
}

export function setDeathCooldown(userId, expiresAt) {
  db.prepare(`UPDATE players SET death_cooldown = ? WHERE user_id = ?`).run(expiresAt, userId);
}

export function clearDeathCooldown(userId) {
  db.prepare(`UPDATE players SET death_cooldown = 0 WHERE user_id = ?`).run(userId);
}

/**
 * Returns true if the player has completed registration (has a hunter_name set).
 */
export function isRegistered(userId) {
  const row = db.prepare(`SELECT hunter_name FROM players WHERE user_id = ?`).get(userId);
  return !!(row && row.hunter_name);
}

// ── Pre-prepared statements for registration ─────────────────────────────────

const setRegistrationStmt = db.prepare(`
  UPDATE players
  SET hunter_name = ?, hunter_age = ?, hunter_class = ?,
      str = ?, agi = ?, int = ?, max_hp = ?, hp = ?,
      mana = ?, max_mana = ?
  WHERE user_id = ?
`);

const grantStartingWeaponStmt = db.prepare(`
  INSERT INTO inventories (user_id, item_id, quantity)
  VALUES (?, ?, 1)
  ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + 1
`);

/**
 * Atomically register a hunter with class stats and grant their starting weapon
 * in a single SQLite transaction. Idempotent: if the player is already
 * registered (hunter_name is set) the write is skipped and the existing row
 * is returned with alreadyRegistered: true.
 *
 * @returns {{ player: object, alreadyRegistered: boolean }}
 */
export const registerHunterWithWeapon = db.transaction((userId, name, age, classId, statBonuses = {}, hpBonus = 0, weaponId) => {
  insertPlayer.run(userId);
  const existing = getPlayerStmt.get(userId);
  if (existing?.hunter_name) return { player: existing, alreadyRegistered: true };

  const newStr   = 5 + (statBonuses.str || 0);
  const newAgi   = 5 + (statBonuses.agi || 0);
  const newInt   = 5 + (statBonuses.int || 0);
  const newMaxHp = 100 + hpBonus;
  const newMaxMana = 50 + newAgi * 5;          // mana scales with AGI
  setRegistrationStmt.run(name, age, classId, newStr, newAgi, newInt, newMaxHp, newMaxHp, newMaxMana, newMaxMana, userId);
  grantStartingWeaponStmt.run(userId, weaponId);
  return { player: getPlayerStmt.get(userId), alreadyRegistered: false };
});
