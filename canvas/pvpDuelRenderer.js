// -----------------------------------------------------------------------
// PvP Duel Scene Renderer
// Draws a 600x300 versus scene: a shared arena background with two fighter
// cards (name, class badge, HP/MP bars) facing off, a VS badge in the
// middle, and a glowing highlight on whichever fighter's turn is active.
// -----------------------------------------------------------------------
import { createCanvas, loadImage } from "canvas";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder } from "discord.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, "..", "assets");
const BACKGROUNDS_DIR = path.join(ASSETS_DIR, "backgrounds");

const W = 600;
const H = 300;

/** Encode canvas as PNG off the main thread (libuv thread pool). */
function toBufferAsync(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBuffer((err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    });
  });
}

async function safeLoad(fullPath) {
  if (fs.existsSync(fullPath)) {
    try {
      return await loadImage(fullPath);
    } catch {
      return null;
    }
  }
  return null;
}

// ── Avatar image cache (member profile pictures drawn inside the badge) ──────
const _avatarCache = new Map();
const _avatarInflight = new Map();

async function resolveAvatarImage(avatarUrl) {
  if (!avatarUrl) return null;
  if (_avatarCache.has(avatarUrl)) return _avatarCache.get(avatarUrl);
  if (_avatarInflight.has(avatarUrl)) return _avatarInflight.get(avatarUrl);

  const fetchPromise = loadImage(avatarUrl)
    .then((img) => {
      _avatarCache.set(avatarUrl, img);
      _avatarInflight.delete(avatarUrl);
      return img;
    })
    .catch(() => {
      _avatarInflight.delete(avatarUrl);
      return null;
    });

  _avatarInflight.set(avatarUrl, fetchPromise);
  return fetchPromise;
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

function drawBar(ctx, x, y, w, h, pct, colorFill) {
  pct = Math.max(0, Math.min(1, pct));
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (pct > 0) {
    ctx.fillStyle = colorFill;
    roundedRect(ctx, x, y, Math.max(h, w * pct), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 1;
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

async function drawFighterCard(ctx, fighter, side, isActive, isDefeated) {
  const isLeft = side === "left";
  const cardW = 232;
  const cardX = isLeft ? 14 : W - 14 - cardW;
  const cardY = 14;
  const cardH = 92;
  const color = fighter.color || "#94A3B8";

  if (isActive && !isDefeated) {
    ctx.save();
    ctx.shadowColor = color + "cc";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    roundedRect(ctx, cardX, cardY, cardW, cardH, 10);
    ctx.stroke();
    ctx.restore();
  }

  ctx.fillStyle = "rgba(8,9,16,0.74)";
  roundedRect(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.fill();
  ctx.strokeStyle = color + "77";
  ctx.lineWidth = 1;
  roundedRect(ctx, cardX, cardY, cardW, cardH, 10);
  ctx.stroke();

  const badgeR = 21;
  const badgeCx = isLeft ? cardX + 30 : cardX + cardW - 30;
  const badgeCy = cardY + 30;

  const avatar = await resolveAvatarImage(fighter.avatarUrl);
  if (avatar) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, badgeR - 1, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, badgeCx - badgeR, badgeCy - badgeR, badgeR * 2, badgeR * 2);
    ctx.restore();
  } else {
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = color + "33";
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(badgeCx, badgeCy, badgeR, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = "bold 15px sans-serif";
  ctx.fillStyle = isDefeated ? "#8b8b8b" : "#F0EDE5";
  ctx.textAlign = isLeft ? "left" : "right";
  const nameX = isLeft ? cardX + 58 : cardX + cardW - 58;
  ctx.fillText(fighter.name.slice(0, 16), nameX, cardY + 24);

  ctx.font = "10px monospace";
  ctx.fillStyle = color + "aa";
  const tag = isDefeated ? "DEFEATED" : (fighter.className || "").toUpperCase() + (fighter.defending ? "  ·  GUARDING" : "");
  ctx.fillText(tag, nameX, cardY + 37);

  const barW = cardW - 20;
  const barX = cardX + 10;
  drawBar(ctx, barX, cardY + 50, barW, 11, fighter.hp / fighter.maxHp, "#e0473f");
  ctx.font = "9px monospace";
  ctx.fillStyle = "#ffffffdd";
  ctx.textAlign = "center";
  ctx.fillText(`${Math.max(0, fighter.hp)} / ${fighter.maxHp} HP`, barX + barW / 2, cardY + 58);

  drawBar(ctx, barX, cardY + 69, barW, 8, fighter.mana / fighter.maxMana, "#4a9be0");
  ctx.font = "8px monospace";
  ctx.fillText(`${Math.max(0, fighter.mana)} / ${fighter.maxMana} MP`, barX + barW / 2, cardY + 76);
}

/**
 * Render the versus scene for an active PvP duel.
 * @param {string} backgroundFile e.g. "city.png"
 * @param {object} left  { name, symbol, color, className, hp, maxHp, mana, maxMana, defending }
 * @param {object} right same shape as left
 * @param {"left"|"right"|null} activeSide whose turn it is (null if duel over)
 */
export async function generateDuelScene(backgroundFile, left, right, activeSide = null) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  const bg = await safeLoad(path.join(BACKGROUNDS_DIR, backgroundFile));
  if (bg) {
    const scale = Math.max(W / bg.width, H / bg.height);
    const dw = bg.width * scale;
    const dh = bg.height * scale;
    ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = "#1b2e4a";
    ctx.fillRect(0, 0, W, H);
  }
  // Darken slightly so the fighter cards and text stay legible over any background.
  ctx.fillStyle = "rgba(4,5,10,0.38)";
  ctx.fillRect(0, 0, W, H);

  const leftDefeated  = left.hp <= 0;
  const rightDefeated = right.hp <= 0;

  await drawFighterCard(ctx, left,  "left",  activeSide === "left",  leftDefeated);
  await drawFighterCard(ctx, right, "right", activeSide === "right", rightDefeated);

  ctx.save();
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "center";
  ctx.shadowColor = "#000000aa";
  ctx.shadowBlur = 10;
  ctx.fillStyle = "#F5D142";
  ctx.fillText("VS", W / 2, H / 2 - 4);
  ctx.restore();

  ctx.font = "bold 13px sans-serif";
  ctx.textAlign = "center";
  if (leftDefeated || rightDefeated) {
    const winner = leftDefeated ? right : left;
    ctx.fillStyle = "#F5D142";
    ctx.fillText(`${winner.name} wins the duel!`, W / 2, H - 16);
  } else if (activeSide) {
    const activeFighter = activeSide === "left" ? left : right;
    ctx.fillStyle = "#ffffffdd";
    ctx.fillText(`${activeFighter.name}'s turn`, W / 2, H - 16);
  }

  const buffer = await toBufferAsync(canvas);
  // Use a unique filename per render: Discord's client caches images by
  // attachment filename, so reusing "duel.png" across edits to the same
  // message can show a stale frame even though the underlying file changed.
  const filename = `duel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.png`;
  return new AttachmentBuilder(buffer, { name: filename });
}
