// Static item catalog. `item_id` is the stable key stored in SQLite.
export const ITEMS = {
  health_potion: {
    id: "health_potion",
    name: "Health Potion",
    description: "Restores 40 HP.",
    heal: 40,
    buyPrice: 50,
    emojiName: "health_potion",
  },
  iron_sword: {
    id: "iron_sword",
    name: "Iron Sword",
    description: "A sturdy blade for aspiring hunters.",
    weapon: true,
    emojiName: "sl_sword",
    recipe: {
      gold: 150,
      materials: { slime_gel: 5, goblin_tooth: 3 },
    },
  },
  hunters_bow: {
    id: "hunters_bow",
    name: "Hunter's Bow",
    description: "A finely crafted shortbow for agile archers.",
    buyPrice: null,
    weapon: true,
    emojiName: "hunters_bow",
  },
  apprentice_staff: {
    id: "apprentice_staff",
    name: "Apprentice Staff",
    description: "A wooden staff carved with basic arcane runes.",
    buyPrice: null,
    weapon: true,
    emojiName: "apprentice_staff",
  },
  war_axe: {
    id: "war_axe",
    name: "War Axe",
    description: "A heavy axe that cleaves through armor and bone.",
    buyPrice: null,
    weapon: true,
    emojiName: "war_axe",
  },
  shadow_dagger: {
    id: "shadow_dagger",
    name: "Shadow Dagger",
    description: "A razor-sharp blade that moves like smoke.",
    buyPrice: null,
    weapon: true,
    emojiName: "shadow_dagger",
  },
  holy_symbol: {
    id: "holy_symbol",
    name: "Holy Symbol",
    description: "A sacred emblem channeling divine light.",
    buyPrice: null,
    weapon: true,
    emojiName: "holy_symbol",
  },
  monster_core: {
    id: "monster_core",
    name: "Monster Core",
    description: "A crystallized core dropped by slain monsters. Sells well.",
    buyPrice: null,
    sellPrice: 30,
    emojiName: "monster_core",
  },

  // --- Buff potions: consumed instantly, grant a timed x2 multiplier. ---
  xp_potion: {
    id: "xp_potion",
    name: "Elixir of Insight",
    description: "Doubles EXP gained from kills for 15 minutes.",
    buyPrice: 150,
    buff: "xp",
    multiplier: 2,
    durationMs: 15 * 60 * 1000,
    emojiName: "elixir_of_insight",
  },
  luck_potion: {
    id: "luck_potion",
    name: "Elixir of Fortune",
    description: "Doubles Gold earned from selling loot for 15 minutes.",
    buyPrice: 150,
    buff: "gold",
    multiplier: 2,
    durationMs: 15 * 60 * 1000,
    emojiName: "elixir_of_fortune",
  },
  power_potion: {
    id: "power_potion",
    name: "Elixir of Wrath",
    description: "Doubles damage you deal in battle for 15 minutes.",
    buyPrice: 200,
    buff: "dmg",
    multiplier: 2,
    durationMs: 15 * 60 * 1000,
    emojiName: "elixir_of_wrath",
  },

  // --- Armor: owned permanently, equipped one at a time via /market equip. ---
  leather_armor: {
    id: "leather_armor",
    name: "Leather Armor",
    description: "Basic hide armor. Reduces incoming damage.",
    buyPrice: 150,
    armor: true,
    defense: 5,
    emojiName: "leather_armor",
  },
  iron_armor: {
    id: "iron_armor",
    name: "Iron Armor",
    description: "Reinforced plating for seasoned hunters.",
    buyPrice: 400,
    armor: true,
    defense: 12,
    emojiName: "iron_armor",
  },
  steel_armor: {
    id: "steel_armor",
    name: "Steel Armor",
    description: "Masterwork armor forged for A-Rank threats.",
    buyPrice: 900,
    armor: true,
    defense: 22,
    emojiName: "steel_armor",
  },

  // --- Relics: legendary equippables with a passive combat effect, one
  // equipped at a time via /market equip, separate from the armor slot. ---
  // ── Magic Weapons — bought from shop, give active combat effects ────────────
  // These occupy the equipped_relic slot. Each is class-specific or universal.

  mahoraga_wheel: {
    id: "mahoraga_wheel",
    name: "Mahoraga's Wheel",
    description:
      "The Eight-Handled Sword Divergent Sila Divine General Mahoraga's wheel. " +
      "Each hit you take in a battle, it spins and adapts — reducing damage from " +
      "every subsequent hit that same fight, up to a cap.",
    magicWeapon: true,
    effect: "adapt",
    adaptStep: 0.1,
    adaptMax: 0.7,
    emojiName: "mahoraga_wheel",
    classOnly: "warrior",
    recipe: {
      gold: 2000,
      materials: { dark_crystal: 4, void_shard: 3, dragon_scale: 3 },
    },
  },
  frieren_staff: {
    id: "frieren_staff",
    name: "Frieren's Staff",
    description:
      "A mage's staff worn smooth by a thousand years of quiet study. " +
      "Channels your INT into every strike, adding bonus arcane damage.",
    magicWeapon: true,
    effect: "arcane",
    intScale: 2.5,
    emojiName: "frieren_staff",
    classOnly: "mage",
    recipe: {
      gold: 1400,
      materials: { crystal_fragment: 5, gargoyle_stone: 4, monster_core: 4 },
    },
  },
  sharingan: {
    id: "sharingan",
    name: "Sharingan",
    description:
      "The Copy Wheel Eye. Reads an opponent's movements before they land, " +
      "granting a chance to see through and completely dodge an attack.",
    magicWeapon: true,
    effect: "foresight",
    dodgeChance: 0.25,
    emojiName: "sharingan",
    recipe: {
      gold: 1600,
      materials: { medusa_scale: 4, shadow_essence: 5, dark_crystal: 2 },
    },
  },
  one_for_all: {
    id: "one_for_all",
    name: "One For All",
    description:
      "A power passed down through generations, building with every exchange. " +
      "Your attacks hit harder the longer a fight goes on.",
    magicWeapon: true,
    effect: "stockpile",
    stackStep: 4,
    emojiName: "one_for_all",
    classOnly: "warrior",
    recipe: {
      gold: 1800,
      materials: { minotaur_horn: 4, troll_hide: 6, dragon_scale: 2 },
    },
  },
  kubikiribocho: {
    id: "kubikiribocho",
    name: "Kubikiribōchō",
    description:
      "Zabuza's massive executioner's blade. Drinks the blood of those it " +
      "cuts down, restoring a portion of the damage you deal as HP.",
    magicWeapon: true,
    effect: "lifesteal",
    lifestealPct: 0.3,
    emojiName: "kubikiribocho",
    classOnly: "swordsman",
    recipe: {
      gold: 1200,
      materials: { hellfire_fang: 4, shadow_fang: 5, monster_core: 4 },
    },
  },
  domain_expansion: {
    id: "domain_expansion",
    name: "Domain Expansion: Unlimited Void",
    description:
      "Gojo Satoru's domain floods the battlefield with infinite information. " +
      "The enemy is overwhelmed and cannot act on the first turn of the fight.",
    magicWeapon: true,
    effect: "domain",
    emojiName: "unlimited_void",
    classOnly: "mage",
    recipe: {
      gold: 2400,
      materials: { void_shard: 5, dark_crystal: 5, lich_essence: 3 },
    },
  },
  death_note: {
    id: "death_note",
    name: "Death Note",
    description:
      "Write a name, end a life. Any monster brought below a sliver of its " +
      "HP is instantly finished off, its name already written down.",
    magicWeapon: true,
    effect: "execute",
    executeThreshold: 0.15,
    emojiName: "death_note",
    recipe: {
      gold: 1800,
      materials: { lich_essence: 4, dark_crystal: 3, void_shard: 2 },
    },
  },
  rinnegan: {
    id: "rinnegan",
    name: "Rinnegan",
    description:
      "The eyes of the Sage of Six Paths. Each hit you take has a chance to " +
      "pull at the enemy's strength, permanently weakening its attack.",
    magicWeapon: true,
    effect: "weaken",
    weakenChance: 0.3,
    weakenAmount: 3,
    emojiName: "rinnegan",
    recipe: {
      gold: 1600,
      materials: { crystal_fragment: 5, shadow_essence: 4, dragon_scale: 1 },
    },
  },
  byakugan: {
    id: "byakugan",
    name: "Byakugan",
    description:
      "The all-seeing eye reveals every weak point on an enemy's body, " +
      "granting a chance to land a devastating critical strike.",
    magicWeapon: true,
    effect: "critboost",
    critChance: 0.3,
    critMultiplier: 1.5,
    emojiName: "byakugan",
    recipe: {
      gold: 1400,
      materials: { shadow_essence: 5, crystal_fragment: 4, monster_core: 4 },
    },
  },
  kamehameha: {
    id: "kamehameha",
    name: "Kamehameha",
    description:
      "A signature energy wave technique. Every third strike is a fully " +
      "charged blast dealing massive bonus damage.",
    magicWeapon: true,
    effect: "charge",
    chargeInterval: 3,
    chargeMultiplier: 2,
    emojiName: "kamehameha",
    recipe: {
      gold: 1600,
      materials: { hellfire_fang: 5, medusa_scale: 3, dragon_scale: 2 },
    },
  },
  elucidator: {
    id: "elucidator",
    name: "Elucidator",
    description:
      "A dual-wielder's blackened blade. Fast enough to strike twice before " +
      "the enemy can react.",
    magicWeapon: true,
    effect: "dualstrike",
    secondHitChance: 0.35,
    secondHitPct: 0.5,
    emojiName: "elucidator",
    classOnly: "swordsman",
    recipe: {
      gold: 1400,
      materials: { shadow_fang: 6, bone_shard: 5, monster_core: 4 },
    },
  },
  alchemist_gauntlets: {
    id: "alchemist_gauntlets",
    name: "Alchemist's Gauntlets",
    description:
      "Equivalent exchange in physical form. A portion of the damage you " +
      "deal is transmuted directly into Gold.",
    magicWeapon: true,
    effect: "transmute",
    goldConvertPct: 0.4,
    emojiName: "alchemist_gauntlets",
    recipe: {
      gold: 1200,
      materials: { crystal_fragment: 6, monster_core: 5 },
    },
  },
  titan_serum: {
    id: "titan_serum",
    name: "Titan Serum",
    description:
      "Injects the power of a titan into your veins. At the start of every " +
      "fight, a regenerating shield absorbs a portion of incoming damage.",
    buyPrice: 4000,
    magicWeapon: true,
    effect: "vanguard",
    shieldPct: 0.25,
  },
  adamantine_chains: {
    id: "adamantine_chains",
    name: "Adamantine Sealing Chains",
    description:
      "Unbreakable chains that bind and restrain. Each enemy attack has a " +
      "chance to be caught mid-swing, sharply reducing its force.",
    magicWeapon: true,
    effect: "bind",
    bindChance: 0.3,
    bindReduction: 0.5,
    emojiName: "adamantine_chains",
    classOnly: "warrior",
    recipe: {
      gold: 1200,
      materials: { minotaur_horn: 4, troll_hide: 5, monster_core: 4 },
    },
  },
  excalibur: {
    id: "excalibur",
    name: "Excalibur",
    description:
      "The sword of promised victory. Its first strike in any battle is a " +
      "Noble Phantasm — a devastating opening blow.",
    magicWeapon: true,
    effect: "phantasm",
    firstStrikeMultiplier: 3,
    emojiName: "excalibur",
    classOnly: "swordsman",
    recipe: {
      gold: 1800,
      materials: { dragon_scale: 3, dark_crystal: 4, lich_essence: 2 },
    },
  },

  // ── Passive Relics — dropped by A-Rank+ monsters and bosses, give permanent
  // passive buffs. No longer craftable; see src/config/loot.js for drop odds.
  // These occupy the equipped_passive_relic slot (separate from magic weapons).

  gold_sigil: {
    id: "gold_sigil",
    name: "Gold Sigil",
    description: "A merchant's seal radiating fortune. Increases Gold earned from every monster kill by 30%.",
    relic: true,
    passive: true,
    passiveEffect: { type: "gold_bonus", value: 0.30 },
  },
  scholars_mark: {
    id: "scholars_mark",
    name: "Scholar's Mark",
    description: "An ancient scholar's brand that accelerates growth. Increases EXP gained from monster kills by 25%.",
    relic: true,
    passive: true,
    passiveEffect: { type: "xp_bonus", value: 0.25 },
  },
  iron_ward: {
    id: "iron_ward",
    name: "Iron Ward",
    description: "A runed iron plate that absorbs a fraction of every blow. Reduces all incoming damage by 10%.",
    relic: true,
    passive: true,
    passiveEffect: { type: "dmg_reduction", value: 0.10 },
  },
  war_brand: {
    id: "war_brand",
    name: "War Brand",
    description: "A battle-forged brand seared into the palm. Every strike deals 15% bonus damage.",
    relic: true,
    passive: true,
    passiveEffect: { type: "atk_bonus", value: 0.15 },
  },
  blood_stone: {
    id: "blood_stone",
    name: "Blood Stone",
    description: "A pulsing crimson gem that draws power from the life force around it. Regenerates 3% of your max HP at the end of each turn.",
    relic: true,
    passive: true,
    passiveEffect: { type: "hp_regen", value: 0.03 },
  },
  void_prism: {
    id: "void_prism",
    name: "Void Prism",
    description: "A shard of collapsed space that warps incoming force. Reduces all incoming damage by 20%.",
    relic: true,
    passive: true,
    passiveEffect: { type: "dmg_reduction", value: 0.20 },
  },

  // ── Loot drops — obtained from monster kills, sold for Gold ─────────────

  // Sanctuary City drops
  slime_gel: {
    id: "slime_gel",
    name: "Slime Gel",
    description: "A sticky glob from a defeated Slime. Alchemists pay well for it.",
    sellPrice: 15,
    loot: true,
    emojiName: "slime_gel",
  },
  mushroom_spore: {
    id: "mushroom_spore",
    name: "Mushroom Spore",
    description: "A glowing spore from a Mushroom Sporeling. Useful in potion-making.",
    sellPrice: 12,
    loot: true,
    emojiName: "mushroom_spore",
  },
  goblin_tooth: {
    id: "goblin_tooth",
    name: "Goblin Tooth",
    description: "A sharp fang pried from a Goblin's jaw.",
    sellPrice: 18,
    loot: true,
    emojiName: "goblin_tooth",
  },
  boar_tusk: {
    id: "boar_tusk",
    name: "Boar Tusk",
    description: "A thick curved tusk from a Wild Boar. Prized by craftsmen.",
    sellPrice: 25,
    loot: true,
    emojiName: "boar_tusk",
  },

  // E-Rank drops
  shadow_fang: {
    id: "shadow_fang",
    name: "Shadow Fang",
    description: "A dark serrated fang from a Shadow Bat. Sought by dark-arts craftsmen.",
    sellPrice: 38,
    loot: true,
    emojiName: "shadow_fang",
  },
  spider_silk: {
    id: "spider_silk",
    name: "Giant Spider Silk",
    description: "Impossibly strong thread spun by a Giant Spider.",
    sellPrice: 50,
    loot: true,
    emojiName: "spider_silk",
  },
  bone_shard: {
    id: "bone_shard",
    name: "Bone Shard",
    description: "A fragment of a Skeleton Warrior's bones, still radiating dark energy.",
    sellPrice: 32,
    loot: true,
    emojiName: "bone_shard",
  },
  bat_wing: {
    id: "bat_wing",
    name: "Bat Wing",
    description: "A leathery wing membrane from a Shadow Bat.",
    sellPrice: 28,
    loot: true,
    emojiName: "bat_wing",
  },
  kobold_claw: {
    id: "kobold_claw",
    name: "Kobold Claw",
    description: "A razor-sharp claw from a Kobold warrior.",
    sellPrice: 35,
    loot: true,
    emojiName: "kobold_claw",
  },
  orc_hide: {
    id: "orc_hide",
    name: "Orc Hide",
    description: "Thick greenish skin stripped from an Orc. Crude but valuable.",
    sellPrice: 42,
    loot: true,
    emojiName: "orc_hide",
  },
  cave_shard: {
    id: "cave_shard",
    name: "Cave Shard",
    description: "A jagged stone shard lodged in a Cave Stalker's carapace.",
    sellPrice: 40,
    loot: true,
    emojiName: "cave_shard",
  },

  // A-Rank drops
  troll_hide: {
    id: "troll_hide",
    name: "Troll Hide",
    description: "Regenerating hide from a Cave Troll, prized for its durability.",
    sellPrice: 95,
    loot: true,
    emojiName: "troll_hide",
  },
  crystal_fragment: {
    id: "crystal_fragment",
    name: "Crystal Fragment",
    description: "A shard from a Crystal Golem's body, pulsing with raw magic.",
    sellPrice: 120,
    loot: true,
    emojiName: "crystal_fragment",
  },
  hellfire_fang: {
    id: "hellfire_fang",
    name: "Hellfire Fang",
    description: "A fang from a Hellhound, still warm with infernal heat.",
    sellPrice: 115,
    loot: true,
    emojiName: "hellfire_fang",
  },
  medusa_scale: {
    id: "medusa_scale",
    name: "Medusa Scale",
    description: "A petrifying scale from Medusa. Handle with extreme care.",
    sellPrice: 140,
    loot: true,
    emojiName: "medusa_scale",
  },
  shadow_essence: {
    id: "shadow_essence",
    name: "Shadow Essence",
    description: "A vial of condensed darkness wrung from a Shadow Assassin.",
    sellPrice: 105,
    loot: true,
    emojiName: "shadow_essence",
  },
  gargoyle_stone: {
    id: "gargoyle_stone",
    name: "Gargoyle Stone",
    description: "A fragment of living stone from a Gargoyle's wing.",
    sellPrice: 100,
    loot: true,
    emojiName: "gargoyle_stone",
  },
  minotaur_horn: {
    id: "minotaur_horn",
    name: "Minotaur Horn",
    description: "A heavy horn from the Minotaur. Blacksmiths prize it for alloys.",
    sellPrice: 130,
    loot: true,
    emojiName: "minotaur_horn",
  },

  // S-Rank drops
  dark_crystal: {
    id: "dark_crystal",
    name: "Dark Crystal",
    description: "A crystallized core of pure necrotic energy from an S-Rank monster.",
    sellPrice: 230,
    loot: true,
    emojiName: "dark_crystal",
  },
  lich_essence: {
    id: "lich_essence",
    name: "Lich Essence",
    description: "The distilled soul of a Lich. Ancient and immensely valuable.",
    sellPrice: 280,
    loot: true,
    emojiName: "lich_essence",
  },
  dragon_scale: {
    id: "dragon_scale",
    name: "Dragon Scale",
    description: "An obsidian scale from the Black Dragon. A legendary crafting material.",
    sellPrice: 500,
    loot: true,
    emojiName: "dragon_scale",
  },
  void_shard: {
    id: "void_shard",
    name: "Void Shard",
    description: "A splinter of collapsed reality torn from an S-Rank gate wall.",
    sellPrice: 210,
    loot: true,
    emojiName: "void_shard",
  },

  // ── Class-exclusive shop items ──────────────────────────────────────────────

  // Swordsman
  blade_elixir: {
    id: "blade_elixir",
    name: "Blade Elixir",
    description: "A warrior's draught that sharpens every strike. Doubles damage dealt for 20 min.",
    buyPrice: 350,
    buff: "dmg",
    multiplier: 2,
    durationMs: 20 * 60 * 1000,
    emojiName: "blade_elixir",
    classOnly: "swordsman",
  },
  swordsman_tome: {
    id: "swordsman_tome",
    name: "Tome of the Blade",
    description: "Ancient scriptures of swordsmanship. Permanently grants +1 STR.",
    buyPrice: 1000,
    statUp: "str",
    statUpAmount: 1,
    emojiName: "swordsman_tome",
    classOnly: "swordsman",
  },

  // Archer
  hawk_elixir: {
    id: "hawk_elixir",
    name: "Hawk Elixir",
    description: "Sharpens your predatory senses. Doubles EXP earned from kills for 20 min.",
    buyPrice: 280,
    buff: "xp",
    multiplier: 2,
    durationMs: 20 * 60 * 1000,
    emojiName: "hawk_elixir",
    classOnly: "archer",
  },
  archer_tome: {
    id: "archer_tome",
    name: "Tome of the Hunt",
    description: "A hunter's guide written in blood and bone. Permanently grants +1 AGI.",
    buyPrice: 1000,
    statUp: "agi",
    statUpAmount: 1,
    emojiName: "archer_tome",
    classOnly: "archer",
  },

  // Mage
  arcane_elixir: {
    id: "arcane_elixir",
    name: "Arcane Elixir",
    description: "Distilled mana from a ley line convergence. Doubles damage dealt for 20 min.",
    buyPrice: 350,
    buff: "dmg",
    multiplier: 2,
    durationMs: 20 * 60 * 1000,
    emojiName: "arcane_elixir",
    classOnly: "mage",
  },
  mage_tome: {
    id: "mage_tome",
    name: "Tome of Arcana",
    description: "A grimoire penned by forgotten sorcerers. Permanently grants +1 INT.",
    buyPrice: 1000,
    statUp: "int",
    statUpAmount: 1,
    emojiName: "mage_tome",
    classOnly: "mage",
  },

  // Warrior
  warriors_draught: {
    id: "warriors_draught",
    name: "Warrior's Draught",
    description: "Thick restorative brew used by battle-hardened soldiers. Restores 100 HP.",
    buyPrice: 220,
    heal: 100,
    emojiName: "warriors_draught",
    classOnly: "warrior",
  },
  warrior_tome: {
    id: "warrior_tome",
    name: "Tome of Iron",
    description: "A manual of brutal combat techniques. Permanently grants +1 STR.",
    buyPrice: 1000,
    statUp: "str",
    statUpAmount: 1,
    emojiName: "warrior_tome",
    classOnly: "warrior",
  },

  // Shadow
  shadow_elixir: {
    id: "shadow_elixir",
    name: "Shadow Elixir",
    description: "Extracted from the night itself. Doubles Gold earned from kills for 20 min.",
    buyPrice: 300,
    buff: "gold",
    multiplier: 2,
    durationMs: 20 * 60 * 1000,
    emojiName: "shadow_elixir",
    classOnly: "shadow",
  },
  shadow_tome: {
    id: "shadow_tome",
    name: "Tome of Shadows",
    description: "A codex of assassin's techniques passed down in silence. Permanently grants +1 AGI.",
    buyPrice: 1000,
    statUp: "agi",
    statUpAmount: 1,
    emojiName: "shadow_tome",
    classOnly: "shadow",
  },

  // Priest
  holy_water: {
    id: "holy_water",
    name: "Holy Water",
    description: "Blessed by an ancient order. Restores 80 HP and purifies all wounds.",
    buyPrice: 180,
    heal: 80,
    emojiName: "holy_water",
    classOnly: "priest",
  },
  priest_tome: {
    id: "priest_tome",
    name: "Tome of the Light",
    description: "Sacred prayers inscribed on divine vellum. Permanently grants +1 INT.",
    buyPrice: 1000,
    statUp: "int",
    statUpAmount: 1,
    emojiName: "priest_tome",
    classOnly: "priest",
  },

  // ── Legendary class weapons — crafted (never bought), one per class ────────
  // Equipped in a dedicated weapon slot (separate from the relic slot), so a
  // legendary weapon and a relic can both be active at once. Each grants a
  // unique passive combat effect, handled directly in battle logic.

  tessaiga: {
    id: "tessaiga",
    name: "Tessaiga",
    description:
      "A fang forged from a demon lord's tooth (Inuyasha). Channels raw " +
      "strength into every swing, adding bonus damage scaled by your STR.",
    weapon: true,
    legendary: true,
    classOnly: "swordsman",
    effect: "flat_bonus",
    scaleStat: "str",
    scaleAmount: 2,
    rankRequired: "e",
    recipe: {
      materials: { goblin_tooth: 5, orc_hide: 5, troll_hide: 3, monster_core: 10 },
      gold: 800,
    },
    emojiName: "tessaiga",
  },
  bow_of_artemis: {
    id: "bow_of_artemis",
    name: "Bow of Artemis",
    description:
      "A moonlit bow blessed by the huntress goddess (Greek Myth). Grants " +
      "a high chance to land devastating critical shots.",
    weapon: true,
    legendary: true,
    classOnly: "archer",
    effect: "crit",
    critChance: 0.2,
    critMultiplier: 1.6,
    rankRequired: "e",
    recipe: {
      materials: { boar_tusk: 5, spider_silk: 5, hellfire_fang: 3, monster_core: 10 },
      gold: 800,
    },
    emojiName: "bow_of_artemis",
  },
  elder_wand: {
    id: "elder_wand",
    name: "Elder Wand",
    description:
      "The wand of legend, unbeaten in a duel (Harry Potter). Channels " +
      "your intellect directly into every strike, adding heavy arcane damage.",
    weapon: true,
    legendary: true,
    classOnly: "mage",
    effect: "flat_bonus",
    scaleStat: "int",
    scaleAmount: 2,
    rankRequired: "e",
    recipe: {
      materials: { mushroom_spore: 5, crystal_fragment: 5, dark_crystal: 3, monster_core: 10 },
      gold: 800,
    },
    emojiName: "elder_wand",
  },
  mjolnir: {
    id: "mjolnir",
    name: "Mjolnir",
    description:
      "The hammer of thunder, wielded only by the worthy (Norse Myth). " +
      "Shields you with storm-wrought protection at the start of every battle.",
    weapon: true,
    legendary: true,
    classOnly: "warrior",
    effect: "shield",
    shieldPct: 0.3,
    rankRequired: "e",
    recipe: {
      materials: { bone_shard: 5, gargoyle_stone: 5, minotaur_horn: 3, monster_core: 10 },
      gold: 800,
    },
    emojiName: "mjolnir",
  },
  kusanagi_no_tsurugi: {
    id: "kusanagi_no_tsurugi",
    name: "Kusanagi-no-Tsurugi",
    description:
      "The sacred grass-cutting sword (Japanese Myth). Its wielder moves " +
      "like the wind, granting a chance to fully dodge an enemy attack.",
    weapon: true,
    legendary: true,
    classOnly: "shadow",
    effect: "dodge",
    dodgeChance: 0.2,
    rankRequired: "e",
    recipe: {
      materials: { shadow_fang: 5, shadow_essence: 5, void_shard: 3, monster_core: 10 },
      gold: 800,
    },
    emojiName: "kusanagi",
  },
  staff_of_asclepius: {
    id: "staff_of_asclepius",
    name: "Staff of Asclepius",
    description:
      "A serpent-coiled staff of divine medicine (Greek Myth). Mends your " +
      "wounds a little more with every passing turn of battle.",
    weapon: true,
    legendary: true,
    classOnly: "priest",
    effect: "regen",
    regenPct: 0.08,
    rankRequired: "e",
    recipe: {
      materials: { slime_gel: 5, kobold_claw: 5, medusa_scale: 3, monster_core: 10 },
      gold: 800,
    },
    emojiName: "staff_of_asclepius",
  },
};

// Rank required per weapon tier to unlock crafting.
const RANK_TIER_REQUIRED = { 1: "d", 2: "a", 3: "s", 4: "s" };

// ── Extended legendary weapon catalog ───────────────────────────────────────
// 11 additional weapons per class (12 total per class, 72 overall), generated
// from a compact data table so recipes stay consistent without hand-writing
// dozens of near-identical item blocks. Effects reuse the same generic
// `effect` types as the six weapons above (flat_bonus / crit / dodge /
// shield / regen / lifesteal), read by the generic weapon-passive helpers
// in src/handlers/explore/battle.js.

const EFFECT_BLURB = {
  flat_bonus: (p) => `Channels power into every strike, adding bonus damage scaled by your ${p.scaleStat.toUpperCase()}.`,
  crit:       (p) => `Grants a ${Math.round(p.critChance * 100)}% chance to land a devastating critical strike (×${p.critMultiplier}).`,
  dodge:      (p) => `Grants a ${Math.round(p.dodgeChance * 100)}% chance to completely dodge an enemy attack.`,
  shield:     (p) => `Shields you for ${Math.round(p.shieldPct * 100)}% of your max HP at the start of every battle.`,
  regen:      (p) => `Mends your wounds, restoring ${Math.round(p.regenPct * 100)}% of your max HP every turn.`,
  lifesteal:  (p) => `Drinks the blood of your foes, healing you for ${Math.round(p.lifestealPct * 100)}% of the damage you deal.`,
};

// Stat blurbs shown to the player right after buying/forging a weapon
// (shop + craft confirmation messages). Keyed by the same `effect` field used
// above, and read directly off the item object since every weapon stores its
// tunable numbers as flat top-level fields (critChance, shieldPct, etc).
const EFFECT_STAT_LINE = {
  flat_bonus: (i) => `⚔️ Adds bonus damage scaling with ${i.scaleStat.toUpperCase()} (+${i.scaleAmount} per point).`,
  crit:       (i) => `🎯 ${Math.round(i.critChance * 100)}% chance for a critical hit dealing ×${i.critMultiplier} damage.`,
  critboost:  (i) => `🎯 ${Math.round(i.critChance * 100)}% chance for a critical hit dealing ×${i.critMultiplier} damage.`,
  dodge:      (i) => `💨 ${Math.round(i.dodgeChance * 100)}% chance to fully dodge an enemy attack.`,
  foresight:  (i) => `💨 ${Math.round(i.dodgeChance * 100)}% chance to fully dodge an enemy attack.`,
  shield:     (i) => `🛡️ A shield absorbing ${Math.round(i.shieldPct * 100)}% of your max HP at the start of every battle.`,
  vanguard:   (i) => `🛡️ A recharging shield absorbing ${Math.round(i.shieldPct * 100)}% of incoming damage.`,
  regen:      (i) => `❤️ Restores ${Math.round(i.regenPct * 100)}% of your max HP every turn.`,
  lifesteal:  (i) => `🩸 Heals you for ${Math.round(i.lifestealPct * 100)}% of the damage you deal.`,
  adapt:      (i) => `🌀 Reduces incoming damage by ${Math.round(i.adaptStep * 100)}% per hit taken, up to a cap of ${Math.round(i.adaptMax * 100)}%.`,
  arcane:     (i) => `✨ Adds bonus magic damage = ${i.intScale}× your INT stat.`,
  stockpile:  (i) => `📈 Your attacks grow stronger as the battle goes on (+${i.stackStep} damage per turn).`,
  domain:     () => `🌑 The enemy cannot move during the first turn of battle.`,
  execute:    (i) => `☠️ Instantly finishes off any enemy below ${Math.round(i.executeThreshold * 100)}% HP.`,
  weaken:     (i) => `📉 ${Math.round(i.weakenChance * 100)}% chance per hit taken to permanently weaken the enemy's attack by ${i.weakenAmount}.`,
  charge:     (i) => `⚡ Every ${i.chargeInterval}th hit is a fully charged strike dealing ×${i.chargeMultiplier} damage.`,
  dualstrike: (i) => `⚔️⚔️ ${Math.round(i.secondHitChance * 100)}% chance for a second strike dealing ${Math.round(i.secondHitPct * 100)}% of the damage.`,
  transmute:  (i) => `⚜️ Converts ${Math.round(i.goldConvertPct * 100)}% of your damage into bonus Gold.`,
  bind:       (i) => `⛓️ ${Math.round(i.bindChance * 100)}% chance to bind the enemy's attack, reducing its damage by ${Math.round(i.bindReduction * 100)}%.`,
  phantasm:   (i) => `💥 Your first strike in battle deals ×${i.firstStrikeMultiplier} damage.`,
};

/**
 * Returns an English one-liner describing what a weapon actually does in
 * combat (stat numbers pulled straight off the item), or null if the item
 * has no known combat effect (e.g. plain armor/potions).
 */
export function describeWeaponEffect(item) {
  if (!item?.effect) return null;
  const blurb = EFFECT_STAT_LINE[item.effect];
  if (!blurb) return null;
  try {
    return blurb(item);
  } catch {
    return null;
  }
}

// Material pool per recipe tier (roughly matching zone difficulty).
const MATERIAL_TIERS = {
  1: ["slime_gel", "mushroom_spore", "goblin_tooth", "boar_tusk"],
  2: ["shadow_fang", "spider_silk", "bone_shard", "bat_wing", "kobold_claw", "orc_hide", "cave_shard"],
  3: ["troll_hide", "crystal_fragment", "hellfire_fang", "medusa_scale", "shadow_essence", "gargoyle_stone", "minotaur_horn"],
  4: ["dark_crystal", "lich_essence", "dragon_scale", "void_shard"],
};

function buildRecipe(tier, seed) {
  const pool = MATERIAL_TIERS[tier];
  const matA = pool[seed % pool.length];
  const matB = pool[(seed + 1) % pool.length];
  const qty = 3 + tier;
  return {
    materials: {
      [matA]: qty,
      [matB]: qty,
      monster_core: 5 + tier * 2,
    },
    gold: 300 * tier + 100 * (seed % 3),
  };
}

// [id, name, sourceFlavor, effect, params, tier]
const EXTENDED_WEAPON_DATA = [
  // ── Swordsman (STR) ──────────────────────────────────────────────────────
  ["zangetsu",           "Zangetsu",                "Bleach",                "crit",       { critChance: 0.18, critMultiplier: 1.5 }, 1],
  ["enma",               "Enma",                    "One Piece",             "flat_bonus", { scaleStat: "str", scaleAmount: 3 },       1],
  ["dragon_slayer_blade","Dragon Slayer",           "Berserk",               "flat_bonus", { scaleStat: "str", scaleAmount: 4 },       2, "dragon_slayer"],
  ["muramasa_blade",     "Muramasa",                "Japanese Folklore",     "lifesteal",  { lifestealPct: 0.15 },                     2, "muramasa"],
  ["caliburn",           "Caliburn",                "Arthurian Legend",      "crit",       { critChance: 0.22, critMultiplier: 1.6 },  2],
  ["nichirin_blade",     "Nichirin Blade",          "Demon Slayer",          "flat_bonus", { scaleStat: "str", scaleAmount: 5 },       3],
  ["yamato_blade",       "Yamato",                  "One Piece",             "shield",     { shieldPct: 0.25 },                        3, "yamato"],
  ["dark_repulser",      "Dark Repulser",           "Sword Art Online",      "dodge",      { dodgeChance: 0.15 },                      3],
  ["sword_of_promise",   "Sword of Promised Victory","Fate",                 "crit",       { critChance: 0.25, critMultiplier: 1.8 },  4, "excalibur"],
  ["wolf_fang_blade",    "Wolf's Fang",             "Fairy Tail",            "flat_bonus", { scaleStat: "str", scaleAmount: 6 },       4, "wolfs_fang"],
  ["soul_edge",          "Soul Edge",               "Soulcalibur",          "lifesteal",  { lifestealPct: 0.2 },                       4],

  // ── Archer (AGI) ─────────────────────────────────────────────────────────
  ["hawkeyes_bow",       "Hawkeye's Bow",           "Fate",                  "crit",       { critChance: 0.22, critMultiplier: 1.5 },  1, "hawkeye_bow"],
  ["yoichis_bow",        "Yoichi's Bow",            "Legend",                "flat_bonus", { scaleStat: "agi", scaleAmount: 3 },       1, "yoichi_bow"],
  ["windrunner_bow",     "Windrunner",              "Original",              "dodge",      { dodgeChance: 0.18 },                      2, "windrunner"],
  ["sagittarius_bow",    "Bow of Sagittarius",      "Saint Seiya",           "crit",       { critChance: 0.2, critMultiplier: 1.7 },   2, "bow_of_sagittarius"],
  ["crescent_moon_bow",  "Crescent Moon Bow",       "Naruto",                "flat_bonus", { scaleStat: "agi", scaleAmount: 4 },       2],
  ["bow_of_apollo",      "Bow of Apollo",           "Greek Myth",            "crit",       { critChance: 0.25, critMultiplier: 1.6 },  3],
  ["silver_arrow_bow",   "Silver Arrow",            "RWBY",                  "flat_bonus", { scaleStat: "agi", scaleAmount: 5 },       3, "silver_arrow"],
  ["eagle_eye_bow",      "Eagle Eye",               "Legend",                "dodge",      { dodgeChance: 0.2 },                       3, "eagle_eye"],
  ["howling_bow",        "Howling Bow",             "Berserk",               "lifesteal",  { lifestealPct: 0.12 },                     4],
  ["phoenix_feather_bow","Phoenix Feather Bow",     "Harry Potter",          "shield",     { shieldPct: 0.2 },                         4],
  ["hunters_longbow",    "Hunter's Longbow",        "Artemis's Chosen",      "flat_bonus", { scaleStat: "agi", scaleAmount: 6 },       4],

  // ── Mage (INT) ───────────────────────────────────────────────────────────
  ["staff_of_gandalf",   "Staff of the White Wizard","Lord of the Rings",    "flat_bonus", { scaleStat: "int", scaleAmount: 3 },       1, "white_wizard_staff"],
  ["philosophers_stone_rod","Philosopher's Stone Rod","Fullmetal Alchemist","regen",      { regenPct: 0.06 },                          1],
  ["eye_of_agamotto",    "Eye of Agamotto",         "Marvel",                "shield",     { shieldPct: 0.3 },                         2],
  ["orb_of_scrying",     "Crystal Orb of Frieren",  "Frieren",               "flat_bonus", { scaleStat: "int", scaleAmount: 4 },       2, "crystal_orb_frieren"],
  ["staff_of_merlin",    "Staff of Merlin",         "Arthurian Legend",      "crit",       { critChance: 0.18, critMultiplier: 1.6 },  2],
  ["rod_of_zeus",        "Rod of Zeus",             "Greek Myth",            "flat_bonus", { scaleStat: "int", scaleAmount: 5 },       3],
  ["wand_of_madara",     "Wand of the Sage",        "Naruto",                "shield",     { shieldPct: 0.28 },                        3, "wand_of_the_sage"],
  ["void_scepter",       "Void Scepter",            "Original",              "crit",       { critChance: 0.2, critMultiplier: 1.7 },   3],
  ["staff_of_asuras",    "Staff of Asura",          "Asura's Wrath",         "flat_bonus", { scaleStat: "int", scaleAmount: 6 },       4, "staff_of_asura"],
  ["moonlight_grimoire", "Moonlight Grimoire",      "Original",              "regen",      { regenPct: 0.08 },                         4, "chronos_scepter"],
  ["arcane_orb_of_infinity","Arcane Orb of Infinity","Original",             "flat_bonus", { scaleStat: "int", scaleAmount: 7 },       4, "book_of_thoth"],

  // ── Warrior (STR) ────────────────────────────────────────────────────────
  ["gungnir",            "Gungnir",                 "Norse Myth",            "flat_bonus", { scaleStat: "str", scaleAmount: 4 },       1],
  ["axe_of_guts",        "Dragon Slayer Axe",       "Berserk",               "flat_bonus", { scaleStat: "str", scaleAmount: 5 },       1, "dragon_slayer_greatsword"],
  ["shield_of_achilles", "Shield of Achilles",      "Greek Myth",            "shield",     { shieldPct: 0.35 },                        2],
  ["warhammer_of_titans","Warhammer of the Titans", "Attack on Titan",       "flat_bonus", { scaleStat: "str", scaleAmount: 6 },       2, "hammer_of_dawn"],
  ["aegis_bulwark",      "Aegis Bulwark",           "Greek Myth",            "shield",     { shieldPct: 0.3 },                         2, "aegis_shield"],
  ["berserkers_cleaver", "Berserker's Cleaver",     "Berserk",               "lifesteal",  { lifestealPct: 0.18 },                     3, "brisingr"],
  ["stormbreaker",       "Stormbreaker",            "Marvel",                "flat_bonus", { scaleStat: "str", scaleAmount: 7 },       3],
  ["juggernaut_maul",    "Juggernaut's Maul",       "Original",              "crit",       { critChance: 0.15, critMultiplier: 1.5 },  3, "guts_cannon_arm"],
  ["titan_crusher",      "Titan Crusher",           "Attack on Titan",       "flat_bonus", { scaleStat: "str", scaleAmount: 8 },       4, "titans_grip"],
  ["shield_of_leonidas", "Shield of Leonidas",      "300",                   "shield",     { shieldPct: 0.32 },                        4, "sun_eater"],
  ["worldbreaker_gauntlet","Worldbreaker Gauntlet", "Marvel",                "flat_bonus", { scaleStat: "str", scaleAmount: 9 },       4, "world_breaker"],

  // ── Shadow (AGI) ─────────────────────────────────────────────────────────
  ["kunai_of_the_void",  "Kunai of the Void",       "Naruto",                "flat_bonus", { scaleStat: "agi", scaleAmount: 3 },       1, "kunai_of_fourth"],
  ["hidden_blade",       "Hidden Blade",            "Assassin's Creed",      "crit",       { critChance: 0.25, critMultiplier: 1.6 },  1],
  ["shadow_fang_dagger", "Shadow Fang Dagger",      "Original",              "lifesteal",  { lifestealPct: 0.16 },                     2, "dragon_tooth_dagger"],
  ["asuras_scythe",      "Asura's Scythe",          "Soul Eater",            "flat_bonus", { scaleStat: "agi", scaleAmount: 4 },       2, "deaths_scythe"],
  ["death_scythe",       "Death Scythe",            "Soul Eater",            "crit",       { critChance: 0.2, critMultiplier: 1.7 },   2, "blade_of_woe"],
  ["nightingale_blade",  "Nightingale Blade",       "Skyrim",                "dodge",      { dodgeChance: 0.2 },                       3, "nightfall"],
  ["void_walker_daggers","Void Walker Daggers",     "Original",              "flat_bonus", { scaleStat: "agi", scaleAmount: 5 },       3, "vorpal_blade"],
  ["reapers_sickle",     "Reaper's Sickle",         "Original",              "lifesteal",  { lifestealPct: 0.2 },                      3, "sting"],
  ["phantom_kunai",      "Phantom Kunai",           "Naruto",                "dodge",      { dodgeChance: 0.22 },                      4, "black_flash"],
  ["crimson_thorn",      "Crimson Thorn",           "Original",              "crit",       { critChance: 0.22, critMultiplier: 1.8 },  4, "murasame"],
  ["wraith_blade",       "Wraith Blade",            "Original",              "flat_bonus", { scaleStat: "agi", scaleAmount: 6 },       4, "blade_of_olympus"],

  // ── Priest (INT) ─────────────────────────────────────────────────────────
  ["rod_of_life_giving", "Rod of Life-Giving",      "Original",              "regen",      { regenPct: 0.1 },                          1, "grail_of_life"],
  ["holy_grail_chalice", "Holy Grail",              "Fate",                  "shield",     { shieldPct: 0.3 },                         1, "ankh_of_rebirth"],
  ["staff_of_the_pope",  "Staff of the High Priest","Berserk",               "flat_bonus", { scaleStat: "int", scaleAmount: 3 },       2, "caduceus"],
  ["seraphs_wing_staff", "Seraph's Wing Staff",     "Original",              "regen",      { regenPct: 0.09 },                         2, "seraphim_wing"],
  ["crozier_of_light",   "Crozier of Light",        "Original",              "shield",     { shieldPct: 0.28 },                        2, "pillar_of_light"],
  ["bell_of_purification","Bell of Purification",   "Demon Slayer",          "flat_bonus", { scaleStat: "int", scaleAmount: 4 },       3, "saints_rosary"],
  ["staff_of_yggdrasil", "Staff of Yggdrasil",      "Norse Myth",            "regen",      { regenPct: 0.11 },                         3, "yggdrasil_branch"],
  ["divine_rosary",      "Divine Rosary",           "Original",              "lifesteal",  { lifestealPct: 0.15 },                     3, "fountain_of_youth"],
  ["wand_of_resurrection","Wand of Resurrection",   "Original",              "shield",     { shieldPct: 0.33 },                        4, "hand_of_fatima"],
  ["celestial_censer",   "Celestial Censer",        "Original",              "flat_bonus", { scaleStat: "int", scaleAmount: 5 },       4, "book_of_life"],
  ["staff_of_eternal_dawn","Staff of Eternal Dawn", "Original",              "regen",      { regenPct: 0.12 },                         4, "divine_intervention"],
];

// Class each row belongs to, in the same order the six base weapons were
// declared above — used to attach `classOnly` and vary recipe seeds per class.
const EXTENDED_WEAPON_CLASS_ORDER = [
  "swordsman", "archer", "mage", "warrior", "shadow", "priest",
];

{
  const perClassIndex = {};
  let rowIndex = 0;
  for (const classId of EXTENDED_WEAPON_CLASS_ORDER) {
    for (let i = 0; i < 11; i++) {
      const [id, name, source, effect, params, tier, emojiOverride] = EXTENDED_WEAPON_DATA[rowIndex];
      const seed = perClassIndex[classId] ?? 0;
      perClassIndex[classId] = seed + 1;

      ITEMS[id] = {
        id,
        name,
        description: `${EFFECT_BLURB[effect](params)} (${source})`,
        weapon: true,
        legendary: true,
        classOnly: classId,
        effect,
        ...params,
        rankRequired: RANK_TIER_REQUIRED[tier] ?? "e",
        recipe: buildRecipe(tier, seed),
        emojiName: emojiOverride ?? id,
      };
      rowIndex += 1;
    }
  }
}

export const LEGENDARY_WEAPON_STOCK = [
  "tessaiga", ...EXTENDED_WEAPON_DATA.slice(0, 11).map((w) => w[0]),
  "bow_of_artemis", ...EXTENDED_WEAPON_DATA.slice(11, 22).map((w) => w[0]),
  "elder_wand", ...EXTENDED_WEAPON_DATA.slice(22, 33).map((w) => w[0]),
  "mjolnir", ...EXTENDED_WEAPON_DATA.slice(33, 44).map((w) => w[0]),
  "kusanagi_no_tsurugi", ...EXTENDED_WEAPON_DATA.slice(44, 55).map((w) => w[0]),
  "staff_of_asclepius", ...EXTENDED_WEAPON_DATA.slice(55, 66).map((w) => w[0]),
];

// Class shop stock now only carries buffs (elixirs) and books (tomes).
// Weapons are no longer sold — see MAGIC_WEAPON_STOCK, forged via /craft.
export const CLASS_SHOP_STOCK = {
  swordsman: ["blade_elixir", "swordsman_tome"],
  archer:    ["hawk_elixir",  "archer_tome"],
  mage:      ["arcane_elixir","mage_tome"],
  warrior:   ["warriors_draught","warrior_tome"],
  shadow:    ["shadow_elixir","shadow_tome"],
  priest:    ["holy_water",   "priest_tome"],
};

// ── Class Reincarnation Tomes ──────────────────────────────────────────────────
// Bought from the market; let any hunter reincarnate into a new class.
// Cost: penalties: level reset to 1, all weapons/relics cleared.

ITEMS.change_to_swordsman = {
  id: "change_to_swordsman",
  name: "Tome of Reincarnation: Blade",
  description: "⚠️ Reincarnate as a Swordsman. Your level, EXP, and all weapons will be permanently lost.",
  buyPrice: 5000,
  classChange: "swordsman",
  emojiName: "swordsman_tome",
};
ITEMS.change_to_archer = {
  id: "change_to_archer",
  name: "Tome of Reincarnation: Hunt",
  description: "⚠️ Reincarnate as an Archer. Your level, EXP, and all weapons will be permanently lost.",
  buyPrice: 5000,
  classChange: "archer",
  emojiName: "archer_tome",
};
ITEMS.change_to_mage = {
  id: "change_to_mage",
  name: "Tome of Reincarnation: Arcana",
  description: "⚠️ Reincarnate as a Mage. Your level, EXP, and all weapons will be permanently lost.",
  buyPrice: 5000,
  classChange: "mage",
  emojiName: "mage_tome",
};
ITEMS.change_to_warrior = {
  id: "change_to_warrior",
  name: "Tome of Reincarnation: Iron",
  description: "⚠️ Reincarnate as a Warrior. Your level, EXP, and all weapons will be permanently lost.",
  buyPrice: 5000,
  classChange: "warrior",
  emojiName: "warrior_tome",
};
ITEMS.change_to_shadow = {
  id: "change_to_shadow",
  name: "Tome of Reincarnation: Shadows",
  description: "⚠️ Reincarnate as a Shadow. Your level, EXP, and all weapons will be permanently lost.",
  buyPrice: 5000,
  classChange: "shadow",
  emojiName: "shadow_tome",
};
ITEMS.change_to_priest = {
  id: "change_to_priest",
  name: "Tome of Reincarnation: Light",
  description: "⚠️ Reincarnate as a Priest. Your level, EXP, and all weapons will be permanently lost.",
  buyPrice: 5000,
  classChange: "priest",
  emojiName: "priest_tome",
};

export const REINCARNATION_STOCK = [
  "change_to_swordsman",
  "change_to_archer",
  "change_to_mage",
  "change_to_warrior",
  "change_to_shadow",
  "change_to_priest",
];

export const SHOP_STOCK = ["health_potion"];

// NPC "market" stock — purchased with Gold earned from kills.
export const POTION_STOCK = ["health_potion", "xp_potion", "luck_potion", "power_potion"];
export const ARMOR_STOCK  = ["leather_armor", "iron_armor", "steel_armor"];

// Universal magic weapons — no longer sold in the shop; forged via /craft.
export const UNIVERSAL_MAGIC_WEAPON_STOCK = [
  "alchemist_gauntlets",
  "byakugan",
  "kamehameha",
  "sharingan",
  "death_note",
  "rinnegan",
];

// All craftable magic weapons (universal + class-specific), used by /craft.
export const MAGIC_WEAPON_STOCK = [
  ...UNIVERSAL_MAGIC_WEAPON_STOCK,
  "mahoraga_wheel",
  "frieren_staff",
  "one_for_all",
  "kubikiribocho",
  "domain_expansion",
  "elucidator",
  "adamantine_chains",
  "excalibur",
];

// Passive relics — dropped by A-Rank+ monsters/bosses (see loot.js), not
// craftable and not sold in shop. Kept as a canonical id list for reference.
export const PASSIVE_RELIC_STOCK = [
  "gold_sigil",
  "scholars_mark",
  "iron_ward",
  "war_brand",
  "blood_stone",
  "void_prism",
];

export function getItem(itemId) {
  return ITEMS[itemId] ?? { id: itemId, name: itemId, description: "Unknown item." };
}

export function isArmor(itemId) {
  return Boolean(ITEMS[itemId]?.armor);
}

/** True for passive craftable relics (new system). */
export function isRelic(itemId) {
  return Boolean(ITEMS[itemId]?.relic);
}

/** True for magic weapons (bought from shop, give combat effects). */
export function isMagicWeapon(itemId) {
  return Boolean(ITEMS[itemId]?.magicWeapon);
}

export function isLegendaryWeapon(itemId) {
  return Boolean(ITEMS[itemId]?.legendary);
}

/** True for drop items (loot: true) and monster_core — can be sold. */
export function isSellable(itemId) {
  const item = ITEMS[itemId];
  if (!item) return false;
  return Boolean(item.loot) || itemId === "monster_core";
}
