// -----------------------------------------------------------------------
// Skill Tree catalog — 3 tiers per class, unlocked with Skill Points
// (earned 1 per level-up). Tiers 1-2 are permanent passives (same
// passiveEffect shape used by passive relics). Tier 3 is a one-time-per-
// battle active ability, activated from the battle "Use Item" menu.
// -----------------------------------------------------------------------

export const SKILL_TREES = {
  swordsman: [
    {
      id: "sw_t1", tier: 1, cost: 1, requiresLevel: 1, requires: null,
      name: "Blade Focus",
      description: "+8% outgoing attack damage.",
      type: "passive", passiveEffect: { type: "atk_bonus", value: 0.08 },
    },
    {
      id: "sw_t2", tier: 2, cost: 1, requiresLevel: 10, requires: "sw_t1",
      name: "Iron Will",
      description: "-10% incoming damage.",
      type: "passive", passiveEffect: { type: "dmg_reduction", value: 0.10 },
    },
    {
      id: "sw_t3", tier: 3, cost: 2, requiresLevel: 20, requires: "sw_t2",
      name: "Execution Strike",
      description: "Battle skill: your next attack deals +90 flat bonus damage.",
      type: "active", activeEffect: { kind: "flat_bonus", value: 90 },
    },
  ],
  archer: [
    {
      id: "ar_t1", tier: 1, cost: 1, requiresLevel: 1, requires: null,
      name: "Steady Aim",
      description: "+8% outgoing attack damage.",
      type: "passive", passiveEffect: { type: "atk_bonus", value: 0.08 },
    },
    {
      id: "ar_t2", tier: 2, cost: 1, requiresLevel: 10, requires: "ar_t1",
      name: "Vital Instinct",
      description: "Regenerate 3% max HP at the end of every turn.",
      type: "passive", passiveEffect: { type: "hp_regen", value: 0.03 },
    },
    {
      id: "ar_t3", tier: 3, cost: 2, requiresLevel: 20, requires: "ar_t2",
      name: "Piercing Volley",
      description: "Battle skill: your next attack automatically strikes a second time for 50% damage.",
      type: "active", activeEffect: { kind: "dual_strike", value: 0.5 },
    },
  ],
  mage: [
    {
      id: "mg_t1", tier: 1, cost: 1, requiresLevel: 1, requires: null,
      name: "Arcane Insight",
      description: "+10% outgoing attack damage.",
      type: "passive", passiveEffect: { type: "atk_bonus", value: 0.10 },
    },
    {
      id: "mg_t2", tier: 2, cost: 1, requiresLevel: 10, requires: "mg_t1",
      name: "Mana Font",
      description: "+15% bonus Gold from kills (arcane residue converts to Gold).",
      type: "passive", passiveEffect: { type: "gold_bonus", value: 0.15 },
    },
    {
      id: "mg_t3", tier: 3, cost: 2, requiresLevel: 20, requires: "mg_t2",
      name: "Arcane Overload",
      description: "Battle skill: your next attack deals bonus damage equal to 4× your INT.",
      type: "active", activeEffect: { kind: "int_scaled_bonus", value: 4 },
    },
  ],
  warrior: [
    {
      id: "wr_t1", tier: 1, cost: 1, requiresLevel: 1, requires: null,
      name: "Juggernaut",
      description: "-8% incoming damage.",
      type: "passive", passiveEffect: { type: "dmg_reduction", value: 0.08 },
    },
    {
      id: "wr_t2", tier: 2, cost: 1, requiresLevel: 10, requires: "wr_t1",
      name: "Battle Fury",
      description: "+10% outgoing attack damage.",
      type: "passive", passiveEffect: { type: "atk_bonus", value: 0.10 },
    },
    {
      id: "wr_t3", tier: 3, cost: 2, requiresLevel: 20, requires: "wr_t2",
      name: "Juggernaut Slam",
      description: "Battle skill: your next attack deals +130 flat bonus damage.",
      type: "active", activeEffect: { kind: "flat_bonus", value: 130 },
    },
  ],
  shadow: [
    {
      id: "sh_t1", tier: 1, cost: 1, requiresLevel: 1, requires: null,
      name: "Shadow Step",
      description: "+8% outgoing attack damage.",
      type: "passive", passiveEffect: { type: "atk_bonus", value: 0.08 },
    },
    {
      id: "sh_t2", tier: 2, cost: 1, requiresLevel: 10, requires: "sh_t1",
      name: "Silent Hunter",
      description: "+15% bonus EXP from kills.",
      type: "passive", passiveEffect: { type: "xp_bonus", value: 0.15 },
    },
    {
      id: "sh_t3", tier: 3, cost: 2, requiresLevel: 20, requires: "sh_t2",
      name: "Shadow Execute",
      description: "Battle skill: your next attack is a guaranteed critical strike (×2 damage).",
      type: "active", activeEffect: { kind: "guaranteed_crit", value: 2 },
    },
  ],
  priest: [
    {
      id: "pr_t1", tier: 1, cost: 1, requiresLevel: 1, requires: null,
      name: "Blessed Vitality",
      description: "Regenerate 3% max HP at the end of every turn.",
      type: "passive", passiveEffect: { type: "hp_regen", value: 0.03 },
    },
    {
      id: "pr_t2", tier: 2, cost: 1, requiresLevel: 10, requires: "pr_t1",
      name: "Divine Focus",
      description: "-10% incoming damage.",
      type: "passive", passiveEffect: { type: "dmg_reduction", value: 0.10 },
    },
    {
      id: "pr_t3", tier: 3, cost: 2, requiresLevel: 20, requires: "pr_t2",
      name: "Divine Restoration",
      description: "Battle skill: instantly heal for 40% of your max HP.",
      type: "active", activeEffect: { kind: "instant_heal", value: 0.4 },
    },
  ],
};

export function getSkillTree(classId) {
  return SKILL_TREES[classId] ?? [];
}

export function getSkill(skillId) {
  for (const tree of Object.values(SKILL_TREES)) {
    const found = tree.find((s) => s.id === skillId);
    if (found) return found;
  }
  return null;
}

/** All passive skills (tiers 1-2) for a class. */
export function getPassiveSkills(classId) {
  return getSkillTree(classId).filter((s) => s.type === "passive");
}

/** The single tier-3 active battle skill for a class, if any. */
export function getActiveSkill(classId) {
  return getSkillTree(classId).find((s) => s.type === "active") ?? null;
}
