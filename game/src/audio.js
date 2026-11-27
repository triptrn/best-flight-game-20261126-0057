// Procedural sound: no audio files, everything is synthesised with the
// Web Audio API once the pilot first touches a control. The engine is a
// filtered sawtooth whose pitch follows the throttle, the wind is looped
// noise whose loudness follows airspeed, and rings, warnings and crashes
// are short blips. Silent when the API is missing or blocked.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let engineFilter = null;
  let windGain = null;
  let started = false;

  function ensure() {
    if (started) return;
    started = true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0.0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();

      const length = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const noiseFilter = ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 700;
      windGain = ctx.createGain();
      windGain.gain.value = 0.0;
      noise.connect(noiseFilter);
      noiseFilter.connect(windGain);
      windGain.connect(ctx.destination);
      noise.start();
    } catch {
      ctx = null;
    }
  }

  function update(throttle, speedKnots, flying) {
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
    engineFilter.frequency.setTargetAtTime(240 + throttle * 620, t, 0.1);
    engineGain.gain.setTargetAtTime(flying ? 0.035 + throttle * 0.05 : 0.0, t, 0.15);
    windGain.gain.setTargetAtTime(flying ? Math.min(0.09, speedKnots / 2200) : 0.0, t, 0.2);
  }

  function blip(freq, dur, type, vol, when = 0) {
    if (!ctx) return;
    try {
      const t = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch {
      // Sound is garnish; a failure never stops the game.
    }
  }

  return {
    ensure,
    update,
    ring() {
      blip(880, 0.16, 'sine', 0.16);
      blip(1318, 0.22, 'sine', 0.14, 0.09);
    },
    warn() {
      blip(440, 0.12, 'square', 0.06);
    },
    crash() {
      blip(90, 0.5, 'sawtooth', 0.2);
      blip(55, 0.7, 'sine', 0.22, 0.05);
    },
    land() {
      blip(523, 0.18, 'sine', 0.14);
      blip(784, 0.26, 'sine', 0.14, 0.12);
    },
  };
}
