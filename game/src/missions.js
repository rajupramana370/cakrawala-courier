// The evening mail run: three sorties in one flight. Thread the harbour
// rings, drop the mail sack over the village beacon, then put the little
// courier down on the island strip before the fuel and the light run out.

export const RINGS = [
  { x: 60, y: 150, z: 120, r: 46, label: "Harbour Gate" },
  { x: -140, y: 190, z: -360, r: 44, label: "Channel Gate" },
  { x: 230, y: 165, z: -760, r: 42, label: "Lighthouse Gate" },
];

export const DROP_ZONE = { x: 760, y: 95, z: -620, r: 150, label: "Kampung Nelayan beacon" };

export function freshSortie() {
  return {
    stage: 0, // 0 rings, 1 mail drop, 2 landing, 3 complete
    ringIndex: 0,
    ringsFlown: 0,
    mailDropped: false,
    mailAccuracy: 0,
    score: 0,
    elapsed: 0,
    message: "",
    messageUntil: 0,
  };
}

export function objectiveOf(sortie) {
  if (sortie.stage === 0) {
    const ring = RINGS[sortie.ringIndex];
    return { text: `Fly through the ${ring.label}  (${sortie.ringsFlown + 1} of ${RINGS.length})`, target: ring };
  }
  if (sortie.stage === 1) {
    return { text: "Drop the mail over the village beacon — SPACE in the green window", target: DROP_ZONE };
  }
  if (sortie.stage === 2) {
    return { text: "Land on the island strip: slow, aligned, gentle. Flaps F, brake B once rolling", target: { x: 0, y: 12, z: -1500 } };
  }
  return { text: "Mail delivered. The kettle is on at the strip hut.", target: null };
}

// Returns an event string when the sortie advances, else null. The caller
// turns events into sound, score popups and banner text.
export function updateSortie(sortie, plane, now) {
  sortie.elapsed += 1 / 60;
  if (sortie.stage === 0) {
    const ring = RINGS[sortie.ringIndex];
    const d = Math.hypot(plane.x - ring.x, plane.y - ring.y, plane.z - ring.z);
    if (d < ring.r) {
      sortie.ringsFlown += 1;
      sortie.ringIndex += 1;
      const centred = Math.max(0, 1 - d / ring.r);
      sortie.score += 300 + Math.round(centred * 200);
      if (sortie.ringIndex >= RINGS.length) {
        sortie.stage = 1;
        return "rings-done";
      }
      return "ring";
    }
  }
  return null;
}

export function dropMail(sortie, plane) {
  if (sortie.stage !== 1 || sortie.mailDropped) return null;
  const d = Math.hypot(plane.x - DROP_ZONE.x, plane.z - DROP_ZONE.z);
  const heightOk = plane.y > 55 && plane.y < 240;
  sortie.mailDropped = true;
  sortie.mailAccuracy = Math.max(0, 1 - d / (DROP_ZONE.r * 2.2));
  sortie.score += heightOk ? Math.round(200 + sortie.mailAccuracy * 600) : 80;
  sortie.stage = 2;
  return d <= DROP_ZONE.r && heightOk ? "mail-perfect" : "mail-wide";
}

export function gradeLanding(sortie, touchdown) {
  // touchdown: { sinkRate, speed, alignment, centreOffset }
  const gentle = Math.max(0, 1 - Math.abs(touchdown.sinkRate) / 6);
  const slow = Math.max(0, 1 - Math.max(0, touchdown.speed - 62) / 55);
  const straight = touchdown.alignment;
  const centred = Math.max(0, 1 - touchdown.centreOffset / 24);
  const quality = gentle * 0.38 + slow * 0.24 + straight * 0.2 + centred * 0.18;
  const fuelBonus = Math.round(touchdown.fuel * 4);
  const timeBonus = Math.max(0, 600 - Math.round(sortie.elapsed * 2));
  sortie.score += Math.round(quality * 900) + fuelBonus + timeBonus;
  sortie.stage = 3;
  if (quality > 0.82) return "butter";
  if (quality > 0.6) return "tidy";
  if (quality > 0.38) return "firm";
  return "arrived";
}

export function dropWindowOpen(plane) {
  const d = Math.hypot(plane.x - DROP_ZONE.x, plane.z - DROP_ZONE.z);
  return d <= DROP_ZONE.r && plane.y > 55 && plane.y < 240;
}
