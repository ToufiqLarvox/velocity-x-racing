import { CARS, MAX_UPGRADE_LEVEL, getCarSpec } from '../data/cars';
import { NativeBridge } from '../platform/NativeBridge';
import {
  CarCustomization,
  GameSettings,
  LeaderboardEntry,
  SaveData,
  TrackId
} from '../types/game';

export const SAVE_STORAGE_KEY = 'velocity_x_save_v1';
export const CURRENT_SAVE_VERSION = 1;

export function createDefaultSettings(): GameSettings {
  return {
    masterVolume: 0.8,
    musicVolume: 0.55,
    sfxVolume: 0.85,
    quality: 'auto',
    lighting: 'track-default',
    rainEnabled: false,
    bloomEnabled: true,
    cameraShake: true,
    cameraFovEffects: true,
    preferredCamera: 'chase',
    tractionAssist: 0.78,
    touchControlsAuto: true,
    touchSensitivity: 1.0,
    hapticsEnabled: true,
    batterySaver: false,
    fpsCap30: false
  };
}

export function createDefaultCarConfigs(): Record<string, CarCustomization> {
  const configs: Record<string, CarCustomization> = {};
  for (const car of CARS) {
    configs[car.id] = {
      paintColor: car.defaultColor,
      wheelStyle: 'aero',
      upgrades: { engine: 0, handling: 0, nitro: 0 }
    };
  }
  return configs;
}

export function createDefaultSaveData(): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    credits: 500,
    unlockedCars: ['vx01-apex'],
    selectedCarId: 'vx01-apex',
    carConfigs: createDefaultCarConfigs(),
    personalRecords: {
      'neon-city': { bestLapMs: null, bestRaceMs: null },
      'mountain-rush': { bestLapMs: null, bestRaceMs: null },
      'desert-storm': { bestLapMs: null, bestRaceMs: null },
      'coastal-highway': { bestLapMs: null, bestRaceMs: null }
    },
    endlessHighScore: 0,
    endlessBestDistance: 0,
    leaderboard: [],
    settings: createDefaultSettings()
  };
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function sanitizeSaveData(raw: unknown): SaveData {
  const defaults = createDefaultSaveData();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Partial<SaveData>;

  const validCarIds = new Set(CARS.map((c) => c.id));
  const unlockedCars = Array.isArray(obj.unlockedCars)
    ? Array.from(new Set(['vx01-apex', ...obj.unlockedCars.filter((id) => typeof id === 'string' && validCarIds.has(id))]))
    : defaults.unlockedCars;

  const selectedCarId =
    typeof obj.selectedCarId === 'string' && unlockedCars.includes(obj.selectedCarId)
      ? obj.selectedCarId
      : 'vx01-apex';

  const carConfigs = createDefaultCarConfigs();
  if (obj.carConfigs && typeof obj.carConfigs === 'object') {
    for (const car of CARS) {
      const incoming = obj.carConfigs[car.id];
      if (!incoming || typeof incoming !== 'object') continue;
      const paintColor =
        typeof incoming.paintColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(incoming.paintColor)
          ? incoming.paintColor
          : car.defaultColor;
      const wheelStyle =
        incoming.wheelStyle === 'aero' ||
        incoming.wheelStyle === 'twinstar' ||
        incoming.wheelStyle === 'turbofan' ||
        incoming.wheelStyle === 'mesh'
          ? incoming.wheelStyle
          : 'aero';
      const upg = incoming.upgrades ?? { engine: 0, handling: 0, nitro: 0 };
      carConfigs[car.id] = {
        paintColor,
        wheelStyle,
        upgrades: {
          engine: Math.round(clamp(upg.engine, 0, MAX_UPGRADE_LEVEL, 0)),
          handling: Math.round(clamp(upg.handling, 0, MAX_UPGRADE_LEVEL, 0)),
          nitro: Math.round(clamp(upg.nitro, 0, MAX_UPGRADE_LEVEL, 0))
        }
      };
    }
  }

  const personalRecords = { ...defaults.personalRecords };
  if (obj.personalRecords && typeof obj.personalRecords === 'object') {
    for (const key of Object.keys(personalRecords) as TrackId[]) {
      const rec = obj.personalRecords[key];
      if (!rec || typeof rec !== 'object') continue;
      personalRecords[key] = {
        bestLapMs:
          typeof rec.bestLapMs === 'number' && Number.isFinite(rec.bestLapMs) && rec.bestLapMs > 0
            ? rec.bestLapMs
            : null,
        bestRaceMs:
          typeof rec.bestRaceMs === 'number' && Number.isFinite(rec.bestRaceMs) && rec.bestRaceMs > 0
            ? rec.bestRaceMs
            : null
      };
    }
  }

  const s = (obj.settings ?? {}) as Partial<GameSettings>;
  const settings: GameSettings = {
    masterVolume: clamp(s.masterVolume, 0, 1, defaults.settings.masterVolume),
    musicVolume: clamp(s.musicVolume, 0, 1, defaults.settings.musicVolume),
    sfxVolume: clamp(s.sfxVolume, 0, 1, defaults.settings.sfxVolume),
    quality:
      s.quality === 'low' || s.quality === 'medium' || s.quality === 'high' || s.quality === 'auto'
        ? s.quality
        : defaults.settings.quality,
    lighting:
      s.lighting === 'day' || s.lighting === 'night' || s.lighting === 'track-default'
        ? s.lighting
        : defaults.settings.lighting,
    rainEnabled: typeof s.rainEnabled === 'boolean' ? s.rainEnabled : defaults.settings.rainEnabled,
    bloomEnabled: typeof s.bloomEnabled === 'boolean' ? s.bloomEnabled : defaults.settings.bloomEnabled,
    cameraShake: typeof s.cameraShake === 'boolean' ? s.cameraShake : defaults.settings.cameraShake,
    cameraFovEffects:
      typeof s.cameraFovEffects === 'boolean' ? s.cameraFovEffects : defaults.settings.cameraFovEffects,
    preferredCamera:
      s.preferredCamera === 'chase' ||
      s.preferredCamera === 'close' ||
      s.preferredCamera === 'hood' ||
      s.preferredCamera === 'cinematic'
        ? s.preferredCamera
        : defaults.settings.preferredCamera,
    tractionAssist: clamp(s.tractionAssist, 0.3, 1.0, defaults.settings.tractionAssist),
    touchControlsAuto:
      typeof s.touchControlsAuto === 'boolean' ? s.touchControlsAuto : defaults.settings.touchControlsAuto,
    touchSensitivity: clamp(s.touchSensitivity, 0.6, 1.4, defaults.settings.touchSensitivity),
    hapticsEnabled: typeof s.hapticsEnabled === 'boolean' ? s.hapticsEnabled : defaults.settings.hapticsEnabled,
    batterySaver: typeof s.batterySaver === 'boolean' ? s.batterySaver : defaults.settings.batterySaver,
    fpsCap30: typeof s.fpsCap30 === 'boolean' ? s.fpsCap30 : defaults.settings.fpsCap30
  };

  const leaderboard: LeaderboardEntry[] = Array.isArray(obj.leaderboard)
    ? obj.leaderboard
        .filter(
          (entry): entry is LeaderboardEntry =>
            !!entry &&
            typeof entry === 'object' &&
            typeof entry.id === 'string' &&
            typeof entry.timeMs === 'number' &&
            Number.isFinite(entry.timeMs)
        )
        .slice(0, 40)
    : [];

  return {
    version: CURRENT_SAVE_VERSION,
    credits: Math.max(0, Math.round(clamp(obj.credits, 0, 99_999_999, defaults.credits))),
    unlockedCars,
    selectedCarId,
    carConfigs,
    personalRecords,
    endlessHighScore: Math.max(0, Math.round(clamp(obj.endlessHighScore, 0, 99_999_999, 0))),
    endlessBestDistance: Math.max(0, Math.round(clamp(obj.endlessBestDistance, 0, 99_999_999, 0))),
    leaderboard,
    settings
  };
}

export class SaveManager {
  private data: SaveData;

  constructor(private readonly storageKey = SAVE_STORAGE_KEY) {
    this.data = this.load();
  }

  public load(): SaveData {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) {
        const fresh = createDefaultSaveData();
        this.data = fresh;
        return fresh;
      }
      const parsed: unknown = JSON.parse(raw);
      const sanitized = sanitizeSaveData(parsed);
      this.data = sanitized;
      return sanitized;
    } catch {
      const fresh = createDefaultSaveData();
      this.data = fresh;
      return fresh;
    }
  }

  public async hydrateFromNative(): Promise<void> {
    if (!NativeBridge.isNative()) return;
    const rawNative = await NativeBridge.readPreference(this.storageKey);
    const hasLocal = Boolean(localStorage.getItem(this.storageKey));
    if (rawNative) {
      try {
        const parsed: unknown = JSON.parse(rawNative);
        const nativeSanitized = sanitizeSaveData(parsed);
        // Restore durable Preferences backup if localStorage was wiped by Android OS or if native has more progress
        if (!hasLocal || nativeSanitized.credits > this.data.credits || nativeSanitized.leaderboard.length > this.data.leaderboard.length) {
          this.data = nativeSanitized;
          localStorage.setItem(this.storageKey, JSON.stringify(this.data));
        }
      } catch {
        // Ignore corrupted native JSON safely
      }
    } else if (hasLocal) {
      await NativeBridge.writePreference(this.storageKey, JSON.stringify(this.data));
    }
  }

  public save(): void {
    const serialized = JSON.stringify(this.data);
    try {
      localStorage.setItem(this.storageKey, serialized);
    } catch {
      // Ignore storage quota or private mode errors safely
    }
    void NativeBridge.writePreference(this.storageKey, serialized);
  }

  public getData(): SaveData {
    return this.data;
  }

  public resetAll(): SaveData {
    this.data = createDefaultSaveData();
    this.save();
    return this.data;
  }

  public addCredits(amount: number): number {
    if (!Number.isFinite(amount) || amount <= 0) return this.data.credits;
    this.data.credits += Math.round(amount);
    this.save();
    return this.data.credits;
  }

  public unlockCar(carId: string): boolean {
    const spec = getCarSpec(carId);
    if (this.data.unlockedCars.includes(spec.id)) {
      this.data.selectedCarId = spec.id;
      this.save();
      return true;
    }
    if (this.data.credits < spec.cost) return false;
    this.data.credits -= spec.cost;
    this.data.unlockedCars.push(spec.id);
    this.data.selectedCarId = spec.id;
    this.save();
    return true;
  }

  public selectCar(carId: string): boolean {
    if (!this.data.unlockedCars.includes(carId)) return false;
    this.data.selectedCarId = carId;
    this.save();
    return true;
  }

  public getCarCustomization(carId: string): CarCustomization {
    if (!this.data.carConfigs[carId]) {
      const spec = getCarSpec(carId);
      this.data.carConfigs[carId] = {
        paintColor: spec.defaultColor,
        wheelStyle: 'aero',
        upgrades: { engine: 0, handling: 0, nitro: 0 }
      };
    }
    return this.data.carConfigs[carId];
  }

  public updateCarAppearance(carId: string, patch: Partial<Pick<CarCustomization, 'paintColor' | 'wheelStyle'>>): void {
    const cfg = this.getCarCustomization(carId);
    if (patch.paintColor) cfg.paintColor = patch.paintColor;
    if (patch.wheelStyle) cfg.wheelStyle = patch.wheelStyle;
    this.save();
  }

  public purchaseUpgrade(
    carId: string,
    category: keyof CarCustomization['upgrades'],
    cost: number
  ): boolean {
    if (!this.data.unlockedCars.includes(carId)) return false;
    const cfg = this.getCarCustomization(carId);
    const current = cfg.upgrades[category];
    if (current >= MAX_UPGRADE_LEVEL || this.data.credits < cost) return false;
    this.data.credits -= cost;
    cfg.upgrades[category] = current + 1;
    this.save();
    return true;
  }

  public updateSettings(patch: Partial<GameSettings>): GameSettings {
    this.data.settings = { ...this.data.settings, ...patch };
    this.save();
    return this.data.settings;
  }

  public recordRaceFinish(entry: Omit<LeaderboardEntry, 'id' | 'dateIso'>): boolean {
    let isNewRecord = false;
    if (entry.mode === 'endless') {
      const dist = entry.distanceMeters ?? 0;
      const score = entry.timeMs; // for endless we store score separately if needed, or distance
      if (dist > this.data.endlessBestDistance) {
        this.data.endlessBestDistance = dist;
        isNewRecord = true;
      }
      if (score > this.data.endlessHighScore) {
        this.data.endlessHighScore = score;
        isNewRecord = true;
      }
    } else if (entry.trackId !== 'endless-highway') {
      const rec = this.data.personalRecords[entry.trackId];
      if (entry.mode === 'circuit') {
        if (rec.bestRaceMs === null || entry.timeMs < rec.bestRaceMs) {
          rec.bestRaceMs = entry.timeMs;
          isNewRecord = true;
        }
      } else if (entry.mode === 'timetrial') {
        if (rec.bestLapMs === null || entry.timeMs < rec.bestLapMs) {
          rec.bestLapMs = entry.timeMs;
          isNewRecord = true;
        }
      }
    }

    const fullEntry: LeaderboardEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      dateIso: new Date().toISOString()
    };

    this.data.leaderboard.push(fullEntry);
    // Keep top entries sorted per mode/track, cap at 40 total
    this.data.leaderboard.sort((a, b) => {
      if (a.mode === 'endless' && b.mode === 'endless') {
        return (b.distanceMeters ?? 0) - (a.distanceMeters ?? 0);
      }
      return a.timeMs - b.timeMs;
    });
    if (this.data.leaderboard.length > 40) {
      this.data.leaderboard = this.data.leaderboard.slice(0, 40);
    }

    this.save();
    return isNewRecord;
  }

  public updateBestLap(trackId: TrackId, lapMs: number): boolean {
    const rec = this.data.personalRecords[trackId];
    if (rec.bestLapMs === null || lapMs < rec.bestLapMs) {
      rec.bestLapMs = lapMs;
      this.save();
      return true;
    }
    return false;
  }
}
