// Procedural Web Audio API cinematic soundtrack & SFX engine for the 4-act Anime Intro.
// Works 100% offline with zero external audio assets (keeps APK/download size tiny).

export interface IntroAudioHandle {
  start: (offsetSec?: number) => boolean;
  setMuted: (muted: boolean) => void;
  stop: () => void;
  getState: () => AudioContextState | 'unavailable';
}

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

const MASTER_VOLUME = 1.65;

export function createIntroAudio(): IntroAudioHandle {
  let ctx: AudioContext | null = null;
  let master: GainNode | null = null;
  let noiseBuf: AudioBuffer | null = null;
  let activeNodes: AudioNode[] = [];
  let scheduled = false;
  let stopped = false;
  let isMuted = false;

  const ensureContext = (): AudioContext | null => {
    if (stopped || typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.setValueAtTime(isMuted ? 0 : MASTER_VOLUME, ctx.currentTime);

      // Tighter soft-limiter / dynamics compressor so boosted orchestral hits stay loud & clean
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-8, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(8, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);

      master.connect(comp);
      comp.connect(ctx.destination);
      noiseBuf = createNoiseBuffer(ctx, 2.2);
    }
    return ctx;
  };

  const track = <T extends AudioNode>(node: T): T => {
    activeNodes.push(node);
    return node;
  };

  const stopAllNodes = () => {
    activeNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Node may already have stopped or disconnected
      }
    });
    activeNodes = [];
    scheduled = false;
  };

  // --- Sound Primitives (all times are absolute intro-timeline seconds, offset-aware) ---

  const makeTimeHelpers = (audioCtx: AudioContext, baseNow: number, offsetSec: number) => {
    const at = (t: number) => baseNow + (t - offsetSec);
    const shouldPlay = (t: number, dur: number) => t + dur > offsetSec + 0.02;
    const clampStart = (t: number) => Math.max(baseNow + 0.005, at(t));
    return { at, shouldPlay, clampStart };
  };

  const scheduleFrom = (offsetSec: number) => {
    const audioCtx = ctx;
    const dest = master;
    if (!audioCtx || !dest || !noiseBuf || stopped) return;

    if (scheduled) {
      stopAllNodes();
    }
    scheduled = true;

    const baseNow = audioCtx.currentTime;
    const { at, shouldPlay, clampStart } = makeTimeHelpers(audioCtx, baseNow, offsetSec);

    const playTone = (
      startSec: number,
      dur: number,
      freq: number,
      endFreq: number,
      type: OscillatorType,
      peakGain: number,
      attack = 0.02,
      filterFreq?: number
    ) => {
      if (!shouldPlay(startSec, dur)) return;
      const t0 = clampStart(startSec);
      const tEnd = at(startSec + dur);
      const realDur = Math.max(0.03, tEnd - t0);

      const osc = track(audioCtx.createOscillator());
      const gain = track(audioCtx.createGain());
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), tEnd);
      }

      const atk = Math.min(attack, realDur * 0.4);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peakGain, t0 + atk);
      gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      if (filterFreq) {
        const filter = track(audioCtx.createBiquadFilter());
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(filterFreq, t0);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }
      gain.connect(dest);
      osc.start(t0);
      osc.stop(tEnd + 0.04);
    };

    const playPadChord = (
      startSec: number,
      dur: number,
      freqs: number[],
      peakGain: number,
      filterStart: number,
      filterPeak: number,
      filterEnd: number,
      attackRatio = 0.25
    ) => {
      if (!shouldPlay(startSec, dur)) return;
      const t0 = clampStart(startSec);
      const tEnd = at(startSec + dur);
      const realDur = Math.max(0.08, tEnd - t0);

      const filter = track(audioCtx.createBiquadFilter());
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(2.2, t0);
      filter.frequency.setValueAtTime(filterStart, t0);
      filter.frequency.exponentialRampToValueAtTime(filterPeak, t0 + realDur * 0.45);
      filter.frequency.exponentialRampToValueAtTime(filterEnd, tEnd);

      const env = track(audioCtx.createGain());
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain * 1.15, t0 + Math.min(0.65, realDur * attackRatio));
      env.gain.setValueAtTime(peakGain * 1.0, Math.max(t0 + 0.05, tEnd - realDur * 0.22));
      env.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      filter.connect(env);
      env.connect(dest);

      freqs.forEach((f, idx) => {
        const osc = track(audioCtx.createOscillator());
        osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
        // Subtle detune for rich orchestral anime width
        osc.detune.setValueAtTime(idx % 2 === 0 ? -7 : 7, t0);
        osc.frequency.setValueAtTime(f, t0);
        osc.connect(filter);
        osc.start(t0);
        osc.stop(tEnd + 0.05);
      });
    };

    const playNoiseSweep = (
      startSec: number,
      dur: number,
      freqStart: number,
      freqEnd: number,
      q: number,
      peakGain: number,
      type: BiquadFilterType = 'bandpass'
    ) => {
      if (!shouldPlay(startSec, dur)) return;
      const t0 = clampStart(startSec);
      const tEnd = at(startSec + dur);
      const realDur = Math.max(0.04, tEnd - t0);

      const src = track(audioCtx.createBufferSource());
      src.buffer = noiseBuf;
      src.loop = true;

      const filter = track(audioCtx.createBiquadFilter());
      filter.type = type;
      filter.Q.setValueAtTime(q, t0);
      filter.frequency.setValueAtTime(Math.max(40, freqStart), t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), tEnd);

      const gain = track(audioCtx.createGain());
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peakGain, t0 + realDur * 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, tEnd);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      src.start(t0);
      src.stop(tEnd + 0.04);
    };

    const playImpactBoom = (startSec: number, power = 1) => {
      // Sub-bass cinematic boom
      playTone(startSec, 0.95, 118, 30, 'sine', 0.48 * power, 0.008);
      // Warm punch body
      playTone(startSec, 0.42, 185, 48, 'triangle', 0.29 * power, 0.006, 420);
      // Crisp transient crack
      playNoiseSweep(startSec, 0.36, 2600, 140, 0.9, 0.3 * power, 'lowpass');
    };

    const playTaiko = (startSec: number, power = 0.8) => {
      playTone(startSec, 0.34, 138, 52, 'sine', 0.35 * power, 0.006);
      playTone(startSec, 0.14, 240, 88, 'triangle', 0.17 * power, 0.004, 520);
      playNoiseSweep(startSec, 0.12, 950, 220, 1.4, 0.16 * power, 'bandpass');
    };

    const playSwordSlash = (startSec: number, pitch = 1) => {
      playNoiseSweep(startSec, 0.38, 4200 * pitch, 480 * pitch, 2.8, 0.22, 'bandpass');
      playTone(startSec, 0.26, 2100 * pitch, 620 * pitch, 'triangle', 0.07, 0.01);
    };

    const playChime = (startSec: number, freq: number, dur = 1.0, vol = 0.13) => {
      playTone(startSec, dur, freq, freq, 'sine', vol * 1.18, 0.01);
      playTone(startSec, dur * 0.75, freq * 2.0, freq * 1.99, 'triangle', vol * 0.5, 0.01);
    };

    // =========================================================================
    // ACT I — AWAKENING (0.0s – 2.2s)
    // Deep mysterious drone + glowing arcane sigil chimes + rising whoosh
    // =========================================================================
    playPadChord(0.0, 2.5, [55, 82.41, 110, 164.81], 0.12, 180, 480, 620, 0.38);
    playImpactBoom(0.05, 0.55);
    playChime(0.28, 440.0, 1.15, 0.09);    // A4
    playChime(0.66, 659.25, 1.1, 0.09);    // E5
    playChime(1.04, 880.0, 1.2, 0.1);      // A5
    playChime(1.42, 1046.5, 1.25, 0.085);  // C6
    playNoiseSweep(1.45, 0.78, 220, 2200, 2.0, 0.14, 'bandpass');

    // =========================================================================
    // ACT II — THE STRATEGIST (2.2s – 5.2s)
    // Heroic katana reveal + swelling A-minor strings + rising tension pulse
    // =========================================================================
    playImpactBoom(2.2, 0.78);
    playSwordSlash(2.18, 1.12);
    playPadChord(2.2, 3.15, [110, 164.81, 220, 261.63, 329.63], 0.15, 320, 1150, 1550, 0.25);
    playTaiko(2.85, 0.48);
    playTaiko(3.45, 0.58);
    playTaiko(4.0, 0.68);
    playTaiko(4.45, 0.78);
    playTaiko(4.78, 0.9);
    // Ascending heroic motif
    playChime(2.55, 523.25, 0.8, 0.08);
    playChime(3.15, 659.25, 0.8, 0.09);
    playChime(3.75, 783.99, 0.9, 0.1);
    playChime(4.35, 987.77, 1.0, 0.1);
    // Cinematic tension riser into Act III Clash
    playTone(4.2, 1.0, 180, 920, 'sawtooth', 0.065, 0.2, 1600);
    playNoiseSweep(4.15, 1.05, 300, 3800, 2.4, 0.2, 'bandpass');

    // =========================================================================
    // ACT III — CLASH OF LEGENDS (5.2s – 8.2s)
    // Massive anime impact drop + twin sapphire/gold slashes + war drums
    // =========================================================================
    playImpactBoom(5.2, 1.15);
    playSwordSlash(5.18, 1.32);
    playSwordSlash(5.46, 0.88);
    // Intense dramatic progression: D minor -> E major tension
    playPadChord(5.2, 1.55, [73.42, 146.83, 174.61, 220, 293.66], 0.18, 600, 2100, 1400, 0.15);
    playPadChord(6.7, 1.55, [82.41, 164.81, 207.65, 246.94, 329.63], 0.19, 750, 2500, 1800, 0.15);

    // Driving war-drum battle rhythm
    playTaiko(5.2, 0.95);
    playTaiko(5.65, 0.55);
    playTaiko(6.0, 0.82);
    playTaiko(6.42, 0.62);
    playTaiko(6.75, 0.9);
    playTaiko(7.12, 0.72);
    playTaiko(7.45, 0.88);
    playTaiko(7.72, 0.95);
    playTaiko(7.94, 1.0);

    // Electric shimmer sparks
    playChime(5.24, 1318.5, 0.7, 0.085);
    playChime(5.52, 1174.66, 0.65, 0.08);
    playChime(6.74, 1396.91, 0.8, 0.09);

    // Grand finale riser
    playTone(7.2, 1.0, 220, 1180, 'sawtooth', 0.075, 0.18, 2200);
    playNoiseSweep(7.25, 0.95, 360, 4800, 2.2, 0.23, 'bandpass');

    // =========================================================================
    // ACT IV — CHAMPION FINALE (8.2s – 11.4s)
    // Royal A-major fanfare + crown bell + CHESS / MASTER / PRO word slams
    // =========================================================================
    playImpactBoom(8.2, 1.25);
    playSwordSlash(8.2, 0.95);
    // Triumphant brassy royal chord (A major open fifth + octave)
    playPadChord(8.2, 3.2, [55, 110, 164.81, 220, 277.18, 329.63, 440], 0.22, 900, 2600, 520, 0.12);

    // Staggered title word slams synced to AnimeIntro.tsx (8.2s + 0.18s / 0.38s / 0.58s)
    playTaiko(8.38, 0.82); // CHESS
    playChime(8.38, 880.0, 1.2, 0.095);
    playTaiko(8.58, 0.88); // MASTER
    playChime(8.58, 1108.73, 1.25, 0.1);
    playTaiko(8.78, 1.05); // PRO
    playChime(8.78, 1318.5, 1.8, 0.12);

    // Golden Crown Crest Sparkle Cascade
    playChime(9.05, 1760.0, 1.5, 0.08);
    playChime(9.28, 2217.46, 1.4, 0.06);
    playChime(9.52, 2637.02, 1.35, 0.05);

    // Gentle tail fade
    if (shouldPlay(10.65, 0.8)) {
      const fadeStart = clampStart(10.65);
      const fadeEnd = at(11.4);
      dest.gain.cancelScheduledValues(fadeStart);
      dest.gain.setValueAtTime(isMuted ? 0 : MASTER_VOLUME, fadeStart);
      dest.gain.linearRampToValueAtTime(0.0001, Math.max(fadeStart + 0.05, fadeEnd));
    }
  };

  return {
    start(offsetSec = 0): boolean {
      const audioCtx = ensureContext();
      if (!audioCtx || stopped) return false;

      const requestedAt = performance.now();
      if (audioCtx.state === 'suspended') {
        audioCtx
          .resume()
          .then(() => {
            if (!stopped && audioCtx.state === 'running' && !scheduled) {
              const driftSec = Math.max(0, (performance.now() - requestedAt) / 1000);
              scheduleFrom(offsetSec + driftSec);
            }
          })
          .catch(() => {});
        return false;
      }

      scheduleFrom(offsetSec);
      return true;
    },

    setMuted(muted: boolean) {
      isMuted = muted;
      if (ctx && master) {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(muted ? 0 : MASTER_VOLUME, now);
      }
    },

    getState() {
      return ctx ? ctx.state : 'unavailable';
    },

    stop() {
      stopped = true;
      stopAllNodes();
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
        master = null;
        noiseBuf = null;
      }
    },
  };
}
