// Procedural Web Audio API sound effects with mute toggle (zero external assets).

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.lastWinchTick = 0;
    this.lastZapTime = 0;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) {
      this.ensureContext();
      this.playClick();
    }
    return this.muted;
  }

  playTone(freqStart, freqEnd, duration, type = "sine", gainPeak = 0.14) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.playTone(540, 320, 0.06, "triangle", 0.08);
  }

  playHarpoonFire() {
    this.playTone(460, 140, 0.14, "sawtooth", 0.13);
    this.playTone(900, 280, 0.08, "triangle", 0.09);
  }

  playLatch() {
    this.playTone(280, 520, 0.09, "square", 0.12);
    setTimeout(() => this.playTone(660, 880, 0.08, "triangle", 0.1), 40);
  }

  playDetach() {
    this.playTone(420, 190, 0.1, "triangle", 0.09);
  }

  playRicochet() {
    this.playTone(720, 260, 0.11, "square", 0.08);
  }

  playWinchTick(reelingIn = true) {
    const now = performance.now();
    if (now - this.lastWinchTick < 110) return;
    this.lastWinchTick = now;
    this.playTone(reelingIn ? 310 : 220, reelingIn ? 380 : 180, 0.04, "square", 0.045);
  }

  playRheostatStep(resistance) {
    const freq = 220 + (110 - resistance) * 3.5;
    this.playTone(freq, freq * 1.05, 0.05, "sine", 0.06);
  }

  playBridgeLock() {
    this.playTone(180, 260, 0.12, "triangle", 0.14);
    setTimeout(() => this.playTone(440, 660, 0.16, "sine", 0.12), 70);
  }

  playPolarityMatch() {
    this.playTone(523.25, 659.25, 0.14, "sine", 0.14);
    setTimeout(() => this.playTone(659.25, 1046.5, 0.24, "triangle", 0.14), 90);
  }

  playZap() {
    const now = performance.now();
    if (now - this.lastZapTime < 180) return;
    this.lastZapTime = now;
    this.playTone(170, 75, 0.18, "sawtooth", 0.16);
    setTimeout(() => this.playTone(290, 95, 0.14, "square", 0.11), 35);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n * 1.01, 0.26, "triangle", 0.14), idx * 95);
    });
  }

  playFailure() {
    this.playTone(240, 80, 0.35, "sawtooth", 0.18);
    setTimeout(() => this.playTone(150, 55, 0.42, "square", 0.14), 130);
  }
}
