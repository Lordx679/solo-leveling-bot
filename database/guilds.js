import { db } from "./db.js";
import {
  getGuildBuff,
  EXPANSION_STEP,
  MAX_CAPACITY,
  expansionCost,
} from "../config/guilds.js";
import { updateGold } from "./players.js";

// ── Guild reads ──────────────────────────────────────────────────────────────

export function getGuild(guildId) {
  return db.prepare(`SELECT * FROM guilds WHERE guild_id = ?`).get(guildId);
}

/** Returns guild row merged with the caller's role, or null if not a member. */
export function getUserGuild(userId) {
  return db.prepare(`
    SELECT g.*, gm.role
    FROM guilds g
    JOIN guild_members gm ON g.guild_id = gm.guild_id
    WHERE gm.user_id = ?
  `).get(userId) ?? null;
}

export function getAllOpenGuilds() {
  return db.prepare(`
    SELECT g.*, COUNT(gm.user_id) AS member_count
    FROM guilds g
    JOIN guild_members gm ON g.guild_id = gm.guild_id
    WHERE g.is_open = 1
    GROUP BY g.guild_id
    ORDER BY g.level DESC, g.guild_id ASC
    LIMIT 20
  `).all();
}

export function getGuildMembers(guildId) {
  return db.prepare(`
    SELECT * FROM guild_members WHERE guild_id = ?
    ORDER BY
      CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END,
      joined_at ASC
  `).all(guildId);
}

export function getGuildMemberCount(guildId) {
  return db.prepare(
    `SELECT COUNT(*) AS count FROM guild_members WHERE guild_id = ?`
  ).get(guildId).count;
}

// ── Create / Disband ─────────────────────────────────────────────────────────

export const createGuild = db.transaction((ownerUserId, name) => {
  const nameExists = db.prepare(
    `SELECT 1 FROM guilds WHERE LOWER(name) = LOWER(?)`
  ).get(name);
  if (nameExists) return { ok: false, reason: "A guild with that name already exists." };

  const alreadyInGuild = getUserGuild(ownerUserId);
  if (alreadyInGuild) return { ok: false, reason: "You are already in a guild. Leave it first." };

  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO guilds (name, owner_id, level, treasury, buffs, is_open, created_at)
    VALUES (?, ?, 1, 0, '[]', 1, ?)
  `).run(name, ownerUserId, now);

  db.prepare(`
    INSERT INTO guild_members (guild_id, user_id, role, joined_at)
    VALUES (?, ?, 'owner', ?)
  `).run(res.lastInsertRowid, ownerUserId, now);

  return { ok: true, guildId: res.lastInsertRowid };
});

export const disbandGuild = db.transaction((guildId) => {
  const guild = getGuild(guildId);
  if (guild?.treasury > 0) updateGold(guild.owner_id, guild.treasury);
  db.prepare(`DELETE FROM guild_members WHERE guild_id = ?`).run(guildId);
  db.prepare(`DELETE FROM guild_join_requests WHERE guild_id = ?`).run(guildId);
  db.prepare(`DELETE FROM guilds WHERE guild_id = ?`).run(guildId);
});

// ── Members ──────────────────────────────────────────────────────────────────

export function addMember(guildId, userId) {
  db.prepare(`
    INSERT OR IGNORE INTO guild_members (guild_id, user_id, role, joined_at)
    VALUES (?, ?, 'member', ?)
  `).run(guildId, userId, Date.now());
}

export function removeMember(guildId, userId) {
  db.prepare(
    `DELETE FROM guild_members WHERE guild_id = ? AND user_id = ?`
  ).run(guildId, userId);
}

export function setMemberRole(guildId, userId, role) {
  db.prepare(
    `UPDATE guild_members SET role = ? WHERE guild_id = ? AND user_id = ?`
  ).run(role, guildId, userId);
}

// ── Treasury & Level ─────────────────────────────────────────────────────────

export const donateToGuild = db.transaction((userId, guildId, amount) => {
  const guild = getGuild(guildId);
  if (!guild) return { ok: false, reason: "Guild not found." };

  // Ensure user is still a member
  const member = db.prepare(`SELECT 1 FROM guild_members WHERE guild_id = ? AND user_id = ?`).get(guildId, userId);
  if (!member) return { ok: false, reason: "You are not a member of this guild." };

  const player = db.prepare(`SELECT gold FROM players WHERE user_id = ?`).get(userId);
  if (!player || player.gold < amount) return { ok: false, reason: "Not enough Gold." };

  updateGold(userId, -amount);
  db.prepare(`UPDATE guilds SET treasury = treasury + ? WHERE guild_id = ?`).run(amount, guildId);
  return { ok: true };
});

export const levelUpGuild = db.transaction((guildId) => {
  const guild = getGuild(guildId);
  if (!guild) return { ok: false, reason: "Guild not found." };
  const cost = guild.level * 1_000;
  if (guild.treasury < cost) {
    return {
      ok: false,
      reason: `Not enough treasury. Need **${cost.toLocaleString()} Gold**, have **${guild.treasury.toLocaleString()} Gold**.`,
    };
  }
  db.prepare(
    `UPDATE guilds SET level = level + 1, treasury = treasury - ? WHERE guild_id = ?`
  ).run(cost, guildId);
  return { ok: true, newLevel: guild.level + 1, cost };
});

// ── Buffs ────────────────────────────────────────────────────────────────────

export function addGuildBuff(guildId, buffId) {
  const guild = getGuild(guildId);
  if (!guild) return false;
  const buffs = JSON.parse(guild.buffs || "[]");
  if (!buffs.includes(buffId)) buffs.push(buffId);
  db.prepare(`UPDATE guilds SET buffs = ? WHERE guild_id = ?`).run(
    JSON.stringify(buffs), guildId
  );
  return true;
}

export function getGuildBuffs(guildId) {
  const guild = getGuild(guildId);
  if (!guild) return [];
  return JSON.parse(guild.buffs || "[]")
    .map(id => getGuildBuff(id))
    .filter(Boolean);
}

/** Returns active buff objects for a player based on their guild membership. */
export function getPlayerGuildBuffs(userId) {
  const membership = getUserGuild(userId);
  if (!membership) return [];
  return getGuildBuffs(membership.guild_id);
}

// ── Open / Closed ─────────────────────────────────────────────────────────────

export function setGuildOpen(guildId, isOpen) {
  db.prepare(`UPDATE guilds SET is_open = ? WHERE guild_id = ?`).run(
    isOpen ? 1 : 0, guildId
  );
}

export const expandGuildCapacity = db.transaction((guildId) => {
  const guild = getGuild(guildId);
  if (!guild) return { ok: false, reason: "Guild not found." };

  const currentMax = guild.max_members ?? 20;
  if (currentMax >= MAX_CAPACITY) {
    return { ok: false, reason: `Guild is already at the maximum capacity of **${MAX_CAPACITY}** members.` };
  }

  const cost    = expansionCost(currentMax);
  const newMax  = currentMax + EXPANSION_STEP;

  if (guild.treasury < cost) {
    return {
      ok: false,
      reason: `Not enough treasury. Need **${cost.toLocaleString()} Gold**, have **${guild.treasury.toLocaleString()} Gold**.`,
    };
  }

  db.prepare(
    `UPDATE guilds SET max_members = ?, treasury = treasury - ? WHERE guild_id = ?`
  ).run(newMax, cost, guildId);

  return { ok: true, newMax, cost };
});

// ── Join Requests ─────────────────────────────────────────────────────────────

export function createJoinRequest(guildId, requesterId) {
  const existing = db.prepare(`
    SELECT 1 FROM guild_join_requests
    WHERE guild_id = ? AND requester_id = ? AND status = 'pending'
  `).get(guildId, requesterId);
  if (existing) return { ok: false, reason: "You already have a pending request for this guild." };

  const res = db.prepare(`
    INSERT INTO guild_join_requests (guild_id, requester_id, status, created_at)
    VALUES (?, ?, 'pending', ?)
  `).run(guildId, requesterId, Date.now());
  return { ok: true, requestId: res.lastInsertRowid };
}

export function getJoinRequest(requestId) {
  return db.prepare(
    `SELECT * FROM guild_join_requests WHERE request_id = ?`
  ).get(requestId);
}

export const acceptJoinRequest = db.transaction((requestId) => {
  const req = getJoinRequest(requestId);
  if (!req || req.status !== "pending") return { ok: false, reason: "Request no longer pending." };

  // Requester may have joined elsewhere while request was pending
  if (getUserGuild(req.requester_id)) {
    db.prepare(`UPDATE guild_join_requests SET status = 'declined' WHERE request_id = ?`).run(requestId);
    return { ok: false, reason: "Player already joined another guild." };
  }

  // Verify guild still exists and has capacity
  const guild = getGuild(req.guild_id);
  if (!guild) {
    db.prepare(`UPDATE guild_join_requests SET status = 'declined' WHERE request_id = ?`).run(requestId);
    return { ok: false, reason: "Guild no longer exists." };
  }
  const maxAllowed = guild.max_members ?? 20;
  const count = db.prepare(`SELECT COUNT(*) AS c FROM guild_members WHERE guild_id = ?`).get(req.guild_id).c;
  if (count >= maxAllowed) {
    db.prepare(`UPDATE guild_join_requests SET status = 'declined' WHERE request_id = ?`).run(requestId);
    return { ok: false, reason: "Guild is full." };
  }

  db.prepare(`UPDATE guild_join_requests SET status = 'accepted' WHERE request_id = ?`).run(requestId);
  addMember(req.guild_id, req.requester_id);
  return { ok: true, guildId: req.guild_id, requesterId: req.requester_id };
});

export function declineJoinRequest(requestId) {
  const req = getJoinRequest(requestId);
  if (!req || req.status !== "pending") return { ok: false, reason: "Request no longer pending." };
  db.prepare(`UPDATE guild_join_requests SET status = 'declined' WHERE request_id = ?`).run(requestId);
  return { ok: true, requesterId: req.requester_id, guildId: req.guild_id };
}
