import { db } from "./db.js";
import { addItem, getInventoryItem } from "./inventory.js";
import { updateGold, getPlayer } from "./players.js";

function insertListing(sellerId, itemId, quantity, price) {
  db.prepare(
    `INSERT INTO global_market (seller_id, item_id, price, quantity) VALUES (?, ?, ?, ?)`
  ).run(sellerId, itemId, price, quantity);
}

/**
 * Atomically deduct `quantity` of `itemId` from the seller's inventory and
 * create the corresponding market listing. Returns false (no mutation) if
 * the seller doesn't have enough of the item, so a partial failure can never
 * remove inventory without creating a listing (or vice versa).
 */
export const listItem = db.transaction((sellerId, itemId, quantity, price) => {
  const removed = addItem(sellerId, itemId, -quantity);
  if (!removed) return false;
  insertListing(sellerId, itemId, quantity, price);
  return true;
});

export function getActiveListings(limit = 10, offset = 0) {
  return db
    .prepare(`SELECT * FROM global_market ORDER BY listing_id DESC LIMIT ? OFFSET ?`)
    .all(limit, offset);
}

export function countListings() {
  return db.prepare(`SELECT COUNT(*) AS count FROM global_market`).get().count;
}

export function getListing(listingId) {
  return db.prepare(`SELECT * FROM global_market WHERE listing_id = ?`).get(listingId);
}

/**
 * Atomically purchase a market listing.
 *
 * Re-validates everything inside the transaction (listing still exists,
 * buyer can afford it) before mutating any state, and rolls back cleanly
 * (throws) if any guardrail fails.
 */
export const purchaseListing = db.transaction((buyerId, listingId) => {
  const listing = getListing(listingId);
  if (!listing) {
    return { ok: false, reason: "This listing no longer exists." };
  }

  if (listing.seller_id === buyerId) {
    return { ok: false, reason: "You cannot buy your own listing." };
  }

  const buyer = getPlayer(buyerId);
  const totalCost = listing.price * listing.quantity;

  if (!buyer || buyer.gold < totalCost) {
    return { ok: false, reason: "You do not have enough gold for this purchase." };
  }

  // Re-check the listing still exists at the moment of deletion (race guard).
  const deleted = db
    .prepare(`DELETE FROM global_market WHERE listing_id = ?`)
    .run(listingId);

  if (deleted.changes === 0) {
    // Someone else bought it first between our SELECT and DELETE.
    return { ok: false, reason: "This listing was just purchased by someone else." };
  }

  updateGold(buyerId, -totalCost);
  updateGold(listing.seller_id, totalCost);
  addItem(buyerId, listing.item_id, listing.quantity);

  return {
    ok: true,
    itemId: listing.item_id,
    quantity: listing.quantity,
    totalCost,
    sellerId: listing.seller_id,
  };
});

/**
 * Remove one of the seller's own listings and refund the item stack to
 * their inventory (used if they want to cancel, not part of core spec but
 * kept small/optional -- exported for completeness).
 */
export function cancelListing(sellerId, listingId) {
  const listing = getListing(listingId);
  if (!listing || listing.seller_id !== sellerId) return false;
  db.prepare(`DELETE FROM global_market WHERE listing_id = ?`).run(listingId);
  addItem(sellerId, listing.item_id, listing.quantity);
  return true;
}
