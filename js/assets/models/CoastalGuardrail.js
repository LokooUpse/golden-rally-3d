/**
 * NEON RALLY 3D — Модель №23: CoastalGuardrail (Прибрежные ограждения шоссе — ФИНАЛ БИОМА #3)
 *
 * Биом #3 (Coastal Highway — дух Big Sur / Highway 1 / Amalfi Coast).
 * Каноническая система координат: 1 ед. = 1 метр, -Z = вперёд вдоль трассы, земля y = 0.
 *
 * Архитектура:
 *   - 4 модульных варианта прибрежного барьера:
 *     'timberSteelRail'        — классический брус из секвойи + профилированная стальная W-балка + катафоты
 *     'coastalConcreteBarrier' — прибрежный бетонный отбойник профиля New Jersey с водостоками и разметкой
 *     'viewpointCableFence'    — смотровое деревянно-тросовое ограждение с 3 натянутыми стальными тросами
 *     'endTerminal'            — концевой скос W-балки с жёлто-чёрным энергопоглощающим демпфером
 */

import * as THREE from 'three';

export const COASTAL_GUARDRAIL_VARIANTS = {
  timberSteelRail:        { width: 0.42, depth: 6.0, height: 0.96 },
  coastalConcreteBarrier: { width: 0.62, depth: 6.0, height: 0.94 },
  viewpointCableFence:    { width: 0.32, depth: 6.0, height: 1.08 },
  endTerminal:            { width: 0.52, depth: 4.5, height: 0.94 }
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
 * Процедурная текстура выветренного прибрежного бетона со следами соли и шин
 */
export function createCoastalConcreteTexture(size = 256, seed = 231) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#cfd3d6';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const x = rand() * size, y = rand() * size, r = 8 + rand() * 34;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, rand() > 0.45 ? 'rgba(164, 168, 170, 0.25)' : 'rgba(244, 246, 248, 0.26)');
    g.addColorStop(1, 'rgba(200, 204, 208, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  // Тёмные чёрточки касания шин в нижней части отбойника
  for (let i = 0; i < 8; i++) {
    const y = size * (0.58 + rand() * 0.28);
    ctx.strokeStyle = `rgba(42, 44, 48, ${0.18 + rand() * 0.18})`;
    ctx.lineWidth = 2 + rand() * 4;
    ctx.beginPath();
    ctx.moveTo(rand() * size * 0.4, y);
    ctx.lineTo(size * (0.5 + rand() * 0.5), y + (rand() - 0.5) * 8);
    ctx.stroke();
  }
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.14)' : 'rgba(72,76,80,0.14)';
    ctx.fillRect(rand() * size, rand() * size, 1.5, 1.5);
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Процедурная текстура выгоревшего на солнце прибрежного бруса (redwood/cedar)
 */
export function createWeatheredTimberTexture(size = 256, seed = 235) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#8b6f56';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 64; i++) {
    const x = rand() * size;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(64, 46, 32, 0.35)' : 'rgba(176, 152, 128, 0.28)';
    ctx.lineWidth = 1 + rand() * 3.0;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 6, size);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Полосатая жёлто-чёрная или красно-белая сигнальная текстура
 */
function createHazardStripeTexture(colA = '#f5be18', colB = '#1b1f24') {
  const can = document.createElement('canvas'); can.width = can.height = 128;
  const ctx = can.getContext('2d');
  ctx.fillStyle = colA; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = colB;
  for (let i = -128; i < 256; i += 36) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i + 18, 0);
    ctx.lineTo(i + 18 + 128, 128); ctx.lineTo(i + 128, 128);
    ctx.closePath(); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Профилированная W-балка (реальный волнообразный металлический профиль, выдавленный вдоль Z)
 */
function createWBeamGeometry(length = 6.0) {
  const shape = new THREE.Shape();
  // Сечение W-профиля (высота ~0.32м, глубина ребра ~0.085м)
  const pts = [
    [-0.04, -0.16], [0.04, -0.12], [0.04, -0.05], [-0.03, 0.0],
    [0.04, 0.05], [0.04, 0.12], [-0.04, 0.16],
    [-0.06, 0.14], [0.015, 0.105], [0.015, 0.055], [-0.055, 0.0],
    [0.015, -0.055], [0.015, -0.105], [-0.06, -0.14]
  ];
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, -length * 0.5);
  return geo;
}

/**
 * Классический бетонный профиль New Jersey Barrier, выдавленный вдоль Z
 */
function createJerseyBarrierGeometry(length = 6.0) {
  const shape = new THREE.Shape();
  // Ширина основания 0.60м, сужается к верху до 0.18м, высота 0.88м
  shape.moveTo(-0.30, 0.0);
  shape.lineTo( 0.30, 0.0);
  shape.lineTo( 0.30, 0.10);
  shape.lineTo( 0.16, 0.32);
  shape.lineTo( 0.09, 0.88);
  shape.lineTo(-0.09, 0.88);
  shape.lineTo(-0.16, 0.32);
  shape.lineTo(-0.30, 0.10);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, { depth: length, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geo.translate(0, 0, -length * 0.5);
  return geo;
}

/**
 * Создание модульной модели прибрежного ограждения (#23 CoastalGuardrail)
 */
export function createCoastalGuardrail(options = {}) {
  const {
    variant = 'timberSteelRail',
    seed = 231,
    scale = 1.0,
    showReflectors = true,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `CoastalGuardrail_${variant}`;

  const concreteTex = createCoastalConcreteTexture(256, seed);
  const timberTex = createWeatheredTimberTexture(256, seed + 11);
  const yellowHazardTex = createHazardStripeTexture('#f5be18', '#1c2026');
  const redWhiteTex = createHazardStripeTexture('#e53935', '#f2f5f8');

  const galvSteelMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0xbac2ca })
    : new THREE.MeshStandardMaterial({ color: 0xc2cad2, roughness: 0.38, metalness: 0.78 });

  const darkBoltMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0x3b424a })
    : new THREE.MeshStandardMaterial({ color: 0x3b424a, roughness: 0.5, metalness: 0.75 });

  const timberMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: timberTex })
    : new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.88, metalness: 0.04 });

  const concreteMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: concreteTex })
    : new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.86, metalness: 0.04 });

  const amberReflMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0xffb300, emissive: 0x663800 })
    : new THREE.MeshStandardMaterial({ color: 0xffc018, emissive: 0xff8c00, emissiveIntensity: 0.95, roughness: 0.18, metalness: 0.15 });

  if (variant === 'timberSteelRail') {
    // 4 массивных деревянных столба с шагом 2.0м + проставки + профилированная W-балка
    const postZ = [-2.85, -0.95, 0.95, 2.85];
    for (let i = 0; i < postZ.length; i++) {
      const z = postZ[i];
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.18), timberMat);
      post.position.set(0.08, 0.42, z);
      post.castShadow = true; post.receiveShadow = true;
      group.add(post);

      // Выступающая проставка (spacer block) между столбом и W-балкой
      const spacer = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.34, 0.15), timberMat);
      spacer.position.set(-0.04, 0.58, z);
      spacer.castShadow = true;
      group.add(spacer);

      // Болт крепления балки
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.05, 6), darkBoltMat);
      bolt.rotation.z = Math.PI * 0.5;
      bolt.position.set(-0.145, 0.58, z);
      group.add(bolt);

      // Сигнальный жёлтый катафот-флажок на каждом 2-м столбе
      if (showReflectors && (i === 0 || i === 2)) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.05), darkBoltMat);
        bracket.position.set(0.08, 0.89, z);
        group.add(bracket);
        const refl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.10, 0.08), amberReflMat);
        refl.position.set(0.08, 0.94, z);
        group.add(refl);
      }
    }

    // Стальная W-балка вдоль всей секции (6.0м)
    const beam = new THREE.Mesh(createWBeamGeometry(6.02), galvSteelMat);
    beam.position.set(-0.11, 0.58, 0);
    beam.castShadow = true; beam.receiveShadow = true;
    group.add(beam);
  } else if (variant === 'coastalConcreteBarrier') {
    // 2 стыкуемых блока профиля New Jersey по 2.98м с дренажным зазором и разметкой
    for (const cz of [-1.5, 1.5]) {
      const block = new THREE.Mesh(createJerseyBarrierGeometry(2.96), concreteMat);
      block.position.set(0, 0, cz);
      block.castShadow = true; block.receiveShadow = true;
      group.add(block);
    }

    // Сигнальная красно-белая полоса вдоль верхнего гребня (прибрежный поворот)
    const stripeMat = isLegacy
      ? new THREE.MeshLambertMaterial({ map: redWhiteTex })
      : new THREE.MeshStandardMaterial({ map: redWhiteTex, roughness: 0.55 });
    redWhiteTex.repeat.set(8, 1);
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 5.96), stripeMat);
    topBand.position.set(0, 0.85, 0);
    topBand.castShadow = true;
    group.add(topBand);

    // Светоотражатели (cat's eyes) сверху
    if (showReflectors) {
      for (const rz of [-2.4, 0.0, 2.4]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.07, 0.14), amberReflMat);
        cap.position.set(0, 0.93, rz);
        group.add(cap);
      }
    }
  } else if (variant === 'viewpointCableFence') {
    // Смотровое ограждение с 4 деревянными тумбами, верхним поручнем и 3 натянутыми тросами
    const postZ = [-2.85, -0.95, 0.95, 2.85];
    for (let i = 0; i < postZ.length; i++) {
      const z = postZ[i];
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.02, 0.18), timberMat);
      post.position.set(0, 0.51, z);
      post.castShadow = true; post.receiveShadow = true;
      group.add(post);

      // Металлический стакан основания (анкер в бетон)
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), darkBoltMat);
      base.position.set(0, 0.04, z);
      group.add(base);

      if (showReflectors && (i === 0 || i === 3)) {
        const refl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.06), amberReflMat);
        refl.position.set(-0.095, 0.86, z);
        group.add(refl);
      }
    }

    // Верхний деревянный поручень
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 6.02), timberMat);
    topRail.position.set(0, 1.04, 0);
    topRail.castShadow = true; topRail.receiveShadow = true;
    group.add(topRail);

    // 3 натянутых стальных троса между столбами
    for (const cy of [0.30, 0.56, 0.82]) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 5.9, 6), galvSteelMat);
      cable.rotation.x = Math.PI * 0.5;
      cable.position.set(0, cy, 0);
      cable.castShadow = true;
      group.add(cable);
    }
  } else {
    // endTerminal: концевой скос W-балки + энергопоглощающий жёлто-чёрный демпфер (4.5м)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.08, 1.2), concreteMat);
    pad.position.set(0, 0.04, 1.65); pad.receiveShadow = true;
    group.add(pad);

    for (const z of [-1.8, -0.3, 1.0]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.80, 0.18), timberMat);
      post.position.set(0.08, 0.40, z); post.castShadow = true; post.receiveShadow = true;
      group.add(post);
    }

    // Основная W-балка, переходящая в демпфер
    const beam = new THREE.Mesh(createWBeamGeometry(3.6), galvSteelMat);
    beam.position.set(-0.10, 0.56, -0.45);
    beam.castShadow = true; beam.receiveShadow = true;
    group.add(beam);

    // Энергопоглощающая голова-демпфер с жёлто-чёрными полосами
    const headMat = isLegacy
      ? new THREE.MeshLambertMaterial({ map: yellowHazardTex })
      : new THREE.MeshStandardMaterial({ map: yellowHazardTex, roughness: 0.42, metalness: 0.25 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.86), headMat);
    head.position.set(-0.04, 0.54, 1.62);
    head.castShadow = true; head.receiveShadow = true;
    group.add(head);

    // Носовая стальная пластина-отбойник
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.56, 12, 1, false, -Math.PI * 0.5, Math.PI), headMat);
    nose.rotation.y = Math.PI * 0.5;
    nose.position.set(-0.04, 0.54, 2.05);
    nose.castShadow = true;
    group.add(nose);

    if (showReflectors) {
      const refl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.04), amberReflMat);
      refl.position.set(-0.04, 0.86, 1.98);
      group.add(refl);
    }
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 23,
    name: 'CoastalGuardrail',
    variant,
    seed,
    dimensions: COASTAL_GUARDRAIL_VARIANTS[variant] || COASTAL_GUARDRAIL_VARIANTS.timberSteelRail
  };

  return group;
}
