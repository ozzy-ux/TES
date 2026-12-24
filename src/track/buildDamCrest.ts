import * as THREE from 'three';
import { RIVER_WATER_Y, sampleTrackAtDistance } from './trackMath';

const DAM_CONCRETE_URL = '/src/assets/images/hydro_dam_concrete_1798097417305.jpg';
const SPILLWAY_WATER_URL = '/src/assets/images/spillway_cascade_water_1798097417073.jpg';
const METAL_CLADDING_URL = '/src/assets/images/metal_cladding_dark_1798095419792.jpg';

export interface DamCrestResult {
  group: THREE.Group;
  spillwayTexture: THREE.Texture;
  beaconMeshes: THREE.Mesh[];
  dispose: () => void;
}

function makeMatrix(
  pos: THREE.Vector3,
  up: THREE.Vector3,
  fwd: THREE.Vector3,
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  const left = new THREE.Vector3().crossVectors(up, fwd).normalize();
  m.makeBasis(left, up, fwd);
  m.setPosition(pos);
  return m;
}

function toVec3(v: { x: number; y: number; z: number }): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z);
}

/**
 * Hero Vertical Slice Part 3: Monumental Hydroelectric Dam Crest («تاجِ سد»).
 * Replaces the greybox wall, plain buttresses, flat blue planes, and simple square arches
 * with weathered monolith concrete, animated foaming spillway cascades, plunge pool mist,
 * upstream Hoover-style intake towers, and sculpted Sector-2 cyan steel overhead arches.
 */
export function buildDamCrest(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  onTextureReady?: () => void,
): DamCrestResult {
  const group = new THREE.Group();
  group.name = 'HeroDamCrest';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const loadedTextures: THREE.Texture[] = [];
  const beaconMeshes: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const loader = new THREE.TextureLoader();
  const loadTex = (
    url: string,
    opts: {
      repeatX?: number;
      repeatY?: number;
      wrapS?: THREE.Wrapping;
      wrapT?: THREE.Wrapping;
    },
  ): THREE.Texture => {
    const tex = loader.load(url, () => {
      tex.needsUpdate = true;
      onTextureReady?.();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = opts.wrapS ?? THREE.RepeatWrapping;
    tex.wrapT = opts.wrapT ?? THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
    tex.anisotropy = maxAnisotropy;
    loadedTextures.push(tex);
    return tex;
  };

  // Soft radial foam texture for organic billowing plunge-pool spray & mist
  const foamCanvas = document.createElement('canvas');
  foamCanvas.width = 128;
  foamCanvas.height = 128;
  const fctx = foamCanvas.getContext('2d');
  if (fctx) {
    const grad = fctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    grad.addColorStop(0, 'rgba(240, 252, 255, 0.92)');
    grad.addColorStop(0.38, 'rgba(198, 240, 255, 0.62)');
    grad.addColorStop(0.72, 'rgba(150, 218, 248, 0.24)');
    grad.addColorStop(1, 'rgba(140, 210, 242, 0.0)');
    fctx.fillStyle = grad;
    fctx.fillRect(0, 0, 128, 128);
  }
  const foamRadialTex = new THREE.CanvasTexture(foamCanvas);
  foamRadialTex.colorSpace = THREE.SRGBColorSpace;
  loadedTextures.push(foamRadialTex);

  const damWallMap = loadTex(DAM_CONCRETE_URL, { repeatX: 6.5, repeatY: 1.5 });
  const buttressMap = loadTex(DAM_CONCRETE_URL, { repeatX: 0.85, repeatY: 1.6 });
  const towerConcreteMap = loadTex(DAM_CONCRETE_URL, { repeatX: 2.0, repeatY: 1.0 });
  const claddingMap = loadTex(METAL_CLADDING_URL, { repeatX: 4, repeatY: 1 });
  const spillwayTexture = loadTex(SPILLWAY_WATER_URL, { repeatX: 1.15, repeatY: 2.3 });

  // Materials (slightly brighter weathered hydro concrete so shadowed downstream face reads richly)
  const damConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dfe5ec',
      map: damWallMap,
      roughness: 0.86,
      metalness: 0.04,
      emissive: '#1e2833',
      emissiveIntensity: 0.16,
    }),
  );
  const buttressConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dce6',
      map: buttressMap,
      roughness: 0.84,
      metalness: 0.05,
      emissive: '#1b2430',
      emissiveIntensity: 0.14,
    }),
  );
  const intakeConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d8e0ea',
      map: towerConcreteMap,
      roughness: 0.82,
      metalness: 0.06,
      emissive: '#1b2430',
      emissiveIntensity: 0.1,
    }),
  );
  const claddingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dce8',
      map: claddingMap,
      roughness: 0.42,
      metalness: 0.58,
    }),
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#222b38',
      roughness: 0.4,
      metalness: 0.72,
    }),
  );
  const brightTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a8bbd0',
      roughness: 0.34,
      metalness: 0.65,
    }),
  );
  // Frothy matte-satin spillway shader to avoid harsh sun-glare whiteout on right chute
  const spillwayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a2dff8',
      map: spillwayTexture,
      emissive: '#38bdf8',
      emissiveMap: spillwayTexture,
      emissiveIntensity: 0.44,
      roughness: 0.62,
      metalness: 0.02,
      transparent: true,
      opacity: 0.94,
    }),
  );
  const foamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#e6f8ff',
      map: foamRadialTex,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }),
  );
  const mistMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#d2f0ff',
      map: foamRadialTex,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  const cyanLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const warmWindowMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffd59a' }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));

  const sDamStart = sampleTrackAtDistance(1620);
  const sDamEnd = sampleTrackAtDistance(2200);
  const damCenterX = (sDamStart.position.x + sDamEnd.position.x) * 0.5;
  const damCenterZ = (sDamStart.position.z + sDamEnd.position.z) * 0.5;
  const damSpan =
    Math.hypot(sDamEnd.position.x - sDamStart.position.x, sDamEnd.position.z - sDamStart.position.z) +
    16;

  // =========================================================================
  // 1. MONUMENTAL DAM BODY (strictly below deck y <= 87.2m for zero overlap)
  // =========================================================================
  const damWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(damSpan, 92, 46)),
    damConcreteMat,
  );
  damWall.position.set(damCenterX, 41.2, damCenterZ - 12.5);
  damWall.castShadow = !isSoftwareGl;
  damWall.receiveShadow = true;
  group.add(damWall);

  // Subtle submerged concrete footing seated STRICTLY below RIVER_WATER_Y (never cuts surface!)
  const submergedFooting = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(damSpan + 10, 12, 54)),
    damConcreteMat,
  );
  submergedFooting.position.set(damCenterX, RIVER_WATER_Y - 6.8, damCenterZ + 12);
  group.add(submergedFooting);

  // Tapered flank abutment wing walls anchoring left/right dam ends smoothly into canyon rock
  const wingGeo = trackGeo(new THREE.BoxGeometry(30, 82, 34));
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, buttressConcreteMat);
    wing.position.set(damCenterX + side * (damSpan * 0.5 + 10), 34.5, damCenterZ + 2);
    wing.rotation.y = side * 0.36;
    wing.rotation.z = side * -0.14;
    group.add(wing);
  }

  // Upper cantilevered concrete inspection gallery cornice wrapping downstream face
  const cornice = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(damSpan + 4, 3.8, 8.6)),
    claddingMat,
  );
  cornice.position.set(damCenterX, 84.8, damCenterZ + 12.6);
  group.add(cornice);

  // Glowing cyan Sector-2 hydro horizon bar running the length of the dam cornice
  const corniceLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(damSpan - 8, 0.8, 0.75)),
    cyanLedMat,
  );
  corniceLed.position.set(damCenterX, 84.1, damCenterZ + 17.0);
  group.add(corniceLed);

  // Subtle warm grazing inspection lamps tucked along the downstream cornice soffit
  const soffitLampGeo = trackGeo(new THREE.BoxGeometry(6.5, 0.35, 1.1));
  for (let i = -4; i <= 4; i++) {
    const lamp = new THREE.Mesh(soffitLampGeo, warmWindowMat);
    lamp.position.set(damCenterX + i * 54, 82.8, damCenterZ + 15.2);
    group.add(lamp);
  }

  // 8 Sculpted Sloped Concrete Buttresses plunged solidly into riverbed/banks
  const buttressGeo = trackGeo(new THREE.BoxGeometry(17.5, 92, 32));
  const ribStripGeo = trackGeo(new THREE.BoxGeometry(0.75, 58, 0.9));
  const buttressCount = 8;
  for (let i = 0; i < buttressCount; i++) {
    const frac = i / (buttressCount - 1) - 0.5;
    const bx = damCenterX + frac * (damSpan - 70);
    const b = new THREE.Mesh(buttressGeo, buttressConcreteMat);
    b.position.set(bx, 33.2, damCenterZ + 19.5);
    b.rotation.x = -0.28;
    b.castShadow = !isSoftwareGl;
    b.receiveShadow = true;
    group.add(b);

    // Subtle dark steel coping cap on each buttress shoulder (cleanly below deck!)
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(18.2, 2.5, 18.5)), darkSteelMat);
    cap.position.set(bx, 76.4, damCenterZ + 14.5);
    group.add(cap);

    // Architectural hydro accent strips on the central 4 buttresses flanking the spillways
    if (i >= 2 && i <= 5) {
      const strip = new THREE.Mesh(ribStripGeo, cyanLedMat);
      strip.position.set(bx, 40.2, damCenterZ + 35.6);
      strip.rotation.x = -0.28;
      group.add(strip);
    }
  }

  // =========================================================================
  // 2. THREE ROARING ANIMATED SPILLWAY CHUTES + FLIP BUCKETS + MIST CLOUDS
  // =========================================================================
  const chuteGeo = trackGeo(new THREE.PlaneGeometry(26, 86));
  const guideWallGeo = trackGeo(new THREE.BoxGeometry(2.8, 90, 9.2));
  const gateBoxGeo = trackGeo(new THREE.BoxGeometry(30.4, 8.2, 9.6));
  const foamPlaneGeo = trackGeo(new THREE.PlaneGeometry(58, 44));
  foamPlaneGeo.rotateX(-Math.PI / 2);
  const mistBillboardGeo = trackGeo(new THREE.PlaneGeometry(46, 22));

  for (const sx of [-96, 0, 96]) {
    const cx = damCenterX + sx;

    // Dark steel radial spillway gate housing tucked cleanly below the Dam Crest road
    const gateHousing = new THREE.Mesh(gateBoxGeo, claddingMat);
    gateHousing.position.set(cx, 79.2, damCenterZ + 17.8);
    group.add(gateHousing);

    const gateLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(26.6, 1.5, 2.8)), brightTrimMat);
    gateLip.position.set(cx, 75.0, damCenterZ + 22.8);
    group.add(gateLip);

    // Twin concrete spillway training walls framing each rushing waterfall chute
    for (const side of [-14.2, 14.2]) {
      const wall = new THREE.Mesh(guideWallGeo, buttressConcreteMat);
      wall.position.set(cx + side, 35.5, damCenterZ + 29.5);
      wall.rotation.x = -0.29;
      group.add(wall);
    }

    // Solid dark wet backing behind water plane so gaps never reveal light underneath
    const chuteBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(26.4, 90, 3.6)),
      darkSteelMat,
    );
    chuteBack.position.set(cx, 35.5, damCenterZ + 27.9);
    chuteBack.rotation.x = -0.29;
    group.add(chuteBack);

    // Animated foaming turquoise-white spillway water cascade
    const chuteWater = new THREE.Mesh(chuteGeo, spillwayMat);
    chuteWater.position.set(cx, 36.9, damCenterZ + 30.2);
    chuteWater.rotation.x = -0.29;
    group.add(chuteWater);

    // Lower flared ski-jump flip bucket deflecting roaring cascade smoothly into plunge pool
    const bucket = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(26.8, 3.6, 11.5)),
      buttressConcreteMat,
    );
    bucket.position.set(cx, RIVER_WATER_Y + 0.35, damCenterZ + 43.2);
    bucket.rotation.x = 0.22;
    group.add(bucket);

    // Feathered water flare skimming out across the flip bucket lip
    const bucketSpray = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(28.5, 11)),
      spillwayMat,
    );
    bucketSpray.position.set(cx, RIVER_WATER_Y + 2.35, damCenterZ + 43.9);
    bucketSpray.rotation.x = -1.24;
    group.add(bucketSpray);

    // Layered soft radial plunge-pool foam apron floating cleanly above RIVER_WATER_Y
    const foamMain = new THREE.Mesh(foamPlaneGeo, foamMat);
    foamMain.position.set(cx, RIVER_WATER_Y + 0.28, damCenterZ + 52);
    group.add(foamMain);

    const foamOuter = new THREE.Mesh(foamPlaneGeo, mistMat);
    foamOuter.scale.set(1.45, 1, 1.35);
    foamOuter.position.set(cx, RIVER_WATER_Y + 0.32, damCenterZ + 62);
    group.add(foamOuter);

    // Soft rising spray mist curtains right in front of the foot of each waterfall
    const mistCurtain = new THREE.Mesh(mistBillboardGeo, mistMat);
    mistCurtain.position.set(cx, RIVER_WATER_Y + 8.5, damCenterZ + 49);
    group.add(mistCurtain);
  }

  // =========================================================================
  // 3. TWIN UPSTREAM HOOVER-STYLE HYDRO INTAKE TOWERS (inside reservoir lake!)
  // =========================================================================
  // Positioned at damCenterZ - 54 (safely >30m North in the reservoir water — ZERO road clash!)
  for (const ix of [-152, 152]) {
    const towerG = new THREE.Group();
    towerG.position.set(damCenterX + ix, 78, damCenterZ - 56);

    // Fluted cylindrical concrete tower shaft rising right out of the lake
    const shaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(10.5, 13.5, 36, 12)),
      intakeConcreteMat,
    );
    shaft.position.y = 14;
    shaft.castShadow = !isSoftwareGl;
    towerG.add(shaft);

    // Dark steel vertical intake louvers / ribs wrapping cylinder
    for (let r = 0; r < 6; r++) {
      const ang = (r / 6) * Math.PI * 2;
      const rib = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.6, 26, 2.2)), darkSteelMat);
      rib.position.set(Math.cos(ang) * 11.4, 14, Math.sin(ang) * 11.4);
      rib.rotation.y = -ang;
      towerG.add(rib);
    }

    // Observation deck ring + warm recessed windows + sloped metallic dome cap
    const deck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(13.2, 12.2, 2.4, 12)), claddingMat);
    deck.position.y = 31.8;
    towerG.add(deck);

    const glassBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(10.8, 10.8, 2.8, 12)),
      warmWindowMat,
    );
    glassBand.position.y = 34.4;
    towerG.add(glassBand);

    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(9.2, 12.0, 4.2, 12)), darkSteelMat);
    crown.position.y = 37.9;
    towerG.add(crown);

    const cyanRing = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(12.25, 12.25, 0.5, 16)),
      cyanLedMat,
    );
    cyanRing.position.y = 36.2;
    towerG.add(cyanRing);

    const spire = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.2, 0.45, 7.5, 8)),
      brightTrimMat,
    );
    spire.position.y = 43.2;
    towerG.add(spire);

    const tipBeacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.85, 10, 8)), beaconMat);
    tipBeacon.position.y = 47.4;
    towerG.add(tipBeacon);
    beaconMeshes.push(tipBeacon);

    group.add(towerG);
  }

  // =========================================================================
  // 4. FOUR SCULPTED STEEL HYDRO GANTRY ARCHES (framing the Dam Crest straight)
  // =========================================================================
  const archDistances = [1700, 1860, 2020, 2170];
  for (const d of archDistances) {
    const s = sampleTrackAtDistance(d);
    const archGroup = new THREE.Group();
    archGroup.applyMatrix4(makeMatrix(toVec3(s.position), toVec3(s.up), toVec3(s.tangent)));

    const aw = s.widthM * 0.5 + 3.5; // ±12.5m (cleanly outside outer barriers!)
    const archH = 16.8;

    // Grounded concrete plinths + ribbed inclined dark steel portal legs
    for (const sx of [-aw, aw]) {
      const sideSign = Math.sign(sx);
      const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 2.4, 3.0)), intakeConcreteMat);
      plinth.position.set(sx, 0.4, 0);
      archGroup.add(plinth);

      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, archH, 1.95)), darkSteelMat);
      leg.position.set(sx - sideSign * 0.55, archH * 0.5 + 0.6, 0);
      leg.rotation.z = sideSign * 0.065; // subtle inward industrial arch taper
      leg.castShadow = !isSoftwareGl;
      archGroup.add(leg);

      // Vertical cyan status stripe on inner track-facing edge
      const vLed = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, archH * 0.55, 0.25)), cyanLedMat);
      vLed.position.set(sx - sideSign * 1.15, archH * 0.42, 0);
      vLed.rotation.z = sideSign * 0.065;
      archGroup.add(vLed);

      // Diagonal corner haunch gusset tying leg solidly into overhead crossbeam
      const haunch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.6, 0.9, 1.55)), darkSteelMat);
      haunch.position.set(sx - sideSign * 2.05, archH - 1.65, 0);
      haunch.rotation.z = -sideSign * 0.66;
      archGroup.add(haunch);

      // Twin slim lightning / sensor rods on arch shoulders
      const rod = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.14, 3.2, 6)), brightTrimMat);
      rod.position.set(sx - sideSign * 1.1, archH + 3.0, 0);
      archGroup.add(rod);
    }

    // Main clad overhead crossbeam with layered trim & recessed warm asphalt downlights
    const crossW = aw * 2 + 1.8;
    const crossBeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(crossW, 2.55, 2.6)), claddingMat);
    crossBeam.position.set(0, archH + 0.45, 0);
    archGroup.add(crossBeam);

    const upperLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(crossW + 0.7, 0.42, 3.05)), darkSteelMat);
    upperLip.position.set(0, archH + 1.9, 0);
    archGroup.add(upperLip);

    // Signature Sector-2 cyan light strip wrapping underside facing approaching racers
    const cyanBand = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(crossW - 2.6, 0.5, 2.85)),
      cyanLedMat,
    );
    cyanBand.position.set(0, archH - 0.94, 0);
    archGroup.add(cyanBand);

    // Dual warm downlight pods illuminating Dam Crest tarmac at dusk
    for (const fx of [-4.8, 4.8]) {
      const lamp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.0, 0.22, 0.85)), warmWindowMat);
      lamp.position.set(fx, archH - 1.1, 0);
      archGroup.add(lamp);
    }

    group.add(archGroup);
  }

  return {
    group,
    spillwayTexture,
    beaconMeshes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      loadedTextures.forEach((t) => t.dispose());
    },
  };
}
