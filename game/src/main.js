// Ashen Banner — entry point: screens (menu / battle / result), mouse and
// keyboard input, the player turn state machine (select → move → forecast →
// strike / skill / wait), animated enemy phase, and screenshot presets.
// Rules live in rules.js, enemy brains in ai.js, painting in render.js.

import { MISSIONS, HOW_TO, CLASSES, TERRAIN } from "./data.js";
import {
  reachableTiles, attackTilesFrom, targetsInRange, alliesInRange,
  combatForecast, resolveCombat, novaForecast, terrainAt, dist, key,
} from "./rules.js";
import { newBattle, living, unitAt, turnOrder, pushLog, beginPhase, settle, loadProgress, saveProgress } from "./state.js";
import { chooseEnemyAction, planEnemyPhase } from "./ai.js";
import { drawBoard, TILE, BOARD_W, BOARD_H } from "./render.js";
import { sfx, setMuted, isMuted } from "./sounds.js";
import { applyShot } from "./shots.js";

const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
const seed = parseInt(params.get("seed") || "7", 10) || 7;

let screen = "menu"; // menu | battle | result
let state = null;
let reach = null;          // Map of tiles the selected unit can move to
let threat = null;         // Set of tiles it could attack after moving
let dangerZone = false;    // show every enemy's threat instead
let mode = "idle";         // idle | moved | skill | forecast
let forecast = null;       // {attacker, defender, opts, skillId}
let novaTarget = null;     // {x, y} pending Ember Nova tile
let hover = null;
let preMove = null;        // {x, y} for undo before acting
let busy = false;          // animation / enemy phase lock
let bannerTimer = 0;
const offsets = new Map(); // unitId -> {x, y} pixel offset while animating
let floaters = [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ---------------------------------------------------------------- menu ---
function showMenu() {
  screen = "menu";
  state = null;
  const cleared = loadProgress();
  app.innerHTML = `
    <header class="top"><h1>⚑ ASHEN BANNER</h1>
      <span class="tag">a turn-based tactics campaign in three missions</span>
      <span class="spacer"></span>
      <button class="ghost" id="mute-btn">${isMuted() ? "🔇 Sound off" : "🔊 Sound on"}</button>
    </header>
    <div class="screen">
      <h2>Raise the Banner</h2>
      <p class="sub">Six heroes. Three maps that end. Terrain, range and turn order decide who walks home.</p>
      <div class="mission-cards">
        ${MISSIONS.map((m, i) => `
          <button class="mission-card" data-mission="${i}">
            ${i < cleared ? '<div class="done">✓ CLEARED</div>' : ""}
            <h4>${esc(m.name)}</h4>
            <p>${esc(m.intro)}</p>
            <p class="obj">⚑ ${esc(m.objectiveText)}<br>Turn limit ${m.turnLimit} · ${m.party.length} heroes vs ${m.foes.length} foes</p>
          </button>`).join("")}
      </div>
      <ul class="howto">${HOW_TO.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
      <p class="keys" style="margin-top:14px"><b>Mouse</b> select / move / strike · <b>Tab</b> next hero ·
        <b>Arrows/WASD + Enter</b> keyboard play · <b>Q</b> skill · <b>F</b> confirm strike ·
        <b>G</b> danger zone · <b>E</b> end turn · <b>Esc</b> cancel / undo move · <b>M</b> mute</p>
    </div>
    <footer class="foot">Original game — every name, map, sprite and sound drawn or synthesized in code. No network, no assets.</footer>`;
  app.querySelectorAll("[data-mission]").forEach((el) =>
    el.addEventListener("click", () => { sfx.horn(); startMission(parseInt(el.dataset.mission, 10)); }));
  document.getElementById("mute-btn").addEventListener("click", toggleMute);
}

function toggleMute() {
  setMuted(!isMuted());
  if (screen === "menu") showMenu(); else updateSide();
}

// -------------------------------------------------------------- battle ---
function startMission(index) {
  screen = "battle";
  state = newBattle(index, seed);
  for (const u of state.units) u.home = { x: u.x, y: u.y };
  reach = threat = forecast = novaTarget = preMove = null;
  mode = "idle";
  busy = false;
  floaters = [];
  dangerZone = false;
  app.innerHTML = `
    <header class="top"><h1>⚑ ASHEN BANNER</h1>
      <span class="tag">${esc(state.mission.name)}</span>
      <span class="spacer"></span>
      <button class="ghost" id="danger-btn">☠ Danger zone (G)</button>
      <button class="ghost" id="mute-btn">${isMuted() ? "🔇" : "🔊"}</button>
      <button class="ghost" id="menu-btn">☰ Missions</button>
    </header>
    <div class="layout">
      <div class="board-wrap">
        <canvas id="board" width="${BOARD_W}" height="${BOARD_H}"></canvas>
        <div class="phase-banner" id="banner"></div>
      </div>
      <div class="side" id="side"></div>
    </div>
    <footer class="foot">Blue tiles: move range · red wash: weapon range after moving · gold: skill area · ⚑ fort/village/throne heal each turn</footer>`;
  const canvas = document.getElementById("board");
  canvas.addEventListener("mousemove", onHover);
  canvas.addEventListener("click", onCanvasClick);
  document.getElementById("menu-btn").addEventListener("click", showMenu);
  document.getElementById("mute-btn").addEventListener("click", toggleMute);
  document.getElementById("danger-btn").addEventListener("click", () => { dangerZone = !dangerZone; sfx.select(); });
  selectUnit(living(state, "player")[0], true);
  showBanner("YOUR TURN", false);
  updateSide();
}

function showBanner(text, enemy) {
  const el = document.getElementById("banner");
  if (!el) return;
  el.textContent = text;
  el.className = "phase-banner show" + (enemy ? " enemy" : "");
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { el.className = "phase-banner"; }, 1150);
}

function selectUnit(unit, silent = false) {
  if (!unit || unit.hp <= 0) return;
  state.selected = unit;
  state.cursor = { x: unit.x, y: unit.y };
  forecast = null;
  novaTarget = null;
  preMove = null;
  if (unit.side === "player" && !unit.acted && state.phase === "player") {
    reach = unit.moved ? new Map([[key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [{ x: unit.x, y: unit.y }] }]])
                       : reachableTiles(state, unit);
    threat = attackTilesFrom(state, unit, [...reach.values()]);
    mode = unit.moved ? "moved" : "idle";
  } else {
    reach = threat = null;
    mode = "idle";
  }
  if (!silent) sfx.select();
  updateSide();
}

function clearSelection() {
  state.selected = null;
  reach = threat = forecast = novaTarget = preMove = null;
  mode = "idle";
  updateSide();
}

function currentTargets() {
  const u = state?.selected;
  if (!u || u.side !== "player" || u.acted || state.phase !== "player") return [];
  if (mode === "skill" && u.skill?.id === "volley") return targetsInRange(state, u, u, [2, 4]);
  if (mode === "skill" && u.skill?.id === "mend") return alliesInRange(state, u, u, [1, 3]).filter((a) => a.hp < a.maxHp);
  return targetsInRange(state, u);
}

function skillTiles() {
  const u = state?.selected;
  if (!u || mode !== "skill") return null;
  const tiles = [];
  if (u.skill.id === "nova") {
    for (let x = 0; x < 12; x++) for (let y = 0; y < 9; y++)
      if (dist(u, { x, y }) >= 1 && dist(u, { x, y }) <= 2) tiles.push({ x, y });
  } else if (u.skill.id === "shadowstep") {
    for (let x = 0; x < 12; x++) for (let y = 0; y < 9; y++) {
      const d = dist(u, { x, y });
      if (d >= 1 && d <= 4 && isFinite(terrainAt(state, x, y).cost) && !unitAt(state, x, y)) tiles.push({ x, y });
    }
  }
  return tiles.length ? tiles : null;
}

function dangerTiles() {
  const out = new Set();
  for (const foe of living(state, "enemy")) {
    const r = reachableTiles(state, foe);
    for (const k of attackTilesFrom(state, foe, [...r.values()])) out.add(k);
  }
  return out;
}

// ------------------------------------------------------------ side UI ----
function unitCard(u) {
  if (!u) return `<div class="panel unit-card"><h3>Unit</h3><p class="objective">Select a hero to see move range, weapon range and skill.</p></div>`;
  const ground = terrainAt(state, u.x, u.y);
  const frac = Math.round((u.hp / u.maxHp) * 100);
  const skill = u.skill
    ? `<div class="skill-line">✦ <b>${esc(u.skill.name)}</b> ${u.skillCd > 0 ? `(ready in ${u.skillCd})` : "(ready — Q)"} — ${esc(u.skill.desc)}</div>`
    : "";
  const status = [u.pinned > 0 ? "⚓ pinned" : "", u.bulwark > 0 ? "🛡 bulwark" : "", u.acted ? "spent" : ""].filter(Boolean).join(" · ");
  return `<div class="panel unit-card">
    <div class="name" style="color:${u.color}">${esc(u.name)} <span class="cls">${esc(u.className)} · ${esc(u.title)}</span></div>
    <div class="hpbar ${frac <= 30 ? "low" : ""}"><div style="width:${frac}%"></div></div>
    <div class="objective">HP <b>${u.hp}/${u.maxHp}</b>${status ? " · " + status : ""}</div>
    <div class="stat-grid">
      <span>MOV <b>${u.mov}</b></span><span>RNG <b>${u.range[0]}-${u.range[1]}</b></span>
      <span>ATK <b>${u.atk}</b></span><span>SPD <b>${u.spd}</b></span>
      <span>DEF <b>${u.def}</b></span><span>RES <b>${u.res}</b></span>
      <span>CRIT <b>${u.crit}%</b></span><span>${u.magic ? "MAGIC" : "STEEL"}</span>
    </div>
    <div class="weapon-line">⚔ ${esc(u.weapon)}</div>
    ${skill}
    <div class="terrain-line">⛰ ${esc(ground.name)}${ground.def ? ` · +${ground.def} DEF` : ""}${ground.avoid ? ` · +${ground.avoid} avoid` : ""}${ground.heal ? ` · heals ${ground.heal}/turn` : ""}</div>
  </div>`;
}

function forecastPanel() {
  if (novaTarget && state.selected) {
    const hits = novaForecast(state, state.selected, novaTarget.x, novaTarget.y);
    const rows = hits.length
      ? hits.map((h) => `<tr><td>${esc(h.unit.name)}${h.centre ? " (centre)" : ""}</td><td>${h.dmg} dmg</td></tr>`).join("")
      : `<tr><td>No one in the blast</td><td>—</td></tr>`;
    return `<div class="panel forecast"><h3>✦ Ember Nova preview</h3>
      <table>${rows}</table>
      <div class="hint">Click the gold tile again (or F) to detonate. Friendly fire is real.</div></div>`;
  }
  if (!forecast) return "";
  const { attacker, defender, opts } = forecast;
  const fc = combatForecast(state, attacker, defender, opts);
  const line = (label, s) => s
    ? `<tr><td>${label}</td><td>${s.dmg} dmg</td><td>${s.hit}% hit</td><td>${s.crit}% crit</td></tr>` : "";
  const counter = fc.counter
    ? line(`Counter — ${defender.name}`, fc.counter)
    : `<tr><td>Counter</td><td colspan="3">cannot reach</td></tr>`;
  return `<div class="panel forecast"><h3>⚔ Damage preview</h3>
    <div class="vs"><span>${esc(attacker.name)} ${attacker.hp}HP</span><span>→</span><span>${esc(defender.name)} ${defender.hp}HP</span></div>
    <table>
      <tr><th></th><th>Dmg</th><th>Hit</th><th>Crit</th></tr>
      ${line(attacker.weapon, fc.attacker)}
      ${counter}
      ${fc.followUp ? line("Follow-up (SPD +4)", fc.followUp) : ""}
    </table>
    ${fc.lethal ? `<div class="lethal">☠ This can kill ${esc(defender.name)}.</div>` : ""}
    <div class="hint">On ${esc(terrainAt(state, defender.x, defender.y).name)}. Click the target again (or F) to strike, Esc to step back.</div>
  </div>`;
}

function updateSide() {
  const side = document.getElementById("side");
  if (!side || !state) return;
  const heroes = living(state, "player").length;
  const foes = living(state, "enemy").length;
  const order = turnOrder(state).map((u) => `
    <span class="order-chip ${u.side} ${u.acted ? "acted" : ""} ${state.selected === u ? "current" : ""}">
      <span class="dot">${esc(u.glyph)}</span>${esc(u.name)} <span class="hp">${u.hp}♥</span>
    </span>`).join("");
  const sel = state.selected;
  const canAct = sel && sel.side === "player" && !sel.acted && state.phase === "player" && !busy;
  const skillReady = canAct && sel.skill && sel.skillCd <= 0;
  side.innerHTML = `
    <div class="panel">
      <div class="mission-line">${esc(state.mission.name)}</div>
      <div class="objective">⚑ ${esc(state.mission.objectiveText)}</div>
      <div class="turn-line">
        <span class="turn-pill ${state.phase === "enemy" ? "enemy" : ""}">${state.phase === "enemy" ? "ENEMY PHASE" : state.phase === "over" ? "BATTLE OVER" : "PLAYER PHASE"}</span>
        <span class="turn-count">Turn <b>${Math.min(state.turn, state.mission.turnLimit)}/${state.mission.turnLimit}</b> · Heroes ${heroes} · Foes ${foes}</span>
      </div>
    </div>
    <div class="panel"><h3>Turn order — fastest first</h3><div class="order-strip">${order}</div></div>
    ${forecastPanel()}
    ${unitCard(hoverUnit() || sel)}
    <div class="actions">
      <button id="skill-btn" ${skillReady ? "" : "disabled"}>✦ ${sel?.skill ? esc(sel.skill.name) : "Skill"} (Q)</button>
      <button id="wait-btn" ${canAct ? "" : "disabled"}>⏸ Wait</button>
      <button id="end-btn" class="primary" ${state.phase === "player" && !busy ? "" : "disabled"}>End Turn ▶ (E)</button>
    </div>
    <div class="panel"><h3>Battle log</h3><div class="log">${state.log.slice(0, 6).map((l) => `<div>${esc(l)}</div>`).join("")}</div></div>
    <div class="keys"><b>Click</b> hero → blue tile moves → red foe previews → click again strikes.
      <b>Tab</b> next hero · <b>Q</b> skill · <b>G</b> danger zone · <b>Esc</b> undo/cancel</div>`;
  document.getElementById("skill-btn")?.addEventListener("click", useSkillButton);
  document.getElementById("wait-btn")?.addEventListener("click", () => { if (canAct) finishUnit(sel); });
  document.getElementById("end-btn")?.addEventListener("click", () => { if (!busy) enemyPhase(); });
  const muteBtn = document.getElementById("mute-btn");
  if (muteBtn) muteBtn.textContent = isMuted() ? "🔇" : "🔊";
}

function hoverUnit() {
  return hover && state ? unitAt(state, hover.x, hover.y) : null;
}

// --------------------------------------------------------------- input ---
function canvasTile(ev) {
  const rect = ev.currentTarget.getBoundingClientRect();
  const x = Math.floor(((ev.clientX - rect.left) / rect.width) * 12);
  const y = Math.floor(((ev.clientY - rect.top) / rect.height) * 9);
  return { x: Math.max(0, Math.min(11, x)), y: Math.max(0, Math.min(8, y)) };
}

function onHover(ev) {
  hover = canvasTile(ev);
  if (state && !busy) state.cursor = { ...hover };
  updateSide();
}

function onCanvasClick(ev) {
  const t = canvasTile(ev);
  handleTile(t.x, t.y);
}

async function handleTile(x, y) {
  if (screen !== "battle" || busy || !state || state.phase !== "player") return;
  state.cursor = { x, y };
  const clicked = unitAt(state, x, y);
  const sel = state.selected;

  // Confirm a pending forecast / nova by clicking the same target again.
  if (forecast && clicked === forecast.defender) return confirmForecast();
  if (novaTarget && novaTarget.x === x && novaTarget.y === y) return confirmNova();

  if (sel && sel.side === "player" && !sel.acted) {
    if (mode === "skill") return skillTileClicked(x, y, clicked);
    // Strike an enemy in weapon range from here.
    if (clicked && clicked.side === "enemy" && currentTargets().includes(clicked)) {
      forecast = { attacker: sel, defender: clicked, opts: {} };
      mode = "forecast";
      sfx.select();
      return updateSide();
    }
    // Move along the blue range.
    if (!sel.moved && reach?.has(key(x, y)) && !(x === sel.x && y === sel.y)) {
      return moveSelectedTo(reach.get(key(x, y)));
    }
    if (clicked === sel && sel.moved) return finishUnit(sel); // click self = wait
  }
  if (clicked) return selectUnit(clicked);
  clearSelection();
}

async function moveSelectedTo(node) {
  const unit = state.selected;
  preMove = { x: unit.x, y: unit.y };
  busy = true;
  updateSide();
  await animatePath(unit, node.path);
  unit.moved = true;
  unit.movedTiles = node.path.length - 1;
  busy = false;
  sfx.move();
  pushLog(state, `${unit.name} moves to the ${terrainAt(state, unit.x, unit.y).name}.`);
  if (settle(state).over) return showResult();
  selectUnitKeep(unit);
}

function selectUnitKeep(unit) {
  // Like selectUnit but keeps preMove so Esc can still undo the move.
  const keep = preMove;
  selectUnit(unit, true);
  preMove = keep;
  mode = "moved";
  updateSide();
}

async function animatePath(unit, path) {
  if (!path || path.length < 2) { if (path?.[0]) { unit.x = path[0].x; unit.y = path[0].y; } return; }
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1], to = path[i];
    unit.x = to.x; unit.y = to.y;
    const steps = 7;
    for (let s = 0; s <= steps; s++) {
      offsets.set(unit.id, { x: (from.x - to.x) * TILE * (1 - s / steps), y: (from.y - to.y) * TILE * (1 - s / steps) });
      await sleep(16);
    }
    offsets.delete(unit.id);
  }
}

function finishUnit(unit) {
  unit.acted = true;
  forecast = null;
  novaTarget = null;
  preMove = null;
  pushLog(state, `${unit.name} waits.`);
  const next = living(state, "player").find((u) => !u.acted);
  if (next) selectUnit(next, true); else { clearSelection(); }
  updateSide();
}

// --------------------------------------------------------------- skills --
function useSkillButton() {
  const u = state?.selected;
  if (!u || u.side !== "player" || u.acted || !u.skill || u.skillCd > 0 || busy) return;
  const id = u.skill.id;
  if (id === "bulwark") {
    u.bulwark = 2;
    u.hp = Math.min(u.maxHp, u.hp + 4);
    u.skillCd = u.skill.cd;
    addFloater(u, "+4 🛡", "#8fe07f");
    sfx.heal();
    pushLog(state, `${u.name} raises Bulwark (+6 DEF/RES, +4 HP).`);
    return finishUnit(u);
  }
  if (id === "charge" && u.movedTiles < 4) {
    sfx.error();
    pushLog(state, `Cinder Charge needs a run-up of 4+ tiles (moved ${u.movedTiles}). Move first, then charge.`);
    return updateSide();
  }
  mode = "skill";
  forecast = null;
  novaTarget = null;
  sfx.select();
  pushLog(state, `${u.name} prepares ${u.skill.name} — ${u.skill.desc}`);
  updateSide();
}

async function skillTileClicked(x, y, clicked) {
  const u = state.selected;
  const id = u.skill.id;
  if (id === "volley" || id === "charge") {
    const range = id === "volley" ? [2, 4] : [1, 1];
    if (clicked && clicked.side === "enemy" && dist(u, clicked) >= range[0] && dist(u, clicked) <= range[1]) {
      forecast = {
        attacker: u, defender: clicked, skillId: id,
        opts: id === "charge" ? { bonusDmg: 5, bonusHit: 20 } : {},
      };
      mode = "forecast";
      return updateSide();
    }
  } else if (id === "mend") {
    if (clicked && clicked.side === "player" && clicked !== u && dist(u, clicked) <= 3 && clicked.hp < clicked.maxHp) {
      clicked.hp = Math.min(clicked.maxHp, clicked.hp + 14);
      u.skillCd = u.skill.cd;
      addFloater(clicked, "+14", "#8fe07f", true);
      sfx.heal();
      pushLog(state, `${u.name} mends ${clicked.name} for 14 HP.`);
      return finishUnit(u);
    }
  } else if (id === "nova") {
    if (dist(u, { x, y }) >= 1 && dist(u, { x, y }) <= 2) {
      novaTarget = { x, y };
      sfx.select();
      return updateSide();
    }
  } else if (id === "shadowstep") {
    if (dist(u, { x, y }) >= 1 && dist(u, { x, y }) <= 4 && isFinite(terrainAt(state, x, y).cost) && !unitAt(state, x, y)) {
      preMove = { x: u.x, y: u.y };
      addFloater(u, "💨", "#bfe3ff");
      u.x = x; u.y = y;
      u.moved = true;
      u.movedTiles = 0;
      u.skillCd = u.skill.cd;
      sfx.magic();
      pushLog(state, `${u.name} shadowsteps across the field.`);
      if (settle(state).over) return showResult();
      return selectUnitKeep(u);
    }
  }
  sfx.error();
}

// --------------------------------------------------------------- combat --
function addFloater(unit, text, color, big = false) {
  floaters.push({ x: unit.x * TILE + 32, y: unit.y * TILE + 6, text, color, big, age: 0 });
}

async function confirmForecast() {
  if (!forecast || busy) return;
  const { attacker, defender, opts, skillId } = forecast;
  forecast = null;
  busy = true;
  updateSide();
  const events = resolveCombat(state, attacker, defender, state.rng, opts);
  await animateEvents(events);
  if (skillId) {
    attacker.skillCd = attacker.skill.cd;
    if (skillId === "volley" && events.some((e) => e.attacker === attacker && e.type !== "miss") && defender.hp > 0) {
      defender.pinned = 2;
      addFloater(defender, "⚓ pinned", "#ffd94d");
      pushLog(state, `${defender.name} is pinned — movement halved.`);
    }
  }
  busy = false;
  if (settle(state).over) return showResult();
  if (attacker.side === "player") finishUnit(attacker);
}

async function confirmNova() {
  const u = state.selected;
  if (!u || !novaTarget || busy) return;
  const hits = novaForecast(state, u, novaTarget.x, novaTarget.y);
  novaTarget = null;
  busy = true;
  sfx.magic();
  updateSide();
  await sleep(220);
  for (const h of hits) {
    h.unit.hp = Math.max(0, h.unit.hp - h.dmg);
    h.unit.flash = 1;
    addFloater(h.unit, `-${h.dmg}`, h.unit.side === "enemy" ? "#ffb35c" : "#ff8a7a", h.centre);
    if (h.unit.hp <= 0) noteDeath(h.unit, u);
  }
  pushLog(state, `${u.name}'s Ember Nova scorches ${hits.length} unit${hits.length === 1 ? "" : "s"}.`);
  u.skillCd = u.skill.cd;
  await sleep(420);
  busy = false;
  if (settle(state).over) return showResult();
  finishUnit(u);
}

function noteDeath(unit, killer) {
  if (unit.side === "enemy") state.kills++; else state.losses++;
  pushLog(state, `${unit.name} falls${killer ? ` to ${killer.name}` : ""}.`);
}

async function animateEvents(events) {
  for (const e of events) {
    if (e.type === "death") {
      addFloater(e.defender, "☠", "#ff8a7a", true);
      sfx.death();
      noteDeath(e.defender, e.attacker);
      await sleep(430);
      continue;
    }
    // Lunge toward the target and back.
    const dx = Math.sign(e.defender.x - e.attacker.x) * 13;
    const dy = Math.sign(e.defender.y - e.attacker.y) * 13;
    offsets.set(e.attacker.id, { x: dx, y: dy });
    if (e.type === "miss") {
      sfx.miss();
      addFloater(e.defender, "MISS", "#cfd8e3");
      pushLog(state, `${e.attacker.name} misses ${e.defender.name} — ${e.why}.`);
    } else {
      if (e.attacker.magic) sfx.magic();
      else if (e.attacker.range[0] >= 2) sfx.bow();
      else sfx.sword();
      if (e.type === "crit") sfx.crit();
      e.defender.flash = 1;
      addFloater(e.defender, e.type === "crit" ? `CRIT -${e.dmg}` : `-${e.dmg}`,
        e.defender.side === "enemy" ? "#ffd94d" : "#ff8a7a", e.type === "crit");
      pushLog(state, `${e.attacker.name} ${e.type === "crit" ? "crits" : "hits"} ${e.defender.name} for ${e.dmg}.`);
    }
    await sleep(300);
    offsets.delete(e.attacker.id);
    await sleep(170);
  }
}

// ----------------------------------------------------------- enemy AI ----
async function enemyPhase() {
  if (!state || state.phase !== "player" || busy) return;
  state.phase = "enemy";
  clearSelection();
  busy = true;
  showBanner("ENEMY PHASE", true);
  sfx.drum();
  updateSide();
  await sleep(850);
  beginPhase(state, "enemy");
  for (const id of planEnemyPhase(state)) {
    const unit = state.units.find((u) => u.id === id);
    if (!unit || unit.hp <= 0 || state.phase === "over") continue;
    state.selected = unit;
    updateSide();
    const action = chooseEnemyAction(state, unit);
    if (action.path && action.path.length > 1) {
      await animatePath(unit, action.path);
      unit.moved = true;
      unit.movedTiles = action.path.length - 1;
      sfx.move();
      await sleep(140);
    }
    if (action.target && action.target.hp > 0 &&
        dist(unit, action.target) >= unit.range[0] && dist(unit, action.target) <= unit.range[1]) {
      const events = resolveCombat(state, unit, action.target, state.rng);
      await animateEvents(events);
    }
    unit.acted = true;
    updateSide();
    if (settle(state).over) { busy = false; return showResult(); }
    await sleep(200);
  }
  state.turn++;
  if (settle(state).over) { busy = false; return showResult(); }
  state.phase = "player";
  for (const foe of living(state, "enemy")) foe.acted = false;
  beginPhase(state, "player");
  busy = false;
  showBanner(`TURN ${state.turn}`, false);
  sfx.horn();
  pushLog(state, `Turn ${state.turn}. The banner holds.`);
  const first = living(state, "player").find((u) => !u.acted);
  if (first) selectUnit(first, true); else updateSide();
}

// --------------------------------------------------------------- result --
function showResult() {
  screen = "result";
  const won = state.result?.won;
  if (won) {
    sfx.victory();
    saveProgress(Math.max(loadProgress(), state.missionIndex + 1));
  } else sfx.defeat();
  const next = state.missionIndex + 1;
  app.innerHTML = `
    <header class="top"><h1>⚑ ASHEN BANNER</h1><span class="tag">${esc(state.mission.name)}</span></header>
    <div class="screen">
      <h2>${won ? "⚑ Victory" : "☠ Defeat"}</h2>
      <p class="result-big">${esc(state.result?.reason || "")}</p>
      <div class="result-stats">
        <span><b>${Math.min(state.turn, state.mission.turnLimit)}</b>turns</span>
        <span><b>${state.kills}</b>foes felled</span>
        <span><b>${state.losses}</b>heroes lost</span>
        <span><b>${living(state, "player").length}/${state.mission.party.length}</b>still standing</span>
      </div>
      <div class="row">
        ${won && next < MISSIONS.length ? `<button class="primary" id="next-btn">Next: ${esc(MISSIONS[next].name)} ▶</button>` : ""}
        ${won && next >= MISSIONS.length ? `<button class="primary" id="menu-btn2">🏆 Campaign complete — missions</button>` : ""}
        <button id="retry-btn">↻ Replay mission</button>
        <button class="ghost" id="menu-btn">☰ All missions</button>
      </div>
      <div class="panel" style="text-align:left;margin-top:20px"><h3>Battle log</h3>
        <div class="log" style="max-height:none">${state.log.slice(0, 10).map((l) => `<div>${esc(l)}</div>`).join("")}</div></div>
    </div>`;
  document.getElementById("next-btn")?.addEventListener("click", () => startMission(next));
  document.getElementById("menu-btn2")?.addEventListener("click", showMenu);
  document.getElementById("retry-btn").addEventListener("click", () => startMission(state.missionIndex));
  document.getElementById("menu-btn").addEventListener("click", showMenu);
}

// ------------------------------------------------------------- keyboard --
document.addEventListener("keydown", (ev) => {
  const k = ev.key.toLowerCase();
  if (k === "m") return toggleMute();
  if (screen !== "battle" || !state || busy) return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (k === "g") { dangerZone = !dangerZone; sfx.select(); return; }
  if (dirs[k]) {
    ev.preventDefault();
    state.cursor.x = Math.max(0, Math.min(11, state.cursor.x + dirs[k][0]));
    state.cursor.y = Math.max(0, Math.min(8, state.cursor.y + dirs[k][1]));
    hover = { ...state.cursor };
    return updateSide();
  }
  if (k === "enter" || k === " ") { ev.preventDefault(); return handleTile(state.cursor.x, state.cursor.y); }
  if (k === "tab") {
    ev.preventDefault();
    const ready = living(state, "player").filter((u) => !u.acted);
    if (!ready.length) return;
    const i = ready.indexOf(state.selected);
    return selectUnit(ready[(i + 1) % ready.length]);
  }
  if (k === "q") return useSkillButton();
  if (k === "f") { if (forecast) return confirmForecast(); if (novaTarget) return confirmNova(); }
  if (k === "e" && state.phase === "player") return enemyPhase();
  if (k === "escape") {
    if (forecast || novaTarget || mode === "skill") {
      forecast = null; novaTarget = null;
      mode = state.selected?.moved ? "moved" : "idle";
      return updateSide();
    }
    if (preMove && state.selected && !state.selected.acted) {
      const u = state.selected;
      u.x = preMove.x; u.y = preMove.y;
      u.moved = false; u.movedTiles = 0;
      preMove = null;
      pushLog(state, `${u.name} steps back.`);
      return selectUnit(u, true);
    }
    clearSelection();
  }
});

// ------------------------------------------------------------ render loop -
let lastFrame = performance.now();
function frame(now) {
  const dt = now - lastFrame;
  lastFrame = now;
  for (const f of floaters) f.age += dt;
  floaters = floaters.filter((f) => f.age < 1150);
  const canvas = document.getElementById("board");
  if (canvas && state && screen === "battle") {
    const ctx = canvas.getContext("2d");
    const sel = state.selected;
    const hoverNode = hover && reach?.get(key(hover.x, hover.y));
    drawBoard(ctx, {
      state,
      reach: dangerZone || mode === "skill" ? null : reach,
      threat: dangerZone ? dangerTiles() : mode === "skill" ? null : threat,
      skillTiles: skillTiles(),
      pathPreview: hoverNode && !sel?.moved ? hoverNode.path : null,
      cursor: state.cursor,
      selected: sel,
      forecastTarget: forecast?.defender || (novaTarget ? { x: novaTarget.x, y: novaTarget.y } : null),
      targets: mode === "skill" || forecast ? currentTargets() : (sel?.moved ? currentTargets() : []),
      offsets,
      floaters,
    }, now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ----------------------------------------------------------------- boot --
const api = {
  startMission, selectUnit, handleTile, enemyPhase, useSkillButton,
  get state() { return state; },
  get screen() { return screen; },
  setForecast(f) { forecast = f; mode = "forecast"; updateSide(); },
  setMode(m) { mode = m; updateSide(); },
  setNova(t) { novaTarget = t; updateSide(); },
  setHover(t) { hover = t; if (state) state.cursor = { ...t }; updateSide(); },
  showResult,
  settle: () => settle(state),
  finishUnit,
};
window.__game = api;

const shot = params.get("shot");
if (shot) {
  applyShot(shot, api);
} else {
  showMenu();
}
