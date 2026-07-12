// -----------------------------------------------------------------------
// Per-session state shared between gate.js and battle.js.
// Kept in a separate module to avoid the circular import that would
// arise if gate.js imported from battle.js (which already imports gate.js).
// -----------------------------------------------------------------------

/**
 * Kill streak: number of mobs defeated consecutively this session without
 * dying or exiting a gate. Resets on player death or gate exit.
 * Used by gate.js to scale up subsequent mob stats.
 */
const killStreaks = new Map(); // userId → count

export function getKillStreak(userId) {
  return killStreaks.get(userId) ?? 0;
}

export function incrementKillStreak(userId) {
  const next = (killStreaks.get(userId) ?? 0) + 1;
  killStreaks.set(userId, next);
  return next;
}

export function resetKillStreak(userId) {
  killStreaks.delete(userId);
}
