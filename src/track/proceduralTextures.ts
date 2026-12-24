import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltRoughMap: THREE.CanvasTexture;
  concreteGridMap: THREE.CanvasTexture;
  curbMap: THREE.CanvasTexture;
  startLineMap: THREE.CanvasTexture;
  chevronMap: THREE.CanvasTexture;
  pineXTreeMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Damp dusk asphalt with lane edge lines and subtle tire-track polish
  const asphaltCanvas = document.createElement('canvas');
  asphaltCanvas.width = 512;
  asphaltCanvas.height = 512;
  const actx = asphaltCanvas.getContext('2d')!;
  actx.fillStyle = '#181c24';
  actx.fillRect(0, 0, 512, 512);

  // Aggregate noise
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 512) * 31) % 512;
    const v = 22 + ((i * 13) % 18);
    actx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Darker worn racing groove down center-lanes
  const groove = actx.createLinearGradient(0, 0, 512, 0);
  groove.addColorStop(0.0, 'rgba(10,12,18,0.28)');
  groove.addColorStop(0.12, 'rgba(20,24,32,0.0)');
  groove.addColorStop(0.32, 'rgba(8,10,15,0.25)');
  groove.addColorStop(0.5, 'rgba(24,28,36,0.02)');
  groove.addColorStop(0.68, 'rgba(8,10,15,0.25)');
  groove.addColorStop(0.88, 'rgba(20,24,32,0.0)');
  groove.addColorStop(1.0, 'rgba(10,12,18,0.28)');
  actx.fillStyle = groove;
  actx.fillRect(0, 0, 512, 512);

  // White edge lines
  actx.fillStyle = 'rgba(235, 240, 248, 0.85)';
  actx.fillRect(18, 0, 10, 512);
  actx.fillRect(484, 0, 10, 512);

  // Subtle dashed center line (racing divider)
  actx.fillStyle = 'rgba(245, 248, 255, 0.35)';
  for (let y = 0; y < 512; y += 64) {
    actx.fillRect(253, y + 8, 6, 30);
  }
  const asphaltMap = finalizeTexture(asphaltCanvas, maxAnisotropy, true, 1, 160);

  // Roughness map (damp patches slightly shinier)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 256;
  roughCanvas.height = 256;
  const rctx = roughCanvas.getContext('2d')!;
  rctx.fillStyle = '#c8c8c8';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const px = (i * 89) % 256;
    const py = (i * 53) % 256;
    const rad = 18 + (i % 28);
    const g = rctx.createRadialGradient(px, py, 2, px, py, rad);
    g.addColorStop(0, 'rgba(70,70,70,0.45)');
    g.addColorStop(1, 'rgba(200,200,200,0)');
    rctx.fillStyle = g;
    rctx.beginPath();
    rctx.arc(px, py, rad, 0, Math.PI * 2);
    rctx.fill();
  }
  const asphaltRoughMap = finalizeTexture(roughCanvas, maxAnisotropy, false, 1, 160);

  // 2. Clean architectural greybox grid texture (for dam concrete & structural blockouts)
  const gridCanvas = document.createElement('canvas');
  gridCanvas.width = 512;
  gridCanvas.height = 512;
  const gctx = gridCanvas.getContext('2d')!;
  gctx.fillStyle = '#6f7785';
  gctx.fillRect(0, 0, 512, 512);
  // Subtle concrete panel shading
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const shade = 104 + ((row * 7 + col * 11) % 14);
      gctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 11})`;
      gctx.fillRect(col * 128 + 2, row * 128 + 2, 124, 124);
    }
  }
  gctx.strokeStyle = 'rgba(30, 36, 48, 0.36)';
  gctx.lineWidth = 3;
  for (let i = 0; i <= 512; i += 128) {
    gctx.beginPath();
    gctx.moveTo(i, 0);
    gctx.lineTo(i, 512);
    gctx.stroke();
    gctx.beginPath();
    gctx.moveTo(0, i);
    gctx.lineTo(512, i);
    gctx.stroke();
  }
  gctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  gctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    gctx.beginPath();
    gctx.moveTo(i, 0);
    gctx.lineTo(i, 512);
    gctx.stroke();
    gctx.beginPath();
    gctx.moveTo(0, i);
    gctx.lineTo(512, i);
    gctx.stroke();
  }
  const concreteGridMap = finalizeTexture(gridCanvas, maxAnisotropy, true, 12, 4);

  // 3. Red / white apex rumble curb texture
  const curbCanvas = document.createElement('canvas');
  curbCanvas.width = 64;
  curbCanvas.height = 128;
  const cctx = curbCanvas.getContext('2d')!;
  cctx.fillStyle = '#e5e7eb';
  cctx.fillRect(0, 0, 64, 64);
  cctx.fillStyle = '#dc2626';
  cctx.fillRect(0, 64, 64, 64);
  const curbMap = finalizeTexture(curbCanvas, maxAnisotropy, true, 1, 220);

  // 4. Checkered Start/Finish line
  const startCanvas = document.createElement('canvas');
  startCanvas.width = 512;
  startCanvas.height = 128;
  const sctx = startCanvas.getContext('2d')!;
  const cell = 32;
  for (let y = 0; y < 128; y += cell) {
    for (let x = 0; x < 512; x += cell) {
      sctx.fillStyle = ((x / cell + y / cell) % 2 === 0) ? '#f8fafc' : '#111827';
      sctx.fillRect(x, y, cell, cell);
    }
  }
  const startLineMap = finalizeTexture(startCanvas, maxAnisotropy, true, 1, 1);
  startLineMap.wrapS = THREE.ClampToEdgeWrapping;
  startLineMap.wrapT = THREE.ClampToEdgeWrapping;

  // 5. Amber chevron sign (Turn 1 / Turn 4 hazard guide)
  const chevCanvas = document.createElement('canvas');
  chevCanvas.width = 256;
  chevCanvas.height = 128;
  const chctx = chevCanvas.getContext('2d')!;
  chctx.fillStyle = '#18181b';
  chctx.fillRect(0, 0, 256, 128);
  chctx.strokeStyle = '#f59e0b';
  chctx.lineWidth = 22;
  for (let offset = -20; offset <= 240; offset += 82) {
    chctx.beginPath();
    chctx.moveTo(offset, 18);
    chctx.lineTo(offset + 44, 64);
    chctx.lineTo(offset, 110);
    chctx.stroke();
  }
  const chevronMap = finalizeTexture(chevCanvas, maxAnisotropy, true, 1, 1);
  chevronMap.wrapS = THREE.ClampToEdgeWrapping;
  chevronMap.wrapT = THREE.ClampToEdgeWrapping;

  // 6. Alpha-cutout Pine Tree silhouette for X-Tree / Cross-Plane billboard demonstration!
  const treeCanvas = document.createElement('canvas');
  treeCanvas.width = 256;
  treeCanvas.height = 384;
  const tctx = treeCanvas.getContext('2d')!;
  tctx.clearRect(0, 0, 256, 384);

  // Trunk
  tctx.fillStyle = '#4e3524';
  tctx.fillRect(116, 290, 24, 94);

  // Layered organic evergreen boughs (with jagged needles so cutout is crisp)
  const tiers = [
    { topY: 18, bottomY: 120, halfW: 44, col: '#2d5c44' },
    { topY: 75, bottomY: 195, halfW: 68, col: '#234c38' },
    { topY: 138, bottomY: 268, halfW: 92, col: '#1c402f' },
    { topY: 205, bottomY: 325, halfW: 112, col: '#173627' },
  ];
  for (const tier of tiers) {
    tctx.beginPath();
    tctx.moveTo(128, tier.topY);
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      const y = tier.topY + (tier.bottomY - tier.topY) * f;
      const w = tier.halfW * f + (i % 2 === 0 ? 10 : -8);
      tctx.lineTo(128 + w, y);
    }
    tctx.lineTo(128, tier.bottomY - 12);
    for (let i = steps; i >= 1; i--) {
      const f = i / steps;
      const y = tier.topY + (tier.bottomY - tier.topY) * f;
      const w = tier.halfW * f + (i % 2 === 0 ? 10 : -8);
      tctx.lineTo(128 - w, y);
    }
    tctx.closePath();
    tctx.fillStyle = tier.col;
    tctx.fill();

    // Subtle sunlit right-edge needle highlight (golden dusk rim)
    tctx.beginPath();
    tctx.moveTo(128, tier.topY + 4);
    tctx.lineTo(128 + tier.halfW * 0.85, tier.bottomY - 10);
    tctx.lineTo(128 + tier.halfW * 0.15, tier.bottomY - 16);
    tctx.closePath();
    tctx.fillStyle = 'rgba(130, 175, 110, 0.22)';
    tctx.fill();
  }
  const pineXTreeMap = new THREE.CanvasTexture(treeCanvas);
  pineXTreeMap.colorSpace = THREE.SRGBColorSpace;
  pineXTreeMap.anisotropy = maxAnisotropy;
  pineXTreeMap.needsUpdate = true;

  // 7. Radial contact shadow disc
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const shctx = shCanvas.getContext('2d')!;
  const sg = shctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  sg.addColorStop(0, 'rgba(0,0,0,0.62)');
  sg.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = sg;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shCanvas);
  contactShadowMap.needsUpdate = true;

  return {
    asphaltMap,
    asphaltRoughMap,
    concreteGridMap,
    curbMap,
    startLineMap,
    chevronMap,
    pineXTreeMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltRoughMap.dispose();
      concreteGridMap.dispose();
      curbMap.dispose();
      startLineMap.dispose();
      chevronMap.dispose();
      pineXTreeMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
