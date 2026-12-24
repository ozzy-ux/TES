import * as THREE from 'three';
import { sampleTrackAtDistance } from './trackMath';

const TUNNEL_LINING_URL = '/src/assets/images/tunnel_concrete_lining_1798097893773.jpg';
const CANYON_ROCK_URL = '/src/assets/images/canyon_rock_cliff_1798097894895.jpg';
const METAL_CLADDING_URL = '/src/assets/images/metal_cladding_dark_1798095419792.jpg';

export interface EchoTunnelResult {
  group: THREE.Group;
  fanRotors: THREE.Object3D[];
  beaconMeshes: THREE.Mesh[];
  dispose: () => void;
}

function makeMatrix(
  pos: THREE.Vector3,
  up: THREE.Vector3,
  fwd: THREE.Vector3,
): THREE.Matrix4 {
  const m = new THREE.Matrix4();
  // Right-handed basis: +X = left (up × fwd), +Y = up, +Z = fwd (tangent)
  const left = new THREE.Vector3().crossVectors(up, fwd).normalize();
  m.makeBasis(left, up, fwd);
  m.setPosition(pos);
  return m;
}

function toVec3(v: { x: number; y: number; z: number }): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z);
}

// Smooth double-shell curved tunnel vault with clean world-proportioned UVs.
function buildVaultShellGeometry(
  startM: number,
  endM: number,
  lengthSteps: number,
  archSteps: number,
  innerRadius: number,
  outerRadius: number,
): { innerGeo: THREE.BufferGeometry; outerGeo: THREE.BufferGeometry } {
  const buildLayer = (
    radius: number,
    heightScale: number,
    yLift: number,
    inward: boolean,
    uRepeat: number,
    vRepeat: number,
  ) => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const ringCount = archSteps + 1;

    for (let i = 0; i <= lengthSteps; i++) {
      const f = i / lengthSteps;
      const s = sampleTrackAtDistance(startM + (endM - startM) * f);
      const center = toVec3(s.position);
      const right = toVec3(s.right);
      const up = toVec3(s.up);
      for (let j = 0; j <= archSteps; j++) {
        const theta = -0.24 + (j / archSteps) * (Math.PI + 0.48);
        const cx = Math.cos(theta) * radius;
        const cy = Math.sin(theta) * (radius * heightScale) + yLift;
        const p = center.clone().addScaledVector(right, cx).addScaledVector(up, cy);
        positions.push(p.x, p.y, p.z);
        uvs.push((j / archSteps) * uRepeat, f * vRepeat);
      }
    }

    for (let i = 0; i < lengthSteps; i++) {
      for (let j = 0; j < archSteps; j++) {
        const a = i * ringCount + j;
        const b = a + 1;
        const c = (i + 1) * ringCount + j;
        const d = c + 1;
        if (inward) {
          indices.push(a, b, d, a, d, c);
        } else {
          indices.push(a, d, b, a, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };

  return {
    innerGeo: buildLayer(innerRadius, 0.80, 0.0, true, 3.0, 14.0),
    outerGeo: buildLayer(outerRadius, 0.86, 1.5, false, 4.0, 12.0),
  };
}

/**
 * Hero Vertical Slice Part 4: «تونل طنین» (Echo / Resonance Tunnel, 1,120m – 1,470m).
 * Replaces the flat untextured tube and plastic dodecahedron hills with:
 * - Ribbed cast-concrete double-shell vault with weathered seepage lining
 * - Monumental Brutalist entry & exit portals with Sector-1 amber LED collars
 * - 21 rhythmic steel arch ribs, twin overhead sodium lamps, & sidewall apex guides
 * - 5 pairs of suspended industrial jet-fan ventilation pods with spinning rotors
 * - Sculpted basalt canyon cliff crags hugging outside the tunnel curve (zero road overlap!)
 */
export function buildEchoTunnel(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  onTextureReady?: () => void,
): EchoTunnelResult {
  const group = new THREE.Group();
  group.name = 'HeroEchoTunnel';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const loadedTextures: THREE.Texture[] = [];
  const fanRotors: THREE.Object3D[] = [];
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
  const loadTex = (url: string, repeatX: number, repeatY: number): THREE.Texture => {
    const tex = loader.load(url, () => {
      tex.needsUpdate = true;
      onTextureReady?.();
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = maxAnisotropy;
    loadedTextures.push(tex);
    return tex;
  };

  const innerLiningMap = loadTex(TUNNEL_LINING_URL, 1, 1);
  const portalConcreteMap = loadTex(TUNNEL_LINING_URL, 2.2, 1.2);
  const rockMap = loadTex(CANYON_ROCK_URL, 3.0, 2.5);
  const claddingMap = loadTex(METAL_CLADDING_URL, 3.5, 1.0);

  // Materials
  const innerConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd4dc',
      map: innerLiningMap,
      roughness: 0.9,
      metalness: 0.05,
      // Subtle cool-warm interior fill bounce so the curved vault details stay readable at dusk
      emissive: '#2a241f',
      emissiveIntensity: 0.36,
    }),
  );
  const outerShellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b8a99e',
      map: rockMap,
      roughness: 0.95,
      metalness: 0.03,
    }),
  );
  const portalConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d4dae2',
      map: portalConcreteMap,
      roughness: 0.85,
      metalness: 0.06,
      emissive: '#1f232b',
      emissiveIntensity: 0.14,
    }),
  );
  const claddingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ced6e2',
      map: claddingMap,
      roughness: 0.44,
      metalness: 0.62,
    }),
  );
  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#202733',
      roughness: 0.42,
      metalness: 0.72,
    }),
  );
  const trimSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9aaaba',
      roughness: 0.35,
      metalness: 0.68,
    }),
  );
  const rockPeakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c2b0a0',
      map: rockMap,
      roughness: 0.95,
      metalness: 0.02,
      flatShading: true,
    }),
  );
  const amberLedMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffab2b' }));
  const warmSodiumMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffd085' }));
  const beaconMat = trackMat(new THREE.MeshBasicMaterial({ color: '#f59e0b' }));

  // =========================================================================
  // 1. DOUBLE-SHELL CURVED CONCRETE VAULT (1,120m – 1,470m)
  // =========================================================================
  const { innerGeo, outerGeo } = buildVaultShellGeometry(1120, 1470, 56, 22, 11.8, 16.0);
  trackGeo(innerGeo);
  trackGeo(outerGeo);
  const innerVault = new THREE.Mesh(innerGeo, innerConcreteMat);
  const outerVault = new THREE.Mesh(outerGeo, outerShellMat);
  outerVault.castShadow = !isSoftwareGl;
  outerVault.receiveShadow = true;
  group.add(innerVault, outerVault);

  // =========================================================================
  // 2. MONUMENTAL BRUTALIST ENTRY (1,120m) & EXIT (1,470m) PORTALS
  // =========================================================================
  const buildPortal = (distanceM: number, isExit: boolean) => {
    const s = sampleTrackAtDistance(distanceM);
    const portal = new THREE.Group();
    portal.applyMatrix4(makeMatrix(toVec3(s.position), toVec3(s.up), toVec3(s.tangent)));
    const faceSign = isExit ? 1 : -1;

    // Massive canted side concrete buttress walls anchored cleanly outside ±9.25m barriers
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(5.6, 15.8, 10.5)),
        portalConcreteMat,
      );
      wing.position.set(side * 13.6, 6.2, faceSign * 2.2);
      wing.rotation.z = side * 0.14;
      wing.castShadow = !isSoftwareGl;
      wing.receiveShadow = true;
      portal.add(wing);

      // Sloped concrete abutment cheek wall anchoring portal cleanly into canyon rock
      const shoulder = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(8.5, 10.6, 8.2)),
        portalConcreteMat,
      );
      shoulder.position.set(side * 18.6, 3.4, -faceSign * 1.8);
      shoulder.rotation.y = side * faceSign * 0.42;
      shoulder.rotation.z = side * 0.28;
      portal.add(shoulder);

      // Inner amber portal vertical entry guide beacon bar (cleanly outside road barrier!)
      const sideLed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.45, 7.2, 0.55)),
        amberLedMat,
      );
      sideLed.position.set(side * 10.55, 4.4, faceSign * 7.2);
      portal.add(sideLed);
    }

    // Towering cantilevered Brutalist headwall spanning strictly above road clearance (y >= 9.4m)
    const header = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(33.2, 6.4, 11.2)),
      portalConcreteMat,
    );
    header.position.set(0, 12.6, faceSign * 2.2);
    header.castShadow = !isSoftwareGl;
    portal.add(header);

    // Corrugated dark steel fascia band wrapped across the outer face of the portal collar
    const fascia = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(31.2, 3.6, 1.4)),
      claddingMat,
    );
    fascia.position.set(0, 12.3, faceSign * 7.8);
    portal.add(fascia);

    // Bold Sector-1 Amber LED horizon bar announcing the Resonance Tunnel
    const ledBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(27.8, 0.72, 0.85)),
      amberLedMat,
    );
    ledBar.position.set(0, 10.1, faceSign * 8.15);
    portal.add(ledBar);

    const upperLed = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(21.6, 0.36, 0.6)),
      warmSodiumMat,
    );
    upperLed.position.set(0, 14.3, faceSign * 8.2);
    portal.add(upperLed);

    // Overhead dark steel louver/vent grille housing & aviation warning beacons
    const ventCap = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(19.5, 1.6, 4.8)),
      darkSteelMat,
    );
    ventCap.position.set(0, 16.5, faceSign * 1.4);
    portal.add(ventCap);

    for (const bx of [-11.8, 11.8]) {
      const mast = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.14, 0.2, 3.6, 6)),
        trimSteelMat,
      );
      mast.position.set(bx, 17.5, faceSign * 4.5);
      portal.add(mast);

      const tip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.62, 8, 6)), beaconMat);
      tip.position.set(bx, 19.5, faceSign * 4.5);
      portal.add(tip);
      beaconMeshes.push(tip);
    }

    // Exit Portal special feature: angled concrete sun-breaker canopy louvers for blinding exit drama
    if (isExit) {
      const louverGeo = trackGeo(new THREE.BoxGeometry(24.8, 0.45, 2.0));
      for (let k = 1; k <= 4; k++) {
        const lv = new THREE.Mesh(louverGeo, trimSteelMat);
        lv.position.set(0, 9.6 + k * 0.22, faceSign * (7.2 + k * 3.1));
        lv.rotation.x = 0.22;
        portal.add(lv);
      }
      for (const sx of [-12.2, 12.2]) {
        const beam = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(1.1, 1.25, 14.5)),
          darkSteelMat,
        );
        beam.position.set(sx, 10.1, faceSign * 13.5);
        portal.add(beam);
      }
    }

    group.add(portal);
  };

  buildPortal(1120, false);
  buildPortal(1470, true);

  // =========================================================================
  // 3. 21 RHYTHMIC STEEL ARCH RIBS, SODIUM LAMPS & SIDEWALL GUIDE LEDS
  // =========================================================================
  const ribArchGeo = trackGeo(new THREE.TorusGeometry(10.8, 0.42, 6, 20, Math.PI));
  const plinthGeo = trackGeo(new THREE.BoxGeometry(1.5, 2.2, 1.6));
  const lampBarGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.24, 2.4));
  const sideMarkerGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.35, 3.4));

  for (let d = 1136; d <= 1456; d += 16) {
    const s = sampleTrackAtDistance(d);
    const frame = new THREE.Group();
    frame.applyMatrix4(makeMatrix(toVec3(s.position), toVec3(s.up), toVec3(s.tangent)));

    // Heavy structural steel rib hugging interior concrete vault wall
    const arch = new THREE.Mesh(ribArchGeo, darkSteelMat);
    arch.scale.set(1.03, 0.79, 1.45);
    arch.position.set(0, 0.2, 0);
    frame.add(arch);

    // Grounded curb plinths + amber low guide markers flanking blind curve
    for (const side of [-1, 1]) {
      const plinth = new THREE.Mesh(plinthGeo, portalConcreteMat);
      plinth.position.set(side * 10.75, 0.6, 0);
      frame.add(plinth);

      const guide = new THREE.Mesh(sideMarkerGeo, amberLedMat);
      guide.position.set(side * 10.15, 2.75, 0);
      frame.add(guide);
    }

    group.add(frame);
  }

  // Twin warm amber sodium lights mounted cleanly BETWEEN arch ribs flush to ceiling
  // (skip the 5 stations occupied by suspended jet-fan ventilation pods)
  const fanStations = new Set([1176, 1240, 1304, 1368, 1432]);
  for (let d = 1144; d <= 1448; d += 16) {
    if (fanStations.has(d)) continue;
    const s = sampleTrackAtDistance(d);
    const lampFrame = new THREE.Group();
    lampFrame.applyMatrix4(makeMatrix(toVec3(s.position), toVec3(s.up), toVec3(s.tangent)));
    for (const lx of [-2.8, 2.8]) {
      const housing = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.9, 0.22, 2.7)),
        darkSteelMat,
      );
      housing.position.set(lx, 8.75, 0);
      const lamp = new THREE.Mesh(lampBarGeo, warmSodiumMat);
      lamp.position.set(lx, 8.6, 0);
      lampFrame.add(housing, lamp);
    }
    group.add(lampFrame);
  }

  // =========================================================================
  // 4. FIVE PAIRS OF SUSPENDED INDUSTRIAL JET-FAN VENTILATION PODS
  // =========================================================================
  const fanHousingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2b3442',
      map: claddingMap,
      roughness: 0.42,
      metalness: 0.68,
      side: THREE.DoubleSide,
    }),
  );
  const fanHousingGeo = trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 5.2, 12, 1, true));
  fanHousingGeo.rotateX(Math.PI / 2);
  const fanRingGeo = trackGeo(new THREE.TorusGeometry(0.82, 0.08, 6, 12));
  const bladeGeo = trackGeo(new THREE.BoxGeometry(1.36, 0.14, 0.18));

  // Placed strictly MIDWAY between arch ribs (1136 + 16*k + 8) for zero overlap!
  for (const fd of [1176, 1240, 1304, 1368, 1432]) {
    const s = sampleTrackAtDistance(fd);
    const podGroup = new THREE.Group();
    podGroup.applyMatrix4(makeMatrix(toVec3(s.position), toVec3(s.up), toVec3(s.tangent)));

    for (const fx of [-2.6, 2.6]) {
      const housing = new THREE.Mesh(fanHousingGeo, fanHousingMat);
      housing.position.set(fx, 7.1, 0);
      podGroup.add(housing);

      // Front & rear amber rim indicator rings framing the jet turbine duct
      for (const rz of [-2.6, 2.6]) {
        const ring = new THREE.Mesh(fanRingGeo, amberLedMat);
        ring.position.set(fx, 7.1, rz);
        podGroup.add(ring);
      }

      // Slim hanger bracket anchored strictly to TOP outside of cylinder (y >= 7.92m -> zero bore clash!)
      const hanger = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 1.35, 1.8)),
        darkSteelMat,
      );
      hanger.position.set(fx, 8.58, 0);
      podGroup.add(hanger);

      // Spinning cross-blade ventilation rotor centered inside duct
      const rotor = new THREE.Group();
      rotor.position.set(fx, 7.1, 0);
      const b1 = new THREE.Mesh(bladeGeo, trimSteelMat);
      const b2 = new THREE.Mesh(bladeGeo, trimSteelMat);
      b2.rotation.z = Math.PI / 2;
      rotor.add(b1, b2);
      podGroup.add(rotor);
      fanRotors.push(rotor);
    }

    group.add(podGroup);
  }

  // =========================================================================
  // 5. SCULPTED BASALT CANYON ROCK MASSIF (strictly outside tunnel curve!)
  // =========================================================================
  // Sample positions along the NW/outer flank (-s.right) with generous radial clearance
  // so ZERO rock vertices ever clip into the road or interior vault ceiling.
  const cragConfigs: Array<{ d: number; outDist: number; yOff: number; r: number; sx: number; sy: number; sz: number; ry: number }> = [
    { d: 1150, outDist: 92, yOff: -12, r: 52, sx: 1.25, sy: 1.15, sz: 1.2, ry: 0.4 },
    { d: 1215, outDist: 108, yOff: -8, r: 64, sx: 1.32, sy: 1.25, sz: 1.25, ry: 1.1 },
    { d: 1290, outDist: 118, yOff: -4, r: 74, sx: 1.35, sy: 1.32, sz: 1.3, ry: -0.6 },
    { d: 1365, outDist: 110, yOff: -10, r: 66, sx: 1.28, sy: 1.22, sz: 1.25, ry: 0.8 },
    { d: 1435, outDist: 90, yOff: -14, r: 48, sx: 1.22, sy: 1.08, sz: 1.18, ry: -0.3 },
    // High rocky capstone saddles seated firmly into outer vault massif (zero floating overhang!)
    { d: 1245, outDist: 44, yOff: 34, r: 42, sx: 1.38, sy: 0.72, sz: 1.3, ry: 0.2 },
    { d: 1345, outDist: 46, yOff: 33, r: 40, sx: 1.35, sy: 0.70, sz: 1.28, ry: 1.4 },
  ];
  for (const cfg of cragConfigs) {
    const s = sampleTrackAtDistance(cfg.d);
    const crag = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(cfg.r, 1)),
      rockPeakMat,
    );
    crag.scale.set(cfg.sx, cfg.sy, cfg.sz);
    crag.rotation.set(0.08 * Math.sin(cfg.ry), cfg.ry, 0.06 * Math.cos(cfg.ry));
    crag.position
      .copy(toVec3(s.position))
      .addScaledVector(toVec3(s.right), -cfg.outDist)
      .add(new THREE.Vector3(0, cfg.yOff, 0));
    crag.castShadow = !isSoftwareGl;
    crag.receiveShadow = true;
    group.add(crag);
  }

  return {
    group,
    fanRotors,
    beaconMeshes,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      loadedTextures.forEach((t) => t.dispose());
    },
  };
}
