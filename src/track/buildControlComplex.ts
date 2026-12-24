import * as THREE from 'three';
import type { ProceduralTextureSet } from './proceduralTextures';

const ARCH_CONCRETE_URL = '/src/assets/images/arch_concrete_wall_1798095414833.jpg';
const CONTROL_GLASS_URL = '/src/assets/images/control_glass_interior_1798095419476.jpg';
const METAL_CLADDING_URL = '/src/assets/images/metal_cladding_dark_1798095419792.jpg';
const PIT_GARAGE_URL = '/src/assets/images/pit_garage_doors_1798095420030.jpg';

export interface ControlComplexResult {
  group: THREE.Group;
  beaconMeshes: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Hero Vertical Slice: Architectural Pit Building + Cantilevered Race Control Tower.
 * Built in local `pitBase` frame where:
 *   +X = away from road (South / Pit side)
 *   -X = facing road (North / Track side)
 *   +Z = forward along track (West, toward Turn 1)
 *   -Z = backward (East, toward Start/Finish checkered line at z = -85)
 */
export function buildControlComplex(
  roadWidthM: number,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  textures: ProceduralTextureSet,
  onTextureReady?: () => void,
): ControlComplexResult {
  const group = new THREE.Group();
  group.name = 'RaceControlAndPitComplex';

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
      wrapT?: THREE.Wrapping;
    },
  ): THREE.Texture => {
    const tex = loader.load(
      url,
      () => {
        tex.needsUpdate = true;
        onTextureReady?.();
      },
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = opts.wrapT ?? THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
    tex.offset.set(opts.offsetX ?? 0, opts.offsetY ?? 0);
    tex.anisotropy = maxAnisotropy;
    loadedTextures.push(tex);
    return tex;
  };

  // Cohesive Stylized-PBR texture set (generated architectural maps with crisp aspect crops)
  const concreteMap = loadTex(ARCH_CONCRETE_URL, { repeatX: 3, repeatY: 1.4 });
  const concreteWideMap = loadTex(ARCH_CONCRETE_URL, { repeatX: 8, repeatY: 1.0 });
  const claddingMap = loadTex(METAL_CLADDING_URL, { repeatX: 5, repeatY: 1.2 });
  const claddingTallMap = loadTex(METAL_CLADDING_URL, { repeatX: 2.2, repeatY: 2.6 });

  // Single panoramic operator-console band from control_glass_interior (zero double-stacking)
  const controlGlassFrontMap = loadTex(CONTROL_GLASS_URL, {
    repeatX: 1.35,
    repeatY: 0.39,
    offsetY: 0.50,
    wrapT: THREE.ClampToEdgeWrapping,
  });
  const controlGlassSideMap = loadTex(CONTROL_GLASS_URL, {
    repeatX: 0.85,
    repeatY: 0.39,
    offsetY: 0.50,
    wrapT: THREE.ClampToEdgeWrapping,
  });
  const loungeGlassMap = loadTex(CONTROL_GLASS_URL, {
    repeatX: 4.5,
    repeatY: 0.39,
    offsetY: 0.50,
    wrapT: THREE.ClampToEdgeWrapping,
  });

  // Single horizontal pit garage bay band from pit_garage_doors (excludes purple sky & asphalt)
  const pitDoorsMap = loadTex(PIT_GARAGE_URL, {
    repeatX: 4.0,
    repeatY: 0.255,
    offsetY: 0.625,
    wrapT: THREE.ClampToEdgeWrapping,
  });

  // Core Stylized-PBR materials
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd6df',
      map: concreteMap,
      roughness: 0.86,
      metalness: 0.06,
    }),
  );
  const concreteLongMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c9d1dc',
      map: concreteWideMap,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const claddingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dce6',
      map: claddingMap,
      roughness: 0.42,
      metalness: 0.62,
    }),
  );
  const claddingTallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ccd4e0',
      map: claddingTallMap,
      roughness: 0.44,
      metalness: 0.6,
    }),
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1f2633',
      roughness: 0.36,
      metalness: 0.78,
    }),
  );
  const brightTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9fb0c4',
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

  // Emissive architectural glass & open pit garage bays
  const pitBayMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: pitDoorsMap,
      emissive: '#ffd2a0',
      emissiveMap: pitDoorsMap,
      emissiveIntensity: 0.78,
      roughness: 0.48,
      metalness: 0.32,
    }),
  );
  const controlGlassFrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dbeafe',
      map: controlGlassFrontMap,
      emissive: '#ffffff',
      emissiveMap: controlGlassFrontMap,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.42,
      envMapIntensity: 1.1,
    }),
  );
  const controlGlassSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#dbeafe',
      map: controlGlassSideMap,
      emissive: '#ffffff',
      emissiveMap: controlGlassSideMap,
      emissiveIntensity: 0.95,
      roughness: 0.12,
      metalness: 0.42,
      envMapIntensity: 1.1,
    }),
  );
  const loungeGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e2e8f0',
      map: loungeGlassMap,
      emissive: '#fff1d6',
      emissiveMap: loungeGlassMap,
      emissiveIntensity: 0.85,
      roughness: 0.14,
      metalness: 0.38,
    }),
  );

  // Crisp LED accent materials (Hydro-Canyon palette: amber S1 + cyan hydro accent)
  const amberLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffb703' }));
  const cyanLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
  const warmSoffitMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffe4b5' }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ff3b30' }));

  const pitFrontX = roadWidthM * 0.5 + 9.8; // +18.8m (7.5m clear behind outer safety wall!)
  const pitDepthX = 18.0;
  const pitCenterX = pitFrontX + pitDepthX * 0.5; // +27.8m
  const pitLenZ = 128;
  const pitCenterZ = 10;

  // =========================================================================
  // 1. GROUNDED PIT LANE APRON & PAVING STRIP
  // =========================================================================
  const pitApron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(8.2, 0.25, pitLenZ + 18)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: '#252a34',
        map: textures.asphaltRoughMap,
        roughness: 0.72,
        metalness: 0.08,
      }),
    ),
  );
  pitApron.position.set(pitFrontX - 3.8, -0.66, pitCenterZ);
  pitApron.receiveShadow = true;
  group.add(pitApron);

  // Subtle amber pit entry / exit safety line on apron
  const pitLine = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.06, pitLenZ + 8)), amberLedMat);
  pitLine.position.set(pitFrontX - 6.6, -0.51, pitCenterZ);
  group.add(pitLine);

  // =========================================================================
  // 2. PIT BUILDING — GROUND FLOOR GARAGES (y = -0.8 .. 5.2m)
  // =========================================================================
  const pitBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pitDepthX, 5.9, pitLenZ)),
    concreteLongMat,
  );
  pitBody.position.set(pitCenterX, 2.25, pitCenterZ);
  pitBody.castShadow = !isSoftwareGl;
  pitBody.receiveShadow = true;
  group.add(pitBody);

  // Glowing endurance garage bay facade along track-facing side (-X)
  const garageFacade = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(pitLenZ - 2, 5.1)),
    pitBayMat,
  );
  garageFacade.rotation.y = -Math.PI / 2;
  garageFacade.position.set(pitFrontX - 0.14, 2.15, pitCenterZ);
  group.add(garageFacade);

  // Heavy structural steel portal pilasters dividing garage sections + vertical LED markers
  const pilasterGeo = trackGeo(new THREE.BoxGeometry(1.15, 6.2, 1.35));
  const ledStripGeo = trackGeo(new THREE.BoxGeometry(0.18, 2.6, 0.22));
  const bayCount = 8;
  for (let i = 0; i <= bayCount; i++) {
    const pz = pitCenterZ - pitLenZ * 0.5 + (i / bayCount) * pitLenZ;
    const pil = new THREE.Mesh(pilasterGeo, darkSteelMat);
    pil.position.set(pitFrontX - 0.35, 2.35, pz);
    pil.castShadow = !isSoftwareGl;
    group.add(pil);

    const marker = new THREE.Mesh(ledStripGeo, i % 2 === 0 ? cyanLedMat : amberLedMat);
    marker.position.set(pitFrontX - 0.96, 2.8, pz);
    group.add(marker);
  }

  // Cantilevered lower pit lane canopy overhang + warm recessed LED soffit strip
  const canopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.0, 0.72, pitLenZ + 3)),
    claddingMat,
  );
  canopy.position.set(pitFrontX - 2.3, 5.38, pitCenterZ);
  canopy.castShadow = !isSoftwareGl;
  group.add(canopy);

  const canopyFascia = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.2, pitLenZ + 3)),
    amberLedMat,
  );
  canopyFascia.position.set(pitFrontX - 4.82, 5.15, pitCenterZ);
  group.add(canopyFascia);

  const canopySoffit = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.55, 0.08, pitLenZ - 6)),
    warmSoffitMat,
  );
  canopySoffit.position.set(pitFrontX - 2.4, 4.98, pitCenterZ);
  group.add(canopySoffit);

  // =========================================================================
  // 3. PIT BUILDING — 2ND FLOOR HOSPITALITY & TELEMETRY LOUNGE (y = 5.6..10.6m)
  // =========================================================================
  const upperDepth = 15.0;
  const upperCenterX = pitFrontX + 3.0 + upperDepth * 0.5;
  const upperCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(upperDepth, 4.8, pitLenZ - 4)),
    concreteLongMat,
  );
  upperCore.position.set(upperCenterX, 8.0, pitCenterZ);
  upperCore.castShadow = !isSoftwareGl;
  group.add(upperCore);

  // Panoramic glazed VIP lounge facade facing the start straight
  const loungeFacade = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(pitLenZ - 10, 3.85)),
    loungeGlassMat,
  );
  loungeFacade.rotation.y = -Math.PI / 2;
  loungeFacade.position.set(pitFrontX + 2.86, 8.15, pitCenterZ);
  group.add(loungeFacade);

  // Rear paddock side windows so Orbit views from behind look finished too
  const rearLoungeFacade = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(pitLenZ - 20, 3.4)),
    loungeGlassMat,
  );
  rearLoungeFacade.rotation.y = Math.PI / 2;
  rearLoungeFacade.position.set(pitFrontX + pitDepthX + 0.14, 8.15, pitCenterZ);
  group.add(rearLoungeFacade);

  // Dark anodized structural columns framing upper terrace balcony
  const terraceColGeo = trackGeo(new THREE.BoxGeometry(0.65, 4.9, 0.65));
  for (let i = 0; i <= bayCount; i++) {
    const pz = pitCenterZ - (pitLenZ - 6) * 0.5 + (i / bayCount) * (pitLenZ - 6);
    const col = new THREE.Mesh(terraceColGeo, darkSteelMat);
    col.position.set(pitFrontX + 0.15, 8.1, pz);
    group.add(col);
  }

  // Open viewing terrace glass balustrade + slim handrail
  const balconyGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 1.05, pitLenZ - 2)),
    railGlassMat,
  );
  balconyGlass.position.set(pitFrontX - 0.15, 6.26, pitCenterZ);
  group.add(balconyGlass);
  const balconyRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.1, pitLenZ - 2)),
    brightTrimMat,
  );
  balconyRail.position.set(pitFrontX - 0.15, 6.82, pitCenterZ);
  group.add(balconyRail);

  // Swept upper overhang roof + crisp aluminum edge fascia
  const upperRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pitDepthX + 3.4, 0.85, pitLenZ + 2)),
    claddingMat,
  );
  upperRoof.position.set(pitCenterX - 0.5, 10.85, pitCenterZ);
  upperRoof.castShadow = !isSoftwareGl;
  group.add(upperRoof);

  const upperRoofLip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.36, pitLenZ + 2.2)),
    brightTrimMat,
  );
  upperRoofLip.position.set(pitFrontX - 2.25, 10.95, pitCenterZ);
  group.add(upperRoofLip);

  // Rooftop mechanical details (HVAC units + solar/louver banks + perimeter rail)
  const hvacGeo = trackGeo(new THREE.BoxGeometry(4.2, 1.5, 7.6));
  const ventGeo = trackGeo(new THREE.CylinderGeometry(0.85, 0.85, 0.3, 12));
  for (const hz of [8, 24, 46, 60]) {
    const unit = new THREE.Mesh(hvacGeo, brightTrimMat);
    unit.position.set(pitCenterX + 2.2, 12.0, hz);
    group.add(unit);
    for (const vz of [-1.8, 1.8]) {
      const fan = new THREE.Mesh(ventGeo, darkSteelMat);
      fan.position.set(pitCenterX + 2.2, 12.82, hz + vz);
      group.add(fan);
    }
  }
  const roofRail = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.2, 0.9, pitLenZ - 4)),
    darkSteelMat,
  );
  roofRail.position.set(pitFrontX - 1.5, 11.72, pitCenterZ);
  group.add(roofRail);

  // Exterior paddock service stair core on rear (+X) side of pit hall
  const rearStair = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.8, 11.6, 12)),
    claddingTallMat,
  );
  rearStair.position.set(pitFrontX + pitDepthX + 2.1, 5.1, 36);
  group.add(rearStair);

  // Architectural end-wall accent panels on the Start-Line-facing (-Z) concrete facade
  const endWallZ = pitCenterZ - pitLenZ * 0.5;
  const endCladFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pitDepthX + 0.4, 10.6, 0.9)),
    claddingMat,
  );
  endCladFrame.position.set(pitCenterX, 5.0, endWallZ - 0.1);
  group.add(endCladFrame);

  // Recessed glazed vertical stairwell strip on approaching driver's side
  const endGlassSlot = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(4.6, 8.6)),
    controlGlassSideMat,
  );
  endGlassSlot.rotation.y = Math.PI;
  endGlassSlot.position.set(pitFrontX + 4.4, 5.1, endWallZ - 0.62);
  group.add(endGlassSlot);

  const endAmberBar = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 9.4, 0.28)),
    amberLedMat,
  );
  endAmberBar.position.set(pitFrontX + 1.4, 5.2, endWallZ - 0.68);
  group.add(endAmberBar);

  // Subtle horizontal concrete band trim framing ground/upper floor on end wall
  const endFloorBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(pitDepthX + 0.8, 0.55, 1.15)),
    darkSteelMat,
  );
  endFloorBand.position.set(pitCenterX, 5.38, endWallZ - 0.15);
  group.add(endFloorBand);

  // =========================================================================
  // 4. HERO RACE CONTROL TOWER («برج کنترل», anchored near Start/Finish line)
  // =========================================================================
  const towerZ = -38;
  const towerX = pitCenterX + 1.0; // +28.8m
  const towerGroup = new THREE.Group();
  towerGroup.name = 'RaceControlTower';
  towerGroup.position.set(towerX, 0, towerZ);

  // Tier 1: Grounded board-formed concrete elevator & stair core rising through pit roof
  const coreShaft = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.5, 17.6, 15.5)),
    concreteMat,
  );
  coreShaft.position.set(1.5, 8.2, 0);
  coreShaft.castShadow = !isSoftwareGl;
  coreShaft.receiveShadow = true;
  towerGroup.add(coreShaft);

  // Vertical dark architectural ribbed cladding fins wrapping side/rear structural core
  const finGeo = trackGeo(new THREE.BoxGeometry(1.1, 16.8, 1.4));
  for (const fz of [-6.4, -2.2, 2.2, 6.4]) {
    const fin = new THREE.Mesh(finGeo, claddingTallMat);
    fin.position.set(7.4, 8.6, fz);
    towerGroup.add(fin);
  }
  const frontSpine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 17.2, 3.2)),
    darkSteelMat,
  );
  frontSpine.position.set(-4.3, 8.6, 0);
  towerGroup.add(frontSpine);

  // Tier 2: Steward & Timing Deck (recessed glass neck separating roof & cantilevered crown)
  const stewardDeckFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(16.8, 0.75, 22.8)),
    claddingMat,
  );
  stewardDeckFloor.position.set(-0.6, 11.4, 0);
  towerGroup.add(stewardDeckFloor);

  const stewardCore = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.6, 4.4, 19.6)),
    darkSteelMat,
  );
  stewardCore.position.set(-0.6, 13.8, 0);
  towerGroup.add(stewardCore);

  // Glowing steward observation windows facing track (-X) & start line (-Z)
  const stFrontGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(18.2, 3.45)),
    controlGlassFrontMat,
  );
  stFrontGlass.rotation.y = -Math.PI / 2;
  stFrontGlass.position.set(-7.52, 13.9, 0);
  towerGroup.add(stFrontGlass);

  for (const dir of [-1, 1]) {
    const stSideGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(12.0, 3.45)),
      controlGlassSideMat,
    );
    stSideGlass.rotation.y = dir === -1 ? Math.PI : 0;
    stSideGlass.position.set(-0.6, 13.9, dir * 9.92);
    towerGroup.add(stSideGlass);
  }

  // Cyan horizontal timing accent dividing Steward & Race Control decks
  const midTrimLed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(17.1, 0.24, 23.1)),
    cyanLedMat,
  );
  midTrimLed.position.set(-0.6, 16.22, 0);
  towerGroup.add(midTrimLed);

  // Tier 3: Signature Cantilevered Race Control Room (projects dramatically toward track!)
  const deckSlab = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(20.6, 1.05, 28.4)),
    claddingMat,
  );
  deckSlab.position.set(-3.4, 16.85, 0);
  deckSlab.castShadow = !isSoftwareGl;
  towerGroup.add(deckSlab);

  // Angled steel diagonal knee braces supporting the bold front cantilever
  const braceGeo = trackGeo(new THREE.BoxGeometry(1.1, 6.8, 1.1));
  for (const bz of [-8.8, -3.0, 3.0, 8.8]) {
    const brace = new THREE.Mesh(braceGeo, darkSteelMat);
    brace.position.set(-8.2, 14.1, bz);
    brace.rotation.z = 0.56;
    towerGroup.add(brace);
  }

  // Wrap-around glass maintenance catwalk + slim steel rail
  const catwalkFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(22.2, 0.25, 30.0)),
    darkSteelMat,
  );
  catwalkFloor.position.set(-3.4, 17.42, 0);
  towerGroup.add(catwalkFloor);
  for (const sideZ of [-14.9, 14.9]) {
    const cwRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(22.2, 0.12, 0.16)), brightTrimMat);
    cwRail.position.set(-3.4, 18.45, sideZ);
    towerGroup.add(cwRail);
  }
  const cwFrontRail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.12, 30.0)), brightTrimMat);
  cwFrontRail.position.set(-14.4, 18.45, 0);
  towerGroup.add(cwFrontRail);

  // Main Panoramic Control Room Hull (recessed slightly for dramatic overhang depth)
  const ctrlRoom = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(18.6, 5.2, 26.2)),
    darkSteelMat,
  );
  ctrlRoom.position.set(-3.1, 20.1, 0);
  ctrlRoom.castShadow = !isSoftwareGl;
  towerGroup.add(ctrlRoom);

  // Glowing 4-sided panoramic telemetry glass curtain wall!
  // Front (-X, facing straight over the Start/Finish track) slightly raked for FIA tower silhouette
  const frontGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(25.2, 4.45)),
    controlGlassFrontMat,
  );
  frontGlass.rotation.order = 'YXZ';
  frontGlass.rotation.y = -Math.PI / 2;
  frontGlass.rotation.x = 0.09; // angled gently outward at top like real race control!
  frontGlass.position.set(-12.75, 20.15, 0);
  towerGroup.add(frontGlass);

  // Rear panoramic glass facing paddock
  const backGlass = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(24.0, 4.2)),
    controlGlassFrontMat,
  );
  backGlass.rotation.y = Math.PI / 2;
  backGlass.position.set(6.34, 20.1, 0);
  towerGroup.add(backGlass);

  // North (-Z, facing Start Line!) & South (+Z, facing Turn 1!) observation windows
  for (const dir of [-1, 1]) {
    const sideGlass = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(17.8, 4.35)),
      controlGlassSideMat,
    );
    sideGlass.rotation.y = dir === -1 ? Math.PI : 0;
    sideGlass.position.set(-3.1, 20.1, dir * 13.25);
    towerGroup.add(sideGlass);
  }

  // Crisp exterior dark vertical steel mullions framing front panoramic windows
  const mullionGeo = trackGeo(new THREE.BoxGeometry(0.42, 5.1, 0.42));
  for (let m = -2; m <= 2; m++) {
    const mul = new THREE.Mesh(mullionGeo, brightTrimMat);
    mul.position.set(-12.88, 20.15, m * 5.6);
    mul.rotation.z = 0.09;
    towerGroup.add(mul);
  }

  // Tier 4: Swept Hydro-Inspired Roof Visor Canopy + Amber LED Ribbon + Comms Penthouse
  const roofVisor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(24.6, 1.35, 32.2)),
    claddingMat,
  );
  roofVisor.position.set(-4.3, 23.35, 0);
  roofVisor.castShadow = !isSoftwareGl;
  towerGroup.add(roofVisor);

  // Sleek tapered upper crown cap
  const roofCrown = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(19.2, 0.9, 25.0)),
    darkSteelMat,
  );
  roofCrown.position.set(-2.5, 24.45, 0);
  towerGroup.add(roofCrown);

  // Glowing amber perimeter LED visor band (unmistakable Sector 1 landmark at dusk)
  const visorLedFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.28, 32.4)),
    amberLedMat,
  );
  visorLedFront.position.set(-16.65, 22.9, 0);
  towerGroup.add(visorLedFront);
  for (const sz of [-16.18, 16.18]) {
    const visorLedSide = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(24.8, 0.28, 0.28)),
      amberLedMat,
    );
    visorLedSide.position.set(-4.3, 22.9, sz);
    towerGroup.add(visorLedSide);
  }

  // Rooftop mechanical / broadcast penthouse
  const penthouse = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, 3.2, 13.4)),
    concreteMat,
  );
  penthouse.position.set(1.2, 26.2, 2.0);
  towerGroup.add(penthouse);

  // Twin slender comms masts & telemetry radar pod + pulsing aviation beacons
  const mastConfigs: Array<{ x: number; z: number; h: number }> = [
    { x: -1.8, z: -8.5, h: 12.5 },
    { x: 2.2, z: -10.8, h: 8.6 },
  ];
  for (const mc of mastConfigs) {
    const mast = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.34, mc.h, 8)),
      brightTrimMat,
    );
    mast.position.set(mc.x, 24.8 + mc.h * 0.5, mc.z);
    towerGroup.add(mast);

    const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.55, 10, 8)), beaconMat);
    beacon.position.set(mc.x, 24.8 + mc.h + 0.55, mc.z);
    towerGroup.add(beacon);
    beaconMeshes.push(beacon);
  }

  // Satellite broadcast dish perched on rooftop penthouse
  const dishPedestal = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.28, 0.45, 2.2, 8)),
    darkSteelMat,
  );
  dishPedestal.position.set(1.6, 28.8, 4.4);
  towerGroup.add(dishPedestal);

  const dish = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.75, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.45)),
    brightTrimMat,
  );
  dish.position.set(1.6, 30.2, 4.4);
  dish.rotation.set(0.65, -0.4, 0.55);
  towerGroup.add(dish);

  group.add(towerGroup);

  // Single warm practical bounce light illuminating the pit garage apron & Start Line tarmac
  if (!isSoftwareGl) {
    const pitGlowLight = new THREE.PointLight('#ffb969', 180, 95, 1.4);
    pitGlowLight.position.set(pitFrontX - 4.0, 9.5, -18);
    group.add(pitGlowLight);
  }

  return {
    group,
    beaconMeshes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      loadedTextures.forEach((t) => t.dispose());
    },
  };
}
