import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { CarStats, InputState } from '../types/game';
import { PhysicsWorld } from './PhysicsWorld';

export interface VehicleStateSnapshot {
  speedMps: number;
  speedKmh: number;
  forwardSpeedMps: number;
  lateralSpeedMps: number;
  rpm: number;
  maxRpm: number;
  gear: number;
  nitro: number;
  maxNitro: number;
  isDrifting: boolean;
  isNitroActive: boolean;
  isBraking: boolean;
  isOffRoad: boolean;
  damage: number;
  steerAngle: number;
  wheelRotations: [number, number, number, number];
  wheelOffsetsY: [number, number, number, number];
  groundedWheels: number;
}

const GEAR_RATIOS = [0, 2.9, 2.05, 1.52, 1.18, 0.94, 0.76];

export class VehiclePhysics {
  public readonly body: RAPIER.RigidBody;
  public readonly collider: RAPIER.Collider;
  public readonly controller: RAPIER.DynamicRayCastVehicleController;

  private nitro: number;
  private maxNitro: number;
  private damage = 0;
  private currentSteer = 0;
  private currentGear = 1;
  private wheelSpinAngles: [number, number, number, number] = [0, 0, 0, 0];
  private driftChargeTime = 0;
  private driftMiniBoostTimer = 0;
  private isOffRoad = false;
  private tractionAssist = 0.78;
  private lastCollisionSpeedBoost = 0;

  private onGearShift?: (gear: number) => void;
  private onCollision?: (intensity: number) => void;

  // Scratch math objects to avoid GC pressure
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();
  private readonly tmpVel = new THREE.Vector3();

  constructor(
    private readonly physicsWorld: PhysicsWorld,
    private stats: CarStats,
    spawnPos: THREE.Vector3,
    spawnQuat: THREE.Quaternion,
    tractionAssist = 0.78
  ) {
    this.maxNitro = stats.nitroCapacity;
    this.nitro = stats.nitroCapacity;
    this.tractionAssist = tractionAssist;

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(spawnPos.x, spawnPos.y, spawnPos.z)
      .setRotation({ x: spawnQuat.x, y: spawnQuat.y, z: spawnQuat.z, w: spawnQuat.w })
      .setLinearDamping(0.08)
      .setAngularDamping(2.4)
      .setCanSleep(false);

    this.body = physicsWorld.world.createRigidBody(bodyDesc);

    // Low-CoM rounded chassis collider so wheel rays handle ground contact without squat-lifting
    const colliderDesc = RAPIER.ColliderDesc.roundCuboid(0.92, 0.22, 2.05, 0.06)
      .setTranslation(0, 0.42, 0)
      .setMass(stats.mass)
      .setFriction(0.15)
      .setRestitution(0.25)
      .setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);

    this.collider = physicsWorld.world.createCollider(colliderDesc, this.body);
    physicsWorld.registerCollisionCallback(this.collider.handle, (intensity) => {
      this.damage = Math.min(100, this.damage + intensity * 14);
      this.lastCollisionSpeedBoost = intensity;
      this.onCollision?.(intensity);
    });

    this.controller = physicsWorld.world.createVehicleController(this.body);
    this.controller.indexUpAxis = 1;
    this.controller.setIndexForwardAxis = 2;

    // 4 wheels: FL, FR, RL, RR (-Z is forward)
    const wheelPositions: Array<[number, number, number]> = [
      [-0.94, 0.36, -1.35],
      [0.94, 0.36, -1.35],
      [-0.96, 0.38, 1.32],
      [0.96, 0.38, 1.32]
    ];

    const directionCs = { x: 0, y: -1, z: 0 };
    const axleCs = { x: 1, y: 0, z: 0 };

    wheelPositions.forEach(([x, y, z], idx) => {
      const radius = idx < 2 ? 0.34 : 0.36;
      this.controller.addWheel({ x, y, z }, directionCs, axleCs, 0.4, radius);
      this.controller.setWheelSuspensionStiffness(idx, 185);
      this.controller.setWheelSuspensionCompression(idx, 12.0);
      this.controller.setWheelSuspensionRelaxation(idx, 13.0);
      this.controller.setWheelMaxSuspensionTravel(idx, 0.48);
      this.controller.setWheelMaxSuspensionForce(idx, 75000);
      this.controller.setWheelFrictionSlip(idx, 2.8);
      this.controller.setWheelSideFrictionStiffness(idx, 1.35);
    });
  }

  public setCallbacks(cbs: {
    onGearShift?: (gear: number) => void;
    onCollision?: (intensity: number) => void;
  }): void {
    this.onGearShift = cbs.onGearShift;
    this.onCollision = cbs.onCollision;
  }

  public updateStats(stats: CarStats, tractionAssist: number): void {
    this.stats = stats;
    this.maxNitro = stats.nitroCapacity;
    this.nitro = Math.min(this.nitro, this.maxNitro);
    this.tractionAssist = tractionAssist;
  }

  public setOffRoad(offRoad: boolean): void {
    this.isOffRoad = offRoad;
  }

  public resetTo(pos: THREE.Vector3, quat: THREE.Quaternion): void {
    this.body.setTranslation({ x: pos.x, y: pos.y, z: pos.z }, true);
    this.body.setRotation({ x: quat.x, y: quat.y, z: quat.z, w: quat.w }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.currentSteer = 0;
    this.damage = Math.max(0, this.damage - 25);
  }

  public getPosition(out = new THREE.Vector3()): THREE.Vector3 {
    const t = this.body.translation();
    return out.set(t.x, t.y, t.z);
  }

  public getQuaternion(out = new THREE.Quaternion()): THREE.Quaternion {
    const r = this.body.rotation();
    return out.set(r.x, r.y, r.z, r.w);
  }

  public stepControl(input: InputState, dt: number, allowMove = true): VehicleStateSnapshot {
    this.getPosition(this.tmpPos);
    this.getQuaternion(this.tmpQuat);

    // Car local axes in world space (-Z is forward, +X is right, +Y is up)
    this.tmpForward.set(0, 0, -1).applyQuaternion(this.tmpQuat).normalize();
    this.tmpRight.set(1, 0, 0).applyQuaternion(this.tmpQuat).normalize();
    this.tmpUp.set(0, 1, 0).applyQuaternion(this.tmpQuat).normalize();

    const lv = this.body.linvel();
    this.tmpVel.set(lv.x, lv.y, lv.z);

    const forwardSpeed = this.tmpVel.dot(this.tmpForward);
    const lateralSpeed = this.tmpVel.dot(this.tmpRight);
    const speedMps = this.tmpVel.length();

    let groundedWheels = 0;
    for (let i = 0; i < 4; i++) {
      if (this.controller.wheelIsInContact(i)) groundedWheels++;
    }

    // Arcade upright clamp: allow natural suspension lean (< ~18 deg), prevent ever flipping upside down
    if (this.tmpUp.y < 0.94) {
      const av = this.body.angvel();
      this.body.setAngvel({ x: av.x * 0.25, y: av.y, z: av.z * 0.25 }, true);

      if (this.tmpUp.y < 0.88) {
        const yawOnly = Math.atan2(-this.tmpForward.x, -this.tmpForward.z);
        const uprightQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yawOnly, 0));
        const blend = this.tmpUp.y < 0.65 ? 0.85 : 0.28;
        this.tmpQuat.slerp(uprightQuat, blend);
        this.body.setRotation(
          { x: this.tmpQuat.x, y: this.tmpQuat.y, z: this.tmpQuat.z, w: this.tmpQuat.w },
          true
        );
      }
    }

    if (!allowMove) {
      for (let i = 0; i < 4; i++) {
        this.controller.setWheelEngineForce(i, 0);
        this.controller.setWheelBrake(i, 45);
        this.controller.setWheelSteering(i, 0);
      }
      return this.buildSnapshot(speedMps, forwardSpeed, lateralSpeed, false, false, true, groundedWheels, dt);
    }

    // Speed-sensitive steering (left is +1, right is -1)
    const speedNorm = Math.min(1, Math.abs(forwardSpeed) / Math.max(1, this.stats.maxSpeed));
    const maxSteerAngle = THREE.MathUtils.lerp(0.56, 0.26, speedNorm * 0.85) * (0.82 + this.stats.handling * 0.025);
    const targetSteer = input.steer * maxSteerAngle;
    const steerRate = Math.abs(targetSteer) > Math.abs(this.currentSteer) ? 6.5 : 9.5;
    this.currentSteer = THREE.MathUtils.lerp(this.currentSteer, targetSteer, Math.min(1, steerRate * dt));

    // In Rapier, with axleCs = (1,0,0) and -Z forward, left (+steer) turns +Y (CCW)
    this.controller.setWheelSteering(0, this.currentSteer);
    this.controller.setWheelSteering(1, this.currentSteer);

    // Nitro logic
    const wantsNitro = input.nitro && this.nitro > 2 && input.throttle > 0.1;
    const isNitroActive = wantsNitro && groundedWheels > 0;
    if (isNitroActive) {
      this.nitro = Math.max(0, this.nitro - 26 * dt);
    } else {
      // Passive recharge + drift bonus
      const driftRecharge = input.handbrake && Math.abs(lateralSpeed) > 3.5 ? 14 : 0;
      this.nitro = Math.min(this.maxNitro, this.nitro + (5.5 + driftRecharge) * dt);
    }

    // Effective top speed (with off-road, damage, and nitro modifiers)
    const damageFactor = this.damage > 75 ? 0.88 : 1.0;
    const offRoadFactor = this.isOffRoad ? 0.62 : 1.0;
    const nitroTopSpeedMult = isNitroActive ? 1.24 : 1.0;
    const effectiveMaxSpeed = this.stats.maxSpeed * damageFactor * offRoadFactor * nitroTopSpeedMult;

    // Arcade drift state & exit mini-boost
    const isDrifting =
      groundedWheels >= 2 &&
      Math.abs(forwardSpeed) > 10 &&
      (input.handbrake || Math.abs(lateralSpeed) > 6.5);

    if (isDrifting) {
      this.driftChargeTime += dt;
    } else {
      if (this.driftChargeTime >= 0.75 && input.throttle > 0.2) {
        this.driftMiniBoostTimer = 1.1;
        this.nitro = Math.min(this.maxNitro, this.nitro + 12);
      }
      this.driftChargeTime = 0;
    }
    if (this.driftMiniBoostTimer > 0) {
      this.driftMiniBoostTimer = Math.max(0, this.driftMiniBoostTimer - dt);
    }

    // Configure tire side friction dynamically for drift vs grip
    const gripBase = (0.72 + this.stats.handling * 0.06) * this.tractionAssist;
    const rearSideFriction = input.handbrake ? gripBase * 0.25 : isDrifting ? gripBase * 0.55 : gripBase * 1.45;
    this.controller.setWheelSideFrictionStiffness(0, gripBase * 1.4);
    this.controller.setWheelSideFrictionStiffness(1, gripBase * 1.4);
    this.controller.setWheelSideFrictionStiffness(2, rearSideFriction);
    this.controller.setWheelSideFrictionStiffness(3, rearSideFriction);

    // Engine & Brake / Reverse calculation (positive wheelEngineForce pushes -Z forward)
    let driveForce = 0;
    let brakeForce = 0;
    let isBraking = false;

    const baseAccelForce = this.stats.mass * this.stats.acceleration * 1.95;
    const miniBoostActive = this.driftMiniBoostTimer > 0;
    const nitroForceBonus = isNitroActive
      ? baseAccelForce * 0.62
      : miniBoostActive
      ? baseAccelForce * 0.35
      : 0;

    if (input.throttle > 0.01) {
      if (forwardSpeed < -2.0) {
        // Braking from reverse
        brakeForce = this.stats.braking * 48;
        isBraking = true;
      } else if (forwardSpeed < effectiveMaxSpeed) {
        const taper = 1 - Math.pow(Math.max(0, forwardSpeed) / effectiveMaxSpeed, 2.2) * 0.45;
        driveForce = (baseAccelForce + nitroForceBonus) * input.throttle * taper;
      }
    }

    if (input.brake > 0.01) {
      if (forwardSpeed > 1.2) {
        // Service brakes
        brakeForce = this.stats.braking * 52 * input.brake;
        isBraking = true;
      } else if (forwardSpeed > -22) {
        // Reverse gear
        driveForce = -baseAccelForce * 0.6 * input.brake;
        isBraking = true;
      }
    }

    if (input.handbrake) {
      this.controller.setWheelBrake(2, 26);
      this.controller.setWheelBrake(3, 26);
      this.controller.setWheelBrake(0, brakeForce * 0.4);
      this.controller.setWheelBrake(1, brakeForce * 0.4);
      isBraking = true;
    } else {
      for (let i = 0; i < 4; i++) {
        this.controller.setWheelBrake(i, brakeForce);
      }
    }

    // Apply AWD torque split (35% front / 65% rear) for responsive arcade traction
    this.controller.setWheelEngineForce(0, driveForce * 0.35);
    this.controller.setWheelEngineForce(1, driveForce * 0.35);
    this.controller.setWheelEngineForce(2, driveForce * 0.65);
    this.controller.setWheelEngineForce(3, driveForce * 0.65);

    // Extra arcade lateral stabilization + drift yaw assist + downforce when grounded
    if (groundedWheels >= 2) {
      // Gentle downforce impulse keeps car planted over crests without accumulating forces
      const downforce = Math.min(this.stats.mass * 4.5, speedMps * speedMps * 0.85);
      this.body.applyImpulse({ x: 0, y: -downforce * dt, z: 0 }, true);

      // Lateral anti-slide assist proportional to tractionAssist (suppressed during handbrake drift)
      const lateralKill = input.handbrake ? 0.8 : 4.2 * this.tractionAssist * (this.stats.handling / 8);
      const latCorrection = -lateralSpeed * lateralKill * this.stats.mass * dt;
      this.body.applyImpulse(
        {
          x: this.tmpRight.x * latCorrection,
          y: 0,
          z: this.tmpRight.z * latCorrection
        },
        true
      );

      // Anti-roll & crisp arcade yaw assist
      const angVel = this.body.angvel();
      let nextYaw = angVel.y;
      if (Math.abs(input.steer) > 0.05 && Math.abs(forwardSpeed) > 3) {
        const dirSign = forwardSpeed >= 0 ? 1 : -1;
        const driftYawMult = input.handbrake ? 1.55 : 1.0;
        const yawTarget = input.steer * dirSign * (1.55 + this.stats.handling * 0.12) * driftYawMult;
        nextYaw = angVel.y + (yawTarget - angVel.y) * Math.min(1, 6.5 * dt);
      }
      this.body.setAngvel({ x: angVel.x * 0.25, y: nextYaw, z: angVel.z * 0.35 }, true);

      // Off-road drag
      if (this.isOffRoad && speedMps > 6) {
        const drag = -this.stats.mass * 2.8 * dt;
        this.body.applyImpulse(
          {
            x: this.tmpForward.x * Math.sign(forwardSpeed) * drag,
            y: 0,
            z: this.tmpForward.z * Math.sign(forwardSpeed) * drag
          },
          true
        );
      }

      // Hard speed cap to keep arcade handling predictable
      if (Math.abs(forwardSpeed) > effectiveMaxSpeed + 2) {
        const excess = Math.sign(forwardSpeed) * (effectiveMaxSpeed + 2) - forwardSpeed;
        this.body.applyImpulse(
          {
            x: this.tmpForward.x * excess * this.stats.mass * 0.5,
            y: 0,
            z: this.tmpForward.z * excess * this.stats.mass * 0.5
          },
          true
        );
      }
    }

    return this.buildSnapshot(
      speedMps,
      forwardSpeed,
      lateralSpeed,
      isDrifting,
      isNitroActive,
      isBraking,
      groundedWheels,
      dt
    );
  }

  private buildSnapshot(
    speedMps: number,
    forwardSpeed: number,
    lateralSpeed: number,
    isDrifting: boolean,
    isNitroActive: boolean,
    isBraking: boolean,
    groundedWheels: number,
    dt: number
  ): VehicleStateSnapshot {
    const rawKmh = Math.round(Math.abs(forwardSpeed) * 3.6);
    const speedKmh = Math.abs(forwardSpeed) < 0.45 ? 0 : rawKmh;
    const maxRpm = 8000;

    // Gear simulation (0 = Reverse, 1..6 = Forward)
    let gear = 1;
    let rpm = 1100;

    if (forwardSpeed < -1.5) {
      gear = 0; // Reverse
      rpm = Math.min(maxRpm, 1400 + Math.abs(forwardSpeed) * 260);
    } else {
      const speedNorm = Math.min(1.15, Math.max(0, forwardSpeed) / this.stats.maxSpeed);
      if (speedNorm > 0.86) gear = 6;
      else if (speedNorm > 0.68) gear = 5;
      else if (speedNorm > 0.5) gear = 4;
      else if (speedNorm > 0.32) gear = 3;
      else if (speedNorm > 0.16) gear = 2;
      else gear = 1;

      if (gear !== this.currentGear && gear > 0) {
        this.currentGear = gear;
        this.onGearShift?.(gear);
      }

      const ratio = GEAR_RATIOS[gear] ?? 1;
      const wheelRpmFactor = (Math.max(0, forwardSpeed) / this.stats.maxSpeed) * ratio;
      rpm = Math.min(maxRpm, Math.max(1050, 1150 + wheelRpmFactor * 3650 + (isNitroActive ? 900 : 0)));
    }

    // Spin wheels & compute suspension vertical travel offsets
    const wheelRadius = 0.35;
    const angularDist = (forwardSpeed / wheelRadius) * dt;
    const wheelOffsetsY: [number, number, number, number] = [0.34, 0.34, 0.36, 0.36];
    const baseY = [0.36, 0.36, 0.38, 0.38];
    for (let i = 0; i < 4; i++) {
      this.wheelSpinAngles[i] -= angularDist;
      const suspLen = this.controller.wheelSuspensionLength(i) ?? 0.34;
      const delta = Math.max(-0.18, Math.min(0.18, 0.34 - suspLen));
      wheelOffsetsY[i] = baseY[i] + delta - 0.02;
    }

    this.lastCollisionSpeedBoost *= 0.85;

    return {
      speedMps,
      speedKmh,
      forwardSpeedMps: forwardSpeed,
      lateralSpeedMps: lateralSpeed,
      rpm,
      maxRpm,
      gear,
      nitro: this.nitro,
      maxNitro: this.maxNitro,
      isDrifting,
      isNitroActive: isNitroActive || this.driftMiniBoostTimer > 0,
      isBraking,
      isOffRoad: this.isOffRoad,
      damage: Math.round(this.damage),
      steerAngle: this.currentSteer,
      wheelRotations: [...this.wheelSpinAngles] as [number, number, number, number],
      wheelOffsetsY,
      groundedWheels
    };
  }

  public getLastImpactIntensity(): number {
    return this.lastCollisionSpeedBoost;
  }

  public dispose(): void {
    this.physicsWorld.world.removeVehicleController(this.controller);
    this.physicsWorld.world.removeRigidBody(this.body);
  }
}
