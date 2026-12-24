/**
 * GOLDEN HARVEST RALLY 3D — RoadPuddleField.js
 * Single source of truth for deterministic wet/muddy puddle patches on the gravel road.
 * Exact mathematical parity with the GLSL road shader in TrackBuilder.js (integer-free highp hash).
 *
 * Road UV convention:
 *   u in [0, 1] across track width (0.5 = centerline, 0.32 & 0.68 = wheel ruts)
 *   v = track distance along centerline in road-UV units (dist / 8.0)
 */

export const PUDDLE_CONFIG = {
  freqU: 1.6,
  freqV: 0.085,
  thresholdLow: 0.66,
  thresholdHigh: 0.80,
  rutU1: 0.32,
  rutU2: 0.68,
  rutWidth: 0.14,
};

function fract(x) {
  return x - Math.floor(x);
}

function hash21(px, py) {
  let x = fract(px * 123.34);
  let y = fract(py * 456.21);
  const d = x * (x + 45.32) + y * (y + 45.32);
  x += d;
  y += d;
  return fract(x * y);
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function valueNoise(px, py) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let fx = px - ix;
  let fy = py - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash21(ix, iy);
  const b = hash21(ix + 1, iy);
  const c = hash21(ix, iy + 1);
  const d = hash21(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/**
 * Sample deterministic puddle wetness in [0, 1] for road UV (u, v).
 * Returns 0 on outer grass shoulders (u < 0.08 || u > 0.92).
 */
export function samplePuddleWetness(u, v) {
  if (u < 0.08 || u > 0.92) return 0;
  const n =
    valueNoise(u * PUDDLE_CONFIG.freqU, v * PUDDLE_CONFIG.freqV) * 0.68 +
    valueNoise(u * PUDDLE_CONFIG.freqU * 2.13 + 7.1, v * PUDDLE_CONFIG.freqV * 2.13 + 3.4) * 0.32;
  const r1 = 1.0 - smoothstep(0.0, PUDDLE_CONFIG.rutWidth, Math.abs(u - PUDDLE_CONFIG.rutU1));
  const r2 = 1.0 - smoothstep(0.0, PUDDLE_CONFIG.rutWidth, Math.abs(u - PUDDLE_CONFIG.rutU2));
  const rutBias = Math.max(r1, r2) * 0.14;
  return smoothstep(PUDDLE_CONFIG.thresholdLow, PUDDLE_CONFIG.thresholdHigh, n + rutBias);
}
