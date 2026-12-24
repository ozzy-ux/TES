export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type SectorId = 1 | 2 | 3;

export interface TrackSectionSpec {
  id: string;
  sector: SectorId;
  sectorLabel: string;
  name: string;
  startM: number;
  endM: number;
  accentHex: string;
}

export interface LandmarkSpec {
  id: string;
  label: string;
  distanceM: number;
  sector: SectorId;
  summary: string;
}

export interface TrackSample {
  t: number; // 0..1 normalized along loop
  distanceM: number; // 0..4000 m
  position: Vec3;
  tangent: Vec3; // unit forward vector
  right: Vec3; // unit horizontal right vector (cross tangent, up)
  up: Vec3; // banked normal vector
  widthM: number;
  bankDeg: number; // positive = banks inward (toward curve center)
  gradePct: number; // slope %
  curvature: number; // signed horizontal curvature
  sector: SectorId;
  sectionName: string;
}

export const TARGET_TRACK_LENGTH_M = 4000;
export const RESERVOIR_WATER_Y = 81.5;
export const RIVER_WATER_Y = 3.2;
export const CANYON_FLOOR_Y = 0;

export const TRACK_SECTIONS: TrackSectionSpec[] = [
  {
    id: 'start',
    sector: 1,
    sectorLabel: 'سکتور ۱',
    name: 'خط استارت و کفی اصلی',
    startM: 0,
    endM: 480,
    accentHex: '#f59e0b',
  },
  {
    id: 'turn1',
    sector: 1,
    sectorLabel: 'سکتور ۱',
    name: 'پیچ ۱ · ورودی صخره',
    startM: 480,
    endM: 760,
    accentHex: '#f59e0b',
  },
  {
    id: 'penstock',
    sector: 1,
    sectorLabel: 'سکتور ۱',
    name: 'گلوگاه توربین (سربالایی)',
    startM: 760,
    endM: 1120,
    accentHex: '#f59e0b',
  },
  {
    id: 'tunnel',
    sector: 1,
    sectorLabel: 'سکتور ۱',
    name: 'پیچ ۲ · تونل طنین',
    startM: 1120,
    endM: 1470,
    accentHex: '#f59e0b',
  },
  {
    id: 'tunnel-exit',
    sector: 1,
    sectorLabel: 'سکتور ۱',
    name: 'پیچ ۳ · خروج از تونل',
    startM: 1470,
    endM: 1600,
    accentHex: '#f59e0b',
  },
  {
    id: 'dam-crest',
    sector: 2,
    sectorLabel: 'سکتور ۲',
    name: 'تاجِ سد (کفی پرسرعت)',
    startM: 1600,
    endM: 2220,
    accentHex: '#38bdf8',
  },
  {
    id: 'turn4',
    sector: 2,
    sectorLabel: 'سکتور ۲',
    name: 'پیچ ۴ · زانوی بتن',
    startM: 2220,
    endM: 2490,
    accentHex: '#38bdf8',
  },
  {
    id: 'bridge',
    sector: 2,
    sectorLabel: 'سکتور ۲',
    name: 'پل معلق درّه',
    startM: 2490,
    endM: 2910,
    accentHex: '#38bdf8',
  },
  {
    id: 'turn5',
    sector: 2,
    sectorLabel: 'سکتور ۲',
    name: 'پیچ ۵ · پایه شرقی',
    startM: 2910,
    endM: 3060,
    accentHex: '#38bdf8',
  },
  {
    id: 'forest-s',
    sector: 3,
    sectorLabel: 'سکتور ۳',
    name: 'مارپیچ کاج‌ها',
    startM: 3060,
    endM: 3420,
    accentHex: '#22c55e',
  },
  {
    id: 'turbine-bowl',
    sector: 3,
    sectorLabel: 'سکتور ۳',
    name: 'پیچ ۹ · دیگِ توربین',
    startM: 3420,
    endM: 3740,
    accentHex: '#22c55e',
  },
  {
    id: 'industrial',
    sector: 3,
    sectorLabel: 'سکتور ۳',
    name: 'شیکین تأسیسات صنعتی',
    startM: 3740,
    endM: 3900,
    accentHex: '#22c55e',
  },
  {
    id: 'final-turn',
    sector: 3,
    sectorLabel: 'سکتور ۳',
    name: 'پیچ ۱۲ · ورود به خط پایان',
    startM: 3900,
    endM: 4000,
    accentHex: '#22c55e',
  },
];

export const LANDMARKS: LandmarkSpec[] = [
  { id: 'start', label: 'استارت', distanceM: 80, sector: 1, summary: 'عرض ۱۸ متر · سکوی اصلی' },
  { id: 'control-tower', label: 'برج کنترل', distanceM: 52, sector: 1, summary: 'اتاق کنترل و پیت استارت' },
  { id: 'tunnel', label: 'تونل طنین', distanceM: 1290, sector: 1, summary: 'عرض ۱۴ متر · خروجی کور' },
  { id: 'dam', label: 'تاجِ سد', distanceM: 1900, sector: 2, summary: 'ارتفاع ۹۰ متر · نقطه اوج' },
  { id: 'bridge', label: 'پل معلق', distanceM: 2700, sector: 2, summary: 'عبور کابلی از روی درّه' },
  { id: 'forest', label: 'مارپیچ کاج‌ها', distanceM: 3220, sector: 3, summary: 'تست درخت سه‌بعدی و X-Tree' },
  { id: 'bowl', label: 'دیگ توربین', distanceM: 3580, sector: 3, summary: 'عرض ۱۹ متر · شیب ۸ درجه' },
];

// Raw clockwise control points (x, elevation y, z) before exact arc-length scaling.
// North = -Z, South = +Z, East = +X, West = -X.
const RAW_CONTROL_POINTS: Vec3[] = [
  { x: 160, y: 20, z: 320 },    // P0: Start/Finish (heading West)
  { x: -60, y: 20, z: 320 },    // P1: Mid main straight
  { x: -270, y: 20, z: 315 },   // P2: Braking for Turn 1
  { x: -410, y: 28, z: 240 },   // P3: Turn 1 apex (Right)
  { x: -465, y: 40, z: 100 },   // P4: Exit Turn 1
  { x: -480, y: 54, z: -80 },   // P5: Uphill penstock straight
  { x: -455, y: 68, z: -245 },  // P6: Tunnel entrance
  { x: -355, y: 83, z: -370 },  // P7: Blind curved tunnel
  { x: -200, y: 90, z: -405 },  // P8: Tunnel exit / Peak +90m
  { x: 80, y: 90, z: -405 },    // P9: Mid Dam Crest (heading East)
  { x: 345, y: 90, z: -395 },   // P10: End Dam Crest
  { x: 480, y: 84, z: -310 },   // P11: Turn 4 heavy braking (Right)
  { x: 495, y: 76, z: -165 },   // P12: Cable bridge north abutment
  { x: 490, y: 63, z: 10 },     // P13: Mid cable bridge
  { x: 485, y: 51, z: 165 },    // P14: Bridge south landing
  { x: 555, y: 38, z: 265 },    // P15: Turn 5 sweeping into forest
  { x: 615, y: 25, z: 385 },    // P16: Forest S-curve mid
  { x: 550, y: 15, z: 505 },    // P17: Forest drop exit
  { x: 435, y: 12, z: 520 },    // P18: Turbine Bowl entry (+12m lowest)
  { x: 330, y: 12, z: 455 },    // P19: Turbine Bowl mid (180° sweeping right)
  { x: 292, y: 16, z: 372 },    // P20: Industrial yard smooth sweep
  { x: 235, y: 19, z: 328 },    // P21: Final Turn 12 merging smoothly West
];

function catmullRomCentripetal(p0: Vec3, p1: Vec3, p2: Vec3, p3: Vec3, u: number): Vec3 {
  // Uniform/chordal blended Catmull-Rom keeps loops smooth with zero cusp overshoot
  const u2 = u * u;
  const u3 = u2 * u;
  const interp = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * u +
      (2 * a - 5 * b + 4 * c - d) * u2 +
      (-a + 3 * b - 3 * c + d) * u3);
  return {
    x: interp(p0.x, p1.x, p2.x, p3.x),
    y: interp(p0.y, p1.y, p2.y, p3.y),
    z: interp(p0.z, p1.z, p2.z, p3.z),
  };
}

function evalRawClosedSpline(points: Vec3[], t: number): Vec3 {
  const n = points.length;
  const wrapped = ((t % 1) + 1) % 1;
  const f = wrapped * n;
  const seg = Math.floor(f);
  const u = f - seg;
  const p0 = points[(seg - 1 + n) % n];
  const p1 = points[seg % n];
  const p2 = points[(seg + 1) % n];
  const p3 = points[(seg + 2) % n];
  return catmullRomCentripetal(p0, p1, p2, p3, u);
}

function computeLoopLength(points: Vec3[], subdivisions = 2000): number {
  let len = 0;
  let prev = evalRawClosedSpline(points, 0);
  for (let i = 1; i <= subdivisions; i++) {
    const cur = evalRawClosedSpline(points, i / subdivisions);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dz = cur.z - prev.z;
    len += Math.sqrt(dx * dx + dy * dy + dz * dz);
    prev = cur;
  }
  return len;
}

// Uniformly scale X/Z so total 3D arc length hits TARGET_TRACK_LENGTH_M (4,000 m),
// preserving exact Y elevation blueprint (+12m lowest to +90m Dam Crest).
function buildScaledControlPoints(): Vec3[] {
  let scale = 1.15;
  for (let iter = 0; iter < 5; iter++) {
    const trial = RAW_CONTROL_POINTS.map((p) => ({ x: p.x * scale, y: p.y, z: p.z * scale }));
    const len = computeLoopLength(trial, 1600);
    scale *= TARGET_TRACK_LENGTH_M / len;
  }
  return RAW_CONTROL_POINTS.map((p) => ({ x: p.x * scale, y: p.y, z: p.z * scale }));
}

export const CONTROL_POINTS: Vec3[] = buildScaledControlPoints();

function buildArcTable(samples = 1600): { s: number[]; total: number } {
  const s = new Array<number>(samples + 1);
  s[0] = 0;
  let prev = evalRawClosedSpline(CONTROL_POINTS, 0);
  for (let i = 1; i <= samples; i++) {
    const cur = evalRawClosedSpline(CONTROL_POINTS, i / samples);
    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dz = cur.z - prev.z;
    s[i] = s[i - 1] + Math.sqrt(dx * dx + dy * dy + dz * dz);
    prev = cur;
  }
  return { s, total: s[samples] };
}

const ARC_TABLE = buildArcTable(1600);

export const TRACK_LENGTH_M = ARC_TABLE.total;

export function distanceToT(distanceM: number): number {
  const wrapped = ((distanceM % TRACK_LENGTH_M) + TRACK_LENGTH_M) % TRACK_LENGTH_M;
  const arr = ARC_TABLE.s;
  let lo = 0;
  let hi = arr.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] < wrapped) lo = mid + 1;
    else hi = mid;
  }
  if (lo === 0) return 0;
  const s0 = arr[lo - 1];
  const s1 = arr[lo];
  const frac = s1 > s0 ? (wrapped - s0) / (s1 - s0) : 0;
  return (lo - 1 + frac) / (arr.length - 1);
}

export function getSectionAtDistance(distanceM: number): TrackSectionSpec {
  const d = ((distanceM % TRACK_LENGTH_M) + TRACK_LENGTH_M) % TRACK_LENGTH_M;
  for (let i = 0; i < TRACK_SECTIONS.length; i++) {
    const sec = TRACK_SECTIONS[i];
    if (d >= sec.startM && d < sec.endM) return sec;
  }
  return TRACK_SECTIONS[0];
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function blendWindow(d: number, start: number, end: number, feather = 45): number {
  const a = smoothStep(start - feather, start + feather, d);
  const b = 1 - smoothStep(end - feather, end + feather, d);
  return a * b;
}

export function getRoadWidthAtDistance(distanceM: number): number {
  const d = ((distanceM % TRACK_LENGTH_M) + TRACK_LENGTH_M) % TRACK_LENGTH_M;
  let w = 16;
  // Wide Start/Finish straight (18m)
  w += 2 * Math.max(blendWindow(d, 0, 450, 55), blendWindow(d, 3860, 4000, 55));
  // Narrow Echo Tunnel (14m)
  w -= 2 * blendWindow(d, 1130, 1460, 45);
  // Wide Dam Crest straight (18m)
  w += 2 * blendWindow(d, 1610, 2210, 55);
  // Bridge slightly tighter (15m)
  w -= 1 * blendWindow(d, 2500, 2900, 40);
  // Widest Turbine Bowl Carousel (19m)
  w += 3 * blendWindow(d, 3430, 3730, 50);
  return Math.max(14, Math.min(19, w));
}

export function getBankDegreesAtDistance(distanceM: number): number {
  const d = ((distanceM % TRACK_LENGTH_M) + TRACK_LENGTH_M) % TRACK_LENGTH_M;
  let bank = 0;
  bank += 5.0 * blendWindow(d, 500, 740, 50);   // Turn 1 swept bank
  bank += 2.5 * blendWindow(d, 1140, 1450, 45); // Subtle tunnel flow bank
  bank += 4.5 * blendWindow(d, 2240, 2480, 40); // Turn 4 catch bank
  bank += 5.0 * blendWindow(d, 2910, 3070, 45); // Bridge landing bank
  bank += 8.0 * blendWindow(d, 3430, 3740, 55); // Turbine Bowl 8° carousel bank
  return Math.min(8.5, bank);
}

function normalize(v: Vec3): Vec3 {
  const l = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1;
  return { x: v.x / l, y: v.y / l, z: v.z / l };
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function sampleTrackAtDistance(distanceM: number): TrackSample {
  const d = ((distanceM % TRACK_LENGTH_M) + TRACK_LENGTH_M) % TRACK_LENGTH_M;
  const epsM = 2.0;
  const t = distanceToT(d);
  const tPrev = distanceToT(d - epsM);
  const tNext = distanceToT(d + epsM);

  const p = evalRawClosedSpline(CONTROL_POINTS, t);
  const pPrev = evalRawClosedSpline(CONTROL_POINTS, tPrev);
  const pNext = evalRawClosedSpline(CONTROL_POINTS, tNext);

  const tanRaw = { x: pNext.x - pPrev.x, y: pNext.y - pPrev.y, z: pNext.z - pPrev.z };
  const tangent = normalize(tanRaw);

  const horizLen = Math.sqrt(tanRaw.x * tanRaw.x + tanRaw.z * tanRaw.z) || 1;
  const gradePct = (tanRaw.y / horizLen) * 100;

  // Curvature in XZ plane: for v1 -> v2, cross.y = v1.z*v2.x - v1.x*v2.z.
  // In right-handed Three.js (Y up), turning RIGHT gives negative cross.y.
  const v1 = normalize({ x: p.x - pPrev.x, y: 0, z: p.z - pPrev.z });
  const v2 = normalize({ x: pNext.x - p.x, y: 0, z: pNext.z - p.z });
  const crossY = v1.z * v2.x - v1.x * v2.z;
  const curvature = crossY / epsM;

  const worldUp: Vec3 = { x: 0, y: 1, z: 0 };
  const rightFlat = normalize(cross(tangent, worldUp));
  const upFlat = normalize(cross(rightFlat, tangent));

  const bankMag = getBankDegreesAtDistance(d);
  // When turning right (curvature < 0), raise the LEFT edge => rotate up toward +right (+bankRad).
  // When turning left (curvature > 0), raise the RIGHT edge => rotate up toward -right (-bankRad).
  const turnSign = curvature < 0 ? 1 : -1;
  const bankRad = ((bankMag * Math.PI) / 180) * (Math.abs(curvature) > 0.0004 ? turnSign : 0);

  // Rotate rightFlat & upFlat around tangent axis by bankRad
  const c = Math.cos(bankRad);
  const s = Math.sin(bankRad);
  const right = normalize({
    x: rightFlat.x * c + upFlat.x * s,
    y: rightFlat.y * c + upFlat.y * s,
    z: rightFlat.z * c + upFlat.z * s,
  });
  const up = normalize({
    x: upFlat.x * c - rightFlat.x * s,
    y: upFlat.y * c - rightFlat.y * s,
    z: upFlat.z * c - rightFlat.z * s,
  });

  const sec = getSectionAtDistance(d);
  return {
    t,
    distanceM: d,
    position: p,
    tangent,
    right,
    up,
    widthM: getRoadWidthAtDistance(d),
    bankDeg: bankMag,
    gradePct,
    curvature,
    sector: sec.sector,
    sectionName: sec.name,
  };
}

export function buildTrackSamples(count = 400): TrackSample[] {
  const out: TrackSample[] = [];
  for (let i = 0; i < count; i++) {
    out.push(sampleTrackAtDistance((i / count) * TRACK_LENGTH_M));
  }
  return out;
}

export function segmentsIntersect2D(
  a1x: number,
  a1z: number,
  a2x: number,
  a2z: number,
  b1x: number,
  b1z: number,
  b2x: number,
  b2z: number,
): boolean {
  const ccw = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) =>
    (cz - az) * (bx - ax) > (bz - az) * (cx - ax);
  return (
    ccw(a1x, a1z, b1x, b1z, b2x, b2z) !== ccw(a2x, a2z, b1x, b1z, b2x, b2z) &&
    ccw(a1x, a1z, a2x, a2z, b1x, b1z) !== ccw(a1x, a1z, a2x, a2z, b2x, b2z)
  );
}

// Winding river discharge path: Dam spillway plunge pool -> under Cable-Stayed Bridge -> east gorge.
const RIVER_PATH: Array<{ x: number; z: number; halfW: number }> = [
  { x: 57, z: -430, halfW: 96 },
  { x: 64, z: -345, halfW: 86 },
  { x: 118, z: -245, halfW: 58 },
  { x: 248, z: -152, halfW: 48 },
  { x: 410, z: -108, halfW: 46 },
  { x: 566, z: -95, halfW: 46 },  // dead center beneath Cable-Stayed Bridge pylons (-210 & +20)
  { x: 780, z: -125, halfW: 52 },
  { x: 1080, z: -78, halfW: 58 },
  { x: 1460, z: -115, halfW: 66 },
  { x: 1920, z: -85, halfW: 78 },
];

export function getRiverChannelInfo(x: number, z: number): { dist: number; halfW: number; segIdx: number } {
  let bestDistSq = Infinity;
  let bestHalfW = 48;
  let bestSeg = 0;
  for (let i = 0; i < RIVER_PATH.length - 1; i++) {
    const a = RIVER_PATH[i];
    const b = RIVER_PATH[i + 1];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const lenSq = abx * abx + abz * abz || 1;
    const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
    const px = a.x + abx * t;
    const pz = a.z + abz * t;
    const dx = x - px;
    const dz = z - pz;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestHalfW = a.halfW + (b.halfW - a.halfW) * t;
      bestSeg = i + t;
    }
  }
  const wobble = Math.sin(x * 0.017 + z * 0.013) * 8 + Math.cos(x * 0.031 - z * 0.022) * 4;
  return {
    dist: Math.sqrt(bestDistSq),
    halfW: Math.max(30, bestHalfW + wobble),
    segIdx: bestSeg,
  };
}

// Compute terrain surface height around the canyon for terrain mesh, props, trees & piers.
// - North of the dam: natural fjord reservoir enclosed tightly against the dam abutments (< y=81.5).
// - South of the dam: dry rolling valley floor sculpted with a winding discharge river passing
//   directly beneath the Cable-Stayed Bridge, plus a grounded terrace for the Start/Finish complex.
export function getCanyonGroundHeight(x: number, z: number): number {
  const damZ = CONTROL_POINTS[9].z; // ~ -463.8 scaled
  const distSouthOfDam = z - damZ;

  // Multi-frequency rocky ridges (pure deterministic math)
  const ridge =
    Math.sin(x * 0.0045) * 14 +
    Math.cos(z * 0.0052) * 12 +
    Math.sin((x + z) * 0.0085) * 7 +
    Math.cos((x - z * 1.2) * 0.014) * 4;

  // 1. NORTH OF DAM — Fjord reservoir basin pinched tight at the dam abutment shoulders
  // Smoothly capped mountain heights so the lake sits in natural hills beneath the sunset sky.
  if (distSouthOfDam < 0) {
    const northDist = -distSouthOfDam;
    const centerShift = 56 + Math.sin(northDist * 0.0045) * 58;
    const basinHalfW = 225 + Math.min(280, northDist * 0.42) + Math.sin(northDist * 0.009) * 35;
    const relX = Math.abs(x - centerShift);
    const shoreT = smoothStep(basinHalfW * 0.82, basinHalfW * 0.82 + 280, relX);
    const northEndWall = Math.min(95, Math.max(0, northDist - 600) * 0.14);
    // Natural rocky shoulders right behind the west/east ends of the dam wall so water never leaks
    const abutmentPinch =
      Math.exp(-Math.pow(northDist / 190, 2)) *
      Math.min(58, Math.max(0, Math.abs(x - 57) - 215) * 0.34);

    const rawBed = 54 + ridge * 0.55 + shoreT * 88 + northEndWall + abutmentPinch;
    return Math.max(40, Math.min(185, rawBed));
  }

  // 2. SOUTH OF DAM — Dry canyon valley floor with rising outer mountain walls
  const westWall = Math.min(145, Math.max(0, -x - 420) * 0.22);
  // Let east canyon wall dip gently where the river exits eastwards toward the distant gorge
  const riverEastOpening = Math.exp(-Math.pow((z + 95) / 165, 2));
  const eastWall = Math.min(130, Math.max(0, x - 590) * (0.19 * (1 - 0.72 * riverEastOpening)));
  const southWall = Math.min(125, Math.max(0, z - 660) * 0.18);

  // Keep valley floor clearly dry above RIVER_WATER_Y (3.2m) everywhere outside the river gorge
  const valleyBase = 13.5 + ridge * 0.34;
  // Gently rise ground along the canyon side walls directly downstream of dam abutments
  const damWingSlope =
    Math.exp(-Math.pow(distSouthOfDam / 210, 2)) *
    Math.min(48, Math.max(0, Math.abs(x - 57) - 245) * 0.22);
  let y = Math.max(10.2, valleyBase + westWall + eastWall + southWall + damWingSlope);

  // 3. GROUNDED START / FINISH HILLSIDE TERRACE (solid natural earth under pit complex & grandstand)
  // Spans along the start straight (x ≈ -115..+220, z ≈ 366) with broad organic embankment slopes
  const tx = Math.max(0, Math.abs(x - 62) - 138);
  const tz = Math.max(0, Math.abs(z - 366) - 52);
  const terraceDist = Math.hypot(tx, tz);
  if (terraceDist < 120) {
    const f = 1 - smoothStep(0, 120, terraceDist);
    const terraceTargetY = 18.2;
    y = y + (terraceTargetY - y) * f;
  }

  // 4. CARVE THE WINDING RIVER GORGE & SPILLWAY PLUNGE POOL
  const river = getRiverChannelInfo(x, z);
  const bankOuterR = river.halfW + 64;
  if (river.dist < bankOuterR) {
    if (river.dist < river.halfW * 0.72) {
      y = -4.2;
    } else if (river.dist < river.halfW) {
      const t = smoothStep(river.halfW * 0.72, river.halfW, river.dist);
      y = -4.2 + (RIVER_WATER_Y - -4.2) * t;
    } else {
      const t = smoothStep(river.halfW, bankOuterR, river.dist);
      const bankTarget = Math.max(y, 11.5);
      y = RIVER_WATER_Y + (bankTarget - RIVER_WATER_Y) * t;
    }
  }

  // Keep a rocky apron tightly tucked right against the dam base outside the spillway plunge pool
  if (distSouthOfDam < 36 && Math.abs(x - 57) > 145) {
    y = Math.max(y, 11.0);
  }

  return y;
}
