import * as THREE from 'three';
import { VehiclePhysics } from '../physics/VehiclePhysics';
import { TrackProjection, TrackSpline } from '../rendering/TrackSpline';
import { Difficulty, InputState } from '../types/game';

export interface AIDifficultyConfig {
  speedScale: number;
  cornerScale: number;
  nitroChance: number;
  reactionRate: number;
}

const DIFFICULTY_TABLE: Record<Difficulty, AIDifficultyConfig> = {
  easy: { speedScale: 0.76, cornerScale: 0.78, nitroChance: 0.12, reactionRate: 4.5 },
  medium: { speedScale: 0.9, cornerScale: 0.92, nitroChance: 0.45, reactionRate: 6.5 },
  hard: { speedScale: 1.0, cornerScale: 1.05, nitroChance: 0.8, reactionRate: 9.0 }
};

export interface AIRacerPeer {
  id: string;
  pos: THREE.Vector3;
}

export class AIDriver {
  private laneOffset: number;
  private dynamicOffset = 0;
  private stuckTimer = 0;
  private reverseTimer = 0;
  private hintSampleIndex = 0;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpTarget = new THREE.Vector3();

  constructor(
    public readonly id: string,
    private readonly baseLaneOffset: number,
    private readonly difficulty: Difficulty
  ) {
    this.laneOffset = baseLaneOffset;
  }

  public reset(sampleIndex = 0): void {
    this.laneOffset = this.baseLaneOffset;
    this.dynamicOffset = 0;
    this.stuckTimer = 0;
    this.reverseTimer = 0;
    this.hintSampleIndex = sampleIndex;
  }

  public update(
    vehicle: VehiclePhysics,
    spline: TrackSpline,
    peers: AIRacerPeer[],
    dt: number,
    allowMove: boolean
  ): { input: InputState; projection: TrackProjection } {
    vehicle.getPosition(this.tmpPos);
    vehicle.getQuaternion(this.tmpQuat);
    const projection = spline.projectPoint(this.tmpPos.x, this.tmpPos.z, this.hintSampleIndex);
    this.hintSampleIndex = projection.sample.index;

    if (!allowMove) {
      return {
        input: { throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false },
        projection
      };
    }

    const cfg = DIFFICULTY_TABLE[this.difficulty];
    const lv = vehicle.body.linvel();
    const speedMps = Math.hypot(lv.x, lv.z);

    this.tmpForward.set(0, 0, -1).applyQuaternion(this.tmpQuat);
    this.tmpForward.y = 0;
    this.tmpForward.normalize();
    this.tmpRight.set(1, 0, 0).applyQuaternion(this.tmpQuat);
    this.tmpRight.y = 0;
    this.tmpRight.normalize();

    // Stuck & collision recovery
    if (speedMps < 1.8) {
      this.stuckTimer += dt;
      if (this.stuckTimer > 3.6) {
        // Recover onto spline slightly ahead
        const recoverSample = spline.getSampleAtDistance(projection.distance + 4);
        const yaw = Math.atan2(-recoverSample.tangent.x, -recoverSample.tangent.z);
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
        const rPos = recoverSample.pos
          .clone()
          .addScaledVector(recoverSample.right, this.baseLaneOffset * 0.5);
        rPos.y += 0.55;
        vehicle.resetTo(rPos, q);
        this.stuckTimer = 0;
        this.reverseTimer = 0;
      } else if (this.stuckTimer > 1.4) {
        this.reverseTimer = 0.65;
      }
    } else {
      this.stuckTimer = Math.max(0, this.stuckTimer - dt * 2);
    }

    if (this.reverseTimer > 0) {
      this.reverseTimer -= dt;
      return {
        input: {
          throttle: 0,
          brake: 1,
          steer: projection.lateralOffset > 0 ? -0.7 : 0.7,
          handbrake: false,
          nitro: false
        },
        projection
      };
    }

    // Smart overtaking: check left & right lane clearance against cars within 24m ahead
    let targetAvoid = 0;
    let leftClear = true;
    let rightClear = true;
    let blockedAhead = false;
    let blockedSide = 0;

    for (const peer of peers) {
      if (peer.id === this.id) continue;
      const dx = peer.pos.x - this.tmpPos.x;
      const dz = peer.pos.z - this.tmpPos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > 24 * 24 || distSq < 0.1) continue;
      const forwardDot = dx * this.tmpForward.x + dz * this.tmpForward.z;
      const rightDot = dx * this.tmpRight.x + dz * this.tmpRight.z;
      if (forwardDot > 0.2 && forwardDot < 22) {
        if (Math.abs(rightDot) < 3.4) {
          blockedAhead = true;
          blockedSide = rightDot;
        } else if (rightDot < -2.2 && rightDot > -7.5) {
          leftClear = false;
        } else if (rightDot > 2.2 && rightDot < 7.5) {
          rightClear = false;
        }
      }
    }

    if (blockedAhead) {
      if (blockedSide >= 0 && leftClear) targetAvoid = -4.6;
      else if (blockedSide < 0 && rightClear) targetAvoid = 4.6;
      else if (leftClear) targetAvoid = -4.6;
      else if (rightClear) targetAvoid = 4.6;
      else targetAvoid = blockedSide >= 0 ? -3.2 : 3.2;
    }

    this.dynamicOffset = THREE.MathUtils.lerp(this.dynamicOffset, targetAvoid, Math.min(1, cfg.reactionRate * 0.65 * dt));
    const maxOffset = spline.roadWidth * 0.5 - 2.4;
    const desiredLane = Math.max(-maxOffset, Math.min(maxOffset, this.laneOffset + this.dynamicOffset));

    // Lookahead point along spline
    const lookaheadDist = 14 + speedMps * 0.42;
    const targetSample = spline.getSampleAtDistance(projection.distance + lookaheadDist);
    this.tmpTarget.copy(targetSample.pos).addScaledVector(targetSample.right, desiredLane);

    const toTargetX = this.tmpTarget.x - this.tmpPos.x;
    const toTargetZ = this.tmpTarget.z - this.tmpPos.z;
    const targetAngle = Math.atan2(-toTargetX, -toTargetZ);
    const currentAngle = Math.atan2(-this.tmpForward.x, -this.tmpForward.z);

    let angleDiff = targetAngle - currentAngle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;

    // Positive steer = left (+angleDiff in Y-up right-handed when forward=-Z)
    const steer = Math.max(-1, Math.min(1, angleDiff * 1.9));

    // Curve-aware target speed calculation over next 25-60m
    let maxCurvature = 0;
    for (let d = 14; d <= 56; d += 14) {
      const ahead = spline.getSampleAtDistance(projection.distance + d);
      if (ahead.curvature > maxCurvature) maxCurvature = ahead.curvature;
    }

    const baseTopMps = 62 * cfg.speedScale;
    const cornerLimit = (58 * cfg.cornerScale) / (1 + maxCurvature * 26);
    const targetSpeed = Math.min(baseTopMps, Math.max(20, cornerLimit));

    let throttle = 1.0;
    let brake = 0;
    if (speedMps > targetSpeed + 5) {
      throttle = 0;
      brake = Math.min(1, (speedMps - targetSpeed) / 14);
    } else if (speedMps > targetSpeed) {
      throttle = 0.35;
    }

    const isStraight = Math.abs(angleDiff) < 0.14 && maxCurvature < 0.015;
    const nitro = isStraight && speedMps > 22 && Math.random() < cfg.nitroChance * dt * 2.5;

    return {
      input: {
        throttle,
        brake,
        steer,
        handbrake: Math.abs(angleDiff) > 0.72 && speedMps > 28,
        nitro
      },
      projection
    };
  }
}
