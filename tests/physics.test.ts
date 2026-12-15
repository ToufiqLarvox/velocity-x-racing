import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { getCarSpec } from '../src/data/cars';
import { PhysicsWorld, ensureRapierInitialized } from '../src/physics/PhysicsWorld';
import { VehiclePhysics } from '../src/physics/VehiclePhysics';

describe('VehiclePhysics with Rapier3D', () => {
  it('accelerates forward (-Z), steers left (-X), brakes/reverses, and uses nitro', async () => {
    await ensureRapierInitialized();
    const world = new PhysicsWorld();
    world.addStaticBox(200, 0.5, 200, 0, -0.5, 0);

    const car = getCarSpec('vx01-apex');
    const vehicle = new VehiclePhysics(
      world,
      car.stats,
      new THREE.Vector3(0, 0.4, 0),
      new THREE.Quaternion()
    );

    // Let suspension settle
    for (let i = 0; i < 20; i++) {
      vehicle.stepControl({ throttle: 0, brake: 0, steer: 0, handbrake: false, nitro: false }, 1 / 60, true);
      world.step(1 / 60);
    }

    // Accelerate straight forward (-Z)
    let snap = vehicle.stepControl({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 1 / 60, true);
    for (let i = 0; i < 120; i++) {
      snap = vehicle.stepControl({ throttle: 1, brake: 0, steer: 0, handbrake: false, nitro: false }, 1 / 60, true);
      world.step(1 / 60);
    }

    const posAfterAccel = vehicle.getPosition();
    expect(posAfterAccel.z).toBeLessThan(-10);
    expect(snap.speedKmh).toBeGreaterThan(40);
    expect(snap.groundedWheels).toBe(4);

    // Steer left (+1) while moving
    const xBeforeSteer = posAfterAccel.x;
    for (let i = 0; i < 60; i++) {
      snap = vehicle.stepControl({ throttle: 1, brake: 0, steer: 1, handbrake: false, nitro: true }, 1 / 60, true);
      world.step(1 / 60);
    }
    const posAfterSteer = vehicle.getPosition();
    expect(posAfterSteer.x).toBeLessThan(xBeforeSteer - 1);
    expect(snap.nitro).toBeLessThan(car.stats.nitroCapacity);

    // Brake and reverse
    for (let i = 0; i < 180; i++) {
      snap = vehicle.stepControl({ throttle: 0, brake: 1, steer: 0, handbrake: false, nitro: false }, 1 / 60, true);
      world.step(1 / 60);
    }
    if (snap.forwardSpeedMps >= 0) {
      throw new Error(
        `Did not reverse: forwardSpeed=${snap.forwardSpeedMps}, grounded=${snap.groundedWheels}, pos=${JSON.stringify(vehicle.getPosition())}, quat=${JSON.stringify(vehicle.getQuaternion())}`
      );
    }
    expect(snap.forwardSpeedMps).toBeLessThan(0);

    vehicle.dispose();
    world.dispose();
  });

  it('remains upright during high-speed angled wall impacts', async () => {
    await ensureRapierInitialized();
    const world = new PhysicsWorld();
    world.addStaticBox(200, 0.5, 200, 0, -0.5, 0);
    // Angled side wall along x = -6
    world.addStaticBox(0.5, 2.0, 200, -6.5, 1.0, 0, 0.25, 0.35);

    const car = getCarSpec('hyperion-x');
    const vehicle = new VehiclePhysics(
      world,
      car.stats,
      new THREE.Vector3(0, 0.4, 0),
      new THREE.Quaternion()
    );

    // Accelerate hard and steer continuously into the left wall
    for (let i = 0; i < 240; i++) {
      vehicle.stepControl({ throttle: 1, brake: 0, steer: 0.7, handbrake: false, nitro: true }, 1 / 60, true);
      world.step(1 / 60);
    }

    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(vehicle.getQuaternion());
    expect(up.y).toBeGreaterThan(0.75);

    vehicle.dispose();
    world.dispose();
  });
});
