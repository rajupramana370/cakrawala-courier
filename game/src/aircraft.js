// The courier plane, drawn as a built little taildragger seen from behind
// and above: cream fuselage, teal wings with coral tips, a spinning prop
// disc, lit navigation lamps, moving ailerons and elevator, mail sacks
// strapped behind the canopy. Bank, pitch and control surfaces all read.

export function drawCourierPlane(ctx, cx, cy, scale, plane, time, controls) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(time * 2.1) * 2.2 * scale);
  ctx.rotate(plane.roll * 0.82);
  ctx.scale(scale, scale * (1 - Math.abs(plane.pitch) * 0.16));

  const cream = "#f3e5c8";
  const creamShade = "#d9c49c";
  const teal = "#177e7a";
  const tealDark = "#0f5f63";
  const coral = "#e4573d";
  const ink = "rgba(43,32,24,0.55)";

  // Tailplane and fin, behind the fuselage.
  ctx.fillStyle = tealDark;
  roundedWing(ctx, -118, 58, 236, 26, 12);
  ctx.fillStyle = coral;
  roundedWing(ctx, -118, 58, 34, 26, 12);
  roundedWing(ctx, 84, 58, 34, 26, 12);
  ctx.fillStyle = teal;
  ctx.beginPath();
  ctx.moveTo(-13, 74);
  ctx.quadraticCurveTo(-16, 6, 0, -2);
  ctx.quadraticCurveTo(17, 8, 14, 74);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 17px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CKR", 0, 52);

  // Elevator deflects with pitch input.
  const elevator = controls.pitch * 7;
  ctx.fillStyle = "rgba(15,95,99,0.9)";
  ctx.fillRect(-104, 80 + elevator * 0.3, 208, 7);

  // Main wing: one long high wing with coral tips and rib lines.
  const wingY = -34;
  const wingGrad = ctx.createLinearGradient(0, wingY - 16, 0, wingY + 30);
  wingGrad.addColorStop(0, "#1d9891");
  wingGrad.addColorStop(0.55, teal);
  wingGrad.addColorStop(1, tealDark);
  ctx.fillStyle = wingGrad;
  roundedWing(ctx, -292, wingY, 584, 44, 20);
  ctx.fillStyle = coral;
  roundedWing(ctx, -292, wingY, 66, 44, 20);
  roundedWing(ctx, 226, wingY, 66, 44, 20);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  roundedWingPath(ctx, -292, wingY, 584, 44, 20);
  ctx.stroke();
  ctx.strokeStyle = "rgba(8,54,56,0.35)";
  ctx.lineWidth = 1.6;
  for (let x = -252; x <= 252; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, wingY + 4);
    ctx.lineTo(x + (x > 0 ? 5 : -5), wingY + 40);
    ctx.stroke();
  }
  // Ailerons answer the roll input, opposite on each wing.
  ctx.fillStyle = "rgba(10,70,72,0.85)";
  ctx.save();
  ctx.translate(-196, wingY + 40);
  ctx.rotate(-controls.roll * 0.16);
  ctx.fillRect(-88, 0, 176, 8);
  ctx.restore();
  ctx.save();
  ctx.translate(196, wingY + 40);
  ctx.rotate(controls.roll * 0.16);
  ctx.fillRect(-88, 0, 176, 8);
  ctx.restore();

  // Wing struts down to the fuselage.
  ctx.strokeStyle = "#6b4a2f";
  ctx.lineWidth = 5;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 150, wingY + 38);
    ctx.lineTo(side * 30, 34);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(side * 205, wingY + 38);
    ctx.lineTo(side * 32, 40);
    ctx.stroke();
  }

  // Fuselage: tapered body from tail cone to engine cowling.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, creamShade);
  bodyGrad.addColorStop(0.42, cream);
  bodyGrad.addColorStop(0.58, "#fff3d9");
  bodyGrad.addColorStop(1, creamShade);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -148);
  ctx.quadraticCurveTo(40, -140, 44, -84);
  ctx.quadraticCurveTo(46, -10, 30, 52);
  ctx.quadraticCurveTo(18, 92, 0, 96);
  ctx.quadraticCurveTo(-18, 92, -30, 52);
  ctx.quadraticCurveTo(-46, -10, -44, -84);
  ctx.quadraticCurveTo(-40, -140, 0, -148);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Coral cheatline and the mail door.
  ctx.fillStyle = coral;
  ctx.beginPath();
  ctx.moveTo(-43, -52);
  ctx.quadraticCurveTo(0, -40, 43, -52);
  ctx.lineTo(41, -34);
  ctx.quadraticCurveTo(0, -22, -41, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(90,60,35,0.6)";
  ctx.lineWidth = 1.8;
  ctx.strokeRect(14, 2, 24, 34);
  ctx.fillStyle = "#5a3c23";
  ctx.font = "bold 10px Trebuchet MS, sans-serif";
  ctx.fillText("MAIL", 26, 22);

  // Canopy glass with the pilot's helmet and a lit instrument glow inside.
  const glass = ctx.createLinearGradient(0, -112, 0, -46);
  glass.addColorStop(0, "rgba(190,230,245,0.96)");
  glass.addColorStop(0.6, "rgba(96,150,180,0.94)");
  glass.addColorStop(1, "rgba(52,84,110,0.96)");
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-27, -44);
  ctx.quadraticCurveTo(-30, -104, 0, -112);
  ctx.quadraticCurveTo(30, -104, 27, -44);
  ctx.quadraticCurveTo(0, -34, -27, -44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(40,50,60,0.7)";
  ctx.stroke();
  ctx.fillStyle = "#8a4b2a";
  ctx.beginPath();
  ctx.arc(0, -76, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f2c894";
  ctx.beginPath();
  ctx.arc(0, -70, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255,214,120,0.85)";
  ctx.beginPath();
  ctx.ellipse(0, -48, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-18, -102);
  ctx.quadraticCurveTo(-8, -78, -14, -54);
  ctx.stroke();

  // Mail sacks strapped aft of the canopy.
  for (const [x, y, r] of [[-17, 34, 15], [16, 38, 13]]) {
    ctx.fillStyle = "#b98d55";
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.78, x > 0 ? 0.3 : -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(80,54,26,0.65)";
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.stroke();
  }

  // Fixed gear with wheel pants, tucked under the wing.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = "#5d4630";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(side * 26, 22);
    ctx.lineTo(side * 74, 66);
    ctx.stroke();
    ctx.fillStyle = tealDark;
    ctx.beginPath();
    ctx.ellipse(side * 80, 74, 17, 24, side * 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22252b";
    ctx.beginPath();
    ctx.ellipse(side * 80, 90, 12, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Engine cowling, exhaust stubs and the prop disc ahead of the nose.
  ctx.fillStyle = "#c94f38";
  ctx.beginPath();
  ctx.ellipse(0, -142, 34, 17, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.stroke();
  const propAngle = time * (14 + plane.throttle * 46);
  ctx.save();
  ctx.translate(0, -152);
  ctx.fillStyle = "rgba(240,240,235,0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 104, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,250,230,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 104, 15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.rotate(Math.sin(propAngle) * 0.05);
  ctx.fillStyle = "rgba(52,38,26,0.88)";
  const bladeReach = 66 + Math.abs(Math.cos(propAngle)) * 36;
  roundedWing(ctx, -bladeReach, -5, bladeReach * 2, 10, 5);
  ctx.fillStyle = "#f6d47c";
  ctx.beginPath();
  ctx.ellipse(-bladeReach + 7, 0, 7, 5, 0, 0, Math.PI * 2);
  ctx.ellipse(bladeReach - 7, 0, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e4573d";
  ctx.beginPath();
  ctx.arc(0, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Navigation lamps: red port, green starboard, white tail, all lit.
  lamp(ctx, -292, wingY + 22, "#ff4b3e", time);
  lamp(ctx, 292, wingY + 22, "#37e08b", time);
  lamp(ctx, 0, 96, "#ffffff", time + 1.4);
  if (Math.sin(time * 5.2) > 0.55) lamp(ctx, 0, -6, "#ffdf6b", time, 15);

  ctx.restore();
}

function lamp(ctx, x, y, colour, time, radius = 11) {
  const pulse = 0.75 + Math.sin(time * 4 + x) * 0.25;
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius * pulse);
  glow.addColorStop(0, colour);
  glow.addColorStop(0.35, colour + "aa");
  glow.addColorStop(1, colour + "00");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, radius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fffbe8";
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, Math.PI * 2);
  ctx.fill();
}

function roundedWingPath(ctx, x, y, w, h, r) {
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

function roundedWing(ctx, x, y, w, h, r) {
  roundedWingPath(ctx, x, y, w, h, r);
  ctx.fill();
}

// Cockpit view furniture: nose, prop arc and glareshield framing the panel.
export function drawCockpitNose(ctx, w, h, plane, time) {
  ctx.save();
  ctx.translate(w / 2, h);
  ctx.rotate(plane.roll * 0.35);
  const nose = ctx.createLinearGradient(0, -238, 0, 0);
  nose.addColorStop(0, "#d85a41");
  nose.addColorStop(1, "#8f3122");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(-205, 0);
  ctx.quadraticCurveTo(-128, -212, 0, -228);
  ctx.quadraticCurveTo(128, -212, 205, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(60,30,20,0.6)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "rgba(255,243,217,0.9)";
  ctx.font = "bold 21px Trebuchet MS, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("PK-CKR", 0, -148);
  const reach = 300 + Math.abs(Math.cos(time * (14 + plane.throttle * 46))) * 90;
  ctx.fillStyle = "rgba(40,30,22,0.55)";
  roundedWing(ctx, -reach, -244, reach * 2, 13, 6);
  ctx.fillStyle = "rgba(240,240,235,0.13)";
  ctx.beginPath();
  ctx.ellipse(0, -238, 392, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
