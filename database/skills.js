import { db } from "./db.js";
import { getSkill, getSkillTree } from "../config/skills.js";
import { getPlayer } from "./players.js";

/** Set of skill_ids the player has permanently unlocked. */
export function getUnlockedSkillIds(userId) {
  const rows = db.prepare(`SELECT skill_id FROM player_skills WHERE user_id = ?`).all(userId);
  return new Set(rows.map((r) => r.skill_id));
}

export function isSkillUnlocked(userId, skillId) {
  return !!db.prepare(
    `SELECT 1 FROM player_skills WHERE user_id = ? AND skill_id = ?`
  ).get(userId, skillId);
}

/**
 * Atomically unlock a skill: validates level, skill-point cost, prerequisite,
 * and class ownership before mutating anything. Returns { success, reason? }.
 */
export const unlockSkill = db.transaction((userId, skillId) => {
  const player = getPlayer(userId);
  if (!player) return { success: false, reason: "Player not found." };

  const skill = getSkill(skillId);
  if (!skill) return { success: false, reason: "Unknown skill." };

  const classTree = getSkillTree(player.hunter_class);
  if (!classTree.some((s) => s.id === skillId)) {
    return { success: false, reason: "This skill does not belong to your class." };
  }

  if (isSkillUnlocked(userId, skillId)) {
    return { success: false, reason: "Already unlocked." };
  }

  if (player.level < skill.requiresLevel) {
    return { success: false, reason: `Requires Level ${skill.requiresLevel}.` };
  }

  if (skill.requires && !isSkillUnlocked(userId, skill.requires)) {
    const prereq = getSkill(skill.requires);
    return { success: false, reason: `Requires "${prereq?.name ?? skill.requires}" unlocked first.` };
  }

  if ((player.skill_points ?? 0) < skill.cost) {
    return { success: false, reason: `Not enough Skill Points (need ${skill.cost}).` };
  }

  db.prepare(
    `UPDATE players SET skill_points = skill_points - ? WHERE user_id = ?`
  ).run(skill.cost, userId);
  db.prepare(
    `INSERT INTO player_skills (user_id, skill_id, unlocked_at) VALUES (?, ?, ?)`
  ).run(userId, skillId, Date.now());

  return { success: true, skill };
});

/**
 * Returns the class's passive skills (tier 1-2) that this player has
 * unlocked, as an array of `passiveEffect` objects — mirrors the shape of
 * an item's `passiveEffect` field so the same battle helpers can sum them.
 */
export function getUnlockedPassiveEffects(player) {
  if (!player?.hunter_class) return [];
  const unlocked = getUnlockedSkillIds(player.user_id);
  return getSkillTree(player.hunter_class)
    .filter((s) => s.type === "passive" && unlocked.has(s.id))
    .map((s) => s.passiveEffect);
}
