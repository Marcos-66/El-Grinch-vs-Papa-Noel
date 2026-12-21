// ============================================================================
// Pure Web Audio API 16-Bit Arcade Sound Engine (Zero external audio files)
// All SFX and music are synthesized procedurally using oscillators,
// gain envelopes, filters, and generated white noise buffers.
// ============================================================================

const NOTE_FREQ: Record<string, number> = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5, D6: 1174.66, E6: 1318.51,
};

type MusicTrack = 'none' | 'title' | 'vs' | 'fight' | 'win' | 'lose';

export interface AudioStatus {
  unlocked: boolean;
  muted: boolean;
  state: string;
}

class SuperAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private currentTrack: MusicTrack = 'none';
  private loopTimer: number | null = null;
  private stepIdx = 0;
  private listeners = new Set<(status: AudioStatus) => void>();

  private getMasterLevel(): number {
    return this.muted ? 0 : 0.85;
  }

  public getStatus(): AudioStatus {
    return {
      unlocked: this.unlocked && this.ctx?.state === 'running',
      muted: this.muted,
      state: this.ctx ? this.ctx.state : 'uninitialized',
    };
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public isUnlocked(): boolean {
    return this.unlocked && this.ctx?.state === 'running';
  }

  public onStateChange(listener: (status: AudioStatus) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners() {
    const status = this.getStatus();
    for (const fn of this.listeners) {
      fn(status);
    }
  }

  /**
   * Initializes and resumes AudioContext strictly from a real user interaction
   * (button click, canvas click, or key press).
   */
  public unlock(reason = 'interacción del usuario', onReady?: () => void): boolean {
    if (typeof window === 'undefined') return false;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (!AudioCtx) {
        console.error('[Audio] Web Audio API no está disponible en este navegador.');
        return false;
      }

      if (!this.ctx) {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        // Safety limiter so stacked SFX stay punchy and never distort
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.setValueAtTime(-6, ctx.currentTime);
        limiter.knee.setValueAtTime(12, ctx.currentTime);
        limiter.ratio.setValueAtTime(6, ctx.currentTime);
        limiter.attack.setValueAtTime(0.003, ctx.currentTime);
        limiter.release.setValueAtTime(0.12, ctx.currentTime);

        this.masterGain = ctx.createGain();
        this.masterGain.gain.setValueAtTime(this.getMasterLevel(), ctx.currentTime);

        this.sfxGain = ctx.createGain();
        this.sfxGain.gain.setValueAtTime(0.95, ctx.currentTime);

        this.musicGain = ctx.createGain();
        this.musicGain.gain.setValueAtTime(0.32, ctx.currentTime);

        this.sfxGain.connect(this.masterGain);
        this.musicGain.connect(this.masterGain);
        this.masterGain.connect(limiter);
        limiter.connect(ctx.destination);

        this.buildNoiseBuffer(ctx);

        ctx.addEventListener?.('statechange', () => {
          this.unlocked = ctx.state === 'running';
          this.notifyListeners();
        });

        console.log(
          `[Audio] AudioContext creado (${reason}). Estado inicial: "${ctx.state}", sampleRate: ${ctx.sampleRate}Hz.`
        );
      }

      const ctx = this.ctx;

      // Wake up iOS/Safari audio output using a 1-sample silent buffer
      if (!this.unlocked) {
        try {
          const silent = ctx.createBuffer(1, 1, ctx.sampleRate);
          const src = ctx.createBufferSource();
          src.buffer = silent;
          src.connect(ctx.destination);
          src.start(0);
        } catch {
          // Ignore silent-buffer unlock fallback errors
        }
      }

      if (ctx.state === 'running') {
        const wasUnlocked = this.unlocked;
        this.unlocked = true;
        if (!wasUnlocked) {
          console.log(
            `[Audio] Sistema de audio activado correctamente (${reason}). Estado: "${ctx.state}".`
          );
          this.notifyListeners();
        }
        onReady?.();
        return true;
      }

      ctx
        .resume()
        .then(() => {
          this.unlocked = ctx.state === 'running';
          console.log(
            `[Audio] AudioContext reanudado correctamente (${reason}). Estado: "${ctx.state}".`
          );
          this.notifyListeners();
          if (this.unlocked) {
            onReady?.();
          }
        })
        .catch((err) => {
          console.error(
            `[Audio] El navegador bloqueó audioCtx.resume() (${reason}):`,
            err
          );
          this.notifyListeners();
        });

      return true;
    } catch (err) {
      console.error(`[Audio] Error al inicializar Web Audio API (${reason}):`, err);
      return false;
    }
  }

  private buildNoiseBuffer(ctx: AudioContext) {
    try {
      const sampleRate = ctx.sampleRate || 44100;
      const len = Math.floor(sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    } catch (err) {
      console.error('[Audio] Error al generar buffer de ruido blanco:', err);
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    try {
      if (this.masterGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(this.getMasterLevel(), now, 0.01);
      }
      console.log(
        muted ? '[Audio] Audio silenciado (🔇).' : '[Audio] Audio activado (🔊).'
      );
    } catch (err) {
      console.error('[Audio] Error al cambiar estado de silencio:', err);
    }
    this.notifyListeners();
  }

  /**
   * Unlocks audio and plays a bright, unmistakable test chime to verify speakers work.
   */
  public playTestSound() {
    this.muted = false;
    this.unlock('botón de prueba/sonido', () => {
      try {
        if (this.masterGain && this.ctx) {
          this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.masterGain.gain.setValueAtTime(this.getMasterLevel(), this.ctx.currentTime);
        }
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, idx) => {
          this.playSynth(freq, 0.16, {
            waveA: 'triangle',
            waveB: 'square',
            volume: 0.28,
            cutoff: 4400,
            delay: idx * 0.07,
          });
        });
        this.playNoise(0.06, 0.14, 1400, 4800, 0.21);
        console.log('[Audio] Sonido de prueba reproducido correctamente.');
      } catch (err) {
        console.error('[Audio] Error al reproducir sonido de prueba:', err);
      }
    });
    this.notifyListeners();
  }

  // =========================================================================
  // Core Pure Web Audio Synthesis Helpers
  // =========================================================================
  private getOutputBus(bus: 'sfx' | 'music'): GainNode | null {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return null;
    return bus === 'music' ? this.musicGain : this.sfxGain;
  }

  private playSynth(
    freq: number,
    duration: number,
    options?: {
      waveA?: OscillatorType;
      waveB?: OscillatorType;
      detuneCents?: number;
      cutoff?: number;
      volume?: number;
      slideToFreq?: number;
      delay?: number;
      attack?: number;
      bus?: 'sfx' | 'music';
    }
  ) {
    const dest = this.getOutputBus(options?.bus ?? 'sfx');
    if (!this.ctx || !dest || !Number.isFinite(freq) || freq <= 0) return;

    try {
      const ctx = this.ctx;
      const delay = Math.max(0, options?.delay ?? 0);
      const dur = Math.max(0.025, duration);
      const attack = Math.min(dur * 0.4, Math.max(0.004, options?.attack ?? 0.007));
      const volume = Math.max(0.001, Math.min(1, options?.volume ?? 0.28));
      const cutoff = Math.max(240, options?.cutoff ?? 3400);
      const t0 = ctx.currentTime + delay + 0.002;
      const tEnd = t0 + dur;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(240, cutoff * 0.45), tEnd);
      filter.Q.setValueAtTime(1.2, t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(volume, t0 + attack);
      gain.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      const oscA = ctx.createOscillator();
      oscA.type = options?.waveA ?? 'sawtooth';
      oscA.frequency.setValueAtTime(Math.max(25, freq), t0);

      const oscB = ctx.createOscillator();
      oscB.type = options?.waveB ?? 'triangle';
      oscB.frequency.setValueAtTime(Math.max(25, freq), t0);
      oscB.detune.setValueAtTime(options?.detuneCents ?? 8, t0);

      if (options?.slideToFreq && Number.isFinite(options.slideToFreq)) {
        const target = Math.max(25, options.slideToFreq);
        oscA.frequency.exponentialRampToValueAtTime(target, tEnd);
        oscB.frequency.exponentialRampToValueAtTime(target, tEnd);
      }

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(dest);

      oscA.start(t0);
      oscB.start(t0);
      oscA.stop(tEnd + 0.02);
      oscB.stop(tEnd + 0.02);
    } catch (err) {
      console.error('[Audio] Error al sintetizar sonido:', err);
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume = 0.3,
    slideToFreq?: number,
    delay = 0,
    bus: 'sfx' | 'music' = 'sfx'
  ) {
    const dest = this.getOutputBus(bus);
    if (!this.ctx || !dest || !Number.isFinite(freq) || freq <= 0) return;

    try {
      const ctx = this.ctx;
      const dur = Math.max(0.02, duration);
      const t0 = ctx.currentTime + Math.max(0, delay) + 0.002;
      const tEnd = t0 + dur;
      const vol = Math.max(0.001, Math.min(1, volume));

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(25, freq), t0);
      if (slideToFreq && Number.isFinite(slideToFreq)) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideToFreq), tEnd);
      }

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.005, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t0);
      osc.stop(tEnd + 0.02);
    } catch (err) {
      console.error('[Audio] Error al reproducir tono:', err);
    }
  }

  private playNoise(
    duration: number,
    volume = 0.28,
    highpass = 350,
    lowpass = 4000,
    delay = 0,
    bus: 'sfx' | 'music' = 'sfx'
  ) {
    const dest = this.getOutputBus(bus);
    if (!this.ctx || !dest || !this.noiseBuffer) return;

    try {
      const ctx = this.ctx;
      const dur = Math.max(0.02, duration);
      const t0 = ctx.currentTime + Math.max(0, delay) + 0.002;
      const tEnd = t0 + dur;
      const vol = Math.max(0.001, Math.min(1, volume));

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(Math.max(40, highpass), t0);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(Math.max(120, lowpass), t0);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(vol, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      src.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(dest);
      src.start(t0);
      src.stop(tEnd + 0.02);
    } catch (err) {
      console.error('[Audio] Error al reproducir ruido blanco:', err);
    }
  }

  // =========================================================================
  // Combat Sound Effects (100% Pure Procedural Web Audio)
  // =========================================================================
  public playBell(count = 1) {
    for (let i = 0; i < count; i++) {
      const d = i * 0.17;
      this.playTone(1046.5, 0.52, 'sine', 0.34, undefined, d);
      this.playTone(1567.98, 0.42, 'triangle', 0.22, undefined, d);
      this.playTone(2349.3, 0.3, 'sine', 0.14, undefined, d);
    }
  }

  public playWhoosh() {
    this.playNoise(0.11, 0.26, 600, 3200);
    this.playTone(340, 0.09, 'sine', 0.16, 130);
  }

  public playDodge() {
    this.playSynth(250, 0.1, {
      waveA: 'triangle',
      waveB: 'sine',
      volume: 0.28,
      slideToFreq: 580,
      cutoff: 2800,
    });
    this.playNoise(0.07, 0.16, 1200, 4400);
  }

  public playDodgeSuccess() {
    this.playSynth(660, 0.12, {
      waveA: 'triangle',
      waveB: 'sine',
      volume: 0.26,
      cutoff: 3800,
    });
    this.playSynth(990, 0.16, {
      waveA: 'triangle',
      waveB: 'sine',
      volume: 0.28,
      cutoff: 4600,
      delay: 0.055,
    });
  }

  public playGuardStance() {
    this.playNoise(0.08, 0.22, 550, 2400);
    this.playTone(260, 0.07, 'triangle', 0.24, 185);
  }

  public playBlocked() {
    this.playTone(145, 0.11, 'triangle', 0.38, 65);
    this.playNoise(0.09, 0.3, 200, 1200);
  }

  public playArmorClang() {
    this.playSynth(420, 0.15, {
      waveA: 'square',
      waveB: 'sawtooth',
      volume: 0.32,
      slideToFreq: 210,
      cutoff: 4000,
    });
    this.playTone(1040, 0.14, 'triangle', 0.26, 620);
    this.playNoise(0.09, 0.3, 1500, 5600);
  }

  public playArmorWarning() {
    this.playSynth(220, 0.24, {
      waveA: 'sawtooth',
      waveB: 'square',
      volume: 0.3,
      slideToFreq: 196,
      cutoff: 1600,
    });
    this.playSynth(1396.91, 0.1, {
      waveA: 'square',
      waveB: 'triangle',
      volume: 0.28,
      cutoff: 4600,
    });
    this.playSynth(1046.5, 0.13, {
      waveA: 'square',
      waveB: 'triangle',
      volume: 0.28,
      cutoff: 4400,
      delay: 0.08,
    });
  }

  public playPunchHit(heavy = false) {
    if (heavy) {
      this.playTone(185, 0.2, 'sine', 0.56, 40);
      this.playSynth(380, 0.13, {
        waveA: 'sawtooth',
        waveB: 'triangle',
        volume: 0.34,
        slideToFreq: 90,
        cutoff: 2400,
      });
      this.playNoise(0.17, 0.48, 220, 3400);
    } else {
      this.playTone(170, 0.12, 'sine', 0.46, 52);
      this.playNoise(0.1, 0.38, 360, 3200);
    }
  }

  public playPlayerHit() {
    this.playSynth(145, 0.24, {
      waveA: 'sawtooth',
      waveB: 'square',
      volume: 0.4,
      slideToFreq: 42,
      cutoff: 1400,
    });
    this.playNoise(0.2, 0.46, 150, 1700);
  }

  public playTelegraphPing(urgent = false) {
    if (urgent) {
      this.playSynth(1174.66, 0.1, {
        waveA: 'sawtooth',
        waveB: 'square',
        volume: 0.3,
        cutoff: 4400,
      });
      this.playSynth(1567.98, 0.14, {
        waveA: 'sawtooth',
        waveB: 'square',
        volume: 0.32,
        cutoff: 4800,
        delay: 0.06,
      });
    } else {
      this.playSynth(987.77, 0.11, {
        waveA: 'triangle',
        waveB: 'sine',
        volume: 0.28,
        slideToFreq: 1318.5,
        cutoff: 3800,
      });
    }
  }

  public playNoseBeep(step: number) {
    const freq = 480 + step * 115;
    this.playSynth(freq, 0.09, {
      waveA: 'triangle',
      waveB: 'sawtooth',
      volume: 0.26,
      cutoff: 3400,
    });
  }

  public playStarEarned() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playSynth(n, 0.14, {
        waveA: 'triangle',
        waveB: 'sawtooth',
        volume: 0.24,
        cutoff: 4400,
        delay: idx * 0.045,
      });
    });
  }

  public playStarPunch() {
    this.playSynth(280, 0.24, {
      waveA: 'sawtooth',
      waveB: 'square',
      volume: 0.38,
      slideToFreq: 980,
      cutoff: 4200,
    });
    this.playTone(165, 0.34, 'sine', 0.6, 36, 0.05);
    this.playNoise(0.28, 0.5, 140, 3600, 0.05);
  }

  public playSuperReady() {
    const notes = [587.33, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((n, idx) => {
      this.playSynth(n, 0.18, {
        waveA: 'sawtooth',
        waveB: 'triangle',
        volume: 0.26,
        cutoff: 4800,
        delay: idx * 0.042,
      });
    });
    this.playTone(1567.98, 0.34, 'sine', 0.28, undefined, 0.2);
  }

  public playSuperWindup() {
    this.playSynth(150, 0.34, {
      waveA: 'sawtooth',
      waveB: 'square',
      volume: 0.36,
      slideToFreq: 1200,
      cutoff: 4600,
    });
    this.playTone(110, 0.34, 'triangle', 0.38, 440);
    this.playNoise(0.28, 0.22, 900, 5400);
  }

  public playSuperPunch() {
    this.playSynth(420, 0.34, {
      waveA: 'sawtooth',
      waveB: 'square',
      volume: 0.42,
      slideToFreq: 1520,
      cutoff: 5200,
    });
    this.playTone(190, 0.48, 'sine', 0.65, 28, 0.04);
    this.playSynth(260, 0.36, {
      waveA: 'sawtooth',
      waveB: 'triangle',
      volume: 0.36,
      slideToFreq: 52,
      cutoff: 2600,
      delay: 0.05,
    });
    this.playNoise(0.44, 0.56, 110, 4400, 0.04);
    this.playTone(1046.5, 0.42, 'triangle', 0.26, undefined, 0.08);
  }

  public playKnockdownFall() {
    this.playSynth(580, 0.48, {
      waveA: 'triangle',
      waveB: 'sawtooth',
      volume: 0.34,
      slideToFreq: 90,
      cutoff: 2000,
    });
    this.playTone(95, 0.3, 'sine', 0.56, 32, 0.34);
    this.playNoise(0.28, 0.44, 100, 950, 0.34);
  }

  public playRefCount() {
    this.playSynth(660, 0.13, {
      waveA: 'sawtooth',
      waveB: 'triangle',
      volume: 0.26,
      cutoff: 2800,
    });
  }

  public playCrowdCheer() {
    this.playNoise(0.7, 0.32, 420, 2700);
    this.playNoise(0.55, 0.2, 900, 3800, 0.1);
  }

  public playExhausted() {
    this.playSynth(520, 0.42, {
      waveA: 'triangle',
      waveB: 'sawtooth',
      volume: 0.28,
      slideToFreq: 190,
      cutoff: 1900,
    });
    this.playNoise(0.22, 0.14, 200, 1200, 0.1);
  }

  public playRecover() {
    [392, 523.25, 659.25, 784].forEach((n, i) => {
      this.playSynth(n, 0.14, {
        waveA: 'triangle',
        waveB: 'square',
        volume: 0.24,
        cutoff: 3800,
        delay: i * 0.055,
      });
    });
  }

  public playGetUp() {
    this.playNoise(0.1, 0.2, 300, 1600);
    this.playSynth(330, 0.12, { waveA: 'triangle', waveB: 'square', volume: 0.24, cutoff: 2800 });
    this.playSynth(494, 0.14, {
      waveA: 'triangle',
      waveB: 'square',
      volume: 0.24,
      cutoff: 3200,
      delay: 0.08,
    });
    this.playSynth(659, 0.2, {
      waveA: 'triangle',
      waveB: 'square',
      volume: 0.28,
      cutoff: 3600,
      delay: 0.16,
    });
  }

  public playTaunt() {
    this.playSynth(260, 0.22, {
      waveA: 'sawtooth',
      waveB: 'triangle',
      volume: 0.26,
      slideToFreq: 390,
      cutoff: 2000,
    });
    this.playSynth(390, 0.18, {
      waveA: 'square',
      waveB: 'triangle',
      volume: 0.22,
      slideToFreq: 320,
      cutoff: 2400,
      delay: 0.2,
    });
  }

  public playVictoryFanfare() {
    const melody: Array<[number, number]> = [
      [523.25, 0],
      [659.25, 0.13],
      [783.99, 0.26],
      [1046.5, 0.39],
      [783.99, 0.56],
      [1046.5, 0.7],
    ];
    melody.forEach(([n, d]) => {
      this.playSynth(n, 0.22, {
        waveA: 'sawtooth',
        waveB: 'square',
        volume: 0.26,
        cutoff: 4400,
        delay: d,
      });
    });
    [523.25, 659.25, 783.99].forEach((n) => {
      this.playSynth(n, 0.9, {
        waveA: 'triangle',
        waveB: 'sine',
        volume: 0.2,
        cutoff: 2800,
        delay: 0.95,
      });
    });
  }

  public playDefeatSting() {
    [392, 369.99, 311.13, 293.66].forEach((n, i) => {
      this.playSynth(n, 0.36, {
        waveA: 'triangle',
        waveB: 'sine',
        volume: 0.28,
        cutoff: 1700,
        delay: i * 0.28,
      });
    });
  }

  // =========================================================================
  // UI & Menu Sound Effects
  // =========================================================================
  public playMenuMove() {
    this.playTone(760, 0.055, 'triangle', 0.26);
    this.playTone(1140, 0.045, 'sine', 0.16, undefined, 0.015);
  }

  public playUiClick() {
    this.playTone(920, 0.045, 'square', 0.18);
    this.playTone(1380, 0.035, 'triangle', 0.12, undefined, 0.012);
  }

  public playConfirm() {
    [659.25, 880, 1318.51].forEach((n, i) => {
      this.playSynth(n, 0.13, {
        waveA: 'square',
        waveB: 'triangle',
        volume: 0.24,
        cutoff: 4400,
        delay: i * 0.05,
      });
    });
  }

  public playCancel() {
    this.playSynth(440, 0.16, {
      waveA: 'triangle',
      waveB: 'square',
      volume: 0.24,
      slideToFreq: 210,
      cutoff: 2600,
    });
  }

  public playTyping() {
    this.playTone(1450 + Math.random() * 280, 0.03, 'square', 0.14);
  }

  public playOpenPanel() {
    this.playSynth(392, 0.22, {
      waveA: 'triangle',
      waveB: 'sawtooth',
      volume: 0.24,
      slideToFreq: 784,
      cutoff: 3400,
    });
  }

  public playError() {
    this.playSynth(185, 0.2, {
      waveA: 'square',
      waveB: 'sawtooth',
      volume: 0.28,
      slideToFreq: 115,
      cutoff: 1700,
    });
  }

  // =========================================================================
  // 16-Bit Multi-Channel Background Music Sequencer
  // =========================================================================
  public setMusic(track: MusicTrack) {
    if (this.currentTrack === track) return;
    this.currentTrack = track;
    this.stepIdx = 0;

    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }

    if (track === 'none') return;

    const intervalMs =
      track === 'fight' ? 140 : track === 'vs' ? 135 : track === 'title' ? 170 : 165;

    this.loopTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      this.tickMusic(track);
    }, intervalMs);
  }

  private tickMusic(track: MusicTrack) {
    try {
      if (track === 'title') {
        const lead = [
          'E4', 'G4', 'B4', 'E5', 'D5', 'C5', 'B4', null,
          'A4', 'C5', 'E5', 'D5', 'C5', 'B4', 'A4', 'G4',
          'F4', 'A4', 'C5', 'B4', 'A4', 'G4', 'F4', 'E4',
          'Eb4', 'Fs4', 'B4', 'A4', 'G4', 'Fs4', 'E4', null,
        ];
        const bass = [
          'E2', 'E3', 'E2', 'E3', 'E2', 'E3', 'G2', 'B2',
          'A2', 'A3', 'A2', 'A3', 'A2', 'A3', 'C3', 'A2',
          'D2', 'D3', 'D2', 'D3', 'G2', 'G3', 'G2', 'B2',
          'B2', 'B3', 'B2', 'B3', 'E2', 'G2', 'B2', null,
        ];
        const i = this.stepIdx % lead.length;
        const l = lead[i];
        const b = bass[i];
        if (l && NOTE_FREQ[l]) {
          this.playSynth(NOTE_FREQ[l], 0.16, {
            waveA: 'sawtooth',
            waveB: 'triangle',
            volume: 0.22,
            cutoff: 2600,
            bus: 'music',
          });
        }
        if (b && NOTE_FREQ[b]) {
          this.playSynth(NOTE_FREQ[b], 0.16, {
            waveA: 'triangle',
            waveB: 'sine',
            volume: 0.32,
            cutoff: 850,
            bus: 'music',
          });
        }
        if (i % 4 === 2) this.playNoise(0.04, 0.12, 3000, 7500, 0, 'music');
        this.stepIdx++;
        return;
      }

      if (track === 'vs') {
        const notes = [
          'C5', 'E5', 'G5', 'C6', null, 'G5', 'A5', 'B5',
          'C6', null, 'G5', null, 'C5', null, null, null,
        ];
        if (this.stepIdx < notes.length) {
          const n = notes[this.stepIdx];
          if (n && NOTE_FREQ[n]) {
            this.playSynth(NOTE_FREQ[n], 0.16, {
              waveA: 'sawtooth',
              waveB: 'square',
              volume: 0.24,
              cutoff: 3200,
              bus: 'music',
            });
            this.playSynth(NOTE_FREQ[n] / 2, 0.16, {
              waveA: 'triangle',
              waveB: 'sine',
              volume: 0.28,
              cutoff: 1200,
              bus: 'music',
            });
          }
        }
        this.stepIdx++;
        return;
      }

      if (track === 'fight') {
        const lead = [
          'E4', null, 'G4', 'B4', 'E5', null, 'D5', 'B4',
          'C5', null, 'A4', 'C5', 'B4', null, 'G4', null,
          'A4', 'B4', 'C5', 'D5', 'E5', null, 'C5', 'A4',
          'B4', null, 'B4', 'A4', 'G4', 'Fs4', 'E4', null,
          'E5', 'E5', 'E5', null, 'E5', 'E5', 'E5', null,
          'E5', 'G5', 'C5', 'D5', 'E5', null, null, null,
          'F5', 'F5', 'F5', 'F5', 'F5', 'E5', 'E5', 'E5',
          'G5', 'G5', 'F5', 'D5', 'E5', null, 'B4', null,
        ];
        const bass = [
          'E2', 'E2', 'E3', 'E2', 'E2', 'E3', 'G2', 'B2',
          'A2', 'A2', 'A3', 'A2', 'E2', 'E2', 'G2', 'B2',
          'A2', 'A2', 'A3', 'A2', 'C3', 'C3', 'A2', 'A2',
          'B2', 'B2', 'B3', 'B2', 'B2', 'A2', 'G2', 'Fs2',
        ];
        const li = this.stepIdx % lead.length;
        const bi = this.stepIdx % bass.length;
        const ln = lead[li];
        const bn = bass[bi];
        if (ln && NOTE_FREQ[ln]) {
          this.playSynth(NOTE_FREQ[ln], 0.13, {
            waveA: 'sawtooth',
            waveB: 'triangle',
            volume: 0.2,
            cutoff: 2800,
            bus: 'music',
          });
        }
        if (bn && NOTE_FREQ[bn]) {
          this.playSynth(NOTE_FREQ[bn], 0.14, {
            waveA: 'triangle',
            waveB: 'sawtooth',
            volume: 0.3,
            cutoff: 750,
            bus: 'music',
          });
        }
        if (this.stepIdx % 4 === 0) {
          this.playTone(105, 0.08, 'sine', 0.34, 38, 0, 'music');
        }
        if (this.stepIdx % 4 === 2) {
          this.playNoise(0.06, 0.18, 900, 3200, 0, 'music');
        }
        if (this.stepIdx % 2 === 1) {
          this.playNoise(0.025, 0.08, 4800, 9000, 0, 'music');
        }
        this.stepIdx++;
        return;
      }

      if (track === 'win') {
        const fanfare = [
          'C5', 'E5', 'G5', 'C6', null, 'G5', 'C6', null,
          'D5', 'F5', 'A5', 'D6', null, 'B5', 'C6', null,
        ];
        if (this.stepIdx < fanfare.length) {
          const n = fanfare[this.stepIdx];
          if (n && NOTE_FREQ[n]) {
            this.playSynth(NOTE_FREQ[n], 0.2, {
              waveA: 'sawtooth',
              waveB: 'square',
              volume: 0.26,
              cutoff: 3600,
              bus: 'music',
            });
            this.playSynth(NOTE_FREQ[n] / 2, 0.2, {
              waveA: 'triangle',
              waveB: 'sine',
              volume: 0.3,
              cutoff: 1400,
              bus: 'music',
            });
          }
        }
        this.stepIdx++;
        return;
      }

      if (track === 'lose') {
        const sad = ['E4', 'Eb4', 'D4', 'Cs4', 'C4', null, 'B3', null];
        if (this.stepIdx < sad.length) {
          const n = sad[this.stepIdx];
          if (n && NOTE_FREQ[n]) {
            this.playSynth(NOTE_FREQ[n], 0.26, {
              waveA: 'triangle',
              waveB: 'sine',
              volume: 0.28,
              cutoff: 1500,
              bus: 'music',
            });
          }
        }
        this.stepIdx++;
      }
    } catch (err) {
      console.error('[Audio] Error en secuenciador musical:', err);
    }
  }
}

export const audio = new SuperAudioEngine();
