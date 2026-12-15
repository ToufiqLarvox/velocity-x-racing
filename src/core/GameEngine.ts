import * as THREE from 'three';
import { AIDriver, AIRacerPeer } from '../ai/AIDriver';
import { AudioManager } from '../audio/AudioManager';
import { CARS, getCarSpec, getEffectiveCarStats } from '../data/cars';
import { getTrackSpec } from '../data/tracks';
import { InputManager } from '../input/InputManager';
import { PerformanceManager } from '../perf/PerformanceManager';
import { NativeBridge } from '../platform/NativeBridge';
import { PhysicsWorld, ensureRapierInitialized } from '../physics/PhysicsWorld';
import { VehiclePhysics, VehicleStateSnapshot } from '../physics/VehiclePhysics';
import { EndlessHighway } from '../race/EndlessHighway';
import { RaceManager } from '../race/RaceManager';
import { CameraController } from '../rendering/CameraController';
import { CarMeshRig, buildCarMesh } from '../rendering/CarMeshBuilder';
import { EffectsManager } from '../rendering/EffectsManager';
import { RenderManager } from '../rendering/RenderManager';
import {
  BuiltTrackEnvironment,
  applyEnvironmentLighting,
  buildTrackEnvironment
} from '../rendering/TrackMeshBuilder';
import { SaveManager } from '../save/SaveManager';
import {
  CameraMode,
  Difficulty,
  GameMode,
  LightingPreset,
  RaceResultSummary,
  RacerTelemetry,
  TrackId
} from '../types/game';

interface ActiveRacer {
  id: string;
  name: string;
  isPlayer: boolean;
  carId: string;
  vehicle: VehiclePhysics;
  rig: CarMeshRig;
  ai?: AIDriver;
  lastSnap?: VehicleStateSnapshot;
}

export interface EngineCallbacks {
  onTelemetry: (racers: RacerTelemetry[], extras: {
    fps: number;
    countdownLabel: string | null;
    mode: GameMode;
    distanceMeters: number;
    endlessScore: number;
    cameraMode: CameraMode;
    isWrongWay: boolean;
    toast?: string;
  }) => void;
  onRaceFinish: (summary: RaceResultSummary) => void;
  onPauseRequested: () => void;
}

const AI_NAMES = ['K. Vance', 'S. Takahashi', 'R. Mercer'];

export class GameEngine {
  public readonly renderManager: RenderManager;
  public readonly cameraController = new CameraController();
  public readonly effectsManager: EffectsManager;
  public readonly inputManager: InputManager;
  public readonly audioManager = new AudioManager();
  public readonly performanceManager: PerformanceManager;

  private physicsWorld: PhysicsWorld | null = null;
  private trackEnv: BuiltTrackEnvironment | null = null;
  private endlessHighway: EndlessHighway | null = null;
  private raceManager: RaceManager | null = null;
  private racers: ActiveRacer[] = [];
  private ghostRig: CarMeshRig | null = null;

  // Garage / Showroom state
  private showroomGroup = new THREE.Group();
  private showroomCarRig: CarMeshRig | null = null;
  private showroomAngle = 0.65;
  private showroomActive = true;

  // Session state
  private activeMode: GameMode = 'circuit';
  private activeTrackId: TrackId = 'neon-city';
  private activeDifficulty: Difficulty = 'medium';
  private isPlaying = false;
  private isPaused = false;
  private raceEnded = false;
  private isWrongWay = false;
  private pendingToast: string | undefined;

  private animFrameId: number | null = null;
  private appActive = true;
  private fpsCap30 = false;
  private lastRenderTickMs = 0;
  private lastFrameTime = 0;
  private physicsAccumulator = 0;
  private elapsedSeconds = 0;
  private telemetryTimer = 0;

  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();

  constructor(
    canvas: HTMLCanvasElement,
    private readonly saveManager: SaveManager,
    private readonly callbacks: EngineCallbacks
  ) {
    const settings = saveManager.getData().settings;
    this.performanceManager = new PerformanceManager(
      settings.quality,
      settings.bloomEnabled,
      settings.batterySaver
    );
    this.renderManager = new RenderManager(canvas, this.performanceManager.getConfig());
    this.effectsManager = new EffectsManager(
      this.renderManager.scene,
      this.performanceManager.getConfig().particleBudget
    );

    this.performanceManager.setOnQualityChange((cfg) => {
      this.renderManager.applyQuality(cfg);
    });

    this.inputManager = new InputManager({
      onCameraToggle: () => {
        const mode = this.cameraController.cycleMode();
        this.saveManager.updateSettings({ preferredCamera: mode });
        this.pendingToast = `CAM: ${mode.toUpperCase()}`;
      },
      onResetCar: () => this.resetPlayerCar(),
      onPauseToggle: () => {
        if (this.isPlaying && !this.raceEnded) {
          this.callbacks.onPauseRequested();
        }
      }
    });

    this.applySettings();
    this.setupShowroom();
    window.addEventListener('resize', this.onResizeBound);
  }

  private readonly onResizeBound = () => {
    this.renderManager.handleResize();
  };

  public async initPhysics(): Promise<void> {
    await ensureRapierInitialized();
  }

  public applySettings(): void {
    const s = this.saveManager.getData().settings;
    NativeBridge.setHapticsEnabled(s.hapticsEnabled);
    this.fpsCap30 = s.fpsCap30 || s.batterySaver;
    this.audioManager.applySettings(s);
    const qCfg = this.performanceManager.configure(s.quality, s.bloomEnabled, s.batterySaver);
    this.renderManager.applyQuality(qCfg);
    this.cameraController.configure(s.cameraFovEffects, s.cameraShake);
    this.cameraController.setMode(s.preferredCamera);
    this.effectsManager.setRainEnabled(s.rainEnabled && this.isPlaying);

    for (const r of this.racers) {
      if (r.isPlayer) {
        const spec = getCarSpec(r.carId);
        const custom = this.saveManager.getCarCustomization(r.carId);
        r.vehicle.updateStats(getEffectiveCarStats(spec, custom), s.tractionAssist);
      }
    }
  }

  public setAppActive(active: boolean): void {
    this.appActive = active;
    if (!active) {
      if (this.animFrameId !== null) {
        cancelAnimationFrame(this.animFrameId);
        this.animFrameId = null;
      }
      this.inputManager.clearAll();
      this.audioManager.suspend();
      if (this.isPlaying && !this.isPaused && !this.raceEnded) {
        this.callbacks.onPauseRequested();
      }
    } else {
      this.audioManager.resume();
      if (this.animFrameId === null) {
        this.startLoop();
      }
    }
  }

  private setupShowroom(): void {
    this.renderManager.scene.add(this.showroomGroup);

    // Metallic turntable platform
    const padGeo = new THREE.CylinderGeometry(4.2, 4.5, 0.25, 48);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x151a24,
      metalness: 0.78,
      roughness: 0.28
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.y = -0.14;
    pad.receiveShadow = true;

    const ringGeo = new THREE.RingGeometry(3.85, 4.05, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.01;

    const grid = new THREE.GridHelper(60, 30, 0x00f0ff, 0x1a2230);
    grid.position.y = -0.25;

    // Studio key & rim lighting so dark cars look crisp without headlight glare
    const keyLight = new THREE.PointLight(0xffffff, 55, 22, 1.4);
    keyLight.position.set(4.5, 4.2, 4.5);
    const rimLight = new THREE.PointLight(0x00f0ff, 35, 20, 1.5);
    rimLight.position.set(-4.5, 3.0, -4.2);

    this.showroomGroup.add(pad, ring, grid, keyLight, rimLight);
    this.refreshShowroomCar(this.saveManager.getData().selectedCarId);
  }

  public refreshShowroomCar(carId: string): void {
    if (this.showroomCarRig) {
      this.showroomGroup.remove(this.showroomCarRig.root);
      this.showroomCarRig.dispose();
      this.showroomCarRig = null;
    }

    const spec = getCarSpec(carId);
    const custom = this.saveManager.getCarCustomization(carId);
    const rig = buildCarMesh(spec, custom.paintColor, custom.wheelStyle);
    rig.setHeadlightsEnabled(false);
    rig.root.position.set(0, 0.02, 0);
    this.showroomGroup.add(rig.root);
    this.showroomCarRig = rig;
  }

  public enterShowroom(previewCarId?: string): void {
    this.cleanupRace();
    this.showroomActive = true;
    this.isPlaying = false;
    this.isPaused = false;
    this.inputManager.setGameplayActive(false);
    this.effectsManager.setRainEnabled(false);

    applyEnvironmentLighting(
      this.renderManager.scene,
      this.renderManager.sunLight,
      this.renderManager.hemiLight,
      'city',
      'night'
    );
    this.showroomGroup.visible = true;
    this.refreshShowroomCar(previewCarId ?? this.saveManager.getData().selectedCarId);
    this.renderManager.setSunTarget(new THREE.Vector3(0, 0, 0));
  }

  public rotateShowroom(deltaRad: number): void {
    this.showroomAngle += deltaRad;
  }

  public async startRace(
    mode: GameMode,
    trackId: TrackId,
    difficulty: Difficulty
  ): Promise<void> {
    await ensureRapierInitialized();
    this.cleanupRace();

    this.showroomGroup.visible = false;
    this.showroomActive = false;
    this.activeMode = mode;
    this.activeTrackId = trackId;
    this.activeDifficulty = difficulty;
    this.isPlaying = true;
    this.isPaused = false;
    this.raceEnded = false;
    this.physicsAccumulator = 0;

    const saveData = this.saveManager.getData();
    const settings = saveData.settings;
    const playerCarId = saveData.selectedCarId;
    const playerSpec = getCarSpec(playerCarId);
    const playerCustom = this.saveManager.getCarCustomization(playerCarId);
    const playerStats = getEffectiveCarStats(playerSpec, playerCustom);

    this.physicsWorld = new PhysicsWorld();
    this.cameraController.reset();
    this.cameraController.setMode(settings.preferredCamera);
    this.effectsManager.clearSkids();
    this.effectsManager.setRainEnabled(settings.rainEnabled);

    if (mode === 'endless') {
      const lighting: LightingPreset =
        settings.lighting === 'track-default' ? 'night' : settings.lighting;
      applyEnvironmentLighting(
        this.renderManager.scene,
        this.renderManager.sunLight,
        this.renderManager.hemiLight,
        'city',
        lighting
      );
      this.endlessHighway = new EndlessHighway(
        this.renderManager.scene,
        this.physicsWorld,
        lighting
      );
      this.endlessHighway.reset(0);

      const spawnPos = new THREE.Vector3(0, 0.45, 0);
      const spawnQuat = new THREE.Quaternion();
      const playerVehicle = new VehiclePhysics(
        this.physicsWorld,
        playerStats,
        spawnPos,
        spawnQuat,
        settings.tractionAssist
      );
      const playerRig = buildCarMesh(playerSpec, playerCustom.paintColor, playerCustom.wheelStyle);
      playerRig.setHeadlightsEnabled(lighting === 'night');
      this.renderManager.scene.add(playerRig.root);

      this.bindPlayerVehicleCallbacks(playerVehicle);

      this.racers.push({
        id: 'player',
        name: 'YOU',
        isPlayer: true,
        carId: playerCarId,
        vehicle: playerVehicle,
        rig: playerRig
      });

      this.raceManager = null;
    } else {
      const trackSpec = getTrackSpec(trackId);
      const lighting: LightingPreset =
        settings.lighting === 'track-default' ? trackSpec.defaultLighting : settings.lighting;
      applyEnvironmentLighting(
        this.renderManager.scene,
        this.renderManager.sunLight,
        this.renderManager.hemiLight,
        trackSpec.environment,
        lighting
      );

      this.trackEnv = buildTrackEnvironment(trackSpec, lighting);
      this.renderManager.scene.add(this.trackEnv.group);

      this.physicsWorld.addStaticTrimeshFromMesh(this.trackEnv.roadMesh, 0.95, 0.02);
      this.physicsWorld.addStaticTrimeshFromMesh(this.trackEnv.barrierMesh, 0.25, 0.35);

      const totalLaps = mode === 'timetrial' ? 3 : trackSpec.laps;
      this.raceManager = new RaceManager(this.trackEnv.spline, totalLaps);
      this.raceManager.resetRace();

      // Spawn grid behind start line along spline
      const racerCount = mode === 'circuit' ? 4 : 1;
      for (let i = 0; i < racerCount; i++) {
        const isPlayer = i === 0;
        const backDist = this.trackEnv.spline.totalLength - (10 + i * 7.5);
        const lateral = i % 2 === 0 ? -3.4 : 3.4;
        const sample = this.trackEnv.spline.getSampleAtDistance(backDist);
        const spawnPos = sample.pos.clone().addScaledVector(sample.right, lateral);
        spawnPos.y += 0.52;

        const yaw = Math.atan2(-sample.tangent.x, -sample.tangent.z);
        const spawnQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));

        const carSpec = isPlayer
          ? playerSpec
          : CARS[(i + 1) % CARS.length];
        const paint = isPlayer ? playerCustom.paintColor : carSpec.defaultColor;
        const wheelStyle = isPlayer ? playerCustom.wheelStyle : 'aero';
        const stats = isPlayer ? playerStats : carSpec.stats;

        const vehicle = new VehiclePhysics(
          this.physicsWorld,
          stats,
          spawnPos,
          spawnQuat,
          isPlayer ? settings.tractionAssist : 0.85
        );
        const rig = buildCarMesh(carSpec, paint, wheelStyle);
        rig.setHeadlightsEnabled(lighting === 'night');
        this.renderManager.scene.add(rig.root);

        if (isPlayer) {
          this.bindPlayerVehicleCallbacks(vehicle);
        }

        const id = isPlayer ? 'player' : `ai-${i}`;
        const name = isPlayer ? 'YOU' : AI_NAMES[i - 1] ?? `AI ${i}`;
        this.raceManager.registerRacer(id, name, isPlayer, carSpec.id, spawnPos, spawnQuat);

        this.racers.push({
          id,
          name,
          isPlayer,
          carId: carSpec.id,
          vehicle,
          rig,
          ai: isPlayer ? undefined : new AIDriver(id, lateral, difficulty)
        });
      }

      if (mode === 'timetrial') {
        this.ghostRig = buildCarMesh(playerSpec, '#00F0FF', playerCustom.wheelStyle, true);
        this.ghostRig.root.visible = false;
        this.renderManager.scene.add(this.ghostRig.root);
      }
    }

    this.inputManager.setGameplayActive(true);
    this.audioManager.unlock();
    this.audioManager.startEngine();
    this.audioManager.startMusic();
  }

  private bindPlayerVehicleCallbacks(vehicle: VehiclePhysics): void {
    vehicle.setCallbacks({
      onGearShift: () => this.audioManager.playGearShift(),
      onCollision: (intensity) => {
        this.audioManager.playCollision(intensity);
        void NativeBridge.hapticCollision(intensity);
        this.cameraController.triggerShake(intensity * 0.45);
        const p = vehicle.getPosition(this.tmpPos);
        this.effectsManager.spawnSparkBurst(p.x, p.y, p.z, Math.round(6 + intensity * 8));
      }
    });
  }

  public setPaused(paused: boolean): void {
    if (!this.isPlaying) return;
    this.isPaused = paused;
    this.inputManager.setGameplayActive(!paused);
    if (paused) {
      this.audioManager.updateVehicleAudio(0.15, 0, false, false, false, 0);
    }
  }

  public cycleCamera(): CameraMode {
    const mode = this.cameraController.cycleMode();
    this.saveManager.updateSettings({ preferredCamera: mode });
    this.pendingToast = `CAM: ${mode.toUpperCase()}`;
    return mode;
  }

  public resetPlayerCar(): void {
    const player = this.racers.find((r) => r.isPlayer);
    if (!player) return;

    if (this.activeMode === 'endless') {
      const p = player.vehicle.getPosition();
      player.vehicle.resetTo(new THREE.Vector3(0, 0.55, p.z), new THREE.Quaternion());
    } else if (this.raceManager) {
      const st = this.raceManager.racers.get(player.id);
      if (st) {
        player.vehicle.resetTo(st.lastCheckpointPos, st.lastCheckpointQuat);
      }
    }
    this.pendingToast = 'CAR RESET';
  }

  public startLoop(): void {
    if (this.animFrameId !== null) return;
    this.lastFrameTime = performance.now();
    this.lastRenderTickMs = this.lastFrameTime;
    const loop = (now: number) => {
      this.animFrameId = requestAnimationFrame(loop);
      if (!this.appActive) return;
      if (this.fpsCap30 && now - this.lastRenderTickMs < 31.5) {
        return;
      }
      this.lastRenderTickMs = now;
      const rawDt = Math.min(0.1, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.tick(rawDt);
    };
    this.animFrameId = requestAnimationFrame(loop);
  }

  private tick(dt: number): void {
    this.elapsedSeconds += dt;
    const fps = this.performanceManager.recordFrame(dt);

    if (this.showroomActive) {
      this.showroomAngle += dt * 0.42;
      const camRadius = 6.2;
      this.renderManager.camera.position.set(
        Math.sin(this.showroomAngle) * camRadius,
        2.15,
        Math.cos(this.showroomAngle) * camRadius
      );
      this.renderManager.camera.fov = 48;
      this.renderManager.camera.updateProjectionMatrix();
      this.renderManager.camera.lookAt(0, 0.65, 0);
      this.renderManager.render();
      return;
    }

    if (!this.isPlaying || !this.physicsWorld) {
      this.renderManager.render();
      return;
    }

    if (!this.isPaused) {
      const fixedDt = 1 / 60;
      this.physicsAccumulator = Math.min(0.12, this.physicsAccumulator + dt);

      while (this.physicsAccumulator >= fixedDt) {
        this.stepSimulation(fixedDt);
        this.physicsAccumulator -= fixedDt;
      }
    }

    // Sync visuals, camera, effects, and telemetry
    const player = this.racers.find((r) => r.isPlayer);
    for (const r of this.racers) {
      r.vehicle.getPosition(this.tmpPos);
      r.vehicle.getQuaternion(this.tmpQuat);
      r.rig.root.position.copy(this.tmpPos);
      r.rig.root.quaternion.copy(this.tmpQuat);

      if (r.lastSnap) {
        r.rig.frontWheelSteerPivots[0].rotation.y = r.lastSnap.steerAngle;
        r.rig.frontWheelSteerPivots[1].rotation.y = r.lastSnap.steerAngle;
        r.rig.frontWheelSteerPivots[0].position.y = r.lastSnap.wheelOffsetsY[0];
        r.rig.frontWheelSteerPivots[1].position.y = r.lastSnap.wheelOffsetsY[1];
        r.rig.wheelMeshes[2].position.y = r.lastSnap.wheelOffsetsY[2];
        r.rig.wheelMeshes[3].position.y = r.lastSnap.wheelOffsetsY[3];
        for (let w = 0; w < 4; w++) {
          r.rig.wheelMeshes[w].rotation.x = r.lastSnap.wheelRotations[w];
        }
        r.rig.setBraking(r.lastSnap.isBraking);
        r.rig.setNitroActive(r.lastSnap.isNitroActive, this.elapsedSeconds);

        if (!this.isPaused && (r.lastSnap.isDrifting || (r.lastSnap.isOffRoad && r.lastSnap.speedMps > 12))) {
          const rearLeftOffset = new THREE.Vector3(-0.96, 0, 1.32).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          const rearRightOffset = new THREE.Vector3(0.96, 0, 1.32).applyQuaternion(this.tmpQuat).add(this.tmpPos);
          if (Math.random() < 0.5) {
            const smokeColor = r.lastSnap.isOffRoad ? 0xb89c78 : 0xd6dee8;
            this.effectsManager.spawnSmoke(rearLeftOffset.x, rearLeftOffset.y, rearLeftOffset.z, smokeColor, 0.9);
            this.effectsManager.spawnSmoke(rearRightOffset.x, rearRightOffset.y, rearRightOffset.z, smokeColor, 0.9);
          }
          if (r.lastSnap.isDrifting && Math.random() < 0.72) {
            const yaw = Math.atan2(
              2 * (this.tmpQuat.w * this.tmpQuat.y + this.tmpQuat.x * this.tmpQuat.z),
              1 - 2 * (this.tmpQuat.y * this.tmpQuat.y + this.tmpQuat.z * this.tmpQuat.z)
            );
            this.effectsManager.spawnSkidMark(rearLeftOffset.x, rearLeftOffset.y, rearLeftOffset.z, yaw);
            this.effectsManager.spawnSkidMark(rearRightOffset.x, rearRightOffset.y, rearRightOffset.z, yaw);
          }
        }
      }
    }

    // Update ghost car in Time Trial
    if (this.ghostRig && this.raceManager && this.raceManager.raceStarted) {
      const playerState = this.raceManager.racers.get('player');
      const lapSec = playerState ? (this.raceManager.raceTimeMs - playerState.lapStartMs) / 1000 : 0;
      const sample = this.raceManager.sampleGhostAtTime(lapSec);
      if (sample) {
        this.ghostRig.root.visible = true;
        this.ghostRig.root.position.set(sample.x, sample.y, sample.z);
        this.ghostRig.root.quaternion.set(sample.qx, sample.qy, sample.qz, sample.qw);
      }
    }

    if (player) {
      player.vehicle.getPosition(this.tmpPos);
      player.vehicle.getQuaternion(this.tmpQuat);
      this.cameraController.update(
        this.renderManager.camera,
        this.tmpPos,
        this.tmpQuat,
        player.lastSnap?.speedMps ?? 0,
        player.lastSnap?.isNitroActive ?? false,
        dt
      );
      this.renderManager.setSunTarget(this.tmpPos);
    }

    if (!this.isPaused) {
      this.effectsManager.update(dt, this.renderManager.camera.position);
    }

    this.renderManager.render();

    this.telemetryTimer += dt;
    if (this.telemetryTimer >= 0.05) {
      this.telemetryTimer = 0;
      this.emitTelemetry(fps);
    }
  }

  private stepSimulation(fixedDt: number): void {
    if (!this.physicsWorld) return;

    let allowMove = true;
    if (this.raceManager) {
      const cd = this.raceManager.tickCountdown(fixedDt, (isGo, label) => {
        this.audioManager.playCountdownBeep(isGo);
        if (isGo) {
          void NativeBridge.hapticMedium();
        } else {
          void NativeBridge.hapticLight();
        }
        this.pendingToast = label;
      });
      allowMove = this.raceManager.raceStarted;
      if (cd.startedNow) {
        this.pendingToast = 'GO!';
      }
    }

    const peers: AIRacerPeer[] = this.racers.map((r) => ({
      id: r.id,
      pos: r.vehicle.getPosition()
    }));

    const playerInput = this.inputManager.getState();

    for (const r of this.racers) {
      if (r.isPlayer) {
        const snap = r.vehicle.stepControl(playerInput, fixedDt, allowMove && !this.raceEnded);
        r.lastSnap = snap;

        this.audioManager.updateVehicleAudio(
          snap.rpm / snap.maxRpm,
          playerInput.throttle,
          snap.isDrifting,
          snap.isNitroActive,
          snap.isBraking,
          snap.speedKmh
        );

        if (this.trackEnv && this.raceManager) {
          const p = r.vehicle.getPosition();
          const q = r.vehicle.getQuaternion();
          const proj = this.raceManager.updateRacerProgress(
            r.id,
            p,
            q,
            undefined,
            (_st, lapMs) => {
              const isBest = this.saveManager.updateBestLap(this.activeTrackId, lapMs);
              this.pendingToast = isBest ? 'NEW BEST LAP!' : `LAP ${ _st.lap }`;
            },
            () => this.completeCircuitOrTrial()
          );
          r.vehicle.setOffRoad(proj.isOffRoad);
          this.enforceTrackContainment(r.vehicle, proj);
          const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
          this.isWrongWay = (r.lastSnap?.speedMps ?? 0) > 6 && fwd.dot(proj.sample.tangent) < -0.55;
        } else if (this.endlessHighway) {
          this.isWrongWay = false;
          const p = r.vehicle.getPosition();
          this.endlessHighway.update(p, snap.speedMps, fixedDt, () => {
            this.pendingToast = 'NEAR MISS +75';
          });
          if (snap.damage >= 100 && !this.raceEnded) {
            this.completeEndlessRun();
          }
        }
      } else if (r.ai && this.trackEnv && this.raceManager) {
        const { input, projection } = r.ai.update(
          r.vehicle,
          this.trackEnv.spline,
          peers,
          fixedDt,
          allowMove
        );
        r.vehicle.setOffRoad(projection.isOffRoad);
        this.enforceTrackContainment(r.vehicle, projection);
        r.lastSnap = r.vehicle.stepControl(input, fixedDt, allowMove);

        const p = r.vehicle.getPosition();
        const q = r.vehicle.getQuaternion();
        this.raceManager.updateRacerProgress(r.id, p, q, projection);
      }
    }

    this.physicsWorld.step(fixedDt);
  }

  private enforceTrackContainment(
    vehicle: VehiclePhysics,
    proj: import('../rendering/TrackSpline').TrackProjection
  ): void {
    if (!this.trackEnv) return;
    const maxLat = this.trackEnv.spline.roadWidth * 0.5 + this.trackEnv.spline.shoulderWidth - 1.15;
    const pos = vehicle.getPosition(this.tmpPos);
    const droppedBelow = pos.y < proj.sample.pos.y - 1.8;

    if (proj.absLateral > maxLat || droppedBelow) {
      const clampedLat = Math.max(-maxLat, Math.min(maxLat, proj.lateralOffset));
      const safeX = proj.sample.pos.x + proj.sample.right.x * clampedLat;
      const safeZ = proj.sample.pos.z + proj.sample.right.z * clampedLat;
      const safeY = droppedBelow ? proj.sample.pos.y + 0.55 : pos.y;
      vehicle.body.setTranslation({ x: safeX, y: safeY, z: safeZ }, true);

      const lv = vehicle.body.linvel();
      const outSign = proj.lateralOffset >= 0 ? 1 : -1;
      const outwardVel = (lv.x * proj.sample.right.x + lv.z * proj.sample.right.z) * outSign;
      if (outwardVel > 0) {
        const pushIn = outwardVel * 1.35 * outSign;
        vehicle.body.setLinvel(
          {
            x: lv.x - proj.sample.right.x * pushIn,
            y: droppedBelow ? 0 : lv.y,
            z: lv.z - proj.sample.right.z * pushIn
          },
          true
        );
      }
    }
  }

  private emitTelemetry(fps: number): void {
    const ranks = this.raceManager ? this.raceManager.computeRankings() : new Map<string, number>();

    const telemetry: RacerTelemetry[] = this.racers.map((r) => {
      const p = r.vehicle.getPosition();
      const q = r.vehicle.getQuaternion();
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      const headingRad = Math.atan2(-fwd.x, -fwd.z);
      const snap = r.lastSnap;

      const base = {
        id: r.id,
        name: r.name,
        isPlayer: r.isPlayer,
        carId: r.carId,
        speedKmh: snap?.speedKmh ?? 0,
        rpm: snap?.rpm ?? 1100,
        maxRpm: snap?.maxRpm ?? 8000,
        gear: snap?.gear ?? 1,
        nitro: snap?.nitro ?? 100,
        maxNitro: snap?.maxNitro ?? 100,
        isDrifting: snap?.isDrifting ?? false,
        isNitroActive: snap?.isNitroActive ?? false,
        isOffRoad: snap?.isOffRoad ?? false,
        damage: snap?.damage ?? 0,
        worldX: p.x,
        worldZ: p.z,
        headingRad
      };

      if (this.raceManager) {
        return this.raceManager.enrichTelemetry(base, ranks);
      }
      return {
        ...base,
        lap: 1,
        totalLaps: 1,
        nextCheckpoint: 0,
        totalCheckpoints: 0,
        progressDistance: this.endlessHighway?.distanceMeters ?? 0,
        position: 1,
        finished: this.raceEnded,
        finishTimeMs: null,
        bestLapMs: null,
        currentLapMs: 0
      };
    });

    const cdLabel =
      this.raceManager && !this.raceManager.raceStarted
        ? String(Math.max(1, Math.min(3, Math.ceil(this.raceManager.countdownRemaining))))
        : null;

    const toast = this.pendingToast;
    this.pendingToast = undefined;

    this.callbacks.onTelemetry(telemetry, {
      fps,
      countdownLabel: cdLabel,
      mode: this.activeMode,
      distanceMeters: this.endlessHighway?.distanceMeters ?? 0,
      endlessScore: this.endlessHighway?.getScore() ?? 0,
      cameraMode: this.cameraController.getMode(),
      isWrongWay: this.isWrongWay,
      toast
    });
  }

  private completeCircuitOrTrial(): void {
    if (this.raceEnded || !this.raceManager) return;
    this.raceEnded = true;
    this.audioManager.playVictory();
    void NativeBridge.hapticSuccess();
    this.inputManager.setGameplayActive(false);

    const ranks = this.raceManager.computeRankings();
    const playerState = this.raceManager.racers.get('player');
    const position = ranks.get('player') ?? 1;
    const totalTimeMs = playerState?.finishTimeMs ?? this.raceManager.raceTimeMs;
    const bestLapMs = playerState?.bestLapMs ?? null;

    const trackSpec = getTrackSpec(this.activeTrackId);
    const diffMult =
      this.activeDifficulty === 'hard' ? 1.35 : this.activeDifficulty === 'medium' ? 1.1 : 0.9;
    const posMult = position === 1 ? 1.4 : position === 2 ? 1.0 : position === 3 ? 0.75 : 0.55;
    const creditsEarned =
      this.activeMode === 'timetrial'
        ? Math.round(trackSpec.rewardBase * 0.75)
        : Math.round(trackSpec.rewardBase * diffMult * posMult);

    this.saveManager.addCredits(creditsEarned);
    const carSpec = getCarSpec(this.saveManager.getData().selectedCarId);
    const isNewRecord = this.saveManager.recordRaceFinish({
      mode: this.activeMode,
      trackId: this.activeTrackId,
      carId: carSpec.id,
      carName: carSpec.name,
      timeMs: this.activeMode === 'timetrial' && bestLapMs ? bestLapMs : totalTimeMs,
      difficulty: this.activeDifficulty
    });

    const standings = Array.from(this.raceManager.racers.values())
      .map((r) => ({
        name: r.name,
        carName: getCarSpec(r.carId).name,
        isPlayer: r.isPlayer,
        position: ranks.get(r.id) ?? 1,
        timeMs: r.finishTimeMs,
        bestLapMs: r.bestLapMs
      }))
      .sort((a, b) => a.position - b.position);

    this.callbacks.onRaceFinish({
      mode: this.activeMode,
      trackId: this.activeTrackId,
      difficulty: this.activeDifficulty,
      position,
      totalRacers: this.racers.length,
      totalTimeMs,
      bestLapMs,
      distanceMeters: 0,
      score: 0,
      creditsEarned,
      isNewRecord,
      standings
    });
  }

  public finishEndlessManually(): void {
    if (this.activeMode === 'endless' && !this.raceEnded) {
      this.completeEndlessRun();
    }
  }

  private completeEndlessRun(): void {
    if (this.raceEnded || !this.endlessHighway) return;
    this.raceEnded = true;
    this.audioManager.playVictory();
    void NativeBridge.hapticSuccess();
    this.inputManager.setGameplayActive(false);

    const dist = this.endlessHighway.distanceMeters;
    const score = this.endlessHighway.getScore();
    const creditsEarned = Math.max(50, Math.round(score / 8));
    this.saveManager.addCredits(creditsEarned);

    const carSpec = getCarSpec(this.saveManager.getData().selectedCarId);
    const isNewRecord = this.saveManager.recordRaceFinish({
      mode: 'endless',
      trackId: 'endless-highway',
      carId: carSpec.id,
      carName: carSpec.name,
      timeMs: score,
      distanceMeters: dist
    });

    this.callbacks.onRaceFinish({
      mode: 'endless',
      trackId: 'endless-highway',
      difficulty: this.activeDifficulty,
      position: 1,
      totalRacers: 1,
      totalTimeMs: 0,
      bestLapMs: null,
      distanceMeters: dist,
      score,
      creditsEarned,
      isNewRecord,
      standings: [
        {
          name: 'YOU',
          carName: carSpec.name,
          isPlayer: true,
          position: 1,
          timeMs: null,
          bestLapMs: null
        }
      ]
    });
  }

  public getTrackSpline() {
    return this.trackEnv?.spline ?? null;
  }

  private cleanupRace(): void {
    this.audioManager.stopEngine();
    for (const r of this.racers) {
      r.vehicle.dispose();
      this.renderManager.scene.remove(r.rig.root);
      r.rig.dispose();
    }
    this.racers = [];

    if (this.ghostRig) {
      this.renderManager.scene.remove(this.ghostRig.root);
      this.ghostRig.dispose();
      this.ghostRig = null;
    }

    if (this.trackEnv) {
      this.trackEnv.dispose();
      this.trackEnv = null;
    }

    if (this.endlessHighway) {
      this.endlessHighway.dispose();
      this.endlessHighway = null;
    }

    if (this.physicsWorld) {
      this.physicsWorld.dispose();
      this.physicsWorld = null;
    }

    this.raceManager = null;
  }

  public dispose(): void {
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    window.removeEventListener('resize', this.onResizeBound);
    this.cleanupRace();
    if (this.showroomCarRig) {
      this.showroomCarRig.dispose();
    }
    this.effectsManager.dispose();
    this.inputManager.dispose();
    this.audioManager.dispose();
    this.renderManager.dispose();
  }
}
