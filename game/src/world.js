// The archipelago: a heightfield of volcanic islands in a warm sea, one flat
// airstrip island to the north, a fishing village to the east, a lighthouse
// rock to the west. Everything is a pure function of (x, z) so the renderer,
// the collision check and the minimap all agree on the same ground.

export const WORLD = {
  seaLevel: 0,
  runway: { x: 0, z: -1500, length: 560, width: 48, heading: Math.PI, elevation: 7 },
  village: { x: 760, z: -620, name: "Kampung Nelayan" },
  lighthouse: { x: -880, z: -980 },
  harbour: { x: 240, z: -1180 },
};

// Island peaks: centre, radius, height. Overlapping cones make ridges.
const PEAKS = [
  { x: 0, z: -1500, r: 620, h: 46 },      // airstrip island (flattened below)
  { x: -420, z: -1750, r: 520, h: 150 },  // volcano shoulder behind the strip
  { x: 760, z: -620, r: 560, h: 128 },    // village island
  { x: 980, z: -330, r: 380, h: 92 },
  { x: -880, z: -980, r: 420, h: 104 },   // lighthouse rock
  { x: -1150, z: -420, r: 460, h: 76 },
  { x: 420, z: 240, r: 520, h: 118 },     // island under the start
  { x: -520, z: 420, r: 580, h: 142 },
  { x: 1250, z: 520, r: 640, h: 168 },
  { x: -1400, z: 900, r: 700, h: 190 },
  { x: 300, z: 1250, r: 760, h: 210 },
  { x: -300, z: -2450, r: 820, h: 240 },  // far northern range
  { x: 1100, z: -1900, r: 700, h: 205 },
  { x: -1600, z: -1700, r: 760, h: 225 },
  { x: 1750, z: -900, r: 620, h: 150 },
  { x: 60, z: -420, r: 300, h: 34 },      // low islet mid-channel
];

function ridgeNoise(x, z) {
  // Cheap deterministic ridges so slopes are not smooth cones.
  return (
    Math.sin(x * 0.011 + z * 0.004) * 7 +
    Math.sin(z * 0.017 - x * 0.006) * 5 +
    Math.sin((x + z) * 0.031) * 2.4
  );
}

export function terrainHeight(x, z) {
  let h = -16;
  for (const p of PEAKS) {
    const dx = x - p.x;
    const dz = z - p.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > p.r * p.r * 2.4) continue;
    const fall = Math.exp(-d2 / (p.r * p.r * 0.42));
    h = Math.max(h, -16 + (p.h + 16) * fall);
  }
  if (h > 2) h += ridgeNoise(x, z) * Math.min(1, h / 90);

  // Flatten the airstrip plateau: blend to runway elevation near the strip.
  const rw = WORLD.runway;
  const along = Math.abs(z - rw.z);
  const across = Math.abs(x - rw.x);
  const flat = smoothstep(430, 210, along) * smoothstep(300, 90, across);
  if (flat > 0) h = h * (1 - flat) + rw.elevation * flat;

  // A gentle shelf for the village so houses sit on readable ground.
  const v = WORLD.village;
  const vd = Math.hypot(x - v.x, z - v.z);
  const vflat = smoothstep(260, 90, vd);
  if (vflat > 0) h = h * (1 - vflat * 0.75) + 16 * (vflat * 0.75);
  return h;
}

export function groundHeight(x, z) {
  return Math.max(WORLD.seaLevel, terrainHeight(x, z));
}

export function smoothstep(edge0, edge1, value) {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// Colour ramp for a terrain quad at sunset: wet sand, grass, jungle, rock,
// and a pale cap on the highest volcanoes, warmed by the low sun.
export function terrainColour(height, slope, jitter) {
  if (height < 1.2) return mix([238, 205, 150], [214, 176, 118], jitter);
  if (height < 9) return mix([196, 186, 112], [158, 168, 88], jitter);
  if (height < 46) return mix([96, 152, 84], [64, 122, 70], jitter);
  if (height < 96) return mix([58, 112, 72], [42, 92, 64], jitter);
  if (height < 150) return mix([96, 96, 88], [74, 78, 76], jitter);
  const cap = mix([150, 138, 128], [226, 214, 196], Math.min(1, (height - 150) / 70));
  return shade(cap, 1 - slope * 0.35);
}

export function seaColour(distance, jitter) {
  const near = [38, 118, 140];
  const far = [64, 96, 148];
  const t = Math.min(1, distance / 2400);
  return shade(mix(near, far, t), 0.94 + jitter * 0.12);
}

export function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function shade(c, f) {
  return [
    Math.min(255, Math.round(c[0] * f)),
    Math.min(255, Math.round(c[1] * f)),
    Math.min(255, Math.round(c[2] * f)),
  ];
}

export function css(c, alpha = 1) {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
}

// Scattered dressing, generated once from a fixed seed: palm and pine trees
// on the slopes, village houses with lit windows, harbour boats. Positions
// are stable between frames, so nothing swims as the camera moves.
export function buildScenery() {
  const trees = [];
  const houses = [];
  const boats = [];
  let seed = 20261220;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 2600 && trees.length < 900; i++) {
    const x = (rand() - 0.5) * 4200;
    const z = -2600 + rand() * 4200;
    const h = terrainHeight(x, z);
    if (h < 3 || h > 105) continue;
    if (Math.abs(x - WORLD.runway.x) < 90 && Math.abs(z - WORLD.runway.z) < 420) continue;
    trees.push({ x, z, h, size: 9 + rand() * 10, palm: h < 26, tone: rand() });
  }
  const v = WORLD.village;
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2;
    const r = 26 + rand() * 150;
    const x = v.x + Math.cos(a) * r;
    const z = v.z + Math.sin(a) * r * 0.8;
    const h = terrainHeight(x, z);
    if (h < 2) continue;
    houses.push({ x, z, h, w: 13 + rand() * 10, tall: 8 + rand() * 7, tone: rand(), lit: rand() > 0.35 });
  }
  for (let i = 0; i < 26; i++) {
    const x = WORLD.harbour.x + (rand() - 0.5) * 620;
    const z = WORLD.harbour.z + (rand() - 0.5) * 420;
    if (terrainHeight(x, z) > -2) continue;
    boats.push({ x, z, heading: rand() * Math.PI * 2, tone: rand() });
  }
  return { trees, houses, boats };
}

export function onRunway(x, z) {
  const rw = WORLD.runway;
  return Math.abs(x - rw.x) <= rw.width / 2 && Math.abs(z - rw.z) <= rw.length / 2;
}

export function runwayAlignment(heading) {
  // 1 when flying straight along the strip in either direction.
  return Math.abs(Math.cos(heading - WORLD.runway.heading));
}
