export type GameMode = 'circuit' | 'timetrial' | 'endless';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type LightingPreset = 'day' | 'night';
export type QualityPreset = 'low' | 'medium' | 'high' | 'auto';
export type CameraMode = 'chase' | 'close' | 'hood' | 'cinematic';
export type WheelStyle = 'aero' | 'twinstar' | 'turbofan' | 'mesh';
export type CarBodyStyle = 'apex' | 'gt' | 'drift' | 'muscle' | 'hyper';
export type TrackId = 'neon-city' | 'mountain-rush' | 'desert-storm' | 'coastal-highway';

export type ScreenId =
  | 'loading'
  | 'menu'
  | 'mode-select'
  | 'track-select'
  | 'garage'
  | 'customize'
  | 'difficulty'
  | 'hud'
  | 'pause'
  | 'results'
  | 'leaderboard'
  | 'settings'
  | 'how-to-play'
  | 'android-download';

export interface CarStats {
  /** Top speed in m/s */
  maxSpeed: number;
  /** Forward drive acceleration force factor */
  acceleration: number;
  /** Lateral grip & steering responsiveness (1-10 scale normalized) */
  handling: number;
  /** Braking power factor */
  braking: number;
  /** Nitro tank capacity (0-150) */
  nitroCapacity: number;
  /** Mass in kg */
  mass: number;
}

export interface CarSpec {
  id: string;
  name: string;
  manufacturer: string;
  tagline: string;
  cost: number;
  bodyStyle: CarBodyStyle;
  defaultColor: string;
  accentColor: string;
  stats: CarStats;
}

export interface CarUpgrades {
  engine: number; // 0..3
  handling: number; // 0..3
  nitro: number; // 0..3
}

export interface CarCustomization {
  paintColor: string;
  wheelStyle: WheelStyle;
  upgrades: CarUpgrades;
}

export interface TrackPoint {
  x: number;
  y: number;
  z: number;
  /** Optional tunnel flag around this control point */
  tunnel?: boolean;
  /** Optional bridge/viaduct flag around this control point */
  bridge?: boolean;
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  environment: 'city' | 'mountain' | 'desert' | 'coastal';
  defaultLighting: LightingPreset;
  laps: number;
  roadWidth: number;
  shoulderWidth: number;
  checkpointCount: number;
  rewardBase: number;
  controlPoints: TrackPoint[];
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  quality: QualityPreset;
  lighting: LightingPreset | 'track-default';
  rainEnabled: boolean;
  bloomEnabled: boolean;
  cameraShake: boolean;
  cameraFovEffects: boolean;
  preferredCamera: CameraMode;
  tractionAssist: number; // 0.3..1.0
  touchControlsAuto: boolean;
  touchSensitivity: number; // 0.6..1.4
  hapticsEnabled: boolean;
  batterySaver: boolean;
  fpsCap30: boolean;
}

export interface LeaderboardEntry {
  id: string;
  mode: GameMode;
  trackId: TrackId | 'endless-highway';
  carId: string;
  carName: string;
  timeMs: number;
  distanceMeters?: number;
  difficulty?: Difficulty;
  dateIso: string;
}

export interface PersonalRecord {
  bestLapMs: number | null;
  bestRaceMs: number | null;
}

export interface SaveData {
  version: number;
  credits: number;
  unlockedCars: string[];
  selectedCarId: string;
  carConfigs: Record<string, CarCustomization>;
  personalRecords: Record<TrackId, PersonalRecord>;
  endlessHighScore: number;
  endlessBestDistance: number;
  leaderboard: LeaderboardEntry[];
  settings: GameSettings;
}

export interface InputState {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (right) to +1 (left)
  handbrake: boolean;
  nitro: boolean;
}

export interface RacerTelemetry {
  id: string;
  name: string;
  isPlayer: boolean;
  carId: string;
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  nitro: number;
  maxNitro: number;
  isDrifting: boolean;
  isNitroActive: boolean;
  isOffRoad: boolean;
  damage: number; // 0..100
  lap: number;
  totalLaps: number;
  nextCheckpoint: number;
  totalCheckpoints: number;
  progressDistance: number;
  position: number;
  finished: boolean;
  finishTimeMs: number | null;
  bestLapMs: number | null;
  currentLapMs: number;
  worldX: number;
  worldZ: number;
  headingRad: number;
}

export interface RaceResultSummary {
  mode: GameMode;
  trackId: TrackId | 'endless-highway';
  difficulty: Difficulty;
  position: number;
  totalRacers: number;
  totalTimeMs: number;
  bestLapMs: number | null;
  distanceMeters: number;
  score: number;
  creditsEarned: number;
  isNewRecord: boolean;
  standings: Array<{
    name: string;
    carName: string;
    isPlayer: boolean;
    position: number;
    timeMs: number | null;
    bestLapMs: number | null;
  }>;
}

export interface GhostSample {
  t: number; // seconds from lap start
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}
