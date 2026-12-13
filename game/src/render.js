// Ashen Banner — canvas renderer. Terrain is painted tile by tile (ashen
// plains, thornwood, cinder peaks, blackwater, bridges, forts), units are
// vector-drawn figures with a distinct silhouette per class, and the move /
// weapon-range overlays are drawn so they never hide the board beneath.

import { COLS, ROWS } from "./data.js";
import { key } from "./rules.js";
import { tileHash } from "./rng.js";

export const TILE = 64;
export const BOARD_W = COLS * TILE;
export const BOARD_H = ROWS * TILE;

const PLAIN_A = "#8a9455", PLAIN_B = "#7d8a4c";
const ASH = "#9a8f74";

function drawTerrain(ctx, state, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const px = x * TILE, py = y * TILE;
      const code = state.map[y][x];
      const h = tileHash(x, y);
      ctx.fillStyle = (x + y) % 2 ? PLAIN_A : PLAIN_B;
      ctx.fillRect(px, py, TILE, TILE);
      // Ash drifts and grass tufts, stable per tile.
      ctx.fillStyle = "rgba(154,143,116,0.35)";
      ctx.beginPath();
      ctx.ellipse(px + 14 + h * 36, py + 46 - h * 18, 16, 5, h, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(70,84,40,0.7)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const gx = px + 8 + tileHash(x, y, i + 3) * 48;
        const gy = py + 14 + tileHash(x, y, i + 9) * 42;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 7);
        ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8);
        ctx.stroke();
      }
      if (code === "R") {
        ctx.fillStyle = "#b3a284";
        ctx.fillRect(px, py + 18, TILE, 28);
        ctx.fillStyle = "rgba(120,104,76,0.6)";
        for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 16 + h * 4, py + 24 + (i % 2) * 12, 8, 4);
      } else if (code === "F") {
        drawThornwood(ctx, px, py, x, y);
      } else if (code === "M") {
        drawPeak(ctx, px, py, h);
      } else if (code === "W") {
        drawWater(ctx, px, py, x, y, time);
      } else if (code === "B") {
        drawWater(ctx, px, py, x, y, time);
        ctx.fillStyle = "#a99a7d";
        ctx.fillRect(px, py + 12, TILE, 40);
        ctx.strokeStyle = "#6f6250";
        ctx.lineWidth = 2;
        for (let i = 0; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(px + i * 16, py + 12); ctx.lineTo(px + i * 16, py + 52); ctx.stroke(); }
        ctx.fillStyle = "#7d6f57";
        ctx.fillRect(px, py + 8, TILE, 6); ctx.fillRect(px, py + 50, TILE, 6);
      } else if (code === "T" || code === "S") {
        drawFort(ctx, px, py, code === "S", time);
      } else if (code === "V") {
        drawVillage(ctx, px, py, h);
      }
    }
  }
  // Grid lines, readable at a glance even under overlays.
  ctx.strokeStyle = "rgba(38,34,24,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) { ctx.moveTo(x * TILE + 0.5, 0); ctx.lineTo(x * TILE + 0.5, BOARD_H); }
  for (let y = 0; y <= ROWS; y++) { ctx.moveTo(0, y * TILE + 0.5); ctx.lineTo(BOARD_W, y * TILE + 0.5); }
  ctx.stroke();
}

function drawThornwood(ctx, px, py, x, y) {
  for (let i = 0; i < 3; i++) {
    const tx = px + 16 + tileHash(x, y, i + 20) * 34;
    const ty = py + 22 + tileHash(x, y, i + 30) * 30;
    const s = 0.8 + tileHash(x, y, i + 40) * 0.5;
    ctx.fillStyle = "#4c3a26";
    ctx.fillRect(tx - 2.5 * s, ty, 5 * s, 12 * s);
    for (const [ox, oy, r, c] of [[0, -12, 15, "#2f5d33"], [-9, -4, 11, "#3a6e3c"], [9, -4, 11, "#35663a"], [0, -20, 10, "#47804a"]]) {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(tx + ox * s, ty + oy * s, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "rgba(224,123,57,0.85)"; // ember berries
    ctx.beginPath(); ctx.arc(tx - 6 * s, ty - 14 * s, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(tx + 7 * s, ty - 8 * s, 2.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPeak(ctx, px, py, h) {
  ctx.fillStyle = "#6e6257";
  ctx.beginPath();
  ctx.moveTo(px + 4, py + 58); ctx.lineTo(px + 24 + h * 8, py + 10); ctx.lineTo(px + 44, py + 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#857768";
  ctx.beginPath();
  ctx.moveTo(px + 26, py + 58); ctx.lineTo(px + 46, py + 22); ctx.lineTo(px + 62, py + 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e8e2d4"; // ash cap
  ctx.beginPath();
  ctx.moveTo(px + 19 + h * 8, py + 21); ctx.lineTo(px + 24 + h * 8, py + 10); ctx.lineTo(px + 30 + h * 8, py + 22);
  ctx.lineTo(px + 25 + h * 8, py + 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(224,90,40,0.8)"; // cinder seam
  ctx.fillRect(px + 30, py + 38, 3, 14);
}

function drawWater(ctx, px, py, x, y, time) {
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, "#2c4a63");
  grad.addColorStop(1, "#1d3549");
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);
  ctx.strokeStyle = "rgba(150,200,225,0.55)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const wy = py + 14 + i * 18 + Math.sin(time / 700 + x + i * 2) * 2;
    const wx = px + 8 + tileHash(x, y, i + 50) * 22;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 9, wy - 4, wx + 18, wy);
    ctx.quadraticCurveTo(wx + 27, wy + 4, wx + 36, wy);
    ctx.stroke();
  }
}

function drawFort(ctx, px, py, throne, time) {
  ctx.fillStyle = throne ? "#5a4a52" : "#8d8271";
  ctx.fillRect(px + 6, py + 16, 52, 42);
  ctx.fillStyle = throne ? "#6d5965" : "#a3987f";
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 6 + i * 14, py + 8, 9, 10);
  ctx.fillStyle = "#3a3230";
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 58); ctx.lineTo(px + 24, py + 38);
  ctx.quadraticCurveTo(px + 32, py + 30, px + 40, py + 38);
  ctx.lineTo(px + 40, py + 58); ctx.closePath(); ctx.fill();
  // Banner on a pole, waving; colour marks the objective.
  const wave = Math.sin(time / 260) * 3;
  ctx.strokeStyle = "#4c3a26"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(px + 32, py + 30); ctx.lineTo(px + 32, py - 2); ctx.stroke();
  ctx.fillStyle = throne ? "#a12333" : "#2e6fd8";
  ctx.beginPath();
  ctx.moveTo(px + 32, py - 2);
  ctx.quadraticCurveTo(px + 44, py + 2 + wave, px + 54, py + 5 + wave);
  ctx.quadraticCurveTo(px + 44, py + 10 + wave, px + 32, py + 13);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f2d06b";
  ctx.beginPath(); ctx.arc(px + 40, py + 5 + wave * 0.5, 3, 0, Math.PI * 2); ctx.fill();
}

function drawVillage(ctx, px, py, h) {
  ctx.fillStyle = "#c9b48c";
  ctx.fillRect(px + 12, py + 28, 40, 26);
  ctx.fillStyle = "#9c4a32";
  ctx.beginPath();
  ctx.moveTo(px + 7, py + 30); ctx.lineTo(px + 32, py + 12 + h * 4); ctx.lineTo(px + 57, py + 30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5a4230";
  ctx.fillRect(px + 27, py + 40, 10, 14);
  ctx.fillStyle = "#ffd977";
  ctx.fillRect(px + 16, py + 36, 7, 7); ctx.fillRect(px + 42, py + 36, 7, 7);
}

function drawOverlays(ctx, view, time) {
  const { reach, threat, skillTiles, pathPreview, cursor, selected, forecastTarget } = view;
  if (threat) {
    ctx.fillStyle = "rgba(214,48,49,0.20)";
    for (const k of threat) {
      const [x, y] = k.split(",").map(Number);
      ctx.fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
    }
  }
  if (reach) {
    for (const node of reach.values()) {
      if (node.cost === 0) continue;
      ctx.fillStyle = "rgba(46,111,216,0.34)";
      ctx.fillRect(node.x * TILE + 1, node.y * TILE + 1, TILE - 2, TILE - 2);
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(node.x * TILE + 32, node.y * TILE + 32, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (skillTiles) {
    ctx.fillStyle = "rgba(240,180,41,0.38)";
    for (const t of skillTiles) ctx.fillRect(t.x * TILE + 1, t.y * TILE + 1, TILE - 2, TILE - 2);
  }
  if (pathPreview && pathPreview.length > 1) {
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.beginPath();
    pathPreview.forEach((p, i) => {
      const cx = p.x * TILE + 32, cy = p.y * TILE + 32;
      if (i === 0) ctx.moveTo(cx, cy); else ctx.lineTo(cx, cy);
    });
    ctx.stroke();
    const end = pathPreview[pathPreview.length - 1];
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(end.x * TILE + 32, end.y * TILE + 32, 7, 0, Math.PI * 2); ctx.fill();
  }
  if (selected) {
    const pulse = 3 + Math.sin(time / 180) * 1.6;
    ctx.strokeStyle = "#ffd94d";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(selected.x * TILE + pulse, selected.y * TILE + pulse, TILE - pulse * 2, TILE - pulse * 2);
  }
  if (forecastTarget) {
    const cx = forecastTarget.x * TILE + 32, cy = forecastTarget.y * TILE + 32;
    ctx.strokeStyle = "#ff3b30";
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(cx, cy, 24 + Math.sin(time / 150) * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 32, cy); ctx.lineTo(cx - 18, cy);
    ctx.moveTo(cx + 18, cy); ctx.lineTo(cx + 32, cy);
    ctx.moveTo(cx, cy - 32); ctx.lineTo(cx, cy - 18);
    ctx.moveTo(cx, cy + 18); ctx.lineTo(cx, cy + 32);
    ctx.stroke();
  }
  if (cursor) {
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 2.5;
    const x = cursor.x * TILE, y = cursor.y * TILE, L = 14;
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[x, y, 1, 1], [x + TILE, y, -1, 1], [x, y + TILE, 1, -1], [x + TILE, y + TILE, -1, -1]]) {
      ctx.moveTo(cx + dx * 3, cy + dy * (3 + L));
      ctx.lineTo(cx + dx * 3, cy + dy * 3);
      ctx.lineTo(cx + dx * (3 + L), cy + dy * 3);
    }
    ctx.stroke();
  }
}

// One figure per class, drawn around (cx, cy) with feet near cy+22.
function drawFigure(ctx, unit, cx, cy, time) {
  const enemy = unit.side === "enemy";
  const bob = unit.acted ? 0 : Math.sin(time / 420 + unit.id * 1.7) * 1.6;
  const y = cy + bob;
  ctx.save();
  if (unit.acted && unit.side === "player") ctx.globalAlpha = 0.55;
  if (unit.cls === "wraith") ctx.globalAlpha = 0.78;
  // Shadow
  ctx.fillStyle = "rgba(20,18,12,0.35)";
  ctx.beginPath(); ctx.ellipse(cx, cy + 24, 17, 5.5, 0, 0, Math.PI * 2); ctx.fill();

  const c = unit.color;
  const dark = shade(c, -38), light = shade(c, 34);
  const skin = unit.cls === "wraith" ? "#cfe0ea" : "#e8b98d";

  if (unit.cls === "cavalier") {
    // Horse: body, neck, head, legs, tail; rider above with lance.
    ctx.fillStyle = "#6b4a33";
    ctx.beginPath(); ctx.ellipse(cx - 2, y + 10, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 16, y + 1, 9, 6, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 17, y + 14, 4.5, 12); ctx.fillRect(cx + 8, y + 14, 4.5, 12);
    ctx.strokeStyle = "#4c3220"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 21, y + 6); ctx.quadraticCurveTo(cx - 27, y + 14, cx - 24, y + 22); ctx.stroke();
    ctx.fillStyle = c; ctx.fillRect(cx - 11, y + 2, 17, 9); // saddle cloth
    drawTorso(ctx, cx - 2, y - 6, c, dark, skin);
    ctx.strokeStyle = "#d9d3c3"; ctx.lineWidth = 3.4; // lance
    ctx.beginPath(); ctx.moveTo(cx + 2, y - 4); ctx.lineTo(cx + 27, y - 16); ctx.stroke();
    ctx.fillStyle = "#f2d06b";
    ctx.beginPath(); ctx.moveTo(cx + 27, y - 16); ctx.lineTo(cx + 19, y - 15); ctx.lineTo(cx + 23, y - 10); ctx.closePath(); ctx.fill();
  } else if (unit.cls === "brute" || unit.boss) {
    const s = unit.boss ? 1.22 : 1.12;
    ctx.scale(1, 1);
    drawCloak(ctx, cx, y, c, dark, 17 * s);
    drawTorso(ctx, cx, y - 4, c, dark, skin, 1.25 * s);
    // Horned helm / crown
    ctx.fillStyle = unit.boss ? "#f2d06b" : "#3c3436";
    if (unit.boss) {
      ctx.beginPath();
      ctx.moveTo(cx - 10, y - 24); ctx.lineTo(cx - 10, y - 32); ctx.lineTo(cx - 4, y - 26);
      ctx.lineTo(cx, y - 34); ctx.lineTo(cx + 4, y - 26); ctx.lineTo(cx + 10, y - 32);
      ctx.lineTo(cx + 10, y - 24); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(cx, y - 20, 10, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = "#d9d3c3"; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(cx - 9, y - 22); ctx.quadraticCurveTo(cx - 17, y - 28, cx - 15, y - 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 9, y - 22); ctx.quadraticCurveTo(cx + 17, y - 28, cx + 15, y - 34); ctx.stroke();
    }
    // Maul / great cleaver
    ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 12, y + 2); ctx.lineTo(cx + 24, y - 18); ctx.stroke();
    ctx.fillStyle = "#8d9299";
    ctx.fillRect(cx + 17, y - 27, 15, 11);
  } else {
    drawCloak(ctx, cx, y, c, dark, 14);
    drawTorso(ctx, cx, y - 4, c, dark, skin);
    drawClassGear(ctx, unit, cx, y, c, light, enemy);
  }

  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(cx, y - 4, 21, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // HP bar + side pips + status marks (never dimmed).
  const w = 40, hx = cx - w / 2, hy = cy + 27;
  ctx.fillStyle = "rgba(16,14,10,0.75)";
  ctx.fillRect(hx - 1, hy - 1, w + 2, 7);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#57c84e" : frac > 0.25 ? "#f0b429" : "#e5484d";
  ctx.fillRect(hx, hy, w * frac, 5);
  ctx.fillStyle = enemy ? "#e5484d" : "#3d9bd6";
  ctx.beginPath(); ctx.arc(cx - 24, cy - 24, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 9px system-ui, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(unit.glyph, cx - 24, cy - 23.5);
  if (unit.pinned > 0) { ctx.font = "12px system-ui"; ctx.fillText("⚓", cx + 24, cy - 24); }
  if (unit.bulwark > 0) { ctx.font = "12px system-ui"; ctx.fillText("🛡", cx + 24, cy - 24); }
}

function drawCloak(ctx, cx, y, c, dark, half) {
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(cx - half, y + 24);
  ctx.quadraticCurveTo(cx - half - 2, y + 2, cx - 8, y - 10);
  ctx.lineTo(cx + 8, y - 10);
  ctx.quadraticCurveTo(cx + half + 2, y + 2, cx + half, y + 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.moveTo(cx - half + 4, y + 24);
  ctx.quadraticCurveTo(cx - half + 2, y + 4, cx - 6, y - 8);
  ctx.lineTo(cx + 6, y - 8);
  ctx.quadraticCurveTo(cx + half - 2, y + 4, cx + half - 4, y + 24);
  ctx.closePath(); ctx.fill();
}

function drawTorso(ctx, cx, y, c, dark, skin, scale = 1) {
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(cx, y - 14 * scale, 8.5 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(30,24,20,0.9)"; // eyes
  ctx.fillRect(cx - 4.5 * scale, y - 15 * scale, 2.4, 2.4);
  ctx.fillRect(cx + 2.2 * scale, y - 15 * scale, 2.4, 2.4);
  ctx.fillStyle = dark;
  ctx.fillRect(cx - 8 * scale, y - 5 * scale, 16 * scale, 5 * scale); // collar/belt line
}

function drawClassGear(ctx, unit, cx, y, c, light, enemy) {
  ctx.lineWidth = 3.2;
  switch (unit.cls) {
    case "knight": {
      ctx.fillStyle = "#c7ccd4"; // helm + plume
      ctx.beginPath(); ctx.arc(cx, y - 19, 9.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 9.5, y - 19, 19, 4);
      ctx.fillStyle = "#2e6fd8";
      ctx.beginPath(); ctx.ellipse(cx, y - 29, 4, 7, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#3d7bd6"; // shield
      ctx.beginPath();
      ctx.moveTo(cx - 19, y - 6); ctx.lineTo(cx - 7, y - 6); ctx.lineTo(cx - 7, y + 8);
      ctx.quadraticCurveTo(cx - 13, y + 15, cx - 19, y + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#f2d06b"; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = "#e8ecf2"; ctx.lineWidth = 3.6; // sword
      ctx.beginPath(); ctx.moveTo(cx + 11, y + 4); ctx.lineTo(cx + 23, y - 14); ctx.stroke();
      break;
    }
    case "archer": case "bowman": {
      ctx.fillStyle = c; // hood
      ctx.beginPath(); ctx.arc(cx, y - 17, 10.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.strokeStyle = "#7a5230"; ctx.lineWidth = 3.4; // bow
      ctx.beginPath(); ctx.arc(cx + 15, y - 2, 15, -1.15, 1.15); ctx.stroke();
      ctx.strokeStyle = "rgba(240,240,230,0.9)"; ctx.lineWidth = 1.4;
      const bx = cx + 15 + Math.cos(1.15) * 15, by = y - 2 + Math.sin(1.15) * 15;
      const tx = cx + 15 + Math.cos(-1.15) * 15, ty = y - 2 + Math.sin(-1.15) * 15;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();
      break;
    }
    case "mage": case "hexer": {
      ctx.fillStyle = unit.cls === "mage" ? "#8a4a2b" : "#2e2233"; // pointed hat
      ctx.beginPath();
      ctx.moveTo(cx - 13, y - 20); ctx.lineTo(cx + 3, y - 42); ctx.lineTo(cx + 13, y - 20);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx, y - 20, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 3.4; // staff
      ctx.beginPath(); ctx.moveTo(cx + 14, y + 16); ctx.lineTo(cx + 18, y - 22); ctx.stroke();
      const glow = ctx.createRadialGradient(cx + 18, y - 26, 1, cx + 18, y - 26, 11);
      glow.addColorStop(0, unit.cls === "mage" ? "#ffd977" : "#c77dff");
      glow.addColorStop(1, "rgba(255,140,40,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(cx + 18, y - 26, 11, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "cleric": {
      ctx.fillStyle = "#f4ecd8"; // veil
      ctx.beginPath(); ctx.arc(cx, y - 18, 11, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 11, y - 18, 4, 16); ctx.fillRect(cx + 7, y - 18, 4, 16);
      ctx.strokeStyle = "#c9a227"; ctx.lineWidth = 3.4; // lantern staff + cross
      ctx.beginPath(); ctx.moveTo(cx + 15, y + 16); ctx.lineTo(cx + 15, y - 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 9, y - 18); ctx.lineTo(cx + 21, y - 18); ctx.stroke();
      break;
    }
    case "rogue": case "wraith": {
      ctx.fillStyle = unit.cls === "wraith" ? "#42506b" : "#1f4d46"; // deep hood
      ctx.beginPath(); ctx.arc(cx, y - 17, 11, Math.PI * 0.9, Math.PI * 2.1); ctx.fill();
      ctx.fillStyle = "rgba(12,14,18,0.85)"; // mask shadow
      ctx.fillRect(cx - 7, y - 16, 14, 5);
      ctx.strokeStyle = "#dfe6ee"; ctx.lineWidth = 3; // dagger
      ctx.beginPath(); ctx.moveTo(cx + 10, y + 6); ctx.lineTo(cx + 21, y - 4); ctx.stroke();
      break;
    }
    default: { // raider and friends: axe + spiked cap
      ctx.fillStyle = "#3c3436";
      ctx.beginPath(); ctx.arc(cx, y - 19, 9.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 2, y - 31, 4, 7);
      ctx.strokeStyle = "#5a4230"; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.moveTo(cx + 11, y + 10); ctx.lineTo(cx + 20, y - 14); ctx.stroke();
      ctx.fillStyle = "#9aa1a9";
      ctx.beginPath();
      ctx.moveTo(cx + 20, y - 20); ctx.quadraticCurveTo(cx + 31, y - 14, cx + 27, y - 4);
      ctx.lineTo(cx + 19, y - 8); ctx.closePath(); ctx.fill();
    }
  }
  void light; void enemy;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

// view: {state, reach, threat, skillTiles, pathPreview, cursor, selected,
// forecastTarget, offsets: Map unitId->{x,y} pixel offsets, floaters:[{x,y,text,color,age}]}
export function drawBoard(ctx, view, time) {
  const { state } = view;
  ctx.clearRect(0, 0, BOARD_W, BOARD_H);
  drawTerrain(ctx, state, time);
  drawOverlays(ctx, view, time);
  const sorted = [...state.units].filter((u) => u.hp > 0).sort((a, b) => a.y - b.y);
  for (const unit of sorted) {
    const off = view.offsets?.get(unit.id) || { x: 0, y: 0 };
    drawFigure(ctx, unit, unit.x * TILE + 32 + off.x, unit.y * TILE + 34 + off.y, time);
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - 0.04);
  }
  // Targetable foes get a red chevron so the choice reads instantly.
  if (view.targets) {
    ctx.fillStyle = "#ff3b30";
    for (const t of view.targets) {
      const cx = t.x * TILE + 32, cy = t.y * TILE + 2 + Math.sin(time / 160) * 2;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy); ctx.lineTo(cx + 8, cy); ctx.lineTo(cx, cy + 9);
      ctx.closePath(); ctx.fill();
    }
  }
  for (const f of view.floaters || []) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 1100);
    ctx.font = `bold ${f.big ? 26 : 19}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(20,16,10,0.85)";
    const fy = f.y - f.age * 0.045;
    ctx.strokeText(f.text, f.x, fy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, fy);
    ctx.globalAlpha = 1;
  }
  // Vignette to seat the board in the page.
  const vg = ctx.createRadialGradient(BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.45, BOARD_W / 2, BOARD_H / 2, BOARD_H * 0.95);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(24,18,10,0.28)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);
}

export { key };
