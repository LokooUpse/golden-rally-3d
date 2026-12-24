/**
 * NEON RALLY 3D — Модель №21: CoastalCliff (Прибрежные утёсы, мысы и скальные арки над океаном)
 *
 * Биом #3 (Coastal Highway — дух Big Sur / Amalfi Coast).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость основания/воды y = 0.
 *
 * Архитектура:
 *   - 4 модульных варианта прибрежных скал:
 *     'seaPromontory'    — высокий прибрежный мыс (14м) с подмытой прибоем базой и зелёным плато сверху
 *     'highwayBluff'     — внутренний скальный обрыв вдоль прибрежного шоссе с террасами и осыпью
 *     'seaCaveBluff'     — монолитный утёс с вымытым волнами морским гротом/аркой и травяной шапкой
 *     'terracedHeadland' — ступенчатый прибрежный берег в 3 террасы для панорамных поворотов
 *   - Автоматическое разделение по нормали: крутые стены -> тёплый прибрежный известняк/песчаник
 *     с тёмной влажной зоной прибоя у воды, верхние полки -> солнечный прибрежный дёрн.
 */

import * as THREE from 'three';
import { createCoastalCliffTextures, createCoastalGrassCapTexture } from '../textures/tex_coastal_highway.js';

export const COASTAL_CLIFF_VARIANTS = {
  seaPromontory:    { width: 20.0, depth: 14.0, height: 14.0 },
  highwayBluff:     { width: 18.0, depth: 11.0, height: 12.5 },
  seaCaveBluff:     { width: 20.0, depth: 12.0, height: 11.5 },
  terracedHeadland: { width: 16.0, depth: 12.0, height: 7.5 }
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

function coastalNoise(x, y, z, seed) {
  const s = seed * 0.173;
  return (
    Math.sin(x * 0.48 + z * 0.42 + s) * 0.45 +
    Math.cos(x * 1.15 - y * 0.85 + z * 1.05 + s * 1.6) * 0.30 +
    Math.sin(x * 2.4 + y * 1.9 - z * 2.1 + s * 2.3) * 0.15 +
    Math.cos(x * 4.5 - z * 4.1 + y * 2.2 + s * 3.1) * 0.10
  );
}

/**
 * Разделение non-indexed геометрии прибрежного утёса на:
 *   grp 0 = известняково-песчаниковые стены с влажной зоной прибоя внизу
 *   grp 1 = солнечное прибрежное травяное плато сверху (planar XZ UVs)
 */
function splitCoastalRockAndTurf(srcGeo, opts) {
  const {
    turfThreshold = 0.56,
    turfMinHeight = 1.8,
    totalHeight = 12.0,
    wetLineHeight = 2.2,
    seed = 301,
    uvScale = 0.20
  } = opts;

  const nonIdx = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  const pos = nonIdx.attributes.position;
  const triCount = pos.count / 3;

  const rockPos = [], rockNorm = [], rockUv = [], rockCol = [];
  const turfPos = [], turfNorm = [], turfUv = [], turfCol = [];

  const cWetBase  = new THREE.Color(0x52524c); // мокрый камень в зоне прибоя
  const cWarmRock = new THREE.Color(0xc2a884); // тёплый прибрежный песчаник/известняк
  const cSunCliff = new THREE.Color(0xe4d4b6); // освещённая солнцем светлая порода
  const cTurfDeep = new THREE.Color(0x5c823e);
  const cTurfSun  = new THREE.Color(0x98ad54);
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

    const nNoise = coastalNoise(cx * 0.4, cy * 0.3, cz * 0.4, seed + 17);
    const isTurf = cy > turfMinHeight && fny > (turfThreshold + nNoise * 0.12);

    const verts = [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
    const useXProj = Math.abs(fnx) > Math.abs(fnz);

    for (let k = 0; k < 3; k++) {
      const [px, py, pz] = verts[k];
      const vh = THREE.MathUtils.clamp(py / Math.max(1.0, totalHeight), 0, 1);
      const vn = coastalNoise(px * 0.45, py * 0.4, pz * 0.45, seed + 41);

      if (isTurf) {
        turfPos.push(px, py, pz);
        turfNorm.push(fnx, fny, fnz);
        turfUv.push(px * 0.25, pz * 0.25);
        tmpC.copy(cTurfDeep).lerp(cTurfSun, THREE.MathUtils.clamp(0.45 + vn * 0.40 + fny * 0.20, 0, 1));
        turfCol.push(tmpC.r, tmpC.g, tmpC.b);
      } else {
        rockPos.push(px, py, pz);
        rockNorm.push(fnx, fny, fnz);
        rockUv.push((useXProj ? pz : px) * uvScale, py * uvScale);

        const wetFactor = wetLineHeight > 0 ? THREE.MathUtils.clamp(py / wetLineHeight, 0, 1) : 1.0;
        const sunMix = THREE.MathUtils.clamp(0.35 + vh * 0.45 + vn * 0.25 + Math.max(0, fny) * 0.20, 0, 1);
        tmpC.copy(cWarmRock).lerp(cSunCliff, sunMix);
        if (wetFactor < 1.0) {
          tmpC.lerp(cWetBase, (1.0 - wetFactor) * 0.62);
        }
        if (fny < -0.1) tmpC.multiplyScalar(0.82);
        rockCol.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.Float32BufferAttribute([...rockPos, ...turfPos], 3));
  outGeo.setAttribute('normal', new THREE.Float32BufferAttribute([...rockNorm, ...turfNorm], 3));
  outGeo.setAttribute('uv', new THREE.Float32BufferAttribute([...rockUv, ...turfUv], 2));
  outGeo.setAttribute('color', new THREE.Float32BufferAttribute([...rockCol, ...turfCol], 3));

  const rockVerts = rockPos.length / 3, turfVerts = turfPos.length / 3;
  if (rockVerts > 0) outGeo.addGroup(0, rockVerts, 0);
  if (turfVerts > 0) outGeo.addGroup(rockVerts, turfVerts, 1);
  return outGeo;
}

/**
 * Строит угловатый прибрежный утёс с плоским травянистым плато и подмывом волн у основания
 */
function buildCoastalBluffBlock(opts) {
  const {
    rx = 6.0, ry = 12.0, rz = 4.5,
    detail = 3,
    seed = 301,
    cleaveCount = 7,
    flatTop = 0.72,
    waveUndercut = 0.14,
    wetLineHeight = 2.4,
    turfMinHeight = 2.0
  } = opts;

  const rand = mulberry32(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;

  const planes = [];
  for (let p = 0; p < cleaveCount; p++) {
    const theta = (p / cleaveCount) * Math.PI * 2 + (rand() - 0.5) * 0.55;
    const elev = (rand() - 0.45) * 0.75;
    const nx = Math.cos(theta) * Math.cos(elev), ny = Math.sin(elev), nz = Math.sin(theta) * Math.cos(elev);
    const len = Math.hypot(nx, ny, nz) || 1;
    planes.push({ nx: nx / len, ny: ny / len, nz: nz / len, d: 0.52 + rand() * 0.26, strength: 0.76 + rand() * 0.18 });
  }

  let minY = Infinity;
  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);

    for (let p = 0; p < planes.length; p++) {
      const pl = planes[p];
      const dot = vx * pl.nx + vy * pl.ny + vz * pl.nz;
      if (dot > pl.d) {
        const ex = (dot - pl.d) * pl.strength;
        vx -= pl.nx * ex; vy -= pl.ny * ex; vz -= pl.nz * ex;
      }
    }

    // Плоское плато мыса сверху (для травяного ковра)
    if (vy > flatTop) {
      vy = flatTop + (vy - flatTop) * 0.16;
    }

    const n = coastalNoise(vx * 2.1, vy * 2.2, vz * 2.1, seed);
    const strata = Math.sin(vy * 8.5 + vx * 1.4) * 0.055;
    const hNorm = THREE.MathUtils.clamp((vy + 1.0) * 0.5, 0, 1);

    // Волновой подмыв в нижней трети утёса (hNorm ~ 0.12..0.28)
    const undercut = waveUndercut * Math.exp(-Math.pow((hNorm - 0.18) / 0.12, 2));
    const radMul = 1.0 + n * 0.22 + strata - undercut;

    vx = vx * rx * radMul;
    vz = vz * rz * radMul;
    vy = (vy + 0.85) * 0.58 * ry;

    if (vy < minY) minY = vy;
    pos.setXYZ(i, vx, vy, vz);
  }

  for (let i = 0; i < pos.count; i++) {
    let py = pos.getY(i) - minY;
    if (py < 0.08) py = 0;
    pos.setY(i, py);
  }

  return splitCoastalRockAndTurf(geo, {
    turfThreshold: 0.55,
    turfMinHeight,
    totalHeight: ry,
    wetLineHeight,
    seed
  });
}

/**
 * Монолитный прибрежный утёс с вымытым волнами морским гротом / аркой
 * (единая сетка с проверенным outward CCW обходом, без «приклеенных труб»)
 */
function buildSeaCaveArchGeo(seed = 309) {
  const segU = 22; // вдоль дуги арки
  const segV = 12; // вокруг сечения
  const spanX = 8.4;
  const archH = 10.8;

  const positions = [];
  const indices = [];

  for (let iu = 0; iu <= segU; iu++) {
    const u = iu / segU; // 0 = левая опора у воды, 0.5 = верх свода, 1 = правая опора
    const phi = Math.PI * (1.0 - u); // pi -> 0
    const cx = Math.cos(phi) * spanX;
    const cy = Math.sin(phi) * (archH * 0.74) + (u > 0.15 && u < 0.85 ? 0.6 : 0.0);

    // Опоры массивнее, свод чуть стройнее, но с плоской «столовой» вершиной
    const isFoot = Math.min(u, 1.0 - u) < 0.18;
    const radR = isFoot ? 4.4 : 2.9 + Math.cos(phi * 2) * 0.7;
    const radZ = isFoot ? 5.2 : 4.2;

    const tx = -Math.sin(phi), ty = Math.cos(phi);
    const nx = -ty, ny = tx; // радиальная нормаль в плоскости XY

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const ang = v * Math.PI * 2;
      const cA = Math.cos(ang), sA = Math.sin(ang);

      let px = cx + nx * cA * radR;
      let py = cy + ny * cA * radR;
      let pz = sA * radZ;

      const n = coastalNoise(px * 0.35, py * 0.35, pz * 0.35, seed);
      px += n * 0.75;
      pz += n * 0.85;
      py += n * 0.45;

      // Выравниваем верхнюю кромку арки в плоское травянистое плато мыса (y ~ 10.6..11.2)
      if (py > 10.2) py = 10.2 + (py - 10.2) * 0.22;
      // Сажаем основания опор ровно в воду/землю (y = 0)
      if (iu === 0 || iu === segU || py < 0.1) py = 0.0;

      positions.push(px, py, pz);
    }
  }

  const stride = segV + 1;
  for (let iu = 0; iu < segU; iu++) {
    for (let iv = 0; iv < segV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setIndex(indices);

  return splitCoastalRockAndTurf(rawGeo, {
    turfThreshold: 0.56,
    turfMinHeight: 7.2,
    totalHeight: 11.5,
    wetLineHeight: 2.6,
    seed
  });
}

/**
 * Создание модульной модели прибрежной скалы (#21 CoastalCliff)
 */
export function createCoastalCliff(options = {}) {
  const {
    variant = 'seaPromontory',
    seed = 301,
    scale = 1.0,
    cliffTextures = null,
    turfTexture = null,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `CoastalCliff_${variant}`;
  const rand = mulberry32(seed);

  const cTex = cliffTextures || createCoastalCliffTextures(512, seed);
  const tTex = turfTexture || createCoastalGrassCapTexture(256, seed + 19);

  const rockMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: cTex.map, vertexColors: true, flatShading: true })
    : new THREE.MeshStandardMaterial({
        map: cTex.map, bumpMap: cTex.bumpMap, bumpScale: 0.28,
        roughness: 0.86, metalness: 0.04, vertexColors: true, flatShading: true
      });

  const turfMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: tTex, vertexColors: true, flatShading: true })
    : new THREE.MeshStandardMaterial({
        map: tTex, roughness: 0.90, metalness: 0.02, vertexColors: true, flatShading: true
      });

  const mats = [rockMat, turfMat];
  const addPart = (geo, px, py, pz, ry = 0) => {
    const m = new THREE.Mesh(geo, mats);
    m.position.set(px, py, pz);
    m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  };

  if (variant === 'seaPromontory') {
    // Главный мыс над океаном + боковые утёсы + пара прибрежных камней у подножия
    addPart(buildCoastalBluffBlock({ rx: 7.2, ry: 14.0, rz: 5.4, detail: 3, seed: seed + 1, cleaveCount: 8, flatTop: 0.68, waveUndercut: 0.16, wetLineHeight: 2.6, turfMinHeight: 5.0 }), 0, 0, 0, 0.2);
    addPart(buildCoastalBluffBlock({ rx: 5.2, ry: 9.6, rz: 4.2, detail: 3, seed: seed + 19, cleaveCount: 7, flatTop: 0.66, waveUndercut: 0.14, wetLineHeight: 2.4, turfMinHeight: 3.5 }), -6.2, 0, 1.8, -0.5);
    addPart(buildCoastalBluffBlock({ rx: 4.8, ry: 8.2, rz: 3.8, detail: 2, seed: seed + 37, cleaveCount: 6, flatTop: 0.64, waveUndercut: 0.14, wetLineHeight: 2.4, turfMinHeight: 3.0 }), 6.4, 0, -1.2, 0.7);
    addPart(buildCoastalBluffBlock({ rx: 2.8, ry: 3.2, rz: 2.4, detail: 2, seed: seed + 53, cleaveCount: 6, flatTop: 0.75, waveUndercut: 0.08, wetLineHeight: 2.2, turfMinHeight: 9.0 }), 3.2, 0, 5.2, 1.2);
  } else if (variant === 'highwayBluff') {
    // Внутренний прибрежный обрыв вдоль шоссе (без мокрой прибойной линии)
    addPart(buildCoastalBluffBlock({ rx: 6.4, ry: 12.5, rz: 4.2, detail: 3, seed: seed + 5, cleaveCount: 8, flatTop: 0.70, waveUndercut: 0.0, wetLineHeight: 0.0, turfMinHeight: 4.5 }), 0, 0, -0.5, 0.12);
    addPart(buildCoastalBluffBlock({ rx: 5.0, ry: 8.8, rz: 3.6, detail: 3, seed: seed + 23, cleaveCount: 7, flatTop: 0.68, waveUndercut: 0.0, wetLineHeight: 0.0, turfMinHeight: 3.0 }), -5.6, 0, 0.8, -0.4);
    addPart(buildCoastalBluffBlock({ rx: 4.8, ry: 9.6, rz: 3.5, detail: 2, seed: seed + 41, cleaveCount: 7, flatTop: 0.68, waveUndercut: 0.0, wetLineHeight: 0.0, turfMinHeight: 3.2 }), 5.4, 0, 0.5, 0.55);
    for (let i = 0; i < 4; i++) {
      const bx = -5.5 + i * 3.6 + (rand() - 0.5), bz = 3.2 + rand() * 1.1;
      addPart(buildCoastalBluffBlock({ rx: 1.3 + rand() * 0.7, ry: 1.2 + rand() * 0.7, rz: 1.0 + rand() * 0.5, detail: 2, seed: seed + 71 + i * 9, cleaveCount: 6, flatTop: 0.78, waveUndercut: 0, wetLineHeight: 0, turfMinHeight: 9.0 }), bx, 0, bz, rand() * Math.PI * 2);
    }
  } else if (variant === 'seaCaveBluff') {
    // Монолитная морская арка-грот + массивные береговые контрфорсы
    addPart(buildSeaCaveArchGeo(seed + 11), 0, 0, 0, 0);
    addPart(buildCoastalBluffBlock({ rx: 4.5, ry: 10.6, rz: 4.6, detail: 2, seed: seed + 29, cleaveCount: 7, flatTop: 0.68, waveUndercut: 0.14, wetLineHeight: 2.6, turfMinHeight: 5.0 }), -9.4, 0, 0.6, 0.4);
    addPart(buildCoastalBluffBlock({ rx: 4.2, ry: 9.4, rz: 4.2, detail: 2, seed: seed + 47, cleaveCount: 7, flatTop: 0.68, waveUndercut: 0.14, wetLineHeight: 2.6, turfMinHeight: 4.5 }), 9.2, 0, -0.4, -0.35);
  } else {
    // terracedHeadland: 3 широкие ступенчатые прибрежные террасы к воде
    addPart(buildCoastalBluffBlock({ rx: 6.4, ry: 7.5, rz: 4.8, detail: 3, seed: seed + 3, cleaveCount: 7, flatTop: 0.62, waveUndercut: 0.06, wetLineHeight: 1.8, turfMinHeight: 2.2 }), -1.8, 0, -2.2, 0.15);
    addPart(buildCoastalBluffBlock({ rx: 5.8, ry: 4.6, rz: 4.4, detail: 3, seed: seed + 17, cleaveCount: 7, flatTop: 0.60, waveUndercut: 0.10, wetLineHeight: 2.0, turfMinHeight: 1.6 }), 2.2, 0, 1.4, -0.35);
    addPart(buildCoastalBluffBlock({ rx: 4.6, ry: 2.3, rz: 3.8, detail: 2, seed: seed + 31, cleaveCount: 6, flatTop: 0.58, waveUndercut: 0.12, wetLineHeight: 1.8, turfMinHeight: 1.1 }), 4.6, 0, 4.2, 0.55);
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 21,
    name: 'CoastalCliff',
    variant,
    seed,
    dimensions: COASTAL_CLIFF_VARIANTS[variant] || COASTAL_CLIFF_VARIANTS.seaPromontory
  };

  return group;
}
