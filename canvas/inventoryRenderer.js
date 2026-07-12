// -----------------------------------------------------------------------
// Inventory Image Renderer
// Draws item icons onto the inventory background at the exact slot
// coordinates supplied by the layout spec (1665 × 945 image).
// -----------------------------------------------------------------------
import { createCanvas, loadImage } from "canvas";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder } from "discord.js";
import { getItem } from "../config/items.js";
import { ITEM_EMOJIS } from "../config/emojis.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT      = path.join(__dirname, "..");
const BG_PATH   = path.join(ROOT, "attached_assets", "inventory_transparent_v2_1783606610650.png");

/** Encode canvas as PNG off the main thread (libuv thread pool). */
function toBufferAsync(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBuffer((err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    });
  });
}

// ── Canvas size (matches background image) ────────────────────────────
const W = 1665;
const H = 945;

// ═══════════════════════════════════════════════════════════════════════
//  POSITION GUIDE — change these numbers to move things around
//
//  • All X values:  increase → move RIGHT,  decrease → move LEFT
//  • All Y values:  increase → move DOWN,   decrease → move UP
// ═══════════════════════════════════════════════════════════════════════

// ── Equipment slots (55 × 55 px each) ────────────────────────────────
//  Layout (left → right): Armor | Weapon | Magic Weapon | Potions | Relic
//  All five share the same Y.  Adjust individual X to nudge a single slot.
const EQ_SIZE = 75;
const EQ_SLOTS = [
  { role: "armor",       x: 243, y: 350 }, // ← Armor slot centre
  { role: "weapon",      x: 373, y: 350 }, // ← Weapon slot centre
  { role: "magicweapon", x: 498, y: 350 }, // ← Magic Weapon slot centre
  { role: "potions",     x: 627, y: 350 }, // ← Potions slot centre
  { role: "relic",       x: 857, y: 350 }, // ← Relic slot centre
];

// ── Inventory grid (5 columns × 4 rows = 20 slots, 76 × 76 px each) ──
//  INV_COLS → X centre of each column  (left/right per column)
//  INV_ROWS → Y centre of each row     (up/down per row)
const INV_SIZE = 76;
const INV_COLS = [913, 1025, 1137, 1249, 1361]; // columns 1-5 (left → right)
const INV_ROWS = [237,  341,  445,  549];        // rows    1-4 (top  → bottom)
const INV_SLOTS = [];
for (const y of INV_ROWS) for (const x of INV_COLS) INV_SLOTS.push({ x, y });

// ── Currency / HP text ────────────────────────────────────────────────
//  Move both lines by changing CURRENCY_X (left/right) or CURRENCY_Y (up/down).
//  HP appears 36 px below CURRENCY_Y automatically.
const CURRENCY_X = 1149;
const CURRENCY_Y = 750;

// ── Icon position within a slot ───────────────────────────────────────
//  These multipliers control where the emoji image sits inside its slot.
//  ICON_OFFSET_Y: negative = higher in slot, positive = lower.
//  ICON_SCALE:    fraction of slot size used for the icon (0–1).
//  LABEL_OFFSET_Y: fraction below slot centre for the text label.
const ICON_OFFSET_Y  = 0.3; // shift icon up/down  (relative to slot size)
const ICON_SCALE     =  1; // icon takes 68% of the slot width

// ═══════════════════════════════════════════════════════════════════════

// ── Emoji image resolver ──────────────────────────────────────────────
// Looks up the bot's custom emoji for an item and downloads it from the
// Discord CDN as a canvas Image object.  Returns null on any failure.
//
// Cache policy:
//  • Successful fetches → cached permanently (image never changes for a given emoji ID)
//  • Failures (missing entry, parse error, CDN error) → NOT cached, so the next
//    render retries automatically (handles transient network errors and early renders
//    that run before emoji sync has populated ITEM_EMOJIS)
//  • In-flight fetches → deduplicated via _emojiInflight so parallel renders for
//    the same item share one network request instead of issuing duplicates
const _emojiCache   = new Map(); // itemId → canvas Image  (successes only)
const _emojiInflight = new Map(); // itemId → Promise<Image|null>  (in-progress fetches)

async function resolveEmojiImage(itemId) {
  // Return cached success immediately
  if (_emojiCache.has(itemId)) return _emojiCache.get(itemId);

  // Deduplicate concurrent fetches for the same item
  if (_emojiInflight.has(itemId)) return _emojiInflight.get(itemId);

  const emojiStr = ITEM_EMOJIS[itemId];
  if (!emojiStr) return null; // no entry yet — don't cache, retry next render

  // ITEM_EMOJIS values are like  <:health_potion:1234567890>
  const match = emojiStr.match(/^<a?:(\w+):(\d+)>$/);
  if (!match) return null; // malformed — don't cache

  const emojiId = match[2];
  const url     = `https://cdn.discordapp.com/emojis/${emojiId}.png?size=64`;

  const fetchPromise = loadImage(url)
    .then((img) => {
      _emojiCache.set(itemId, img);   // cache the success permanently
      _emojiInflight.delete(itemId);
      return img;
    })
    .catch(() => {
      _emojiInflight.delete(itemId);  // don't cache failures — allow retry
      return null;
    });

  _emojiInflight.set(itemId, fetchPromise);
  return fetchPromise;
}

// ── Fallback text-symbol style ────────────────────────────────────────
// Used when no custom emoji image is available for an item.
function itemStyle(itemId) {
  if (!itemId) return null;
  const item = getItem(itemId);

  if (item.armor)           return { bg: "#92400E", border: "#F59E0B", symbol: "🛡" };
  if (item.relic)           return { bg: "#4C1D95", border: "#A78BFA", symbol: "⚜"  };
  if (item.heal)            return { bg: "#14532D", border: "#4ADE80", symbol: "❤" };
  if (item.buff === "xp")   return { bg: "#1E3A8A", border: "#60A5FA", symbol: "✦" };
  if (item.buff === "gold") return { bg: "#78350F", border: "#FCD34D", symbol: "◈" };
  if (item.buff === "dmg")  return { bg: "#7F1D1D", border: "#F87171", symbol: "⚔" };
  if (item.buff)            return { bg: "#4C1D95", border: "#C4B5FD", symbol: "✦" };
  if (item.weapon)          return { bg: "#1E293B", border: "#94A3B8", symbol: "⚔" };
  return { bg: "#1F2937", border: "#6B7280", symbol: "▪" };
}

// ── Rounded rectangle helper ──────────────────────────────────────────
function roundedRect(ctx, cx, cy, w, h, r) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

// ── Slot drawing ──────────────────────────────────────────────────────
// No coloured background is drawn — items sit directly on the slot graphic.
// emojiImg: canvas Image from resolveEmojiImage(), or null → unicode symbol fallback.

// Draws only the icon (emoji or unicode symbol) at the given centre (cx, cy).
// Used for stacked back-copies that should have no label or badge.
function drawIcon(ctx, cx, cy, size, itemId, emojiImg) {
  const style = itemStyle(itemId);
  if (!style) return;

  const iconY = cy + size * ICON_OFFSET_Y;

  if (emojiImg) {
    const iconSize = Math.floor(size * ICON_SCALE);
    ctx.drawImage(emojiImg, cx - iconSize / 2, iconY - iconSize / 2, iconSize, iconSize);
  } else {
    const symSize = Math.floor(size * ICON_SCALE);
    ctx.font         = `bold ${symSize}px sans-serif`;
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle    = "#FFFFFF";
    ctx.fillText(style.symbol, cx, iconY);
  }
}

function drawSlot(ctx, cx, cy, size, itemId, qty, emojiImg) {
  const style = itemStyle(itemId);
  if (!style) return; // empty slot — leave background slot graphic visible

  drawIcon(ctx, cx, cy, size, itemId, emojiImg);

  // ── Quantity badge (bottom-right corner) ──────────────────────────────
  if (qty && qty > 1) {
    const bx = cx + size / 2 - 2;
    const by = cy + size / 2 - 2;
    const br = 11;
    ctx.fillStyle = "#0F172A";
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle    = "#FFFFFF";
    ctx.font         = `bold ${Math.max(8, br - 2)}px sans-serif`;
    ctx.textAlign    = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(qty > 99 ? "99+" : String(qty), bx, by);
  }
}

// ── Potion stack overlay ───────────────────────────────────────────────
// Draws up to 3 stacked copies of a potion icon in the EQ potions slot.
// Back copies are shifted up (back by 4 px, middle by 2 px) and drawn
// icon-only so they peek out behind the front copy.
function drawPotionStack(ctx, cx, cy, size, itemId, qty, emojiImg) {
  const layers = Math.min(qty || 1, 3);
  if (layers >= 3) drawIcon(ctx, cx, cy - 4, size, itemId, emojiImg); // furthest back
  if (layers >= 2) drawIcon(ctx, cx, cy - 2, size, itemId, emojiImg); // middle
  drawSlot(ctx, cx, cy, size, itemId, qty, emojiImg);                  // front (full)
}

// ── Public API ────────────────────────────────────────────────────────

/**
 * Renders the full inventory image and returns a Discord AttachmentBuilder.
 *
 * @param {object} player     - player row from DB (equipped_armor, equipped_relic, gold, hp, max_hp)
 * @param {Array}  rows       - ALL inventory rows [{ item_id, quantity }] — used for equip
 *                              slots and potion-stack lookup, regardless of current page.
 * @param {Array}  [pageRows] - the subset of grid-eligible rows to draw for the CURRENT
 *                              page (already paginated/ordered by the caller). Defaults to
 *                              `rows` for backward compatibility.
 */
export async function renderInventoryImage(player, rows, pageRows = rows) {
  const canvas = createCanvas(W, H);
  const ctx    = canvas.getContext("2d");

  // ── Background ──────────────────────────────────────────────────────
  if (fs.existsSync(BG_PATH)) {
    const bg = await loadImage(BG_PATH);
    ctx.drawImage(bg, 0, 0, W, H);
  } else {
    ctx.fillStyle = "#1a0f0a";
    ctx.fillRect(0, 0, W, H);
  }

  // ── Build equipped map ───────────────────────────────────────────────
  const equippedMap = {
    armor:       player.equipped_armor   ?? null,
    weapon:      player.equipped_weapon  ?? null, // legendary weapon equipped via /inventory
    magicweapon: player.equipped_relic   ?? null, // magic weapons / abilities
    potions:     null,
    relic:       null,
  };

  // If no legendary weapon equipped, fall back to the starter weapon in inventory
  if (!equippedMap.weapon) {
    const starterWeapon = rows.find((r) => getItem(r.item_id)?.weapon);
    if (starterWeapon) equippedMap.weapon = starterWeapon.item_id;
  }

  // Sort by item_id for deterministic selection regardless of DB row order
  const sortedRows = [...rows].sort((a, b) => a.item_id.localeCompare(b.item_id));
  const firstPotion = sortedRows.find((r) => {
    const it = getItem(r.item_id);
    return it && (it.heal || it.buff); // matches isConsumable() in inventoryHandler
  });
  let potionsQty = 0;
  if (firstPotion) { equippedMap.potions = firstPotion.item_id; potionsQty = firstPotion.quantity; }

  // ── Pre-fetch all emoji images in parallel ───────────────────────────
  const allItemIds = [
    ...Object.values(equippedMap).filter(Boolean),
    ...rows.map((r) => r.item_id),
  ];
  const uniqueIds = [...new Set(allItemIds)];
  await Promise.all(uniqueIds.map(resolveEmojiImage));

  // ── Draw equipment slots ─────────────────────────────────────────────
  for (const slot of EQ_SLOTS) {
    const itemId = equippedMap[slot.role];
    const emojiImg = itemId ? _emojiCache.get(itemId) ?? null : null;
    if (slot.role === "potions" && potionsQty > 1) {
      drawPotionStack(ctx, slot.x, slot.y, EQ_SIZE, itemId, potionsQty, emojiImg);
    } else {
      drawSlot(ctx, slot.x, slot.y, EQ_SIZE, itemId, null, emojiImg);
    }
  }

  // ── Draw inventory grid ──────────────────────────────────────────────
  // Only the current page's items are drawn here — `pageRows` is already
  // paginated/ordered by the caller (20 slots per page). Weapon-slot items
  // (weapon: true) are excluded upstream since they live in the equipment
  // row above, not the grid.
  const gridItems = pageRows
    .filter((r) => !getItem(r.item_id)?.weapon)
    .map((r) => ({ itemId: r.item_id, qty: r.quantity }));

  for (let i = 0; i < Math.min(gridItems.length, INV_SLOTS.length); i++) {
    const { x, y }  = INV_SLOTS[i];
    const { itemId, qty } = gridItems[i];
    const emojiImg = _emojiCache.get(itemId) ?? null;
    drawSlot(ctx, x, y, INV_SIZE, itemId, qty, emojiImg);
  }

  // ── Currency / HP display ────────────────────────────────────────────
  ctx.textAlign    = "center";
  ctx.textBaseline = "middle";
  ctx.font         = "bold 28px sans-serif";
  ctx.fillStyle    = "#FCD34D";
  ctx.fillText(`⚜ ${player.gold.toLocaleString()} Gold`, CURRENCY_X, CURRENCY_Y);


  const buffer = await toBufferAsync(canvas);
  return new AttachmentBuilder(buffer, { name: "inventory.png" });
}
