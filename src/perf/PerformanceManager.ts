import { QualityPreset } from '../types/game';

export type ResolvedQuality = 'low' | 'medium' | 'high';

export interface QualityConfig {
  tier: ResolvedQuality;
  pixelRatio: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  particleBudget: number;
  bloomEnabled: boolean;
  farPlane: number;
}

export class PerformanceManager {
  private preset: QualityPreset = 'auto';
  private activeTier: ResolvedQuality = 'high';
  private bloomSetting = true;
  private batterySaver = false;

  private frameCount = 0;
  private accumTime = 0;
  private currentFps = 60;
  private lowFpsStreak = 0;
  private highFpsStreak = 0;

  private onQualityChange?: (cfg: QualityConfig) => void;

  constructor(initialPreset: QualityPreset = 'auto', bloomEnabled = true, batterySaver = false) {
    this.preset = initialPreset;
    this.bloomSetting = bloomEnabled;
    this.batterySaver = batterySaver;
    this.activeTier = this.resolveInitialTier(initialPreset);
  }

  private resolveInitialTier(preset: QualityPreset): ResolvedQuality {
    if (this.batterySaver) return 'low';
    if (preset !== 'auto') return preset;
    const isTouchOrSmall =
      typeof window !== 'undefined' &&
      (window.innerWidth <= 960 || (navigator.maxTouchPoints ?? 0) > 0);
    return isTouchOrSmall ? 'medium' : 'high';
  }

  public setOnQualityChange(cb: (cfg: QualityConfig) => void): void {
    this.onQualityChange = cb;
  }

  public configure(preset: QualityPreset, bloomEnabled: boolean, batterySaver = false): QualityConfig {
    this.preset = preset;
    this.bloomSetting = bloomEnabled;
    this.batterySaver = batterySaver;
    this.activeTier = this.resolveInitialTier(preset);
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    const cfg = this.getConfig();
    this.onQualityChange?.(cfg);
    return cfg;
  }

  public getConfig(): QualityConfig {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    if (this.activeTier === 'low') {
      return {
        tier: 'low',
        pixelRatio: Math.min(dpr, 1.0),
        shadowsEnabled: false,
        shadowMapSize: 512,
        particleBudget: 45,
        bloomEnabled: false,
        farPlane: 750
      };
    }
    if (this.activeTier === 'medium') {
      return {
        tier: 'medium',
        pixelRatio: Math.min(dpr, 1.25),
        shadowsEnabled: true,
        shadowMapSize: 512,
        particleBudget: 85,
        bloomEnabled: false,
        farPlane: 900
      };
    }
    return {
      tier: 'high',
      pixelRatio: Math.min(dpr, 1.5),
      shadowsEnabled: true,
      shadowMapSize: 1024,
      particleBudget: 150,
      bloomEnabled: this.bloomSetting,
      farPlane: 1200
    };
  }

  public recordFrame(dtSeconds: number): number {
    this.frameCount++;
    this.accumTime += dtSeconds;

    if (this.accumTime >= 0.75) {
      this.currentFps = Math.round(this.frameCount / this.accumTime);
      this.frameCount = 0;
      this.accumTime = 0;

      if (this.preset === 'auto') {
        if (this.currentFps < 28) {
          this.lowFpsStreak++;
          this.highFpsStreak = 0;
          if (this.lowFpsStreak >= 2 && this.activeTier !== 'low') {
            this.activeTier = this.activeTier === 'high' ? 'medium' : 'low';
            this.lowFpsStreak = 0;
            this.onQualityChange?.(this.getConfig());
          }
        } else if (this.currentFps >= 55) {
          this.highFpsStreak++;
          this.lowFpsStreak = 0;
          if (this.highFpsStreak >= 6 && this.activeTier === 'low') {
            this.activeTier = 'medium';
            this.highFpsStreak = 0;
            this.onQualityChange?.(this.getConfig());
          }
        } else {
          this.lowFpsStreak = 0;
          this.highFpsStreak = 0;
        }
      }
    }

    return this.currentFps;
  }

  public getFps(): number {
    return this.currentFps;
  }

  public getActiveTier(): ResolvedQuality {
    return this.activeTier;
  }
}
