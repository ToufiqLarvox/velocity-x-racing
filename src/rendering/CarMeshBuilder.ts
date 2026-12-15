import * as THREE from 'three';
import { CarBodyStyle, CarSpec, WheelStyle } from '../types/game';

export interface CarMeshRig {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  wheelMeshes: THREE.Group[]; // [FL, FR, RL, RR]
  frontWheelSteerPivots: THREE.Group[]; // [FL, FR]
  brakeLights: THREE.Mesh[];
  brakeLightMat: THREE.MeshStandardMaterial;
  headLightBeam?: THREE.SpotLight;
  nitroFlames: THREE.Mesh[];
  setPaintColor: (hex: string) => void;
  setBraking: (active: boolean) => void;
  setNitroActive: (active: boolean, timeSec: number) => void;
  setHeadlightsEnabled: (enabled: boolean) => void;
  dispose: () => void;
}

function createWheelMesh(style: WheelStyle, radius = 0.36, width = 0.28): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16181d,
    roughness: 0.85,
    metalness: 0.1
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Rim hub
  const rimMat = new THREE.MeshStandardMaterial({
    color: style === 'mesh' ? 0x2c3340 : 0xcad6e8,
    roughness: 0.28,
    metalness: 0.88
  });
  const hubGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.015, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, rimMat);
  wheelGroup.add(hub);

  const spokeCount =
    style === 'aero' ? 5 : style === 'turbofan' ? 8 : style === 'twinstar' ? 10 : 12;
  const spokeMat = new THREE.MeshStandardMaterial({
    color: style === 'turbofan' ? 0x00f0ff : 0xe8eef5,
    roughness: 0.25,
    metalness: 0.9
  });

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spokeGeo = new THREE.BoxGeometry(width + 0.03, 0.04, radius * 0.95);
    const spoke = new THREE.Mesh(spokeGeo, spokeMat);
    spoke.rotation.x = angle;
    wheelGroup.add(spoke);
  }

  return wheelGroup;
}

function addStyleAero(
  group: THREE.Group,
  style: CarBodyStyle,
  paintMat: THREE.MeshPhysicalMaterial,
  carbonMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial
): void {
  // Cabin / greenhouse
  const cabinHeight = style === 'muscle' ? 0.44 : style === 'hyper' ? 0.36 : 0.4;
  const cabinLen = style === 'muscle' ? 1.85 : 1.75;
  const cabinGeo = new THREE.BoxGeometry(1.48, cabinHeight, cabinLen);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1522,
    roughness: 0.1,
    metalness: 0.4,
    clearcoat: 1.0,
    reflectivity: 0.95
  });
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 0.66, 0.08);
  cabin.castShadow = true;
  group.add(cabin);

  // Roof cap
  const roofGeo = new THREE.BoxGeometry(1.36, 0.06, cabinLen * 0.72);
  const roof = new THREE.Mesh(roofGeo, style === 'hyper' ? carbonMat : paintMat);
  roof.position.set(0, 0.66 + cabinHeight * 0.5 + 0.02, 0.12);
  group.add(roof);

  // Front splitter
  const splitterGeo = new THREE.BoxGeometry(1.98, 0.07, 0.45);
  const splitter = new THREE.Mesh(splitterGeo, carbonMat);
  splitter.position.set(0, 0.16, -2.06);
  group.add(splitter);

  // Side skirts
  const skirtGeo = new THREE.BoxGeometry(2.02, 0.08, 2.35);
  const skirt = new THREE.Mesh(skirtGeo, carbonMat);
  skirt.position.set(0, 0.16, 0);
  group.add(skirt);

  // Accent racing stripe or aero fin
  if (style === 'hyper' || style === 'gt') {
    const finGeo = new THREE.BoxGeometry(0.06, 0.28, 0.95);
    const fin = new THREE.Mesh(finGeo, accentMat);
    fin.position.set(0, 0.85, 0.9);
    group.add(fin);
  } else if (style === 'muscle') {
    const blowerGeo = new THREE.BoxGeometry(0.56, 0.14, 0.8);
    const blower = new THREE.Mesh(blowerGeo, carbonMat);
    blower.position.set(0, 0.58, -1.15);
    group.add(blower);
  }

  // Rear wing
  const wingWidth = style === 'gt' || style === 'hyper' ? 1.98 : style === 'drift' ? 1.92 : 1.78;
  const wingHeight = style === 'gt' ? 0.36 : style === 'hyper' ? 0.32 : 0.24;
  const pylonGeo = new THREE.BoxGeometry(0.07, wingHeight, 0.24);
  const leftPylon = new THREE.Mesh(pylonGeo, carbonMat);
  leftPylon.position.set(-0.58, 0.54 + wingHeight * 0.5, 1.92);
  const rightPylon = leftPylon.clone();
  rightPylon.position.x = 0.58;
  group.add(leftPylon, rightPylon);

  const bladeGeo = new THREE.BoxGeometry(wingWidth, 0.06, 0.34);
  const blade = new THREE.Mesh(bladeGeo, style === 'apex' ? paintMat : carbonMat);
  blade.position.set(0, 0.54 + wingHeight, 1.96);
  blade.rotation.x = 0.12;
  blade.castShadow = true;
  group.add(blade);
}

export function buildCarMesh(
  spec: CarSpec,
  paintHex: string,
  wheelStyle: WheelStyle,
  isGhost = false
): CarMeshRig {
  const root = new THREE.Group();

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paintHex),
    roughness: isGhost ? 0.35 : 0.22,
    metalness: 0.65,
    clearcoat: isGhost ? 0 : 0.9,
    clearcoatRoughness: 0.12,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x171b22,
    roughness: 0.55,
    metalness: 0.35,
    transparent: isGhost,
    opacity: isGhost ? 0.3 : 1
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor),
    emissive: new THREE.Color(spec.accentColor),
    emissiveIntensity: isGhost ? 0.6 : 0.3,
    roughness: 0.3,
    metalness: 0.6,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1
  });

  // Main chassis sculpted box
  const bodyWidth = spec.bodyStyle === 'muscle' ? 2.02 : 1.92;
  const bodyHeight = spec.bodyStyle === 'hyper' ? 0.42 : 0.48;
  const bodyLength = spec.bodyStyle === 'muscle' ? 4.35 : 4.25;
  const bodyGeo = new THREE.BoxGeometry(bodyWidth, bodyHeight, bodyLength);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.position.set(0, 0.38, 0);
  bodyMesh.castShadow = !isGhost;
  bodyMesh.receiveShadow = !isGhost;
  root.add(bodyMesh);

  // Sloped nose hood
  const noseGeo = new THREE.BoxGeometry(bodyWidth * 0.92, 0.24, 1.15);
  const nose = new THREE.Mesh(noseGeo, paintMat);
  nose.position.set(0, 0.36, -1.68);
  nose.rotation.x = 0.16;
  nose.castShadow = !isGhost;
  root.add(nose);

  // Rear diffuser
  const diffGeo = new THREE.BoxGeometry(bodyWidth * 0.92, 0.2, 0.35);
  const diffuser = new THREE.Mesh(diffGeo, carbonMat);
  diffuser.position.set(0, 0.24, 2.04);
  root.add(diffuser);

  addStyleAero(root, spec.bodyStyle, paintMat, carbonMat, accentMat);

  // Headlights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xeafaff,
    emissive: 0x99f6ff,
    emissiveIntensity: 2.2
  });
  const headGeo = new THREE.BoxGeometry(0.42, 0.11, 0.08);
  const headL = new THREE.Mesh(headGeo, headMat);
  headL.position.set(-0.66, 0.38, -2.14);
  const headR = headL.clone();
  headR.position.x = 0.66;
  root.add(headL, headR);

  // Brake lights
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e38,
    emissiveIntensity: 0.7
  });
  const brakeGeo = new THREE.BoxGeometry(0.5, 0.11, 0.08);
  const brakeL = new THREE.Mesh(brakeGeo, brakeLightMat);
  brakeL.position.set(-0.62, 0.45, 2.13);
  const brakeR = brakeL.clone();
  brakeR.position.x = 0.62;
  root.add(brakeL, brakeR);

  // Nitro exhaust flames
  const flameGeo = new THREE.ConeGeometry(0.14, 0.95, 10);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.9
  });
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.42, 0.25, 2.55);
  flameL.visible = false;
  const flameR = flameL.clone();
  flameR.position.x = 0.42;
  flameR.visible = false;
  root.add(flameL, flameR);

  // Optional spotlight for night driving
  let headLightBeam: THREE.SpotLight | undefined;
  if (!isGhost) {
    headLightBeam = new THREE.SpotLight(0xdbf8ff, 0, 58, Math.PI / 4.2, 0.5, 1.2);
    headLightBeam.position.set(0, 0.65, -1.9);
    const target = new THREE.Object3D();
    target.position.set(0, 0.1, -24);
    root.add(target);
    headLightBeam.target = target;
    root.add(headLightBeam);
  }

  // Wheels: FL, FR, RL, RR (forward is -Z)
  const wheelOffsets: Array<[number, number, number, boolean]> = [
    [-0.94, 0.34, -1.35, true],
    [0.94, 0.34, -1.35, true],
    [-0.96, 0.36, 1.32, false],
    [0.96, 0.36, 1.32, false]
  ];

  const wheelMeshes: THREE.Group[] = [];
  const frontWheelSteerPivots: THREE.Group[] = [];

  for (const [wx, wy, wz, isFront] of wheelOffsets) {
    const wheel = createWheelMesh(wheelStyle, isFront ? 0.34 : 0.36, isFront ? 0.26 : 0.3);
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);
      steerPivot.add(wheel);
      root.add(steerPivot);
      frontWheelSteerPivots.push(steerPivot);
    } else {
      wheel.position.set(wx, wy, wz);
      root.add(wheel);
    }
    wheelMeshes.push(wheel);
  }

  return {
    root,
    bodyMesh,
    wheelMeshes,
    frontWheelSteerPivots,
    brakeLights: [brakeL, brakeR],
    brakeLightMat,
    headLightBeam,
    nitroFlames: [flameL, flameR],
    setPaintColor: (hex: string) => {
      paintMat.color.set(hex);
    },
    setBraking: (active: boolean) => {
      brakeLightMat.emissiveIntensity = active ? 3.5 : 0.7;
    },
    setNitroActive: (active: boolean, timeSec: number) => {
      for (const f of [flameL, flameR]) {
        f.visible = active;
        if (active) {
          const pulse = 0.85 + Math.sin(timeSec * 45) * 0.25;
          f.scale.set(1, 1, pulse);
        }
      }
    },
    setHeadlightsEnabled: (enabled: boolean) => {
      if (headLightBeam) {
        headLightBeam.intensity = enabled ? 38 : 0;
      }
      headMat.emissiveIntensity = enabled ? 1.55 : 0.75;
    },
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }
  };
}
