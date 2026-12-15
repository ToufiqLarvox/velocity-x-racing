import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CarBodyStyle, CarSpec, WheelStyle } from '../types/game';

export interface CarMeshRig {
  root: THREE.Group;
  bodyMesh: THREE.Mesh;
  wheelMeshes: THREE.Group[]; // [FL, FR, RL, RR]
  frontWheelSteerPivots: THREE.Group[]; // [FL, FR]
  wheelBasePositions: [number, number, number][]; // [x, y, z]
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

function createWheelMesh(style: WheelStyle, radius = 0.36, width = 0.28, accentHex = '#FF2A4B'): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire tread + rounded shoulder
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    roughness: 0.82,
    metalness: 0.12
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Alloy lip ring
  const lipGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.01, 20);
  lipGeo.rotateZ(Math.PI / 2);
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0x242a35,
    roughness: 0.35,
    metalness: 0.85
  });
  wheelGroup.add(new THREE.Mesh(lipGeo, lipMat));

  // Inner brake disc + caliper
  const discGeo = new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width * 0.35, 16);
  discGeo.rotateZ(Math.PI / 2);
  const discMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.4, metalness: 0.9 });
  wheelGroup.add(new THREE.Mesh(discGeo, discMat));

  const caliperGeo = new THREE.BoxGeometry(width * 0.52, radius * 0.34, radius * 0.24);
  const caliperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.35,
    metalness: 0.5
  });
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(0, radius * 0.26, radius * 0.22);
  wheelGroup.add(caliper);

  // Center cap + lip + spokes merged into a single draw call
  const rimParts: THREE.BufferGeometry[] = [];
  const hubGeo = new THREE.CylinderGeometry(radius * 0.2, radius * 0.2, width + 0.035, 14);
  hubGeo.rotateZ(Math.PI / 2);
  rimParts.push(hubGeo);

  const spokeCount =
    style === 'aero' ? 5 : style === 'turbofan' ? 8 : style === 'twinstar' ? 10 : 12;
  const spokeWidth = style === 'turbofan' ? 0.065 : 0.036;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spokeGeo = new THREE.BoxGeometry(width + 0.025, spokeWidth, radius * 1.18);
    spokeGeo.rotateX(angle);
    rimParts.push(spokeGeo);
  }

  const mergedRimGeo = mergeGeometries(rimParts, false);
  rimParts.forEach((g) => g.dispose());

  const spokeMat = new THREE.MeshStandardMaterial({
    color: style === 'turbofan' ? 0x00e5ff : style === 'mesh' ? 0xbcc6d4 : 0xeff4fa,
    roughness: 0.22,
    metalness: 0.92
  });
  if (mergedRimGeo) {
    wheelGroup.add(new THREE.Mesh(mergedRimGeo, spokeMat));
  }

  return wheelGroup;
}

function createExtrudedBodyGeometry(style: CarBodyStyle): THREE.BufferGeometry {
  // Side profile in 2D: X maps to Z (+front/-rear before rotation), Y maps to height
  // We trace from front bumper (-2.18) over hood, cabin, rear deck, to rear diffuser (+2.15)
  const shape = new THREE.Shape();
  const noseH = style === 'muscle' ? 0.44 : style === 'hyper' ? 0.3 : 0.35;
  const roofH = style === 'muscle' ? 0.98 : style === 'hyper' ? 0.88 : 0.94;
  const deckH = style === 'muscle' ? 0.64 : style === 'hyper' ? 0.56 : 0.6;

  shape.moveTo(-2.18, 0.17);
  shape.lineTo(-2.22, noseH * 0.68);
  shape.lineTo(-1.95, noseH);
  shape.lineTo(-1.05, noseH + 0.14);
  shape.lineTo(-0.35, roofH);
  shape.lineTo(0.68, roofH - 0.03);
  shape.lineTo(1.52, deckH + 0.04);
  shape.lineTo(2.12, deckH);
  shape.lineTo(2.16, 0.24);
  shape.lineTo(1.88, 0.17);
  shape.closePath();

  const bodyWidth = style === 'muscle' ? 1.88 : 1.78;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: bodyWidth,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 8
  });

  // Center extrusion along Z, then rotate Y -90 deg so profile's -X becomes -Z (forward)
  geo.translate(0, 0, -bodyWidth * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function addStyleAero(
  group: THREE.Group,
  style: CarBodyStyle,
  paintMat: THREE.MeshPhysicalMaterial,
  carbonMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshStandardMaterial
): void {
  // Tinted panoramic glass canopy sitting flush over sculpted body
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    reflectivity: 0.98
  });

  const canopyGeo = new THREE.BoxGeometry(1.42, 0.32, 1.72);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, style === 'hyper' ? 0.72 : 0.76, 0.05);
  group.add(canopy);

  // Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.24, 0.09, 0.14);
  const mirL = new THREE.Mesh(mirrorGeo, carbonMat);
  mirL.position.set(-0.98, 0.64, -0.52);
  const mirR = mirL.clone();
  mirR.position.x = 0.98;
  group.add(mirL, mirR);

  // Front carbon splitter & rear diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.07, 0.44), carbonMat);
  splitter.position.set(0, 0.14, -2.08);
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.08, 2.3), carbonMat);
  skirt.position.set(0, 0.15, 0);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.32), carbonMat);
  diffuser.position.set(0, 0.22, 2.06);
  group.add(splitter, skirt, diffuser);

  // Front grille intake
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.1), carbonMat);
  grille.position.set(0, 0.26, -2.23);
  group.add(grille);

  // Dual metallic exhaust tips
  const exGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.2, 12);
  exGeo.rotateX(Math.PI / 2);
  const exMat = new THREE.MeshStandardMaterial({ color: 0xc5d0de, metalness: 0.95, roughness: 0.2 });
  const exL = new THREE.Mesh(exGeo, exMat);
  exL.position.set(-0.42, 0.24, 2.16);
  const exR = exL.clone();
  exR.position.x = 0.42;
  group.add(exL, exR);

  // Style-specific aero accents
  if (style === 'hyper' || style === 'gt') {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.95), accentMat);
    fin.position.set(0, 0.88, 0.85);
    group.add(fin);
  } else if (style === 'muscle') {
    const blower = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.86), carbonMat);
    blower.position.set(0, 0.62, -1.2);
    group.add(blower);
  } else if (style === 'drift') {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.05, 0.65), carbonMat);
    louver.position.set(0, 0.78, 1.05);
    group.add(louver);
  }

  // Sculpted Rear Wing
  const wingWidth = style === 'gt' || style === 'hyper' ? 1.98 : style === 'drift' ? 1.92 : 1.78;
  const wingHeight = style === 'gt' ? 0.38 : style === 'hyper' ? 0.34 : 0.26;
  const pylonGeo = new THREE.BoxGeometry(0.06, wingHeight, 0.24);
  const leftPylon = new THREE.Mesh(pylonGeo, carbonMat);
  leftPylon.position.set(-0.56, 0.58 + wingHeight * 0.5, 1.9);
  const rightPylon = leftPylon.clone();
  rightPylon.position.x = 0.56;
  group.add(leftPylon, rightPylon);

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(wingWidth, 0.055, 0.34),
    style === 'apex' ? paintMat : carbonMat
  );
  blade.position.set(0, 0.58 + wingHeight, 1.95);
  blade.rotation.x = 0.12;
  blade.castShadow = true;
  group.add(blade);

  // Wing endplates
  const endGeo = new THREE.BoxGeometry(0.04, 0.2, 0.42);
  const endL = new THREE.Mesh(endGeo, accentMat);
  endL.position.set(-wingWidth * 0.5, 0.58 + wingHeight, 1.95);
  const endR = endL.clone();
  endR.position.x = wingWidth * 0.5;
  group.add(endL, endR);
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
    roughness: isGhost ? 0.35 : 0.18,
    metalness: 0.72,
    clearcoat: isGhost ? 0 : 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.25,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    roughness: 0.48,
    metalness: 0.4,
    transparent: isGhost,
    opacity: isGhost ? 0.3 : 1
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor),
    emissive: new THREE.Color(spec.accentColor),
    emissiveIntensity: isGhost ? 0.6 : 0.35,
    roughness: 0.3,
    metalness: 0.6,
    transparent: isGhost,
    opacity: isGhost ? 0.45 : 1
  });

  // Sculpted extruded body shell
  const bodyGeo = createExtrudedBodyGeometry(spec.bodyStyle);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = !isGhost;
  bodyMesh.receiveShadow = !isGhost;
  root.add(bodyMesh);

  addStyleAero(root, spec.bodyStyle, paintMat, carbonMat, accentMat);

  // Sleek LED DRL Headlights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xeafaff,
    emissive: 0x99f6ff,
    emissiveIntensity: 0.45
  });
  const headGeo = new THREE.BoxGeometry(0.46, 0.075, 0.08);
  const headL = new THREE.Mesh(headGeo, headMat);
  headL.position.set(-0.64, 0.36, -2.21);
  headL.rotation.z = 0.08;
  const headR = headL.clone();
  headR.position.x = 0.64;
  headR.rotation.z = -0.08;
  root.add(headL, headR);

  // LED Tail / Brake Lights
  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2a4b,
    emissive: 0xff1e38,
    emissiveIntensity: 0.7
  });
  const brakeGeo = new THREE.BoxGeometry(0.56, 0.09, 0.08);
  const brakeL = new THREE.Mesh(brakeGeo, brakeLightMat);
  brakeL.position.set(-0.58, 0.48, 2.15);
  const brakeR = brakeL.clone();
  brakeR.position.x = 0.58;
  const centerTail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 0.06), brakeLightMat);
  centerTail.position.set(0, 0.48, 2.15);
  root.add(brakeL, brakeR, centerTail);

  // Dual-layer Nitro Exhaust Flames (inner white-cyan core + outer blue cone)
  const flameGeo = new THREE.ConeGeometry(0.13, 0.95, 10);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.88
  });
  const flameL = new THREE.Mesh(flameGeo, flameMat);
  flameL.position.set(-0.42, 0.24, 2.58);
  flameL.visible = false;
  const flameR = flameL.clone();
  flameR.position.x = 0.42;
  flameR.visible = false;
  root.add(flameL, flameR);

  // Spotlight for night driving
  let headLightBeam: THREE.SpotLight | undefined;
  if (!isGhost) {
    headLightBeam = new THREE.SpotLight(0xdbf8ff, 0, 58, Math.PI / 4.2, 0.5, 1.2);
    headLightBeam.position.set(0, 0.65, -2.0);
    const target = new THREE.Object3D();
    target.position.set(0, 0.1, -24);
    root.add(target);
    headLightBeam.target = target;
    root.add(headLightBeam);
  }

  // Wheels: FL, FR, RL, RR (-Z is forward)
  const wheelBasePositions: [number, number, number][] = [
    [-0.94, 0.34, -1.35],
    [0.94, 0.34, -1.35],
    [-0.96, 0.36, 1.32],
    [0.96, 0.36, 1.32]
  ];

  const wheelMeshes: THREE.Group[] = [];
  const frontWheelSteerPivots: THREE.Group[] = [];

  wheelBasePositions.forEach(([wx, wy, wz], idx) => {
    const isFront = idx < 2;
    const wheel = createWheelMesh(
      wheelStyle,
      isFront ? 0.34 : 0.36,
      isFront ? 0.26 : 0.3,
      spec.accentColor
    );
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
  });

  return {
    root,
    bodyMesh,
    wheelMeshes,
    frontWheelSteerPivots,
    wheelBasePositions,
    brakeLights: [brakeL, brakeR, centerTail],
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
          const pulse = 0.85 + Math.sin(timeSec * 48) * 0.25;
          f.scale.set(1, 1, pulse);
        }
      }
    },
    setHeadlightsEnabled: (enabled: boolean) => {
      if (headLightBeam) {
        headLightBeam.intensity = enabled ? 34 : 0;
      }
      headMat.emissiveIntensity = enabled ? 0.95 : 0.45;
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
