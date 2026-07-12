// Simple in-memory rate limiter for /explore. 5-second cooldown per user.
const lastUse = new Map();
const COOLDOWN_MS = 5000;

export function checkCooldown(userId) {
  const now = Date.now();
  const last = lastUse.get(userId) || 0;
  const remaining = COOLDOWN_MS - (now - last);
  if (remaining > 0) {
    return { onCooldown: true, remainingMs: remaining };
  }
  lastUse.set(userId, now);
  return { onCooldown: false, remainingMs: 0 };
}
