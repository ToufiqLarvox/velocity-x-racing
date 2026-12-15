import * as THREE from 'three';
import { TrackSpec } from '../types/game';

export interface TrackSample {
  index: number;
  distance: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  up: THREE.Vector3;
  curvature: number;
  isTunnel: boolean;
  isBridge: boolean;
}

export interface TrackProjection {
  sample: TrackSample;
  distance: number;
  lateralOffset: number;
  absLateral: number;
  isOffRoad: boolean;
}

export class TrackSpline {
  public readonly curve: THREE.CatmullRomCurve3;
  public readonly samples: TrackSample[] = [];
  public readonly totalLength: number;
  public readonly roadWidth: number;
  public readonly shoulderWidth: number;
  public readonly checkpoints: TrackSample[] = [];

  constructor(public readonly spec: TrackSpec, sampleCount = 420) {
    this.roadWidth = spec.roadWidth;
    this.shoulderWidth = spec.shoulderWidth;

    const pts = spec.controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.totalLength = this.curve.getLength();

    const upVec = new THREE.Vector3(0, 1, 0);
    const nControl = spec.controlPoints.length;

    // Sample uniformly by arc length
    for (let i = 0; i < sampleCount; i++) {
      const u = i / sampleCount;
      const pos = this.curve.getPointAt(u);
      const tangent = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, upVec).normalize();
      const up = new THREE.Vector3().crossVectors(right, tangent).normalize();

      // Determine nearest control point tags (tunnel/bridge)
      const ctrlFloat = u * nControl;
      const ctrlIdx = Math.round(ctrlFloat) % nControl;
      const ctrlPoint = spec.controlPoints[ctrlIdx];

      this.samples.push({
        index: i,
        distance: u * this.totalLength,
        pos,
        tangent,
        right,
        up,
        curvature: 0,
        isTunnel: Boolean(ctrlPoint?.tunnel),
        isBridge: Boolean(ctrlPoint?.bridge)
      });
    }

    // Compute horizontal curvature at each sample for AI curve braking
    for (let i = 0; i < sampleCount; i++) {
      const prev = this.samples[(i - 2 + sampleCount) % sampleCount];
      const next = this.samples[(i + 2) % sampleCount];
      const dot = Math.max(-1, Math.min(1, prev.tangent.dot(next.tangent)));
      const angle = Math.acos(dot);
      const span = (4 / sampleCount) * this.totalLength;
      this.samples[i].curvature = span > 0 ? angle / span : 0;
    }

    // Build evenly spaced checkpoints (index 0 is start/finish)
    for (let c = 0; c < spec.checkpointCount; c++) {
      const idx = Math.floor((c / spec.checkpointCount) * sampleCount);
      this.checkpoints.push(this.samples[idx]);
    }
  }

  public getSampleAtDistance(distance: number): TrackSample {
    const wrapped = ((distance % this.totalLength) + this.totalLength) % this.totalLength;
    const ratio = wrapped / this.totalLength;
    const idx = Math.floor(ratio * this.samples.length) % this.samples.length;
    return this.samples[idx];
  }

  public projectPoint(x: number, z: number, hintIndex?: number): TrackProjection {
    const count = this.samples.length;
    let bestIdx = 0;
    let bestDistSq = Infinity;

    if (hintIndex !== undefined && hintIndex >= 0 && hintIndex < count) {
      // Search local window first
      const windowRadius = 32;
      for (let offset = -windowRadius; offset <= windowRadius; offset++) {
        const idx = (hintIndex + offset + count) % count;
        const p = this.samples[idx].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = idx;
        }
      }
      // Fallback full scan if vehicle jumped or respawned far away
      if (bestDistSq > 1600) {
        bestDistSq = Infinity;
        for (let i = 0; i < count; i++) {
          const p = this.samples[i].pos;
          const dx = x - p.x;
          const dz = z - p.z;
          const dSq = dx * dx + dz * dz;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestIdx = i;
          }
        }
      }
    } else {
      for (let i = 0; i < count; i++) {
        const p = this.samples[i].pos;
        const dx = x - p.x;
        const dz = z - p.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestIdx = i;
        }
      }
    }

    const sample = this.samples[bestIdx];
    const dx = x - sample.pos.x;
    const dz = z - sample.pos.z;
    const lateralOffset = dx * sample.right.x + dz * sample.right.z;
    const absLateral = Math.abs(lateralOffset);
    const halfRoad = this.roadWidth * 0.5;

    return {
      sample,
      distance: sample.distance,
      lateralOffset,
      absLateral,
      isOffRoad: absLateral > halfRoad + 0.4
    };
  }
}
