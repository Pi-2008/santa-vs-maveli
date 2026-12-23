/**
 * Procedural Web Audio synthesizer for zero-404 game sound effects,
 * looping arcade music, and territory-reactive weather ambience
 * (freezing winter wind <-> warm Kerala tropical breeze).
 * Mirrors Unity AudioSource clips to be imported in Phase 3.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private ambienceActive = false;
  private winterGain: GainNode | null = null;
  private summerGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private targetBlend = 0.5; // 0 = winter (Santa), 1 = summer (Maveli)

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 1, this.ctx.currentTime, 0.04);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    destination?: AudioNode,
  ): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(destination || this.masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private playNoiseBurst(duration: number, filterFreq: number, q: number, volume: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const bufferSize = Math.max(128, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = q;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  /**
   * Starts subtle looping arcade music + territory-reactive wind/breeze ambience.
   */
  public startMatchAudio(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // 1. Continuous filtered noise ambience bed (winter wind <-> warm breeze)
    if (!this.ambienceActive) {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const out = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (last + 0.04 * white) / 1.04;
        last = out[i];
      }

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      // Winter icy whistling wind filter
      const winterFilter = ctx.createBiquadFilter();
      winterFilter.type = 'bandpass';
      winterFilter.frequency.value = 540;
      winterFilter.Q.value = 1.6;
      const wGain = ctx.createGain();
      wGain.gain.value = 0.032;

      // Summer warm open breeze filter
      const summerFilter = ctx.createBiquadFilter();
      summerFilter.type = 'lowpass';
      summerFilter.frequency.value = 320;
      const sGain = ctx.createGain();
      sGain.gain.value = 0.02;

      src.connect(winterFilter);
      winterFilter.connect(wGain);
      wGain.connect(this.masterGain);

      src.connect(summerFilter);
      summerFilter.connect(sGain);
      sGain.connect(this.masterGain);

      src.start();
      this.noiseSource = src;
      this.winterGain = wGain;
      this.summerGain = sGain;
      this.ambienceActive = true;
    }

    // 2. Cheerful lightweight procedural music loop (blends festive bells & tropical marimba)
    if (this.musicTimer !== null) return;
    const scaleWinter = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33];
    const scaleSummer = [392.0, 440.0, 523.25, 587.33, 659.25, 587.33, 440.0, 523.25];
    const bassLine = [130.81, 130.81, 164.81, 164.81, 196.0, 196.0, 146.83, 146.83];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const step = this.musicStep % 8;
      const b = this.targetBlend; // 0 winter, 1 summer

      // Soft warm bass pulse on downbeats
      if (step % 2 === 0) {
        this.playTone(bassLine[step], bassLine[step] * 0.99, 0.28, 'triangle', 0.032);
      }

      // Winter sparkling chime (louder in Santa's territory)
      if (b < 0.85) {
        const vol = (1 - b * 0.75) * 0.022;
        this.playTone(scaleWinter[step], scaleWinter[step], 0.24, 'sine', vol);
      }

      // Kerala warm marimba/pluck groove (louder in Maveli's territory)
      if (b > 0.15) {
        const vol = (0.25 + b * 0.75) * 0.025;
        this.playTone(scaleSummer[step], scaleSummer[step] * 0.985, 0.16, 'triangle', vol, 0.01);
      }

      // Subtle playful tick percussion
      if (step % 4 === 2) {
        this.playNoiseBurst(0.035, 3200 - b * 1400, 2.2, 0.014);
      }

      this.musicStep++;
    }, 340);
  }

  public setWeatherBlend(blend: number): void {
    this.targetBlend = Math.max(0, Math.min(1, blend));
    if (!this.ctx || !this.winterGain || !this.summerGain) return;
    const now = this.ctx.currentTime;
    this.winterGain.gain.setTargetAtTime(0.048 * (1 - this.targetBlend * 0.85), now, 0.25);
    this.summerGain.gain.setTargetAtTime(0.03 * (0.2 + this.targetBlend * 0.8), now, 0.25);
  }

  public stopMatchAudio(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
      } catch {
        // already stopped
      }
      this.noiseSource.disconnect();
      this.noiseSource = null;
    }
    this.winterGain = null;
    this.summerGain = null;
    this.ambienceActive = false;
  }

  public setMusicPaused(paused: boolean): void {
    if (!this.ctx || !this.winterGain || !this.summerGain) return;
    const now = this.ctx.currentTime;
    if (paused) {
      this.winterGain.gain.setTargetAtTime(0.005, now, 0.15);
      this.summerGain.gain.setTargetAtTime(0.005, now, 0.15);
    } else {
      this.setWeatherBlend(this.targetBlend);
    }
  }

  public playUiSelect(): void {
    this.playTone(480, 720, 0.095, 'triangle', 0.11);
  }

  public playViewToggle(toFirstPerson: boolean): void {
    if (toFirstPerson) {
      this.playTone(360, 620, 0.11, 'sine', 0.09);
    } else {
      this.playTone(580, 340, 0.11, 'sine', 0.09);
    }
  }

  public playCharacterLock(team: 'santa' | 'maveli'): void {
    if (team === 'santa') {
      // Crisp frosty bell chord
      this.playTone(659.25, 659.25, 0.25, 'sine', 0.12, 0);
      this.playTone(987.77, 987.77, 0.35, 'triangle', 0.11, 0.05);
      this.playTone(1318.5, 1318.5, 0.45, 'sine', 0.09, 0.1);
    } else {
      // Warm royal horn / brass fifth
      this.playTone(293.66, 293.66, 0.28, 'sawtooth', 0.06, 0);
      this.playTone(440, 440, 0.38, 'triangle', 0.12, 0.06);
      this.playTone(587.33, 587.33, 0.42, 'triangle', 0.1, 0.12);
    }
  }

  public playCollect(team: 'santa' | 'maveli'): void {
    if (team === 'santa') {
      // Crisp snow crunch + icy sparkle
      this.playNoiseBurst(0.09, 1600, 1.4, 0.07);
      this.playTone(520, 920, 0.12, 'sine', 0.1, 0.02);
    } else {
      // Soft leafy pluck + warm chime
      this.playNoiseBurst(0.07, 900, 2.2, 0.05);
      this.playTone(390, 660, 0.12, 'triangle', 0.1, 0.02);
    }
  }

  public playThrow(): void {
    // Crisp air whoosh + snappy launch pop
    this.playNoiseBurst(0.11, 1200, 0.9, 0.09);
    this.playTone(340, 115, 0.13, 'sine', 0.12);
  }

  public playHitPlayer(): void {
    // Punchy arcade impact + crisp hitmarker ping
    this.playNoiseBurst(0.14, 650, 0.7, 0.14);
    this.playTone(190, 52, 0.22, 'square', 0.11);
    this.playTone(980, 1320, 0.08, 'sine', 0.11, 0.01);
    this.playTone(420, 160, 0.18, 'triangle', 0.1, 0.03);
  }

  public playHitObstacle(): void {
    this.playNoiseBurst(0.06, 700, 1.8, 0.06);
    this.playTone(190, 88, 0.08, 'triangle', 0.07);
  }

  public playSteal(): void {
    this.playTone(523.25, 659.25, 0.12, 'triangle', 0.12, 0);
    this.playTone(659.25, 880, 0.16, 'triangle', 0.12, 0.08);
    this.playTone(1046.5, 1174.6, 0.22, 'sine', 0.11, 0.16);
  }

  public playItemReturn(): void {
    this.playTone(520, 290, 0.2, 'sine', 0.1, 0);
    this.playTone(390, 240, 0.18, 'triangle', 0.08, 0.08);
  }

  public playDeposit(): void {
    this.playTone(523.25, 523.25, 0.16, 'triangle', 0.14, 0);
    this.playTone(659.25, 659.25, 0.16, 'triangle', 0.14, 0.08);
    this.playTone(783.99, 783.99, 0.18, 'triangle', 0.14, 0.16);
    this.playTone(1046.5, 1046.5, 0.44, 'sine', 0.15, 0.24);
    this.playTone(1318.5, 1318.5, 0.36, 'sine', 0.09, 0.32);
  }

  public playRespawn(): void {
    this.playTone(280, 620, 0.24, 'sine', 0.11);
    this.playTone(560, 840, 0.16, 'triangle', 0.07, 0.08);
  }

  public playMatchEnd(victory: boolean): void {
    if (victory) {
      this.playTone(523.25, 523.25, 0.18, 'triangle', 0.14, 0);
      this.playTone(659.25, 659.25, 0.18, 'triangle', 0.14, 0.12);
      this.playTone(783.99, 783.99, 0.22, 'triangle', 0.14, 0.24);
      this.playTone(1046.5, 1046.5, 0.6, 'triangle', 0.16, 0.38);
      this.playTone(1318.5, 1318.5, 0.55, 'sine', 0.1, 0.46);
    } else {
      this.playTone(392, 349, 0.24, 'triangle', 0.12, 0);
      this.playTone(329, 246, 0.45, 'triangle', 0.12, 0.22);
    }
  }
}

export const soundEngine = new SoundEngine();
