import * as THREE from 'three';

const ARCH_CONCRETE_URL = '/src/assets/images/arch_concrete_wall_1798095414833.jpg';
const METAL_CLADDING_URL = '/src/assets/images/metal_cladding_dark_1798095419792.jpg';
const GRANDSTAND_SEATING_URL = '/src/assets/images/grandstand_seating_1798097007188.jpg';
const GANTRY_BANNER_URL = '/src/assets/images/gantry_timing_banner_1798097007553.jpg';

export interface StartStructuresResult {
  gantryGroup: THREE.Group;
  grandstandGroup: THREE.Group;
  beaconMeshes: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Hero Vertical Slice Part 2: Main Trackside Grandstand + Overhead Start/Finish Gantry.
 * Built to share the exact Stylized-PBR material DNA of the Race Control Tower & Pit Complex.
 */
export function buildStartStructures(
  s0WidthM: number,
  sPitWidthM: number,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  onTextureReady?: () => void,
): StartStructuresResult {
  const gantryGroup = new THREE.Group();
  gantryGroup.name = 'HeroStartGantry';
  const grandstandGroup = new THREE.Group();
  grandstandGroup.name = 'HeroMainGrandstand';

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
      offsetX?: number;
      offsetY?: number;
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
    tex.offset.set(opts.offsetX ?? 0, opts.offsetY ?? 0);
    tex.anisotropy = maxAnisotropy;
    loadedTextures.push(tex);
    return tex;
  };

  // Shared architectural PBR maps matching the Race Control Tower
  const concreteMap = loadTex(ARCH_CONCRETE_URL, { repeatX: 7, repeatY: 1.4 });
  const claddingMap = loadTex(METAL_CLADDING_URL, { repeatX: 8, repeatY: 1.6 });
  const seatingMap = loadTex(GRANDSTAND_SEATING_URL, { repeatX: 5.5, repeatY: 1.15 });
  // Crop strictly to the sleek horizontal LED banner panel inside the 16:9 image
  const bannerMap = loadTex(GANTRY_BANNER_URL, {
    repeatX: 0.875,
    repeatY: 0.21,
    offsetX: 0.062,
    offsetY: 0.515,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
  });

  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd6df',
      map: concreteMap,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );
  const claddingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ced6e2',
      map: claddingMap,
      roughness: 0.42,
      metalness: 0.62,
    }),
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e2633',
      roughness: 0.36,
      metalness: 0.78,
    }),
  );
  const brightTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a3b3c6',
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  const railGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7aa7c7',
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.36,
    }),
  );
  const seatingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dce2ea',
      map: seatingMap,
      roughness: 0.78,
      metalness: 0.1,
    }),
  );
  const bannerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: bannerMap,
      emissive: '#ffffff',
      emissiveMap: bannerMap,
      emissiveIntensity: 1.08,
      roughness: 0.22,
      metalness: 0.35,
    }),
  );

  const amberLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffb703' }));
  const cyanLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const redLightMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff3b30' }));
  const warmFloodMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffe6bd' }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff3b30' }));

  // =========================================================================
  // 1. HERO START / FINISH OVERHEAD GANTRY (at s0 = 0m)
  // =========================================================================
  const gHalfW = s0WidthM * 0.5 + 4.0; // ±13.0m (plinth inner face at 11.4m, cleanly outside 11.25m safety wall!)
  const beamCenterY = 12.6;
  const beamH = 3.6;
  const beamDepth = 2.8;

  // Twin concrete base plinths + open 4-chord steel lattice truss towers
  const plinthGeo = trackGeo(new THREE.BoxGeometry(3.2, 2.2, 3.6));
  const chordGeo = trackGeo(new THREE.BoxGeometry(0.42, 13.8, 0.42));
  const braceHGeo = trackGeo(new THREE.BoxGeometry(2.1, 0.24, 0.24));
  const braceDGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.24, 2.3));
  const diagGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.2, 0.2));

  for (const sx of [-gHalfW, gHalfW]) {
    const plinth = new THREE.Mesh(plinthGeo, concreteMat);
    plinth.position.set(sx, 0.3, 0);
    plinth.receiveShadow = true;
    gantryGroup.add(plinth);

    // Subtle amber plinth edge collar
    const collar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.32, 0.18, 3.72)), amberLedMat);
    collar.position.set(sx, 1.38, 0);
    gantryGroup.add(collar);

    // 4 vertical steel chords forming each open truss leg
    for (const ox of [-0.95, 0.95]) {
      for (const oz of [-1.05, 1.05]) {
        const chord = new THREE.Mesh(chordGeo, darkSteelMat);
        chord.position.set(sx + ox, 8.2, oz);
        chord.castShadow = !isSoftwareGl;
        gantryGroup.add(chord);
      }
    }

    // Horizontal ties & diagonal X-bracing bays rising up each tower
    for (let lvl = 0; lvl < 5; lvl++) {
      const y = 2.8 + lvl * 2.4;
      for (const oz of [-1.05, 1.05]) {
        const tieX = new THREE.Mesh(braceHGeo, darkSteelMat);
        tieX.position.set(sx, y, oz);
        gantryGroup.add(tieX);

        if (lvl < 4) {
          const d1 = new THREE.Mesh(diagGeo, brightTrimMat);
          d1.position.set(sx, y + 1.2, oz);
          d1.rotation.z = lvl % 2 === 0 ? 0.78 : -0.78;
          gantryGroup.add(d1);
        }
      }
      for (const ox of [-0.95, 0.95]) {
        const tieZ = new THREE.Mesh(braceDGeo, darkSteelMat);
        tieZ.position.set(sx + ox, y, 0);
        gantryGroup.add(tieZ);
      }
    }

    // Rooftop cap plate & glowing red timing beacon atop each tower
    const cap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.55, 2.8)), claddingMat);
    cap.position.set(sx, 15.1, 0);
    gantryGroup.add(cap);

    const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.16, 2.4, 8)), brightTrimMat);
    mast.position.set(sx, 16.5, 0);
    gantryGroup.add(mast);

    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.42, 10, 8)), beaconMat);
    beacon.position.set(sx, 17.85, 0);
    gantryGroup.add(beacon);
    beaconMeshes.push(beacon);
  }

  // Main overhead structural gantry box core (recessed behind LED banner planes)
  const gCoreW = gHalfW * 2 + 2.4;
  const gCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(gCoreW, beamH, beamDepth)),
    darkSteelMat,
  );
  gCore.position.set(0, beamCenterY, 0);
  gCore.castShadow = !isSoftwareGl;
  gantryGroup.add(gCore);

  // Sleek metallic top visor & bottom soffit lip framing the LED fascia
  const gTopLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(gCoreW + 0.8, 0.45, beamDepth + 0.7)),
    claddingMat,
  );
  gTopLip.position.set(0, beamCenterY + beamH * 0.5 + 0.22, 0);
  gantryGroup.add(gTopLip);

  const gBotLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(gCoreW + 0.4, 0.36, beamDepth + 0.45)),
    claddingMat,
  );
  gBotLip.position.set(0, beamCenterY - beamH * 0.5 - 0.18, 0);
  gantryGroup.add(gBotLip);

  // Glowing cyan & amber under-edge light strip facing cars passing underneath
  const underAmber = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(gCoreW - 2.6, 0.16, 0.32)),
    amberLedMat,
  );
  underAmber.position.set(0, beamCenterY - beamH * 0.5 - 0.4, 0);
  gantryGroup.add(underAmber);

  // Front (-Z, facing approaching racers!) and rear (+Z, visible from pit straight) LED timing fascia
  const bannerGeo = trackGeo(new THREE.PlaneGeometry(gCoreW - 0.6, beamH - 0.25));
  const frontBanner = new THREE.Mesh(bannerGeo, bannerMat);
  frontBanner.rotation.y = Math.PI;
  frontBanner.position.set(0, beamCenterY, -beamDepth * 0.5 - 0.08);
  gantryGroup.add(frontBanner);

  const backBanner = new THREE.Mesh(bannerGeo, bannerMat);
  backBanner.position.set(0, beamCenterY, beamDepth * 0.5 + 0.08);
  gantryGroup.add(backBanner);

  // 5 sculpted 3D circular FIA Start Light pods mounted cleanly over the center housings
  const podBoxGeo = trackGeo(new THREE.BoxGeometry(1.12, 1.18, 0.45));
  const lensGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 14));
  lensGeo.rotateX(Math.PI / 2);
  for (let i = -2; i <= 2; i++) {
    const lx = i * 1.48;
    const housing = new THREE.Mesh(podBoxGeo, darkSteelMat);
    housing.position.set(lx, beamCenterY, -beamDepth * 0.5 - 0.22);
    gantryGroup.add(housing);

    const lens = new THREE.Mesh(lensGeo, i === 0 ? amberLedMat : redLightMat);
    lens.position.set(lx, beamCenterY, -beamDepth * 0.5 - 0.44);
    gantryGroup.add(lens);
  }

  // Dual slim timing camera pods suspended beneath the gantry center
  const camPodGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.45, 0.9));
  for (const cx of [-4.5, 4.5]) {
    const pod = new THREE.Mesh(camPodGeo, brightTrimMat);
    pod.position.set(cx, beamCenterY - beamH * 0.5 - 0.62, -0.4);
    gantryGroup.add(pod);
  }

  // =========================================================================
  // 2. HERO MAIN GRANDSTAND (mounted inside `pitBase` on -X side)
  // =========================================================================
  const gsLenZ = 152;
  const gsCenterZ = 18;
  const frontWallX = -sPitWidthM * 0.5 - 3.6; // -12.6m (cleanly behind outer safety wall at -11.25m!)
  const rearWallX = frontWallX - 24.4; // -37.0m (flush inside plateauSlab -41m!)

  // Front concrete safety parapet + sleek glass wind screen & handrail facing track
  const parapet = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.1, 2.2, gsLenZ)),
    concreteMat,
  );
  parapet.position.set(frontWallX, 0.3, gsCenterZ);
  parapet.receiveShadow = true;
  grandstandGroup.add(parapet);

  const parapetGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 1.0, gsLenZ - 2)),
    railGlassMat,
  );
  parapetGlass.position.set(frontWallX + 0.32, 1.85, gsCenterZ);
  grandstandGroup.add(parapetGlass);

  const parapetRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.1, gsLenZ - 2)),
    brightTrimMat,
  );
  parapetRail.position.set(frontWallX + 0.32, 2.38, gsCenterZ);
  grandstandGroup.add(parapetRail);

  // Solid concrete rear concourse wall (cleanly grounds the whole grandstand from behind!)
  const concourseW = 24.4;
  const rearWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 12.6, gsLenZ)),
    concreteMat,
  );
  rearWall.position.set(rearWallX + 1.3, 5.5, gsCenterZ);
  rearWall.castShadow = !isSoftwareGl;
  rearWall.receiveShadow = true;
  grandstandGroup.add(rearWall);

  // Warm recessed concourse clerestory windows on the back (-X) side so Orbit/overview views shine
  const rearWinStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 1.65, gsLenZ - 14)),
    warmFloodMat,
  );
  rearWinStrip.position.set(rearWallX - 0.06, 4.2, gsCenterZ);
  grandstandGroup.add(rearWinStrip);

  // Architectural cyan trim strip along rear top fascia
  const rearTrim = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.32, gsLenZ)),
    cyanLedMat,
  );
  rearTrim.position.set(rearWallX - 0.1, 11.4, gsCenterZ);
  grandstandGroup.add(rearTrim);

  // Closed sloped concrete foundation core beneath the seating slope (zero hollow underside!)
  const tierCount = 6;
  const tierDepth = 3.8;
  const tierRise = 1.65;
  for (let i = 0; i < tierCount; i++) {
    const h = 1.6 + i * tierRise;
    const tx = frontWallX - 2.3 - i * tierDepth;
    const step = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(tierDepth + 0.15, h, gsLenZ - 1)),
      concreteMat,
    );
    step.position.set(tx, h * 0.5 - 0.8, gsCenterZ);
    step.receiveShadow = true;
    grandstandGroup.add(step);
  }

  // Continuous raked seating deck plane draped seamlessly with the custom stadium seating texture!
  // Angle spans from front lip (frontWallX - 0.6, y = 1.1) up to top row (rearWallX + 2.4, y = 10.1)
  const dxSeat = (frontWallX - 0.6) - (rearWallX + 2.4); // ~21.4m
  const dySeat = 9.0;
  const seatSlopeLen = Math.hypot(dxSeat, dySeat);
  const seatAngle = Math.atan2(dySeat, dxSeat);

  const seatingSlope = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(gsLenZ - 2, seatSlopeLen)),
    seatingMat,
  );
  seatingSlope.rotation.order = 'YXZ';
  seatingSlope.rotation.y = Math.PI / 2; // face toward +X (track!)
  seatingSlope.rotation.x = -(Math.PI / 2 - seatAngle); // tilt up toward track sky
  seatingSlope.position.set(
    (frontWallX - 0.6 + rearWallX + 2.4) * 0.5 + 0.15,
    5.72,
    gsCenterZ,
  );
  seatingSlope.receiveShadow = true;
  grandstandGroup.add(seatingSlope);

  // Side architectural cladding end cheeks closing both ends of the seating bowl
  const cheekGeo = trackGeo(new THREE.BoxGeometry(concourseW, 11.4, 1.4));
  for (const dir of [-1, 1]) {
    const cheek = new THREE.Mesh(cheekGeo, claddingMat);
    cheek.position.set(frontWallX - concourseW * 0.5, 4.9, gsCenterZ + dir * (gsLenZ * 0.5 + 0.2));
    grandstandGroup.add(cheek);

    const cheekBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(concourseW - 2, 0.24, 0.28)), amberLedMat);
    cheekBar.position.set(frontWallX - concourseW * 0.5, 9.6, gsCenterZ + dir * (gsLenZ * 0.5 + 0.96));
    grandstandGroup.add(cheekBar);
  }

  // 11 Heavy Grounded Cantilevered Steel Roof Ribs (zero floating roof!)
  const ribCount = 11;
  const rearColGeo = trackGeo(new THREE.BoxGeometry(1.4, 17.8, 1.15));
  const rearPlinthGeo = trackGeo(new THREE.BoxGeometry(2.8, 1.8, 2.4));
  const boomGeo = trackGeo(new THREE.BoxGeometry(28.5, 1.15, 0.95));
  const kneeGeo = trackGeo(new THREE.BoxGeometry(8.5, 0.85, 0.78));
  const backStayGeo = trackGeo(new THREE.BoxGeometry(6.8, 0.45, 0.5));

  for (let i = 0; i < ribCount; i++) {
    const rz = gsCenterZ - (gsLenZ - 6) * 0.5 + (i / (ribCount - 1)) * (gsLenZ - 6);

    // Grounded concrete footing outside rear concourse
    const rPlinth = new THREE.Mesh(rearPlinthGeo, concreteMat);
    rPlinth.position.set(rearWallX - 1.2, 0.1, rz);
    grandstandGroup.add(rPlinth);

    // Heavy vertical dark steel mast rising behind seating bowl up to roof peak
    const col = new THREE.Mesh(rearColGeo, darkSteelMat);
    col.position.set(rearWallX - 1.1, 8.8, rz);
    col.castShadow = !isSoftwareGl;
    grandstandGroup.add(col);

    // Forward cantilevered steel roof truss boom lifting gracefully toward track like F1 grandstands
    const boom = new THREE.Mesh(boomGeo, darkSteelMat);
    boom.position.set(rearWallX + 12.6, 15.65, rz);
    boom.rotation.z = 0.095;
    grandstandGroup.add(boom);

    // Angled knee brace tying rear steel column cleanly into forward cantilever boom
    const knee = new THREE.Mesh(kneeGeo, brightTrimMat);
    knee.position.set(rearWallX + 3.0, 12.9, rz);
    knee.rotation.z = 0.56;
    grandstandGroup.add(knee);

    // Diagonal tension tie-rod spanning cleanly from tall mast peak down onto roof crest
    const stay = new THREE.Mesh(backStayGeo, brightTrimMat);
    stay.position.set(rearWallX + 2.05, 16.75, rz);
    stay.rotation.z = -0.24;
    grandstandGroup.add(stay);
  }

  // Main ribbed dark metallic canopy roof deck mounted cleanly atop the 11 steel ribs
  const canopyRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(29.0, 0.72, gsLenZ + 4)),
    claddingMat,
  );
  canopyRoof.position.set(rearWallX + 12.8, 16.35, gsCenterZ);
  canopyRoof.rotation.z = 0.095;
  canopyRoof.castShadow = !isSoftwareGl;
  grandstandGroup.add(canopyRoof);

  // Crisp bright aluminum front roof fascia + amber LED lip echoing the Control Tower visor!
  const roofFrontX = rearWallX + 12.8 + 14.5 * Math.cos(0.095);
  const roofFrontY = 16.35 + 14.5 * Math.sin(0.095);
  const frontFascia = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.45, 0.92, gsLenZ + 4.4)),
    brightTrimMat,
  );
  frontFascia.position.set(roofFrontX, roofFrontY - 0.1, gsCenterZ);
  grandstandGroup.add(frontFascia);

  const roofAmberLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.26, 0.24, gsLenZ + 4.4)),
    amberLedMat,
  );
  roofAmberLed.position.set(roofFrontX + 0.16, roofFrontY - 0.55, gsCenterZ);
  grandstandGroup.add(roofAmberLed);

  // Continuous warm stadium soffit light bar illuminating the grandstand seating tiers
  const soffitStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.75, 0.14, gsLenZ - 8)),
    warmFloodMat,
  );
  soffitStrip.position.set(roofFrontX - 4.2, roofFrontY - 0.85, gsCenterZ);
  grandstandGroup.add(soffitStrip);

  return {
    gantryGroup,
    grandstandGroup,
    beaconMeshes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      loadedTextures.forEach((t) => t.dispose());
    },
  };
}
