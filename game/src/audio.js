// WebAudio sounds, all synthesized — no audio files, no network. The engine
// is two detuned oscillators whose pitch follows speed; everything else is
// short oscillator blips or filtered noise. Silent until the first gesture.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineGain.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      engineOsc2.frequency.value = 28;
      const g2 = ctx.createGain();
      g2.gain.value = 0.4;
      engineOsc.connect(engineGain);
      engineOsc2.connect(g2);
      g2.connect(engineGain);
      engineOsc.start();
      engineOsc2.start();
      // Skid: looping noise through a band-pass filter.
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = ctx.createBufferSource();
      skidSource.buffer = buf;
      skidSource.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSource.connect(filter);
      filter.connect(skidGain);
      skidGain.connect(ctx.destination);
      skidSource.start();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  /** Call from any user gesture so the context is allowed to start. */
  function unlock() {
    ensure();
  }

  function blip(freq, dur, type = 'sine', vol = 0.16, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // Sound is garnish; never let it break the game.
    }
  }

  return {
    unlock,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (skidGain) skidGain.gain.value = 0;
      return muted;
    },
    /** Engine hum follows speed and throttle; call every frame. */
    engine(speedRatio, throttle, boosting) {
      if (!ensure() || muted) return;
      try {
        const t = ctx.currentTime;
        const freq = 52 + speedRatio * 175 + (boosting ? 45 : 0);
        engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
        engineOsc2.frequency.setTargetAtTime(freq / 2, t, 0.06);
        engineGain.gain.setTargetAtTime(throttle ? 0.045 + speedRatio * 0.05 : 0.02, t, 0.08);
      } catch {
        // Ignore audio errors.
      }
    },
    skid(on) {
      if (!ensure() || muted) return;
      try {
        skidGain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.05);
      } catch {
        // Ignore audio errors.
      }
    },
    beep(final) {
      blip(final ? 880 : 440, 0.14, 'sine', 0.2);
    },
    go() {
      blip(660, 0.12, 'sine', 0.22);
      blip(990, 0.3, 'sine', 0.22, 0.12);
    },
    lap() {
      blip(740, 0.1, 'triangle', 0.2);
      blip(1108, 0.18, 'triangle', 0.2, 0.1);
    },
    click() {
      blip(1200, 0.05, 'square', 0.08);
    },
    fanfare() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((n, i) => blip(n, 0.22, 'triangle', 0.2, i * 0.13));
    },
  };
}
