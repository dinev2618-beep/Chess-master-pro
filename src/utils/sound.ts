// Procedural Web Audio API chess sound synthesizer (works 100% offline on Android WebView)

class ChessSoundManager {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;

  public setEnabled(val: boolean): void {
    this.enabled = val;
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.setValueAtTime(2.4, this.ctx.currentTime);

      // Soft-limiter so boosted wood knocks and chimes stay loud and distortion-free
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-8, this.ctx.currentTime);
      comp.knee.setValueAtTime(12, this.ctx.currentTime);
      comp.ratio.setValueAtTime(8, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
      comp.release.setValueAtTime(0.14, this.ctx.currentTime);

      this.master.connect(comp);
      comp.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.getContext();
    const out = this.master ?? ctx?.destination;
    if (!ctx || !out) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.getContext();
    const out = this.master ?? ctx?.destination;
    if (!ctx || !out) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(2.0, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  public move(): void {
    // Crisp wooden piece knock
    this.playNoiseBurst(0.055, 620, 0.28);
    this.playTone(195, 92, 0.065, 'triangle', 0.22);
  }

  public capture(): void {
    // Deeper dual-impact wooden capture
    this.playNoiseBurst(0.085, 880, 0.36);
    this.playTone(260, 74, 0.09, 'triangle', 0.28);
    this.playTone(145, 58, 0.11, 'sine', 0.2, 0.015);
  }

  public castle(): void {
    this.move();
    setTimeout(() => {
      this.playNoiseBurst(0.05, 560, 0.24);
      this.playTone(170, 86, 0.06, 'triangle', 0.19);
    }, 95);
  }

  public check(): void {
    this.playTone(587.33, 554.37, 0.12, 'triangle', 0.22);
    this.playTone(880, 880, 0.16, 'sine', 0.15, 0.04);
  }

  public promote(): void {
    this.playTone(523.25, 523.25, 0.12, 'triangle', 0.18, 0);
    this.playTone(659.25, 659.25, 0.12, 'triangle', 0.18, 0.06);
    this.playTone(783.99, 783.99, 0.2, 'triangle', 0.21, 0.12);
  }

  public victory(): void {
    this.playTone(523.25, 523.25, 0.28, 'triangle', 0.22, 0);
    this.playTone(659.25, 659.25, 0.28, 'triangle', 0.22, 0.09);
    this.playTone(783.99, 783.99, 0.34, 'triangle', 0.24, 0.18);
    this.playTone(1046.5, 1046.5, 0.55, 'sine', 0.23, 0.28);
  }

  public checkmate(): void {
    // Dramatic royal chord + crisp metallic bell flourish for checkmate endings
    this.playNoiseBurst(0.08, 1200, 0.18, 0);
    this.playTone(261.63, 261.63, 0.55, 'triangle', 0.2, 0);
    this.playTone(392.0, 392.0, 0.55, 'triangle', 0.19, 0.03);
    this.playTone(523.25, 523.25, 0.42, 'triangle', 0.22, 0.08);
    this.playTone(659.25, 659.25, 0.46, 'triangle', 0.22, 0.18);
    this.playTone(783.99, 783.99, 0.52, 'sine', 0.24, 0.28);
    this.playTone(1046.5, 1046.5, 0.72, 'sine', 0.26, 0.38);
  }

  public defeat(): void {
    this.playTone(392.0, 369.99, 0.25, 'triangle', 0.18, 0);
    this.playTone(349.23, 329.63, 0.28, 'triangle', 0.18, 0.14);
    this.playTone(261.63, 246.94, 0.5, 'sine', 0.2, 0.3);
  }

  public draw(): void {
    this.playTone(440, 440, 0.22, 'sine', 0.16, 0);
    this.playTone(523.25, 523.25, 0.3, 'sine', 0.16, 0.14);
  }

  public lowTime(): void {
    this.playTone(980, 920, 0.045, 'square', 0.09);
  }

  public select(): void {
    this.playTone(420, 320, 0.03, 'sine', 0.11);
  }

  public notify(): void {
    this.playTone(659.25, 659.25, 0.12, 'sine', 0.16, 0);
    this.playTone(880, 880, 0.16, 'sine', 0.17, 0.08);
  }
}

export const soundManager = new ChessSoundManager();
