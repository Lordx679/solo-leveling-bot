// -----------------------------------------------------------------------
// Hunter Card Renderer
// Generates a stylized ID card image for a newly registered hunter.
// Theme: nature / forest — earthy greens, warm browns, golden wheat.
// -----------------------------------------------------------------------
import { createCanvas, loadImage } from "canvas";
import { AttachmentBuilder } from "discord.js";
import { getClass } from "../config/classes.js";
import { CLASS_EMOJIS } from "../config/emojis.js";

const W = 600;
const H = 360;

/** Encode canvas as PNG off the main thread (libuv thread pool). */
function toBufferAsync(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBuffer((err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    });
  });
}

// Rank thresholds (level-based)
function getRank(level) {
  if (level >= 80) return { label: "S", color: "#FF4D4D", glow: "#FF000088" };
  if (level >= 50) return { label: "A", color: "#FF8C00", glow: "#FF8C0088" };
  if (level >= 30) return { label: "B", color: "#A855F7", glow: "#A855F788" };
  if (level >= 15) return { label: "C", color: "#3B82F6", glow: "#3B82F688" };
  if (level >= 5)  return { label: "D", color: "#22C55E", glow: "#22C55E88" };
  return               { label: "E", color: "#94A3B8", glow: "#94A3B844" };
}

// ── Class emoji image resolver ─────────────────────────────────────────
const _classEmojiCache    = new Map();
const _classEmojiInflight = new Map();

async function resolveClassEmojiImage(classId) {
  if (_classEmojiCache.has(classId)) return _classEmojiCache.get(classId);
  if (_classEmojiInflight.has(classId)) return _classEmojiInflight.get(classId);

  const emojiStr = CLASS_EMOJIS[classId];
  if (!emojiStr) return null;

  const match = emojiStr.match(/^<a?:(\w+):(\d+)>$/);
  if (!match) return null;

  const emojiId = match[2];
  const url     = `https://cdn.discordapp.com/emojis/${emojiId}.png?size=64`;

  const fetchPromise = loadImage(url)
    .then((img) => {
      _classEmojiCache.set(classId, img);
      _classEmojiInflight.delete(classId);
      return img;
    })
    .catch(() => {
      _classEmojiInflight.delete(classId);
      return null;
    });

  _classEmojiInflight.set(classId, fetchPromise);
  return fetchPromise;
}

// ── Nature-themed background ──────────────────────────────────────────
function drawGradientBackground(ctx) {
  // Dark forest-floor base
  ctx.fillStyle = "#111009";
  ctx.fillRect(0, 0, W, H);

  // Top-left radial glow — deep forest green
  const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, 340);
  g1.addColorStop(0, "#2A4E1860");
  g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);

  // Bottom-right accent glow — warm oak brown
  const g2 = ctx.createRadialGradient(W, H, 0, W, H, 280);
  g2.addColorStop(0, "rgba(110,65,18,0.28)");
  g2.addColorStop(1, "transparent");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);

  // Center subtle warmth — golden wheat
  const g3 = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, 220);
  g3.addColorStop(0, "rgba(160,110,35,0.10)");
  g3.addColorStop(1, "transparent");
  ctx.fillStyle = g3;
  ctx.fillRect(0, 0, W, H);

  // Bottom strip — darker grounding shadow
  const g4 = ctx.createLinearGradient(0, H * 0.65, 0, H);
  g4.addColorStop(0, "transparent");
  g4.addColorStop(1, "rgba(8,7,4,0.50)");
  ctx.fillStyle = g4;
  ctx.fillRect(0, 0, W, H);
}

// ── Diagonal wood-grain / grass-blade texture ──────────────────────────
function drawDecorativeLines(ctx) {
  ctx.save();
  ctx.globalAlpha = 1;

  // Fine diagonal lines — suggest natural grain
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let i = -H; i < W + H; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + H, H);
    ctx.stroke();
  }

  // Perpendicular diagonal lines for cross-weave feel
  ctx.strokeStyle = "rgba(180,140,60,0.025)";
  for (let i = -H; i < W + H; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i + H, 0);
    ctx.lineTo(i, H);
    ctx.stroke();
  }

  ctx.restore();
}

function drawBorder(ctx, rank) {
  const r = 18;
  // Outer glow
  ctx.shadowColor = rank.glow;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = rank.color;
  ctx.lineWidth = 3;
  roundedRect(ctx, 0, 0, W, H, r);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Inner thin border
  ctx.strokeStyle = rank.color + "44";
  ctx.lineWidth = 1;
  roundedRect(ctx, 8, 8, W - 16, H - 16, r - 4);
  ctx.stroke();
}

function drawHeader(ctx, rank) {
  // "HUNTERS' GUILD" top label
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = "#C8A45C" + "BB";
  ctx.textAlign = "center";
  ctx.letterSpacing = "4px";
  ctx.fillText("◈  H U N T E R S '  G U I L D  ◈", W / 2, 36);

  // Divider line — earthy brown tone
  ctx.strokeStyle = "#A07840" + "55";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 48);
  ctx.lineTo(W - 40, 48);
  ctx.stroke();

  // "HUNTER LICENSE" title
  ctx.font = "bold 28px sans-serif";
  ctx.fillStyle = "#F0E8D0";
  ctx.textAlign = "center";
  ctx.fillText("HUNTER LICENSE", W / 2, 82);
}

function drawRankBadge(ctx, rank) {
  const cx = 90;
  const cy = 195;
  const radius = 52;

  // Glow behind badge
  ctx.shadowColor = rank.glow;
  ctx.shadowBlur = 30;

  // Circle fill — earthy dark interior
  const bg = ctx.createRadialGradient(cx, cy - 10, 5, cx, cy, radius);
  bg.addColorStop(0, rank.color + "33");
  bg.addColorStop(1, "#111009");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  // Circle border
  ctx.strokeStyle = rank.color;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Rank letter
  ctx.font = `bold 58px sans-serif`;
  ctx.fillStyle = rank.color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(rank.label, cx, cy + 2);
  ctx.textBaseline = "alphabetic";

  // "RANK" label below badge
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = "#C8A45C88";
  ctx.textAlign = "center";
  ctx.fillText("RANK", cx, cy + radius + 18);
}

function drawPlayerInfo(ctx, player, rank, classEmojiImg) {
  const LEFT = 170;

  // ── Name ──────────────────────────────────────────────────────────────
  ctx.font = "13px monospace";
  ctx.fillStyle = "#C8A45C66";
  ctx.textAlign = "left";
  ctx.fillText("NAME", LEFT, 120);

  ctx.font = "bold 30px sans-serif";
  ctx.fillStyle = "#F5EDD8";
  ctx.fillText(player.hunter_name, LEFT, 155);

  // ── Class badge (top-right) ────────────────────────────────────────────
  const cls = player.hunter_class ? getClass(player.hunter_class) : null;
  if (cls) {
    ctx.font = "11px monospace";
    ctx.fillStyle = "#C8A45C55";
    ctx.textAlign = "right";
    ctx.fillText("CLASS", W - 44, 120);

    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = cls.color;
    ctx.textAlign = "right";
    const labelText = `  ${cls.nameEn}`;
    const labelX = W - 44;
    ctx.fillText(labelText, labelX, 152);

    if (classEmojiImg) {
      const iconSize = 22;
      const textWidth = ctx.measureText(labelText).width;
      ctx.drawImage(classEmojiImg, labelX - textWidth - iconSize, 152 - iconSize / 2 - 4, iconSize, iconSize);
    } else {
      ctx.font = "bold 22px sans-serif";
      ctx.fillStyle = cls.color;
      const textWidth = ctx.measureText(labelText).width;
      ctx.fillText(cls.symbol, labelX - textWidth, 152);
    }

    ctx.font = "10px monospace";
    ctx.fillStyle = cls.color + "88";
    ctx.textAlign = "right";
    ctx.fillText(cls.nameEn.toUpperCase(), W - 44, 167);
  }

  // ── Divider ────────────────────────────────────────────────────────────
  ctx.strokeStyle = "#A07840" + "30";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LEFT, 172);
  ctx.lineTo(W - 40, 172);
  ctx.stroke();

  // ── Stats row ─────────────────────────────────────────────────────────
  // LV, STR, AGI, INT, MANA
  const maxMana = player.max_mana ?? (50 + player.agi * 5); // mana scales with AGI
  const stats = [
    { label: "LV",   value: String(player.level) },
    { label: "STR",  value: String(player.str) },
    { label: "AGI",  value: String(player.agi) },
    { label: "INT",  value: String(player.int) },
    { label: "MANA", value: String(maxMana) },
  ];

  const colW = (W - LEFT - 40) / stats.length;
  stats.forEach(({ label, value }, i) => {
    const x = LEFT + i * colW + colW / 2;

    ctx.font = "11px monospace";
    ctx.fillStyle = label === "MANA" ? "#6BA8D0AA" : rank.color + "AA";
    ctx.textAlign = "center";
    ctx.fillText(label, x, 195);

    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = label === "MANA" ? "#6BA8D0" : "#F5EDD8";
    ctx.fillText(value, x, 222);
  });

  // ── Second divider ─────────────────────────────────────────────────────
  ctx.strokeStyle = "#A07840" + "30";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LEFT, 234);
  ctx.lineTo(W - 40, 234);
  ctx.stroke();

  // ── Zone / Gold row ────────────────────────────────────────────────────
  ctx.font = "11px monospace";
  ctx.fillStyle = "#C8A45C55";
  ctx.textAlign = "left";
  ctx.fillText(`ZONE  ${player.current_zone.toUpperCase()}`, LEFT, 255);

  ctx.textAlign = "right";
  ctx.fillStyle = "#D4A85588";
  ctx.fillText(`GOLD  ${player.gold.toLocaleString()}`, W - 44, 255);
}

function drawFooter(ctx, userId, rank) {
  // Bottom strip — earthy gradient
  const grad = ctx.createLinearGradient(0, H - 48, 0, H);
  grad.addColorStop(0, "transparent");
  grad.addColorStop(1, "#4A2E0E" + "22");
  ctx.fillStyle = grad;
  ctx.fillRect(0, H - 48, W, 48);

  ctx.font = "10px monospace";
  ctx.fillStyle = "#C8A45C44";
  ctx.textAlign = "left";
  ctx.fillText(`ID: ${userId}`, 24, H - 18);

  ctx.textAlign = "right";
  ctx.fillStyle = "#C8A45C" + "77";
  ctx.fillText("◈ HUNTERS' GUILD ◈", W - 24, H - 18);
}

function roundedRect(ctx, x, y, w, h, r) {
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

/**
 * Renders a Hunter License card and returns a Discord AttachmentBuilder.
 * @param {object} player  - player row from DB
 */
export async function renderHunterCard(player) {
  const canvas = createCanvas(W, H);
  const ctx    = canvas.getContext("2d");
  const rank   = getRank(player.level);

  const classEmojiImg = player.hunter_class
    ? await resolveClassEmojiImage(player.hunter_class)
    : null;

  // Clip everything to rounded rect
  roundedRect(ctx, 0, 0, W, H, 18);
  ctx.clip();

  drawGradientBackground(ctx);
  drawDecorativeLines(ctx);
  drawBorder(ctx, rank);
  drawHeader(ctx, rank);
  drawRankBadge(ctx, rank);
  drawPlayerInfo(ctx, player, rank, classEmojiImg);
  drawFooter(ctx, player.user_id, rank);

  const buffer = await toBufferAsync(canvas);
  return new AttachmentBuilder(buffer, { name: "hunter_card.png" });
}
