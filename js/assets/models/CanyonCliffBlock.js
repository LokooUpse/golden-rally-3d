/**
 * NEON RALLY 3D — Модель №11 (v2): CanyonCliffBlock (Модульные скальные массивы Red Rock Canyon)
 *
 * Референсы: загрузка трассы (1000039657.jpg) и гонка в каньоне (1000039654.jpg).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Улучшения v2:
 *   - Рубленые гранёные скальные массивы (многоблочные утёсы и контрфорсы вместо круглых цилиндров)
 *   - Разделённые материалы: слоистый песчаник по вертикальным стенам + отдельное выгоревшее
 *     растрескавшееся плато (caprock) с планарным UV на плоских вершинах (без полос на крыше!)
 *   - Чёткие геологические уступы (sheer cliff tiers), вертикальные трещины скола и широкий
 *     конус осыпи (talus skirt) у подножия с угловатыми валунами и каменными плитами
 */

import * as THREE from 'three';
import {
  createRedRockStrataTextures,
  createRedRockCaprockTextures
} from '../textures/tex_gravel_road.js';

export const CANYON_CLIFF_VARIANTS = {
  tallMesa:     { width: 15.0, depth: 11.5, height: 15.0, sides: 10, segH: 14, flatTop: true,  overhang: 0.00 },
  steppedCliff: { width: 20.0, depth: 9.5,  height: 11.5, sides: 11, segH: 12, flatTop: true,  overhang: 0.04 },
  jaggedSpire:  { width: 8.5,  depth: 8.0,  height: 18.5, sides: 7,  segH: 15, flatTop: false, overhang: 0.00 },
  overhangWall: { width: 16.0, depth: 10.5, height: 13.5, sides: 9,  segH: 14, flatTop: true,  overhang: 0.28 }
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
    Math.sin(x * 0.48 + z * 0.37 + s) * 0.45 +
    Math.cos(x * 0.92 - y * 0.62 + z * 0.81 + s * 1.7) * 0.30 +
    Math.sin(x * 1.95 + y * 1.5 - z * 1.45 + s * 2.3) * 0.15 +
    Math.cos(x * 3.4 - z * 3.1 + y * 1.1 + s * 3.1) * 0.10
  );
}

/**
 * Ступенчатый геологический профиль скалы (резкие террасы вместо плавных синусоид)
 */
function steppedCliffProfile(hNorm, flatTop, overhang) {
  // Широкий конус осыпи у основания (0 .. 0.28)
  const talus = hNorm < 0.28 ? Math.pow(1.0 - hNorm / 0.28, 1.8) * 0.46 : 0;

  // Ступенчатые вертикальные ярусы (3 чёткие полки)
  let tier = 0;
  if (hNorm < 0.32) tier = 0.12;
  else if (hNorm < 0.62) tier = 0.02;
  else if (hNorm < 0.86) tier = -0.07;
  else tier = -0.14;

  // Для нависающего козырька — выемка в средней зоне и мощная верхняя плита
  if (overhang > 0) {
    if (hNorm > 0.24 && hNorm < 0.64) tier -= 0.14;
    if (hNorm >= 0.72) tier += 0.10;
  }

  // Для острого пика — ступенчатое сужение кверху
  if (!flatTop) {
    const spireTaper = Math.pow(hNorm, 1.25) * 0.58;
    const cragStep = Math.floor(hNorm * 5) * -0.035;
    return Math.max(0.14, 1.0 + talus + cragStep - spireTaper);
  }

  return Math.max(0.54, 1.0 + talus + tier);
}

/**
 * Строит гранёный угловатый скальный монолит с отдельным планарным UV на плоской крыше
 * (material group 0 = боковые стены, group 1 = верхнее плато caprock)
 */
function buildSculptedMonolith({
  width,
  depth,
  height,
  sides,
  segH,
  flatTop,
  overhang,
  seed,
  wallMat,
  capMat
}) {
  const rand = mulberry32(seed);

  // Фиксированные угловые смещения для рубленого многоугольного силуэта в плане
  const cornerProfile = [];
  for (let i = 0; i < sides; i++) {
    // Чередуем выступающие ребра и утопленные трещины
    const jag = 0.78 + rand() * 0.42;
    cornerProfile.push(jag);
  }

  const geo = new THREE.CylinderGeometry(
    flatTop ? 0.72 : 0.12,
    1.0,
    height,
    sides,
    segH,
    false
  );
  geo.translate(0, height * 0.5, 0);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const cTmp = new THREE.Color();

  // Определяем, какие вершины принадлежат верхнему плато (группа 1 в CylinderGeometry)
  const topCapStart = geo.groups[1] ? geo.groups[1].start : pos.count;
  const topCapEnd = geo.groups[1] ? geo.groups[1].start + geo.groups[1].count : pos.count;

  // Создаём карту принадлежности вершины к topCap через индексный буфер
  const index = geo.index;
  const isTopVertex = new Uint8Array(pos.count);
  if (index) {
    for (let i = topCapStart; i < topCapEnd; i++) {
      isTopVertex[index.getX(i)] = 1;
    }
  }

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const hNorm = Math.max(0, Math.min(1, y / height));
    const angle = Math.atan2(z, x);
    const normAng = ((angle + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);

    // Интерполируем рубленый многоугольный радиус по углу
    const idxF = normAng * sides;
    const i0 = Math.floor(idxF) % sides;
    const i1 = (i0 + 1) % sides;
    const frac = idxF - Math.floor(idxF);
    const polyJag = cornerProfile[i0] * (1 - frac) + cornerProfile[i1] * frac;

    let rx = x * (width * 0.5);
    let rz = z * (depth * 0.5);

    const profile = steppedCliffProfile(hNorm, flatTop, overhang);
    // Вертикальные трещины скола (слабо меняются по Y, чтобы рёбра шли почти вертикально)
    const crack = rockNoise(Math.cos(angle) * 2.8, hNorm * 1.4, Math.sin(angle) * 2.8, seed);
    const micro = rockNoise(Math.cos(angle) * 5.2, hNorm * 5.0, Math.sin(angle) * 5.2, seed + 23) * 0.06;

    const radialMult = polyJag * profile * (1.0 + crack * 0.16 + micro);

    // Нависание верхней плиты вперёд по +Z для overhangWall
    let overhangZ = 0;
    if (overhang > 0) {
      if (hNorm > 0.62) {
        const t = Math.min(1, (hNorm - 0.62) / 0.25);
        overhangZ = t * depth * overhang;
      } else if (hNorm > 0.22) {
        overhangZ = -Math.sin(((hNorm - 0.22) / 0.40) * Math.PI) * depth * overhang * 0.45;
      }
    }

    rx *= radialMult;
    rz = rz * radialMult + overhangZ;

    // Рельеф верхнего плато или рваного пика
    if (hNorm > 0.985) {
      if (flatTop) {
        y += rockNoise(rx * 0.22, 1.0, rz * 0.22, seed + 11) * 0.36;
      } else {
        y += Math.abs(crack) * 1.35 + (rx * 0.12);
      }
    }

    // Плотный стык основания с землёй
    if (hNorm < 0.015) y = -0.18;

    pos.setXYZ(i, rx, y, rz);

    // Прямой планарный UV для верхнего плато (убирает растяжки и полосы!)
    if (isTopVertex[i]) {
      uv.setXY(i, rx * 0.11 + 0.5, rz * 0.11 + 0.5);
    } else {
      // Мировой масштаб UV по высоте, чтобы слои на всех блоках совпадали
      const uWrap = normAng * Math.max(2, Math.round((width + depth) * 0.12));
      const vHeight = y * 0.13;
      uv.setXY(i, uWrap, vHeight);
    }

    // Вершинное затенение: глубокий AO у подножия и под козырьком, тёплое освещённое плато
    let ao = 0.64 + 0.36 * Math.min(1, hNorm * 1.45) + crack * 0.08;
    if (overhang > 0 && hNorm > 0.22 && hNorm < 0.66 && z > 0) {
      ao *= 0.72; // Глубокая тень в нише под козырьком
    }
    if (isTopVertex[i]) {
      cTmp.setRGB(1.04, 0.96, 0.88);
    } else {
      cTmp.setRGB(
        Math.min(1.08, Math.max(0.50, ao * 1.04)),
        Math.min(1.00, Math.max(0.45, ao * 0.94)),
        Math.min(0.95, Math.max(0.42, ao * 0.88))
      );
    }
    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  // [0: боковая стена (слои), 1: верхнее плато (caprock), 2: дно]
  const mesh = new THREE.Mesh(geo, [wallMat, capMat, capMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Генерирует угловатый валун или отколовшуюся плиту осыпи (материал без полос)
 */
function buildTalusBoulder(radius, seed, mat, isFlatSlab = false) {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    const n = rockNoise(vx * 2.1, vy * 2.1, vz * 2.1, seed);
    const s = 0.82 + n * 0.28;
    pos.setXYZ(
      i,
      vx * s * (isFlatSlab ? 1.45 : 1.18),
      vy * s * (isFlatSlab ? 0.44 : 0.76),
      vz * s * (isFlatSlab ? 1.20 : 1.0)
    );
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Главный фабричный метод Модели №11: CanyonCliffBlock (v2)
 */
export function createCanyonCliffBlock(options = {}) {
  const {
    variant = 'tallMesa',
    seed = 77,
    scale = 1.0,
    sharedTextures = null,
    isLegacyGL = false
  } = options;

  const cfg = CANYON_CLIFF_VARIANTS[variant] || CANYON_CLIFF_VARIANTS.tallMesa;
  const rand = mulberry32(seed);
  const root = new THREE.Group();
  root.name = `CanyonCliffBlock_${variant}`;

  const strataTex = (sharedTextures && sharedTextures.strata) || sharedTextures || createRedRockStrataTextures(512, seed);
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

  // --- 1. Главный рубленый скальный массив ---
  const mainBlock = buildSculptedMonolith({
    width: cfg.width,
    depth: cfg.depth,
    height: cfg.height,
    sides: cfg.sides,
    segH: cfg.segH,
    flatTop: cfg.flatTop,
    overhang: cfg.overhang,
    seed,
    wallMat,
    capMat
  });
  root.add(mainBlock);

  // --- 2. Вторичные состыкованные блоки-контрфорсы (сложный геологический силуэт) ---
  const subBlockConfigs = variant === 'steppedCliff'
    ? [
        { ox: -cfg.width * 0.34, oz: cfg.depth * 0.10, w: cfg.width * 0.46, d: cfg.depth * 0.72, h: cfg.height * 0.78, sides: 8, flat: true },
        { ox:  cfg.width * 0.36, oz: -cfg.depth * 0.08, w: cfg.width * 0.44, d: cfg.depth * 0.68, h: cfg.height * 0.62, sides: 8, flat: true }
      ]
    : variant === 'jaggedSpire'
      ? [
          { ox: cfg.width * 0.36, oz: cfg.depth * 0.18, w: cfg.width * 0.54, d: cfg.depth * 0.52, h: cfg.height * 0.58, sides: 6, flat: false },
          { ox: -cfg.width * 0.32, oz: -cfg.depth * 0.16, w: cfg.width * 0.46, d: cfg.depth * 0.46, h: cfg.height * 0.36, sides: 6, flat: true }
        ]
      : [
          { ox: (rand() > 0.5 ? 1 : -1) * cfg.width * 0.34, oz: cfg.depth * 0.18, w: cfg.width * 0.52, d: cfg.depth * 0.58, h: cfg.height * (0.56 + rand() * 0.16), sides: 8, flat: true },
          { ox: (rand() > 0.5 ? -1 : 1) * cfg.width * 0.28, oz: -cfg.depth * 0.22, w: cfg.width * 0.42, d: cfg.depth * 0.46, h: cfg.height * (0.36 + rand() * 0.14), sides: 7, flat: true }
        ];

  subBlockConfigs.forEach((sb, idx) => {
    const subMesh = buildSculptedMonolith({
      width: sb.w,
      depth: sb.d,
      height: sb.h,
      sides: sb.sides,
      segH: 8,
      flatTop: sb.flat,
      overhang: 0,
      seed: seed + 101 * (idx + 1),
      wallMat,
      capMat
    });
    subMesh.position.set(sb.ox, 0, sb.oz);
    subMesh.rotation.y = (rand() - 0.5) * 0.5;
    root.add(subMesh);
  });

  // --- 3. Осыпь угловатых камней и каменных плит у подножия ---
  const boulderCount = 10;
  for (let i = 0; i < boulderCount; i++) {
    const a = (i / boulderCount) * Math.PI * 2 + (rand() - 0.5) * 0.45;
    const isSlab = i % 3 === 0;
    const r = isSlab ? (0.95 + rand() * 1.1) : (0.65 + rand() * 1.25);
    const boulder = buildTalusBoulder(r, seed + i * 37, boulderMat, isSlab);
    const distX = cfg.width * (0.48 + rand() * 0.18);
    const distZ = cfg.depth * (0.48 + rand() * 0.18);
    boulder.position.set(Math.cos(a) * distX, r * (isSlab ? 0.22 : 0.34), Math.sin(a) * distZ);
    boulder.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    root.add(boulder);
  }

  root.scale.setScalar(scale);
  root.userData = {
    modelId: 'CanyonCliffBlock',
    variant,
    seed,
    dimensions: { width: cfg.width * scale, depth: cfg.depth * scale, height: cfg.height * scale }
  };

  return root;
}
