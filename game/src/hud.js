// Cockpit furniture: lit round instruments along the glareshield, a big
// altitude / speed / heading readout, compass tape, mission banner,
// minimap of the archipelago, and the title and debrief cards.

import { altitudeFeet, headingDegrees } from "./physics.js";
import { objectiveOf, dropWindowOpen, RINGS } from "./missions.js";
import { WORLD, terrainHeight } from "./world.js";
import { roundRect } from "./render.js";

const INK = "#17203a";
const PAPER = "rgba(16,22,42,0.78)";
const GOLD = "#ffd94d";
const CREAM = "#fff3d9";

export function drawHud(ctx, state, view) {
  const { w, h, plane, sortie, time } = state;
  drawTopReadout(ctx, w, plane, sortie);
  drawCompassTape(ctx, w, plane);
  drawObjective(ctx, w, sortie, plane);
  drawMinimap(ctx, w, plane, sortie, time);
  drawTargetMarker(ctx, state, view);
  drawInstrumentPanel(ctx, w, h, plane, sortie, time);
  if (state.banner && time < state.bannerUntil) drawBanner(ctx, w, h, state.banner);
  if (plane.stall && state.mode === "flying") drawWarning(ctx, w, h, "STALL — nose down, add power", time);
  if (plane.fuel < 18 && plane.fuel > 0 && state.mode === "flying") {
    drawWarning(ctx, w, h, "FUEL LOW — the strip is north", time, 54);
  }
  if (plane.fuel <= 0 && state.mode === "flying") drawWarning(ctx, w, h, "ENGINE OUT — glide to the strip", time, 54);
  if (sortie.stage === 1 && dropWindowOpen(plane) && state.mode === "flying") {
    drawDropPrompt(ctx, w, h, time);
  }
  drawControlsHint(ctx, w, h, state);
  if (state.mode === "title") drawTitle(ctx, w, h, time);
  if (state.mode === "ended") drawDebrief(ctx, w, h, state);
  if (state.mode === "paused") drawPaused(ctx, w, h);
}

function drawTopReadout(ctx, w, plane, sortie) {
  const cells = [
    ["ALTITUDE", `${altitudeFeet(plane).toLocaleString("en-US")} FT`],
    ["AIRSPEED", `${Math.round(plane.speed)} KT`],
    ["HEADING", `${String(headingDegrees(plane)).padStart(3, "0")}°`],
    ["SCORE", `${sortie.score.toLocaleString("en-US")}`],
  ];
  const cellW = 168;
  const total = cellW * cells.length + 18;
  const x0 = w / 2 - total / 2;
  ctx.fillStyle = PAPER;
  roundRect(ctx, x0, 14, total, 66, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,77,0.55)";
  ctx.lineWidth = 1.6;
  roundRect(ctx, x0, 14, total, 66, 14);
  ctx.stroke();
  cells.forEach(([label, value], i) => {
    const cx = x0 + 9 + cellW * i + cellW / 2;
    ctx.fillStyle = "#9fb4d8";
    ctx.font = "bold 12px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, cx, 36);
    ctx.fillStyle = CREAM;
    ctx.font = "bold 27px Trebuchet MS, sans-serif";
    ctx.fillText(value, cx, 66);
    if (i > 0) {
      ctx.strokeStyle = "rgba(159,180,216,0.35)";
      ctx.beginPath();
      ctx.moveTo(x0 + 9 + cellW * i, 24);
      ctx.lineTo(x0 + 9 + cellW * i, 70);
      ctx.stroke();
    }
  });
}

function drawCompassTape(ctx, w, plane) {
  const heading = headingDegrees(plane);
  const tapeW = 430;
  const x0 = w / 2 - tapeW / 2;
  const y = 92;
  ctx.fillStyle = "rgba(16,22,42,0.62)";
  roundRect(ctx, x0, y, tapeW, 30, 9);
  ctx.fill();
  ctx.save();
  roundRect(ctx, x0, y, tapeW, 30, 9);
  ctx.clip();
  ctx.textAlign = "center";
  const base = Math.round(heading / 10) * 10;
  for (let d = -70; d <= 70; d += 10) {
    const deg = ((base + d) % 360 + 360) % 360;
    const x = w / 2 + (base + d - heading) * 3.1;
    const cardinal = { 0: "N", 90: "E", 180: "S", 270: "W" }[deg];
    ctx.fillStyle = cardinal ? GOLD : "#c8d6f2";
    ctx.font = cardinal ? "bold 16px Trebuchet MS, sans-serif" : "bold 11px Trebuchet MS, sans-serif";
    ctx.fillText(cardinal || String(deg / 10).padStart(2, "0"), x, y + 20);
    ctx.fillRect(x - 1, y + 23, 2, 5);
  }
  ctx.restore();
  ctx.fillStyle = "#e4573d";
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, y - 2);
  ctx.lineTo(w / 2 + 8, y - 2);
  ctx.lineTo(w / 2, y + 9);
  ctx.closePath();
  ctx.fill();
}

function drawObjective(ctx, w, sortie, plane) {
  const objective = objectiveOf(sortie);
  ctx.font = "bold 17px Trebuchet MS, sans-serif";
  const tw = 318;
  const x = 22;
  const y = 96;
  ctx.fillStyle = PAPER;
  roundRect(ctx, x, y, tw, 84, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(55,224,176,0.6)";
  ctx.lineWidth = 1.6;
  roundRect(ctx, x, y, tw, 84, 12);
  ctx.stroke();
  ctx.fillStyle = "#37e0b0";
  ctx.font = "bold 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`EVENING MAIL RUN — SORTIE ${Math.min(3, sortie.stage + 1)} OF 3`, x + 16, y + 21);
  ctx.fillStyle = CREAM;
  ctx.font = "bold 15.5px Trebuchet MS, sans-serif";
  wrapText(ctx, objective.text, x + 16, y + 42, tw - 28, 18);
  // Sortie pips.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < sortie.stage ? "#37e0b0" : i === sortie.stage ? GOLD : "rgba(200,214,242,0.4)";
    ctx.beginPath();
    ctx.arc(x + tw - 52 + i * 18, y + 17, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

function drawMinimap(ctx, w, plane, sortie, time) {
  const size = 178;
  const x0 = w - size - 22;
  const y0 = 20;
  ctx.fillStyle = "rgba(13,38,58,0.86)";
  roundRect(ctx, x0, y0, size, size, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(159,180,216,0.6)";
  ctx.lineWidth = 1.6;
  roundRect(ctx, x0, y0, size, size, 14);
  ctx.stroke();
  const mapX = (wx) => x0 + size / 2 + wx * 0.042;
  const mapY = (wz) => y0 + size / 2 + (wz + 700) * 0.042;
  // Island blobs sampled from the same heightfield.
  for (let gy = 0; gy < 26; gy++) {
    for (let gx = 0; gx < 26; gx++) {
      const wx = (gx - 13) * 150;
      const wz = -700 + (gy - 13) * 150;
      const hgt = terrainHeight(wx, wz);
      if (hgt < 1) continue;
      ctx.fillStyle = hgt > 90 ? "#8a7a68" : hgt > 30 ? "#4c8a5a" : "#c9b078";
      ctx.beginPath();
      ctx.arc(mapX(wx), mapY(wz), 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Runway tick.
  ctx.strokeStyle = "#f4ecd8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z - 280));
  ctx.lineTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z + 280));
  ctx.stroke();
  // Objective blip.
  const objective = objectiveOf(sortie);
  if (objective.target) {
    const tx = mapX(objective.target.x);
    const ty = mapY(objective.target.z);
    const pulse = 6 + Math.sin(time * 5) * 2;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(tx, ty, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  RINGS.forEach((ring, i) => {
    ctx.fillStyle = i < sortie.ringIndex || sortie.stage > 0 ? "#37e0b0" : "rgba(244,247,255,0.85)";
    ctx.beginPath();
    ctx.arc(mapX(ring.x), mapY(ring.z), 3.4, 0, Math.PI * 2);
    ctx.fill();
  });
  // The courier, as a heading arrow.
  const px = mapX(plane.x);
  const py = mapY(plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(Math.atan2(Math.cos(plane.heading), Math.sin(plane.heading)) + Math.PI / 2);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3.4);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#c8d6f2";
  ctx.font = "bold 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("ARCHIPELAGO", x0 + 42, y0 + 17);
}

function drawTargetMarker(ctx, state, view) {
  const objective = objectiveOf(state.sortie);
  if (!objective.target || state.mode !== "flying") return;
  const t = objective.target;
  const p = view.project(t.x, t.y ?? 60, t.z);
  const dist = Math.hypot(state.plane.x - t.x, state.plane.z - t.z);
  const label = dist > 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist)} m`;
  ctx.textAlign = "center";
  if (p && p.x > 40 && p.x < state.w - 40 && p.y > 130 && p.y < state.h - 190) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 17);
    ctx.lineTo(p.x + 13, p.y);
    ctx.lineTo(p.x, p.y + 17);
    ctx.lineTo(p.x - 13, p.y);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = "rgba(16,22,42,0.75)";
    roundRect(ctx, p.x - 38, p.y + 22, 76, 22, 8);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = "bold 13px Trebuchet MS, sans-serif";
    ctx.fillText(label, p.x, p.y + 37);
  } else {
    // Edge arrow pointing the way to turn.
    const bearing = Math.atan2(t.x - state.plane.x, t.z - state.plane.z);
    let rel = bearing - state.plane.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const cx = state.w / 2 - Math.sin(rel) * (state.w / 2 - 90);
    const cy = 214;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-rel);
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(0, -19);
    ctx.lineTo(13, 12);
    ctx.lineTo(0, 5);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = "rgba(16,22,42,0.75)";
    roundRect(ctx, cx - 38, cy + 22, 76, 22, 8);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = "bold 13px Trebuchet MS, sans-serif";
    ctx.fillText(label, cx, cy + 37);
  }
}

function drawInstrumentPanel(ctx, w, h, plane, sortie, time) {
  const panelH = 148;
  const y0 = h - panelH;
  const grad = ctx.createLinearGradient(0, y0, 0, h);
  grad.addColorStop(0, "rgba(24,30,52,0.92)");
  grad.addColorStop(0.12, "rgba(18,24,44,0.96)");
  grad.addColorStop(1, "rgba(10,14,28,0.98)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, y0 + 34);
  ctx.quadraticCurveTo(w / 2, y0 - 26, w, y0 + 34);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,77,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, y0 + 34);
  ctx.quadraticCurveTo(w / 2, y0 - 26, w, y0 + 34);
  ctx.stroke();

  const cy = y0 + 82;
  gauge(ctx, w / 2 - 252, cy, 56, "AIRSPEED", "KT", plane.speed / 200, Math.round(plane.speed), "#7fd4ff");
  drawAttitude(ctx, w / 2 - 84, cy, 56, plane);
  gauge(ctx, w / 2 + 84, cy, 56, "ALTITUDE", "FT ×100", (altitudeFeet(plane) % 1000) / 1000, Math.round(altitudeFeet(plane) / 100), "#ffd94d");
  drawHeadingDial(ctx, w / 2 + 252, cy, 56, plane);

  // Throttle quadrant on the left, fuel and damage on the right.
  drawThrottle(ctx, 92, y0 + 42, plane);
  drawBars(ctx, w - 252, y0 + 40, plane, sortie);
  drawWarningLights(ctx, w / 2, y0 + 26, plane, time);
}

function gauge(ctx, cx, cy, r, label, unit, fraction, value, accent) {
  dialFace(ctx, cx, cy, r);
  ctx.strokeStyle = "rgba(200,214,242,0.75)";
  ctx.lineWidth = 2;
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.min(1, Math.max(0, fraction)) * Math.PI * 1.5;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * (r - 13), cy + Math.sin(needle) * (r - 13));
  ctx.stroke();
  ctx.fillStyle = "#f4ecd8";
  ctx.beginPath();
  ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 10.5px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, cx, cy - r + 24);
  ctx.fillStyle = CREAM;
  ctx.font = "bold 16px Trebuchet MS, sans-serif";
  ctx.fillText(`${value}`, cx, cy + 26);
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 9px Trebuchet MS, sans-serif";
  ctx.fillText(unit, cx, cy + 38);
}

function dialFace(ctx, cx, cy, r) {
  const rim = ctx.createRadialGradient(cx - r * 0.4, cy - r * 0.4, r * 0.2, cx, cy, r);
  rim.addColorStop(0, "#3a4568");
  rim.addColorStop(0.82, "#232c4a");
  rim.addColorStop(1, "#121830");
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,77,0.65)";
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,230,170,0.14)";
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.52, r * 0.42, r * 0.2, -0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawAttitude(ctx, cx, cy, r, plane) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-plane.roll);
  const pitchPx = plane.pitch * r * 1.15;
  ctx.fillStyle = "#5aa7d6";
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#8a6a44";
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = "#fff3d9";
  ctx.fillRect(-r * 1.6, pitchPx - 1.6, r * 3.2, 3.2);
  ctx.restore();
  dialFaceRing(ctx, cx, cy, r);
  // Fixed aircraft symbol.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy);
  ctx.lineTo(cx - 12, cy);
  ctx.lineTo(cx - 12, cy + 8);
  ctx.moveTo(cx + 34, cy);
  ctx.lineTo(cx + 12, cy);
  ctx.lineTo(cx + 12, cy + 8);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 10.5px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ATTITUDE", cx, cy + r - 13);
}

function dialFaceRing(ctx, cx, cy, r) {
  ctx.strokeStyle = "rgba(255,217,77,0.65)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHeadingDial(ctx, cx, cy, r, plane) {
  dialFace(ctx, cx, cy, r);
  const heading = headingDegrees(plane);
  ctx.textAlign = "center";
  for (let d = 0; d < 360; d += 30) {
    const rel = ((d - heading) * Math.PI) / 180;
    const x = cx + Math.sin(rel) * (r - 15);
    const y = cy - Math.cos(rel) * (r - 15);
    if (y > cy + 33) continue;
    const cardinal = { 0: "N", 90: "E", 180: "S", 270: "W" }[d];
    ctx.fillStyle = cardinal === "N" ? "#ff7a5c" : "#c8d6f2";
    ctx.font = cardinal ? "bold 15px Trebuchet MS, sans-serif" : "bold 10px Trebuchet MS, sans-serif";
    ctx.fillText(cardinal || String(d / 10), x, y + 4);
  }
  ctx.fillStyle = "#e4573d";
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - r + 2);
  ctx.lineTo(cx + 7, cy - r + 2);
  ctx.lineTo(cx, cy - r + 14);
  ctx.closePath();
  ctx.fill();
  // Little plane silhouette in the middle.
  ctx.fillStyle = CREAM;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 17);
  ctx.lineTo(cx + 4, cy - 2);
  ctx.lineTo(cx + 19, cy + 7);
  ctx.lineTo(cx + 19, cy + 12);
  ctx.lineTo(cx + 4, cy + 8);
  ctx.lineTo(cx + 4, cy + 16);
  ctx.lineTo(cx + 10, cy + 21);
  ctx.lineTo(cx - 10, cy + 21);
  ctx.lineTo(cx - 4, cy + 16);
  ctx.lineTo(cx - 4, cy + 8);
  ctx.lineTo(cx - 19, cy + 12);
  ctx.lineTo(cx - 19, cy + 7);
  ctx.lineTo(cx - 4, cy - 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 10.5px Trebuchet MS, sans-serif";
  ctx.fillText("HEADING", cx, cy + 40);
}

function drawThrottle(ctx, x, y, plane) {
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Trebuchet MS, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("THROTTLE  W / S", x - 44, y);
  const trackH = 78;
  ctx.fillStyle = "rgba(200,214,242,0.22)";
  roundRect(ctx, x - 7, y + 10, 14, trackH, 7);
  ctx.fill();
  const fillH = trackH * plane.throttle;
  const grad = ctx.createLinearGradient(0, y + 10 + trackH, 0, y + 10);
  grad.addColorStop(0, "#37e0b0");
  grad.addColorStop(0.75, "#ffd94d");
  grad.addColorStop(1, "#e4573d");
  ctx.fillStyle = grad;
  roundRect(ctx, x - 7, y + 10 + trackH - fillH, 14, fillH, 7);
  ctx.fill();
  const knobY = y + 10 + trackH - fillH;
  ctx.fillStyle = "#f4ecd8";
  ctx.beginPath();
  ctx.arc(x, knobY, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.font = "bold 17px Trebuchet MS, sans-serif";
  ctx.fillText(`${Math.round(plane.throttle * 100)}%`, x + 24, knobY + 6);
  ctx.fillStyle = plane.flaps ? "#37e0b0" : "#9fb4d8";
  ctx.font = "bold 13px Trebuchet MS, sans-serif";
  ctx.fillText(plane.flaps ? "FLAPS DOWN (F)" : "FLAPS UP (F)", x + 86, y + 30);
  ctx.fillStyle = plane.brake ? "#ffd94d" : "#9fb4d8";
  ctx.fillText(plane.brake ? "BRAKE ON (B)" : "BRAKE OFF (B)", x + 86, y + 54);
  ctx.fillStyle = "#9fb4d8";
  ctx.fillText(plane.airborne ? "AIRBORNE" : "ON THE GROUND", x + 86, y + 78);
}

function drawBars(ctx, x, y, plane, sortie) {
  const rows = [
    ["FUEL", plane.fuel / 100, plane.fuel < 18 ? "#e4573d" : "#37e0b0", `${Math.round(plane.fuel)}%`],
    ["AIRFRAME", 1 - plane.damage / 100, plane.damage > 55 ? "#e4573d" : "#7fd4ff", `${Math.round(100 - plane.damage)}%`],
  ];
  rows.forEach(([label, fraction, colour, value], i) => {
    const ry = y + i * 42;
    ctx.fillStyle = "#9fb4d8";
    ctx.font = "bold 11px Trebuchet MS, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x, ry);
    ctx.fillStyle = "rgba(200,214,242,0.22)";
    roundRect(ctx, x, ry + 7, 170, 13, 6);
    ctx.fill();
    ctx.fillStyle = colour;
    roundRect(ctx, x, ry + 7, Math.max(8, 170 * Math.min(1, Math.max(0, fraction))), 13, 6);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.font = "bold 14px Trebuchet MS, sans-serif";
    ctx.fillText(value, x + 180, ry + 18);
  });
  const mins = Math.floor(sortie.elapsed / 60);
  const secs = Math.floor(sortie.elapsed % 60);
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 11px Trebuchet MS, sans-serif";
  ctx.fillText("SORTIE TIME", x, y + 92);
  ctx.fillStyle = CREAM;
  ctx.font = "bold 16px Trebuchet MS, sans-serif";
  ctx.fillText(`${mins}:${String(secs).padStart(2, "0")}`, x + 104, y + 93);
}

function drawWarningLights(ctx, cx, y, plane, time) {
  const lights = [
    ["STALL", plane.stall, "#e4573d"],
    ["FUEL", plane.fuel < 18, "#ffd94d"],
    ["FLAP", plane.flaps, "#37e0b0"],
    ["MAIL", !plane.crashed, "#7fd4ff"],
  ];
  lights.forEach(([label, on, colour], i) => {
    const x = cx - 132 + i * 88;
    const lit = on && (label !== "STALL" || Math.sin(time * 9) > -0.2);
    ctx.fillStyle = lit ? colour : "rgba(200,214,242,0.16)";
    roundRect(ctx, x - 36, y - 13, 72, 24, 8);
    ctx.fill();
    if (lit) {
      ctx.shadowColor = colour;
      ctx.shadowBlur = 16;
      roundRect(ctx, x - 36, y - 13, 72, 24, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = lit ? INK : "#7d8fb5";
    ctx.font = "bold 12px Trebuchet MS, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x, y + 4);
  });
}

function drawBanner(ctx, w, h, text) {
  ctx.font = "bold 30px Trebuchet MS, sans-serif";
  const tw = ctx.measureText(text).width + 56;
  ctx.fillStyle = "rgba(16,22,42,0.82)";
  roundRect(ctx, w / 2 - tw / 2, 140, tw, 56, 16);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  roundRect(ctx, w / 2 - tw / 2, 140, tw, 56, 16);
  ctx.stroke();
  ctx.fillStyle = CREAM;
  ctx.textAlign = "center";
  ctx.fillText(text, w / 2, 178);
}

function drawWarning(ctx, w, h, text, time, offset = 0) {
  if (Math.sin(time * 8) < -0.55) return;
  ctx.font = "bold 21px Trebuchet MS, sans-serif";
  const tw = ctx.measureText(text).width + 44;
  ctx.fillStyle = "rgba(120,26,18,0.88)";
  roundRect(ctx, w / 2 - tw / 2, h * 0.42 + offset, tw, 42, 12);
  ctx.fill();
  ctx.fillStyle = "#ffe9d6";
  ctx.textAlign = "center";
  ctx.fillText(text, w / 2, h * 0.42 + offset + 28);
}

function drawDropPrompt(ctx, w, h, time) {
  const pulse = 1 + Math.sin(time * 7) * 0.04;
  ctx.save();
  ctx.translate(w / 2, h * 0.58);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "rgba(20,90,60,0.92)";
  roundRect(ctx, -190, -27, 380, 54, 16);
  ctx.fill();
  ctx.strokeStyle = "#37e0b0";
  ctx.lineWidth = 2.4;
  roundRect(ctx, -190, -27, 380, 54, 16);
  ctx.stroke();
  ctx.fillStyle = "#eafff4";
  ctx.font = "bold 24px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("DROP WINDOW — SPACE!", 0, 8);
  ctx.restore();
}

function drawControlsHint(ctx, w, h, state) {
  if (state.mode !== "flying") return;
  ctx.fillStyle = "rgba(16,22,42,0.55)";
  roundRect(ctx, w / 2 - 430, h - 176, 860, 24, 12);
  ctx.fill();
  ctx.fillStyle = "#dbe6fa";
  ctx.font = "bold 13px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "Mouse / arrows steer · W/S throttle · SPACE drop mail · F flaps · B brake · C cockpit/chase · P pause · R restart",
    w / 2, h - 160,
  );
}

function drawTitle(ctx, w, h, time) {
  ctx.fillStyle = "rgba(10,14,30,0.34)";
  ctx.fillRect(0, 0, w, h);
  const cardW = 760;
  const cardH = 430;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2 - 26;
  ctx.fillStyle = "rgba(16,22,42,0.9)";
  roundRect(ctx, x, y, cardW, cardH, 26);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, cardW, cardH, 26);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#37e0b0";
  ctx.font = "bold 15px Trebuchet MS, sans-serif";
  ctx.fillText("POS UDARA CAKRAWALA PRESENTS", w / 2, y + 46);
  ctx.fillStyle = CREAM;
  ctx.font = "bold 62px Trebuchet MS, sans-serif";
  ctx.fillText("CAKRAWALA COURIER", w / 2, y + 112);
  ctx.fillStyle = GOLD;
  ctx.font = "bold 24px Trebuchet MS, sans-serif";
  ctx.fillText("— Island Mail Run at Dusk —", w / 2, y + 150);
  ctx.fillStyle = "#dbe6fa";
  ctx.font = "18px Trebuchet MS, sans-serif";
  const lines = [
    "Thread the three harbour gates, drop the mail sack over",
    "Kampung Nelayan, then land on the island strip before",
    "the fuel — and the last of the light — runs out.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, y + 196 + i * 27));
  ctx.fillStyle = "#9fb4d8";
  ctx.font = "bold 15px Trebuchet MS, sans-serif";
  ctx.fillText("Mouse or arrows steer · W/S throttle · SPACE drop · F flaps · C camera", w / 2, y + 304);
  const pulse = 0.75 + Math.sin(time * 4) * 0.25;
  ctx.fillStyle = `rgba(255,217,77,${pulse})`;
  roundRect(ctx, w / 2 - 190, y + 332, 380, 58, 16);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.font = "bold 23px Trebuchet MS, sans-serif";
  ctx.fillText("CLICK OR PRESS ENTER TO FLY", w / 2, y + 369);
}

function drawDebrief(ctx, w, h, state) {
  const { plane, sortie } = state;
  ctx.fillStyle = "rgba(10,14,30,0.42)";
  ctx.fillRect(0, 0, w, h);
  const cardW = 680;
  const cardH = 400;
  const x = w / 2 - cardW / 2;
  const y = h / 2 - cardH / 2 - 30;
  ctx.fillStyle = "rgba(16,22,42,0.92)";
  roundRect(ctx, x, y, cardW, cardH, 26);
  ctx.fill();
  ctx.strokeStyle = plane.crashed ? "#e4573d" : "#37e0b0";
  ctx.lineWidth = 2.6;
  roundRect(ctx, x, y, cardW, cardH, 26);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = plane.crashed ? "#ff9a7a" : "#37e0b0";
  ctx.font = "bold 44px Trebuchet MS, sans-serif";
  ctx.fillText(state.endTitle, w / 2, y + 66);
  ctx.fillStyle = "#dbe6fa";
  ctx.font = "18px Trebuchet MS, sans-serif";
  wrapTextCentred(ctx, state.endText, w / 2, y + 104, cardW - 90, 25);
  const rows = [
    ["Gates threaded", `${sortie.ringsFlown} / ${RINGS.length}`],
    ["Mail drop", sortie.mailDropped ? `${Math.round(sortie.mailAccuracy * 100)}% on target` : "still aboard"],
    ["Fuel remaining", `${Math.round(plane.fuel)}%`],
    ["Airframe", `${Math.round(100 - plane.damage)}%`],
    ["Sortie time", `${Math.floor(sortie.elapsed / 60)}:${String(Math.floor(sortie.elapsed % 60)).padStart(2, "0")}`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 176 + i * 32;
    ctx.fillStyle = "#9fb4d8";
    ctx.font = "bold 15px Trebuchet MS, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x + 90, ry);
    ctx.fillStyle = CREAM;
    ctx.textAlign = "right";
    ctx.fillText(value, x + cardW - 90, ry);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = GOLD;
  ctx.font = "bold 30px Trebuchet MS, sans-serif";
  ctx.fillText(`SCORE  ${sortie.score.toLocaleString("en-US")}`, w / 2, y + cardH - 58);
  ctx.fillStyle = "#dbe6fa";
  ctx.font = "bold 16px Trebuchet MS, sans-serif";
  ctx.fillText("Press R or click to fly the run again", w / 2, y + cardH - 26);
}

function wrapTextCentred(ctx, text, cx, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, cx, cy);
      line = word;
      cy += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, cx, cy);
}

function drawPaused(ctx, w, h) {
  ctx.fillStyle = "rgba(10,14,30,0.5)";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = CREAM;
  ctx.font = "bold 44px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PAUSED", w / 2, h / 2 - 10);
  ctx.fillStyle = "#dbe6fa";
  ctx.font = "bold 17px Trebuchet MS, sans-serif";
  ctx.fillText("Press P to keep flying", w / 2, h / 2 + 28);
}
