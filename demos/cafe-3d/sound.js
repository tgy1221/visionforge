// Kopi Contoh in 3D — sound made by code, no audio files: rain, the street, the fan's hum, the kopi pour
// and a passing motorbike. Off until the visitor turns it on (browsers need a tap to start audio).

function noiseBuffer(ctx, seconds, brown) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

export function createSound() {
  let ctx = null;
  let on = false;
  let contexts = 0;
  let mood = null;
  let n = null; // the running graph

  const ramp = (param, value, time = 0.6) => {
    if (!ctx) return;
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(value, ctx.currentTime, time / 3);
  };
  const loop = (buffer) => {
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    s.loop = true;
    s.start();
    return s;
  };

  const build = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    contexts++;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    const brown = noiseBuffer(ctx, 4, true);
    const white = noiseBuffer(ctx, 3, false);

    // Rain: a wash of brown noise through a wide band-pass, plus a little high hiss for the drops.
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    const rainBand = ctx.createBiquadFilter();
    rainBand.type = 'bandpass';
    rainBand.frequency.value = 1100;
    rainBand.Q.value = 0.5;
    loop(brown).connect(rainBand).connect(rainGain);
    const hiss = ctx.createBiquadFilter();
    hiss.type = 'highpass';
    hiss.frequency.value = 5000;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.12;
    loop(white).connect(hiss).connect(hissGain).connect(rainGain);
    rainGain.connect(master);

    // The street: low rumble.
    const streetGain = ctx.createGain();
    streetGain.gain.value = 0;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 260;
    loop(brown).connect(low).connect(streetGain).connect(master);

    // The ceiling fans: a very quiet 60 Hz hum.
    const fanGain = ctx.createGain();
    fanGain.gain.value = 0.006;
    const hum = ctx.createOscillator();
    hum.frequency.value = 60;
    hum.connect(fanGain).connect(master);
    hum.start();

    n = { master, rainGain, streetGain, fanGain, white };
    if (mood) apply(mood);
  };

  const apply = (p) => {
    mood = p;
    if (!n) return;
    ramp(n.rainGain.gain, p.rain ? 0.55 : 0, 1.5);
    const day = Math.min(1, p.sun.intensity / 3);
    ramp(n.streetGain.gain, 0.12 + 0.28 * day, 1.5);
    ramp(n.fanGain.gain, 0.006, 1.5);
  };

  const onVisibility = () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else if (on) ctx.resume();
  };
  document.addEventListener('visibilitychange', onVisibility);

  return {
    get on() {
      return on;
    },
    get contexts() {
      return contexts;
    },
    get state() {
      return ctx ? ctx.state : 'none';
    },
    async toggle() {
      if (!ctx) build();
      on = !on;
      if (on) {
        ctx.resume().catch(() => {});
        ramp(n.master.gain, 0.8, 0.5);
      } else {
        ramp(n.master.gain, 0, 0.3);
        const was = ctx;
        setTimeout(() => {
          if (!on && was.state === 'running') was.suspend();
        }, 400);
      }
      return on;
    },
    setMood(preset) {
      apply(preset);
    },
    // Kopi poured from mug to mug: a filtered noise sweep that rises as the mug fills.
    pour() {
      if (!on || !n) return;
      const t = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = n.white;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = 3;
      band.frequency.setValueAtTime(500, t + 0.5);
      band.frequency.exponentialRampToValueAtTime(2200, t + 2.6);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.7);
      g.gain.setValueAtTime(0.35, t + 2.3);
      g.gain.linearRampToValueAtTime(0, t + 2.7);
      src.connect(band).connect(g).connect(n.master);
      src.start(t);
      src.stop(t + 2.8);
    },
    // A motorbike going past: an engine buzz that swells and fades over about 4 s.
    bike() {
      if (!on || !n) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(70, t);
      osc.frequency.linearRampToValueAtTime(95, t + 2);
      osc.frequency.linearRampToValueAtTime(62, t + 4.2);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 380;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.09, t + 2);
      g.gain.linearRampToValueAtTime(0, t + 4.2);
      osc.connect(lp).connect(g).connect(n.master);
      osc.start(t);
      osc.stop(t + 4.3);
    },
    dispose() {
      document.removeEventListener('visibilitychange', onVisibility);
      ctx?.close();
      ctx = null;
      n = null;
    },
  };
}
