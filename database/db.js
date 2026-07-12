import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, "..", "..", "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, "game.db");

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// ── Schema migrations (safe: no-op if column already exists) ─────────────────
try { db.exec(`ALTER TABLE guilds ADD COLUMN max_members INTEGER NOT NULL DEFAULT 20`); } catch { /* already exists */ }

/**
 * Initialize all game tables if they don't already exist.
 */
export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS players (
      user_id       TEXT PRIMARY KEY,
      level         INTEGER NOT NULL DEFAULT 1,
      exp           INTEGER NOT NULL DEFAULT 0,
      gold          INTEGER NOT NULL DEFAULT 100,
      current_zone  TEXT NOT NULL DEFAULT 'Sanctuary City',
      hp            INTEGER NOT NULL DEFAULT 100,
      max_hp        INTEGER NOT NULL DEFAULT 100,
      str           INTEGER NOT NULL DEFAULT 5,
      agi           INTEGER NOT NULL DEFAULT 5,
      int           INTEGER NOT NULL DEFAULT 5,
      stat_points   INTEGER NOT NULL DEFAULT 0,
      last_explore  INTEGER NOT NULL DEFAULT 0,
      defense       INTEGER NOT NULL DEFAULT 0,
      equipped_armor TEXT,
      equipped_relic TEXT,
      buff_xp_expires   INTEGER NOT NULL DEFAULT 0,
      buff_gold_expires INTEGER NOT NULL DEFAULT 0,
      buff_dmg_expires  INTEGER NOT NULL DEFAULT 0,
      death_cooldown    INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS inventories (
      user_id     TEXT NOT NULL,
      item_id     TEXT NOT NULL,
      quantity    INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, item_id)
    );

    CREATE TABLE IF NOT EXISTS global_market (
      listing_id  INTEGER PRIMARY KEY AUTOINCREMENT,
      seller_id   TEXT NOT NULL,
      item_id     TEXT NOT NULL,
      price       INTEGER NOT NULL,
      quantity    INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS quest_progress (
      user_id     TEXT NOT NULL,
      quest_id    TEXT NOT NULL,
      period_key  TEXT NOT NULL,
      progress    INTEGER NOT NULL DEFAULT 0,
      claimed     INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, quest_id, period_key)
    );

    CREATE TABLE IF NOT EXISTS guilds (
      guild_id    INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL UNIQUE,
      owner_id    TEXT NOT NULL,
      level       INTEGER NOT NULL DEFAULT 1,
      treasury    INTEGER NOT NULL DEFAULT 0,
      buffs       TEXT NOT NULL DEFAULT '[]',
      is_open     INTEGER NOT NULL DEFAULT 1,
      created_at  INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS guild_members (
      guild_id    INTEGER NOT NULL,
      user_id     TEXT NOT NULL,
      role        TEXT NOT NULL DEFAULT 'member',
      joined_at   INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS guild_join_requests (
      request_id    INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id      INTEGER NOT NULL,
      requester_id  TEXT NOT NULL,
      status        TEXT NOT NULL DEFAULT 'pending',
      created_at    INTEGER NOT NULL
    );

    -- Single-row singleton (id is always 1) holding the current rotating
    -- NPC shop stock (mob-drop loot + occasional magic weapon), regenerated
    -- every SHOP_ROTATION_INTERVAL_MS (see database/shopRotation.js).
    CREATE TABLE IF NOT EXISTS npc_shop_rotation (
      id            INTEGER PRIMARY KEY CHECK (id = 1),
      items         TEXT NOT NULL,
      generated_at  INTEGER NOT NULL
    );

    -- Skills a player has permanently unlocked from their class's Skill Tree.
    CREATE TABLE IF NOT EXISTS player_skills (
      user_id     TEXT NOT NULL,
      skill_id    TEXT NOT NULL,
      unlocked_at INTEGER NOT NULL,
      PRIMARY KEY (user_id, skill_id)
    );
  `);

  migrateSchema();
  console.log("[Database] Tables verified/initialized.");
}

/**
 * Lightweight additive migration: adds any columns introduced after the
 * original CREATE TABLE that may be missing from a pre-existing database
 * file (CREATE TABLE IF NOT EXISTS never retrofits existing tables).
 */
function migrateSchema() {
  const existingColumns = new Set(
    db.prepare(`PRAGMA table_info(players)`).all().map((c) => c.name)
  );
  const columnsToAdd = [
    ["defense", "INTEGER NOT NULL DEFAULT 0"],
    ["equipped_armor", "TEXT"],
    ["equipped_relic", "TEXT"],
    ["buff_xp_expires", "INTEGER NOT NULL DEFAULT 0"],
    ["buff_gold_expires", "INTEGER NOT NULL DEFAULT 0"],
    ["buff_dmg_expires", "INTEGER NOT NULL DEFAULT 0"],
    ["death_cooldown", "INTEGER NOT NULL DEFAULT 0"],
    ["hunter_name", "TEXT"],
    ["hunter_age", "INTEGER"],
    ["hunter_class", "TEXT"],
    ["equipped_weapon", "TEXT"],
    ["equipped_passive_relic", "TEXT"],
    ["mana", "INTEGER NOT NULL DEFAULT 50"],
    ["max_mana", "INTEGER NOT NULL DEFAULT 50"],
    ["skill_points", "INTEGER NOT NULL DEFAULT 0"],
    ["pvp_wins", "INTEGER NOT NULL DEFAULT 0"],
    ["pvp_losses", "INTEGER NOT NULL DEFAULT 0"],
  ];
  for (const [name, ddl] of columnsToAdd) {
    if (!existingColumns.has(name)) {
      db.exec(`ALTER TABLE players ADD COLUMN ${name} ${ddl}`);
      console.log(`[Database] Migrated: added players.${name}`);
    }
  }
}
