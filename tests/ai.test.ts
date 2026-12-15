import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AIDriver } from '../src/ai/AIDriver';
import { getCarSpec } from '../src/data/cars';
import { getTrackSpec } from '../src/data/tracks';
import { PhysicsWorld, ensureRapierInitialized } from '../src/physics/PhysicsWorld';
import { VehiclePhysics } from '../src/physics/VehiclePhysics';
import { TrackSpline } from '../src/rendering/TrackSpline';
import { InputManager } from '../src/input/InputManager';

describe('AIDriver & InputManager', () => {
  it('steers AI car along the track spline and responds to countdown hold', async () => {
    await ensureRapierInitialized();
    const world = new PhysicsWorld();
    world.addStaticBox(600, 0.5, 600, 150, -0.5, -50);

    const track = getTrackSpec('neon-city');
    const spline = new TrackSpline(track);
    const car = getCarSpec('kurogane-gt');

    const start = spline.samples[0];
    const yaw = Math.atan2(-start.tangent.x, -start.tangent.z);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));

    const vehicle = new VehiclePhysics(world, car.stats, start.pos.clone().setY(0.5), q);
    const ai = new AIDriver('ai-1', 0, 'medium');

    const hold = ai.update(vehicle, spline, [], 1 / 60, false);
    expect(hold.input.throttle).toBe(0);

    for (let i = 0; i < 60; i++) {
      const { input } = ai.update(vehicle, spline, [], 1 / 60, true);
      vehicle.stepControl(input, 1 / 60, true);
      world.step(1 / 60);
    }

    expect(vehicle.getPosition().z).toBeLessThan(-4);
    vehicle.dispose();
    world.dispose();
  });

  it('handles keyboard, touch merging, and focus-loss input clearing', () => {
    let camClicks = 0;
    const im = new InputManager({ onCameraToggle: () => camClicks++ });
    im.setGameplayActive(true);

    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }));
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' }));
    im.setTouchInput({ nitro: true });

    const st = im.getState();
    expect(st.throttle).toBe(1);
    expect(st.steer).toBe(1);
    expect(st.nitro).toBe(true);
    expect(camClicks).toBe(1);

    window.dispatchEvent(new Event('blur'));
    const cleared = im.getState();
    expect(cleared.throttle).toBe(0);
    expect(cleared.steer).toBe(0);
    expect(cleared.nitro).toBe(false);
    im.dispose();
  });
});
