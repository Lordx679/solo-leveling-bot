// -----------------------------------------------------------------------
// Skill Tree Renderer — wooden brown-themed visualization of a class's
// 3-tier skill tree (tier 1-2 passive, tier 3 active battle skill).
// Node states: unlocked (gold-lit), available (class color, unlockable
// now), locked (dim gray, level/prereq not met).
// -----------------------------------------------------------------------
import { createCanvas } from "canvas";
import { AttachmentBuilder } from "discord.js";
import { getClass } from "../config/classes.js";

const W = 620;
const H = 520;

const GOLD    = "#C8A45C";
const TEXT    = "#F5EDD8";
const DIVIDER = "#A07840";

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

function drawWoodBackground(ctx, w, h, accent) {
  ctx.fillStyle = "#241708";
  ctx.fillRect(0, 0, w, h);

  const g1 = ctx.createRadialGradient(w / 2, 0, 0, w / 2, 0, w * 0.8);
  g1.addColorStop(0, accent + "22");
  g1.addColorStop(1, "transparent");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const plankWidth = 90;
  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.lineWidth = 3;
  for (let x = plankWidth; x < w; x += plankWidth) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(180,130,60,0.05)";
  ctx.lineWidth = 1;
  for (let y = 6; y < h; y += 9) {
    ctx.beginPath();
    ctx.moveTo(0, y + Math.sin(y) * 2);
    ctx.lineTo(w, y + Math.cos(y) * 2);
    ctx.stroke();
  }

  const g2 = ctx.createLinearGradient(0, h * 0.75, 0, h);
  g2.addColorStop(0, "transparent");
  g2.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);
}

function drawHeader(ctx, cls, skillPoints) {
  ctx.font = "bold 11px monospace";
  ctx.fillStyle = GOLD + "BB";
  ctx.textAlign = "center";
  ctx.letterSpacing = "4px";
  ctx.fillText("◈  S K I L L   T R E E  ◈", W / 2, 32);

  ctx.font = "bold 24px sans-serif";
  ctx.fillStyle = cls.color;
  ctx.letterSpacing = "0px";
  ctx.fillText(`${cls.nameEn}  ·  ${cls.nameEn}`, W / 2, 62);

  ctx.font = "12px monospace";
  ctx.fillStyle = TEXT + "AA";
  ctx.fillText(`Skill Points Available: ${skillPoints}`, W / 2, 82);

  ctx.strokeStyle = DIVIDER + "60";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 94);
  ctx.lineTo(W - 40, 94);
  ctx.stroke();
}

function nodeState(skill, unlocked, player) {
  if (unlocked.has(skill.id)) return "unlocked";
  const levelOk  = player.level >= skill.requiresLevel;
  const prereqOk = !skill.requires || unlocked.has(skill.requires);
  const canAfford = (player.skill_points ?? 0) >= skill.cost;
  return levelOk && prereqOk && canAfford ? "available" : "locked";
}

function drawNode(ctx, x, y, skill, state, cls) {
  const w = 190, h = 110;
  const colors = {
    unlocked:  { border: "#D9B75C", fill: "rgba(200,164,92,0.16)", text: TEXT, tag: "#D9B75C" },
    available: { border: cls.color, fill: "rgba(255,255,255,0.05)", text: TEXT, tag: cls.color },
    locked:    { border: "#5A5348", fill: "rgba(30,26,20,0.55)", text: TEXT + "55", tag: "#7A7264" },
  }[state];

  if (state === "unlocked") {
    ctx.shadowColor = colors.border + "99";
    ctx.shadowBlur = 18;
  }
  ctx.fillStyle = colors.fill;
  roundedRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = colors.border;
  ctx.lineWidth = 2;
  roundedRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  // Tier + type tag
  ctx.font = "bold 9px monospace";
  ctx.fillStyle = colors.tag;
  ctx.textAlign = "left";
  ctx.fillText(`TIER ${skill.tier}${skill.type === "active" ? " · BATTLE SKILL" : ""}`, x + 12, y + 18);

  // Status tag
  const statusText = state === "unlocked" ? "UNLOCKED" : state === "available" ? "READY" : `LV ${skill.requiresLevel}`;
  ctx.textAlign = "right";
  ctx.fillText(statusText, x + w - 12, y + 18);

  // Name
  ctx.font = "bold 15px sans-serif";
  ctx.fillStyle = colors.text;
  ctx.textAlign = "left";
  wrapText(ctx, skill.name, x + 12, y + 38, w - 24, 16);

  // Description
  ctx.font = "10px monospace";
  ctx.fillStyle = colors.text;
  wrapText(ctx, skill.description, x + 12, y + 62, w - 24, 12);

  // Cost
  ctx.font = "10px monospace";
  ctx.fillStyle = colors.tag;
  ctx.textAlign = "right";
  ctx.fillText(`${skill.cost} SP`, x + w - 12, y + h - 10);
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let curY = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = word;
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
}

function drawConnector(ctx, x1, y1, x2, y2, active) {
  ctx.strokeStyle = active ? GOLD + "AA" : DIVIDER + "50";
  ctx.lineWidth = 2;
  ctx.setLineDash(active ? [] : [4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/**
 * Renders a class's 3-tier skill tree.
 * @param {object} player - player row (level, hunter_class, skill_points)
 * @param {Array}  tree    - getSkillTree(classId) result (3 skills, tier order)
 * @param {Set}    unlocked - Set of unlocked skill IDs for this player
 */
export async function renderSkillTree(player, tree, unlocked) {
  const cls = getClass(player.hunter_class);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  roundedRect(ctx, 0, 0, W, H, 18);
  ctx.clip();

  drawWoodBackground(ctx, W, H, cls.color);
  drawHeader(ctx, cls, player.skill_points ?? 0);

  const sorted = [...tree].sort((a, b) => a.tier - b.tier);
  const nodeW = 190, nodeH = 110;
  const centerX = W / 2 - nodeW / 2;
  const positions = [
    { x: centerX, y: 120 },
    { x: centerX, y: 260 },
    { x: centerX, y: 400 },
  ];

  // Connectors first (drawn behind nodes)
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = positions[i], b = positions[i + 1];
    const stateNext = nodeState(sorted[i + 1], unlocked, player);
    drawConnector(ctx, a.x + nodeW / 2, a.y + nodeH, b.x + nodeW / 2, b.y, stateNext !== "locked" || unlocked.has(sorted[i].id));
  }

  sorted.forEach((skill, i) => {
    const state = nodeState(skill, unlocked, player);
    drawNode(ctx, positions[i].x, positions[i].y, skill, state, cls);
  });

  const buffer = await toBufferAsync(canvas);
  return new AttachmentBuilder(buffer, { name: "skill_tree.png" });
}
