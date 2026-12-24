/**
 * TireBarrier.js — Model #27 (Track Props & Spectators #4 of 5)
 * Motorsport FIA & gravel-stage tire safety barriers with 4 modular variants:
 *   1. 'fiaWallRow'         — Pro 3-high x 5-wide alternating painted tire wall + rubber conveyor-belt facing
 *   2. 'curvedApexWall'     — Sweeping curved hairpin outer-apex tire barrier (2 rows deep) + chevron topper
 *   3. 'chicaneStack'       — Compact banded 3-high tire cluster with flexible orange FIA apex bollard
 *   4. 'looseGravelCluster' — Rugged gravel-stage weathered black tire stacks with yellow lashing straps
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, tire OD ~0.68m, tire width ~0.26m.
 */

import * as THREE from 'three';

export const TIRE_BARRIER_VARIANTS = [
  'fiaWallRow',
  'curvedApexWall',
  'chicaneStack',
  'looseGravelCluster',
];

export const TIRE_PALETTES = {
  fia: { label: 'FIA Кр/Бел', colorA: '#c92a2a', colorB: '#e9ecef' },
  neon: { label: 'NEON Циан', colorA: '#0ea5e9', colorB: '#e11d48' },
  black: { label: 'Чёрная рез.', colorA: '#26292e', colorB: '#32363c' },
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Procedural tire rubber + tread + worn paint canvas texture.
 */
export function createTireBarrierTexture(baseHex = '#26292e', seed = 2701) {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle rubber grain
  for (let i = 0; i < 900; i++) {
    const dark = rng() > 0.45;
    ctx.fillStyle = dark ? 'rgba(12,14,18,0.16)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 4, 2 + rng() * 3);
  }

  // Diagonal tread grooves across middle band (tread zone)
  ctx.strokeStyle = 'rgba(15, 17, 22, 0.42)';
  ctx.lineWidth = 5;
  for (let y = -32; y < h + 32; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w * 0.5, y + 16);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Scuff / rubber-wear marks for painted tires
  if (baseHex !== '#26292e' && baseHex !== '#32363c') {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = `rgba(28, 30, 35, ${0.18 + rng() * 0.25})`;
      ctx.fillRect(rng() * w, rng() * h, 14 + rng() * 32, 4 + rng() * 10);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a realistic squared-shoulder tire geometry lying flat (axis along Y)
 * using LatheGeometry with outward CCW normals.
 */
function buildFlatTireGeometry(outerR = 0.34, innerR = 0.185, width = 0.25, radialSegs = 16) {
  const hw = width * 0.5;
  // Closed cross-section profile in XY (X = radius, Y = height), wound counter-clockwise
  // so LatheGeometry produces outward-facing normals on both outer tread & inner rim hole.
  const pts = [
    new THREE.Vector2(innerR, -hw * 0.86),
    new THREE.Vector2(innerR + 0.03, -hw),
    new THREE.Vector2(outerR - 0.035, -hw),
    new THREE.Vector2(outerR, -hw * 0.72),
    new THREE.Vector2(outerR, hw * 0.72),
    new THREE.Vector2(outerR - 0.035, hw),
    new THREE.Vector2(innerR + 0.03, hw),
    new THREE.Vector2(innerR, hw * 0.86),
    new THREE.Vector2(innerR, -hw * 0.86),
  ];
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a TireBarrier THREE.Group.
 * @param {Object} options
 * @param {'fiaWallRow'|'curvedApexWall'|'chicaneStack'|'looseGravelCluster'} [options.variant='fiaWallRow']
 * @param {'fia'|'neon'|'black'} [options.palette='fia']
 * @param {number} [options.seed=2701]
 */
export function createTireBarrier(options = {}) {
  const {
    variant = 'fiaWallRow',
    palette = 'fia',
    seed = 2701,
  } = options;

  const group = new THREE.Group();
  group.name = `TireBarrier_${variant}`;
  const rng = mulberry32(seed);
  const pal = TIRE_PALETTES[palette] || TIRE_PALETTES.fia;

  const tireW = 0.25;
  const tireR = 0.34;
  const tireGeo = buildFlatTireGeometry(tireR, 0.185, tireW, 16);

  const matA = new THREE.MeshStandardMaterial({
    map: createTireBarrierTexture(pal.colorA, seed + 1),
    roughness: 0.82,
    metalness: 0.04,
  });
  const matB = new THREE.MeshStandardMaterial({
    map: createTireBarrierTexture(pal.colorB, seed + 2),
    roughness: 0.80,
    metalness: 0.04,
  });
  const matBlack = new THREE.MeshStandardMaterial({
    map: createTireBarrierTexture('#25282e', seed + 3),
    roughness: 0.88,
    metalness: 0.03,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.78,
    metalness: 0.08,
  });
  const strapYellowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.55,
    metalness: 0.05,
  });
  const bollardMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.38,
    metalness: 0.05,
  });
  const whiteStripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xcbd5e1,
    emissiveIntensity: 0.22,
    roughness: 0.3,
  });

  const addTire = (x, y, z, mat, rotY = 0, tiltX = 0, tiltZ = 0) => {
    const m = new THREE.Mesh(tireGeo, mat);
    m.position.set(x, y, z);
    m.rotation.set(tiltX, rotY, tiltZ);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  if (variant === 'fiaWallRow') {
    // 5 columns x 3 tires high, alternating red/white (or neon), plus front rubber conveyor apron
    const cols = 5;
    const rows = 3;
    const spacing = tireR * 2.02;
    const totalW = (cols - 1) * spacing;

    for (let c = 0; c < cols; c++) {
      const x = -totalW * 0.5 + c * spacing;
      const mat = c % 2 === 0 ? matA : matB;
      for (let r = 0; r < rows; r++) {
        const y = tireW * 0.5 + r * tireW;
        const jitterX = (rng() - 0.5) * 0.015;
        const jitterZ = (rng() - 0.5) * 0.015;
        addTire(x + jitterX, y, jitterZ, mat, rng() * Math.PI);
      }
    }

    // Track-facing heavy rubber conveyor-belt impact apron (+Z face)
    const apronW = totalW + tireR * 1.92;
    const apronH = rows * tireW - 0.04;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(apronW, apronH, 0.036), apronMat);
    apron.position.set(0, apronH * 0.5 + 0.02, tireR + 0.022);
    apron.castShadow = true;
    apron.receiveShadow = true;
    group.add(apron);

    // Top & bottom bolt-on steel clamping strips across apron
    const stripGeo = new THREE.BoxGeometry(apronW + 0.02, 0.045, 0.018);
    const topStrip = new THREE.Mesh(stripGeo, whiteStripeMat);
    topStrip.position.set(0, apronH - 0.04, tireR + 0.046);
    group.add(topStrip);

    const botStrip = new THREE.Mesh(stripGeo, strapYellowMat);
    botStrip.position.set(0, 0.12, tireR + 0.046);
    group.add(botStrip);
  } else if (variant === 'curvedApexWall') {
    // Sweeping curved hairpin barrier: 6 stacks along an arc, 2 rows deep, 3 tires high
    const radius = 5.4;
    const arcSpan = 0.72; // ~41 degrees
    const stacks = 6;
    const rows = 3;

    for (let d = 0; d < 2; d++) {
      const rArc = radius + d * (tireR * 2.04);
      const count = d === 0 ? stacks : stacks - 1;
      for (let i = 0; i < count; i++) {
        const t = count === 1 ? 0.5 : i / (count - 1);
        const ang = -arcSpan * 0.5 + t * arcSpan;
        const x = Math.sin(ang) * rArc;
        const z = (Math.cos(ang) * rArc) - radius;
        const mat = (i + d) % 2 === 0 ? matA : matB;
        const hCount = d === 0 ? rows : rows - 1;
        for (let r = 0; r < hCount; r++) {
          const y = tireW * 0.5 + r * tireW;
          addTire(x, y, z, mat, ang + rng() * 0.5);
        }
      }
    }

    // Yellow nylon lashing straps tying top front tires together
    for (let i = 0; i < stacks - 1; i++) {
      const t0 = i / (stacks - 1);
      const t1 = (i + 1) / (stacks - 1);
      const a0 = -arcSpan * 0.5 + t0 * arcSpan;
      const a1 = -arcSpan * 0.5 + t1 * arcSpan;
      const p0 = new THREE.Vector3(Math.sin(a0) * radius, tireW * 2.5, Math.cos(a0) * radius - radius);
      const p1 = new THREE.Vector3(Math.sin(a1) * radius, tireW * 2.5, Math.cos(a1) * radius - radius);
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const len = p0.distanceTo(p1);
      const strap = new THREE.Mesh(new THREE.BoxGeometry(len, 0.032, 0.05), strapYellowMat);
      strap.position.copy(mid);
      strap.lookAt(p1);
      strap.rotateY(Math.PI * 0.5);
      group.add(strap);
    }
  } else if (variant === 'chicaneStack') {
    // Triangular 3-stack apex chicane bumper + orange flexible FIA bollard in center
    const offsets = [
      { x: 0, z: 0.24, mat: matA, h: 3 },
      { x: -0.36, z: -0.34, mat: matB, h: 3 },
      { x: 0.36, z: -0.34, mat: matB, h: 3 },
    ];

    for (const o of offsets) {
      for (let r = 0; r < o.h; r++) {
        addTire(o.x, tireW * 0.5 + r * tireW, o.z, o.mat, rng() * Math.PI);
      }
    }

    // Heavy binding band around the cluster waist
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.022, 6, 20), strapYellowMat);
    band.rotation.x = Math.PI * 0.5;
    band.position.set(0, tireW * 1.5, -0.14);
    group.add(band);

    // Tall flexible FIA orange apex bollard with dual white reflective collars
    const bollardH = 1.28;
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.068, bollardH, 12), bollardMat);
    bollard.position.set(0, bollardH * 0.5, 0.24);
    bollard.castShadow = true;
    group.add(bollard);

    for (const cy of [0.92, 1.12]) {
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.09, 12), whiteStripeMat);
      collar.position.set(0, cy, 0.24);
      group.add(collar);
    }
  } else if (variant === 'looseGravelCluster') {
    // Rugged gravel-stage weathered black tires: irregular stacks + 2 leaning tires + ratchet strap
    const stacks = [
      { x: -1.05, z: 0.08, h: 2 },
      { x: -0.34, z: -0.05, h: 3 },
      { x: 0.38, z: 0.04, h: 3 },
      { x: 1.08, z: -0.08, h: 2 },
    ];

    for (const s of stacks) {
      for (let r = 0; r < s.h; r++) {
        const jx = (rng() - 0.5) * 0.05;
        const jz = (rng() - 0.5) * 0.05;
        addTire(s.x + jx, tireW * 0.5 + r * tireW, s.z + jz, matBlack, rng() * Math.PI);
      }
    }

    // Two leaning spare tires propped against the outer edges
    const leanL = addTire(-1.46, tireR * 0.92, 0.32, matBlack, 0.2, Math.PI * 0.38, -0.35);
    leanL.rotation.order = 'YXZ';

    const leanR = addTire(1.48, tireR * 0.92, 0.26, matA, -0.3, Math.PI * 0.40, 0.32);
    leanR.rotation.order = 'YXZ';

    // Yellow ratchet strap across the middle two stacks
    const strap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.04, 0.72), strapYellowMat);
    strap.position.set(0.02, tireW * 1.5, 0.0);
    group.add(strap);
  }

  group.userData = {
    modelId: 'TireBarrier',
    variant,
    palette,
  };

  return group;
}
