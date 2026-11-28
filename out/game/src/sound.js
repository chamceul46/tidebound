// Every sound TIDEBOUND makes, generated in the browser with WebAudio: no audio files, no network. The
// context is made on the first sound (a browser refuses to start one before the page is used), the
// master gain carries the mute, and each sound is a short envelope over oscillators and one shared
// buffer of noise.

export function createSound() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = false;

  function ensure() {
    if (ctx !== null) return ctx;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === undefined) return null;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return ctx;
  }

  /** The context, resumed if the browser parked it; null while muted or with no WebAudio at all. */
  function ready() {
    const c = ensure();
    if (c === null || muted) return null;
    if (c.state === 'suspended') {
      c.resume().catch(() => {
        // The browser wants a gesture first: the next key or click starts it.
      });
    }
    return c;
  }

  function noise() {
    if (noiseBuffer === null) {
      noiseBuffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.7), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < data.length; i += 1) {
        last = last * 0.55 + (Math.random() * 2 - 1) * 0.45;
        data[i] = last;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    return src;
  }

  /** One enveloped tone: `type` from `freqFrom` to `freqTo`, `delay` seconds from now, `length` long. */
  function tone(type, freqFrom, freqTo, delay, length, volume) {
    const c = ready();
    if (c === null) return;
    const at = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, at);
    if (freqTo !== freqFrom) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), at + length);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  /** One enveloped band of noise, swept from one frequency to another: grit, spray, water. */
  function hiss(delay, length, volume, from, to, q) {
    const c = ready();
    if (c === null) return;
    const at = c.currentTime + delay;
    const src = noise();
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, to), at + length);
    const gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    src.connect(filter).connect(gain).connect(master);
    src.start(at);
    src.stop(at + length + 0.05);
  }

  return {
    /** A soft thock: a low body with a little grit on top. */
    dig() {
      tone('sine', 175, 62, 0, 0.14, 0.34);
      hiss(0, 0.1, 0.16, 1500, 520, 1.4);
    },
    /** A dry click set into the ground. */
    place() {
      tone('square', 430, 300, 0, 0.06, 0.1);
      hiss(0, 0.05, 0.09, 2300, 1200, 2);
    },
    /** A sunstone: a rising four-note arpeggio. */
    chime() {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => tone('sine', freq, freq, i * 0.06, 0.42, 0.15));
    },
    /** The diver going under. */
    splash() {
      hiss(0, 0.4, 0.28, 1700, 320, 0.9);
      tone('sine', 300, 720, 0.02, 0.16, 0.09);
    },
    /** One beat of the low alarm the lungs set off. */
    alarm() {
      tone('sine', 98, 76, 0, 0.22, 0.26);
    },
    /** The beacon: a five-note rise. */
    win() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => tone('triangle', freq, freq, i * 0.12, 0.55, 0.16));
    },
    /** Drowning: two notes falling away, with water over them. */
    drown() {
      tone('sine', 330, 300, 0, 0.5, 0.2);
      tone('sine', 220, 172, 0.34, 0.85, 0.2);
      hiss(0.08, 0.9, 0.1, 620, 180, 0.8);
    },
    /** Flip the mute; returns whether it is now muted. */
    toggle() {
      muted = !muted;
      if (ensure() !== null && master !== null) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() {
      return muted;
    },
  };
}
