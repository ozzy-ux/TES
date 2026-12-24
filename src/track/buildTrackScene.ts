import * as THREE from 'three';
import {
  CONTROL_POINTS,
  RESERVOIR_WATER_Y,
  RIVER_WATER_Y,
  TRACK_LENGTH_M,
  TRACK_SECTIONS,
  buildTrackSamples,
  getCanyonGroundHeight,
  sampleTrackAtDistance,
  type TrackSample,
} from './trackMath';
import type { ProceduralTextureSet } from './proceduralTextures';
import { buildControlComplex } from './buildControlComplex';
import { buildStartStructures } from './buildStartStructures';
import { buildDamCrest } from './buildDamCrest';
import { buildEchoTunnel } from './buildEchoTunnel';

export interface BuiltTrackWorld {
  root: THREE.Group;
  carGroup: THREE.Group;
  turbineRotor: THREE.Group;
  tunnelFanRotors: THREE.Object3D[];
  threeDPinesGroup: THREE.Group;
  xTreesGroup: THREE.Group;
  guidesGroup: THREE.Group;
  wireframeMaterials: THREE.MeshStandardMaterial[];
  beaconMeshes: THREE.Mesh[];
  spillwayTexture: THREE.Texture;
  dispose: () => void;
}

function makeMatrix(
  pos: THREE.Vector3,
  _right: THREE.Vector3,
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

// Builds a closed ribbon along track samples between lateral offsets [leftOff, rightOff]
// with vertical offset yOff, optional slab thickness downwards for structural solidity.
function buildTrackRibbonGeometry(
  samples: TrackSample[],
  offsetFn: (s: TrackSample) => [number, number],
  yOff: number,
  thickness = 0,
): THREE.BufferGeometry {
  const n = samples.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const [leftOff, rightOff] = offsetFn(s);
    const lx = s.position.x - s.right.x * leftOff + s.up.x * yOff;
    const ly = s.position.y - s.right.y * leftOff + s.up.y * yOff;
    const lz = s.position.z - s.right.z * leftOff + s.up.z * yOff;

    const rx = s.position.x + s.right.x * rightOff + s.up.x * yOff;
    const ry = s.position.y + s.right.y * rightOff + s.up.y * yOff;
    const rz = s.position.z + s.right.z * rightOff + s.up.z * yOff;

    positions.push(lx, ly, lz, rx, ry, rz);
    const vCoord = i / n;
    uvs.push(0, vCoord, 1, vCoord);
  }

  for (let i = 0; i < n; i++) {
    const a = i * 2;
    const b = i * 2 + 1;
    const c = i * 2 + 2;
    const d = i * 2 + 3;
    indices.push(a, b, d, a, d, c);
  }

  if (thickness > 0) {
    const baseOffset = (n + 1) * 2;
    for (let i = 0; i <= n; i++) {
      const s = samples[i % n];
      const [leftOff, rightOff] = offsetFn(s);
      const lx = s.position.x - s.right.x * leftOff + s.up.x * (yOff - thickness);
      const ly = s.position.y - s.right.y * leftOff + s.up.y * (yOff - thickness);
      const lz = s.position.z - s.right.z * leftOff + s.up.z * (yOff - thickness);

      const rx = s.position.x + s.right.x * rightOff + s.up.x * (yOff - thickness);
      const ry = s.position.y + s.right.y * rightOff + s.up.y * (yOff - thickness);
      const rz = s.position.z + s.right.z * rightOff + s.up.z * (yOff - thickness);

      positions.push(lx, ly, lz, rx, ry, rz);
      uvs.push(0, i / n, 1, i / n);
    }

    // Bottom face + left & right vertical side skirts
    for (let i = 0; i < n; i++) {
      const tl0 = i * 2;
      const tr0 = i * 2 + 1;
      const tl1 = i * 2 + 2;
      const tr1 = i * 2 + 3;

      const bl0 = baseOffset + i * 2;
      const br0 = baseOffset + i * 2 + 1;
      const bl1 = baseOffset + i * 2 + 2;
      const br1 = baseOffset + i * 2 + 3;

      // Bottom (reverse winding)
      indices.push(bl0, br1, br0, bl0, bl1, br1);
      // Left skirt
      indices.push(tl0, tl1, bl1, tl0, bl1, bl0);
      // Right skirt
      indices.push(tr0, br1, tr1, tr0, br0, br1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Builds a procedural golden-dusk / blue-hour gradient sky dome.
function createSkyDome(): THREE.Mesh {
  const skyGeo = new THREE.SphereGeometry(2800, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#192848') },
      uMid: { value: new THREE.Color('#32486d') },
      uHorizon: { value: new THREE.Color('#7a5d62') },
      uSunGlow: { value: new THREE.Color('#f4a261') },
      uSunDir: { value: new THREE.Vector3(-0.48, 0.14, -0.86).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunGlow;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.24, 0.85, h));
        float sunDot = max(dot(normalize(vWorldDir), uSunDir), 0.0);
        col += uSunGlow * pow(sunDot, 10.0) * 0.55;
        col += vec3(1.0, 0.88, 0.72) * pow(sunDot, 90.0) * 0.7;
        if (vWorldDir.y < 0.0) {
          col = mix(uHorizon * 0.65, vec3(0.20, 0.24, 0.34), clamp(-vWorldDir.y * 4.5, 0.0, 1.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

// Composite 9-part prototype Blur-style arcade racer vehicle.
function createBlockoutCar(textures: ProceduralTextureSet): THREE.Group {
  const car = new THREE.Group();
  car.name = 'PrototypeCar';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#e65100',
    roughness: 0.28,
    metalness: 0.45,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#1e2430',
    roughness: 0.6,
    metalness: 0.3,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#0e1726',
    roughness: 0.12,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#15181e',
    roughness: 0.92,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.25,
    metalness: 0.85,
  });
  const headMat = new THREE.MeshBasicMaterial({ color: '#fff6d6' });
  const tailMat = new THREE.MeshBasicMaterial({ color: '#ff2b2b' });

  // Grounded contact shadow disc
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.8),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.08;
  car.add(shadowDisc);

  // Primary chassis hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.56, 4.55), bodyMat);
  hull.position.set(0, 0.62, 0);
  hull.castShadow = true;
  car.add(hull);

  // Low front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 0.65), trimMat);
  splitter.position.set(0, 0.36, 2.08);
  car.add(splitter);

  // Tapered hood wedge
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 1.45), bodyMat);
  hood.position.set(0, 0.88, 1.2);
  hood.rotation.x = 0.09;
  car.add(hood);

  // Cockpit canopy
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 1.85), canopyMat);
  cabin.position.set(0, 1.09, -0.15);
  car.add(cabin);

  // Side aero skirts
  const skirtGeo = new THREE.BoxGeometry(0.18, 0.18, 2.6);
  const leftSkirt = new THREE.Mesh(skirtGeo, trimMat);
  leftSkirt.position.set(-1.05, 0.38, 0);
  const rightSkirt = leftSkirt.clone();
  rightSkirt.position.x = 1.05;
  car.add(leftSkirt, rightSkirt);

  // Rear GT wing + twin uprights + endplates
  const wingDeck = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.08, 0.46), trimMat);
  wingDeck.position.set(0, 1.4, -2.02);
  wingDeck.rotation.x = 0.14;
  car.add(wingDeck);
  const strutGeo = new THREE.BoxGeometry(0.08, 0.48, 0.24);
  for (const sx of [-0.55, 0.55]) {
    const strut = new THREE.Mesh(strutGeo, trimMat);
    strut.position.set(sx, 1.15, -1.96);
    car.add(strut);
  }
  const endplateGeo = new THREE.BoxGeometry(0.06, 0.34, 0.56);
  for (const ex of [-1.09, 1.09]) {
    const ep = new THREE.Mesh(endplateGeo, bodyMat);
    ep.position.set(ex, 1.38, -2.02);
    car.add(ep);
  }

  // 4 Wheels + metallic hubs
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.34, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const wheelPositions: Array<[number, number, number]> = [
    [-0.98, 0.38, 1.42],
    [0.98, 0.38, 1.42],
    [-1.0, 0.38, -1.36],
    [1.0, 0.38, -1.36],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, wy, wz);
    w.castShadow = true;
    const h = new THREE.Mesh(hubGeo, rimMat);
    h.position.set(wx, wy, wz);
    car.add(w, h);
  }

  // Dual headlight bars (facing +Z in local frame)
  for (const hx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), headMat);
    hl.position.set(hx, 0.72, 2.28);
    car.add(hl);
  }
  // Full-width LED tail brake bar
  const tl = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.11, 0.08), tailMat);
  tl.position.set(0, 0.78, -2.28);
  car.add(tl);

  return car;
}

// Deterministic seeded PRNG for consistent tree/rock placement
function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildTrackWorld(
  textures: ProceduralTextureSet,
  isSoftwareGl: boolean,
  maxAnisotropy = 4,
  onAssetLoad?: () => void,
): BuiltTrackWorld {
  const root = new THREE.Group();
  const wireframeMaterials: THREE.MeshStandardMaterial[] = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    if (m instanceof THREE.MeshStandardMaterial) wireframeMaterials.push(m);
    return m;
  };

  // Sky dome
  const sky = createSkyDome();
  root.add(sky);

  // Sample closed track accurately at 400 stations (every 10 meters!)
  const samples = buildTrackSamples(400);

  // 1. CANYON TERRAIN MESH (extends wide to horizon fog)
  const terrainSize = 3600;
  const terrainSegs = isSoftwareGl ? 112 : 160;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs));
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
  const tColors = new Float32Array(tPos.count * 3);
  const colWet = new THREE.Color('#2a2d2f');
  const colBank = new THREE.Color('#6c6252');
  const colLow = new THREE.Color('#2b3b2e');
  const colMid = new THREE.Color('#4a453e');
  const colHigh = new THREE.Color('#6b5a52');
  const colTmp = new THREE.Color();
  const damZ = CONTROL_POINTS[9].z;

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    let y = getCanyonGroundHeight(x, z);

    // Carve a guaranteed clear roadbed corridor along EVERY station of the 4,000m track
    // so canyon walls/ridges never slice through or bury the asphalt anywhere.
    let nearestDistSq = Infinity;
    let nearestRoadY = y;
    let nearestHalfW = 10;
    for (let j = 0; j < samples.length; j += 2) {
      const s = samples[j];
      const dx = x - s.position.x;
      const dz = z - s.position.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestRoadY = s.position.y;
        nearestHalfW = s.widthM * 0.5;
      }
    }
    const nearestDist = Math.sqrt(nearestDistSq);
    const flatClearR = nearestHalfW + 26;
    const blendOuterR = nearestHalfW + 78;
    const targetFloorY = Math.max(-4.5, nearestRoadY - 3.6);
    if (nearestDist < flatClearR && y > targetFloorY) {
      y = targetFloorY;
    } else if (nearestDist < blendOuterR && y > targetFloorY) {
      const t = (nearestDist - flatClearR) / (blendOuterR - flatClearR);
      const smooth = t * t * (3 - 2 * t);
      y = targetFloorY + (y - targetFloorY) * smooth;
    }

    // Keep the earthen Start/Finish hillside terrace neatly tucked below road level (20m)
    const dStart = Math.abs(z - CONTROL_POINTS[0].z);
    if (x > -240 && x < 245 && dStart < 105) {
      y = Math.min(y, 18.4);
    }

    // Flatten a clean pocket beneath the Turbine Bowl basin (510, 425) so terrain never clips its water floor
    const dBasin = Math.hypot(x - 510, z - 425);
    if (dBasin < 68) {
      y = Math.min(y, 9.0);
    } else if (dBasin < 105) {
      const tb = (dBasin - 68) / (105 - 68);
      const sb = tb * tb * (3 - 2 * tb);
      y = Math.min(y, 9.0 + (y - 9.0) * sb);
    }

    tPos.setY(i, y);

    // Biome + shoreline vertex colors (wet river gravel -> valley pine green -> rocky ridges)
    const isNorth = z < damZ;
    if (!isNorth && y < RIVER_WATER_Y + 0.6) {
      colTmp.copy(colWet);
    } else if (!isNorth && y < RIVER_WATER_Y + 5.2) {
      colTmp.copy(colWet).lerp(colBank, (y - (RIVER_WATER_Y + 0.6)) / 4.6);
    } else if (isNorth && y > RESERVOIR_WATER_Y - 1.5 && y < RESERVOIR_WATER_Y + 6.5) {
      colTmp.copy(colBank).lerp(colHigh, (y - (RESERVOIR_WATER_Y - 1.5)) / 8.0);
    } else if (y < 14) {
      colTmp.copy(colBank).lerp(colLow, Math.max(0, (y - (RIVER_WATER_Y + 5.2)) / 6.0));
    } else if (y < 30) {
      colTmp.copy(colLow).lerp(colMid, (y - 14) / 16);
    } else {
      colTmp.copy(colMid).lerp(colHigh, Math.min(1, (y - 30) / 72));
    }
    tColors[i * 3] = colTmp.r;
    tColors[i * 3 + 1] = colTmp.g;
    tColors[i * 3 + 2] = colTmp.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();
  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  root.add(terrainMesh);

  // Reservoir lake tucked cleanly behind the concrete dam face & natural mountain fjord banks
  const reservoirGeo = trackGeo(new THREE.PlaneGeometry(2400, 1500, 1, 1));
  reservoirGeo.rotateX(-Math.PI / 2);
  const waterMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#173654',
      roughness: 0.16,
      metalness: 0.58,
      envMapIntensity: 0.95,
    }),
  );
  const reservoirMesh = new THREE.Mesh(reservoirGeo, waterMat);
  reservoirMesh.position.set(60, RESERVOIR_WATER_Y, damZ - 766);
  reservoirMesh.receiveShadow = true;
  root.add(reservoirMesh);

  // Winding spillway plunge pool + discharge river tucked inside the sculpted gorge channel
  // flowing cleanly beneath the Cable-Stayed Bridge and disappearing east between canyon walls.
  const riverGeo = trackGeo(new THREE.PlaneGeometry(2300, 660, 1, 1));
  riverGeo.rotateX(-Math.PI / 2);
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.position.set(920, RIVER_WATER_Y, damZ + 335);
  riverMesh.receiveShadow = true;
  root.add(riverMesh);

  // 3. MAIN ROAD RIBBON (with concrete slab underside) + CURBS + BARRIERS
  const roadGeo = trackGeo(
    buildTrackRibbonGeometry(samples, (s) => [s.widthM * 0.5, s.widthM * 0.5], 0, 1.35),
  );
  const roadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.asphaltMap,
      roughnessMap: textures.asphaltRoughMap,
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.28,
    }),
  );
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.castShadow = !isSoftwareGl;
  root.add(roadMesh);

  // Concrete shoulder aprons & rumble curbs (left & right)
  const curbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.curbMap,
      roughness: 0.72,
      metalness: 0.05,
    }),
  );
  const leftCurbGeo = trackGeo(
    buildTrackRibbonGeometry(samples, (s) => [s.widthM * 0.5 + 1.4, -s.widthM * 0.5], 0.05, 0.55),
  );
  const rightCurbGeo = trackGeo(
    buildTrackRibbonGeometry(samples, (s) => [-s.widthM * 0.5, s.widthM * 0.5 + 1.4], 0.05, 0.55),
  );
  root.add(new THREE.Mesh(leftCurbGeo, curbMat), new THREE.Mesh(rightCurbGeo, curbMat));

  // Low concrete safety walls along edges (offset slightly outward)
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7c8594',
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  const leftWallGeo = trackGeo(
    buildTrackRibbonGeometry(samples, (s) => [s.widthM * 0.5 + 2.25, -s.widthM * 0.5 - 1.45], 1.15, 1.25),
  );
  const rightWallGeo = trackGeo(
    buildTrackRibbonGeometry(samples, (s) => [-s.widthM * 0.5 - 1.45, s.widthM * 0.5 + 2.25], 1.15, 1.25),
  );
  root.add(new THREE.Mesh(leftWallGeo, wallMat), new THREE.Mesh(rightWallGeo, wallMat));

  // Checkered Start/Finish line decal (0m)
  const s0 = sampleTrackAtDistance(0);
  const startDecal = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(s0.widthM * 0.96, 4.6)),
    new THREE.MeshBasicMaterial({
      map: textures.startLineMap,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const startMat4 = makeMatrix(
    toVec3(s0.position).addScaledVector(toVec3(s0.up), 0.14),
    toVec3(s0.right),
    toVec3(s0.up),
    toVec3(s0.tangent),
  );
  startDecal.applyMatrix4(startMat4);
  // Rotate local plane from XY to XZ aligned with track up (+Y)
  startDecal.rotateX(-Math.PI / 2);
  root.add(startDecal);

  // Structural road support piers under elevated track segments (excluding bridge & dam which have custom mega-structures)
  const pierGeo = trackGeo(new THREE.BoxGeometry(5.5, 1, 5.5));
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.concreteGridMap,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );
  const pierMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  for (let d = 0; d < TRACK_LENGTH_M; d += 70) {
    if ((d > 1580 && d < 2240) || (d > 2490 && d < 2920)) continue; // Dam & Bridge have own mega-structure
    const s = sampleTrackAtDistance(d);
    const gH = getCanyonGroundHeight(s.position.x, s.position.z);
    const pierH = Math.max(4, s.position.y - 1.1 - Math.min(gH, s.position.y - 2));
    dummy.position.set(s.position.x, s.position.y - 1.2 - pierH * 0.5, s.position.z);
    dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
    dummy.scale.set(1, pierH, 1);
    dummy.updateMatrix();
    pierMatrices.push(dummy.matrix.clone());
  }
  const piersInst = new THREE.InstancedMesh(pierGeo, concreteMat, pierMatrices.length);
  pierMatrices.forEach((m, i) => piersInst.setMatrixAt(i, m));
  piersInst.instanceMatrix.needsUpdate = true;
  piersInst.computeBoundingSphere();
  root.add(piersInst);

  // 4. START/FINISH COMPLEX (0m – 480m)
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3c4556',
      roughness: 0.4,
      metalness: 0.72,
    }),
  );
  const glassGlowMat = new THREE.MeshStandardMaterial({
    color: '#ffd59a',
    emissive: '#f59e0b',
    emissiveIntensity: 0.9,
    roughness: 0.25,
    metalness: 0.1,
  });
  materials.push(glassGlowMat);

  // Hero Start/Finish Overhead Gantry (0m) + Main Grandstand (inside pitBase)
  const sPit = sampleTrackAtDistance(85);
  const startStructures = buildStartStructures(
    s0.widthM,
    sPit.widthM,
    maxAnisotropy,
    isSoftwareGl,
    onAssetLoad,
  );
  const gantry = startStructures.gantryGroup;
  gantry.applyMatrix4(
    makeMatrix(toVec3(s0.position), toVec3(s0.right), toVec3(s0.up), toVec3(s0.tangent)),
  );
  root.add(gantry);
  beaconMeshes.push(...startStructures.beaconMeshes);

  // Main Pit Building (South / +X) + Hero Main Grandstand (North / -X)
  const pitBase = new THREE.Group();
  pitBase.applyMatrix4(
    makeMatrix(toVec3(sPit.position), toVec3(sPit.right), toVec3(sPit.up), toVec3(sPit.tangent)),
  );
  // Grounded paddock terrace anchored deep into the sculpted hillside plateau
  // (tapered stone/concrete apron skirt eliminates the floating-box look).
  const plateauSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(82, 8.5, 224)), concreteMat);
  plateauSlab.position.set(0, -5.05, 18);
  plateauSlab.receiveShadow = true;
  pitBase.add(plateauSlab);

  const skirtGeo = trackGeo(new THREE.CylinderGeometry(1, 1.15, 8.6, 4));
  skirtGeo.rotateY(Math.PI / 4);
  const lowerRetainingSkirt = new THREE.Mesh(
    skirtGeo,
    trackMat(new THREE.MeshStandardMaterial({ color: '#524b45', roughness: 0.95, metalness: 0.04, flatShading: true })),
  );
  lowerRetainingSkirt.scale.set(58, 1, 158.4);
  lowerRetainingSkirt.position.set(0, -5.9, 18);
  pitBase.add(lowerRetainingSkirt);

  const padEdgeLip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(84, 0.55, 226)), wallMat);
  padEdgeLip.position.set(0, -1.05, 18);
  pitBase.add(padEdgeLip);

  // Hero Vertical Slice: Detailed Race Control Tower & Pit Garage Complex
  const controlComplex = buildControlComplex(
    sPit.widthM,
    maxAnisotropy,
    isSoftwareGl,
    textures,
    onAssetLoad,
  );
  pitBase.add(controlComplex.group);
  beaconMeshes.push(...controlComplex.beaconMeshes);

  // Hero Main Grandstand opposite the pit lane (replaces blocky 4-step box & floating roof)
  pitBase.add(startStructures.grandstandGroup);
  root.add(pitBase);

  // 5. SECTOR 1 — CHEVRON TURN 1 & UPHILL PENSTOCK PIPES (480m – 1,120m)
  const chevMat = new THREE.MeshBasicMaterial({ map: textures.chevronMap });
  materials.push(chevMat);
  const chevGeo = trackGeo(new THREE.BoxGeometry(7.2, 2.4, 0.4));
  for (let d = 520; d <= 730; d += 34) {
    const s = sampleTrackAtDistance(d);
    const sign = new THREE.Mesh(chevGeo, chevMat);
    const pos = toVec3(s.position).addScaledVector(toVec3(s.right), -(s.widthM * 0.5 + 3.2)).addScaledVector(toVec3(s.up), 2.5);
    sign.position.copy(pos);
    sign.lookAt(toVec3(s.position).addScaledVector(toVec3(s.tangent), -20));
    root.add(sign);
  }

  // Also add chevrons at Turn 4 heavy braking (2260–2440m)
  for (let d = 2260; d <= 2450; d += 32) {
    const s = sampleTrackAtDistance(d);
    const sign = new THREE.Mesh(chevGeo, chevMat);
    const pos = toVec3(s.position).addScaledVector(toVec3(s.right), -(s.widthM * 0.5 + 3.8)).addScaledVector(toVec3(s.up), 2.6);
    sign.position.copy(pos);
    sign.lookAt(toVec3(s.position).addScaledVector(toVec3(s.tangent), -20));
    root.add(sign);
  }

  // 3 Giant rusted-steel penstock water pipes climbing alongside uphill straight (770–1110m)
  const pipeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8d5336',
      roughness: 0.62,
      metalness: 0.55,
    }),
  );
  for (const lane of [0, 1, 2]) {
    const pts: THREE.Vector3[] = [];
    for (let d = 760; d <= 1120; d += 30) {
      const s = sampleTrackAtDistance(d);
      pts.push(
        toVec3(s.position)
          .addScaledVector(toVec3(s.right), -(s.widthM * 0.5 + 7.5 + lane * 4.4))
          .addScaledVector(toVec3(s.up), 3.6),
      );
    }
    const pCurve = new THREE.CatmullRomCurve3(pts);
    const pGeo = trackGeo(new THREE.TubeGeometry(pCurve, 28, 1.7, 10, false));
    root.add(new THREE.Mesh(pGeo, pipeMat));
  }

  // 6. HERO ECHO / RESONANCE TUNNEL («تونل طنین», 1,120m – 1,470m)
  const echoTunnel = buildEchoTunnel(maxAnisotropy, isSoftwareGl, onAssetLoad);
  root.add(echoTunnel.group);
  beaconMeshes.push(...echoTunnel.beaconMeshes);

  // 7. HERO SIGNATURE DAM CREST & ANIMATED SPILLWAYS (1,600m – 2,220m)
  const damCrest = buildDamCrest(maxAnisotropy, isSoftwareGl, onAssetLoad);
  root.add(damCrest.group);
  beaconMeshes.push(...damCrest.beaconMeshes);

  // 8. TURN 4 TIRE BARRIER STACKS (2,240m – 2,460m)
  const tireStackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#1b1d24', roughness: 0.95, metalness: 0.05 }),
  );
  const tireGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.1, 1.8, 10));
  for (let d = 2235; d <= 2475; d += 12) {
    const s = sampleTrackAtDistance(d);
    const stack = new THREE.Mesh(tireGeo, tireStackMat);
    stack.position.copy(
      toVec3(s.position).addScaledVector(toVec3(s.right), -(s.widthM * 0.5 + 3.0)).addScaledVector(toVec3(s.up), 0.9),
    );
    root.add(stack);
  }

  // 9. CABLE-STAYED BRIDGE («پل معلق», 2,490m – 2,910m)
  const bridgeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd6e0',
      roughness: 0.45,
      metalness: 0.38,
    }),
  );
  const cableLineMat = new THREE.LineBasicMaterial({ color: '#dbeafe', transparent: true, opacity: 0.85 });
  materials.push(cableLineMat);
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff3b30' });
  materials.push(beaconMat);

  const pylonDistances = [2585, 2815];
  const cablePositions: number[] = [];

  for (const pd of pylonDistances) {
    const s = sampleTrackAtDistance(pd);
    const pylonGroup = new THREE.Group();
    pylonGroup.applyMatrix4(
      makeMatrix(toVec3(s.position), toVec3(s.right), toVec3(s.up), toVec3(s.tangent)),
    );
    const halfSpan = s.widthM * 0.5 + 3.2;
    const towerH = 66;
    const legGeo = trackGeo(new THREE.BoxGeometry(3.4, towerH + s.position.y, 4.6));
    for (const sx of [-halfSpan, halfSpan]) {
      const leg = new THREE.Mesh(legGeo, bridgeWhiteMat);
      leg.position.set(sx, (towerH - s.position.y) * 0.5, 0);
      leg.castShadow = true;
      pylonGroup.add(leg);

      // Red aviation beacon atop each pylon
      const beacon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.15, 10, 8)), beaconMat);
      beacon.position.set(sx, towerH + 1.4, 0);
      pylonGroup.add(beacon);
      beaconMeshes.push(beacon);
    }
    // Cross-braces connecting twin H-pylon legs
    const cb1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(halfSpan * 2 + 2, 3.2, 3.4)), bridgeWhiteMat);
    cb1.position.set(0, 26, 0);
    const cb2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(halfSpan * 2 + 2, 3.2, 3.4)), bridgeWhiteMat);
    cb2.position.set(0, 56, 0);
    pylonGroup.add(cb1, cb2);
    root.add(pylonGroup);

    // Fan tension cables fore & aft from pylon tops to deck anchors
    for (const sx of [-halfSpan, halfSpan]) {
      const anchorTop = toVec3(s.position)
        .addScaledVector(toVec3(s.right), sx)
        .addScaledVector(toVec3(s.up), 54);
      for (let k = 1; k <= 7; k++) {
        for (const dir of [-1, 1]) {
          const deckD = pd + dir * (k * 16);
          if (deckD < 2480 || deckD > 2920) continue;
          const ds = sampleTrackAtDistance(deckD);
          const deckAnchor = toVec3(ds.position)
            .addScaledVector(toVec3(ds.right), sx * 0.88)
            .addScaledVector(toVec3(ds.up), 1.2);
          cablePositions.push(anchorTop.x, anchorTop.y, anchorTop.z, deckAnchor.x, deckAnchor.y, deckAnchor.z);
        }
      }
    }
  }
  const cablesGeo = trackGeo(new THREE.BufferGeometry());
  cablesGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePositions, 3));
  root.add(new THREE.LineSegments(cablesGeo, cableLineMat));

  // 10. PINE FOREST — BOTH 3D COMPOSITE TREES AND ALPHA-CUTOUT X-TREES!
  const threeDPinesGroup = new THREE.Group();
  threeDPinesGroup.name = 'ThreeDPines';
  const xTreesGroup = new THREE.Group();
  xTreesGroup.name = 'XTreeBillboards';

  interface TreeSpot {
    x: number;
    y: number;
    z: number;
    scale: number;
    rotY: number;
    tint: THREE.Color;
  }
  const rng = makeRng(202612);
  const treeSpots: TreeSpot[] = [];

  // Dense forest corridor lining the downhill S-curves (3040–3460m) + canyon slopes
  for (let d = 3000; d <= 3460; d += 14) {
    const s = sampleTrackAtDistance(d);
    for (const side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const off = s.widthM * 0.5 + 10 + row * 12 + rng() * 6;
        const tx = s.position.x + s.right.x * side * off + (rng() - 0.5) * 6;
        const tz = s.position.z + s.right.z * side * off + (rng() - 0.5) * 6;
        const ty = Math.min(getCanyonGroundHeight(tx, tz), s.position.y - 0.6 + row * 1.4);
        treeSpots.push({
          x: tx,
          y: Math.max(0, ty),
          z: tz,
          scale: 0.85 + rng() * 0.55,
          rotY: rng() * Math.PI * 2,
          tint: new THREE.Color().setHSL(0.36 + (rng() - 0.5) * 0.04, 0.32, 0.72 + rng() * 0.25),
        });
      }
    }
  }
  // Additional scattered hillside pines along Sector 1 approach (520–1060m)
  for (let d = 520; d <= 1060; d += 26) {
    const s = sampleTrackAtDistance(d);
    for (let row = 0; row < 2; row++) {
      const off = s.widthM * 0.5 + 14 + row * 14 + rng() * 8;
      const tx = s.position.x + s.right.x * off;
      const tz = s.position.z + s.right.z * off;
      const ty = Math.max(0, Math.min(getCanyonGroundHeight(tx, tz), s.position.y - 1.5));
      treeSpots.push({
        x: tx,
        y: ty,
        z: tz,
        scale: 0.9 + rng() * 0.45,
        rotY: rng() * Math.PI * 2,
        tint: new THREE.Color().setHSL(0.37, 0.28, 0.76 + rng() * 0.2),
      });
    }
  }

  // A. Multi-tier composite 3D Pine trees (InstancedMesh: trunk + 3 stacked cone whorls)
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.85, 5.2, 6));
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4d3626', roughness: 0.95 }));
  const whorl1Geo = trackGeo(new THREE.ConeGeometry(4.4, 8.2, 7));
  const whorl2Geo = trackGeo(new THREE.ConeGeometry(3.4, 7.0, 7));
  const whorl3Geo = trackGeo(new THREE.ConeGeometry(2.2, 5.6, 7));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: '#26533c', roughness: 0.86, flatShading: true }));

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpots.length);
  const w1Inst = new THREE.InstancedMesh(whorl1Geo, pineMat, treeSpots.length);
  const w2Inst = new THREE.InstancedMesh(whorl2Geo, pineMat, treeSpots.length);
  const w3Inst = new THREE.InstancedMesh(whorl3Geo, pineMat, treeSpots.length);

  treeSpots.forEach((t, i) => {
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);

    dummy.position.set(t.x, t.y + 2.6 * t.scale, t.z);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, t.y + 7.2 * t.scale, t.z);
    dummy.updateMatrix();
    w1Inst.setMatrixAt(i, dummy.matrix);
    w1Inst.setColorAt(i, t.tint);

    dummy.position.set(t.x, t.y + 11.4 * t.scale, t.z);
    dummy.updateMatrix();
    w2Inst.setMatrixAt(i, dummy.matrix);
    w2Inst.setColorAt(i, t.tint);

    dummy.position.set(t.x, t.y + 15.0 * t.scale, t.z);
    dummy.updateMatrix();
    w3Inst.setMatrixAt(i, dummy.matrix);
    w3Inst.setColorAt(i, t.tint);
  });
  for (const inst of [trunksInst, w1Inst, w2Inst, w3Inst]) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  }
  threeDPinesGroup.add(trunksInst, w1Inst, w2Inst, w3Inst);
  root.add(threeDPinesGroup);

  // B. Alpha-cutout Cross-Plane X-Tree billboards (two perpendicular planes!)
  const planeA = new THREE.PlaneGeometry(11.5, 18.2);
  const planeB = new THREE.PlaneGeometry(11.5, 18.2);
  planeB.rotateY(Math.PI / 2);
  // Merge manually into single 8-vertex X-Tree geometry
  const xPosA = (planeA.attributes.position as THREE.BufferAttribute).array as Float32Array;
  const xPosB = (planeB.attributes.position as THREE.BufferAttribute).array as Float32Array;
  const xUvA = (planeA.attributes.uv as THREE.BufferAttribute).array as Float32Array;
  const xUvB = (planeB.attributes.uv as THREE.BufferAttribute).array as Float32Array;
  const xPositions = new Float32Array(xPosA.length + xPosB.length);
  xPositions.set(xPosA, 0);
  xPositions.set(xPosB, xPosA.length);
  const xUvs = new Float32Array(xUvA.length + xUvB.length);
  xUvs.set(xUvA, 0);
  xUvs.set(xUvB, xUvA.length);
  const xIndices = [0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5];
  const xTreeGeo = trackGeo(new THREE.BufferGeometry());
  xTreeGeo.setAttribute('position', new THREE.BufferAttribute(xPositions, 3));
  xTreeGeo.setAttribute('uv', new THREE.BufferAttribute(xUvs, 2));
  xTreeGeo.setIndex(xIndices);
  xTreeGeo.computeVertexNormals();
  planeA.dispose();
  planeB.dispose();

  const xTreeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.pineXTreeMap,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.85,
      metalness: 0.0,
    }),
  );
  const xTreeInst = new THREE.InstancedMesh(xTreeGeo, xTreeMat, treeSpots.length);
  treeSpots.forEach((t, i) => {
    dummy.position.set(t.x, t.y + 8.6 * t.scale, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    xTreeInst.setMatrixAt(i, dummy.matrix);
    xTreeInst.setColorAt(i, t.tint);
  });
  xTreeInst.instanceMatrix.needsUpdate = true;
  if (xTreeInst.instanceColor) xTreeInst.instanceColor.needsUpdate = true;
  xTreeInst.computeBoundingSphere();
  xTreesGroup.add(xTreeInst);
  xTreesGroup.visible = false; // Default starts with 3D pines; user toggles directly to compare!
  root.add(xTreesGroup);

  // 11. TURBINE BOWL CAROUSEL (3,420m – 3,740m)
  // Positioned strictly inside the wide clear pocket of the Turbine Bowl (> 100m clearance from every road!)
  const basinCenter = new THREE.Vector3(510, 10.5, 425);

  const basinRim = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(54, 58, 12, 28, 1, true)),
    concreteMat,
  );
  basinRim.position.set(basinCenter.x, 8.0, basinCenter.z);
  basinRim.material = concreteMat;
  root.add(basinRim);
  const basinFloor = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(53, 28)), waterMat);
  basinFloor.rotation.x = -Math.PI / 2;
  basinFloor.position.set(basinCenter.x, 12.2, basinCenter.z);
  root.add(basinFloor);

  // Rotating hydroelectric turbine rotor safely enclosed inside the concrete basin rim (radius 40m < rim 54m)
  const turbineRotor = new THREE.Group();
  turbineRotor.position.set(basinCenter.x, 13.0, basinCenter.z);
  const hub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(8.5, 10, 5.5, 16)), steelMat);
  turbineRotor.add(hub);
  const bladeGeo = trackGeo(new THREE.BoxGeometry(36, 1.4, 5.2));
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(bladeGeo, pipeMat);
    blade.position.y = 0.6;
    blade.rotation.y = (i / 6) * Math.PI * 2;
    blade.translateX(22);
    turbineRotor.add(blade);
  }
  root.add(turbineRotor);

  // Stadium floodlight masts safely ringing outside the concrete rim (r = 66m, > 85m clear of all roads)
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    const mx = basinCenter.x + Math.cos(ang) * 66;
    const mz = basinCenter.z + Math.sin(ang) * 66;
    const mast = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 34, 1.4)), steelMat);
    mast.position.set(mx, 27, mz);
    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.5, 2.5, 1.4)), glassGlowMat);
    head.position.set(mx, 43.5, mz);
    head.lookAt(basinCenter.x, 12, basinCenter.z);
    root.add(mast, head);
  }

  // 12. INDUSTRIAL YARD & CONTAINERS (3,740m – 3,900m)
  const sInd = sampleTrackAtDistance(3810);
  const indGroup = new THREE.Group();
  indGroup.applyMatrix4(
    makeMatrix(toVec3(sInd.position), toVec3(sInd.right), toVec3(sInd.up), toVec3(sInd.tangent)),
  );
  // Turbine Hall building safely outside left barrier
  const hall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28, 22, 54)), concreteMat);
  hall.position.set(-sInd.widthM * 0.5 - 26, 10, 0);
  indGroup.add(hall);
  const hallWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(28.5, 3.2, 42)), glassGlowMat);
  hallWin.position.set(-sInd.widthM * 0.5 - 26, 16, 0);
  indGroup.add(hallWin);

  // Colorful shipping container stacks outside opposite edge (high visual contrast landmark!)
  const contColors = ['#ea580c', '#0284c7', '#e2e8f0'];
  const contGeo = trackGeo(new THREE.BoxGeometry(3.2, 3.2, 12.2));
  contColors.forEach((hex, idx) => {
    const cMat = trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.65, metalness: 0.25 }));
    const c1 = new THREE.Mesh(contGeo, cMat);
    c1.position.set(sInd.widthM * 0.5 + 10 + idx * 4.2, 1.6, -10 + idx * 4);
    indGroup.add(c1);
    if (idx < 2) {
      const c2 = new THREE.Mesh(contGeo, cMat);
      c2.position.set(sInd.widthM * 0.5 + 10 + idx * 4.2, 4.85, -8 + idx * 4);
      indGroup.add(c2);
    }
  });
  root.add(indGroup);

  // Spectator overhead footbridge aligned directly perpendicular to track station 3835m (both legs safely outside barriers!)
  const sFoot = sampleTrackAtDistance(3835);
  const footGroup = new THREE.Group();
  footGroup.applyMatrix4(
    makeMatrix(toVec3(sFoot.position), toVec3(sFoot.right), toVec3(sFoot.up), toVec3(sFoot.tangent)),
  );
  const fHalf = sFoot.widthM * 0.5 + 5.2;
  const footDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(fHalf * 2 + 2.4, 2.8, 4.6)), bridgeWhiteMat);
  footDeck.position.set(0, 10.6, 0);
  footGroup.add(footDeck);
  for (const fx of [-fHalf, fHalf]) {
    const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 9.4, 4.0)), steelMat);
    leg.position.set(fx, 4.5, 0);
    footGroup.add(leg);
  }
  root.add(footGroup);

  // 13. SECTOR GUIDES & ELEVATION MARKERS (Toggleable greybox overlay)
  const guidesGroup = new THREE.Group();
  const sectorColors = [
    new THREE.Color('#f59e0b'), // S1 amber
    new THREE.Color('#38bdf8'), // S2 cyan
    new THREE.Color('#22c55e'), // S3 green
  ];
  // Colored racing centerline strip
  const linePts: THREE.Vector3[] = [];
  const lineCols: number[] = [];
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    linePts.push(toVec3(s.position).addScaledVector(toVec3(s.up), 0.32));
    const c = sectorColors[s.sector - 1];
    lineCols.push(c.r, c.g, c.b);
  }
  const centerLineGeo = trackGeo(new THREE.BufferGeometry().setFromPoints(linePts));
  centerLineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCols, 3));
  const centerLineMat = new THREE.LineBasicMaterial({ vertexColors: true });
  materials.push(centerLineMat);
  guidesGroup.add(new THREE.Line(centerLineGeo, centerLineMat));

  // Glowing sector boundary portals (at S2=1600m, S3=3060m)
  for (const boundary of [
    { d: 1600, color: '#38bdf8' },
    { d: 3060, color: '#22c55e' },
  ]) {
    const sb = sampleTrackAtDistance(boundary.d);
    const bMat = new THREE.MeshBasicMaterial({ color: boundary.color, transparent: true, opacity: 0.72 });
    materials.push(bMat);
    const gate = new THREE.Group();
    gate.applyMatrix4(makeMatrix(toVec3(sb.position), toVec3(sb.right), toVec3(sb.up), toVec3(sb.tangent)));
    const bw = sb.widthM * 0.5 + 1.8;
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(bw * 2, 0.85, 0.85)), bMat);
    beam.position.y = 8.8;
    gate.add(beam);
    for (const sx of [-bw, bw]) {
      const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 9, 0.65)), bMat);
      post.position.set(sx, 4.5, 0);
      gate.add(post);
    }
    guidesGroup.add(gate);
  }

  // Subtle vertical elevation reference pins every 200m
  const pinLinePos: number[] = [];
  for (let d = 0; d < TRACK_LENGTH_M; d += 200) {
    const s = sampleTrackAtDistance(d);
    const gh = Math.min(getCanyonGroundHeight(s.position.x, s.position.z), s.position.y - 2);
    pinLinePos.push(s.position.x, gh, s.position.z, s.position.x, s.position.y - 1.4, s.position.z);
  }
  const pinGeo = trackGeo(new THREE.BufferGeometry());
  pinGeo.setAttribute('position', new THREE.Float32BufferAttribute(pinLinePos, 3));
  const pinMat = new THREE.LineBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.45 });
  materials.push(pinMat);
  guidesGroup.add(new THREE.LineSegments(pinGeo, pinMat));

  // Verify section palette array stays imported
  void TRACK_SECTIONS;
  root.add(guidesGroup);

  // 14. PROTOTYPE RACER VEHICLE
  const carGroup = createBlockoutCar(textures);
  root.add(carGroup);

  return {
    root,
    carGroup,
    turbineRotor,
    tunnelFanRotors: echoTunnel.fanRotors,
    threeDPinesGroup,
    xTreesGroup,
    guidesGroup,
    wireframeMaterials,
    beaconMeshes,
    spillwayTexture: damCrest.spillwayTexture,
    dispose: () => {
      controlComplex.dispose();
      startStructures.dispose();
      damCrest.dispose();
      echoTunnel.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      sky.geometry.dispose();
      (sky.material as THREE.Material).dispose();
    },
  };
}
