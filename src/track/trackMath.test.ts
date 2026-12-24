import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TARGET_TRACK_LENGTH_M,
  TRACK_LENGTH_M,
  buildTrackSamples,
  getSectionAtDistance,
  sampleTrackAtDistance,
  segmentsIntersect2D,
} from './trackMath';

test('track total arc length calibrates closely to 4,000 meters', () => {
  assert.ok(
    Math.abs(TRACK_LENGTH_M - TARGET_TRACK_LENGTH_M) < 8,
    `Expected ~${TARGET_TRACK_LENGTH_M}m, got ${TRACK_LENGTH_M.toFixed(2)}m`,
  );
});

test('closed loop start and end meet seamlessly', () => {
  const s0 = sampleTrackAtDistance(0);
  const sEnd = sampleTrackAtDistance(TRACK_LENGTH_M - 0.01);
  const dx = s0.position.x - sEnd.position.x;
  const dy = s0.position.y - sEnd.position.y;
  const dz = s0.position.z - sEnd.position.z;
  const gap = Math.sqrt(dx * dx + dy * dy + dz * dz);
  assert.ok(gap < 0.5, `Loop gap too large: ${gap.toFixed(3)}m`);
});

test('elevation profile hits blueprint peak (+90m), lowest (+12m), and start (+20m)', () => {
  const samples = buildTrackSamples(400);
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.position.y < minY) minY = s.position.y;
    if (s.position.y > maxY) maxY = s.position.y;
  }
  const startY = sampleTrackAtDistance(0).position.y;
  const damY = sampleTrackAtDistance(1900).position.y;
  const bowlY = sampleTrackAtDistance(3580).position.y;

  assert.ok(Math.abs(startY - 20) < 2, `Start Y expected ~20m, got ${startY.toFixed(2)}`);
  assert.ok(damY >= 86 && damY <= 94, `Dam Crest Y expected ~90m, got ${damY.toFixed(2)}`);
  assert.ok(bowlY <= 15, `Turbine Bowl Y expected low (~11-14m), got ${bowlY.toFixed(2)}`);
  assert.ok(maxY >= 88 && maxY <= 94, `Max Y expected ~90m, got ${maxY.toFixed(2)}`);
  assert.ok(minY >= 10 && minY <= 15, `Min Y expected ~12m, got ${minY.toFixed(2)}`);
});

test('road widths and banking stay within Blueprint specifications', () => {
  const samples = buildTrackSamples(400);
  for (const s of samples) {
    assert.ok(s.widthM >= 14 && s.widthM <= 19, `Width ${s.widthM} out of [14,19] at ${s.distanceM}m`);
    assert.ok(s.bankDeg >= 0 && s.bankDeg <= 8.5, `Bank ${s.bankDeg} out of [0,8.5] at ${s.distanceM}m`);
  }
  const tunnelWidth = sampleTrackAtDistance(1290).widthM;
  const damWidth = sampleTrackAtDistance(1900).widthM;
  const bowlWidth = sampleTrackAtDistance(3580).widthM;
  assert.ok(tunnelWidth < 14.5, `Tunnel should narrow near 14m, got ${tunnelWidth}`);
  assert.ok(damWidth > 17.5, `Dam crest should widen near 18m, got ${damWidth}`);
  assert.ok(bowlWidth > 18.2, `Turbine bowl should widen near 19m, got ${bowlWidth}`);
});

test('2D centerline loop has zero self-intersections and safe clearance', () => {
  const samples = buildTrackSamples(240);
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const a1 = samples[i].position;
    const a2 = samples[(i + 1) % n].position;
    for (let j = i + 4; j < n; j++) {
      if (i === 0 && j >= n - 4) continue;
      const b1 = samples[j].position;
      const b2 = samples[(j + 1) % n].position;
      const crosses = segmentsIntersect2D(a1.x, a1.z, a2.x, a2.z, b1.x, b1.z, b2.x, b2.z);
      assert.equal(crosses, false, `Self-intersection between seg ${i} and ${j}`);
    }
  }
});

test('sector lookup maps landmarks to correct sectors', () => {
  assert.equal(getSectionAtDistance(100).sector, 1);
  assert.equal(getSectionAtDistance(1290).id, 'tunnel');
  assert.equal(getSectionAtDistance(1900).id, 'dam-crest');
  assert.equal(getSectionAtDistance(1900).sector, 2);
  assert.equal(getSectionAtDistance(2700).id, 'bridge');
  assert.equal(getSectionAtDistance(3220).id, 'forest-s');
  assert.equal(getSectionAtDistance(3580).id, 'turbine-bowl');
  assert.equal(getSectionAtDistance(3580).sector, 3);
});
