import { createCanvas, loadImage } from "canvas";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { AttachmentBuilder } from "discord.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.join(__dirname, "..", "assets");
const BACKGROUNDS_DIR = path.join(ASSETS_DIR, "backgrounds");
const SPRITES_DIR = path.join(ASSETS_DIR, "sprites");
const MONSTERS_DIR = path.join(ASSETS_DIR, "monsters");
const NPCS_DIR = path.join(ASSETS_DIR, "npcs");

const WIDTH = 600;
const HEIGHT = 300;

/**
 * Encode a canvas as PNG asynchronously using libuv's thread pool.
 * The synchronous canvas.toBuffer("image/png") blocks the entire Node.js
 * event loop while encoding, which causes incoming Discord interactions to
 * expire their 3-second acknowledgment window. This callback form offloads
 * the CPU work to a worker thread so the event loop stays free.
 */
function toBufferAsync(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBuffer((err, buf) => {
      if (err) reject(err);
      else resolve(buf);
    });
  });
}

function drawFallback(ctx, label, color = "#1b2e4a") {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.strokeStyle = "#3b5c96";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, WIDTH - 4, HEIGHT - 4);
  ctx.fillStyle = "#7fb2ff";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, WIDTH / 2, HEIGHT / 2);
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

/**
 * Compose a 600x300 game scene: a background layer with a centered sprite
 * layered on top. Missing asset files fall back to a drawn placeholder so
 * the game never crashes on a missing image. Returns a Discord
 * AttachmentBuilder addressable as `attachment://scene.png`.
 *
 * @param {string} backgroundFile e.g. "city.png"
 * @param {string} [spriteFile] e.g. "orc_king.png"
 */
export async function generateGameScene(backgroundFile, spriteFile) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");

  const bg = await safeLoad(path.join(BACKGROUNDS_DIR, backgroundFile));
  if (bg) {
    ctx.drawImage(bg, 0, 0, WIDTH, HEIGHT);
  } else {
    drawFallback(ctx, backgroundFile.replace(/\.[a-z]+$/i, ""));
  }

  if (spriteFile) {
    const sprite = await safeLoad(path.join(SPRITES_DIR, spriteFile));
    if (sprite) {
      const targetHeight = HEIGHT * 0.75;
      const scale = targetHeight / sprite.height;
      const targetWidth = sprite.width * scale;
      const x = (WIDTH - targetWidth) / 2;
      const y = HEIGHT - targetHeight - 10;
      ctx.drawImage(sprite, x, y, targetWidth, targetHeight);
    } else {
      // Sprite missing: draw a labeled placeholder box centered on screen.
      const boxW = 140;
      const boxH = 180;
      const x = (WIDTH - boxW) / 2;
      const y = HEIGHT - boxH - 10;
      ctx.fillStyle = "rgba(123, 178, 255, 0.25)";
      ctx.fillRect(x, y, boxW, boxH);
      ctx.strokeStyle = "#7fb2ff";
      ctx.strokeRect(x, y, boxW, boxH);
      ctx.fillStyle = "#e5edff";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(spriteFile.replace(/\.[a-z]+$/i, ""), WIDTH / 2, y + boxH / 2);
    }
  }

  const buffer = await toBufferAsync(canvas);
  return new AttachmentBuilder(buffer, { name: "scene.png" });
}

/**
 * Render a single full-illustration monster scene (already includes its own
 * background/environment), cover-cropped to fill the 600x300 frame without
 * distortion. Falls back to the generic drawn placeholder if the file is
 * missing.
 *
 * @param {string} sceneFile e.g. "orc_king_alive.png"
 */
export async function generateMonsterScene(sceneFile) {
  return renderFullScene(MONSTERS_DIR, sceneFile);
}

/**
 * Render a single full-illustration NPC scene (e.g. the merchant's shop
 * interior), cover-cropped to fill the 600x300 frame without distortion.
 * Falls back to the generic drawn placeholder if the file is missing.
 *
 * @param {string} sceneFile e.g. "market_man.png"
 */
export async function generateNpcScene(sceneFile) {
  return renderFullScene(NPCS_DIR, sceneFile);
}

async function renderFullScene(dir, sceneFile) {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext("2d");

  const img = await safeLoad(path.join(dir, sceneFile));
  if (!img) {
    drawFallback(ctx, sceneFile.replace(/\.[a-z]+$/i, ""));
    const buffer = await toBufferAsync(canvas);
    return new AttachmentBuilder(buffer, { name: "scene.png" });
  }

  // Cover-crop: scale so the image fills the frame, then center-crop excess.
  const scale = Math.max(WIDTH / img.width, HEIGHT / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const dx = (WIDTH - drawW) / 2;
  const dy = (HEIGHT - drawH) / 2;
  ctx.drawImage(img, dx, dy, drawW, drawH);

  const buffer = await toBufferAsync(canvas);
  return new AttachmentBuilder(buffer, { name: "scene.png" });
}
