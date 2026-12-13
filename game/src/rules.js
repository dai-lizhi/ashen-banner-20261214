// Ashen Banner — pure tactics rules: movement flood-fill, weapon ranges,
// combat forecasts and resolution. No DOM here; state.js owns the battle
// and main.js owns input, so these functions can be unit-tested headlessly.

import { COLS, ROWS, TERRAIN } from "./data.js";

export const key = (x, y) => x + "," + y;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function terrainAt(state, x, y) {
  return TERRAIN[state.map[y][x]] || TERRAIN["."];
}

// Effective movement points: pinning (archer volley) halves them.
export function movePoints(unit) {
  return unit.pinned > 0 ? Math.ceil(unit.mov / 2) : unit.mov;
}

// Dijkstra over terrain costs. Enemies block passage entirely; allies may
// be passed through but not stopped on. Returns Map key -> {x,y,cost,path}.
export function reachableTiles(state, unit) {
  const budget = movePoints(unit);
  const occupied = new Map();
  for (const u of state.units) if (u.hp > 0 && u !== unit) occupied.set(key(u.x, u.y), u);
  const best = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] };
  best.set(key(unit.x, unit.y), start);
  const queue = [start];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    if (best.get(key(cur.x, cur.y)).cost < cur.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!inBounds(nx, ny)) continue;
      const step = terrainAt(state, nx, ny).cost;
      if (!isFinite(step)) continue;
      if (unit.cls === "cavalier" && state.map[ny][nx] === "M") continue;
      const occ = occupied.get(key(nx, ny));
      if (occ && occ.side !== unit.side) continue;
      const cost = cur.cost + step;
      if (cost > budget) continue;
      const prev = best.get(key(nx, ny));
      if (prev && prev.cost <= cost) continue;
      const node = { x: nx, y: ny, cost, path: [...cur.path, { x: nx, y: ny }] };
      best.set(key(nx, ny), node);
      queue.push(node);
    }
  }
  // Cannot end on an occupied tile (ally or foe); the start tile stays.
  for (const [k, node] of [...best]) {
    if (occupied.has(k)) best.delete(k);
    else if (node.cost === 0 && !(node.x === unit.x && node.y === unit.y)) best.delete(k);
  }
  return best;
}

// Every tile the unit could attack from any tile it can reach this turn
// (the red danger/threat overlay), plus tiles attackable right now.
export function attackTilesFrom(state, unit, fromTiles) {
  const out = new Set();
  const [lo, hi] = unit.range;
  for (const t of fromTiles) {
    for (let dx = -hi; dx <= hi; dx++) {
      for (let dy = -hi; dy <= hi; dy++) {
        const d = Math.abs(dx) + Math.abs(dy);
        if (d < lo || d > hi) continue;
        const x = t.x + dx, y = t.y + dy;
        if (inBounds(x, y)) out.add(key(x, y));
      }
    }
  }
  return out;
}

export function targetsInRange(state, unit, at = unit, range = unit.range) {
  return state.units.filter(
    (u) => u.hp > 0 && u.side !== unit.side &&
      dist(at, u) >= range[0] && dist(at, u) <= range[1],
  );
}

export function alliesInRange(state, unit, at = unit, range = [1, 3]) {
  return state.units.filter(
    (u) => u.hp > 0 && u.side === unit.side && u !== unit &&
      dist(at, u) >= range[0] && dist(at, u) <= range[1],
  );
}

// One strike's numbers. Terrain defence, bulwark stance, charge bonus and
// the weapon triangle of magic-vs-armour all fold in here, so the forecast
// panel and the real resolution can never disagree.
export function strikeForecast(state, attacker, defender, opts = {}) {
  const ground = terrainAt(state, defender.x, defender.y);
  const guard = defender.bulwark > 0 ? 6 : 0;
  const armour = attacker.magic ? defender.res + ground.res : defender.def + ground.def;
  let dmg = attacker.atk + (opts.bonusDmg || 0) - armour - guard;
  dmg = Math.max(0, dmg);
  let hit = 88 + attacker.spd * 2 - defender.spd * 2 - ground.avoid + (opts.bonusHit || 0);
  if (state.map[attacker.y][attacker.x] === "M") hit += 10; // high ground
  hit = Math.max(5, Math.min(100, hit));
  const crit = Math.max(0, Math.min(60, attacker.crit + (state.map[attacker.y][attacker.x] === "F" ? 10 : 0)));
  return { dmg, hit, crit, ground: ground.name };
}

// Full exchange: attacker strikes, defender counters if able, and a unit
// 4+ speed faster strikes a second time. Returns the ordered strike list
// the forecast panel renders verbatim.
export function combatForecast(state, attacker, defender, opts = {}) {
  const strikes = [];
  const a = strikeForecast(state, attacker, defender, opts);
  strikes.push({ who: attacker, target: defender, ...a });
  const d = dist(attacker, defender);
  const canCounter = d >= defender.range[0] && d <= defender.range[1];
  let counter = null;
  if (canCounter) {
    counter = strikeForecast(state, defender, attacker);
    strikes.push({ who: defender, target: attacker, ...counter, isCounter: true });
  }
  let followUp = null;
  if (attacker.spd - defender.spd >= 4) {
    followUp = { ...a };
    strikes.push({ who: attacker, target: defender, ...followUp, isFollowUp: true });
  } else if (canCounter && defender.spd - attacker.spd >= 4) {
    const c2 = strikeForecast(state, defender, attacker);
    strikes.push({ who: defender, target: attacker, ...c2, isCounter: true, isFollowUp: true });
  }
  const expected = (s) => (s.dmg * s.hit) / 100 + (s.dmg * 2 * s.crit * s.hit) / 10000;
  return {
    strikes,
    attacker: a,
    counter,
    followUp,
    expectedDamage: strikes.filter((s) => s.who === attacker).reduce((n, s) => n + expected(s), 0),
    expectedTaken: strikes.filter((s) => s.who === defender).reduce((n, s) => n + expected(s), 0),
    lethal: a.dmg >= defender.hp || (followUp && a.dmg * 2 >= defender.hp),
  };
}

// Resolve a forecast into events main.js animates: [{type:'hit'|'miss'|
// 'crit'|'death', attacker, defender, dmg}]. Mutates hp only.
export function resolveCombat(state, attacker, defender, rng, opts = {}) {
  const fc = combatForecast(state, attacker, defender, opts);
  const events = [];
  for (const s of fc.strikes) {
    if (s.who.hp <= 0 || s.target.hp <= 0) continue;
    const roll = rng() * 100;
    if (roll >= s.hit) {
      events.push({ type: "miss", attacker: s.who, defender: s.target, dmg: 0, why: groundWhy(state, s.target) });
      continue;
    }
    const isCrit = rng() * 100 < s.crit;
    const dmg = isCrit ? s.dmg * 3 : s.dmg;
    s.target.hp = Math.max(0, s.target.hp - dmg);
    events.push({ type: isCrit ? "crit" : "hit", attacker: s.who, defender: s.target, dmg });
    if (s.target.hp <= 0) events.push({ type: "death", attacker: s.who, defender: s.target, dmg: 0 });
  }
  return events;
}

function groundWhy(state, defender) {
  const code = state.map[defender.y][defender.x];
  if (code === "F") return "lost in the thornwood";
  if (code === "M") return "the peak turned the blow";
  if (code === "T" || code === "S") return "the fort walls held";
  return "sidestepped";
}

// Ember Nova: centre takes a magic strike, neighbours half (rounded up),
// friendly fire included — positioning is the whole point of the skill.
export function novaForecast(state, mage, cx, cy) {
  const hits = [];
  for (const u of state.units) {
    if (u.hp <= 0 || u === mage) continue;
    const d = Math.abs(u.x - cx) + Math.abs(u.y - cy);
    if (d > 1) continue;
    const s = strikeForecast(state, mage, u);
    hits.push({ unit: u, dmg: d === 0 ? s.dmg : Math.ceil(s.dmg / 2), centre: d === 0 });
  }
  return hits;
}

export function checkEnd(state) {
  const party = state.units.filter((u) => u.side === "player" && u.hp > 0);
  const foes = state.units.filter((u) => u.side === "enemy" && u.hp > 0);
  if (!party.length) return { over: true, won: false, reason: "The company has fallen. The banner burns." };
  const m = state.mission;
  if (m.objective === "rout" && !foes.length)
    return { over: true, won: true, reason: "Every raider is routed. The ford is yours." };
  if (m.objective === "boss" && !foes.some((u) => u.boss))
    return { over: true, won: true, reason: "Warlord Vex falls from the Cinder Throne. The vale is free." };
  if (m.objective === "seize") {
    const fort = findTile(state, "T");
    if (fort && party.some((u) => u.x === fort.x && u.y === fort.y))
      return { over: true, won: true, reason: "The banner flies over the fort again." };
  }
  if (state.turn > m.turnLimit)
    return { over: true, won: false, reason: "Dusk falls and the enemy slips away. The moment is lost." };
  return { over: false };
}

export function findTile(state, code) {
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++)
      if (state.map[y][x] === code) return { x, y };
  return null;
}
