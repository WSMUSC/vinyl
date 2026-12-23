const CRACKLE_PREF_KEY = 'vinyl:analog-sound:v1';

export function getAnalogSoundEnabled() {
  try {
    const val = localStorage.getItem(CRACKLE_PREF_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export function setAnalogSoundEnabled(enabled) {
  try {
    localStorage.setItem(CRACKLE_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

class AnalogVinylEngine {
  constructor() {
    this.ctx = null;
    this.crackleSource = null;
    this.crackleGain = null;
    this.crackleBuffer = null;
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Synthesizes a subtle, warm physical needle-drop thump + micro-static click.
   */
  playNeedleDrop() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Soft low-frequency cartridge thump
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.085);

    oscGain.gain.setValueAtTime(0.001, now);
    oscGain.gain.linearRampToValueAtTime(0.14, now + 0.012);
    oscGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    // Subtle stylus touch tick
    const bufLen = Math.floor(ctx.sampleRate * 0.045);
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i += 1) {
      const env = Math.exp(-i / (ctx.sampleRate * 0.01));
      ch[i] = (Math.random() * 2 - 1) * env * 0.25;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    filter.Q.value = 1.2;

    const nGain = ctx.createGain();
    nGain.gain.value = 0.22;

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
  }

  /**
   * Starts ultra-gentle looping warm vinyl surface noise & sparse micro-pops.
   */
  startCrackle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.crackleSource) return;

    if (!this.crackleBuffer) {
      const durationSec = 4;
      const len = ctx.sampleRate * durationSec;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      let lastOut = 0;
      for (let i = 0; i < len; i += 1) {
        // Soft warm pink-ish surface hiss
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.03 * white) / 1.03;
        let sample = lastOut * 0.14;

        // Very sparse, gentle analog dust micro-pops
        const r = Math.random();
        if (r > 0.99945) {
          sample += (Math.random() * 2 - 1) * 0.28;
        } else if (r > 0.9986) {
          sample += (Math.random() * 2 - 1) * 0.08;
        }
        data[i] = sample;
      }
      this.crackleBuffer = buffer;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.crackleBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 260;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 4200;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.45);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    this.crackleSource = src;
    this.crackleGain = gain;
  }

  stopCrackle() {
    if (!this.crackleSource || !this.ctx || !this.crackleGain) return;
    const src = this.crackleSource;
    const gain = this.crackleGain;
    this.crackleSource = null;
    this.crackleGain = null;

    try {
      const now = this.ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0.0001, now + 0.15);
      setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // ignore
        }
      }, 180);
    } catch {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
  }
}

export const analogAudio = new AnalogVinylEngine();
