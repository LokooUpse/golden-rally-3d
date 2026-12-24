/**
 * NEON RALLY 3D — Модель №13: CanyonRockCluster (Придорожные валуны, выходы пород и осыпи каньона)
 *
 * Референсы: Red Rock Canyon (1000039657.jpg, 1000039654.jpg).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Архитектура:
 *   - 4 модульных варианта для обрамления обочины раллийной трассы и стыковки скал с грунтом:
 *     'roadsideBoulders' — классическая придорожная группа гранёных валунов и плит
 *     'layeredOutcrop'   — наклонный слоистый выход песчаника из земли с плоскими полками
 *     'balancingHoodoo'  — выветренный пустынный «гриб» / балансирующий камень-ориентир
 *     'screeField'       — широкая россыпь угловатых обломков, плит и щебня у обочины
 *   - Плоские плоскости скола (cleavage planes) вместо «круглых картофелин»
 *   - Автоматическое разделение граней по нормали: вертикальные сколы -> слоистый песчаник,
 *     верхние площадки -> пыльный caprock без полос + тёмный AO-стык у самой земли
 */

import * as THREE from 'three';
import {
  createRedRockStrataTextures,
  createRedRockCaprockTextures
} from '../textures/tex_gravel_road.js';

export const CANYON_ROCK_CLUSTER_VARIANTS = {
  roadsideBoulders: { footprint: 4.8, maxHeight: 2.3 },
  layeredOutcrop:   { footprint: 5.8, maxHeight: 2.5 },
  balancingHoodoo:  { footprint: 4.2, maxHeight: 3.8 },
  screeField:       { footprint: 6.4, maxHeight: 1.0 }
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
    Math.sin(x * 1.45 + z * 1.15 + s) * 0.45 +
    Math.cos(x * 2.6 - y * 2.1 + z * 2.3 + s * 1.7) * 0.30 +
    Math.sin(x * 4.8 + y * 3.9 - z * 4.2 + s * 2.3) * 0.15 +
    Math.cos(x * 7.5 - z * 6.8 + y * 3.2 + s * 3.1) * 0.10
  );
}

/**
 * Создаёт рубленый камень/глыбу песчаника с плоскими плоскостями скола (cleavage planes),
 * разделением материалов по нормали (wallMat / capMat) и мировыми UV.
 */
function buildChiseledSandstone({
  sx = 1.4,
  sy = 1.0,
  sz = 1.2,
  detail = 1,
  seed = 42,
  cleaveCount = 4,
  flatTopBias = 0.72,
  wallMat,
  capMat
}) {
  const rand = mulberry32(seed);
  const srcGeo = new THREE.IcosahedronGeometry(1.0, detail);
  const posAttr = srcGeo.attributes.position;

  // Генерируем плоскости скола (плоские отколы породы как у настоящего песчаника)
  const planes = [];
  for (let p = 0; p < cleaveCount; p++) {
    const dir = new THREE.Vector3(rand() * 2 - 1, (rand() - 0.35) * 1.4, rand() * 2 - 1).normalize();
    const dist = 0.62 + rand() * 0.26;
    planes.push({ dir, dist });
  }
  // Дополнительная верхняя плоскость скола для характерного слоистого плато песчаника
  planes.push({ dir: new THREE.Vector3((rand() - 0.5) * 0.25, 1.0, (rand() - 0.5) * 0.25).normalize(), dist: flatTopBias });

  const v = new THREE.Vector3();
  for (let i = 0; i < posAttr.count; i++) {
    v.set(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));
    const n = rockNoise(v.x * 1.6, v.y * 1.6, v.z * 1.6, seed);
    v.multiplyScalar(0.92 + n * 0.22);

    // Срезаем вершину по плоскостям скола (получаем острые грани и плоские фаски)
    for (const pl of planes) {
      const proj = v.dot(pl.dir);
      if (proj > pl.dist) {
        v.addScaledVector(pl.dir, -(proj - pl.dist) * 0.86);
      }
    }

    // Небольшая слоистая ступенька по Y
    const strataStep = Math.sin(v.y * 9.0 + seed) * 0.04;
    v.x = v.x * (1 + strataStep) * sx;
    v.y = v.y * sy;
    v.z = v.z * (1 + strataStep) * sz;

    posAttr.setXYZ(i, v.x, v.y, v.z);
  }

  // Переводим в non-indexed и раскладываем треугольники на 2 группы (стены / верхняя крышка)
  const nonIdx = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo;
  const nPos = nonIdx.attributes.position;
  const buckets = [
    { pos: [], uv: [], col: [] },
    { pos: [], uv: [], col: [] }
  ];

  const p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fNorm = new THREE.Vector3();
  const cTmp = new THREE.Color();

  for (let i = 0; i < nPos.count; i += 3) {
    p1.fromBufferAttribute(nPos, i);
    p2.fromBufferAttribute(nPos, i + 1);
    p3.fromBufferAttribute(nPos, i + 2);
    e1.subVectors(p2, p1);
    e2.subVectors(p3, p1);
    fNorm.crossVectors(e1, e2).normalize();

    const isCap = fNorm.y > 0.58;
    const b = buckets[isCap ? 1 : 0];
    for (const p of [p1, p2, p3]) {
      b.pos.push(p.x, p.y, p.z);
      if (isCap) {
        b.uv.push(p.x * 0.24 + 0.5, p.z * 0.24 + 0.5);
        cTmp.setRGB(1.04, 0.96, 0.88);
      } else {
        const horiz = Math.abs(fNorm.x) > Math.abs(fNorm.z) ? p.z : p.x;
        b.uv.push(horiz * 0.22, p.y * 0.34);
        // Вершинное затенение внизу камня (эффект вросшего в грунт основания)
        const yNorm = Math.max(0, Math.min(1, (p.y / Math.max(0.2, sy) + 1.0) * 0.5));
        const ao = (0.58 + 0.42 * yNorm) * (fNorm.y < -0.25 ? 0.68 : 1.0);
        cTmp.setRGB(
          Math.min(1.06, Math.max(0.46, ao * 1.03)),
          Math.min(1.00, Math.max(0.42, ao * 0.93)),
          Math.min(0.94, Math.max(0.38, ao * 0.87))
        );
      }
      b.col.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  const wallCount = buckets[0].pos.length / 3;
  const capCount = buckets[1].pos.length / 3;
  const totalVerts = wallCount + capCount;

  const allPos = new Float32Array(totalVerts * 3);
  const allUv = new Float32Array(totalVerts * 2);
  const allCol = new Float32Array(totalVerts * 3);
  allPos.set(buckets[0].pos, 0); allPos.set(buckets[1].pos, wallCount * 3);
  allUv.set(buckets[0].uv, 0);   allUv.set(buckets[1].uv, wallCount * 2);
  allCol.set(buckets[0].col, 0); allCol.set(buckets[1].col, wallCount * 3);

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.BufferAttribute(allPos, 3));
  outGeo.setAttribute('uv', new THREE.BufferAttribute(allUv, 2));
  outGeo.setAttribute('color', new THREE.BufferAttribute(allCol, 3));
  outGeo.addGroup(0, wallCount, 0);
  outGeo.addGroup(wallCount, capCount, 1);
  outGeo.computeVertexNormals();

  srcGeo.dispose();
  if (nonIdx !== srcGeo) nonIdx.dispose();

  const mesh = new THREE.Mesh(outGeo, [wallMat, capMat]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Главный фабричный метод Модели №13: CanyonRockCluster
 */
export function createCanyonRockCluster(options = {}) {
  const {
    variant = 'roadsideBoulders',
    seed = 213,
    scale = 1.0,
    sharedTextures = null,
    isLegacyGL = false
  } = options;

  const rand = mulberry32(seed);
  const root = new THREE.Group();
  root.name = `CanyonRockCluster_${variant}`;

  const strataTex = (sharedTextures && sharedTextures.strata) || createRedRockStrataTextures(512, seed);
  const capTex = (sharedTextures && sharedTextures.caprock) || createRedRockCaprockTextures(512, seed + 17);

  const wallMat = new THREE.MeshStandardMaterial({
    map: strataTex.map,
    bumpMap: isLegacyGL ? null : strataTex.bumpMap,
    bumpScale: 0.28,
    vertexColors: true,
    roughness: 0.90,
    metalness: 0.03,
    flatShading: true
  });

  const capMat = new THREE.MeshStandardMaterial({
    map: capTex.map,
    bumpMap: isLegacyGL ? null : capTex.bumpMap,
    bumpScale: 0.22,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true
  });

  if (variant === 'roadsideBoulders') {
    // 1. Главный рубленый валун
    const hero = buildChiseledSandstone({
      sx: 1.55, sy: 1.25, sz: 1.30, detail: 1, seed: seed + 11,
      cleaveCount: 5, flatTopBias: 0.74, wallMat, capMat
    });
    hero.position.set(-0.35, 0.82, 0.15);
    hero.rotation.set(0.08, rand() * Math.PI * 2, -0.06);
    root.add(hero);

    // 2. Второй средний прижатый блок
    const mid = buildChiseledSandstone({
      sx: 1.15, sy: 0.88, sz: 1.05, detail: 1, seed: seed + 37,
      cleaveCount: 4, flatTopBias: 0.68, wallMat, capMat
    });
    mid.position.set(1.15, 0.54, -0.45);
    mid.rotation.set(-0.10, rand() * Math.PI * 2, 0.12);
    root.add(mid);

    // 3. Третий низкий клиновидный камень спереди
    const low = buildChiseledSandstone({
      sx: 0.95, sy: 0.52, sz: 0.85, detail: 1, seed: seed + 61,
      cleaveCount: 4, flatTopBias: 0.56, wallMat, capMat
    });
    low.position.set(0.65, 0.28, 0.95);
    low.rotation.set(0.14, rand() * Math.PI * 2, -0.08);
    root.add(low);

    // 4. Отколовшаяся плоская плита и 6 мелких камней осыпи
    const slab = buildChiseledSandstone({
      sx: 1.25, sy: 0.30, sz: 0.95, detail: 1, seed: seed + 83,
      cleaveCount: 4, flatTopBias: 0.50, wallMat, capMat
    });
    slab.position.set(-1.55, 0.18, -0.65);
    slab.rotation.set(0.18, 0.6, 0.22);
    root.add(slab);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      const dist = 1.45 + rand() * 0.95;
      const r = 0.26 + rand() * 0.32;
      const pebble = buildChiseledSandstone({
        sx: r * 1.25, sy: r * 0.72, sz: r, detail: 0, seed: seed + 120 + i * 19,
        cleaveCount: 3, flatTopBias: 0.65, wallMat, capMat
      });
      pebble.position.set(Math.cos(a) * dist, r * 0.32, Math.sin(a) * dist);
      pebble.rotation.set(rand() * 0.5, rand() * Math.PI * 2, rand() * 0.5);
      root.add(pebble);
    }
  } else if (variant === 'layeredOutcrop') {
    // Наклонный ступенчатый выход коренной породы (3 перекрывающиеся каменные плиты)
    const slabs = [
      { ox: -0.65, oy: 0.92, oz: -0.25, sx: 2.35, sy: 1.35, sz: 1.45, rz: -0.20, rx: 0.08 },
      { ox:  0.85, oy: 0.64, oz:  0.30, sx: 1.85, sy: 0.95, sz: 1.25, rz: -0.24, rx: 0.05 },
      { ox: -1.75, oy: 0.44, oz:  0.55, sx: 1.30, sy: 0.68, sz: 0.95, rz: -0.18, rx: 0.12 }
    ];
    slabs.forEach((s, idx) => {
      const m = buildChiseledSandstone({
        sx: s.sx, sy: s.sy, sz: s.sz, detail: 1, seed: seed + 23 * (idx + 1),
        cleaveCount: 5, flatTopBias: 0.62, wallMat, capMat
      });
      m.position.set(s.ox, s.oy, s.oz);
      m.rotation.set(s.rx, (rand() - 0.5) * 0.35, s.rz);
      root.add(m);
    });

    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const r = 0.25 + rand() * 0.36;
      const b = buildChiseledSandstone({
        sx: r * 1.35, sy: r * 0.62, sz: r, detail: 0, seed: seed + 160 + i * 23,
        cleaveCount: 3, flatTopBias: 0.60, wallMat, capMat
      });
      b.position.set(Math.cos(a) * (2.1 + rand() * 0.9), r * 0.28, Math.sin(a) * (1.35 + rand() * 0.7));
      b.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      root.add(b);
    }
  } else if (variant === 'balancingHoodoo') {
    // 1. Широкое основание-цоколь
    const base = buildChiseledSandstone({
      sx: 1.55, sy: 0.78, sz: 1.40, detail: 1, seed: seed + 17,
      cleaveCount: 5, flatTopBias: 0.68, wallMat, capMat
    });
    base.position.set(0, 0.48, 0);
    root.add(base);

    // 2. Узкая выветренная ножка худу (pedestal)
    const neck = buildChiseledSandstone({
      sx: 0.76, sy: 1.15, sz: 0.72, detail: 1, seed: seed + 43,
      cleaveCount: 4, flatTopBias: 0.85, wallMat, capMat
    });
    neck.position.set(0.06, 1.62, -0.04);
    neck.rotation.set(0.04, 0.4, -0.06);
    root.add(neck);

    // 3. Широкая нависающая шляпка-плита балансирующего камня
    const capRock = buildChiseledSandstone({
      sx: 1.72, sy: 0.74, sz: 1.46, detail: 1, seed: seed + 79,
      cleaveCount: 5, flatTopBias: 0.56, wallMat, capMat
    });
    capRock.position.set(0.14, 2.95, 0.05);
    capRock.rotation.set(0.06, 0.25, -0.09);
    root.add(capRock);

    // 4. Осыпь у подножия худу
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const r = 0.28 + rand() * 0.42;
      const b = buildChiseledSandstone({
        sx: r * 1.3, sy: r * 0.65, sz: r, detail: 0, seed: seed + 190 + i * 29,
        cleaveCount: 3, flatTopBias: 0.62, wallMat, capMat
      });
      b.position.set(Math.cos(a) * (1.35 + rand() * 0.75), r * 0.30, Math.sin(a) * (1.25 + rand() * 0.7));
      b.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      root.add(b);
    }
  } else {
    // 'screeField': низкая широкая россыпь угловатых каменных обломков и плит вдоль обочины
    const count = 13;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      const dist = i < 3 ? (rand() * 1.1) : (1.1 + rand() * 2.1);
      const isSlab = i % 3 === 0;
      const r = i < 2 ? (0.62 + rand() * 0.28) : (0.24 + rand() * 0.38);
      const rock = buildChiseledSandstone({
        sx: r * (isSlab ? 1.65 : 1.25),
        sy: r * (isSlab ? 0.36 : 0.72),
        sz: r * (isSlab ? 1.30 : 1.0),
        detail: i < 4 ? 1 : 0,
        seed: seed + 250 + i * 31,
        cleaveCount: 4,
        flatTopBias: isSlab ? 0.48 : 0.66,
        wallMat,
        capMat
      });
      rock.position.set(Math.cos(a) * dist * 1.15, r * (isSlab ? 0.16 : 0.34), Math.sin(a) * dist * 0.85);
      rock.rotation.set((rand() - 0.5) * 0.45, rand() * Math.PI * 2, (rand() - 0.5) * 0.45);
      root.add(rock);
    }
  }

  root.scale.setScalar(scale);
  root.userData = {
    modelId: 'CanyonRockCluster',
    variant,
    seed
  };

  return root;
}
