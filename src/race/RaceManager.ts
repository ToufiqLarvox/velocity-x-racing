import * as THREE from 'three';
import { TrackProjection, TrackSpline } from '../rendering/TrackSpline';
import { GhostSample, RacerTelemetry } from '../types/game';

export interface RacerProgressState {
  id: string;
  name: string;
  isPlayer: boolean;
  carId: string;
  lap: number;
  nextCheckpoint: number; // 1..checkpointCount-1, then 0 for finish line
  lastHintIndex: number;
  lastSplineDist: number;
  progressDistance: number;
  finished: boolean;
  finishTimeMs: number | null;
  lapStartMs: number;
  bestLapMs: number | null;
  lastCheckpointPos: THREE.Vector3;
  lastCheckpointQuat: THREE.Quaternion;
}

export class RaceManager {
  public readonly racers = new Map<string, RacerProgressState>();
  public countdownRemaining = 3.2;
  public raceStarted = false;
  public raceTimeMs = 0;
  public lastCountdownBeep = 4;

  // Ghost recording/playback for Time Trial
  private currentLapGhost: GhostSample[] = [];
  private bestLapGhost: GhostSample[] = [];
  private ghostSampleAccum = 0;

  constructor(
    private readonly spline: TrackSpline,
    private readonly totalLaps: number
  ) {}

  public registerRacer(
    id: string,
    name: string,
    isPlayer: boolean,
    carId: string,
    startPos: THREE.Vector3,
    startQuat: THREE.Quaternion
  ): void {
    this.racers.set(id, {
      id,
      name,
      isPlayer,
      carId,
      lap: 1,
      nextCheckpoint: 1,
      lastHintIndex: 0,
      lastSplineDist: 0,
      progressDistance: -5,
      finished: false,
      finishTimeMs: null,
      lapStartMs: 0,
      bestLapMs: null,
      lastCheckpointPos: startPos.clone(),
      lastCheckpointQuat: startQuat.clone()
    });
  }

  public resetRace(): void {
    this.countdownRemaining = 3.2;
    this.raceStarted = false;
    this.raceTimeMs = 0;
    this.lastCountdownBeep = 4;
    this.currentLapGhost = [];
    this.ghostSampleAccum = 0;
  }

  public setBestLapGhost(samples: GhostSample[]): void {
    this.bestLapGhost = samples;
  }

  public getBestLapGhost(): GhostSample[] {
    return this.bestLapGhost;
  }

  public sampleGhostAtTime(lapTimeSec: number): GhostSample | null {
    if (this.bestLapGhost.length < 2) return null;
    const arr = this.bestLapGhost;
    if (lapTimeSec <= arr[0].t) return arr[0];
    if (lapTimeSec >= arr[arr.length - 1].t) return arr[arr.length - 1];

    // Binary search or linear scan (arrays are ~600 samples for 60s lap)
    let lo = 0;
    let hi = arr.length - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (arr[mid].t <= lapTimeSec) lo = mid;
      else hi = mid;
    }
    const a = arr[lo];
    const b = arr[hi];
    const span = Math.max(0.0001, b.t - a.t);
    const alpha = (lapTimeSec - a.t) / span;

    const qa = new THREE.Quaternion(a.qx, a.qy, a.qz, a.qw);
    const qb = new THREE.Quaternion(b.qx, b.qy, b.qz, b.qw);
    qa.slerp(qb, alpha);

    return {
      t: lapTimeSec,
      x: THREE.MathUtils.lerp(a.x, b.x, alpha),
      y: THREE.MathUtils.lerp(a.y, b.y, alpha),
      z: THREE.MathUtils.lerp(a.z, b.z, alpha),
      qx: qa.x,
      qy: qa.y,
      qz: qa.z,
      qw: qa.w
    };
  }

  public tickCountdown(
    dt: number,
    onBeep?: (isGo: boolean, label: string) => void
  ): { startedNow: boolean; countdownLabel: string | null } {
    if (this.raceStarted) {
      this.raceTimeMs += dt * 1000;
      return { startedNow: false, countdownLabel: null };
    }

    this.countdownRemaining -= dt;
    const ceilVal = Math.ceil(this.countdownRemaining);
    if (ceilVal < this.lastCountdownBeep && ceilVal >= 1 && ceilVal <= 3) {
      this.lastCountdownBeep = ceilVal;
      onBeep?.(false, String(ceilVal));
    }

    if (this.countdownRemaining <= 0) {
      this.raceStarted = true;
      onBeep?.(true, 'GO!');
      return { startedNow: true, countdownLabel: 'GO!' };
    }

    return {
      startedNow: false,
      countdownLabel: String(Math.max(1, Math.min(3, ceilVal)))
    };
  }

  public updateRacerProgress(
    id: string,
    pos: THREE.Vector3,
    quat: THREE.Quaternion,
    existingProjection?: TrackProjection,
    onLapComplete?: (racer: RacerProgressState, lapMs: number) => void,
    onFinish?: (racer: RacerProgressState) => void
  ): TrackProjection {
    const state = this.racers.get(id);
    const proj =
      existingProjection ?? this.spline.projectPoint(pos.x, pos.z, state?.lastHintIndex);
    if (!state) return proj;

    state.lastHintIndex = proj.sample.index;
    if (state.finished) return proj;

    // Record ghost for player
    if (state.isPlayer && this.raceStarted) {
      this.ghostSampleAccum += 1 / 60;
      if (this.ghostSampleAccum >= 0.08) {
        this.ghostSampleAccum = 0;
        const lapSec = (this.raceTimeMs - state.lapStartMs) / 1000;
        this.currentLapGhost.push({
          t: lapSec,
          x: pos.x,
          y: pos.y,
          z: pos.z,
          qx: quat.x,
          qy: quat.y,
          qz: quat.z,
          qw: quat.w
        });
      }
    }

    // Sequential checkpoint validation
    const targetCp = this.spline.checkpoints[state.nextCheckpoint];
    const dx = pos.x - targetCp.pos.x;
    const dz = pos.z - targetCp.pos.z;
    const distToCp = Math.hypot(dx, dz);
    const triggerRadius = this.spline.roadWidth * 0.85 + 9;

    if (distToCp <= triggerRadius) {
      const yaw = Math.atan2(-targetCp.tangent.x, -targetCp.tangent.z);
      state.lastCheckpointPos.copy(targetCp.pos);
      state.lastCheckpointPos.y += 0.55;
      state.lastCheckpointQuat.setFromEuler(new THREE.Euler(0, yaw, 0));

      if (state.nextCheckpoint === 0) {
        // Crossed start/finish after hitting all checkpoints!
        const lapMs = this.raceTimeMs - state.lapStartMs;
        if (state.bestLapMs === null || lapMs < state.bestLapMs) {
          state.bestLapMs = lapMs;
          if (state.isPlayer && this.currentLapGhost.length > 10) {
            this.bestLapGhost = [...this.currentLapGhost];
          }
        }
        this.currentLapGhost = [];
        onLapComplete?.(state, lapMs);

        if (state.lap >= this.totalLaps) {
          state.finished = true;
          state.finishTimeMs = this.raceTimeMs;
          onFinish?.(state);
        } else {
          state.lap++;
          state.lapStartMs = this.raceTimeMs;
          state.nextCheckpoint = 1;
        }
      } else {
        state.nextCheckpoint = (state.nextCheckpoint + 1) % this.spline.checkpoints.length;
      }
    }

    // Continuous progress distance for accurate position ranking
    // Note: if on lap 1 and nextCheckpoint === 1 and sample is near end of spline (behind start line), treat dist as negative
    let lapProgress = proj.distance;
    if (state.nextCheckpoint === 1 && proj.distance > this.spline.totalLength * 0.75) {
      lapProgress -= this.spline.totalLength;
    } else if (state.nextCheckpoint === 0 && proj.distance < this.spline.totalLength * 0.25) {
      lapProgress += this.spline.totalLength;
    }

    state.lastSplineDist = proj.distance;
    state.progressDistance = (state.lap - 1) * this.spline.totalLength + lapProgress;

    return proj;
  }

  public computeRankings(): Map<string, number> {
    const list = Array.from(this.racers.values());
    list.sort((a, b) => {
      if (a.finished && b.finished) {
        return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
      }
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progressDistance - a.progressDistance;
    });

    const ranks = new Map<string, number>();
    list.forEach((r, idx) => {
      ranks.set(r.id, idx + 1);
    });
    return ranks;
  }

  public getCheckpointCount(): number {
    return this.spline.checkpoints.length;
  }

  public enrichTelemetry(base: Omit<RacerTelemetry, 'lap' | 'totalLaps' | 'nextCheckpoint' | 'totalCheckpoints' | 'progressDistance' | 'position' | 'finished' | 'finishTimeMs' | 'bestLapMs' | 'currentLapMs'>, ranks: Map<string, number>): RacerTelemetry {
    const st = this.racers.get(base.id);
    return {
      ...base,
      lap: st?.lap ?? 1,
      totalLaps: this.totalLaps,
      nextCheckpoint: st?.nextCheckpoint ?? 1,
      totalCheckpoints: this.spline.checkpoints.length,
      progressDistance: st?.progressDistance ?? 0,
      position: ranks.get(base.id) ?? 1,
      finished: st?.finished ?? false,
      finishTimeMs: st?.finishTimeMs ?? null,
      bestLapMs: st?.bestLapMs ?? null,
      currentLapMs: st ? Math.max(0, this.raceTimeMs - st.lapStartMs) : 0
    };
  }
}
