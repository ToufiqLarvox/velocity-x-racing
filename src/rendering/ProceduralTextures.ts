import * as THREE from 'three';

export interface TrackTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughness: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  finishMap: THREE.CanvasTexture;
  bannerMap: THREE.CanvasTexture;
  buildingMap: THREE.CanvasTexture;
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
      ? '#141922'
      : env === 'desert'
      ? '#1d1f24'
      : env === 'mountain'
      ? '#1a1f26'
      : '#1b2028';
  ctx.fillStyle = baseTone;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain + subtle tire wear tracks
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.fillRect(110, 0, 68, 512);
  ctx.fillRect(334, 0, 68, 512);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.1)';
    ctx.fillStyle = shade;
    ctx.fillRect(x, y, 2, 2);
  }

  // Side edge lines
  ctx.fillStyle = env === 'city' ? '#00f0ff' : '#eef3fa';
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
  rctx.fillStyle = env === 'city' ? '#686868' : '#b8b8b8';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    const v = 85 + Math.floor(Math.random() * 115);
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

  // 5. Start/Finish overhead gantry signage
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 512;
  bannerCanvas.height = 128;
  const bctx = bannerCanvas.getContext('2d')!;
  bctx.fillStyle = '#0b0e14';
  bctx.fillRect(0, 0, 512, 128);
  bctx.fillStyle = '#00f0ff';
  bctx.fillRect(0, 0, 512, 10);
  bctx.fillStyle = '#ff2a4b';
  bctx.fillRect(0, 118, 512, 10);
  bctx.font = 'italic bold 56px Segoe UI, sans-serif';
  bctx.textAlign = 'center';
  bctx.textBaseline = 'middle';
  bctx.fillStyle = '#ffffff';
  bctx.fillText('VELOCITY X', 256, 64);
  const bannerMap = new THREE.CanvasTexture(bannerCanvas);
  bannerMap.colorSpace = THREE.SRGBColorSpace;

  // 6. Skyscraper lit window grid texture
  const bldgCanvas = document.createElement('canvas');
  bldgCanvas.width = 128;
  bldgCanvas.height = 256;
  const blctx = bldgCanvas.getContext('2d')!;
  blctx.fillStyle = '#101624';
  blctx.fillRect(0, 0, 128, 256);
  for (let y = 10; y < 246; y += 16) {
    for (let x = 8; x < 120; x += 18) {
      const r = Math.random();
      if (r < 0.28) continue;
      blctx.fillStyle = r > 0.85 ? '#ff2a4b' : r > 0.55 ? '#00f0ff' : '#6cb4ee';
      blctx.fillRect(x, y, 10, 8);
    }
  }
  const buildingMap = new THREE.CanvasTexture(bldgCanvas);
  buildingMap.wrapS = THREE.RepeatWrapping;
  buildingMap.wrapT = THREE.RepeatWrapping;
  buildingMap.colorSpace = THREE.SRGBColorSpace;

  return {
    asphaltMap,
    asphaltRoughness,
    curbMap,
    finishMap,
    bannerMap,
    buildingMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRoughness.dispose();
      curbMap.dispose();
      finishMap.dispose();
      bannerMap.dispose();
      buildingMap.dispose();
    }
  };
}
