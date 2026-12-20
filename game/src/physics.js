// Flight model for a small high-wing mail plane: throttle discipline, a
// honest stall, crosswind gusts off the sea, fuel burn and damage. Units:
// metres, knots, radians. Heading 0 faces +Z, PI faces the northern strip.

import { groundHeight, onRunway, runwayAlignment, terrainHeight } from "./world.js";

export const LIMITS = {
  stallSpeed: 54,
  maxSpeed: 178,
  rotateSpeed: 58,
  flapLift: 9,
};

export function freshPlane() {
  return {
    x: 0, y: 208, z: 640,
    heading: Math.PI, pitch: 0.02, roll: 0,
    speed: 118, throttle: 0.62, verticalSpeed: 0,
    fuel: 100, damage: 0,
    airborne: true, rolling: false, crashed: false, ditched: false,
    stall: false, flaps: false, brake: false,
    gustPhase: 0, shake: 0,
  };
}

export function stepPlane(plane, controls, dt) {
  const events = [];
  if (plane.crashed) return events;
  plane.gustPhase += dt;

  // Throttle spools toward the lever; an empty tank spools to silence.
  const lever = plane.fuel > 0 ? controls.throttle : 0;
  plane.throttle += (lever - plane.throttle) * Math.min(1, dt * 1.6);
  if (plane.fuel > 0) plane.fuel = Math.max(0, plane.fuel - dt * (0.22 + plane.throttle * 0.85));

  // Pitch and roll answer the stick, softer at low speed, firmer in cruise.
  const authority = 0.45 + Math.min(1, plane.speed / 130) * 0.75;
  const targetPitch = controls.pitch * 0.42;
  const targetRoll = controls.roll * 0.95;
  plane.pitch += (targetPitch - plane.pitch) * Math.min(1, dt * 2.6 * authority);
  plane.roll += (targetRoll - plane.roll) * Math.min(1, dt * 3.4 * authority);

  // Banked lift turns the nose; the turn tightens as speed falls.
  if (plane.airborne) {
    const turnRate = Math.sin(plane.roll) * 0.62 * (105 / Math.max(55, plane.speed));
    plane.heading -= turnRate * dt;
  }

  // Energy: thrust, drag, flap drag, and gravity trading speed for height.
  const thrust = plane.throttle * 46;
  const drag = 0.00135 * plane.speed * plane.speed + (plane.flaps ? 5.2 : 0);
  const gravity = Math.sin(plane.pitch) * 30;
  plane.speed += (thrust - drag - gravity) * dt;
  if (plane.rolling) {
    plane.speed -= dt * (plane.brake ? 26 : 5.5);
    if (plane.throttle > 0.55) plane.speed += dt * 14;
  }
  plane.speed = Math.max(0, Math.min(LIMITS.maxSpeed, plane.speed));

  // Stall: below flying speed the wing lets go, nose drops, frame shakes.
  const stallLine = LIMITS.stallSpeed - (plane.flaps ? LIMITS.flapLift : 0);
  const wasStalled = plane.stall;
  plane.stall = plane.airborne && plane.speed < stallLine;
  if (plane.stall) {
    plane.pitch -= dt * 0.38;
    plane.shake = Math.min(1, plane.shake + dt * 2.4);
    if (!wasStalled) events.push("stall");
  } else {
    plane.shake = Math.max(0, plane.shake - dt * 2.2);
  }

  const metresPerSecond = plane.speed * 0.514;
  const liftFactor = plane.stall ? 0.5 : 1;
  plane.verticalSpeed = Math.sin(plane.pitch) * metresPerSecond * liftFactor;
  // Induced sink: slow flight settles even with the nose level, so a
  // flare floats only while the speed lasts.
  if (plane.airborne) plane.verticalSpeed -= Math.max(0, 98 - plane.speed) * 0.05;
  if (plane.airborne && plane.speed < stallLine + 14) {
    plane.verticalSpeed -= (stallLine + 14 - plane.speed) * 0.16;
  }

  // Sea breeze: a steady push from the west plus slow gusts.
  const windX = 3.4 + Math.sin(plane.gustPhase * 0.7) * 1.8;
  const windZ = Math.cos(plane.gustPhase * 0.43) * 1.2;

  plane.x += (Math.sin(plane.heading) * metresPerSecond + windX) * dt;
  plane.z += (Math.cos(plane.heading) * metresPerSecond + windZ) * dt;
  if (plane.airborne) plane.y += plane.verticalSpeed * dt;
  plane.y = Math.min(plane.y, 1400);

  // Ground contact decides landing, bounce, ditching or a bad day.
  const ground = groundHeight(plane.x, plane.z);
  const clearance = plane.y - ground;
  if (plane.airborne && clearance <= 2.2) {
    const overWater = terrainHeight(plane.x, plane.z) < 0.5;
    const sink = plane.verticalSpeed;
    const aligned = runwayAlignment(plane.heading);
    if (overWater) {
      plane.crashed = true;
      plane.ditched = true;
      plane.y = 1.5;
      events.push("ditched");
    } else if (onRunway(plane.x, plane.z) && aligned > 0.72 && sink > -9.5 && plane.speed < 118) {
      plane.airborne = false;
      plane.rolling = true;
      plane.y = ground + 2.2;
      plane.pitch = 0;
      plane.roll = 0;
      const firmness = Math.max(0, -sink - 3.2);
      plane.damage = Math.min(100, plane.damage + firmness * 7 + (1 - aligned) * 34);
      events.push("touchdown");
    } else if (sink > -3.4 && plane.speed < 82 && !overWater) {
      // A rough-field arrival: survivable, bent, and scored as damage.
      plane.airborne = false;
      plane.rolling = true;
      plane.y = ground + 2.2;
      plane.pitch = 0;
      plane.damage = Math.min(100, plane.damage + 26);
      events.push("rough-field");
    } else {
      plane.crashed = true;
      plane.y = ground + 1.6;
      plane.damage = 100;
      events.push("crashed");
    }
  }

  if (plane.rolling) {
    plane.y = groundHeight(plane.x, plane.z) + 2.2;
    plane.heading -= controls.roll * dt * 0.22 * Math.min(1, plane.speed / 40);
    if (plane.speed >= LIMITS.rotateSpeed && controls.pitch > 0.25 && plane.throttle > 0.6) {
      plane.airborne = true;
      plane.rolling = false;
      plane.y += 3;
      events.push("liftoff");
    }
    if (plane.speed <= 0.4 && plane.throttle < 0.2) plane.speed = 0;
  }

  if (plane.damage >= 100 && !plane.crashed) {
    plane.crashed = true;
    events.push("crashed");
  }
  return events;
}

export function altitudeFeet(plane) {
  return Math.max(0, Math.round((plane.y - groundHeight(plane.x, plane.z)) * 3.281));
}

export function headingDegrees(plane) {
  // Compass card: north (toward the strip, -Z) reads 360, east 090.
  const deg = 180 - (plane.heading * 180) / Math.PI;
  return Math.round(((deg % 360) + 360) % 360);
}
