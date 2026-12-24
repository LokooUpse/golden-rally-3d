/**
 * NEON RALLY 3D — Модель №16: AlpinePineTree (Альпийские ели, горные сосны и заснеженные пихты)
 *
 * Первая модель Биома #2 (Alpine / Forest Mountain Pass).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Архитектура:
 *   - 4 выразительных хвойных дерева (никаких гладких «конусов-пирамидок»!):
 *     'tallSpruce'   — высокая альпийская ель (12м) с 7 резными звёздчатыми ярусами лапника
 *     'scotsPine'    — ветровая горная сосна (9.5м) с голым рыжеватым стволом и раскидистой кроной
 *     'snowyFir'     — высокогорная заснеженная пихта (11.5м) с белым снегом на верхних лапах
 *     'youngSapling' — густая молодая придорожная ёлка (4.3м) для переднего плана серпантина
 *   - Резные свисающие ярусы ветвей (fluted drooping starburst boughs) с вершинным AO
 *     (тёмно-хвойная тень внутри, солнечная зелень или снег на кончиках лап)
 *   - Корневые наплывы у основания, сухие нижние сучья и плавное покачивание на горном ветру
 */

import * as THREE from 'three';
import { createAlpineBarkTexture } from '../textures/tex_wet_asphalt.js';

export const ALPINE_PINE_VARIANTS = {
  tallSpruce:   { radius: 2.8, height: 12.2 },
  scotsPine:    { radius: 3.1, height: 9.8 },
  snowyFir:     { radius: 2.7, height: 11.6 },
  youngSapling: { radius: 1.5, height: 4.4 }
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

/**
 * Строит резной звёздчатый ярус хвойных лап (fluted drooping bough skirt)
 * с гарантированно наружной обмоткой треугольников (CCW) и вершинным окрашиванием.
 */
function createStarburstBoughTier({
  bottomR,
  topR,
  height,
  lobes = 7,
  droop = 0.45,
  notchDepth = 0.34,
  snowAmount = 0.0,
  seed = 17
}) {
  const rand = mulberry32(seed);
  const radialSegs = lobes * 2;
  const positions = [];
  const colors = [];
  const indices = [];

  const cShadow = new THREE.Color('#193826'); // Глубокая тень под лапами и у ствола
  const cMid    = new THREE.Color('#2d6038'); // Насыщенная горная хвоя
  const cTip    = new THREE.Color('#4c8549'); // Солнечные кончики ветвей
  const cSnow   = new THREE.Color('#e6f0f8'); // Альпийский снег на верхних гранях
  const cTmp    = new THREE.Color();

  // Предвычисляем индивидуальную длину каждой лапы для живой асимметрии
  const lobeScale = [];
  for (let i = 0; i < radialSegs; i++) {
    const isTip = (i % 2) === 0;
    lobeScale.push(isTip ? (0.90 + rand() * 0.24) : (1.0 - notchDepth + (rand() - 0.5) * 0.08));
  }

  // 3 кольца: 0 = нижняя кромка лап (свисает вниз), 1 = среднее плечо, 2 = верхняя макушка яруса
  const rings = [
    { t: 0.0, rBase: bottomR, yBase: 0.0,          isBottom: true },
    { t: 0.52, rBase: bottomR * 0.56 + topR * 0.44, yBase: height * 0.56, isBottom: false },
    { t: 1.0, rBase: topR,    yBase: height,       isBottom: false }
  ];

  for (let rIdx = 0; rIdx < rings.length; rIdx++) {
    const ring = rings[rIdx];
    for (let ix = 0; ix <= radialSegs; ix++) {
      const idx = ix % radialSegs;
      const ang = (ix / radialSegs) * Math.PI * 2;
      const isTip = (idx % 2) === 0;
      const jag = rIdx === 2 ? (0.85 + 0.15 * lobeScale[idx]) : lobeScale[idx];
      const r = ring.rBase * jag;
      // Кончики нижних лап естественно провисают вниз под тяжестью хвои/снега
      const yDroop = ring.isBottom ? (isTip ? -droop : droop * 0.28) : (rIdx === 1 && isTip ? -droop * 0.22 : 0);
      const y = ring.yBase + yDroop;

      positions.push(Math.cos(ang) * r, y, Math.sin(ang) * r);

      if (rIdx === 0) {
        cTmp.copy(isTip ? cTip : cShadow);
        if (snowAmount > 0 && isTip) cTmp.lerp(cSnow, snowAmount * 0.65);
      } else if (rIdx === 1) {
        cTmp.copy(isTip ? cTip : cMid);
        if (snowAmount > 0) cTmp.lerp(cSnow, snowAmount * (isTip ? 0.85 : 0.45));
      } else {
        cTmp.copy(cMid).lerp(cTip, 0.4);
        if (snowAmount > 0) cTmp.lerp(cSnow, snowAmount * 0.92);
      }
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  const stride = radialSegs + 1;
  // Наружные боковые грани (CCW: a, c, b и b, c, d — проверено по cos/sin)
  for (let rIdx = 0; rIdx < 2; rIdx++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = rIdx * stride + ix;
      const b = a + 1;
      const c = (rIdx + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Закрываем нижнюю теневую подкладку яруса, чтобы при взгляде снизу ярус был объёмным
  const bottomCenterIdx = positions.length / 3;
  positions.push(0, height * 0.18, 0);
  colors.push(cShadow.r * 0.72, cShadow.g * 0.72, cShadow.b * 0.72);
  for (let ix = 0; ix < radialSegs; ix++) {
    // Вниз наружу: a, b, center
    indices.push(ix, ix + 1, bottomCenterIdx);
  }

  // Закрываем верхнюю крышку яруса (если topR > 0.05)
  const topCenterIdx = positions.length / 3;
  positions.push(0, height + 0.08, 0);
  cTmp.copy(snowAmount > 0.2 ? cSnow : cTip);
  colors.push(cTmp.r, cTmp.g, cTmp.b);
  const topRow = 2 * stride;
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(topRow + ix, topCenterIdx, topRow + ix + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Создаёт многогранный пучок хвои для раскидистой кроны горной сосны (Scots Pine)
 */
function createPineCrownPad(rx, ry, rz, seed, snowAmount = 0) {
  const geo = new THREE.DodecahedronGeometry(1.0, 1);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cDark = new THREE.Color('#1c3c27');
  const cMid  = new THREE.Color('#35683d');
  const cTop  = new THREE.Color('#5a8f4f');
  const cSnow = new THREE.Color('#e6f0f8');
  const cTmp  = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 0.80 + 0.34 * Math.sin(x * 4.5 + seed) * Math.cos(z * 4.5 + y * 3.0);
    // Сплющенная зонтичная подушка сосновой кроны
    const flatBottom = y < 0 ? y * 0.62 : y;
    pos.setXYZ(i, x * rx * n, flatBottom * ry * n, z * rz * n);

    const hT = Math.max(0, Math.min(1, (y + 1) * 0.5));
    cTmp.copy(cDark).lerp(cMid, Math.min(1, hT * 1.5));
    if (hT > 0.55) cTmp.lerp(cTop, (hT - 0.55) / 0.45);
    if (snowAmount > 0 && hT > 0.68) cTmp.lerp(cSnow, snowAmount * ((hT - 0.68) / 0.32));
    cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Строит ствол с корневыми наплывами у земли и сухими нижними сучьями
 */
function buildTrunkWithRoots({ bottomR, topR, height, leanX, leanZ, barkMat, rand }) {
  const g = new THREE.Group();

  const trunkGeo = new THREE.CylinderGeometry(topR, bottomR, height, 7, 6);
  trunkGeo.translate(0, height * 0.5 - 0.12, 0);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const t = Math.max(0, y / height);
    // Корневой наплыв у самой земли (flare)
    const flare = t < 0.12 ? (1 + Math.pow(1 - t / 0.12, 2.0) * 0.55) : 1.0;
    const bendX = Math.sin(t * Math.PI * 0.85) * leanX;
    const bendZ = Math.sin(t * Math.PI * 0.85) * leanZ;
    pos.setXYZ(i, x * flare + bendX, y, z * flare + bendZ);
  }
  trunkGeo.computeVertexNormals();
  const trunk = new THREE.Mesh(trunkGeo, barkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // 4 корневых выступа-лапы, уходящих в почву
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.5;
    const rootLen = bottomR * (1.8 + rand() * 0.7);
    const rootMesh = new THREE.Mesh(new THREE.ConeGeometry(bottomR * 0.42, rootLen, 5), barkMat);
    rootMesh.position.set(Math.cos(a) * bottomR * 0.85, 0.18, Math.sin(a) * bottomR * 0.85);
    rootMesh.rotation.order = 'YXZ';
    rootMesh.rotation.y = -a + Math.PI * 0.5;
    rootMesh.rotation.x = 1.15;
    rootMesh.castShadow = true;
    g.add(rootMesh);
  }

  return g;
}

/**
 * Главный фабричный метод Модели №16: AlpinePineTree
 */
export function createAlpinePineTree(options = {}) {
  const {
    variant = 'tallSpruce',
    seed = 516,
    scale = 1.0,
    sharedBarkTex = null,
    isLegacyGL = false
  } = options;

  const rand = mulberry32(seed);
  const root = new THREE.Group();
  root.name = `AlpinePineTree_${variant}`;

  const swayGroup = new THREE.Group();
  root.add(swayGroup);

  const barkTex = sharedBarkTex || createAlpineBarkTexture(256, seed + 5);
  barkTex.repeat.set(1, 3);

  const barkMat = new THREE.MeshStandardMaterial({
    map: isLegacyGL ? null : barkTex,
    color: variant === 'scotsPine' ? 0xb57a58 : 0x8f6b54,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true
  });

  const foliageMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
    flatShading: true
  });

  const leanX = (rand() - 0.5) * 0.35;
  const leanZ = (rand() - 0.5) * 0.35;

  if (variant === 'tallSpruce' || variant === 'snowyFir' || variant === 'youngSapling') {
    const isSnow = variant === 'snowyFir';
    const isYoung = variant === 'youngSapling';
    const totalH = isYoung ? (4.0 + rand() * 0.7) : (10.8 + rand() * 2.2);
    const trunkH = totalH * 0.84;
    const baseR  = isYoung ? 0.13 : 0.28;

    const trunkGroup = buildTrunkWithRoots({
      bottomR: baseR,
      topR: baseR * 0.16,
      height: trunkH,
      leanX,
      leanZ,
      barkMat,
      rand
    });
    swayGroup.add(trunkGroup);

    // Несколько сухих нижних веток под кроной (у взрослых деревьев)
    if (!isYoung) {
      for (let s = 0; s < 4; s++) {
        const sy = totalH * (0.10 + s * 0.032);
        const sa = rand() * Math.PI * 2;
        const snag = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.75 + rand() * 0.45, 4), barkMat);
        snag.position.set(Math.cos(sa) * 0.38, sy, Math.sin(sa) * 0.38);
        snag.rotation.order = 'YXZ';
        snag.rotation.y = -sa + Math.PI * 0.5;
        snag.rotation.x = 1.75;
        snag.castShadow = true;
        swayGroup.add(snag);
      }
    }

    // Ярусы резных хвойных лап (7 ярусов у взрослых, 4 у молодой ёлки)
    const tierCount = isYoung ? 4 : 7;
    const canopyStart = totalH * (isYoung ? 0.16 : 0.21);
    const canopySpan  = totalH - canopyStart;
    const maxRadius   = isYoung ? 1.48 : (isSnow ? 2.65 : 2.85);

    for (let i = 0; i < tierCount; i++) {
      const t = i / (tierCount - 1); // 0 = нижний ярус .. 1 = макушка
      const tierY = canopyStart + t * canopySpan * 0.84;
      const bR = maxRadius * Math.pow(1 - t * 0.82, 0.92) * (0.94 + rand() * 0.12);
      const tR = i === tierCount - 1 ? 0.04 : bR * 0.32;
      const h  = (canopySpan / tierCount) * (i === tierCount - 1 ? 1.85 : 1.62);
      const lobes = i >= tierCount - 2 ? 6 : (7 + (i % 2));

      const tierGeo = createStarburstBoughTier({
        bottomR: bR,
        topR: tR,
        height: h,
        lobes,
        droop: (isSnow ? 0.52 : 0.38) * (1 - t * 0.55),
        notchDepth: 0.34,
        snowAmount: isSnow ? (0.55 + t * 0.40) : 0.0,
        seed: seed + i * 31
      });
      const tierMesh = new THREE.Mesh(tierGeo, foliageMat);
      const heightFrac = tierY / totalH;
      tierMesh.position.set(
        Math.sin(heightFrac * Math.PI * 0.85) * leanX,
        tierY,
        Math.sin(heightFrac * Math.PI * 0.85) * leanZ
      );
      tierMesh.rotation.y = i * 0.85 + rand() * 0.4;
      tierMesh.castShadow = true;
      tierMesh.receiveShadow = true;
      swayGroup.add(tierMesh);
    }
  } else {
    // 'scotsPine': стройная горная сосна с изогнутым стволом и раскидистой зонтичной кроной
    const totalH = 9.2 + rand() * 1.4;
    const trunkGroup = buildTrunkWithRoots({
      bottomR: 0.28,
      topR: 0.10,
      height: totalH * 0.78,
      leanX: leanX * 2.2,
      leanZ: leanZ * 2.2,
      barkMat,
      rand
    });
    swayGroup.add(trunkGroup);

    const topX = Math.sin(0.78 * Math.PI * 0.85) * leanX * 2.2;
    const topZ = Math.sin(0.78 * Math.PI * 0.85) * leanZ * 2.2;

    // 4 мощные расходящиеся ветви наверху ствола
    const branchSpecs = [
      { hFrac: 0.56, azim: 0.3, len: 2.35, pitch: 0.55, padR: [1.65, 0.72, 1.45] },
      { hFrac: 0.64, azim: 2.3, len: 2.15, pitch: 0.50, padR: [1.55, 0.68, 1.40] },
      { hFrac: 0.70, azim: 4.3, len: 2.00, pitch: 0.48, padR: [1.50, 0.70, 1.35] },
      { hFrac: 0.76, azim: 5.5, len: 1.40, pitch: 0.22, padR: [1.85, 0.85, 1.65] }
    ];

    branchSpecs.forEach((bs, idx) => {
      const startY = totalH * bs.hFrac;
      const sx = Math.sin(bs.hFrac * Math.PI * 0.85) * leanX * 2.2;
      const sz = Math.sin(bs.hFrac * Math.PI * 0.85) * leanZ * 2.2;
      const a = bs.azim + (rand() - 0.5) * 0.5;
      const dir = new THREE.Vector3(Math.cos(a) * Math.sin(bs.pitch), Math.cos(bs.pitch), Math.sin(a) * Math.sin(bs.pitch)).normalize();
      const startP = new THREE.Vector3(sx, startY, sz);
      const endP = startP.clone().addScaledVector(dir, bs.len);

      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.11, bs.len, 6), barkMat);
      limb.position.copy(startP).lerp(endP, 0.5);
      limb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      limb.castShadow = true;
      swayGroup.add(limb);

      // Основная подушка хвои на конце ветви + 1 дополнительная
      const pad = new THREE.Mesh(
        createPineCrownPad(bs.padR[0], bs.padR[1], bs.padR[2], seed + idx * 41),
        foliageMat
      );
      pad.position.copy(endP).add(new THREE.Vector3(0, 0.25, 0));
      pad.rotation.y = rand() * Math.PI;
      pad.castShadow = true;
      pad.receiveShadow = true;
      swayGroup.add(pad);
    });

    // Верхушечная шапка кроны сосны
    const crownTop = new THREE.Mesh(createPineCrownPad(2.05, 0.92, 1.85, seed + 221), foliageMat);
    crownTop.position.set(topX, totalH * 0.88, topZ);
    crownTop.castShadow = true;
    crownTop.receiveShadow = true;
    swayGroup.add(crownTop);
  }

  root.scale.setScalar(scale);
  root.userData = {
    modelId: 'AlpinePineTree',
    variant,
    seed,
    swayGroup,
    swayPhase: rand() * Math.PI * 2
  };

  return root;
}

/**
 * Плавное покачивание альпийского дерева на горном ветру
 */
export function updateAlpinePineWind(treeRoot, elapsedTime, windStrength = 1.0) {
  const sg = treeRoot.userData && treeRoot.userData.swayGroup;
  if (!sg) return;
  const ph = treeRoot.userData.swayPhase || 0;
  const amp = 0.022 * windStrength;
  sg.rotation.z = Math.sin(elapsedTime * 1.35 + ph) * amp;
  sg.rotation.x = Math.cos(elapsedTime * 1.05 + ph * 1.2) * amp * 0.6;
}
