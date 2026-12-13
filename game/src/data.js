// Ashen Banner — static game data: terrain, unit classes, enemy kinds, missions.
// Everything here is original: names, numbers, maps and flavour were written
// for this game. The rules engine (rules.js) and the AI (ai.js) read these
// tables; nothing in this file mutates at runtime.

export const COLS = 12;
export const ROWS = 9;

// Terrain: moveCost is paid to ENTER the tile (Infinity = impassable).
// def/res are added to a defender standing there; avoid lowers enemy hit%.
export const TERRAIN = {
  ".": { name: "Ashen Plain", cost: 1, def: 0, res: 0, avoid: 0, heal: 0 },
  R: { name: "Old Road", cost: 1, def: 0, res: 0, avoid: 0, heal: 0 },
  F: { name: "Thornwood", cost: 2, def: 2, res: 1, avoid: 20, heal: 0 },
  M: { name: "Cinder Peak", cost: 3, def: 3, res: 2, avoid: 25, heal: 0 },
  W: { name: "Blackwater", cost: Infinity, def: 0, res: 0, avoid: 0, heal: 0 },
  B: { name: "Stone Bridge", cost: 1, def: 1, res: 0, avoid: 5, heal: 0 },
  T: { name: "Banner Fort", cost: 1, def: 3, res: 3, avoid: 15, heal: 4 },
  V: { name: "Ember Village", cost: 1, def: 1, res: 1, avoid: 10, heal: 3 },
  S: { name: "Cinder Throne", cost: 1, def: 4, res: 4, avoid: 20, heal: 5 },
};

// Player classes. range is [min, max] Manhattan distance for a normal attack.
// skill: id used by rules.js, cooldown in that unit's own turns.
export const CLASSES = {
  knight: {
    name: "Knight", title: "Oathbound Blade", glyph: "K", color: "#3d7bd6",
    hp: 34, atk: 12, def: 8, res: 3, spd: 5, mov: 4, range: [1, 1],
    weapon: "Oathblade", magic: false, crit: 5,
    skill: { id: "bulwark", name: "Bulwark", cd: 3, desc: "Gain +6 DEF/RES until next turn and heal 4." },
    blurb: "A wall in blue steel. Holds bridges and doorways alone.",
  },
  archer: {
    name: "Archer", title: "Thornwood Eye", glyph: "A", color: "#4fae62",
    hp: 24, atk: 10, def: 4, res: 4, spd: 8, mov: 5, range: [2, 3],
    weapon: "Yew Longbow", magic: false, crit: 15,
    skill: { id: "volley", name: "Pinning Volley", cd: 3, desc: "Shoot at range 2-4; the target is pinned (MOV halved)." },
    blurb: "Kills from the treeline. Helpless when cornered up close.",
  },
  mage: {
    name: "Pyromancer", title: "Keeper of Embers", glyph: "M", color: "#e07b39",
    hp: 22, atk: 13, def: 3, res: 7, spd: 6, mov: 4, range: [1, 2],
    weapon: "Ember Tome", magic: true, crit: 10,
    skill: { id: "nova", name: "Ember Nova", cd: 4, desc: "Blast a tile at range 1-2: full damage there, half to neighbours." },
    blurb: "Burns armour off brutes. Folds if a raider reaches her.",
  },
  cleric: {
    name: "Cleric", title: "Lantern Sister", glyph: "C", color: "#e8d27a",
    hp: 23, atk: 8, def: 4, res: 8, spd: 7, mov: 5, range: [1, 2],
    weapon: "Dawn Sigil", magic: true, crit: 0,
    skill: { id: "mend", name: "Mend", cd: 2, desc: "Heal an ally at range 1-3 for 14 HP instead of attacking." },
    blurb: "Keeps the banner standing. Her light still stings the dark.",
  },
  cavalier: {
    name: "Cavalier", title: "Ashen Lancer", glyph: "V", color: "#7a5fd0",
    hp: 29, atk: 10, def: 6, res: 3, spd: 9, mov: 7, range: [1, 1],
    weapon: "Ashen Lance", magic: false, crit: 10,
    skill: { id: "charge", name: "Cinder Charge", cd: 3, desc: "Attack after moving 4+ tiles: +5 damage and +20 hit." },
    blurb: "Seven tiles of thunder. Mountains and rivers stop her cold.",
  },
  rogue: {
    name: "Rogue", title: "Smoke of the Ford", glyph: "R", color: "#38b6a5",
    hp: 25, atk: 9, def: 5, res: 5, spd: 11, mov: 6, range: [1, 1],
    weapon: "Glass Dagger", magic: false, crit: 30,
    skill: { id: "shadowstep", name: "Shadowstep", cd: 3, desc: "Teleport to a tile within 4, then may still attack." },
    blurb: "Doubles almost everyone, crits from the thornwood shade.",
  },
};

// Enemy kinds. boss kinds anchor a mission objective.
export const ENEMIES = {
  raider: {
    name: "Raider", glyph: "r", color: "#c0453e",
    hp: 26, atk: 9, def: 5, res: 2, spd: 6, mov: 5, range: [1, 1],
    weapon: "Notched Axe", magic: false, crit: 5,
  },
  bowman: {
    name: "Bowman", glyph: "b", color: "#a85b32",
    hp: 21, atk: 9, def: 3, res: 3, spd: 7, mov: 5, range: [2, 3],
    weapon: "Hunting Bow", magic: false, crit: 10,
  },
  hexer: {
    name: "Hexer", glyph: "h", color: "#8e3b63",
    hp: 20, atk: 11, def: 2, res: 6, spd: 6, mov: 4, range: [1, 2],
    weapon: "Grave Hex", magic: true, crit: 5,
  },
  brute: {
    name: "Brute", glyph: "B", color: "#7d2e35",
    hp: 40, atk: 12, def: 7, res: 1, spd: 3, mov: 4, range: [1, 1],
    weapon: "Millstone Maul", magic: false, crit: 0,
  },
  wraith: {
    name: "Wraith", glyph: "w", color: "#5d6f8e",
    hp: 23, atk: 10, def: 4, res: 7, spd: 10, mov: 6, range: [1, 1],
    weapon: "Cold Grasp", magic: true, crit: 20,
  },
  warlord: {
    name: "Warlord Vex", glyph: "W", color: "#571f2b",
    hp: 42, atk: 13, def: 8, res: 4, spd: 7, mov: 4, range: [1, 1],
    weapon: "Banner-Eater", magic: false, crit: 15, boss: true,
  },
  captain: {
    name: "Captain Rho", glyph: "P", color: "#93392f",
    hp: 38, atk: 12, def: 8, res: 4, spd: 6, mov: 4, range: [1, 1],
    weapon: "Rho's Cleaver", magic: false, crit: 10, boss: true,
  },
};

// Hero names for the player's company, one per class slot.
export const HERO_NAMES = {
  knight: "Ser Branna",
  archer: "Wren",
  mage: "Odile",
  cleric: "Sister Maud",
  cavalier: "Tamsin",
  rogue: "Kit",
};

// Three campaign missions. Map rows are ROWS strings of COLS terrain codes.
// objective: rout (kill all), seize (end a turn on the fort tile), boss.
export const MISSIONS = [
  {
    id: "ford",
    name: "Mission 1 — The Ashen Ford",
    objective: "rout",
    objectiveText: "Rout the raiders: defeat every enemy.",
    turnLimit: 14,
    intro: "Raiders hold the only bridge over the Blackwater. Cross it, use the thornwood cover, and break them before dusk.",
    map: [
      "..F....W..F.",
      ".F...F.W....",
      "....F..W.F..",
      "..V....W....",
      ".RRRRRRBRRR.",
      "....F..W..F.",
      "..F....W....",
      ".F..F..W.FV.",
      "....F..W....",
    ],
    party: [
      ["knight", 1, 4], ["cavalier", 0, 5], ["archer", 1, 3],
      ["mage", 0, 3], ["cleric", 0, 4],
    ],
    foes: [
      ["raider", 8, 4], ["raider", 9, 3], ["bowman", 10, 5],
      ["hexer", 9, 6], ["raider", 8, 2], ["brute", 10, 4],
    ],
  },
  {
    id: "thornwood",
    name: "Mission 2 — Thornwood Ambush",
    objective: "seize",
    objectiveText: "Seize the Banner Fort (end a unit's move on it) within the turn limit.",
    turnLimit: 12,
    intro: "Captain Rho's company dug into the old banner fort. The thornwood hides bowmen — advance under cover and take the fort.",
    map: [
      "FFF..F...F..",
      "F....F.F....",
      ".FF...M..F..",
      "..F..F....V.",
      ".F.RRRRRR.T.",
      "..F..F..F...",
      ".FF...M..F..",
      "F....F......",
      "FFF..F...F..",
    ],
    party: [
      ["knight", 1, 4], ["rogue", 0, 3], ["archer", 1, 5],
      ["mage", 0, 5], ["cleric", 0, 4], ["cavalier", 1, 3],
    ],
    foes: [
      ["bowman", 5, 2], ["bowman", 6, 6], ["raider", 7, 4],
      ["hexer", 8, 3], ["wraith", 7, 6], ["raider", 9, 5],
      ["captain", 10, 4], ["brute", 9, 3],
    ],
  },
  {
    id: "throne",
    name: "Mission 3 — The Cinder Throne",
    objective: "boss",
    objectiveText: "Defeat Warlord Vex on the Cinder Throne.",
    turnLimit: 16,
    intro: "Vex waits on the throne that burned the vale, ringed by wraiths and peaks. Bring every trick the company has learned.",
    map: [
      "..M...W...M.",
      ".F..M.W..F..",
      "....F.W.F...",
      ".V...FB....S",
      "..F..FBM..F.",
      ".F...FB.....",
      "....F.W.FV..",
      ".F..M.W..F..",
      "..M...W...M.",
    ],
    party: [
      ["knight", 1, 4], ["cavalier", 0, 5], ["archer", 1, 3],
      ["mage", 0, 3], ["cleric", 0, 4], ["rogue", 1, 5],
    ],
    foes: [
      ["raider", 7, 3], ["bowman", 8, 6], ["hexer", 9, 2],
      ["wraith", 8, 4], ["brute", 9, 5],
      ["bowman", 10, 6], ["warlord", 11, 3],
    ],
  },
];

export const HOW_TO = [
  "Click a blue unit (or Tab to cycle, arrows/WASD + Enter) to see its move range in blue and weapon range in red.",
  "Click a blue tile to move. Click a red-outlined enemy to preview damage, hit% and counter — click again (or press F) to strike.",
  "Every class has a skill (button or Q) on a cooldown: Bulwark, Pinning Volley, Ember Nova, Mend, Cinder Charge, Shadowstep.",
  "Terrain matters: thornwood and peaks give DEF and avoid, forts and villages heal, Blackwater cannot be crossed except by bridge.",
  "Speed 4+ higher than your foe strikes twice. End the turn with the button or E; the enemy then moves as one force.",
];
