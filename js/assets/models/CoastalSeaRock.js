/**
 * NEON RALLY 3D — Модель №22: CoastalSeaRock (Морские скалы-кекуры, шпили, рифы и прибой)
 *
 * Биом #3 (Coastal Highway).
 * Каноническая система координат: 1 ед. = 1 метр, уровень океана y = 0.
 *
 * Архитектура:
 *   - 4 модульных варианта морских скал с корнями ниже ватерлинии (y = -1.2):
 *     'tallSeaStack' — высокий морской кекур (15.5м) с влажным поясом прибоя и зелёной макушкой
 *     'twinNeedles'  — парные наклонные морские шпили с острой диагональной огранкой
 *     'reefCluster'  — гряда низких заострённых рифовых скал в зоне прибоя
 *     'seaArchStack' — отдельно стоящая морская скала со сквозным волновым «окном»
 *   - Анимированные двухслойные кольца морской пены: updateCoastalSeaRockSurf(obj, time).
 */

import * as THREE from 'three';
import { createCoastalCliffTextures, createCoastalGrassCapTexture } from '../textures/tex_coastal_highway.js';

export const COASTAL_SEA_ROCK_VARIANTS = {
  tallSeaStack: { width: 9.0,  depth: 8.5, height: 15.5 },
  twinNeedles:  { width: 11.5, depth: 7.5, height: 12.5 },
  reefCluster:  { width: 12.0, depth: 9.5, height: 4.2 },
  seaArchStack: { width: 11.0, depth: 7.5, height: 9.2 }
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seaRockNoise(x, y, z, seed) {
  const s = seed * 0.191;
  return (
    Math.sin(x * 0.65 + z * 0.55 + s) * 0.45 +
    Math.cos(x * 1.45 - y * 1.05 + z * 1.25 + s * 1.6) * 0.30 +
    Math.sin(x * 2.9 + y * 2.2 - z * 2.5 + s * 2.4) * 0.15 +
    Math.cos(x * 5.0 - z * 4.5 + y * 2.4 + s * 3.1) * 0.10
  );
}

/**
 * Процедурная текстура кружевного кольца морской пены вокруг скалы
 */
export function createSurfFoamRingTexture(size = 256, seed = 221) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const half = size * 0.5;
  // Кольцевой градиент белой пены (прозрачный центр под скалой и мягкий внешний край)
  const g = ctx.createRadialGradient(half, half, half * 0.42, half, half, half * 0.96);
  g.addColorStop(0.0, 'rgba(255, 255, 255, 0.0)');
  g.addColorStop(0.28, 'rgba(242, 252, 255, 0.78)');
  g.addColorStop(0.55, 'rgba(220, 246, 255, 0.46)');
  g.addColorStop(0.82, 'rgba(190, 238, 250, 0.14)');
  g.addColorStop(1.0, 'rgba(190, 238, 250, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Кружевные клочья пены по окружности
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.15;
    const dist = half * (0.56 + rand() * 0.28);
    const r = 4 + rand() * 14;
    const fx = half + Math.cos(a) * dist;
    const fy = half + Math.sin(a) * dist;
    const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, r);
    fg.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
    fg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(fx, fy, r, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function splitSeaRockGeo(srcGeo, opts) {
  const { totalHeight = 12.0, wetHeight = 3.0, allowCap = true, capMinHeight = 6.0, seed = 221, uvScale = 0.22 } = opts;
  const nonIdx = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  const pos = nonIdx.attributes.position;
  const triCount = pos.count / 3;

  const rockPos = [], rockNorm = [], rockUv = [], rockCol = [];
  const capPos  = [], capNorm  = [], capUv  = [], capCol  = [];

  const cWetDark  = new THREE.Color(0x3f474a); // мокрый тёмный камень у ватерлинии
  const cMidStone = new THREE.Color(0xb29e82);
  const cDryTop   = new THREE.Color(0xe0d2b8);
  const cCapDark  = new THREE.Color(0x527a38);
  const cCapSun   = new THREE.Color(0x8ea84e);
  const tmpC = new THREE.Color();

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = t * 3 + 1, i2 = t * 3 + 2;
    const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
    const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
    const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);
    const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3, cz = (z0 + z1 + z2) / 3;

    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
    const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
    let fnx = uy * vz - uz * vy, fny = uz * vx - ux * vz, fnz = ux * vy - uy * vx;
    const flen = Math.hypot(fnx, fny, fnz) || 1;
    fnx /= flen; fny /= flen; fnz /= flen;

    const isCap = allowCap && cy > capMinHeight && fny > 0.62;
    const verts = [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
    const useXProj = Math.abs(fnx) > Math.abs(fnz);

    for (let k = 0; k < 3; k++) {
      const [px, py, pz] = verts[k];
      const vh = THREE.MathUtils.clamp(py / Math.max(1.0, totalHeight), 0, 1);
      const vn = seaRockNoise(px * 0.5, py * 0.45, pz * 0.5, seed + 31);

      if (isCap) {
        capPos.push(px, py, pz); capNorm.push(fnx, fny, fnz); capUv.push(px * 0.28, pz * 0.28);
        tmpC.copy(cCapDark).lerp(cCapSun, THREE.MathUtils.clamp(0.45 + vn * 0.4, 0, 1));
        capCol.push(tmpC.r, tmpC.g, tmpC.b);
      } else {
        rockPos.push(px, py, pz); rockNorm.push(fnx, fny, fnz);
        rockUv.push((useXProj ? pz : px) * uvScale, py * uvScale);
        const wetMix = THREE.MathUtils.clamp(py / Math.max(0.5, wetHeight), 0, 1);
        tmpC.copy(cMidStone).lerp(cDryTop, THREE.MathUtils.clamp(0.32 + vh * 0.55 + vn * 0.25, 0, 1));
        if (wetMix < 1.0) tmpC.lerp(cWetDark, Math.pow(1.0 - wetMix, 1.2) * 0.72);
        if (fny < -0.1) tmpC.multiplyScalar(0.82);
        rockCol.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.Float32BufferAttribute([...rockPos, ...capPos], 3));
  outGeo.setAttribute('normal', new THREE.Float32BufferAttribute([...rockNorm, ...capNorm], 3));
  outGeo.setAttribute('uv', new THREE.Float32BufferAttribute([...rockUv, ...capUv], 2));
  outGeo.setAttribute('color', new THREE.Float32BufferAttribute([...rockCol, ...capCol], 3));
  const rv = rockPos.length / 3, cv = capPos.length / 3;
  if (rv > 0) outGeo.addGroup(0, rv, 0);
  if (cv > 0) outGeo.addGroup(rv, cv, 1);
  return outGeo;
}

function buildSeaCragGeo(opts) {
  const {
    rx = 3.2, ry = 14.0, rz = 2.8,
    detail = 3, seed = 221, cleaveCount = 7,
    taper = 0.58, leanX = 0.0, leanZ = 0.0,
    allowCap = true, capMinHeight = 6.0
  } = opts;
  const rand = mulberry32(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;

  const planes = [];
  for (let p = 0; p < cleaveCount; p++) {
    const theta = (p / cleaveCount) * Math.PI * 2 + (rand() - 0.5) * 0.6;
    const elev = (rand() - 0.35) * 0.95;
    const nx = Math.cos(theta) * Math.cos(elev), ny = Math.sin(elev), nz = Math.sin(theta) * Math.cos(elev);
    const len = Math.hypot(nx, ny, nz) || 1;
    planes.push({ nx: nx / len, ny: ny / len, nz: nz / len, d: 0.48 + rand() * 0.28, strength: 0.78 + rand() * 0.18 });
  }

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    for (let p = 0; p < planes.length; p++) {
      const pl = planes[p], dot = vx * pl.nx + vy * pl.ny + vz * pl.nz;
      if (dot > pl.d) { const ex = (dot - pl.d) * pl.strength; vx -= pl.nx * ex; vy -= pl.ny * ex; vz -= pl.nz * ex; }
    }
    const hNorm = THREE.MathUtils.clamp((vy + 1.0) * 0.5, 0, 1);
    const n = seaRockNoise(vx * 2.0, vy * 2.2, vz * 2.0, seed);
    const widthCurve = THREE.MathUtils.lerp(1.18, taper, Math.pow(hNorm, 0.85));
    const py = hNorm * (ry + 1.2) - 1.2; // уходит на 1.2м под воду!
    const px = vx * rx * widthCurve * (1.0 + n * 0.22) + leanX * hNorm * hNorm;
    const pz = vz * rz * widthCurve * (1.0 + n * 0.22) + leanZ * hNorm * hNorm;
    pos.setXYZ(i, px, py, pz);
  }

  return splitSeaRockGeo(geo, { totalHeight: ry, wetHeight: 2.8, allowCap, capMinHeight, seed });
}

/**
 * Отдельно стоящая морская скала со сквозным волновым окном (verified outward CCW winding!)
 */
function buildSeaKeyholeArchGeo(seed = 229) {
  const segU = 20, segV = 11, spanX = 4.2, archH = 8.8;
  const positions = [], indices = [];
  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU, phi = Math.PI * (1.0 - u);
    const cx = Math.cos(phi) * spanX, cy = Math.sin(phi) * (archH * 0.78) - 0.6;
    const isFoot = Math.min(u, 1.0 - u) < 0.22;
    const radR = isFoot ? 2.5 : 1.75 + Math.cos(phi * 2) * 0.35;
    const radZ = isFoot ? 3.2 : 2.5;
    const nx = -Math.cos(phi), ny = -Math.sin(phi);
    for (let iv = 0; iv <= segV; iv++) {
      const ang = (iv / segV) * Math.PI * 2;
      let px = cx + nx * Math.cos(ang) * radR;
      let py = cy + ny * Math.cos(ang) * radR;
      let pz = Math.sin(ang) * radZ;
      const n = seaRockNoise(px * 0.45, py * 0.45, pz * 0.45, seed);
      px += n * 0.45; pz += n * 0.55; py += n * 0.35;
      if (iu === 0 || iu === segU) py = -1.2;
      positions.push(px, py, pz);
    }
  }
  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv, b = a + 1, c = a + stride, d = c + 1;
      // Проверенный outward CCW обход!
      indices.push(a, c, b, b, c, d);
    }
  }
  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setIndex(indices);
  return splitSeaRockGeo(rawGeo, { totalHeight: archH, wetHeight: 2.8, allowCap: true, capMinHeight: 6.2, seed });
}

export function createCoastalSeaRock(options = {}) {
  const {
    variant = 'tallSeaStack',
    seed = 221,
    scale = 1.0,
    cliffTextures = null,
    turfTexture = null,
    foamTexture = null,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `CoastalSeaRock_${variant}`;
  const rand = mulberry32(seed);

  const cTex = cliffTextures || createCoastalCliffTextures(512, seed);
  const tTex = turfTexture || createCoastalGrassCapTexture(256, seed + 17);
  const fTex = foamTexture || createSurfFoamRingTexture(256, seed + 41);

  const rockMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: cTex.map, vertexColors: true, flatShading: true })
    : new THREE.MeshStandardMaterial({
        map: cTex.map, bumpMap: cTex.bumpMap, bumpScale: 0.28,
        roughness: 0.78, metalness: 0.06, vertexColors: true, flatShading: true
      });
  const turfMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: tTex, vertexColors: true, flatShading: true })
    : new THREE.MeshStandardMaterial({ map: tTex, roughness: 0.90, vertexColors: true, flatShading: true });

  const mats = [rockMat, turfMat];
  const foamRings = [];

  const addRock = (geo, px, py, pz, ry = 0) => {
    const m = new THREE.Mesh(geo, mats);
    m.position.set(px, py, pz); m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  };

  const addFoamPair = (px, pz, radX, radZ, phaseOffset = 0) => {
    for (let layer = 0; layer < 2; layer++) {
      const fMat = new THREE.MeshBasicMaterial({
        map: fTex,
        color: 0xf4fcff,
        transparent: true,
        opacity: layer === 0 ? 0.65 : 0.42,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(radX * 2, radZ * 2), fMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(px, 0.06 + layer * 0.02, pz);
      ring.userData = { baseScale: 1.0, phase: phaseOffset + layer * Math.PI };
      group.add(ring);
      foamRings.push(ring);
    }
  };

  if (variant === 'tallSeaStack') {
    addRock(buildSeaCragGeo({ rx: 3.6, ry: 15.5, rz: 3.2, detail: 3, seed: seed + 1, cleaveCount: 8, taper: 0.42, leanX: 0.8, allowCap: true, capMinHeight: 11.0 }), 0, 0, 0, 0.3);
    addRock(buildSeaCragGeo({ rx: 2.2, ry: 6.2, rz: 2.0, detail: 2, seed: seed + 19, cleaveCount: 6, taper: 0.50, leanX: -0.6, allowCap: false }), 3.6, 0, 1.4, 1.1);
    addRock(buildSeaCragGeo({ rx: 1.5, ry: 2.8, rz: 1.4, detail: 2, seed: seed + 37, cleaveCount: 6, taper: 0.55, allowCap: false }), -3.2, 0, -1.5, 2.2);
    addFoamPair(0.2, 0.2, 6.4, 5.8, 0);
  } else if (variant === 'twinNeedles') {
    addRock(buildSeaCragGeo({ rx: 2.6, ry: 12.5, rz: 2.2, detail: 3, seed: seed + 5, cleaveCount: 7, taper: 0.24, leanX: -1.4, allowCap: true, capMinHeight: 9.8 }), -2.6, 0, -0.4, 0.4);
    addRock(buildSeaCragGeo({ rx: 2.2, ry: 9.4, rz: 1.9, detail: 3, seed: seed + 23, cleaveCount: 7, taper: 0.26, leanX: 1.2, allowCap: false }), 2.8, 0, 0.7, -0.8);
    addRock(buildSeaCragGeo({ rx: 1.8, ry: 3.1, rz: 1.6, detail: 2, seed: seed + 41, cleaveCount: 6, taper: 0.58, allowCap: false }), 0.2, 0, 2.2, 1.4);
    addFoamPair(-2.4, -0.3, 4.6, 4.2, 0.4);
    addFoamPair(2.6, 0.8, 4.2, 3.8, 1.9);
  } else if (variant === 'reefCluster') {
    const pts = [
      { x: 0.0,  z: 0.0,  rx: 2.8, ry: 4.2, rz: 2.2 },
      { x: -3.4, z: 1.4,  rx: 2.1, ry: 2.9, rz: 1.8 },
      { x: 3.6,  z: -1.2, rx: 2.3, ry: 3.2, rz: 1.9 },
      { x: -1.6, z: -2.8, rx: 1.6, ry: 2.1, rz: 1.5 },
      { x: 2.1,  z: 2.8,  rx: 1.8, ry: 2.3, rz: 1.5 },
      { x: -4.8, z: -1.6, rx: 1.3, ry: 1.6, rz: 1.2 }
    ];
    pts.forEach((p, idx) => {
      addRock(buildSeaCragGeo({ rx: p.rx, ry: p.ry, rz: p.rz, detail: 2, seed: seed + 11 + idx * 17, cleaveCount: 6, taper: 0.46, allowCap: false }), p.x, 0, p.z, rand() * Math.PI * 2);
    });
    addFoamPair(0, 0, 7.6, 6.2, 0.2);
  } else {
    addRock(buildSeaKeyholeArchGeo(seed + 13), 0, 0, 0, 0);
    addRock(buildSeaCragGeo({ rx: 1.9, ry: 4.2, rz: 1.8, detail: 2, seed: seed + 47, cleaveCount: 6, taper: 0.52, allowCap: false }), -5.4, 0, 1.1, 0.7);
    addFoamPair(0, 0, 7.2, 5.4, 0.8);
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 22,
    name: 'CoastalSeaRock',
    variant,
    seed,
    foamRings,
    dimensions: COASTAL_SEA_ROCK_VARIANTS[variant] || COASTAL_SEA_ROCK_VARIANTS.tallSeaStack
  };

  return group;
}

/**
 * Плавная пульсация и расхождение колец морской пены вокруг скалы
 */
export function updateCoastalSeaRockSurf(rockObj, time) {
  const rings = rockObj?.userData?.foamRings;
  if (!rings) return;
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i];
    const ph = r.userData.phase || 0;
    const cycle = ((time * 0.42 + ph / (Math.PI * 2)) % 1 + 1) % 1; // 0..1
    const sc = 0.88 + cycle * 0.34;
    r.scale.set(sc, sc, 1);
    r.material.opacity = Math.sin(cycle * Math.PI) * 0.74;
    r.position.y = 0.05 + Math.sin(time * 1.4 + ph) * 0.05;
  }
}
