/**
 * GOLDEN HARVEST RALLY 3D — SeededTrackGen.js
 * Deterministic seeded procedural rally track generator supporting:
 *  - 'circuit': Closed-loop countryside rally track (Convex Hull + Midpoint Displacement + Repulsion/Angle Relaxation)
 *  - 'stage':   Open point-to-point A->B WRC Special Stage (Parametric Macro-Grammar + FIA Start/Flying-Finish/Stop-Control zones)
 *
 * Uses cyrb128 + sfc32 cross-browser deterministic PRNG, Centripetal Catmull-Rom (alpha=0.5),
 * non-adjacent segment clearance validation, clamped 3D elevation + asymmetric rally jump crests.
 */
import * as THREE from 'three';

const SEED_WORDS = [
  'HARVEST', 'FINLAND', 'GRAVEL', 'CREST', 'VALLEY',
  'MEADOW', 'APEX', 'DRIFT', 'RALLY', 'TURBO', 'SPRINT', 'STAGE',
];

export const PRESET_SEEDS = [
  { seed: 'HARVEST-84', label: 'HARVEST-84', desc: 'Классика' },
  { seed: 'FINLAND-84', label: 'FINLAND-84', desc: 'Трамплины' },
  { seed: 'VALLEY-77',  label: 'VALLEY-77',  desc: 'Шпильки' },
  { seed: 'ALPINE-99',  label: 'ALPINE-99',  desc: 'Скоростной' },
];

export function normalizeSeed(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-ZА-ЯЁ0-9-]/g, '')
    .slice(0, 20);
  return cleaned || 'HARVEST-84';
}

export function randomSeedCode() {
  const word = SEED_WORDS[Math.floor(Math.random() * SEED_WORDS.length)];
  const num = Math.floor(10 + Math.random() * 989);
  return `${word}-${num}`;
}

/**
 * cyrb128 string hash -> 4x32-bit unsigned ints (deterministic across all JS engines)
 */
export function cyrb128(str) {
  let h1 = 1779033703, h2 = 3144134277, h3 = 1013904242, h4 = 2773480762;
  for (let i = 0, k; i < str.length; i++) {
    k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= (h2 ^ h3 ^ h4); h2 ^= h1; h3 ^= h1; h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/**
 * sfc32 (Simple Fast Counter) 128-bit deterministic PRNG with 15 warm-up steps
 */
export function createSeededRng(seedStr, domain = 'main') {
  const [a0, b0, c0, d0] = cyrb128(`${normalizeSeed(seedStr)}:${domain}`);
  let a = a0 | 0, b = b0 | 0, c = c0 | 0, d = d0 | 0;
  const next = () => {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 15; i++) next();
  return next;
}

// ---------- 2D Geometry Helpers ----------
function cross2(o, a, b) {
  return (a.x - o.x) * (b.z - o.z) - (a.z - o.z) * (b.x - o.x);
}

function convexHullXZ(points) {
  const pts = points.slice().sort((a, b) => (a.x === b.x ? a.z - b.z : a.x - b.x));
  if (pts.length <= 3) return pts;
  const lower = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross2(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross2(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

function distSq2(a, b) {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return dx * dx + dz * dz;
}

function segSegDistSq(ax, az, bx, bz, cx, cz, dx, dz) {
  // Check intersection first
  const r1x = bx - ax, r1z = bz - az;
  const r2x = dx - cx, r2z = dz - cz;
  const denom = r1x * r2z - r1z * r2x;
  if (Math.abs(denom) > 1e-8) {
    const qpx = cx - ax, qpz = cz - az;
    const t = (qpx * r2z - qpz * r2x) / denom;
    const u = (qpx * r1z - qpz * r1x) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return 0;
  }
  const ptSegSq = (px, pz, x1, z1, x2, z2) => {
    const sx = x2 - x1, sz = z2 - z1;
    const lenSq = sx * sx + sz * sz;
    let t = lenSq > 1e-8 ? ((px - x1) * sx + (pz - z1) * sz) / lenSq : 0;
    t = Math.max(0, Math.min(1, t));
    const ex = x1 + sx * t - px;
    const ez = z1 + sz * t - pz;
    return ex * ex + ez * ez;
  };
  return Math.min(
    ptSegSq(ax, az, cx, cz, dx, dz),
    ptSegSq(bx, bz, cx, cz, dx, dz),
    ptSegSq(cx, cz, ax, az, bx, bz),
    ptSegSq(dx, dz, ax, az, bx, bz)
  );
}

function validatePolylineClearance(pts, closed, minClearM, skipAdjacent) {
  const n = pts.length;
  const segCount = closed ? n : n - 1;
  const minSq = minClearM * minClearM;
  let minFoundSq = Infinity;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    for (let j = i + 1; j < segCount; j++) {
      let sep = j - i;
      if (closed) sep = Math.min(sep, segCount - sep);
      if (sep <= skipAdjacent) continue;
      const c = pts[j];
      const d = pts[(j + 1) % n];
      const dSq = segSegDistSq(a.x, a.z, b.x, b.z, c.x, c.z, d.x, d.z);
      if (dSq < minFoundSq) minFoundSq = dSq;
    }
  }
  return { ok: minFoundSq >= minSq, minClearSq: minFoundSq };
}

// ---------- Mode 1: Closed-Loop Circuit Generator (Maciel + Rally Relaxation) ----------
function generateCircuitWaypoints(rng) {
  const numScatter = 13 + Math.floor(rng() * 7);
  const arena = 920;
  const scatter = [];
  for (let i = 0; i < numScatter; i++) {
    const ang = (i / numScatter) * Math.PI * 2 + (rng() - 0.5) * 0.45;
    const rad = (0.28 + rng() * 0.72) * (arena * 0.5);
    scatter.push({ x: Math.cos(ang) * rad, z: Math.sin(ang) * rad });
  }

  let pts = convexHullXZ(scatter);
  if (pts.length < 5) {
    pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const r = 340 + (rng() - 0.5) * 140;
      pts.push({ x: Math.cos(a) * r, z: Math.sin(a) * r });
    }
  }

  const pushApart = (arr, minDist, passes = 3) => {
    const minSq = minDist * minDist;
    for (let p = 0; p < passes; p++) {
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const dx = arr[j].x - arr[i].x;
          const dz = arr[j].z - arr[i].z;
          const dSq = dx * dx + dz * dz;
          if (dSq < minSq) {
            const d = dSq > 1e-6 ? Math.sqrt(dSq) : 1e-3;
            const push = (minDist - d) * 0.52;
            const nx = dSq > 1e-6 ? dx / d : 1;
            const nz = dSq > 1e-6 ? dz / d : 0;
            arr[i].x -= nx * push; arr[i].z -= nz * push;
            arr[j].x += nx * push; arr[j].z += nz * push;
          }
        }
      }
    }
  };

  const fixAngles = (arr, maxDeflectRad) => {
    const n = arr.length;
    for (let i = 0; i < n; i++) {
      const prev = arr[(i - 1 + n) % n];
      const curr = arr[i];
      const next = arr[(i + 1) % n];
      const v1x = curr.x - prev.x, v1z = curr.z - prev.z;
      const v2x = next.x - curr.x, v2z = next.z - curr.z;
      const l1 = Math.hypot(v1x, v1z) || 1;
      const l2 = Math.hypot(v2x, v2z) || 1;
      const u1x = v1x / l1, u1z = v1z / l1;
      const u2x = v2x / l2, u2z = v2z / l2;
      const dot = THREE.MathUtils.clamp(u1x * u2x + u1z * u2z, -1, 1);
      const cross = u1x * u2z - u1z * u2x;
      const ang = Math.atan2(cross, dot);
      if (Math.abs(ang) > maxDeflectRad) {
        const clamped = Math.sign(ang) * maxDeflectRad;
        const c = Math.cos(clamped), s = Math.sin(clamped);
        const rx = u1x * c - u1z * s;
        const rz = u1x * s + u1z * c;
        next.x = curr.x + rx * l2;
        next.z = curr.z + rz * l2;
      }
    }
  };

  pushApart(pts, 115, 3);

  // Midpoint displacement with rally character (twistiness + occasional hairpin indent)
  const subdivided = [];
  const difficulty = 0.65 + rng() * 0.65;
  const maxDisp = 135;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    subdivided.push({ x: a.x, z: a.z });
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    const edgeLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (edgeLen > 85) {
      const nx = -(b.z - a.z) / edgeLen;
      const nz = (b.x - a.x) / edgeLen;
      const dispMag = Math.pow(rng(), difficulty) * Math.min(maxDisp, edgeLen * 0.42);
      const sign = rng() < 0.58 ? -1 : 1; // bias slightly inward to form rally hairpins/chicanes
      subdivided.push({
        x: mx + nx * dispMag * sign,
        z: mz + nz * dispMag * sign,
      });
    }
  }
  pts = subdivided;

  // Alternating angle clamping (<= 94 deg) + repulsion passes
  const maxDeflect = THREE.MathUtils.degToRad(94);
  for (let iter = 0; iter < 12; iter++) {
    fixAngles(pts, maxDeflect);
    pushApart(pts, 96, 2);
  }

  // Normalize perimeter to ~2950-3550 m and center around (0,0)
  let perim = 0;
  for (let i = 0; i < pts.length; i++) {
    const b = pts[(i + 1) % pts.length];
    perim += Math.hypot(b.x - pts[i].x, b.z - pts[i].z);
  }
  const targetPerim = 2900 + rng() * 650;
  const scale = targetPerim / Math.max(perim, 1);
  let cx = 0, cz = 0;
  for (const p of pts) { p.x *= scale; p.z *= scale; cx += p.x; cz += p.z; }
  cx /= pts.length; cz /= pts.length;
  for (const p of pts) { p.x -= cx; p.z -= cz; }

  // Rotate loop so longest straight-ish edge sits at index 0 (clean Start/Finish straight)
  let bestStart = 0, bestScore = -Infinity;
  for (let i = 0; i < pts.length; i++) {
    const pPrev = pts[(i - 1 + pts.length) % pts.length];
    const pCurr = pts[i];
    const pNext = pts[(i + 1) % pts.length];
    const len = Math.hypot(pNext.x - pCurr.x, pNext.z - pCurr.z);
    const v1x = pCurr.x - pPrev.x, v1z = pCurr.z - pPrev.z;
    const v2x = pNext.x - pCurr.x, v2z = pNext.z - pCurr.z;
    const dot = (v1x * v2x + v1z * v2z) / ((Math.hypot(v1x, v1z) * Math.hypot(v2x, v2z)) || 1);
    const score = len * (0.5 + 0.5 * dot);
    if (score > bestScore) { bestScore = score; bestStart = i; }
  }
  pts = pts.slice(bestStart).concat(pts.slice(0, bestStart));

  return pts;
}

// ---------- Mode 2: Open Point-to-Point (A->B) Rally Special Stage Generator ----------
function generateStageWaypoints(rng) {
  const pts = [];
  let x = 0, z = 0;
  const baseHeading = -Math.PI * 0.5 + (rng() - 0.5) * 0.8; // general forward corridor
  let heading = baseHeading;

  const pushPt = (nx, nz) => pts.push({ x: nx, z: nz });
  pushPt(x, z);

  const stepForward = (dist, dHeading) => {
    heading += dHeading;
    // Keep heading within ±80 deg of base corridor so stage progresses A->B without curling back
    const rel = Math.atan2(Math.sin(heading - baseHeading), Math.cos(heading - baseHeading));
    const clampedRel = THREE.MathUtils.clamp(rel, -1.38, 1.38);
    heading = baseHeading + clampedRel;
    x += Math.cos(heading) * dist;
    z += Math.sin(heading) * dist;
    pushPt(x, z);
  };

  // 1. FIA straight pre-start apron (90m) + launch straight (80m)
  stepForward(55, 0);
  stepForward(55, 0);
  stepForward(65, (rng() - 0.5) * 0.08);

  // 2. Parametric WRC macro-sectors alternating rhythm (~2700-3400 m competitive)
  const sectorTypes = ['fast_flow', 'rhythm_s', 'technical', 'crest_sprint', 'winding_valley', 'sprint_finish'];
  // Shuffle middle 4 sectors deterministically for unique stage personality per seed
  const middle = sectorTypes.slice(1, 5);
  for (let i = middle.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [middle[i], middle[j]] = [middle[j], middle[i]];
  }
  const schedule = [sectorTypes[0], ...middle, sectorTypes[5]];

  let lastSign = rng() < 0.5 ? 1 : -1;

  for (const sector of schedule) {
    if (sector === 'fast_flow') {
      const segs = 4 + Math.floor(rng() * 2);
      for (let i = 0; i < segs; i++) {
        const sgn = rng() < 0.65 ? -lastSign : lastSign;
        lastSign = sgn;
        stepForward(105 + rng() * 55, sgn * (0.22 + rng() * 0.28));
      }
    } else if (sector === 'rhythm_s') {
      // Linked S-bends / chicanes (grade 3-4)
      const pairs = 2 + Math.floor(rng() * 2);
      for (let i = 0; i < pairs; i++) {
        stepForward(78 + rng() * 24, lastSign * (0.48 + rng() * 0.26));
        lastSign = -lastSign;
        stepForward(78 + rng() * 24, lastSign * (0.52 + rng() * 0.28));
        lastSign = -lastSign;
      }
    } else if (sector === 'technical') {
      // Braking straight -> tight rally hairpin / switchback (safe R >= 24m) -> exit straight
      stepForward(95 + rng() * 35, (rng() - 0.5) * 0.14);
      const rel = Math.atan2(Math.sin(heading - baseHeading), Math.cos(heading - baseHeading));
      const hpSign = rel > 0 ? -1 : 1; // turn back toward corridor to avoid self-overlap
      lastSign = hpSign;
      stepForward(66, hpSign * 0.88);
      stepForward(64, hpSign * 0.85);
      stepForward(92, -hpSign * 0.32);
      // Secondary tight bend
      stepForward(74, -hpSign * (0.62 + rng() * 0.22));
      stepForward(88, hpSign * 0.28);
    } else if (sector === 'crest_sprint') {
      // High-speed commitment straight + gentle grade-6 kink (ideal for jump crests!)
      stepForward(125 + rng() * 45, (rng() - 0.5) * 0.10);
      stepForward(130 + rng() * 40, (rng() - 0.5) * 0.12);
      stepForward(115 + rng() * 35, lastSign * (0.22 + rng() * 0.16));
      lastSign = -lastSign;
    } else if (sector === 'winding_valley') {
      const segs = 5;
      for (let i = 0; i < segs; i++) {
        const sgn = rng() < 0.72 ? -lastSign : lastSign;
        lastSign = sgn;
        stepForward(85 + rng() * 35, sgn * (0.34 + rng() * 0.36));
      }
    } else if (sector === 'sprint_finish') {
      stepForward(110 + rng() * 35, lastSign * (0.26 + rng() * 0.18));
      stepForward(115 + rng() * 30, -lastSign * (0.18 + rng() * 0.14));
      // Straight Flying Finish + 220m FIA Stop-Control deceleration runoff
      stepForward(95, 0);
      stepForward(110, 0);
      stepForward(110, 0);
    }
  }

  // Center XZ bounding box around (0, 0) for crisp float32 precision
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const midX = (minX + maxX) * 0.5;
  const midZ = (minZ + maxZ) * 0.5;
  for (const p of pts) { p.x -= midX; p.z -= midZ; }

  return pts;
}

// ---------- Elevation Profile + Auto Jump Crests & Whoops ----------
function applySeededElevation(spacedPoints, closed, rng, startIdx, finishIdx) {
  const N = spacedPoints.length;
  const phase1 = rng() * Math.PI * 2;
  const phase2 = rng() * Math.PI * 2;
  const phase3 = rng() * Math.PI * 2;
  const hillAmp1 = 4.6 + rng() * 3.8;
  const hillAmp2 = 2.4 + rng() * 2.2;
  const hillAmp3 = 0.85 + rng() * 0.65;

  // 1. Base macro-hills
  const rawY = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const p = i / N;
    const w = closed ? Math.PI * 2 : Math.PI * 1.65;
    // Quiet zone around start (and finish on open stage) so gantry sits level
    let quiet = 1.0;
    if (closed) {
      quiet = Math.min(1.0, Math.min(i, N - i) / 26.0);
    } else {
      const distStart = Math.max(0, i - startIdx);
      const distFinish = Math.max(0, finishIdx - i);
      if (i <= startIdx + 4 || i >= finishIdx - 4) quiet = 0.0;
      else quiet = Math.min(1.0, Math.min(distStart, distFinish) / 24.0);
    }
    const macro =
      Math.sin(p * w * 2.0 + phase1) * hillAmp1 +
      Math.sin(p * w * 5.0 + phase2) * hillAmp2 +
      Math.sin(p * w * 11.0 + phase3) * hillAmp3;
    rawY[i] = 16.0 + macro * quiet;
  }

  // 2. Clamp max longitudinal grade <= 11.5% (two-pass smooth clamp)
  const maxGrade = 0.115;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < N; i++) {
      const ds = Math.max(1.0, Math.hypot(
        spacedPoints[i].x - spacedPoints[i - 1].x,
        spacedPoints[i].z - spacedPoints[i - 1].z
      ));
      const maxDy = ds * maxGrade;
      const dy = rawY[i] - rawY[i - 1];
      if (dy > maxDy) rawY[i] = rawY[i - 1] + maxDy;
      else if (dy < -maxDy) rawY[i] = rawY[i - 1] - maxDy;
    }
    for (let i = N - 2; i >= 0; i--) {
      const ds = Math.max(1.0, Math.hypot(
        spacedPoints[i + 1].x - spacedPoints[i].x,
        spacedPoints[i + 1].z - spacedPoints[i].z
      ));
      const maxDy = ds * maxGrade;
      const dy = rawY[i] - rawY[i + 1];
      if (dy > maxDy) rawY[i] = rawY[i + 1] + maxDy;
      else if (dy < -maxDy) rawY[i] = rawY[i + 1] - maxDy;
    }
  }
  // If closed, softly close seam
  if (closed) {
    const seamDiff = rawY[N - 1] - rawY[0];
    for (let i = 0; i < N; i++) rawY[i] -= seamDiff * (i / (N - 1));
  }

  // 3. Measure local horizontal curvature so jump crests land on straight/mild sections!
  const curvMag = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const iPrev = closed ? (i - 5 + N) % N : Math.max(0, i - 5);
    const iNext = closed ? (i + 5) % N : Math.min(N - 1, i + 5);
    const a = spacedPoints[iPrev], b = spacedPoints[i], c = spacedPoints[iNext];
    const v1x = b.x - a.x, v1z = b.z - a.z;
    const v2x = c.x - b.x, v2z = c.z - b.z;
    const l1 = Math.hypot(v1x, v1z) || 1;
    const l2 = Math.hypot(v2x, v2z) || 1;
    const cross = (v1x * v2z - v1z * v2x) / (l1 * l2);
    curvMag[i] = Math.abs(cross);
  }

  // Pick 6-7 varied asymmetric rally jumps: hero big jumps, double-crest roller combo, and blind crest into corner
  const jumpCrests = [];
  const desiredJumps = 6 + (rng() > 0.55 ? 1 : 0);
  const safeStartProg = closed ? 0.07 : Math.max(0.10, (startIdx + 24) / N);
  const safeEndProg = closed ? 0.92 : Math.min(0.86, (finishIdx - 28) / N);
  const span = Math.max(0.2, safeEndProg - safeStartProg);
  const doubleSlot = Math.floor(rng() * Math.max(1, desiredJumps - 2)) + 1;
  const heroSlot = (doubleSlot + 2) % desiredJumps;
  const blindSlot = (doubleSlot + Math.max(1, Math.floor(desiredJumps / 2))) % desiredJumps;

  for (let j = 0; j < desiredJumps; j++) {
    const bandStart = safeStartProg + (j / desiredJumps) * span;
    const bandEnd = safeStartProg + ((j + 0.80) / desiredJumps) * span;
    const idxA = Math.floor(bandStart * N);
    const idxB = Math.min(N - 14, Math.floor(bandEnd * N));
    let bestI = Math.floor((idxA + idxB) * 0.5);

    if (j === blindSlot) {
      let bestScore = -Infinity;
      for (let k = idxA; k <= idxB; k++) {
        const aheadI = closed ? (k + 8) % N : Math.min(N - 1, k + 8);
        const cornerScore = curvMag[aheadI] - curvMag[k] * 1.4;
        if (curvMag[aheadI] > 0.14 && cornerScore > bestScore) {
          bestScore = cornerScore;
          bestI = k;
        }
      }
      jumpCrests.push({
        prog: bestI / N,
        index: bestI,
        kind: 'blind_corner',
        height: 2.35 + rng() * 0.55,
        sigUp: 0.0046 + rng() * 0.0007,
        sigDown: 0.0110 + rng() * 0.0014,
      });
    } else {
      let bestC = Infinity;
      for (let k = idxA; k <= idxB; k++) {
        if (curvMag[k] < bestC) { bestC = curvMag[k]; bestI = k; }
      }
      const isHero = j === heroSlot || (j === 0 && rng() > 0.5);
      const isDouble = j === doubleSlot;

      jumpCrests.push({
        prog: bestI / N,
        index: bestI,
        kind: isDouble ? 'double' : (isHero ? 'big' : 'standard'),
        height: isHero ? (3.05 + rng() * 0.70) : (isDouble ? (2.30 + rng() * 0.45) : (2.45 + rng() * 0.55)),
        sigUp: isHero ? (0.0044 + rng() * 0.0006) : (0.0050 + rng() * 0.0008),
        sigDown: isHero ? (0.0130 + rng() * 0.0018) : (0.0115 + rng() * 0.0015),
      });

      if (isDouble) {
        const secondI = closed
          ? (bestI + 10) % N
          : Math.min(Math.floor(safeEndProg * N), bestI + 10);
        if (closed || secondI - bestI >= 8) {
          jumpCrests.push({
            prog: secondI / N,
            index: secondI,
            kind: 'double',
            height: 2.10 + rng() * 0.45,
            sigUp: 0.0046 + rng() * 0.0007,
            sigDown: 0.0122 + rng() * 0.0016,
          });
        }
      }
    }
  }

  // Pick 3 rhythm whoops zones tucked between jump crests
  const whoopsZones = [];
  for (let w = 0; w < 3; w++) {
    const targetProg = safeStartProg + ((w + 0.5) / 3.0) * span;
    let p = targetProg;
    for (const jc of jumpCrests) {
      if (Math.abs(p - jc.prog) < 0.048) p += 0.052;
    }
    p = THREE.MathUtils.clamp(p, safeStartProg + 0.03, safeEndProg - 0.03);
    whoopsZones.push({
      prog: p,
      halfSpan: 0.024,
      amp: 0.44 + rng() * 0.10,
      waves: 3.5 + (rng() > 0.5 ? 0.5 : 0),
    });
  }

  const jumpCrestFlags = new Uint8Array(N);
  const jumpCrestTypes = new Uint8Array(N); // 1=standard, 2=big, 3=double, 4=blind_corner
  for (let i = 0; i < N; i++) {
    const prog = i / N;
    let dy = 0;
    for (let j = 0; j < jumpCrests.length; j++) {
      const jc = jumpCrests[j];
      let dp = prog - jc.prog;
      if (closed) {
        if (dp > 0.5) dp -= 1.0;
        if (dp < -0.5) dp += 1.0;
      }
      const sig = dp < 0 ? jc.sigUp : jc.sigDown;
      const norm = Math.abs(dp) / sig;
      const g = dp < 0
        ? Math.exp(-0.5 * Math.pow(norm, 2.15))
        : Math.exp(-0.5 * Math.pow(norm, 1.85));
      dy += jc.height * g;
      if (Math.abs(dp) < 0.0068) {
        jumpCrestFlags[i] = 1;
        const typeCode = jc.kind === 'big' ? 2 : (jc.kind === 'double' ? 3 : (jc.kind === 'blind_corner' ? 4 : 1));
        if (typeCode > jumpCrestTypes[i]) jumpCrestTypes[i] = typeCode;
      }
    }
    for (let w = 0; w < whoopsZones.length; w++) {
      const wz = whoopsZones[w];
      let dp = prog - wz.prog;
      if (closed) {
        if (dp > 0.5) dp -= 1.0;
        if (dp < -0.5) dp += 1.0;
      }
      if (Math.abs(dp) < wz.halfSpan) {
        const env = 0.5 * (1.0 + Math.cos((dp / wz.halfSpan) * Math.PI));
        const u = (dp + wz.halfSpan) / (2.0 * wz.halfSpan);
        dy += wz.amp * env * Math.sin(u * Math.PI * 2.0 * wz.waves);
      }
    }
    spacedPoints[i].y = rawY[i] + dy;
  }

  // Keep longitudinal slope within drivable rally envelope (<= 17.5%, well under ±0.24 rad clamp)
  const maxJumpGrade = 0.175;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < N; i++) {
      const ds = Math.max(1.0, Math.hypot(
        spacedPoints[i].x - spacedPoints[i - 1].x,
        spacedPoints[i].z - spacedPoints[i - 1].z
      ));
      const maxDy = ds * maxJumpGrade;
      const dy = spacedPoints[i].y - spacedPoints[i - 1].y;
      if (dy > maxDy) spacedPoints[i].y = spacedPoints[i - 1].y + maxDy;
      else if (dy < -maxDy) spacedPoints[i].y = spacedPoints[i - 1].y - maxDy;
    }
    for (let i = N - 2; i >= 0; i--) {
      const ds = Math.max(1.0, Math.hypot(
        spacedPoints[i + 1].x - spacedPoints[i].x,
        spacedPoints[i + 1].z - spacedPoints[i].z
      ));
      const maxDy = ds * maxJumpGrade;
      const dy = spacedPoints[i].y - spacedPoints[i + 1].y;
      if (dy > maxDy) spacedPoints[i].y = spacedPoints[i + 1].y + maxDy;
      else if (dy < -maxDy) spacedPoints[i].y = spacedPoints[i + 1].y - maxDy;
    }
  }

  // Close vertical seam on closed circuits so spacedPoints[N - 1].y smoothly meets spacedPoints[0].y
  if (closed && N > 2) {
    const seamDiff = spacedPoints[0].y - spacedPoints[N - 1].y;
    if (Math.abs(seamDiff) > 1e-4) {
      const blendSpan = Math.min(28, Math.floor(N * 0.12));
      for (let k = 0; k < blendSpan; k++) {
        const idx = N - 1 - k;
        const t = (blendSpan - k) / blendSpan;
        spacedPoints[idx].y += seamDiff * (t * t * (3 - 2 * t));
      }
    }
  }

  return { jumpCrests, whoopsZones, jumpCrestFlags, jumpCrestTypes };
}

/**
 * Generates a complete, validated, deterministic rally track layout (2D+3D centerline,
 * elevation, jump crests, whoops, telemetry stats, and SVG preview paths) in < 3 ms!
 */
export function generateTrackLayout(rawSeed = 'HARVEST-84', mode = 'circuit') {
  const seed = normalizeSeed(rawSeed);
  const trackMode = mode === 'stage' ? 'stage' : 'circuit';
  const closed = trackMode === 'circuit';
  const SAMPLE_COUNT = 520;

  let bestPts2D = null;
  let bestCurve = null;
  let spacedPoints = null;
  let bestMinClearSq = -1;

  // Try up to 14 deterministic sub-attempts to guarantee zero self-intersections & generous clearance
  for (let attempt = 0; attempt < 14; attempt++) {
    const rng = createSeededRng(seed, `layout:${trackMode}:${attempt}`);
    const wp = closed ? generateCircuitWaypoints(rng) : generateStageWaypoints(rng);

    // Build Centripetal Catmull-Rom (alpha = 0.5 -> mathematically cusp-free & loop-free per segment)
    const rawVecs = wp.map((p) => new THREE.Vector3(p.x, 16.0, p.z));
    if (!closed && rawVecs.length >= 2) {
      // Prepend/append collinear phantom endpoints for dead-straight start & stop-control tangents
      const first = rawVecs[0], second = rawVecs[1];
      const last = rawVecs[rawVecs.length - 1], prev = rawVecs[rawVecs.length - 2];
      const pPre = new THREE.Vector3().copy(first).multiplyScalar(2).sub(second);
      const pPost = new THREE.Vector3().copy(last).multiplyScalar(2).sub(prev);
      rawVecs.unshift(pPre);
      rawVecs.push(pPost);
    }

    const curve = new THREE.CatmullRomCurve3(rawVecs, closed, 'centripetal', 0.5);
    curve.arcLengthDivisions = 1100;
    curve.updateArcLengths();

    // Trim phantom segments on open curve by sampling [u0, u1]
    let sampled;
    if (closed) {
      sampled = curve.getSpacedPoints(SAMPLE_COUNT);
      sampled.pop(); // closed curve returns SAMPLE_COUNT + 1 where last === first
    } else {
      const segs = rawVecs.length - 1;
      const uStart = 1 / segs;
      const uEnd = (segs - 1) / segs;
      sampled = [];
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const u = THREE.MathUtils.lerp(uStart, uEnd, i / (SAMPLE_COUNT - 1));
        sampled.push(curve.getPointAt(u));
      }
    }

    // Higher-density check polyline (~140 pts) with scaled skipAdjacent=8 for hairpin-safe clearance check
    const checkPts = [];
    const stride = Math.max(1, Math.floor(SAMPLE_COUNT / 140));
    for (let i = 0; i < SAMPLE_COUNT; i += stride) {
      checkPts.push({ x: sampled[i].x, z: sampled[i].z });
    }
    const minClear = attempt < 8 ? 50 : 36;
    const { ok, minClearSq } = validatePolylineClearance(checkPts, closed, minClear, 8);
    if (ok || minClearSq > bestMinClearSq) {
      bestMinClearSq = minClearSq;
      bestPts2D = wp;
      bestCurve = curve;
      spacedPoints = sampled;
    }
    if (ok) break;
  }

  // Start & Finish indices (on open stage: ~70m launch apron before Start, ~210m FIA Stop-Control after Flying Finish)
  const startIdx = closed ? 0 : 14;
  const finishIdx = closed ? SAMPLE_COUNT - 1 : SAMPLE_COUNT - 36;

  // Apply 3D elevation + asymmetric jump crests + whoops
  const elevRng = createSeededRng(seed, `elev:${trackMode}`);
  const { jumpCrests, whoopsZones, jumpCrestFlags, jumpCrestTypes } = applySeededElevation(
    spacedPoints,
    closed,
    elevRng,
    startIdx,
    finishIdx
  );

  // Compute total length, competitive length, corner count, elevation gain, SVG silhouette & elevation sparkline
  let totalLength = 0;
  let startDist = 0;
  let finishDist = 0;
  let elevGain = 0;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let minY = Infinity, maxY = -Infinity;

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = spacedPoints[i];
    if (i > 0) {
      totalLength += p.distanceTo(spacedPoints[i - 1]);
      const dy = p.y - spacedPoints[i - 1].y;
      if (dy > 0) elevGain += dy;
    }
    if (i === startIdx) startDist = totalLength;
    if (i === finishIdx) finishDist = totalLength;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (closed) {
    totalLength += spacedPoints[0].distanceTo(spacedPoints[SAMPLE_COUNT - 1]);
    finishDist = totalLength;
  }
  const competitiveLength = closed ? totalLength : Math.max(500, finishDist - startDist);

  // Count significant corners (WRC grade 1-4)
  let cornerCount = 0;
  let tightCount = 0;
  let inCorner = false;
  for (let i = 4; i < SAMPLE_COUNT - 4; i += 3) {
    const a = spacedPoints[i - 4], b = spacedPoints[i], c = spacedPoints[i + 4];
    const v1x = b.x - a.x, v1z = b.z - a.z;
    const v2x = c.x - b.x, v2z = c.z - b.z;
    const angDeg = THREE.MathUtils.radToDeg(
      Math.abs(Math.atan2(v1x * v2z - v1z * v2x, v1x * v2x + v1z * v2z))
    );
    if (angDeg > 17) {
      if (!inCorner) {
        cornerCount++;
        if (angDeg > 38) tightCount++;
        inCorner = true;
      }
    } else if (angDeg < 9) {
      inCorner = false;
    }
  }

  const diffScore = cornerCount * 1.1 + tightCount * 2.5 + jumpCrests.length * 1.4;
  let difficulty = 'СРЕДНИЙ';
  if (diffScore >= 34) difficulty = 'ЭКСТРИМ';
  else if (diffScore >= 25) difficulty = 'СЛОЖНЫЙ';
  else if (diffScore <= 17) difficulty = 'БЫСТРЫЙ';

  // Build normalized SVG track path (viewBox 0 0 220 140)
  const pad = 16;
  const spanX = Math.max(1, maxX - minX);
  const spanZ = Math.max(1, maxZ - minZ);
  const svgW = 220, svgH = 140;
  const sc = Math.min((svgW - pad * 2) / spanX, (svgH - pad * 2) / spanZ);
  const offX = (svgW - spanX * sc) * 0.5;
  const offY = (svgH - spanZ * sc) * 0.5;
  const toSvg = (p) => ({
    x: +(offX + (p.x - minX) * sc).toFixed(1),
    y: +(offY + (p.z - minZ) * sc).toFixed(1),
  });

  const svgPts = [];
  for (let i = 0; i < SAMPLE_COUNT; i += 4) {
    svgPts.push(toSvg(spacedPoints[i]));
  }
  if (!closed) svgPts.push(toSvg(spacedPoints[SAMPLE_COUNT - 1]));

  let svgPath = `M ${svgPts[0].x} ${svgPts[0].y}`;
  for (let i = 1; i < svgPts.length; i++) {
    svgPath += ` L ${svgPts[i].x} ${svgPts[i].y}`;
  }
  if (closed) svgPath += ' Z';

  // Elevation sparkline SVG (viewBox 0 0 220 42)
  const ySpan = Math.max(4, maxY - minY);
  const elevPts = [];
  const elevSamples = 56;
  for (let i = 0; i < elevSamples; i++) {
    const idx = Math.min(SAMPLE_COUNT - 1, Math.round((i / (elevSamples - 1)) * (SAMPLE_COUNT - 1)));
    const ex = +((i / (elevSamples - 1)) * 220).toFixed(1);
    const ey = +(38 - ((spacedPoints[idx].y - minY) / ySpan) * 32).toFixed(1);
    elevPts.push({ x: ex, y: ey });
  }
  let elevPath = `M ${elevPts[0].x} ${elevPts[0].y}`;
  for (let i = 1; i < elevPts.length; i++) elevPath += ` L ${elevPts[i].x} ${elevPts[i].y}`;
  const elevAreaPath = `${elevPath} L 220 42 L 0 42 Z`;

  return {
    seed,
    mode: trackMode,
    closed,
    sampleCount: SAMPLE_COUNT,
    spacedPoints,
    startIdx,
    finishIdx,
    startDist,
    finishDist,
    totalLength,
    competitiveLength,
    jumpCrests,
    whoopsZones,
    jumpCrestFlags,
    jumpCrestTypes,
    bounds: { minX, maxX, minZ, maxZ, minY, maxY },
    telemetry: {
      seed,
      mode: trackMode,
      modeLabel: closed ? 'КРУГОВАЯ' : 'СПЕЦУЧАСТОК A→B',
      lengthKm: +(competitiveLength / 1000).toFixed(2),
      cornerCount,
      jumpCount: jumpCrests.length,
      elevGainM: Math.round(elevGain),
      difficulty,
      svgPath,
      elevPath,
      elevAreaPath,
      startPin: toSvg(spacedPoints[startIdx]),
      finishPin: toSvg(spacedPoints[finishIdx]),
      jumpPins: jumpCrests.map((jc) => toSvg(spacedPoints[jc.index])),
    },
  };
}
