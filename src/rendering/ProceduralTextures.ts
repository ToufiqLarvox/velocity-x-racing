import * as THREE from 'three';

export interface TrackTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  finishMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createTrackTextures(env: 'city' | 'mountain' | 'desert' | 'coastal'): TrackTextureSet {
  // 1. Asphalt diffuse + lane markings
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const ctx = asphaltCanvas.getContext('2d')!;

  const baseTone =
    env === 'city'
      ? '#161b24'
      : env === 'desert'
      ? '#2b2826'
      : env === 'mountain'
      ? '#1e2228'
      : '#212730';
  ctx.fillStyle = baseTone;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.09)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Side edge lines
  ctx.fillStyle = env === 'city' ? '#00f0ff' : '#e6ebf2';
  ctx.fillRect(18, 0, 10, 512);
  ctx.fillRect(484, 0, 10, 512);

  // Center dashed line
  ctx.fillStyle = env === 'city' ? '#00d8ff' : '#ffd15c';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(251, y, 10, 34);
  }

  const asphaltMap = new THREE.CanvasTexture(asphaltCanvas);
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.anisotropy = 4;

  // 2. Asphalt roughness variation
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = env === 'city' ? '#707070' : '#b8b8b8';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 90 + Math.floor(Math.random() * 110);
    rctx.fillStyle = `rgb(${v},${v},${v})`;
    rctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const asphaltRoughness = new THREE.CanvasTexture(roughCanvas);
  asphaltRoughness.wrapS = THREE.RepeatWrapping;
  asphaltRoughness.wrapT = THREE.RepeatWrapping;

  // 3. Rumble curb texture
  const curbCanvas = document.createElement('canvas');
  curbCanvas.width = 128;
  curbCanvas.height = 256;
  const cctx = curbCanvas.getContext('2d')!;
  const colorA = env === 'city' ? '#00f0ff' : '#ff2a4b';
  const colorB = env === 'city' ? '#131926' : '#f4f7fb';
  for (let y = 0; y < 256; y += 64) {
    cctx.fillStyle = (y / 64) % 2 === 0 ? colorA : colorB;
    cctx.fillRect(0, y, 128, 64);
  }
  const curbMap = new THREE.CanvasTexture(curbCanvas);
  curbMap.wrapS = THREE.RepeatWrapping;
  curbMap.wrapT = THREE.RepeatWrapping;
  curbMap.colorSpace = THREE.SRGBColorSpace;

  // 4. Checkered start/finish line
  const finishCanvas = document.createElement('canvas');
  finishCanvas.width = 256;
  finishCanvas.height = 64;
  const fctx = finishCanvas.getContext('2d')!;
  const sq = 16;
  for (let y = 0; y < 64; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      const dark = ((x / sq) + (y / sq)) % 2 === 0;
      fctx.fillStyle = dark ? '#0b0e14' : '#f4f7fb';
      fctx.fillRect(x, y, sq, sq);
    }
  }
  const finishMap = new THREE.CanvasTexture(finishCanvas);
  finishMap.wrapS = THREE.RepeatWrapping;
  finishMap.wrapT = THREE.ClampToEdgeWrapping;
  finishMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    asphaltRoughness,
    curbMap,
    finishMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRoughness.dispose();
      curbMap.dispose();
      finishMap.dispose();
    }
  };
}
