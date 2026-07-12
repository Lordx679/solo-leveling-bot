// -----------------------------------------------------------------------
// Rotating NPC shop stock.
// -----------------------------------------------------------------------
// A batch of random mob-drop loot (and, sometimes, a rare magic weapon) is
// generated and shared by every player. It's persisted in SQLite (single
// row, id = 1) so the same rotation survives bot restarts, and is
// regenerated automatically once SHOP_ROTATION_INTERVAL_MS has elapsed.
// -----------------------------------------------------------------------
import { db } from "./db.js";
import { ITEMS, getItem, MAGIC_WEAPON_STOCK } from "../config/items.js";

export const SHOP_ROTATION_INTERVAL_MS = 10 * 60 * 1000; // 10 minutes

const ROTATION_SLOT_COUNT  = 5;    // how many loot items are on offer each rotation
const MAGIC_WEAPON_CHANCE  = 0.30; // chance a bonus magic weapon appears this rotation

// Every droppable loot item (see config/loot.js drop tables) is eligible.
const LOOT_POOL = Object.values(ITEMS)
  .filter((item) => item.loot)
  .map((item) => item.id);

/** Loot items only carry a sellPrice by default -- the shop marks it up. */
function lootBuyPrice(item) {
  return Math.ceil((item.sellPrice ?? 20) * 3);
}

/** Magic weapons are normally craft-only; give them a gold-only buy price here. */
function magicWeaponBuyPrice(item) {
  if (item.buyPrice != null) return item.buyPrice;
  if (item.recipe?.gold) return item.recipe.gold * 3;
  return 5000;
}

function rollLootSlots(count) {
  const pool  = [...LOOT_POOL];
  const picks = [];
  while (picks.length < count && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    picks.push(pool.splice(idx, 1)[0]);
  }
  return picks;
}

function generateRotation() {
  const slots = rollLootSlots(ROTATION_SLOT_COUNT).map((itemId) => ({
    itemId,
    price: lootBuyPrice(getItem(itemId)),
    kind:  "loot",
  }));

  if (Math.random() < MAGIC_WEAPON_CHANCE) {
    const weaponId = MAGIC_WEAPON_STOCK[Math.floor(Math.random() * MAGIC_WEAPON_STOCK.length)];
    slots.push({
      itemId: weaponId,
      price:  magicWeaponBuyPrice(getItem(weaponId)),
      kind:   "weapon",
    });
  }

  return slots;
}

function readRow() {
  return db.prepare(`SELECT items, generated_at FROM npc_shop_rotation WHERE id = 1`).get();
}

function writeRow(items, generatedAt) {
  db.prepare(`
    INSERT INTO npc_shop_rotation (id, items, generated_at) VALUES (1, ?, ?)
    ON CONFLICT (id) DO UPDATE SET items = excluded.items, generated_at = excluded.generated_at
  `).run(JSON.stringify(items), generatedAt);
}

/**
 * Returns the current rotating shop stock as an array of
 * { itemId, price, kind }, generating a fresh batch if the previous one has
 * expired (or none exists yet).
 */
export function getShopRotation() {
  const now = Date.now();
  const row = readRow();

  if (row && now - row.generated_at < SHOP_ROTATION_INTERVAL_MS) {
    return JSON.parse(row.items);
  }

  const items = generateRotation();
  writeRow(items, now);
  return items;
}

/** Milliseconds remaining until the current rotation expires (for UI display). */
export function getRotationMsRemaining() {
  const row = readRow();
  if (!row) return 0;
  return Math.max(0, SHOP_ROTATION_INTERVAL_MS - (Date.now() - row.generated_at));
}
