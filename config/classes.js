// -----------------------------------------------------------------------
// Hunter Class catalog — defines starting stats, weapons, and display data.
// -----------------------------------------------------------------------
import { CLASS_EMOJIS } from "./emojis.js";

export const CLASSES = {
  swordsman: {
    id: "swordsman",
    nameEn: "Swordsman",
    symbol: "⚔",
    emojiName: "excalibur",
    description: "Relies on raw strength and the sword. Nothing survives his strikes.",
    statBonuses: { str: 5, agi: 0, int: 0 },
    startingWeapon: "iron_sword",
    hpBonus: 0,
    color: "#EF4444",
  },
  archer: {
    id: "archer",
    nameEn: "Archer",
    symbol: "◎",
    emojiName: "hunters_longbow",
    description: "Agile and swift, striking from a distance. Unmatched reflexes.",
    statBonuses: { str: 0, agi: 5, int: 0 },
    startingWeapon: "hunters_bow",
    hpBonus: 0,
    color: "#22C55E",
  },
  mage: {
    id: "mage",
    nameEn: "Mage",
    symbol: "✦",
    emojiName: "staff_of_merlin",
    description: "Summons the powers of arcane secrets and spells. Intellect is his sharpest weapon.",
    statBonuses: { str: 0, agi: 0, int: 5 },
    startingWeapon: "apprentice_staff",
    hpBonus: 0,
    color: "#A855F7",
  },
  warrior: {
    id: "warrior",
    nameEn: "Warrior",
    symbol: "✖",
    emojiName: "mjolnir",
    description: "The first line of defense. Heavy armor and the highest health of any class.",
    statBonuses: { str: 3, agi: 0, int: 0 },
    startingWeapon: "war_axe",
    hpBonus: 30,
    color: "#F97316",
  },
  shadow: {
    id: "shadow",
    nameEn: "Shadow",
    symbol: "◈",
    emojiName: "hidden_blade",
    description: "Strikes before anyone sees him. A blend of raw power and absolute stealth.",
    statBonuses: { str: 2, agi: 4, int: 0 },
    startingWeapon: "shadow_dagger",
    hpBonus: 0,
    color: "#94A3B8",
  },
  priest: {
    id: "priest",
    nameEn: "Priest",
    symbol: "★",
    emojiName: "book_of_life",
    description: "Carries the power of light. Outlasts every fight and mends wounds in the darkest moments.",
    statBonuses: { str: 0, agi: 0, int: 3 },
    startingWeapon: "holy_symbol",
    hpBonus: 20,
    color: "#FCD34D",
  },
};

export function getClass(classId) {
  return CLASSES[classId] ?? null;
}

/** Resolved custom emoji for a class, falling back to its unicode symbol. */
export function classEmoji(cls) {
  return CLASS_EMOJIS[cls.id] ?? cls.symbol;
}

/** Build a compact stat-bonus line like "+5 STR" or "+3 STR  +30 HP" */
export function classStatLine(cls) {
  const parts = [];
  if (cls.statBonuses.str) parts.push(`+${cls.statBonuses.str} STR`);
  if (cls.statBonuses.agi) parts.push(`+${cls.statBonuses.agi} AGI`);
  if (cls.statBonuses.int) parts.push(`+${cls.statBonuses.int} INT`);
  if (cls.hpBonus)         parts.push(`+${cls.hpBonus} HP`);
  return parts.join("  ") || "Balanced";
}
