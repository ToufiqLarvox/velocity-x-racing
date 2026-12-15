import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

let rapierReady: Promise<void> | null = null;

export async function ensureRapierInitialized(): Promise<void> {
  if (!rapierReady) {
    rapierReady = RAPIER.init();
  }
  await rapierReady;
}

export class PhysicsWorld {
  public readonly world: RAPIER.World;
  public readonly eventQueue: RAPIER.EventQueue;
  private staticColliders: RAPIER.Collider[] = [];
  private bodyCollisionCallbacks = new Map<number, (intensity: number) => void>();

  constructor(gravityY = -18.5) {
    this.world = new RAPIER.World({ x: 0, y: gravityY, z: 0 });
    this.world.timestep = 1 / 60;
    this.eventQueue = new RAPIER.EventQueue(true);
  }

  public addStaticTrimeshFromMesh(
    mesh: THREE.Mesh,
    friction = 0.85,
    restitution = 0.05
  ): RAPIER.Collider | null {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const idx = geo.getIndex();
    if (!pos || !idx) return null;

    const vertices = new Float32Array(pos.array.length);
    vertices.set(pos.array as Float32Array);

    const indices = new Uint32Array(idx.count);
    for (let i = 0; i < idx.count; i++) {
      indices[i] = idx.getX(i);
    }

    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    const desc = RAPIER.ColliderDesc.trimesh(vertices, indices)
      .setFriction(friction)
      .setRestitution(restitution);
    const collider = this.world.createCollider(desc, body);
    this.staticColliders.push(collider);
    return collider;
  }

  public addStaticBox(
    hx: number,
    hy: number,
    hz: number,
    x: number,
    y: number,
    z: number,
    friction = 0.9,
    restitution = 0.05
  ): RAPIER.Collider {
    const body = this.world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
    const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz)
      .setFriction(friction)
      .setRestitution(restitution);
    const collider = this.world.createCollider(desc, body);
    this.staticColliders.push(collider);
    return collider;
  }

  public registerCollisionCallback(colliderHandle: number, cb: (intensity: number) => void): void {
    this.bodyCollisionCallbacks.set(colliderHandle, cb);
  }

  public step(fixedDt = 1 / 60): void {
    this.world.timestep = fixedDt;
    for (const vc of this.world.vehicleControllers) {
      vc.updateVehicle(fixedDt);
    }
    this.world.step(this.eventQueue);

    this.eventQueue.drainCollisionEvents((handle1, handle2, started) => {
      if (!started) return;
      const cb1 = this.bodyCollisionCallbacks.get(handle1);
      const cb2 = this.bodyCollisionCallbacks.get(handle2);
      if (cb1 || cb2) {
        const c1 = this.world.colliders.get(handle1);
        const c2 = this.world.colliders.get(handle2);
        const b1 = c1?.parent();
        const b2 = c2?.parent();
        const v1 = b1 ? b1.linvel() : { x: 0, y: 0, z: 0 };
        const v2 = b2 ? b2.linvel() : { x: 0, y: 0, z: 0 };
        const relSq =
          (v1.x - v2.x) * (v1.x - v2.x) +
          (v1.y - v2.y) * (v1.y - v2.y) +
          (v1.z - v2.z) * (v1.z - v2.z);
        const speed = Math.sqrt(relSq);
        if (speed > 4.5) {
          const intensity = Math.min(1, (speed - 4.5) / 28);
          cb1?.(intensity);
          cb2?.(intensity);
        }
      }
    });
  }

  public dispose(): void {
    this.bodyCollisionCallbacks.clear();
    this.staticColliders = [];
    this.eventQueue.free();
    this.world.free();
  }
}
