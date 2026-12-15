import * as THREE from 'three';
import { CameraMode } from '../types/game';

const CAMERA_MODES: CameraMode[] = ['chase', 'close', 'hood', 'cinematic'];

export class CameraController {
  private mode: CameraMode = 'chase';
  private currentPos = new THREE.Vector3(0, 5, 10);
  private currentLook = new THREE.Vector3(0, 1, 0);
  private initialized = false;
  private shakeIntensity = 0;
  private cinematicAngle = 0;

  private fovEffectsEnabled = true;
  private shakeEnabled = true;

  public setMode(mode: CameraMode): void {
    this.mode = mode;
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public cycleMode(): CameraMode {
    const idx = CAMERA_MODES.indexOf(this.mode);
    const next = CAMERA_MODES[(idx + 1) % CAMERA_MODES.length];
    this.mode = next;
    return next;
  }

  public configure(fovEffects: boolean, shakeEnabled: boolean): void {
    this.fovEffectsEnabled = fovEffects;
    this.shakeEnabled = shakeEnabled;
  }

  public triggerShake(amount: number): void {
    if (!this.shakeEnabled) return;
    this.shakeIntensity = Math.min(0.65, Math.max(this.shakeIntensity, amount));
  }

  public reset(): void {
    this.initialized = false;
    this.shakeIntensity = 0;
  }

  public update(
    camera: THREE.PerspectiveCamera,
    targetPos: THREE.Vector3,
    targetQuat: THREE.Quaternion,
    speedMps: number,
    isNitro: boolean,
    dt: number
  ): void {
    // Use horizontal forward vector so chassis pitch bumps/reversing don't tilt chase cam steeply
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(targetQuat);
    if (this.mode !== 'hood') {
      forward.y = 0;
      if (forward.lengthSq() < 0.001) forward.set(0, 0, -1);
    }
    forward.normalize();
    const up = new THREE.Vector3(0, 1, 0);

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    if (this.mode === 'hood') {
      desiredPos.copy(targetPos).addScaledVector(forward, -0.35).addScaledVector(up, 1.05);
      desiredLook.copy(targetPos).addScaledVector(forward, 18).addScaledVector(up, 0.75);
      camera.position.copy(desiredPos);
      camera.lookAt(desiredLook);
      this.currentPos.copy(desiredPos);
      this.currentLook.copy(desiredLook);
      this.initialized = true;
    } else {
      if (this.mode === 'close') {
        desiredPos.copy(targetPos).addScaledVector(forward, -5.6).addScaledVector(up, 2.3);
        desiredLook.copy(targetPos).addScaledVector(forward, 7.5).addScaledVector(up, 0.9);
      } else if (this.mode === 'cinematic') {
        this.cinematicAngle += dt * 0.45;
        const radius = 8.4;
        const offset = new THREE.Vector3(
          Math.sin(this.cinematicAngle) * radius,
          2.9 + Math.sin(this.cinematicAngle * 0.5) * 0.8,
          Math.cos(this.cinematicAngle) * radius
        );
        desiredPos.copy(targetPos).add(offset);
        desiredLook.copy(targetPos).addScaledVector(forward, 2.0).addScaledVector(up, 0.85);
      } else {
        // Standard chase
        desiredPos.copy(targetPos).addScaledVector(forward, -7.8).addScaledVector(up, 3.1);
        desiredLook.copy(targetPos).addScaledVector(forward, 8.5).addScaledVector(up, 0.95);
      }

      if (!this.initialized) {
        this.currentPos.copy(desiredPos);
        this.currentLook.copy(desiredLook);
        this.initialized = true;
      } else {
        const posAlpha = 1 - Math.exp(-9.5 * dt);
        const lookAlpha = 1 - Math.exp(-13.0 * dt);
        this.currentPos.lerp(desiredPos, posAlpha);
        this.currentLook.lerp(desiredLook, lookAlpha);
      }

      camera.position.copy(this.currentPos);

      // Subtle shake on impacts / high-speed nitro
      if (this.shakeEnabled && (this.shakeIntensity > 0.005 || (isNitro && speedMps > 25))) {
        const nitroJitter = isNitro ? 0.035 : 0;
        const amp = this.shakeIntensity + nitroJitter;
        camera.position.x += (Math.random() - 0.5) * amp;
        camera.position.y += (Math.random() - 0.5) * amp * 0.8;
        this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 2.2);
      } else {
        this.shakeIntensity = 0;
      }

      camera.lookAt(this.currentLook);
    }

    // Dynamic speed-based FOV
    const baseFov = this.mode === 'hood' ? 68 : this.mode === 'close' ? 64 : 60;
    const speedRatio = Math.min(1, Math.max(0, speedMps / 78));
    const nitroBoost = isNitro ? 8 : 0;
    const targetFov = this.fovEffectsEnabled ? baseFov + speedRatio * 14 + nitroBoost : baseFov;
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-7 * dt));
    camera.updateProjectionMatrix();
  }
}
