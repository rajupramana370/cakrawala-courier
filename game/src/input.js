// Keyboard and mouse controls. The mouse is a gentle stick: offset from the
// centre of the frame pitches and banks the plane, keys override while held.

export function createControls(canvas) {
  const controls = {
    pitch: 0, roll: 0, throttle: 0.62,
    keys: new Set(),
    mouse: { x: 0, y: 0, active: false },
    pressed: new Set(),
  };

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (!controls.keys.has(key)) controls.pressed.add(key);
    controls.keys.add(key);
  });
  window.addEventListener("keyup", (event) => {
    controls.keys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener("pointermove", (event) => {
    const rect = canvas.getBoundingClientRect();
    controls.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    controls.mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
    controls.mouse.active = true;
  });
  canvas.addEventListener("pointerleave", () => {
    controls.mouse.active = false;
  });
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault();
    controls.throttle = clamp01(controls.throttle - Math.sign(event.deltaY) * 0.06);
  }, { passive: false });

  controls.poll = (dt) => {
    const k = controls.keys;
    let pitch = 0;
    let roll = 0;
    if (controls.mouse.active) {
      roll = deadzone(controls.mouse.x, 0.08) * 0.9;
      pitch = -deadzone(controls.mouse.y, 0.1) * 0.85;
    }
    if (k.has("arrowleft") || k.has("a")) roll = -1;
    if (k.has("arrowright") || k.has("d")) roll = 1;
    if (k.has("arrowup")) pitch = 1;
    if (k.has("arrowdown")) pitch = -1;
    if (k.has("w")) controls.throttle = clamp01(controls.throttle + dt * 0.55);
    if (k.has("s")) controls.throttle = clamp01(controls.throttle - dt * 0.55);
    if (k.has("shift")) controls.throttle = clamp01(controls.throttle + dt * 0.9);
    if (k.has("control")) controls.throttle = clamp01(controls.throttle - dt * 0.9);
    controls.pitch = clamp(pitch, -1, 1);
    controls.roll = clamp(roll, -1, 1);
    const pressed = new Set(controls.pressed);
    controls.pressed.clear();
    return pressed;
  };
  return controls;
}

function deadzone(value, zone) {
  if (Math.abs(value) < zone) return 0;
  return Math.sign(value) * ((Math.abs(value) - zone) / (1 - zone));
}

export function clamp(value, lo, hi) {
  return Math.min(hi, Math.max(lo, value));
}

export function clamp01(value) {
  return clamp(value, 0, 1);
}
