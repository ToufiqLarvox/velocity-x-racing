import { GameSettings } from '../types/game';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Continuous engine & drift & nitro nodes
  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private screechSource: AudioBufferSourceNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private screechGain: GainNode | null = null;

  private nitroSource: AudioBufferSourceNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;
  private engineActive = false;

  private masterVol = 0.8;
  private musicVol = 0.55;
  private sfxVol = 0.85;
  private lastCollisionMs = 0;

  public applySettings(settings: Pick<GameSettings, 'masterVolume' | 'musicVolume' | 'sfxVolume'>): void {
    this.masterVol = settings.masterVolume;
    this.musicVol = settings.musicVolume;
    this.sfxVol = settings.sfxVolume;

    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.masterVol, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.35, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.04);
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.applySettings({
        masterVolume: this.masterVol,
        musicVolume: this.musicVol,
        sfxVolume: this.sfxVol
      });
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public startEngine(): void {
    if (!this.ctx || !this.sfxGain || this.engineActive) return;

    this.engineOsc1 = this.ctx.createOscillator();
    this.engineOsc2 = this.ctx.createOscillator();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc1.type = 'sawtooth';
    this.engineOsc2.type = 'triangle';
    this.engineOsc1.frequency.value = 65;
    this.engineOsc2.frequency.value = 130;

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineFilter.Q.value = 2.5;

    this.engineGain.gain.value = 0.001;

    this.engineOsc1.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc1.start();
    this.engineOsc2.start();

    if (this.noiseBuffer) {
      // Tire screech loop
      this.screechSource = this.ctx.createBufferSource();
      this.screechSource.buffer = this.noiseBuffer;
      this.screechSource.loop = true;
      this.screechFilter = this.ctx.createBiquadFilter();
      this.screechFilter.type = 'bandpass';
      this.screechFilter.frequency.value = 1400;
      this.screechFilter.Q.value = 5.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechSource.connect(this.screechFilter);
      this.screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);
      this.screechSource.start();

      // Nitro whoosh loop
      this.nitroSource = this.ctx.createBufferSource();
      this.nitroSource.buffer = this.noiseBuffer;
      this.nitroSource.loop = true;
      this.nitroFilter = this.ctx.createBiquadFilter();
      this.nitroFilter.type = 'bandpass';
      this.nitroFilter.frequency.value = 600;
      this.nitroFilter.Q.value = 1.6;
      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;
      this.nitroSource.connect(this.nitroFilter);
      this.nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.sfxGain);
      this.nitroSource.start();
    }

    this.engineActive = true;
  }

  public updateVehicleAudio(
    rpmRatio: number,
    throttle: number,
    drifting: boolean,
    nitroActive: boolean,
    braking: boolean,
    speedKmh: number
  ): void {
    if (!this.ctx || !this.engineActive) return;
    const now = this.ctx.currentTime;
    const clampedRpm = Math.max(0.12, Math.min(1.05, rpmRatio));

    if (this.engineOsc1 && this.engineOsc2 && this.engineFilter && this.engineGain) {
      const baseFreq = 48 + clampedRpm * 145;
      this.engineOsc1.frequency.setTargetAtTime(baseFreq, now, 0.04);
      this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.04);
      this.engineFilter.frequency.setTargetAtTime(320 + clampedRpm * 1650 + throttle * 500, now, 0.05);
      const level = 0.065 + throttle * 0.065 + clampedRpm * 0.04;
      this.engineGain.gain.setTargetAtTime(level, now, 0.05);
    }

    if (this.screechGain && this.screechFilter) {
      const wantScreech = (drifting || (braking && speedKmh > 55)) && speedKmh > 18;
      this.screechGain.gain.setTargetAtTime(wantScreech ? 0.11 : 0, now, 0.05);
      this.screechFilter.frequency.setTargetAtTime(1250 + Math.min(800, speedKmh * 3), now, 0.05);
    }

    if (this.nitroGain && this.nitroFilter) {
      this.nitroGain.gain.setTargetAtTime(nitroActive ? 0.18 : 0, now, 0.05);
      this.nitroFilter.frequency.setTargetAtTime(nitroActive ? 950 : 450, now, 0.08);
    }
  }

  public stopEngine(): void {
    if (!this.engineActive) return;
    this.engineActive = false;
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.screechSource?.stop();
      this.nitroSource?.stop();
    } catch {
      // ignore already stopped
    }
    this.engineOsc1?.disconnect();
    this.engineOsc2?.disconnect();
    this.engineFilter?.disconnect();
    this.engineGain?.disconnect();
    this.screechSource?.disconnect();
    this.screechFilter?.disconnect();
    this.screechGain?.disconnect();
    this.nitroSource?.disconnect();
    this.nitroFilter?.disconnect();
    this.nitroGain?.disconnect();

    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.screechSource = null;
    this.screechFilter = null;
    this.screechGain = null;
    this.nitroSource = null;
    this.nitroFilter = null;
    this.nitroGain = null;
  }

  public playGearShift(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(175, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastCollisionMs < 110) return;
    this.lastCollisionMs = nowMs;

    const clamped = Math.min(1, Math.max(0.15, intensity));
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 * clamped + 40, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.22);
    gain.gain.setValueAtTime(0.28 * clamped, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.25);

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.2 * clamped, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      noise.start(now);
      noise.stop(now + 0.18);
    }
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isGo ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.exponentialRampToValueAtTime(1174, now + 0.15);
    }
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.38 : 0.2));
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.4 : 0.22));
  }

  public playVictory(): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const base = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = base + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.46);
    });
  }

  public playClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public startMusic(): void {
    if (this.musicPlaying) return;
    this.unlock();
    if (!this.ctx || !this.musicGain) return;
    this.musicPlaying = true;
    const bassPattern = [55, 55, 65.41, 55, 73.42, 65.41, 55, 49];
    const leadPattern = [220, 0, 261.63, 329.63, 293.66, 0, 261.63, 246.94];

    const stepTick = () => {
      if (!this.musicPlaying || !this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const idx = this.musicStep % bassPattern.length;
      const bassFreq = bassPattern[idx];
      const leadFreq = leadPattern[idx];

      // Driving synthwave bass pulse
      const bOsc = this.ctx.createOscillator();
      const bFilter = this.ctx.createBiquadFilter();
      const bGain = this.ctx.createGain();
      bOsc.type = 'sawtooth';
      bOsc.frequency.setValueAtTime(bassFreq, now);
      bFilter.type = 'lowpass';
      bFilter.frequency.setValueAtTime(420, now);
      bGain.gain.setValueAtTime(0.24, now);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      bOsc.connect(bFilter);
      bFilter.connect(bGain);
      bGain.connect(this.musicGain);
      bOsc.start(now);
      bOsc.stop(now + 0.17);

      if (leadFreq > 0 && this.musicStep % 2 === 0) {
        const lOsc = this.ctx.createOscillator();
        const lGain = this.ctx.createGain();
        lOsc.type = 'triangle';
        lOsc.frequency.setValueAtTime(leadFreq, now);
        lGain.gain.setValueAtTime(0.11, now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        lOsc.connect(lGain);
        lGain.connect(this.musicGain);
        lOsc.start(now);
        lOsc.stop(now + 0.32);
      }

      // Driving synthwave kick on every 2nd step + hi-hat offbeat
      if (this.musicStep % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(115, now);
        kick.frequency.exponentialRampToValueAtTime(38, now + 0.11);
        kGain.gain.setValueAtTime(0.28, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kick.connect(kGain);
        kGain.connect(this.musicGain);
        kick.start(now);
        kick.stop(now + 0.14);
      } else if (this.noiseBuffer) {
        const hat = this.ctx.createBufferSource();
        hat.buffer = this.noiseBuffer;
        const hFilter = this.ctx.createBiquadFilter();
        hFilter.type = 'highpass';
        hFilter.frequency.value = 6500;
        const hGain = this.ctx.createGain();
        hGain.gain.setValueAtTime(0.06, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        hat.connect(hFilter);
        hFilter.connect(hGain);
        hGain.connect(this.musicGain);
        hat.start(now);
        hat.stop(now + 0.05);
      }

      this.musicStep++;
    };

    stepTick();
    this.musicTimer = window.setInterval(stepTick, 185);
  }

  public stopMusic(): void {
    this.musicPlaying = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend();
    }
  }

  public resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public dispose(): void {
    this.stopEngine();
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
