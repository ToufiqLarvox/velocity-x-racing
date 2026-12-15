import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { createTrackTextures, TrackTextureSet } from '../rendering/ProceduralTextures';
import { LightingPreset } from '../types/game';

interface TrafficCar {
  mesh: THREE.Group;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  laneIndex: number;
  speedMps: number;
  z: number;
  nearMissAwarded: boolean;
}

const LANE_X = [-6.4, 0, 6.4];
const CHUNK_LEN = 70;
const CHUNK_COUNT = 11;
const ROAD_HALF_WIDTH = 11;

export class EndlessHighway {
  private readonly group = new THREE.Group();
  private readonly chunks: THREE.Group[] = [];
  private readonly traffic: TrafficCar[] = [];
  private readonly textures: TrackTextureSet;

  private floorBody: RAPIER.RigidBody;
  private leftWallBody: RAPIER.RigidBody;
  private rightWallBody: RAPIER.RigidBody;

  public distanceMeters = 0;
  public bonusScore = 0;
  public nearMissCount = 0;
  private startZ = 0;

  constructor(
    scene: THREE.Scene,
    physicsWorld: PhysicsWorld,
    lighting: LightingPreset
  ) {
    scene.add(this.group);
    this.textures = createTrackTextures('city');
    const isNight = lighting === 'night';

    // Continuous physics floor & side walls repositioned around player Z
    this.floorBody = physicsWorld.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(0, -0.5, -200)
    );
    physicsWorld.world.createCollider(
      RAPIER.ColliderDesc.cuboid(ROAD_HALF_WIDTH + 6, 0.5, 450).setFriction(0.9),
      this.floorBody
    );

    this.leftWallBody = physicsWorld.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(-(ROAD_HALF_WIDTH + 1.2), 1.0, -200)
    );
    physicsWorld.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.8, 1.8, 450).setRestitution(0.25),
      this.leftWallBody
    );

    this.rightWallBody = physicsWorld.world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed().setTranslation(ROAD_HALF_WIDTH + 1.2, 1.0, -200)
    );
    physicsWorld.world.createCollider(
      RAPIER.ColliderDesc.cuboid(0.8, 1.8, 450).setRestitution(0.25),
      this.rightWallBody
    );

    // Visual road chunks
    const roadGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, CHUNK_LEN);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphaltMap,
      roughnessMap: this.textures.asphaltRoughness,
      roughness: 0.65,
      metalness: 0.12
    });
    this.textures.asphaltMap.repeat.set(1, 3);

    const wallGeo = new THREE.BoxGeometry(0.9, 1.3, CHUNK_LEN);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x1b2436,
      emissive: isNight ? 0x00334d : 0x000000,
      roughness: 0.5
    });

    const poleGeo = new THREE.BoxGeometry(0.3, 6.2, 0.3);
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: isNight ? 2.2 : 0.6
    });

    for (let i = 0; i < CHUNK_COUNT; i++) {
      const chunk = new THREE.Group();
      const road = new THREE.Mesh(roadGeo, roadMat);
      road.receiveShadow = true;
      chunk.add(road);

      const wL = new THREE.Mesh(wallGeo, wallMat);
      wL.position.set(-(ROAD_HALF_WIDTH + 0.45), 0.65, 0);
      const wR = wL.clone();
      wR.position.x = ROAD_HALF_WIDTH + 0.45;
      chunk.add(wL, wR);

      // Streetlight pylons
      const pL = new THREE.Mesh(poleGeo, wallMat);
      pL.position.set(-(ROAD_HALF_WIDTH + 0.9), 3.1, 0);
      const bulbL = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.4), lampMat);
      bulbL.position.set(-(ROAD_HALF_WIDTH + 0.2), 6.1, 0);
      const pR = pL.clone();
      pR.position.x = ROAD_HALF_WIDTH + 0.9;
      const bulbR = bulbL.clone();
      bulbR.position.x = ROAD_HALF_WIDTH + 0.2;
      chunk.add(pL, bulbL, pR, bulbR);

      chunk.position.set(0, 0, -i * CHUNK_LEN + CHUNK_LEN);
      this.group.add(chunk);
      this.chunks.push(chunk);
    }

    // Traffic vehicles pool
    const trafficColors = [0xd6dde6, 0x3b82f6, 0xf59e0b, 0x64748b, 0xef4444, 0x10b981];
    for (let i = 0; i < 14; i++) {
      const mesh = this.createTrafficMesh(trafficColors[i % trafficColors.length]);
      const z = -85 - i * 44;
      const laneIndex = i % LANE_X.length;
      const x = LANE_X[laneIndex];

      const body = physicsWorld.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, 0.65, z)
      );
      const collider = physicsWorld.world.createCollider(
        RAPIER.ColliderDesc.cuboid(0.95, 0.65, 2.2).setRestitution(0.3),
        body
      );
      mesh.position.set(x, 0, z);
      this.group.add(mesh);

      this.traffic.push({
        mesh,
        body,
        collider,
        laneIndex,
        speedMps: 20 + (i % 4) * 3.5,
        z,
        nearMissAwarded: false
      });
    }
  }

  private createTrafficMesh(colorHex: number): THREE.Group {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4, metalness: 0.45 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.72, 4.3), bodyMat);
    body.position.y = 0.52;
    body.castShadow = true;
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.55, 0.52, 2.1),
      new THREE.MeshStandardMaterial({ color: 0x111722, roughness: 0.2, metalness: 0.6 })
    );
    cabin.position.set(0, 1.1, 0.15);

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2a4b,
      emissive: 0xff2a4b,
      emissiveIntensity: 2.0
    });
    const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.08), tailMat);
    tailL.position.set(-0.6, 0.62, 2.16);
    const tailR = tailL.clone();
    tailR.position.x = 0.6;

    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.25, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.9 });
    for (const [wx, wz] of [
      [-0.95, -1.3],
      [0.95, -1.3],
      [-0.95, 1.3],
      [0.95, 1.3]
    ]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, 0.34, wz);
      g.add(w);
    }

    g.add(body, cabin, tailL, tailR);
    return g;
  }

  public reset(startZ = 0): void {
    this.startZ = startZ;
    this.distanceMeters = 0;
    this.bonusScore = 0;
    this.nearMissCount = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      this.chunks[i].position.z = startZ - i * CHUNK_LEN + CHUNK_LEN;
    }
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      t.laneIndex = i % LANE_X.length;
      t.z = startZ - 95 - i * 44;
      t.nearMissAwarded = false;
      const x = LANE_X[t.laneIndex];
      t.body.setNextKinematicTranslation({ x, y: 0.65, z: t.z });
      t.mesh.position.set(x, 0, t.z);
    }
  }

  public update(
    playerPos: THREE.Vector3,
    playerSpeedMps: number,
    dt: number,
    onNearMiss?: () => void
  ): void {
    const traveled = Math.max(0, Math.round(this.startZ - playerPos.z));
    if (traveled > this.distanceMeters) {
      this.distanceMeters = traveled;
    }

    // Move continuous floor/walls with player Z
    const centerZ = playerPos.z - 150;
    this.floorBody.setTranslation({ x: 0, y: -0.5, z: centerZ }, true);
    this.leftWallBody.setTranslation({ x: -(ROAD_HALF_WIDTH + 1.2), y: 1.0, z: centerZ }, true);
    this.rightWallBody.setTranslation({ x: ROAD_HALF_WIDTH + 1.2, y: 1.0, z: centerZ }, true);

    // Recycle road chunks ahead
    const totalSpan = CHUNK_LEN * CHUNK_COUNT;
    for (const chunk of this.chunks) {
      if (chunk.position.z > playerPos.z + CHUNK_LEN * 1.6) {
        chunk.position.z -= totalSpan;
      }
    }

    // Escalate traffic speed & spacing gently with distance
    const difficultyFactor = Math.min(1.85, 1 + this.distanceMeters / 3000);
    const minSpacing = Math.max(24, 44 - this.distanceMeters / 250);

    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      t.z -= t.speedMps * difficultyFactor * dt;

      // Recycle traffic vehicle once far behind player
      if (t.z > playerPos.z + 32) {
        let furthestAhead = playerPos.z - 220;
        for (const other of this.traffic) {
          if (other.z < furthestAhead) furthestAhead = other.z;
        }
        t.z = furthestAhead - minSpacing - Math.random() * 26;
        t.laneIndex = Math.floor(Math.random() * LANE_X.length);
        t.nearMissAwarded = false;
      }

      const x = LANE_X[t.laneIndex];
      t.body.setNextKinematicTranslation({ x, y: 0.65, z: t.z });
      t.mesh.position.set(x, 0, t.z);

      // Near miss detection
      if (!t.nearMissAwarded && playerSpeedMps > 27) {
        const dz = Math.abs(playerPos.z - t.z);
        const dx = Math.abs(playerPos.x - x);
        if (dz < 3.6 && dx > 1.75 && dx < 3.5) {
          t.nearMissAwarded = true;
          this.nearMissCount++;
          this.bonusScore += 75;
          onNearMiss?.();
        }
      }
    }
  }

  public getScore(): number {
    return this.distanceMeters + this.bonusScore;
  }

  public dispose(): void {
    this.textures.dispose();
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.group.parent?.remove(this.group);
  }
}
