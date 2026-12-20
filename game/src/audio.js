// Engine and event sounds, synthesised with WebAudio: a puttering radial
// whose note follows the throttle, wind that rises with speed, and small
// chimes for rings, mail and touchdown. Starts on first interaction.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(ctx.destination);
    wind.start();
    return true;
  }

  function tone(freq, at, length, gainValue, type = "sine") {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime + at);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + length + 0.05);
  }

  return {
    unlock() {
      if (ensure() && ctx.state === "suspended") ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    update(plane) {
      if (!ctx) return;
      const rpm = 42 + plane.throttle * 88;
      engineOsc.frequency.value = rpm + Math.sin(performance.now() * 0.09) * 2.4;
      engineGain.gain.value = muted || plane.crashed ? 0 : 0.028 + plane.throttle * 0.05;
      windGain.gain.value = muted ? 0 : Math.min(0.09, plane.speed / 2400);
    },
    event(name) {
      if (!ctx || muted) return;
      if (name === "ring") { tone(880, 0, 0.22, 0.12); tone(1318, 0.09, 0.3, 0.1); }
      if (name === "rings-done") { tone(659, 0, 0.2, 0.12); tone(880, 0.12, 0.2, 0.12); tone(1174, 0.24, 0.4, 0.12); }
      if (name === "mail-perfect") { tone(784, 0, 0.18, 0.12); tone(1046, 0.1, 0.34, 0.12); }
      if (name === "mail-wide") tone(392, 0, 0.35, 0.1, "triangle");
      if (name === "touchdown") tone(98, 0, 0.28, 0.2, "triangle");
      if (name === "stall") { tone(1174, 0, 0.14, 0.08, "square"); tone(1174, 0.2, 0.14, 0.08, "square"); }
      if (name === "crashed" || name === "ditched") tone(64, 0, 0.9, 0.24, "sawtooth");
    },
  };
}
