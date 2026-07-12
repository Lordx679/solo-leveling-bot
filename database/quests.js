import { db } from "./db.js";
import { ALL_QUESTS, getQuest, getPeriodKey } from "../config/quests.js";

// ── Progress tracking ────────────────────────────────────────────────────────

/**
 * Atomically increment quest progress for every quest of the given type.
 * Caps progress at the quest target and skips already-claimed quests.
 */
export const incrementQuestProgress = db.transaction((userId, type, amount = 1) => {
  const matching = ALL_QUESTS.filter(q => q.type === type);
  for (const quest of matching) {
    const period   = getPeriodKey(quest.id);
    const existing = db.prepare(
      `SELECT progress, claimed FROM quest_progress
       WHERE user_id = ? AND quest_id = ? AND period_key = ?`
    ).get(userId, quest.id, period);

    if (existing?.claimed) continue; // don't count after claim

    const current    = existing?.progress ?? 0;
    const newProgress = Math.min(current + amount, quest.target);

    if (existing) {
      db.prepare(
        `UPDATE quest_progress SET progress = ?
         WHERE user_id = ? AND quest_id = ? AND period_key = ?`
      ).run(newProgress, userId, quest.id, period);
    } else {
      db.prepare(
        `INSERT INTO quest_progress (user_id, quest_id, period_key, progress, claimed)
         VALUES (?, ?, ?, ?, 0)`
      ).run(userId, quest.id, period, newProgress);
    }
  }
});

/**
 * Returns { progress, claimed } for a quest in the current period.
 * Defaults to { progress: 0, claimed: 0 } if no row exists yet.
 */
export function getQuestProgress(userId, questId) {
  const period = getPeriodKey(questId);
  return db.prepare(
    `SELECT progress, claimed FROM quest_progress
     WHERE user_id = ? AND quest_id = ? AND period_key = ?`
  ).get(userId, questId, period) ?? { progress: 0, claimed: 0 };
}

/**
 * Claim a completed quest.
 * Returns { success, rewards } or { success: false, reason }.
 */
export const claimQuest = db.transaction((userId, questId) => {
  const period = getPeriodKey(questId);
  const quest  = getQuest(questId);
  if (!quest) return { success: false, reason: "Unknown quest." };

  const row = db.prepare(
    `SELECT progress, claimed FROM quest_progress
     WHERE user_id = ? AND quest_id = ? AND period_key = ?`
  ).get(userId, questId, period);

  if (!row || row.progress < quest.target) {
    return { success: false, reason: "Quest not yet complete." };
  }
  if (row.claimed) {
    return { success: false, reason: "Already claimed." };
  }

  db.prepare(
    `UPDATE quest_progress SET claimed = 1
     WHERE user_id = ? AND quest_id = ? AND period_key = ?`
  ).run(userId, questId, period);

  return { success: true, rewards: quest.rewards };
});
