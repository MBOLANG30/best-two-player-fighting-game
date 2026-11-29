// Ember & Tide: Elemental Clash — sound effects.
// One job: every sound the game makes, synthesised with the Web Audio API
// (oscillators + filtered noise). No audio files, no network, no assets.
// The context is created lazily on the first user gesture, so browsers'
// autoplay rules never block the game; M toggles mute.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  // Call from any user gesture (key press / click) before playing sounds.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  // A short oscillator blip with a pitch slide.
  tone(freqFrom, freqTo, duration, type, volume) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  // A burst of filtered noise (impacts, whooshes).
  noise(duration, filterFreq, volume) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  // Named game sounds. Each is one or two synth calls, nothing more.
  jab() {
    this.noise(0.07, 2400, 0.5);
    this.tone(320, 140, 0.07, 'square', 0.25);
  }

  heavy() {
    this.noise(0.14, 900, 0.7);
    this.tone(160, 55, 0.16, 'sawtooth', 0.4);
  }

  block() {
    this.tone(1200, 900, 0.05, 'triangle', 0.3);
    this.noise(0.04, 5000, 0.25);
  }

  special() {
    this.tone(220, 880, 0.22, 'sine', 0.35);
    this.noise(0.18, 3200, 0.3);
  }

  jump() {
    this.tone(280, 520, 0.1, 'sine', 0.15);
  }

  ko() {
    this.tone(110, 28, 0.7, 'sawtooth', 0.6);
    this.noise(0.6, 500, 0.8);
  }

  roundStart() {
    this.tone(523, 523, 0.12, 'triangle', 0.35);
    setTimeout(() => this.tone(784, 784, 0.18, 'triangle', 0.35), 120);
  }

  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, f, 0.22, 'triangle', 0.35), i * 130));
  }
}
