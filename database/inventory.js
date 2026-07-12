import { db } from "./db.js";

const getItemStmt = db.prepare(
  `SELECT * FROM inventories WHERE user_id = ? AND item_id = ?`
);

export function getInventoryItem(userId, itemId) {
  return getItemStmt.get(userId, itemId);
}

export function getInventory(userId) {
  return db.prepare(`SELECT * FROM inventories WHERE user_id = ? AND quantity > 0`).all(userId);
}

const upsertStmt = db.prepare(`
  INSERT INTO inventories (user_id, item_id, quantity)
  VALUES (?, ?, ?)
  ON CONFLICT(user_id, item_id) DO UPDATE SET quantity = quantity + excluded.quantity
`);

/**
 * Add (or remove, with a negative delta) items from a player's inventory.
 * Returns false without mutating anything if a removal would go negative.
 */
export const addItem = db.transaction((userId, itemId, delta) => {
  if (delta < 0) {
    const current = getInventoryItem(userId, itemId);
    if (!current || current.quantity + delta < 0) return false;
  }
  upsertStmt.run(userId, itemId, delta);
  db.prepare(
    `DELETE FROM inventories WHERE user_id = ? AND item_id = ? AND quantity <= 0`
  ).run(userId, itemId);
  return true;
});
