import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  scale: number;
  color: THREE.Color;
}

interface SkidSlot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
}

export class EffectsManager {
  private readonly group = new THREE.Group();
  private readonly maxParticles: number;
  private readonly particles: ParticleSlot[] = [];
  private readonly particleMesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();

  // Skid marks pool
  private readonly maxSkids = 120;
  private readonly skids: SkidSlot[] = [];
  private skidCursor = 0;
  private readonly skidGeo: THREE.PlaneGeometry;

  // Rain system
  private rainPoints: THREE.Points | null = null;
  private rainEnabled = false;

  constructor(scene: THREE.Scene, maxParticles = 140) {
    this.maxParticles = maxParticles;
    scene.add(this.group);

    const pGeo = new THREE.DodecahedronGeometry(0.32, 0);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.maxParticles);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

    const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 0.6,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 1,
        color: new THREE.Color(0xd0d7e2)
      });
      this.particleMesh.setMatrixAt(i, zeroMat);
      this.particleMesh.setColorAt(i, new THREE.Color(0xd0d7e2));
    }
    this.group.add(this.particleMesh);

    this.skidGeo = new THREE.PlaneGeometry(0.32, 1.35);
    this.skidGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < this.maxSkids; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x0a0c10,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(this.skidGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.skids.push({ mesh, mat, life: 0 });
    }

    this.initRain();
  }

  private initRain(): void {
    const count = 750;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = Math.random() * 35;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xaedcff,
      size: 0.24,
      transparent: true,
      opacity: 0.55
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.group.add(this.rainPoints);
  }

  public setRainEnabled(enabled: boolean): void {
    this.rainEnabled = enabled;
    if (this.rainPoints) {
      this.rainPoints.visible = enabled;
    }
  }

  public spawnSmoke(x: number, y: number, z: number, colorHex = 0xd6dee8, scale = 1): void {
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.45 + Math.random() * 0.35;
        p.pos.set(
          x + (Math.random() - 0.5) * 0.35,
          y + 0.12,
          z + (Math.random() - 0.5) * 0.35
        );
        p.vel.set((Math.random() - 0.5) * 1.6, 0.9 + Math.random() * 1.1, (Math.random() - 0.5) * 1.6);
        p.scale = scale;
        p.color.setHex(colorHex);
        return;
      }
    }
  }

  public spawnSparkBurst(x: number, y: number, z: number, count = 8): void {
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.life = 0;
        p.maxLife = 0.24 + Math.random() * 0.16;
        p.pos.set(x, y + 0.4, z);
        p.vel.set(
          (Math.random() - 0.5) * 14,
          3 + Math.random() * 6,
          (Math.random() - 0.5) * 14
        );
        p.scale = 0.38;
        p.color.setHex(spawned % 2 === 0 ? 0xffb800 : 0xff5500);
        spawned++;
      }
    }
  }

  public spawnSkidMark(x: number, y: number, z: number, yawRad: number): void {
    const slot = this.skids[this.skidCursor];
    this.skidCursor = (this.skidCursor + 1) % this.maxSkids;
    slot.mesh.position.set(x, y + 0.04, z);
    slot.mesh.rotation.set(0, yawRad, 0);
    slot.mesh.visible = true;
    slot.life = 5.5;
    slot.mat.opacity = 0.5;
  }

  public update(dt: number, cameraPos: THREE.Vector3): void {
    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, this.dummy.matrix);
        continue;
      }
      const ratio = p.life / p.maxLife;
      p.pos.addScaledVector(p.vel, dt);
      const s = p.scale * (0.65 + ratio * 1.6) * (1 - ratio * 0.65);
      this.dummy.position.copy(p.pos);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, this.dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }

    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }

    for (const slot of this.skids) {
      if (!slot.mesh.visible) continue;
      slot.life -= dt;
      if (slot.life <= 0) {
        slot.mesh.visible = false;
        slot.mat.opacity = 0;
      } else {
        slot.mat.opacity = Math.min(0.5, slot.life * 0.14);
      }
    }

    if (this.rainEnabled && this.rainPoints) {
      const posAttr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] -= dt * 36;
        if (arr[i + 1] < 0) {
          arr[i] = cameraPos.x + (Math.random() - 0.5) * 90;
          arr[i + 1] = 32 + Math.random() * 8;
          arr[i + 2] = cameraPos.z + (Math.random() - 0.5) * 90;
        }
      }
      posAttr.needsUpdate = true;
    }
  }

  public clearSkids(): void {
    for (const slot of this.skids) {
      slot.mesh.visible = false;
      slot.life = 0;
    }
  }

  public dispose(): void {
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.skidGeo.dispose();
    for (const s of this.skids) {
      s.mat.dispose();
    }
    if (this.rainPoints) {
      this.rainPoints.geometry.dispose();
      (this.rainPoints.material as THREE.Material).dispose();
    }
    this.group.parent?.remove(this.group);
  }
}
