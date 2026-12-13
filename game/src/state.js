// Ashen Banner — battle state: builds units from a mission table, tracks
// phase/turn/log, and applies end-of-turn upkeep (terrain healing, cooldown
// and status ticking). Rendering and input live elsewhere.

import { CLASSES, ENEMIES, HERO_NAMES, MISSIONS } from "./data.js";
import { terrainAt, checkEnd } from "./rules.js";
import { makeRng } from "./rng.js";

let nextId = 1;

function makeUnit(kind, side, x, y) {
  const table = side === "player" ? CLASSES[kind] : ENEMIES[kind];
  return {
    id: nextId++,
    cls: kind,
    side,
    name: side === "player" ? HERO_NAMES[kind] : table.name,
    className: table.name,
    title: table.title || table.weapon,
    glyph: table.glyph,
    color: table.color,
    weapon: table.weapon,
    magic: !!table.magic,
    boss: !!table.boss,
    x, y,
    hp: table.hp, maxHp: table.hp,
    atk: table.atk, def: table.def, res: table.res,
    spd: table.spd, mov: table.mov, range: [...table.range],
    crit: table.crit,
    skill: table.skill || null,
    skillCd: 0,
    acted: false, moved: false,
    pinned: 0, bulwark: 0,
    movedTiles: 0,
    flash: 0, // render-only hit flash timer
  };
}

export function newBattle(missionIndex, seed = 7) {
  const mission = MISSIONS[missionIndex];
  nextId = 1;
  const units = [
    ...mission.party.map(([cls, x, y]) => makeUnit(cls, "player", x, y)),
    ...mission.foes.map(([cls, x, y]) => makeUnit(cls, "enemy", x, y)),
  ];
  return {
    missionIndex,
    mission,
    map: mission.map,
    units,
    turn: 1,
    phase: "player", // player | enemy | over
    selected: null,
    cursor: { x: mission.party[0][1], y: mission.party[0][2] },
    log: [`${mission.name}. ${mission.objectiveText}`],
    rng: makeRng(seed * 7919 + missionIndex * 104729 + 13),
    seed,
    result: null,
    kills: 0,
    losses: 0,
  };
}

export function living(state, side) {
  return state.units.filter((u) => u.hp > 0 && (!side || u.side === side));
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Initiative strip for the turn-order panel: fastest first, players win
// ties, spent units sink to the end of their side's block.
export function turnOrder(state) {
  return [...living(state)].sort((a, b) => {
    if (a.acted !== b.acted) return a.acted ? 1 : -1;
    return b.spd - a.spd || (a.side === b.side ? a.id - b.id : a.side === "player" ? -1 : 1);
  });
}

export function pushLog(state, line) {
  state.log.unshift(line);
  if (state.log.length > 40) state.log.length = 40;
}

// Start-of-phase upkeep for one side: refresh actions, tick statuses and
// cooldowns, heal units standing on forts/villages/thrones.
export function beginPhase(state, side) {
  for (const u of living(state, side)) {
    u.acted = false;
    u.moved = false;
    u.movedTiles = 0;
    if (u.skillCd > 0) u.skillCd--;
    if (u.pinned > 0) u.pinned--;
    if (u.bulwark > 0) u.bulwark--;
    const heal = terrainAt(state, u.x, u.y).heal;
    if (heal && u.hp < u.maxHp) {
      u.hp = Math.min(u.maxHp, u.hp + heal);
      pushLog(state, `${u.name} recovers ${heal} HP on the ${terrainAt(state, u.x, u.y).name}.`);
    }
  }
}

export function settle(state) {
  const end = checkEnd(state);
  if (end.over && state.phase !== "over") {
    state.phase = "over";
    state.result = end;
    pushLog(state, end.reason);
  }
  return end;
}

// Campaign progress in localStorage, guarded for sandboxed hosts.
export function loadProgress() {
  try {
    return Math.max(0, Math.min(MISSIONS.length, parseInt(localStorage.getItem("ashen-banner-progress") || "0", 10) || 0));
  } catch {
    return 0;
  }
}

export function saveProgress(cleared) {
  try {
    localStorage.setItem("ashen-banner-progress", String(cleared));
  } catch { /* private mode: progress simply does not persist */ }
}
