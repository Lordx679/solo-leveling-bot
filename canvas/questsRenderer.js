// -----------------------------------------------------------------------
// Quest Board Renderer — visual-only redesign of /quests.
// Renders the exact same quest data (daily/weekly, progress, claimed state)
// as a wooden-plank "notice board" image. No quest logic lives here.
// Theme: same wooden-brown canvas language as the Skill Tree renderer.
// -----------------------------------------------------------------------
import { createCanvas } from "canvas";
import { AttachmentBuilder } from "discord.js";

const W = 700;

const GOLD    = "#C8A45C";
const TEXT    = "#F5EDD8";
const DIVIDER = "#A07840";
const BASE    = "#1A1005";

function toBufferAsync(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBuffer((err, buf) => (err ? reject(err) : resolve(buf)));
  });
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

/** Wooden-plank background: dark brown base + vertical plank seams + grain. */
function drawWoodBackground(ctx, w, h) {
  ctx.fillStyle = "#241708";
  ctx.fillRect(0, 0, w, h);

  const g1 = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.7);
  g1.addColorStop(0, "rgba(120,80,30,0.18)");
  g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  // Vertical plank seams
  const plankWidth = 90;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 3;
  for (let x = plankWidth; x < w; x += plankWidth) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Horizontal grain streaks
  ctx.strokeStyle = "rgba(180,130,60,0.05)";
  ctx.lineWidth = 1;
  for (let y = 6; y < h; y += 9) {
    ctx.beginPath();
    ctx.moveTo(0, y + Math.sin(y) * 2);
    ctx.lineTo(w, y + Math.cos(y) * 2);
    ctx.stroke();
  }

  // Bottom vignette
  const g2 = ctx.createLinearGradient(0, h * 0.7, 0, h);
  g2.addColorStop(0, "transparent");
  g2.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);
}

function drawHeader(ctx, w) {
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = GOLD + "BB";
  ctx.textAlign = "center";
  ctx.letterSpacing = "4px";
  ctx.fillText("◈  Q U E S T   B O A R D  ◈", w / 2, 34);

  ctx.strokeStyle = DIVIDER + "66";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 46);
  ctx.lineTo(w - 40, 46);
  ctx.stroke();
}

function progressBarSegments(current, max, slots = 14) {
  const filled = Math.min(Math.round((current / max) * slots), slots);
  return { filled, slots };
}

/** One quest "parchment" card. Returns the height it consumed. */
function drawQuestCard(ctx, x, y, w, quest, progress) {
  const claimed = progress.claimed === 1;
  const done    = progress.progress >= quest.target;
  const h = 78;

  // Parchment card background
  ctx.fillStyle = claimed ? "rgba(80,70,40,0.25)" : "rgba(40,28,14,0.55)";
  roundedRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = (claimed ? "#7A6A3C" : done ? "#7FBF6A" : DIVIDER) + "70";
  ctx.lineWidth = 1.5;
  roundedRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  // Status tag
  const statusText  = claimed ? "CLAIMED" : done ? "COMPLETE" : "IN PROGRESS";
  const statusColor = claimed ? "#8A7A50" : done ? "#7FBF6A" : "#D9A441";
  ctx.font = "bold 10px monospace";
  ctx.fillStyle = statusColor;
  ctx.textAlign = "right";
  ctx.fillText(statusText, x + w - 16, y + 20);

  // Title
  ctx.font = "bold 17px sans-serif";
  ctx.fillStyle = claimed ? TEXT + "99" : TEXT;
  ctx.textAlign = "left";
  ctx.fillText(quest.title, x + 16, y + 24);

  // Description
  ctx.font = "12px monospace";
  ctx.fillStyle = TEXT + "77";
  ctx.fillText(quest.description.slice(0, 66), x + 16, y + 42);

  // Progress bar
  const barX = x + 16, barY = y + 52, barW = w - 32, barH = 8;
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  roundedRect(ctx, barX, barY, barW, barH, 4);
  ctx.fill();
  const pct = Math.min(1, progress.progress / quest.target);
  if (pct > 0) {
    ctx.fillStyle = claimed ? "#8A7A50" : done ? "#7FBF6A" : "#C8A45C";
    roundedRect(ctx, barX, barY, barW * pct, barH, 4);
    ctx.fill();
  }
  ctx.font = "10px monospace";
  ctx.fillStyle = TEXT + "88";
  ctx.textAlign = "right";
  ctx.fillText(`${Math.min(progress.progress, quest.target)}/${quest.target}`, x + w - 16, barY + 20);

  // Reward
  ctx.font = "11px monospace";
  ctx.fillStyle = "#D4A855AA";
  ctx.textAlign = "left";
  ctx.fillText(`+${quest.rewards.exp} EXP   +${quest.rewards.gold} Gold`, x + 16, barY + 20);

  return h;
}

function drawSectionLabel(ctx, x, y, w, label) {
  ctx.font = "bold 13px monospace";
  ctx.fillStyle = GOLD;
  ctx.textAlign = "left";
  ctx.fillText(`─── ${label} ───`, x, y);
}

/**
 * Renders the quest board as a wooden-plank image.
 * @param {string} userId
 * @param {Array} dailyQuests   - [{ quest, progress }]
 * @param {Array} weeklyQuests  - [{ quest, progress }]
 */
export async function renderQuestBoard(userId, dailyQuests, weeklyQuests) {
  const CARD_H = 78, GAP = 10, PAD = 30;
  const rows = Math.max(dailyQuests.length, weeklyQuests.length);
  const sectionH = 24 + rows * (CARD_H + GAP);
  const H = 60 + sectionH * 2 + 40;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  roundedRect(ctx, 0, 0, W, H, 18);
  ctx.clip();

  drawWoodBackground(ctx, W, H);
  drawHeader(ctx, W);

  const colW = (W - PAD * 2 - 20) / 2;
  let sectionY = 66;

  drawSectionLabel(ctx, PAD, sectionY, colW, "DAILY  (resets midnight UTC)");
  drawSectionLabel(ctx, PAD + colW + 20, sectionY, colW, "WEEKLY  (resets Monday UTC)");
  sectionY += 16;

  let dailyY = sectionY, weeklyY = sectionY;
  for (const { quest, progress } of dailyQuests) {
    drawQuestCard(ctx, PAD, dailyY, colW, quest, progress);
    dailyY += CARD_H + GAP;
  }
  for (const { quest, progress } of weeklyQuests) {
    drawQuestCard(ctx, PAD + colW + 20, weeklyY, colW, quest, progress);
    weeklyY += CARD_H + GAP;
  }

  // Footer
  ctx.strokeStyle = DIVIDER + "40";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, H - 26);
  ctx.lineTo(W - PAD, H - 26);
  ctx.stroke();

  ctx.font = "10px monospace";
  ctx.fillStyle = GOLD + "77";
  ctx.textAlign = "center";
  ctx.fillText("Complete a quest, then press Claim below to collect your rewards.", W / 2, H - 10);

  const buffer = await toBufferAsync(canvas);
  return new AttachmentBuilder(buffer, { name: "quest_board.png" });
}
