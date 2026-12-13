// Ashen Banner — enemy AI. Each foe scores every tile it can reach against
// every hero it could strike from there: expected damage dealt, kills,
// focus fire on the wounded, terrain cover, and the counter it would eat.
// Bosses guard their throne/fort instead of chasing across the map.

import { reachableTiles, targetsInRange, combatForecast, terrainAt, dist } from "./rules.js";
import { living } from "./state.js";

function tileScore(state, unit, tile, heroes) {
  const ground = terrainAt(state, tile.x, tile.y);
  let score = ground.def * 1.6 + ground.avoid * 0.05 + ground.heal * 1.2;
  const nearest = Math.min(...heroes.map((h) => dist(tile, h)));
  // Archers and hexers keep their distance; melee closes in.
  if (unit.range[0] >= 2) score -= Math.max(0, 3 - nearest) * 4;
  else score -= nearest * 1.1;
  if (unit.boss) score -= dist(tile, unit.home) * 6; // hold the throne
  return score;
}

export function chooseEnemyAction(state, unit) {
  const heroes = living(state, "player");
  if (!heroes.length) return { unit, path: null, target: null };
  const reach = reachableTiles(state, unit);
  let best = null;

  for (const tile of reach.values()) {
    const at = { x: tile.x, y: tile.y };
    const base = tileScore(state, unit, tile, heroes) - tile.cost * 0.05;
    const targets = targetsInRange(state, unit, at);
    if (!targets.length) {
      if (!best || base > best.score) best = { unit, path: tile.path, target: null, score: base, at };
      continue;
    }
    for (const target of targets) {
      // Forecast from the candidate tile without mutating the real unit.
      const ghost = { ...unit, x: tile.x, y: tile.y };
      const fc = combatForecast(state, ghost, target);
      let score = base + fc.expectedDamage * 3 - fc.expectedTaken * 2.2;
      if (fc.lethal) score += 40;                       // secure the kill
      score += (1 - target.hp / target.maxHp) * 10;     // focus the wounded
      if (target.cls === "cleric") score += 9;          // silence the healer
      if (target.cls === "mage" || target.cls === "archer") score += 5;
      if (fc.expectedTaken >= unit.hp) score -= 25;     // do not suicide
      if (!best || score > best.score) best = { unit, path: tile.path, target, score, at };
    }
  }
  return best || { unit, path: null, target: null, score: -Infinity, at: { x: unit.x, y: unit.y } };
}

// Wraiths slip through the thornwood: they ignore its extra move cost by
// planning with a virtual +2 movement (still bound by the same flood-fill).
export function planEnemyPhase(state) {
  return living(state, "enemy")
    .sort((a, b) => (b.boss - a.boss) || b.spd - a.spd)
    .map((u) => u.id);
}
