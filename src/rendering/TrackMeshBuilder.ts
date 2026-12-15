import * as THREE from 'three';
import { LightingPreset, TrackSpec } from '../types/game';
import { createTrackTextures, TrackTextureSet } from './ProceduralTextures';
import { TrackSpline } from './TrackSpline';

export interface BuiltTrackEnvironment {
  group: THREE.Group;
  spline: TrackSpline;
  roadMesh: THREE.Mesh;
  barrierMesh: THREE.Mesh;
  textures: TrackTextureSet;
  isNight: boolean;
  dispose: () => void;
}

function buildRibbonGeometry(
  spline: TrackSpline,
  halfWidthInner: number,
  halfWidthOuter: number,
  yOffset: number,
  uvRepeatPerMeter = 0.08
): THREE.BufferGeometry {
  const samples = spline.samples;
  const n = samples.length;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const dist = i === n ? spline.totalLength : s.distance;

    const pL = s.pos.clone().addScaledVector(s.right, halfWidthInner);
    const pR = s.pos.clone().addScaledVector(s.right, halfWidthOuter);
    pL.y += yOffset;
    pR.y += yOffset;

    positions.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, dist * uvRepeatPerMeter, 1, dist * uvRepeatPerMeter);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    // Counter-clockwise winding facing +Y upward
    indices.push(a, b, c, b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWallBandGeometry(
  spline: TrackSpline,
  lateralPos: number,
  height: number,
  flipFacing: boolean
): THREE.BufferGeometry {
  const samples = spline.samples;
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const dist = i === n ? spline.totalLength : s.distance;
    const base = s.pos.clone().addScaledVector(s.right, lateralPos);
    positions.push(base.x, base.y - 0.5, base.z);
    positions.push(base.x, base.y + height, base.z);
    uvs.push(dist * 0.1, 0, dist * 0.1, 1);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = (i + 1) * 2;
    const d = (i + 1) * 2 + 1;
    if (flipFacing) {
      indices.push(a, b, c, b, d, c);
    } else {
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function mergeBufferGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.getAttribute('position').count;
    totalIndices += g.getIndex()!.count;
  }

  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  const idx = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pAttr = g.getAttribute('position') as THREE.BufferAttribute;
    const nAttr = g.getAttribute('normal') as THREE.BufferAttribute;
    const uAttr = g.getAttribute('uv') as THREE.BufferAttribute;
    const gIdx = g.getIndex()!;

    pos.set(pAttr.array as Float32Array, vOffset * 3);
    norm.set(nAttr.array as Float32Array, vOffset * 3);
    uv.set(uAttr.array as Float32Array, vOffset * 2);

    for (let j = 0; j < gIdx.count; j++) {
      idx[iOffset + j] = gIdx.getX(j) + vOffset;
    }

    vOffset += pAttr.count;
    iOffset += gIdx.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  merged.setIndex(new THREE.BufferAttribute(idx, 1));
  return merged;
}

export function applyEnvironmentLighting(
  scene: THREE.Scene,
  sun: THREE.DirectionalLight,
  hemi: THREE.HemisphereLight,
  env: TrackSpec['environment'],
  lighting: LightingPreset
): void {
  const isNight = lighting === 'night';

  if (env === 'city') {
    if (isNight) {
      scene.background = new THREE.Color(0x070a12);
      scene.fog = new THREE.FogExp2(0x090e1a, 0.0028);
      sun.color.setHex(0x8bb8ff);
      sun.intensity = 1.15;
      hemi.color.setHex(0x28569c);
      hemi.groundColor.setHex(0x10131e);
      hemi.intensity = 0.85;
    } else {
      scene.background = new THREE.Color(0x6e98c9);
      scene.fog = new THREE.FogExp2(0x7ba4d1, 0.0018);
      sun.color.setHex(0xfff4e0);
      sun.intensity = 2.0;
      hemi.color.setHex(0x9fd0ff);
      hemi.groundColor.setHex(0x262c38);
      hemi.intensity = 1.05;
    }
    return;
  }

  if (env === 'mountain') {
    if (isNight) {
      scene.background = new THREE.Color(0x09111f);
      scene.fog = new THREE.FogExp2(0x0b1526, 0.0026);
      sun.color.setHex(0x9fc4ff);
      sun.intensity = 1.05;
      hemi.color.setHex(0x3a5d8a);
      hemi.groundColor.setHex(0x131a18);
      hemi.intensity = 0.85;
    } else {
      scene.background = new THREE.Color(0x7fb4e6);
      scene.fog = new THREE.FogExp2(0x9ec6e8, 0.0017);
      sun.color.setHex(0xfff7e6);
      sun.intensity = 2.2;
      hemi.color.setHex(0xbbe0ff);
      hemi.groundColor.setHex(0x2d3f2e);
      hemi.intensity = 1.0;
    }
    return;
  }

  if (env === 'desert') {
    if (isNight) {
      scene.background = new THREE.Color(0x120f1a);
      scene.fog = new THREE.FogExp2(0x171322, 0.0024);
      sun.color.setHex(0xb9b0ff);
      sun.intensity = 1.0;
      hemi.color.setHex(0x4b4270);
      hemi.groundColor.setHex(0x241914);
      hemi.intensity = 0.85;
    } else {
      scene.background = new THREE.Color(0xe6b584);
      scene.fog = new THREE.FogExp2(0xe0ad79, 0.0019);
      sun.color.setHex(0xffe1b0);
      sun.intensity = 2.4;
      hemi.color.setHex(0xffe2be);
      hemi.groundColor.setHex(0x6e472b);
      hemi.intensity = 1.1;
    }
    return;
  }

  // coastal
  if (isNight) {
    scene.background = new THREE.Color(0x081321);
    scene.fog = new THREE.FogExp2(0x0a182b, 0.0024);
    sun.color.setHex(0x97ccff);
    sun.intensity = 1.1;
    hemi.color.setHex(0x2b5c8f);
    hemi.groundColor.setHex(0x0d1b26);
    hemi.intensity = 0.9;
  } else {
    scene.background = new THREE.Color(0x6ec3f4);
    scene.fog = new THREE.FogExp2(0x96d5f7, 0.0014);
    sun.color.setHex(0xfff5db);
    sun.intensity = 2.3;
    hemi.color.setHex(0xbde8ff);
    hemi.groundColor.setHex(0x2d5366);
    hemi.intensity = 1.1;
  }
}

function addSkyDome(
  group: THREE.Group,
  env: TrackSpec['environment'],
  isNight: boolean
): void {
  const topColor = isNight
    ? new THREE.Color(0x050914)
    : env === 'desert'
    ? new THREE.Color(0x3a6fa8)
    : env === 'coastal'
    ? new THREE.Color(0x1f78c8)
    : new THREE.Color(0x2e6cb5);

  const horizonColor = isNight
    ? new THREE.Color(env === 'city' ? 0x102846 : 0x0f1a2e)
    : env === 'desert'
    ? new THREE.Color(0xf4bc82)
    : env === 'coastal'
    ? new THREE.Color(0x9ce0ff)
    : new THREE.Color(0x9ac8eb);

  const skyGeo = new THREE.SphereGeometry(1100, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: topColor },
      horizonColor: { value: horizonColor }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        float t = pow(max(0.0, h), 0.55);
        gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
      }
    `
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.position.set(160, 0, -20);
  group.add(skyMesh);
}

function addInstancedProps(
  group: THREE.Group,
  spline: TrackSpline,
  spec: TrackSpec,
  textures: TrackTextureSet,
  isNight: boolean
): void {
  const halfClear = spec.roadWidth * 0.5 + spec.shoulderWidth + 3.5;

  // Helper to check if point is far enough from all track centerline samples
  const isClearOfTrack = (x: number, z: number, minDist = halfClear): boolean => {
    const minSq = minDist * minDist;
    for (let i = 0; i < spline.samples.length; i += 3) {
      const p = spline.samples[i].pos;
      const dx = x - p.x;
      const dz = z - p.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  const dummy = new THREE.Object3D();

  // Roadside guardrail posts & streetlights along all tracks
  const postCount = 140;
  const postGeo = new THREE.BoxGeometry(0.28, 1.5, 0.28);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x8e9aab, metalness: 0.7, roughness: 0.35 });
  const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const wallX = spec.roadWidth * 0.5 + spec.shoulderWidth + 0.5;
  let postIdx = 0;
  for (let i = 0; i < spline.samples.length && postIdx < postCount - 1; i += 6) {
    const s = spline.samples[i];
    const yaw = Math.atan2(s.tangent.x, s.tangent.z);
    for (const side of [-1, 1]) {
      dummy.position.copy(s.pos).addScaledVector(s.right, side * wallX);
      dummy.position.y += 0.75;
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(postIdx++, dummy.matrix);
    }
  }
  posts.count = postIdx;
  posts.instanceMatrix.needsUpdate = true;
  group.add(posts);

  // Streetlights on City and Coastal tracks
  if (spec.environment === 'city' || spec.environment === 'coastal') {
    const lampCount = 56;
    const poleGeo = new THREE.BoxGeometry(0.28, 7.2, 0.28);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x263142, metalness: 0.75, roughness: 0.35 });
    const poles = new THREE.InstancedMesh(poleGeo, poleMat, lampCount);
    const headGeo = new THREE.BoxGeometry(1.5, 0.22, 0.48);
    const headMat = new THREE.MeshStandardMaterial({
      color: spec.environment === 'city' ? 0x00f0ff : 0xfff0c8,
      emissive: spec.environment === 'city' ? 0x00e5ff : 0xffe099,
      emissiveIntensity: isNight ? 1.8 : 0.45
    });
    const heads = new THREE.InstancedMesh(headGeo, headMat, lampCount);

    let lIdx = 0;
    for (let i = 8; i < spline.samples.length && lIdx < lampCount; i += 8) {
      const s = spline.samples[i];
      const side = lIdx % 2 === 0 ? 1 : -1;
      const yaw = Math.atan2(s.tangent.x, s.tangent.z);
      const px = s.pos.x + s.right.x * side * (wallX + 0.55);
      const pz = s.pos.z + s.right.z * side * (wallX + 0.55);

      dummy.position.set(px, s.pos.y + 3.6, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(lIdx, dummy.matrix);

      dummy.position.set(
        px - s.right.x * side * 0.65,
        s.pos.y + 7.15,
        pz - s.right.z * side * 0.65
      );
      dummy.updateMatrix();
      heads.setMatrixAt(lIdx, dummy.matrix);
      lIdx++;
    }
    poles.count = lIdx;
    heads.count = lIdx;
    poles.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    group.add(poles, heads);
  }

  // Bridge support piers for elevated bridge segments
  const pierGeo = new THREE.BoxGeometry(2.4, 16, 2.4);
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.85, metalness: 0.2 });
  const piers = new THREE.InstancedMesh(pierGeo, pierMat, 40);
  let pierIdx = 0;
  for (let i = 0; i < spline.samples.length && pierIdx < 40; i += 10) {
    const s = spline.samples[i];
    if (!s.isBridge) continue;
    dummy.position.set(s.pos.x, s.pos.y - 8.2, s.pos.z);
    dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    piers.setMatrixAt(pierIdx++, dummy.matrix);
  }
  if (pierIdx > 0) {
    piers.count = pierIdx;
    piers.instanceMatrix.needsUpdate = true;
    group.add(piers);
  } else {
    pierGeo.dispose();
    pierMat.dispose();
  }

  if (spec.environment === 'city') {
    const count = 90;
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const bMat = new THREE.MeshStandardMaterial({
      map: textures.buildingMap,
      color: isNight ? 0xb4d6ff : 0x90a4bd,
      roughness: 0.42,
      metalness: 0.55,
      emissive: isNight ? 0x102840 : 0x000000,
      emissiveMap: textures.buildingMap,
      emissiveIntensity: isNight ? 0.85 : 0
    });
    const inst = new THREE.InstancedMesh(bGeo, bMat, count);

    const stripeGeo = new THREE.BoxGeometry(1.02, 0.08, 1.02);
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00e5ff,
      emissiveIntensity: isNight ? 2.2 : 0.4
    });
    const stripeInst = new THREE.InstancedMesh(stripeGeo, stripeMat, count);

    let placed = 0;
    for (let i = 0; i < spline.samples.length && placed < count; i += 4) {
      const s = spline.samples[i];
      const side = placed % 2 === 0 ? 1 : -1;
      const offset = halfClear + 10 + (placed % 4) * 7;
      const px = s.pos.x + s.right.x * side * offset;
      const pz = s.pos.z + s.right.z * side * offset;
      if (!isClearOfTrack(px, pz, halfClear + 4)) continue;

      const w = 10 + ((placed * 7) % 10);
      const d = 10 + ((placed * 11) % 10);
      const h = 24 + ((placed * 17) % 58);

      dummy.position.set(px, s.pos.y + h * 0.5 - 4, pz);
      dummy.scale.set(w, h, d);
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.updateMatrix();
      inst.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(px, s.pos.y + h - 6, pz);
      dummy.scale.set(w, 1.2, d);
      dummy.updateMatrix();
      stripeInst.setMatrixAt(placed, dummy.matrix);
      stripeInst.setColorAt(placed, new THREE.Color(placed % 3 === 0 ? 0xff2a4b : 0x00f0ff));
      placed++;
    }
    inst.count = placed;
    stripeInst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    stripeInst.instanceMatrix.needsUpdate = true;
    if (stripeInst.instanceColor) stripeInst.instanceColor.needsUpdate = true;
    group.add(inst, stripeInst);

    // Neon track gantries instanced (2 draw calls total instead of 40)
    const gantryIndices: number[] = [];
    for (let i = 28; i < spline.samples.length - 15; i += 42) {
      gantryIndices.push(i);
    }
    if (gantryIndices.length > 0) {
      const span = spec.roadWidth + spec.shoulderWidth * 2;
      const archMat = new THREE.MeshStandardMaterial({
        color: 0x1b2333,
        metalness: 0.7,
        roughness: 0.3
      });
      const glowMat = new THREE.MeshStandardMaterial({
        color: 0x00f0ff,
        emissive: 0x00f0ff,
        emissiveIntensity: isNight ? 2.2 : 0.7
      });
      const colInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.8, 8.5, 0.8),
        archMat,
        gantryIndices.length * 2
      );
      const barInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(span + 1, 0.75, 0.9),
        archMat,
        gantryIndices.length
      );
      const lightInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(span * 0.82, 0.22, 1.05),
        glowMat,
        gantryIndices.length
      );

      gantryIndices.forEach((sampleIdx, gi) => {
        const s = spline.samples[sampleIdx];
        const yaw = Math.atan2(s.tangent.x, s.tangent.z);

        for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
          const sign = sideIdx === 0 ? -1 : 1;
          dummy.position.copy(s.pos).addScaledVector(s.right, sign * span * 0.5);
          dummy.position.y += 4.25;
          dummy.rotation.set(0, yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          colInst.setMatrixAt(gi * 2 + sideIdx, dummy.matrix);
        }

        dummy.position.set(s.pos.x, s.pos.y + 8.4, s.pos.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.updateMatrix();
        barInst.setMatrixAt(gi, dummy.matrix);

        dummy.position.set(s.pos.x, s.pos.y + 8.05, s.pos.z);
        dummy.updateMatrix();
        lightInst.setMatrixAt(gi, dummy.matrix);
      });
      colInst.instanceMatrix.needsUpdate = true;
      barInst.instanceMatrix.needsUpdate = true;
      lightInst.instanceMatrix.needsUpdate = true;
      group.add(colInst, barInst, lightInst);
    }
  } else if (spec.environment === 'mountain') {
    // Pine trees
    const treeCount = 140;
    const coneGeo = new THREE.ConeGeometry(2.6, 8.5, 7);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x1e4d32, roughness: 0.9 });
    const trees = new THREE.InstancedMesh(coneGeo, coneMat, treeCount);
    const trunkGeo = new THREE.CylinderGeometry(0.45, 0.6, 2.6, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.95 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);

    let placed = 0;
    for (let i = 0; i < spline.samples.length && placed < treeCount; i += 2) {
      const s = spline.samples[i];
      if (s.isTunnel) continue;
      const side = placed % 2 === 0 ? 1 : -1;
      const offset = halfClear + 4 + ((placed * 13) % 28);
      const px = s.pos.x + s.right.x * side * offset;
      const pz = s.pos.z + s.right.z * side * offset;
      if (!isClearOfTrack(px, pz, halfClear + 2)) continue;

      const scale = 0.8 + ((placed * 7) % 10) * 0.08;
      dummy.position.set(px, s.pos.y + 4.8 * scale - 0.5, pz);
      dummy.scale.set(scale, scale, scale);
      dummy.rotation.set(0, placed * 0.5, 0);
      dummy.updateMatrix();
      trees.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(px, s.pos.y + 0.8 * scale, pz);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trees.count = placed;
    trunks.count = placed;
    trees.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    group.add(trees, trunks);

    // Mountain peaks
    const peakCount = 34;
    const peakGeo = new THREE.ConeGeometry(26, 62, 6);
    const peakMat = new THREE.MeshStandardMaterial({ color: 0x4d5663, roughness: 0.92, flatShading: true });
    const peaks = new THREE.InstancedMesh(peakGeo, peakMat, peakCount);
    let pPlaced = 0;
    for (let i = 0; i < spline.samples.length && pPlaced < peakCount; i += 11) {
      const s = spline.samples[i];
      const side = pPlaced % 2 === 0 ? 1 : -1;
      const px = s.pos.x + s.right.x * side * 62;
      const pz = s.pos.z + s.right.z * side * 62;
      if (!isClearOfTrack(px, pz, 40)) continue;
      const sc = 0.8 + (pPlaced % 4) * 0.35;
      dummy.position.set(px, s.pos.y + 22 * sc - 10, pz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, pPlaced * 1.1, 0);
      dummy.updateMatrix();
      peaks.setMatrixAt(pPlaced, dummy.matrix);
      pPlaced++;
    }
    peaks.count = pPlaced;
    peaks.instanceMatrix.needsUpdate = true;
    group.add(peaks);

    // Illuminated mountain tunnel arches instanced (2 draw calls total)
    const tunnelSamples = spline.samples.filter((s, idx) => idx % 2 === 0 && s.isTunnel);
    if (tunnelSamples.length > 0) {
      const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x2e343d, roughness: 0.9, side: THREE.DoubleSide });
      const stripMat = new THREE.MeshStandardMaterial({
        color: 0xffb800,
        emissive: 0xffa000,
        emissiveIntensity: 1.8
      });
      const archInst = new THREE.InstancedMesh(
        new THREE.TorusGeometry(spec.roadWidth * 0.62, 1.4, 6, 12, Math.PI),
        tunnelMat,
        tunnelSamples.length
      );
      const lightSamples = tunnelSamples.filter((_, idx) => idx % 3 === 0);
      const stripInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(3.2, 0.2, 0.5),
        stripMat,
        Math.max(1, lightSamples.length)
      );

      tunnelSamples.forEach((s, idx) => {
        dummy.position.copy(s.pos);
        dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        archInst.setMatrixAt(idx, dummy.matrix);
      });
      lightSamples.forEach((s, idx) => {
        dummy.position.set(s.pos.x, s.pos.y + spec.roadWidth * 0.56, s.pos.z);
        dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        stripInst.setMatrixAt(idx, dummy.matrix);
      });
      archInst.instanceMatrix.needsUpdate = true;
      stripInst.count = lightSamples.length;
      stripInst.instanceMatrix.needsUpdate = true;
      group.add(archInst, stripInst);
    }
  } else if (spec.environment === 'desert') {
    // Red-rock mesas & boulders
    const rockCount = 70;
    const rockGeo = new THREE.CylinderGeometry(7, 13, 22, 7);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xa65336, roughness: 0.92, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);

    const cactiCount = 90;
    const cactiGeo = new THREE.CylinderGeometry(0.45, 0.55, 5.2, 7);
    const cactiMat = new THREE.MeshStandardMaterial({ color: 0x3b6e3c, roughness: 0.85 });
    const cacti = new THREE.InstancedMesh(cactiGeo, cactiMat, cactiCount);

    let rPlaced = 0;
    let cPlaced = 0;
    for (let i = 0; i < spline.samples.length; i += 4) {
      const s = spline.samples[i];
      const side = (i / 4) % 2 === 0 ? 1 : -1;
      if (rPlaced < rockCount && i % 8 === 0) {
        const px = s.pos.x + s.right.x * side * (halfClear + 22 + (rPlaced % 3) * 14);
        const pz = s.pos.z + s.right.z * side * (halfClear + 22 + (rPlaced % 3) * 14);
        if (isClearOfTrack(px, pz, halfClear + 10)) {
          const sc = 0.7 + (rPlaced % 5) * 0.28;
          dummy.position.set(px, s.pos.y + 8 * sc - 4, pz);
          dummy.scale.set(sc * 1.2, sc, sc);
          dummy.rotation.set(0, rPlaced * 0.8, 0);
          dummy.updateMatrix();
          rocks.setMatrixAt(rPlaced, dummy.matrix);
          rPlaced++;
        }
      }
      if (cPlaced < cactiCount) {
        const px = s.pos.x + s.right.x * -side * (halfClear + 3 + (cPlaced % 14));
        const pz = s.pos.z + s.right.z * -side * (halfClear + 3 + (cPlaced % 14));
        if (isClearOfTrack(px, pz, halfClear + 1.5)) {
          dummy.position.set(px, s.pos.y + 2.2, pz);
          dummy.scale.set(1, 0.8 + (cPlaced % 4) * 0.2, 1);
          dummy.rotation.set(0, cPlaced, 0);
          dummy.updateMatrix();
          cacti.setMatrixAt(cPlaced, dummy.matrix);
          cPlaced++;
        }
      }
    }
    rocks.count = rPlaced;
    cacti.count = cPlaced;
    rocks.instanceMatrix.needsUpdate = true;
    cacti.instanceMatrix.needsUpdate = true;
    group.add(rocks, cacti);
  } else {
    // Coastal Highway: ocean plane + palm trees + bridge pylons
    const oceanGeo = new THREE.PlaneGeometry(2400, 2400);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x072138 : 0x0c7ab8,
      roughness: 0.22,
      metalness: 0.55
    });
    const ocean = new THREE.Mesh(oceanGeo, oceanMat);
    ocean.position.set(160, -3.5, -20);
    group.add(ocean);

    // Coastal sandy terrain strips under non-bridge sections clear of guardrails
    const sandGeo = new THREE.CylinderGeometry(4.5, 6.5, 4.8, 8);
    const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c296, roughness: 0.95 });
    const sandIslands = new THREE.InstancedMesh(sandGeo, sandMat, 85);

    const palmCount = 85;
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.5, 8.5, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e37, roughness: 0.9 });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmCount);
    const crownGeo = new THREE.ConeGeometry(3.5, 2.2, 6);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x2a8040, roughness: 0.8 });
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, palmCount);

    let pPlaced = 0;
    for (let i = 0; i < spline.samples.length && pPlaced < palmCount; i += 4) {
      const s = spline.samples[i];
      if (s.isBridge) continue;
      const side = pPlaced % 2 === 0 ? 1 : -1;
      const px = s.pos.x + s.right.x * side * (halfClear + 10 + (pPlaced % 8));
      const pz = s.pos.z + s.right.z * side * (halfClear + 10 + (pPlaced % 8));
      if (!isClearOfTrack(px, pz, halfClear + 7.5)) continue;

      dummy.position.set(px, -2.2, pz);
      dummy.scale.set(1, 1, 1);
      dummy.rotation.set(0, pPlaced * 0.7, 0);
      dummy.updateMatrix();
      sandIslands.setMatrixAt(pPlaced, dummy.matrix);

      dummy.position.set(px, 4.2, pz);
      dummy.rotation.set(0.06, pPlaced, 0);
      dummy.updateMatrix();
      trunks.setMatrixAt(pPlaced, dummy.matrix);

      dummy.position.set(px, 8.5, pz);
      dummy.updateMatrix();
      crowns.setMatrixAt(pPlaced, dummy.matrix);
      pPlaced++;
    }
    sandIslands.count = pPlaced;
    trunks.count = pPlaced;
    crowns.count = pPlaced;
    sandIslands.instanceMatrix.needsUpdate = true;
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    group.add(sandIslands, trunks, crowns);

    // Bridge suspension towers on bridge sections
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xd9e4f0, metalness: 0.5, roughness: 0.35 });
    for (let i = 0; i < spline.samples.length; i += 24) {
      const s = spline.samples[i];
      if (!s.isBridge) continue;
      const span = spec.roadWidth + spec.shoulderWidth * 2 + 1;
      const tower = new THREE.Group();
      tower.position.copy(s.pos);
      tower.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      const pL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 22, 1.4), pylonMat);
      pL.position.set(-span * 0.5, 4, 0);
      const pR = pL.clone();
      pR.position.x = span * 0.5;
      const top = new THREE.Mesh(new THREE.BoxGeometry(span + 1.5, 1.2, 1.4), pylonMat);
      top.position.set(0, 14.5, 0);
      tower.add(pL, pR, top);
      group.add(tower);
    }
  }
}

export function buildTrackEnvironment(
  spec: TrackSpec,
  lighting: LightingPreset
): BuiltTrackEnvironment {
  const group = new THREE.Group();
  const spline = new TrackSpline(spec);
  const textures = createTrackTextures(spec.environment);
  const isNight = lighting === 'night';

  const halfRoad = spec.roadWidth * 0.5;
  const halfTotal = halfRoad + spec.shoulderWidth;

  // 1. Road ribbon
  const roadGeo = buildRibbonGeometry(spline, -halfRoad, halfRoad, 0.02, 0.06);
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.asphaltMap,
    roughnessMap: textures.asphaltRoughness,
    roughness: spec.environment === 'city' ? 0.55 : 0.82,
    metalness: spec.environment === 'city' ? 0.18 : 0.06
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // 2. Curb/shoulder ribbons
  const leftCurbGeo = buildRibbonGeometry(spline, -halfTotal, -halfRoad, 0.03, 0.15);
  const rightCurbGeo = buildRibbonGeometry(spline, halfRoad, halfTotal, 0.03, 0.15);
  const curbGeo = mergeBufferGeometries([leftCurbGeo, rightCurbGeo]);
  const curbMat = new THREE.MeshStandardMaterial({
    map: textures.curbMap,
    roughness: 0.75,
    metalness: 0.1
  });
  const curbMesh = new THREE.Mesh(curbGeo, curbMat);
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  // 3. Outer safety barriers (tall enough to prevent climbing/tunneling)
  const wallOffset = halfTotal + 0.35;
  const leftWallGeo = buildWallBandGeometry(spline, -wallOffset, 2.6, false);
  const rightWallGeo = buildWallBandGeometry(spline, wallOffset, 2.6, true);
  const barrierGeo = mergeBufferGeometries([leftWallGeo, rightWallGeo]);
  const barrierMat = new THREE.MeshStandardMaterial({
    color: spec.environment === 'city' ? 0x162238 : 0x5f6b7a,
    emissive: spec.environment === 'city' && isNight ? 0x003a52 : 0x000000,
    roughness: 0.45,
    metalness: 0.5,
    side: THREE.DoubleSide
  });
  const barrierMesh = new THREE.Mesh(barrierGeo, barrierMat);
  barrierMesh.castShadow = true;
  barrierMesh.receiveShadow = true;
  group.add(barrierMesh);

  // 4. Ground plane beneath track (non-coastal or dry desert/grassland base)
  const groundColor =
    spec.environment === 'city'
      ? 0x0a0d14
      : spec.environment === 'desert'
      ? 0xc47e4e
      : spec.environment === 'mountain'
      ? 0x263829
      : 0xc9b38c;
  const groundGeo = new THREE.PlaneGeometry(2400, 2400);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: 0.96,
    metalness: 0.04
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.set(160, spec.environment === 'coastal' ? -5.0 : -0.65, -20);
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // 5. Start / Finish checkered strip & overhead Velocity X gantry
  const startSample = spline.samples[0];
  const startAngle = Math.atan2(startSample.tangent.x, startSample.tangent.z);

  const finishStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.roadWidth, 4.2),
    new THREE.MeshBasicMaterial({ map: textures.finishMap })
  );
  finishStrip.rotation.order = 'YXZ';
  finishStrip.rotation.y = startAngle;
  finishStrip.rotation.x = -Math.PI / 2;
  finishStrip.position.set(startSample.pos.x, startSample.pos.y + 0.05, startSample.pos.z);
  group.add(finishStrip);

  const gantryGroup = new THREE.Group();
  gantryGroup.position.copy(startSample.pos);
  gantryGroup.rotation.y = startAngle;
  const gantrySpan = spec.roadWidth + spec.shoulderWidth * 2;
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1a202c, metalness: 0.75, roughness: 0.3 });
  const postL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 9.2, 1.0), postMat);
  postL.position.set(-gantrySpan * 0.5, 4.6, 0);
  const postR = postL.clone();
  postR.position.x = gantrySpan * 0.5;
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(gantrySpan + 1.2, 2.0, 1.2),
    new THREE.MeshStandardMaterial({
      map: textures.bannerMap,
      emissiveMap: textures.bannerMap,
      emissive: 0xffffff,
      emissiveIntensity: isNight ? 0.85 : 0.35
    })
  );
  banner.position.set(0, 8.6, 0);
  const redStrip = new THREE.Mesh(
    new THREE.BoxGeometry(gantrySpan * 0.9, 0.28, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xff2a4b, emissive: 0xff2a4b, emissiveIntensity: 1.5 })
  );
  redStrip.position.set(0, 7.55, 0);
  gantryGroup.add(postL, postR, banner, redStrip);
  group.add(gantryGroup);

  // 6. Subtle checkpoint side beacons (single InstancedMesh draw call)
  const cpCount = Math.max(0, spline.checkpoints.length - 1);
  if (cpCount > 0) {
    const beaconGeo = new THREE.BoxGeometry(0.45, 3.2, 0.45);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: isNight ? 1.6 : 0.6
    });
    const beacons = new THREE.InstancedMesh(beaconGeo, beaconMat, cpCount * 2);
    const dummy = new THREE.Object3D();
    for (let c = 1; c < spline.checkpoints.length; c++) {
      const cp = spline.checkpoints[c];
      const cpAngle = Math.atan2(cp.tangent.x, cp.tangent.z);
      const baseIdx = (c - 1) * 2;
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const sign = sideIdx === 0 ? -1 : 1;
        dummy.position.copy(cp.pos).addScaledVector(cp.right, sign * (halfRoad + 1.2));
        dummy.position.y += 1.6;
        dummy.rotation.set(0, cpAngle, 0);
        dummy.updateMatrix();
        beacons.setMatrixAt(baseIdx + sideIdx, dummy.matrix);
      }
    }
    beacons.instanceMatrix.needsUpdate = true;
    group.add(beacons);
  }

  // 7. Gradient sky dome + Environment-specific instanced scenery
  addSkyDome(group, spec.environment, isNight);
  addInstancedProps(group, spline, spec, textures, isNight);

  return {
    group,
    spline,
    roadMesh,
    barrierMesh,
    textures,
    isNight,
    dispose: () => {
      textures.dispose();
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      group.parent?.remove(group);
    }
  };
}
