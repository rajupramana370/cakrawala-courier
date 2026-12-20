// Sunset renderer: a small software 3D pipeline on canvas. Sky, sun and
// clouds first, then the island heightfield, runway, rings and scenery as
// depth-sorted polygons, so the chase camera can bank over real terrain.

import {
  WORLD, terrainHeight, groundHeight, terrainColour, seaColour,
  mix, shade, css, hash2, smoothstep,
} from "./world.js";
import { RINGS, DROP_ZONE } from "./missions.js";
import { drawCourierPlane, drawCockpitNose } from "./aircraft.js";

const HAZE = [246, 178, 128];

export function makeCamera(plane, mode) {
  const back = mode === "cockpit" ? 2 : 42;
  const up = mode === "cockpit" ? 3.4 : 11;
  const fx = Math.sin(plane.heading);
  const fz = Math.cos(plane.heading);
  const pitch = plane.pitch * 0.55 - (mode === "cockpit" ? 0.03 : 0.22);
  return {
    x: plane.x - fx * back,
    y: plane.y + up,
    z: plane.z - fz * back,
    heading: plane.heading,
    pitch,
    roll: plane.roll * 0.42,
  };
}

export function projector(camera, w, h) {
  const cp = Math.cos(camera.pitch);
  const fwd = [Math.sin(camera.heading) * cp, Math.sin(camera.pitch), Math.cos(camera.heading) * cp];
  const right0 = [-Math.cos(camera.heading), 0, Math.sin(camera.heading)];
  const up0 = [
    right0[1] * fwd[2] - right0[2] * fwd[1],
    right0[2] * fwd[0] - right0[0] * fwd[2],
    right0[0] * fwd[1] - right0[1] * fwd[0],
  ];
  const cr = Math.cos(camera.roll);
  const sr = Math.sin(camera.roll);
  const right = right0.map((v, i) => v * cr + up0[i] * sr);
  const up = up0.map((v, i) => v * cr - right0[i] * sr);
  const focal = h * 1.18;
  return {
    focal,
    project(x, y, z) {
      const dx = x - camera.x;
      const dy = y - camera.y;
      const dz = z - camera.z;
      const depth = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      if (depth < 2) return null;
      const cx = dx * right[0] + dy * right[1] + dz * right[2];
      const cy = dx * up[0] + dy * up[1] + dz * up[2];
      return {
        x: w / 2 + (cx / depth) * focal,
        y: h / 2 - (cy / depth) * focal,
        depth,
        scale: focal / depth,
      };
    },
    direction(dx, dy, dz) {
      const depth = dx * fwd[0] + dy * fwd[1] + dz * fwd[2];
      if (depth < 0.05) return null;
      const cx = dx * right[0] + dy * right[1] + dz * right[2];
      const cy = dx * up[0] + dy * up[1] + dz * up[2];
      return { x: w / 2 + (cx / depth) * focal, y: h / 2 - (cy / depth) * focal };
    },
  };
}

export function drawScene(ctx, state) {
  const { w, h, plane, sortie, scenery, time, cameraMode } = state;
  const camera = makeCamera(plane, cameraMode);
  if (plane.shake > 0) {
    camera.x += Math.sin(time * 61) * plane.shake * 0.7;
    camera.y += Math.cos(time * 53) * plane.shake * 0.7;
  }
  const view = projector(camera, w, h);
  drawSky(ctx, view, w, h, time);
  drawClouds(ctx, view, time);
  drawBirds(ctx, view, time);

  const items = [];
  collectTerrain(items, plane);
  collectRunway(items, time);
  collectRings(items, sortie, time);
  collectBeacon(items, sortie, time);
  collectScenery(items, scenery, plane, time);
  collectParticles(items, state.particles);
  if (state.mailSack) collectMailSack(items, state.mailSack);
  items.sort((a, b) => b.depth - a.depth);
  for (const item of items) item.draw(ctx, view);

  drawPlaneShadow(ctx, view, plane);
  if (cameraMode === "cockpit") {
    drawCockpitNose(ctx, w, h, plane, time);
  } else {
    const anchor = view.project(plane.x, plane.y, plane.z);
    if (anchor) {
      const scale = Math.min(0.72, Math.max(0.5, anchor.scale * 0.034));
      drawCourierPlane(ctx, anchor.x, anchor.y + 34, scale, plane, time, state.controls);
    }
  }
  return view;
}

function drawSky(ctx, view, w, h, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, "#2c3a6e");
  grad.addColorStop(0.34, "#6a5a9e");
  grad.addColorStop(0.55, "#c96a7d");
  grad.addColorStop(0.72, "#f29a63");
  grad.addColorStop(0.86, "#ffc98a");
  grad.addColorStop(1, "#ffe3ae");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Early stars in the upper sky.
  ctx.fillStyle = "rgba(255,250,230,0.8)";
  for (let i = 0; i < 70; i++) {
    const x = hash2(i, 7) * w;
    const y = hash2(i, 13) * h * 0.34;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + i));
    ctx.globalAlpha = tw * (1 - y / (h * 0.4));
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;

  // The sun sits low over the western sea; a glitter path follows it.
  const sun = view.direction(-0.44, 0.11, -0.86);
  if (sun && sun.x > -240 && sun.x < w + 240) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 330);
    glow.addColorStop(0, "rgba(255,236,180,0.95)");
    glow.addColorStop(0.18, "rgba(255,196,110,0.55)");
    glow.addColorStop(1, "rgba(255,160,90,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 340, sun.y - 340, 680, 680);
    ctx.fillStyle = "#fff3cf";
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,214,140,0.85)";
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 54, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

const CLOUDS = [];
for (let i = 0; i < 42; i++) {
  CLOUDS.push({
    x: (hash2(i, 31) - 0.5) * 5600,
    y: 540 + hash2(i, 37) * 340,
    z: -3200 + hash2(i, 41) * 5200,
    size: 95 + hash2(i, 43) * 150,
    tone: hash2(i, 47),
  });
}

function drawClouds(ctx, view, time) {
  const sorted = CLOUDS
    .map((c) => ({ c, p: view.project(c.x + time * 4, c.y, c.z) }))
    .filter((e) => e.p && e.p.depth > 240)
    .sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of sorted) {
    const s = c.size * p.scale;
    if (s < 14 || p.x < -s * 2 || p.x > 1600) continue;
    const base = mix([255, 196, 168], [214, 164, 196], c.tone);
    const alpha = Math.min(0.6, 620 / p.depth);
    for (let puff = 0; puff < 6; puff++) {
      const ox = (hash2(c.x, puff) - 0.5) * s * 1.7;
      const oy = (hash2(c.z, puff) - 0.5) * s * 0.34;
      const r = s * (0.24 + hash2(puff, c.y) * 0.22);
      ctx.fillStyle = css(shade(base, 0.92 + puff * 0.03), alpha);
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, r * 1.55, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = css([255, 226, 196], alpha * 0.75);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - s * 0.13, s * 0.72, s * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBirds(ctx, view, time) {
  ctx.strokeStyle = "rgba(38,34,52,0.85)";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const bx = -700 + ((time * 26 + i * 46) % 1500);
    const by = 330 + Math.sin(time * 0.9 + i) * 16 + (i % 3) * 22;
    const bz = -1250 - (i % 4) * 90;
    const p = view.project(bx, by, bz);
    if (!p) continue;
    const flap = Math.sin(time * 9 + i * 1.7) * 7 * p.scale;
    const wing = 17 * p.scale;
    ctx.beginPath();
    ctx.moveTo(p.x - wing, p.y + flap);
    ctx.quadraticCurveTo(p.x - wing * 0.4, p.y - 3 * p.scale, p.x, p.y);
    ctx.quadraticCurveTo(p.x + wing * 0.4, p.y - 3 * p.scale, p.x + wing, p.y + flap);
    ctx.stroke();
  }
}

function collectTerrain(items, plane) {
  const step = 72;
  const half = 1656;
  const originX = Math.round(plane.x / step) * step;
  const originZ = Math.round(plane.z / step) * step;
  for (let gz = -half; gz < half; gz += step) {
    for (let gx = -half; gx < half; gx += step) {
      const x = originX + gx;
      const z = originZ + gz;
      const cx = x + step / 2;
      const cz = z + step / 2;
      const dist = Math.hypot(cx - plane.x, cz - plane.z);
      if (dist > 1750) continue;
      items.push({
        depth: dist,
        draw(ctx, view) {
          const corners = [
            [x, z], [x + step, z], [x + step, z + step], [x, z + step],
          ].map(([px, pz]) => {
            const hgt = terrainHeight(px, pz);
            return { hgt, p: view.project(px, Math.max(0, hgt), pz) };
          });
          if (corners.some((c) => !c.p)) return;
          const avg = corners.reduce((s, c) => s + c.hgt, 0) / 4;
          const jitter = hash2(Math.round(x / step), Math.round(z / step));
          let colour;
          if (avg < 0.7) {
            colour = seaColour(dist, jitter);
            // Sun glitter on the western water.
            if (cx < plane.x - 120 && jitter > 0.86) colour = mix(colour, [255, 196, 120], 0.5);
          } else {
            const slope = Math.min(1, Math.abs(corners[0].hgt - corners[2].hgt) / 46);
            colour = terrainColour(avg, slope, jitter);
            const sunFace = 0.9 + Math.max(-0.16, Math.min(0.2, (corners[3].hgt - corners[1].hgt) / 160));
            colour = shade(colour, sunFace);
          }
          const fog = smoothstep(650, 1750, dist) * 0.72;
          colour = mix(colour, HAZE, fog);
          ctx.fillStyle = css(colour);
          ctx.beginPath();
          ctx.moveTo(corners[0].p.x, corners[0].p.y);
          for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].p.x, corners[i].p.y);
          ctx.closePath();
          ctx.fill();
          // A hairline of the same colour seals seams between quads.
          ctx.strokeStyle = css(colour);
          ctx.lineWidth = 1.4;
          ctx.stroke();
        },
      });
    }
  }
}

function polygon(ctx, view, points, fill) {
  const projected = points.map(([x, y, z]) => view.project(x, y, z));
  if (projected.some((p) => !p)) return null;
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(projected[0].x, projected[0].y);
  for (let i = 1; i < projected.length; i++) ctx.lineTo(projected[i].x, projected[i].y);
  ctx.closePath();
  ctx.fill();
  return projected;
}

function collectRunway(items, time) {
  const rw = WORLD.runway;
  const y = rw.elevation + 0.6;
  const hw = rw.width / 2;
  const hl = rw.length / 2;
  items.push({
    depth: 60,
    draw(ctx, view) {
      // Apron and strip.
      polygon(ctx, view, [
        [rw.x - hw - 26, y - 0.3, rw.z - hl - 30], [rw.x + hw + 26, y - 0.3, rw.z - hl - 30],
        [rw.x + hw + 26, y - 0.3, rw.z + hl + 30], [rw.x - hw - 26, y - 0.3, rw.z + hl + 30],
      ], "#8a7a5c");
      polygon(ctx, view, [
        [rw.x - hw, y, rw.z - hl], [rw.x + hw, y, rw.z - hl],
        [rw.x + hw, y, rw.z + hl], [rw.x - hw, y, rw.z + hl],
      ], "#3c414d");
      // Threshold piano keys at both ends.
      for (const end of [-1, 1]) {
        for (let i = -3; i <= 3; i++) {
          if (i === 0) continue;
          const tx = rw.x + i * 6.4;
          const tz = rw.z + end * (hl - 22);
          polygon(ctx, view, [
            [tx - 2.1, y + 0.15, tz - 17], [tx + 2.1, y + 0.15, tz - 17],
            [tx + 2.1, y + 0.15, tz + 17], [tx - 2.1, y + 0.15, tz + 17],
          ], "#f4ecd8");
        }
      }
      // Centreline dashes.
      for (let dz = -hl + 70; dz < hl - 60; dz += 56) {
        polygon(ctx, view, [
          [rw.x - 1.5, y + 0.15, rw.z + dz], [rw.x + 1.5, y + 0.15, rw.z + dz],
          [rw.x + 1.5, y + 0.15, rw.z + dz + 30], [rw.x - 1.5, y + 0.15, rw.z + dz + 30],
        ], "#ffe9a8");
      }
      // Edge lights, lit amber for the dusk arrival.
      for (let dz = -hl; dz <= hl; dz += 56) {
        for (const side of [-1, 1]) {
          const p = view.project(rw.x + side * (hw + 4), y + 1.6, rw.z + dz);
          if (!p) continue;
          const r = Math.max(1.6, 3.4 * p.scale);
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
          glow.addColorStop(0, "rgba(255,214,120,0.95)");
          glow.addColorStop(1, "rgba(255,170,60,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fff3cf";
          ctx.beginPath();
          ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      drawStripHut(ctx, view, time);
      drawWindsock(ctx, view, time);
    },
  });
}

function drawStripHut(ctx, view, time) {
  const base = view.project(152, WORLD.runway.elevation, -1580);
  if (!base) return;
  const s = base.scale;
  const w = 56 * s;
  const hgt = 31 * s;
  ctx.fillStyle = "#e8dcc0";
  ctx.fillRect(base.x - w / 2, base.y - hgt, w, hgt);
  ctx.fillStyle = "#a34a36";
  ctx.beginPath();
  ctx.moveTo(base.x - w * 0.62, base.y - hgt);
  ctx.lineTo(base.x, base.y - hgt - 26 * s);
  ctx.lineTo(base.x + w * 0.62, base.y - hgt);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffd977";
  ctx.fillRect(base.x - w * 0.3, base.y - hgt * 0.72, w * 0.2, hgt * 0.34);
  ctx.fillRect(base.x + w * 0.12, base.y - hgt * 0.72, w * 0.2, hgt * 0.34);
  ctx.fillStyle = "#5a3c23";
  ctx.font = `bold ${Math.max(9, 17 * s)}px Trebuchet MS, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText("POS UDARA", base.x, base.y - hgt - 32 * s);
}

function drawWindsock(ctx, view, time) {
  const base = view.project(-96, WORLD.runway.elevation, -1410);
  const top = view.project(-96, WORLD.runway.elevation + 21, -1410);
  if (!base || !top) return;
  ctx.strokeStyle = "#e8e2d2";
  ctx.lineWidth = Math.max(1.4, 3 * base.scale);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  const flap = Math.sin(time * 6) * 4 * base.scale;
  const len = 31 * base.scale;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? "#f4ecd8" : "#e4573d";
    const x0 = top.x + (len / 4) * i;
    const x1 = top.x + (len / 4) * (i + 1);
    const r0 = (8 - i * 1.6) * base.scale;
    const r1 = (8 - (i + 1) * 1.6) * base.scale;
    ctx.beginPath();
    ctx.moveTo(x0, top.y - r0 + flap * (i / 4));
    ctx.lineTo(x1, top.y - r1 + flap * ((i + 1) / 4));
    ctx.lineTo(x1, top.y + r1 + flap * ((i + 1) / 4));
    ctx.lineTo(x0, top.y + r0 + flap * (i / 4));
    ctx.closePath();
    ctx.fill();
  }
}

function collectRings(items, sortie, time) {
  RINGS.forEach((ring, index) => {
    items.push({
      depth: 40 + index,
      draw(ctx, view) {
        const state = index < sortie.ringIndex || sortie.stage > 0
          ? "done"
          : index === sortie.ringIndex ? "next" : "later";
        const pulse = state === "next" ? 1 + Math.sin(time * 4.4) * 0.035 : 1;
        const points = [];
        for (let i = 0; i <= 36; i++) {
          const a = (i / 36) * Math.PI * 2;
          points.push(view.project(
            ring.x + Math.cos(a) * ring.r * pulse,
            ring.y + Math.sin(a) * ring.r * pulse,
            ring.z,
          ));
        }
        if (points.some((p) => !p)) return;
        const scale = points[0].scale;
        const colour = state === "next" ? "#ffd94d" : state === "done" ? "#37e0b0" : "#f4f7ff";
        // Glow pass, then the bright core, then alternating band segments.
        for (const [width, style] of [
          [Math.max(5, 15 * scale), colour + "44"],
          [Math.max(3, 7.5 * scale), colour],
        ]) {
          ctx.strokeStyle = style;
          ctx.lineWidth = width;
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(points[0].x, points[0].y);
          for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
        ctx.strokeStyle = state === "next" ? "#e4573d" : "rgba(70,80,110,0.8)";
        ctx.lineWidth = Math.max(3, 7.5 * scale);
        for (let i = 0; i < 36; i += 6) {
          ctx.beginPath();
          ctx.moveTo(points[i].x, points[i].y);
          ctx.lineTo(points[i + 3].x, points[i + 3].y);
          ctx.stroke();
        }
        // Corner balloons keep the gate readable from far off.
        for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
          const p = view.project(ring.x + Math.cos(a) * ring.r, ring.y + Math.sin(a) * ring.r, ring.z);
          if (!p) continue;
          const r = Math.max(3, 8 * p.scale);
          ctx.fillStyle = state === "next" ? "#e4573d" : "#8fa3c8";
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          ctx.beginPath();
          ctx.arc(p.x - r * 0.3, p.y - r * 0.3, r * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
        if (state === "next") {
          const top = view.project(ring.x, ring.y - ring.r - 24, ring.z);
          if (top) {
            ctx.fillStyle = "rgba(20,24,44,0.72)";
            const label = ring.label.toUpperCase();
            ctx.font = "bold 15px Trebuchet MS, sans-serif";
            const tw = ctx.measureText(label).width + 22;
            roundRect(ctx, top.x - tw / 2, top.y - 15, tw, 26, 13);
            ctx.fill();
            ctx.fillStyle = "#ffe9a8";
            ctx.textAlign = "center";
            ctx.fillText(label, top.x, top.y + 3);
          }
        }
      },
    });
  });
}

function collectBeacon(items, sortie, time) {
  if (sortie.stage !== 1) return;
  items.push({
    depth: 55,
    draw(ctx, view) {
      const ground = groundHeight(DROP_ZONE.x, DROP_ZONE.z);
      const base = view.project(DROP_ZONE.x, ground + 2, DROP_ZONE.z);
      const top = view.project(DROP_ZONE.x, ground + 230, DROP_ZONE.z);
      if (!base || !top) return;
      const beam = ctx.createLinearGradient(base.x, base.y, top.x, top.y);
      beam.addColorStop(0, "rgba(255,217,77,0.5)");
      beam.addColorStop(1, "rgba(255,217,77,0)");
      ctx.fillStyle = beam;
      const bw = Math.max(7, 26 * base.scale);
      ctx.beginPath();
      ctx.moveTo(base.x - bw, base.y);
      ctx.lineTo(top.x - bw * 0.25, top.y);
      ctx.lineTo(top.x + bw * 0.25, top.y);
      ctx.lineTo(base.x + bw, base.y);
      ctx.closePath();
      ctx.fill();
      // Ground target circle with a pulsing rim.
      const ringPoints = [];
      for (let i = 0; i <= 40; i++) {
        const a = (i / 40) * Math.PI * 2;
        ringPoints.push(view.project(
          DROP_ZONE.x + Math.cos(a) * DROP_ZONE.r * 0.62,
          ground + 3,
          DROP_ZONE.z + Math.sin(a) * DROP_ZONE.r * 0.62,
        ));
      }
      if (ringPoints.every(Boolean)) {
        ctx.strokeStyle = `rgba(255,217,77,${0.65 + Math.sin(time * 5) * 0.3})`;
        ctx.lineWidth = Math.max(2.4, 6 * base.scale);
        ctx.beginPath();
        ctx.moveTo(ringPoints[0].x, ringPoints[0].y);
        for (const p of ringPoints.slice(1)) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(20,24,44,0.72)";
      ctx.font = "bold 15px Trebuchet MS, sans-serif";
      const label = "MAIL DROP — KAMPUNG NELAYAN";
      const tw = ctx.measureText(label).width + 22;
      roundRect(ctx, base.x - tw / 2, base.y + 14, tw, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#ffe9a8";
      ctx.textAlign = "center";
      ctx.fillText(label, base.x, base.y + 32);
    },
  });
}

function collectScenery(items, scenery, plane, time) {
  for (const tree of scenery.trees) {
    const dist = Math.hypot(tree.x - plane.x, tree.z - plane.z);
    if (dist > 1350) continue;
    items.push({
      depth: dist,
      draw(ctx, view) {
        const base = view.project(tree.x, tree.h, tree.z);
        if (!base) return;
        const s = base.scale * tree.size;
        if (s < 2.2) return;
        const fog = smoothstep(650, 1500, dist) * 0.6;
        ctx.strokeStyle = css(mix([96, 66, 40], HAZE, fog));
        ctx.lineWidth = Math.max(1.2, s * 0.14);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(base.x + (tree.palm ? s * 0.22 : 0), base.y - s);
        ctx.stroke();
        if (tree.palm) {
          ctx.strokeStyle = css(mix([46, 128, 74], HAZE, fog));
          ctx.lineWidth = Math.max(1.4, s * 0.13);
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + tree.tone;
            ctx.beginPath();
            ctx.moveTo(base.x + s * 0.22, base.y - s);
            ctx.quadraticCurveTo(
              base.x + s * 0.22 + Math.cos(a) * s * 0.75,
              base.y - s - Math.abs(Math.sin(a)) * s * 0.34,
              base.x + s * 0.22 + Math.cos(a) * s * 1.05,
              base.y - s + s * 0.3,
            );
            ctx.stroke();
          }
        } else {
          const greens = [[38, 102, 62], [52, 122, 70], [30, 88, 58]];
          ctx.fillStyle = css(mix(greens[Math.floor(tree.tone * 3)], HAZE, fog));
          for (const [ox, oy, r] of [[0, -1.25, 0.62], [-0.4, -0.95, 0.46], [0.4, -0.95, 0.46]]) {
            ctx.beginPath();
            ctx.arc(base.x + ox * s, base.y + oy * s, r * s, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      },
    });
  }

  for (const house of scenery.houses) {
    const dist = Math.hypot(house.x - plane.x, house.z - plane.z);
    if (dist > 1500) continue;
    items.push({
      depth: dist,
      draw(ctx, view) {
        const base = view.project(house.x, house.h, house.z);
        if (!base) return;
        const s = base.scale;
        const w = house.w * s;
        const hgt = house.tall * s;
        if (w < 2.4) return;
        const walls = [[238, 222, 196], [222, 198, 168], [206, 220, 214], [240, 206, 178]][Math.floor(house.tone * 4)];
        ctx.fillStyle = css(walls);
        ctx.fillRect(base.x - w / 2, base.y - hgt, w, hgt);
        ctx.fillStyle = house.tone > 0.5 ? "#a34a36" : "#7a4a34";
        ctx.beginPath();
        ctx.moveTo(base.x - w * 0.62, base.y - hgt);
        ctx.lineTo(base.x, base.y - hgt - w * 0.42);
        ctx.lineTo(base.x + w * 0.62, base.y - hgt);
        ctx.closePath();
        ctx.fill();
        if (house.lit && w > 7) {
          ctx.fillStyle = "#ffd977";
          ctx.fillRect(base.x - w * 0.28, base.y - hgt * 0.66, w * 0.18, hgt * 0.3);
          ctx.fillRect(base.x + w * 0.1, base.y - hgt * 0.66, w * 0.18, hgt * 0.3);
        }
      },
    });
  }

  for (const boat of scenery.boats) {
    const dist = Math.hypot(boat.x - plane.x, boat.z - plane.z);
    if (dist > 1500) continue;
    items.push({
      depth: dist,
      draw(ctx, view) {
        const p = view.project(boat.x, 0, boat.z);
        if (!p) return;
        const s = p.scale;
        if (s < 0.05) return;
        ctx.fillStyle = boat.tone > 0.5 ? "#7a4a34" : "#31556e";
        ctx.beginPath();
        ctx.moveTo(p.x - 22 * s, p.y);
        ctx.lineTo(p.x + 22 * s, p.y);
        ctx.lineTo(p.x + 14 * s, p.y + 7 * s);
        ctx.lineTo(p.x - 14 * s, p.y + 7 * s);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "rgba(250,244,226,0.95)";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - 34 * s);
        ctx.lineTo(p.x, p.y - 2 * s);
        ctx.lineTo(p.x + 17 * s, p.y - 2 * s);
        ctx.closePath();
        ctx.fill();
      },
    });
  }

  // Lighthouse on the western rock, beam sweeping the channel.
  const lh = WORLD.lighthouse;
  const lhGround = groundHeight(lh.x, lh.z);
  items.push({
    depth: Math.hypot(lh.x - plane.x, lh.z - plane.z),
    draw(ctx, view) {
      const base = view.project(lh.x, lhGround, lh.z);
      const top = view.project(lh.x, lhGround + 74, lh.z);
      if (!base || !top) return;
      const s = base.scale;
      const bw = 17 * s;
      const tw = 11 * s;
      for (let i = 0; i < 5; i++) {
        const t0 = i / 5;
        const t1 = (i + 1) / 5;
        ctx.fillStyle = i % 2 ? "#e4573d" : "#f4ecd8";
        ctx.beginPath();
        ctx.moveTo(base.x - bw + (bw - tw) * t0, base.y + (top.y - base.y) * t0);
        ctx.lineTo(base.x + bw - (bw - tw) * t0, base.y + (top.y - base.y) * t0);
        ctx.lineTo(base.x + bw - (bw - tw) * t1, base.y + (top.y - base.y) * t1);
        ctx.lineTo(base.x - bw + (bw - tw) * t1, base.y + (top.y - base.y) * t1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#2c3244";
      ctx.fillRect(top.x - tw * 1.25, top.y - 12 * s, tw * 2.5, 12 * s);
      const lampY = top.y - 18 * s;
      const beamAngle = time * 0.55;
      const beamLen = 340 * s;
      const beam = ctx.createLinearGradient(top.x, lampY, top.x + Math.cos(beamAngle) * beamLen, lampY + Math.sin(beamAngle) * beamLen * 0.24);
      beam.addColorStop(0, "rgba(255,240,190,0.5)");
      beam.addColorStop(1, "rgba(255,240,190,0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(top.x, lampY);
      ctx.lineTo(top.x + Math.cos(beamAngle) * beamLen, lampY + Math.sin(beamAngle) * beamLen * 0.24 - 26 * s);
      ctx.lineTo(top.x + Math.cos(beamAngle) * beamLen, lampY + Math.sin(beamAngle) * beamLen * 0.24 + 26 * s);
      ctx.closePath();
      ctx.fill();
      const glow = ctx.createRadialGradient(top.x, lampY, 0, top.x, lampY, 34 * s);
      glow.addColorStop(0, "rgba(255,246,200,1)");
      glow.addColorStop(1, "rgba(255,220,140,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(top.x, lampY, 34 * s, 0, Math.PI * 2);
      ctx.fill();
    },
  });
}

function collectParticles(items, particles) {
  for (const p of particles) {
    items.push({
      depth: 30,
      draw(ctx, view) {
        const at = view.project(p.x, p.y, p.z);
        if (!at) return;
        ctx.fillStyle = p.colour;
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.beginPath();
        ctx.arc(at.x, at.y, Math.max(1.4, p.size * at.scale), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      },
    });
  }
}

function collectMailSack(items, sack) {
  items.push({
    depth: 28,
    draw(ctx, view) {
      const p = view.project(sack.x, sack.y, sack.z);
      if (!p) return;
      const s = Math.max(4, 13 * p.scale);
      ctx.strokeStyle = "rgba(250,244,226,0.9)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - s * 1.7);
      ctx.lineTo(p.x, p.y);
      ctx.moveTo(p.x + s, p.y - s * 1.7);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = "#f4ecd8";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - s * 1.8, s * 1.25, s * 0.5, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#b98d55";
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + s * 0.4, s * 0.72, s * 0.58, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5a3c23";
      ctx.font = `bold ${Math.max(8, s * 0.62)}px Trebuchet MS, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("MAIL", p.x, p.y + s * 0.62);
    },
  });
}

function drawPlaneShadow(ctx, view, plane) {
  const ground = groundHeight(plane.x, plane.z);
  const height = plane.y - ground;
  if (height > 420) return;
  const p = view.project(plane.x + height * 0.24, ground + 0.8, plane.z + height * 0.1);
  if (!p) return;
  const alpha = Math.max(0.05, 0.34 - height / 900);
  ctx.fillStyle = `rgba(18,26,40,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, Math.max(8, 30 * p.scale), Math.max(3, 9 * p.scale), plane.roll * 0.4, 0, Math.PI * 2);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
