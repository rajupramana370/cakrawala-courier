// Cakrawala Courier — Island Mail Run. Entry point: wires the world,
// physics, missions, renderer, HUD, input and audio into one evening
// sortie, and stages deterministic scenes for screenshots (?shot=...).

import { buildScenery, groundHeight, onRunway } from "./world.js";
import { freshPlane, stepPlane } from "./physics.js";
import { freshSortie, updateSortie, dropMail, gradeLanding } from "./missions.js";
import { createControls } from "./input.js";
import { createAudio } from "./audio.js";
import { drawScene } from "./render.js";
import { drawHud } from "./hud.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;

const state = {
  w: W,
  h: H,
  mode: "title", // title | flying | paused | ended
  plane: freshPlane(),
  sortie: freshSortie(),
  scenery: buildScenery(),
  controls: createControls(canvas),
  audio: createAudio(),
  cameraMode: "chase",
  particles: [],
  mailSack: null,
  banner: "",
  bannerUntil: 0,
  endTitle: "",
  endText: "",
  endTimer: 0,
  touchdown: null,
  time: 0,
};

function banner(text, seconds = 2.6) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

function restart() {
  state.plane = freshPlane();
  state.sortie = freshSortie();
  state.particles = [];
  state.mailSack = null;
  state.touchdown = null;
  state.endTimer = 0;
  state.controls.throttle = 0.62;
  state.mode = "flying";
  banner("Evening mail run — first gate ahead!", 3);
}

function spawnParticles(x, y, z, count, colour, spread, life, size) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x, y, z,
      vx: (Math.random() - 0.5) * spread,
      vy: Math.random() * spread * 0.5,
      vz: (Math.random() - 0.5) * spread,
      life: life * (0.6 + Math.random() * 0.7),
      colour,
      size: size * (0.7 + Math.random() * 0.7),
    });
  }
}

function handleEvent(event) {
  const { plane, sortie } = state;
  state.audio.event(event);
  if (event === "ring") banner(`Gate threaded! ${sortie.ringsFlown} of 3`);
  if (event === "rings-done") banner("All gates clear — mail drop next, east to the village");
  if (event === "mail-perfect") banner("Mail away — right over the beacon!");
  if (event === "mail-wide") banner("Mail away — the village will walk for that one");
  if (event === "stall") banner("Stall! Nose down, throttle up", 1.8);
  if (event === "liftoff") banner("Airborne again");
  if (event === "touchdown") {
    state.touchdown = {
      sinkRate: plane.verticalSpeed,
      speed: plane.speed,
      alignment: Math.abs(Math.cos(plane.heading - Math.PI)),
      centreOffset: Math.abs(plane.x),
      fuel: plane.fuel,
    };
    spawnParticles(plane.x, plane.y - 1, plane.z, 16, "#e8dcc0", 9, 0.8, 3.4);
    banner(plane.verticalSpeed > -3 ? "Touchdown — smooth as silk" : "Touchdown — the strip felt that");
  }
  if (event === "rough-field") {
    banner("Rough-field arrival — she is bent but whole");
    spawnParticles(plane.x, plane.y, plane.z, 24, "#b98d55", 13, 1, 3.6);
  }
  if (event === "crashed") {
    spawnParticles(plane.x, plane.y + 2, plane.z, 46, "#e4573d", 20, 1.5, 4.6);
    spawnParticles(plane.x, plane.y + 3, plane.z, 30, "#4a4a55", 12, 2.2, 5.4);
    state.endTimer = 1.7;
    state.endTitle = "THE RUN ENDS EARLY";
    state.endText = "The little courier is down in the hills. The mail is safe, the pilot is walking home, and the strip hut kettle stays on for the next attempt.";
  }
  if (event === "ditched") {
    spawnParticles(plane.x, 2, plane.z, 52, "#cfeef5", 18, 1.4, 4.2);
    state.endTimer = 1.7;
    state.endTitle = "DITCHED IN THE CHANNEL";
    state.endText = "A textbook ditching: wings level, nose high, and the fishing boats already turning toward you. The mail sacks float, fortunately.";
  }
}

function finishLanding() {
  const grade = gradeLanding(state.sortie, state.touchdown || {
    sinkRate: -2, speed: 60, alignment: 1, centreOffset: 4, fuel: state.plane.fuel,
  });
  const words = {
    butter: ["BUTTER-SMOOTH ARRIVAL", "The wheels kiss the strip as the last light goes. The village mail is delivered, the logbook gets a gold star, and dinner is still warm."],
    tidy: ["MAIL DELIVERED", "A tidy arrival on the island strip with the evening run complete. The hut keeper signs the logbook and puts the kettle on."],
    firm: ["DOWN, WITH FEELING", "Firm, straight enough, and safely stopped. The mail is delivered and the undercarriage only complains a little."],
    arrived: ["ARRIVED, EVENTUALLY", "Not the landing for the brochure, but the strip, the plane and the mail are all in one piece. That counts."],
  };
  [state.endTitle, state.endText] = words[grade];
  state.mode = "ended";
  state.audio.event("rings-done");
}

function step(dt) {
  state.time += dt;
  const pressed = state.controls.poll(dt);
  const { plane, sortie } = state;

  if (pressed.has("enter") && state.mode === "title") restart();
  if (pressed.has("r") && state.mode !== "title") restart();
  if (pressed.has("p") && (state.mode === "flying" || state.mode === "paused")) {
    state.mode = state.mode === "flying" ? "paused" : "flying";
  }
  if (pressed.has("c")) state.cameraMode = state.cameraMode === "chase" ? "cockpit" : "chase";
  if (pressed.has("m")) banner(state.audio.toggleMute() ? "Sound off" : "Sound on", 1.4);
  if (pressed.has("f") && state.mode === "flying") {
    plane.flaps = !plane.flaps;
    banner(plane.flaps ? "Flaps down — slower, draggier, kinder" : "Flaps up", 1.6);
  }
  if (pressed.has("b") && state.mode === "flying") plane.brake = !plane.brake;
  if (pressed.has(" ") && state.mode === "flying" && sortie.stage === 1 && !state.mailSack) {
    state.mailSack = {
      x: plane.x, y: plane.y - 4, z: plane.z,
      vx: Math.sin(plane.heading) * plane.speed * 0.4,
      vz: Math.cos(plane.heading) * plane.speed * 0.4,
      vy: -2,
    };
    handleEvent(dropMail(sortie, plane));
  }

  if (state.mode === "title") {
    // Gentle autopilot circuit behind the title card.
    plane.heading += dt * 0.05;
    plane.roll = Math.sin(state.time * 0.4) * 0.22;
    plane.pitch = Math.sin(state.time * 0.3) * 0.05;
    plane.x += Math.sin(plane.heading) * 52 * dt;
    plane.z += Math.cos(plane.heading) * 52 * dt;
    plane.y = 265 + Math.sin(state.time * 0.35) * 22;
    return;
  }
  if (state.mode !== "flying") return;

  const events = stepPlane(plane, state.controls, dt);
  for (const event of events) handleEvent(event);
  const sortieEvent = updateSortie(sortie, plane, state.time);
  if (sortieEvent) handleEvent(sortieEvent);

  // Exhaust puffs and a wingtip trail in hard turns.
  if (!plane.crashed && plane.throttle > 0.25 && Math.random() < 0.55) {
    spawnParticles(
      plane.x - Math.sin(plane.heading) * 9,
      plane.y - 1.5,
      plane.z - Math.cos(plane.heading) * 9,
      1, "rgba(240,238,232,0.8)", 1.6, 0.75, 2.6,
    );
  }
  if (Math.abs(plane.roll) > 0.62 && plane.airborne) {
    for (const side of [-1, 1]) {
      spawnParticles(
        plane.x + Math.cos(plane.heading) * side * 15,
        plane.y + 1,
        plane.z - Math.sin(plane.heading) * side * 15,
        1, "rgba(255,250,240,0.85)", 0.8, 0.6, 2.2,
      );
    }
  }

  // The mail sack floats down under its little parachute.
  if (state.mailSack) {
    const sack = state.mailSack;
    sack.vy = Math.max(-9, sack.vy - dt * 14);
    sack.vx *= 1 - dt * 0.8;
    sack.vz *= 1 - dt * 0.8;
    sack.x += sack.vx * dt;
    sack.y += sack.vy * dt;
    sack.z += sack.vz * dt;
    if (sack.y <= groundHeight(sack.x, sack.z) + 2) state.mailSack = null;
  }

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  // Stopped on the strip after the drop: the run is complete.
  if (
    sortie.stage === 2 && plane.rolling && plane.speed < 9 &&
    onRunway(plane.x, plane.z) && state.touchdown
  ) {
    finishLanding();
  }
  if (plane.rolling && plane.speed < 1 && sortie.stage < 2) {
    banner("Stopped short of the mail run — throttle up and go again", 3);
    plane.speed = 1.2;
  }
  if (state.endTimer > 0) {
    state.endTimer -= dt;
    if (state.endTimer <= 0) state.mode = "ended";
  }
  state.audio.update(plane);
}

canvas.addEventListener("pointerdown", () => {
  state.audio.unlock();
  if (state.mode === "title" || state.mode === "ended") restart();
});
window.addEventListener("keydown", () => state.audio.unlock(), { once: true });

// Deterministic scenes for the entry screenshots: real renders of the same
// code, staged at the best moments of the run.
function stageShot(name) {
  const { plane, sortie } = state;
  state.mode = "flying";
  state.time = 12.4;
  if (name === "cover") {
    Object.assign(plane, { x: 18, y: 176, z: 452, heading: Math.PI + 0.05, pitch: 0.03, roll: -0.14, speed: 121, throttle: 0.66, fuel: 88 });
    state.controls.throttle = 0.66;
    sortie.elapsed = 42;
    banner("Evening mail run — first gate ahead!", 99);
  } else if (name === "gates") {
    Object.assign(plane, { x: 128, y: 182, z: -548, heading: Math.PI - 0.24, pitch: 0.05, roll: 0.34, speed: 128, throttle: 0.72, fuel: 76 });
    sortie.ringIndex = 2;
    sortie.ringsFlown = 2;
    sortie.score = 1040;
    state.controls.throttle = 0.72;
    state.controls.roll = 0.36;
    sortie.elapsed = 96;
    banner("Gate threaded! 2 of 3", 99);
  } else if (name === "drop") {
    Object.assign(plane, { x: 428, y: 154, z: -428, heading: 2.09, pitch: -0.02, roll: 0.26, speed: 104, throttle: 0.54, fuel: 63 });
    sortie.stage = 1;
    sortie.ringIndex = 3;
    sortie.ringsFlown = 3;
    sortie.score = 1620;
    state.controls.throttle = 0.54;
    state.controls.roll = 0.28;
    sortie.elapsed = 154;
    state.mailSack = { x: 556, y: 132, z: -498, vx: 4, vy: -8, vz: -6 };
    banner("Mail away — right over the beacon!", 99);
  } else if (name === "landing") {
    Object.assign(plane, { x: 4, y: 64, z: -1018, heading: Math.PI, pitch: -0.055, roll: 0.03, speed: 76, throttle: 0.3, fuel: 41, flaps: true });
    sortie.stage = 2;
    sortie.ringIndex = 3;
    sortie.ringsFlown = 3;
    sortie.mailDropped = true;
    sortie.mailAccuracy = 0.9;
    sortie.score = 2380;
    state.controls.throttle = 0.3;
    state.cameraMode = "cockpit";
    sortie.elapsed = 228;
    banner("Final approach — slow, aligned, gentle", 99);
  }
}

const shot = new URLSearchParams(window.location.search).get("shot");
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) step(dt);
  else {
    state.time += dt * 0.25;
    state.controls.poll(0);
  }
  const view = drawScene(ctx, state);
  drawHud(ctx, state, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
