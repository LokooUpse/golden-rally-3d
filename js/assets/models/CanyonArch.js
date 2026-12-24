/**
 * NEON RALLY 3D — Модель №12 (v2): CanyonArch (Монолитная скальная арка Red Rock Canyon)
 *
 * Референс: экран загрузки Red Rock Canyon (1000039657.jpg) и трасса каньона (1000039654.jpg).
 * Каноническая система координат: 1 ед. = 1 метр, земля y = 0.
 * Дорога проходит по оси -Z / +Z, арка высечена в монолитном скальном массиве поперёк по оси X.
 *
 * Архитектура v2 (цельный монолит без «приклеенной трубы»):
 *   - Единая параметрическая скальная стена с вымытым эрозией сводом: левый массив,
 *     ступенчатые плечи, плоский рваный гребень плато (mesa bridge) и правый массив —
 *     одна непрерывная гранёная 3D-геометрия без единого шва!
 *   - Автоматическое разделение граней по нормалям:
 *       * Вертикальные стены, фасады и свод -> слоистый песчаник с мировой привязкой (слои
 *         идут строго горизонтально через всю арку!)
 *       * Верхнее плато и горизонтальные полки -> пыльный растрескавшийся caprock без полос
 *   - 3 выразительных варианта:
 *       'monumentalSpan'   — монументальная арка-мост каньона с боковыми контрфорсами
 *       'asymmetricBridge' — дикая асимметричная скала-арка (высокий утёс слева, покатый хребет справа)
 *       'doubleTunnel'     — сдвоенный каньонный тоннель из двух арок со световым колодцем посередине
 */

import * as THREE from 'three';
import {
  createRedRockStrataTextures,
  createRedRockCaprockTextures
} from '../textures/tex_gravel_road.js';

export const CANYON_ARCH_VARIANTS = {
  monumentalSpan: {
    openHalfX: 8.6,
    wallH: 6.2,
    vaultH: 11.8,
    leftThick: 8.8,
    rightThick: 8.4,
    bridgeThick: 4.6,
    leftPeakAdd: 2.2,
    rightPeakAdd: 1.4,
    baseDepthZ: 12.2,
    topDepthZ: 7.4,
    doubleSpan: false
  },
  asymmetricBridge: {
    openHalfX: 8.8,
    wallH: 6.5,
    vaultH: 12.4,
    leftThick: 10.6,
    rightThick: 7.4,
    bridgeThick: 4.4,
    leftPeakAdd: 6.8,
    rightPeakAdd: -0.6,
    baseDepthZ: 13.0,
    topDepthZ: 7.8,
    doubleSpan: false
  },
  doubleTunnel: {
    openHalfX: 8.4,
    wallH: 5.8,
    vaultH: 11.2,
    leftThick: 8.4,
    rightThick: 8.4,
    bridgeThick: 4.2,
    leftPeakAdd: 1.8,
    rightPeakAdd: 1.8,
    baseDepthZ: 10.2,
    topDepthZ: 6.2,
    doubleSpan: true
  }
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

function rockNoise(x, y, z, seed) {
  const s = seed * 0.137;
  return (
    Math.sin(x * 0.34 + z * 0.28 + s) * 0.45 +
    Math.cos(x * 0.72 - y * 0.52 + z * 0.65 + s * 1.7) * 0.30 +
    Math.sin(x * 1.55 + y * 1.25 - z * 1.20 + s * 2.3) * 0.15 +
    Math.cos(x * 2.9 - z * 2.6 + y * 0.95 + s * 3.1) * 0.10
  );
}

/**
 * Единая монолитная скальная арка с вымытым сводом и плоским рваным гребнем плато.
 * Строит non-indexed гранёную геометрию с 2 группами материалов:
 *   group 0 = слоистые стены и свод (wallMat)
 *   group 1 = верхнее пыльное плато и горизонтальные полки (capMat)
 */
function buildMonolithicArch({
  openHalfX,
  wallH,
  vaultH,
  leftThick,
  rightThick,
  bridgeThick,
  leftPeakAdd,
  rightPeakAdd,
  baseDepthZ,
  topDepthZ,
  zOffset = 0,
  seed = 112,
  wallMat,
  capMat
}) {
  const N = 28; // Станций вдоль дуги от левого основания до правого
  const ring = []; // ring[i] = массив из 12 точек THREE.Vector3 вокруг сечения

  const topPlateauBaseY = vaultH + bridgeThick;

  for (let i = 0; i <= N; i++) {
    const t = i / N; // 0 (лево низ) .. 0.5 (замок свода) .. 1.0 (право низ)

    // --- 1. Внутренний контур проёма (inner edge) ---
    let ix, iy;
    if (t < 0.24) {
      const k = t / 0.24; // 0..1 вверх по левой внутренней стене
      ix = -openHalfX * (1.06 - k * 0.08);
      iy = -0.35 + k * (wallH + 0.35);
    } else if (t <= 0.76) {
      const s = (t - 0.24) / 0.52; // 0..1 по своду слева направо
      const ang = Math.PI * (1 - s); // PI -> 0
      ix = Math.cos(ang) * (openHalfX * 0.98);
      // Уплощённый естественный свод песчаника (не идеальный полукруг)
      const archLift = Math.pow(Math.sin(ang), 0.78);
      iy = wallH + archLift * (vaultH - wallH);
    } else {
      const k = (t - 0.76) / 0.24; // 0..1 вниз по правой внутренней стене
      ix = openHalfX * (0.98 + k * 0.08);
      iy = wallH - k * (wallH + 0.35);
    }

    // --- 2. Внешний контур скального массива и плато-перемычки (outer edge) ---
    let ox, oy;
    if (t < 0.26) {
      const k = t / 0.26; // 0..1 подъём по внешнему левому обрыву
      const talus = Math.pow(1 - k, 2.0) * 3.8;
      // Ступенчатая скала
      const step = k < 0.42 ? 1.1 : k < 0.74 ? 0.25 : -0.45;
      ox = -(openHalfX + leftThick * (1.0 - k * 0.16) + talus + step);
      oy = -0.35 + k * (topPlateauBaseY + leftPeakAdd + 0.35);
    } else if (t <= 0.74) {
      const s = (t - 0.26) / 0.48; // 0..1 по верхнему гребню плато
      const xL = -(openHalfX + leftThick * 0.84 - 0.45);
      const xR = (openHalfX + rightThick * 0.84 - 0.45);
      ox = xL + (xR - xL) * s;

      // Естественный рельеф верха перемычки: плоский/ступенчатый гребень, чуть проседает в центре
      const sideH = (topPlateauBaseY + leftPeakAdd) * (1 - s) + (topPlateauBaseY + rightPeakAdd) * s;
      const saddleDip = Math.sin(s * Math.PI) * 1.45;
      const ridgeStep = Math.round(rockNoise(ox * 0.22, 2.0, zOffset * 0.2, seed + 5) * 2) * 0.42;
      oy = Math.max(iy + 2.35, sideH - saddleDip + ridgeStep);
    } else {
      const k = (t - 0.74) / 0.26; // 0..1 спуск по внешнему правому обрыву
      const talus = Math.pow(k, 2.0) * 3.8;
      const step = k > 0.58 ? 1.1 : k > 0.26 ? 0.25 : -0.45;
      ox = openHalfX + rightThick * (0.84 + k * 0.16) + talus + step;
      oy = (topPlateauBaseY + rightPeakAdd) * (1 - k) - 0.35 * k;
    }

    // Неровности скального проёма и внешнего обрыва
    if (i > 0 && i < N) {
      const nIn = rockNoise(ix * 0.35, iy * 0.35, zOffset * 0.3, seed + 17);
      const nOut = rockNoise(ox * 0.28, oy * 0.28, zOffset * 0.3, seed + 41);
      // Сохраняем безопасный просвет для дороги
      ix += nIn * (t > 0.24 && t < 0.76 ? 0.55 : 0.38);
      iy += nIn * (t > 0.24 && t < 0.76 ? 0.65 : 0.35);
      ox += nOut * 0.95;
      oy += nOut * 0.55;
      // Гарантируем минимальную толщину породы над сводом
      if (t >= 0.24 && t <= 0.76 && oy < iy + 2.1) oy = iy + 2.1;
    }

    // Глубина скального массива по Z: широкая у земли, чуть стройнее в замке моста
    const centerFactor = Math.sin(t * Math.PI); // 0 у земли, 1 в центре свода
    const halfZ = (baseDepthZ * 0.5) * (1 - centerFactor * 0.42) + (topDepthZ * 0.5) * (centerFactor * 0.42);
    const zJitter = rockNoise(ox * 0.2, oy * 0.2, zOffset, seed + 73) * 0.75;

    // 12-вершинное гранёное сечение (inner -> front -> outer/top -> back -> inner/vault)
    const pts = [];
    const frontSteps = [0.0, 0.33, 0.67, 1.0];

    // 0..3: Передняя фасадная стена (+Z) от inner к outer
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const f = frontSteps[sIdx];
      const px = ix + (ox - ix) * f;
      const py = iy + (oy - iy) * f;
      const faceBulge = (sIdx === 1 || sIdx === 2) ? 1.08 : 0.96;
      const nZ = rockNoise(px * 0.36, py * 0.36, 1.5, seed + 101) * 0.88;
      // На уровне земли фиксируем y = -0.35
      const finalY = (i === 0 || i === N) ? -0.35 : py;
      pts.push(new THREE.Vector3(px, finalY, zOffset + zJitter + halfZ * faceBulge + nZ));
    }

    // 4..5: Верхнее плато / внешний откос (от +Z к -Z)
    for (const zFrac of [0.35, -0.35]) {
      const nTop = rockNoise(ox * 0.32, oy * 0.32, zFrac * 3.0, seed + 131);
      const finalY = (i === 0 || i === N) ? -0.35 : oy + 0.32 + nTop * 0.45;
      pts.push(new THREE.Vector3(ox + nTop * 0.45, finalY, zOffset + zJitter + halfZ * zFrac));
    }

    // 6..9: Задняя фасадная стена (-Z) от outer к inner
    for (let sIdx = 3; sIdx >= 0; sIdx--) {
      const f = frontSteps[sIdx];
      const px = ix + (ox - ix) * f;
      const py = iy + (oy - iy) * f;
      const faceBulge = (sIdx === 1 || sIdx === 2) ? 1.08 : 0.96;
      const nZ = rockNoise(px * 0.36, py * 0.36, -1.5, seed + 157) * 0.88;
      const finalY = (i === 0 || i === N) ? -0.35 : py;
      pts.push(new THREE.Vector3(px, finalY, zOffset + zJitter - halfZ * faceBulge - nZ));
    }

    // 10..11: Внутренняя поверхность свода / стен проёма (от -Z к +Z)
    for (const zFrac of [-0.35, 0.35]) {
      const nVault = rockNoise(ix * 0.38, iy * 0.38, zFrac * 3.0, seed + 191);
      const finalY = (i === 0 || i === N) ? -0.35 : iy + nVault * 0.45;
      pts.push(new THREE.Vector3(ix + nVault * 0.32, finalY, zOffset + zJitter + halfZ * zFrac));
    }

    ring.push(pts);
  }

  // Разделяем треугольники на 2 корзины: 0 = слоистые стены/свод, 1 = верхнее плато caprock
  const buckets = [
    { pos: [], uv: [], col: [] },
    { pos: [], uv: [], col: [] }
  ];

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fNorm = new THREE.Vector3();
  const cTmp = new THREE.Color();

  function pushTri(p1, p2, p3) {
    e1.subVectors(p2, p1);
    e2.subVectors(p3, p1);
    fNorm.crossVectors(e1, e2).normalize();

    const isCap = fNorm.y > 0.60;
    const b = buckets[isCap ? 1 : 0];
    const verts = [p1, p2, p3];

    for (let k = 0; k < 3; k++) {
      const p = verts[k];
      b.pos.push(p.x, p.y, p.z);

      if (isCap) {
        // Планарный UV для верхнего плато (никаких полос!)
        b.uv.push(p.x * 0.085, p.z * 0.085);
        cTmp.setRGB(1.04, 0.96, 0.88);
      } else {
        // Мировой трипланарный горизонтальный UV — слои идут ровно по всей арке!
        const horiz = Math.abs(fNorm.x) > Math.abs(fNorm.z) ? p.z : p.x;
        b.uv.push(horiz * 0.085, p.y * 0.135);

        // Глубокий AO под сводом (fNorm.y < -0.25) и у подножия скал
        const hAO = 0.66 + 0.34 * Math.min(1, Math.max(0, p.y / 11.0));
        const underAO = fNorm.y < -0.15 ? 0.64 : 1.0;
        const ao = hAO * underAO;
        cTmp.setRGB(
          Math.min(1.06, Math.max(0.42, ao * 1.03)),
          Math.min(1.00, Math.max(0.38, ao * 0.93)),
          Math.min(0.94, Math.max(0.35, ao * 0.87))
        );
      }
      b.col.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  const S = 12;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < S; j++) {
      const jNext = (j + 1) % S;
      const a = ring[i][j];
      const b = ring[i + 1][j];
      const c = ring[i + 1][jNext];
      const d = ring[i][jNext];
      pushTri(a, b, d);
      pushTri(b, c, d);
    }
  }

  // Склеиваем оба букета в одну non-indexed BufferGeometry с двумя material groups
  const wallCount = buckets[0].pos.length / 3;
  const capCount = buckets[1].pos.length / 3;
  const totalVerts = wallCount + capCount;

  const allPos = new Float32Array(totalVerts * 3);
  const allUv = new Float32Array(totalVerts * 2);
  const allCol = new Float32Array(totalVerts * 3);

  allPos.set(buckets[0].pos, 0);
  allPos.set(buckets[1].pos, wallCount * 3);
  allUv.set(buckets[0].uv, 0);
  allUv.set(buckets[1].uv, wallCount * 2);
  allCol.set(buckets[0].col, 0);
  allCol.set(buckets[1].col, wallCount * 3);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(allPos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(allUv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(allCol, 3));
  geo.addGroup(0, wallCount, 0);
  geo.addGroup(wallCount, capCount, 1);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, [wallMat, capMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Боковой примыкающий утёс-контрфорс, впаивающий арку в стену каньона
 */
function buildFlankButtress({ width, depth, height, sides, seed, wallMat, capMat }) {
  const rand = mulberry32(seed);
  const cornerProfile = [];
  for (let i = 0; i < sides; i++) cornerProfile.push(0.80 + rand() * 0.38);

  const geo = new THREE.CylinderGeometry(0.72, 1.06, height, sides, 10, false);
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const cTmp = new THREE.Color();

  const topCapStart = geo.groups[1] ? geo.groups[1].start : pos.count;
  const topCapEnd = geo.groups[1] ? geo.groups[1].start + geo.groups[1].count : pos.count;
  const isTopVertex = new Uint8Array(pos.count);
  if (geo.index) {
    for (let i = topCapStart; i < topCapEnd; i++) isTopVertex[geo.index.getX(i)] = 1;
  }

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const hNorm = Math.max(0, Math.min(1, y / height));
    const angle = Math.atan2(z, x);
    const normAng = ((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);

    const idxF = normAng * sides;
    const i0 = Math.floor(idxF) % sides;
    const i1 = (i0 + 1) % sides;
    const frac = idxF - Math.floor(idxF);
    const polyJag = cornerProfile[i0] * (1 - frac) + cornerProfile[i1] * frac;

    const talus = hNorm < 0.30 ? Math.pow(1.0 - hNorm / 0.30, 1.8) * 0.42 : 0;
    const tier = hNorm < 0.38 ? 0.10 : hNorm < 0.72 ? 0.0 : -0.10;
    const crack = rockNoise(Math.cos(angle) * 2.5, hNorm * 1.4, Math.sin(angle) * 2.5, seed);
    const mult = polyJag * Math.max(0.56, 1.0 + talus + tier) * (1.0 + crack * 0.14);

    const rx = x * (width * 0.5) * mult;
    const rz = z * (depth * 0.5) * mult;
    if (hNorm > 0.985) y += rockNoise(rx * 0.22, 1.0, rz * 0.22, seed + 13) * 0.30;
    if (hNorm < 0.015) y = -0.25;

    pos.setXYZ(i, rx, y, rz);

    if (isTopVertex[i]) {
      uv.setXY(i, rx * 0.09 + 0.5, rz * 0.09 + 0.5);
      cTmp.setRGB(1.04, 0.96, 0.88);
    } else {
      uv.setXY(i, normAng * 2.8, y * 0.135);
      const ao = 0.62 + 0.38 * Math.min(1, hNorm * 1.4) + crack * 0.08;
      cTmp.setRGB(
        Math.min(1.06, Math.max(0.48, ao * 1.03)),
        Math.min(1.00, Math.max(0.44, ao * 0.93)),
        Math.min(0.94, Math.max(0.40, ao * 0.87))
      );
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, [wallMat, capMat, capMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildTalusBoulder(radius, seed, mat, isFlatSlab = false) {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const n = rockNoise(vx * 2.1, vy * 2.1, vz * 2.1, seed);
    const s = 0.82 + n * 0.28;
    pos.setXYZ(
      i,
      vx * s * (isFlatSlab ? 1.52 : 1.18),
      vy * s * (isFlatSlab ? 0.42 : 0.76),
      vz * s * (isFlatSlab ? 1.24 : 1.0)
    );
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Главный фабричный метод Модели №12 (v2): CanyonArch
 */
export function createCanyonArch(options = {}) {
  const {
    variant = 'monumentalSpan',
    seed = 112,
    scale = 1.0,
    sharedTextures = null,
    isLegacyGL = false
  } = options;

  const cfg = CANYON_ARCH_VARIANTS[variant] || CANYON_ARCH_VARIANTS.monumentalSpan;
  const rand = mulberry32(seed);
  const root = new THREE.Group();
  root.name = `CanyonArch_${variant}`;

  const strataTex = (sharedTextures && sharedTextures.strata) || createRedRockStrataTextures(512, seed);
  const capTex = (sharedTextures && sharedTextures.caprock) || createRedRockCaprockTextures(512, seed + 17);

  const wallMat = new THREE.MeshStandardMaterial({
    map: strataTex.map,
    bumpMap: isLegacyGL ? null : strataTex.bumpMap,
    bumpScale: 0.30,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.03,
    flatShading: true
  });

  const capMat = new THREE.MeshStandardMaterial({
    map: capTex.map,
    bumpMap: isLegacyGL ? null : capTex.bumpMap,
    bumpScale: 0.24,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true
  });

  const boulderMat = new THREE.MeshStandardMaterial({
    map: capTex.map,
    bumpMap: isLegacyGL ? null : capTex.bumpMap,
    bumpScale: 0.22,
    color: 0xd99a78,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true
  });

  // --- 1. Главный монолит арки (или сдвоенный тоннель со световым просветом) ---
  if (cfg.doubleSpan) {
    root.add(buildMonolithicArch({
      ...cfg,
      zOffset: 6.2,
      seed: seed + 11,
      wallMat,
      capMat
    }));
    root.add(buildMonolithicArch({
      ...cfg,
      vaultH: cfg.vaultH - 0.5,
      zOffset: -6.2,
      seed: seed + 79,
      wallMat,
      capMat
    }));

    // Боковые соединительные скалы-стенки между двумя арками тоннеля
    for (const side of [-1, 1]) {
      const linkWall = buildFlankButtress({
        width: 8.6,
        depth: 13.5,
        height: 12.8 + rand() * 2.4,
        sides: 8,
        seed: seed + (side > 0 ? 211 : 173),
        wallMat,
        capMat
      });
      linkWall.position.set(side * (cfg.openHalfX + 5.2), 0, 0);
      root.add(linkWall);
    }
  } else {
    root.add(buildMonolithicArch({
      ...cfg,
      zOffset: 0,
      seed: seed + 11,
      wallMat,
      capMat
    }));

    // Внешние ступенчатые контрфорсы, органично уводящие арку в склон каньона
    const leftFlank = buildFlankButtress({
      width: 9.8,
      depth: 11.4,
      height: (cfg.vaultH + cfg.bridgeThick + cfg.leftPeakAdd) * 0.62,
      sides: 8,
      seed: seed + 53,
      wallMat,
      capMat
    });
    leftFlank.position.set(-(cfg.openHalfX + cfg.leftThick + 2.4), 0, 2.2);
    root.add(leftFlank);

    const rightFlank = buildFlankButtress({
      width: 9.2,
      depth: 10.6,
      height: (cfg.vaultH + cfg.bridgeThick + cfg.rightPeakAdd) * 0.58,
      sides: 8,
      seed: seed + 89,
      wallMat,
      capMat
    });
    rightFlank.position.set(cfg.openHalfX + cfg.rightThick + 2.2, 0, -2.0);
    root.add(rightFlank);
  }

  // --- 2. Осыпь угловатых валунов и каменных плит вокруг оснований (дорога свободна!) ---
  const roadSafeHalfX = cfg.openHalfX - 1.1;
  const zRange = cfg.doubleSpan ? 11.5 : 7.5;
  for (const side of [-1, 1]) {
    const baseCx = side * (cfg.openHalfX + (side < 0 ? cfg.leftThick : cfg.rightThick) * 0.55);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const isSlab = i % 3 === 0;
      const r = isSlab ? (0.95 + rand() * 1.15) : (0.68 + rand() * 1.25);
      let bx = baseCx + Math.cos(a) * (5.2 + rand() * 4.4);
      const bz = Math.sin(a) * (zRange * (0.65 + rand() * 0.45));

      if (Math.abs(bx) < roadSafeHalfX) {
        bx = side * (roadSafeHalfX + r * 0.8 + rand() * 0.9);
      }

      const b = buildTalusBoulder(r, seed + (side > 0 ? 400 : 200) + i * 31, boulderMat, isSlab);
      b.position.set(bx, r * (isSlab ? 0.20 : 0.34), bz);
      b.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
      root.add(b);
    }
  }

  root.scale.setScalar(scale);
  root.userData = {
    modelId: 'CanyonArch',
    variant,
    seed,
    clearance: {
      width: Math.round(cfg.openHalfX * 2 * scale),
      height: Math.round(cfg.vaultH * scale)
    }
  };

  return root;
}
