import { db } from "./db.js";
import { getOrCreatePlayer, activateBuff, incrementStat, changeClass } from "./players.js";
import { addItem } from "./inventory.js";
import { getItem } from "../config/items.js";
import { getShopRotation } from "./shopRotation.js";

/**
 * Atomically purchase an NPC market item (buff potion or armor) with Gold.
 * Re-validates affordability inside the transaction immediately before
 * deducting, so two concurrent purchases can never both pass the check and
 * only one actually pay -- the loser always sees an up-to-date balance.
 *
 * Returns { ok: true, item } on success, or { ok: false, reason } otherwise.
 */
export const purchaseNpcItem = db.transaction((userId, itemId) => {
  const item = getItem(itemId);
  if (!item || item.buyPrice == null) {
    return { ok: false, reason: "That item isn't sold here." };
  }

  const player = getOrCreatePlayer(userId);

  // Server-side class restriction check
  if (item.classOnly && player.hunter_class !== item.classOnly) {
    return { ok: false, reason: `**${item.name}** is only available to the ${item.classOnly} class.` };
  }

  if (player.gold < item.buyPrice) {
    return { ok: false, reason: `You can't afford **${item.name}** (${item.buyPrice} Gold).` };
  }

  // Deduct atomically within this transaction (not via the clamping
  // updateGold helper) so the affordability check above can't be raced.
  db.prepare(`UPDATE players SET gold = gold - ? WHERE user_id = ? AND gold >= ?`).run(
    item.buyPrice,
    userId,
    item.buyPrice
  );
  const afterGold = db.prepare(`SELECT gold FROM players WHERE user_id = ?`).get(userId);
  if (!afterGold || afterGold.gold < 0) {
    // Should be unreachable given the guard above, but bail safely if hit.
    return { ok: false, reason: "Purchase failed. Try again." };
  }

  if (item.classChange) {
    // Reincarnation tome: change class, reset level/exp/weapons.
    if (player.hunter_class === item.classChange) {
      return { ok: false, reason: `You are already a **${item.classChange}**!` };
    }
    changeClass(userId, item.classChange);
  } else if (item.statUp) {
    // Class tome: permanently increment a base stat — no inventory entry needed.
    incrementStat(userId, item.statUp, item.statUpAmount ?? 1);
  } else if (item.buff) {
    activateBuff(userId, item.buff, item.durationMs);
  } else {
    // Armor and magic weapons go to inventory only -- the player equips
    // them manually via /inventory instead of it happening automatically
    // on purchase.
    addItem(userId, itemId, 1);
  }

  return { ok: true, item };
});

/**
 * Atomically purchase an item from the rotating NPC shop stock (mob-drop
 * loot marked up for resale, or an occasional bonus magic weapon).
 * Re-validates the item is still in the current rotation and re-checks
 * affordability inside the transaction, same guarantees as purchaseNpcItem.
 *
 * Returns { ok: true, item, price } on success, or { ok: false, reason } otherwise.
 */
export const purchaseRotationItem = db.transaction((userId, itemId) => {
  const item = getItem(itemId);
  if (!item) {
    return { ok: false, reason: "That item isn't sold here." };
  }

  const slot = getShopRotation().find((s) => s.itemId === itemId);
  if (!slot) {
    return { ok: false, reason: "That item is no longer in stock -- the shop has refreshed." };
  }

  const player = getOrCreatePlayer(userId);

  if (item.classOnly && player.hunter_class !== item.classOnly) {
    return { ok: false, reason: `**${item.name}** is only available to the ${item.classOnly} class.` };
  }

  if (player.gold < slot.price) {
    return { ok: false, reason: `You can't afford **${item.name}** (${slot.price} Gold).` };
  }

  db.prepare(`UPDATE players SET gold = gold - ? WHERE user_id = ? AND gold >= ?`).run(
    slot.price,
    userId,
    slot.price
  );
  const afterGold = db.prepare(`SELECT gold FROM players WHERE user_id = ?`).get(userId);
  if (!afterGold || afterGold.gold < 0) {
    return { ok: false, reason: "Purchase failed. Try again." };
  }

  // Goes to inventory only -- the player equips manually via /inventory.
  addItem(userId, itemId, 1);

  return { ok: true, item, price: slot.price };
});
