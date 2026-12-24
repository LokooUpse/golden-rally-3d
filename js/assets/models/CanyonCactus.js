/**
 * NEON RALLY 3D — Модель №15 (v2): CanyonCactus (Пустынные кактусы Red Rock Canyon)
 *
 * Завершающая модель Биома #1 (Red Rock Canyon).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Исправления v2:
 *   - Исправлена ориентация нормалей (winding) стволов и рук кактусов (100% наружные нормали)
 *   - Убрано двойное затемнение текстуры × vertexColors — сочный пустынно-зелёный оттенок
 *     с чёткими светлыми рёбрами, ареолами колючек и одревеснением у корня
 *   - Плавные сферические купола на макушках вместо острых конусов
 */

import * as THREE from 'three';

export const CANYON_CACTUS_VARIANTS = {
  giantSaguaro:  { radius: 1.5, height: 4.8 },
  pricklyPear:   { radius: 1.0, height: 1.6 },
  barrelCluster: { radius: 0.9, height: 0.95 },
  organPipe:     { radius: 1.3, height: 3.7 }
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
 * Светлая процедурная текстура кожицы с ареолами колючек (не затемняет vertexColors)
 */
function createCactusSkinTexture(seed = 55) {
  const rand = mulberry32(seed);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Нейтрально-светлая восковая база (цвет задаётся через vertexColors / color)
  ctx.fillStyle = '#dce8d0';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 2 + rand() * 5;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 255, 240, 0.16)' : 'rgba(130, 155, 118, 0.16)';
    ctx.fillRect(x, y, r, r * 2);
  }

  // Вертикальные ряды светлых ареол (пучков колючек)
  const cols = 8;
  for (let k = 0; k < cols; k++) {
    const x = ((k + 0.5) / cols) * size;
    for (let y = 10; y < size; y += 18) {
      ctx.fillStyle = 'rgba(255, 248, 214, 0.90)';
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(138, 108, 68, 0.72)';
      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Строит вертикальный ребристый ствол кактуса с плавным сферическим куполом наверху
 * и гарантированно наружными нормалями (CCW).
 */
function createRibbedColumnGeo({ radius, height, ribs = 10, ribDepth = 0.14, segH = 14, barrelBulge = 0 }) {
  const radialSegs = ribs * 2;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const cCork   = new THREE.Color('#9c805c'); // Одревесневший низ
  const cValley = new THREE.Color('#44753d'); // Глубокий зелёный в ложбинках
  const cRidge  = new THREE.Color('#78ad5e'); // Солнечный салатово-зелёный на рёбрах
  const cCrown  = new THREE.Color('#9ec472'); // Светлая макушка
  const cTmp    = new THREE.Color();

  const domeStartT = barrelBulge > 0 ? 0.78 : 0.86;
  const domeR = radius * (barrelBulge > 0 ? 0.82 : 0.92);
  const bodyH = Math.max(0.1, height - domeR);

  for (let iy = 0; iy <= segH; iy++) {
    const t = iy / segH;
    let y, profileR, domeFade = 1.0;

    if (t <= domeStartT) {
      const k = t / domeStartT;
      y = k * bodyH;
      if (barrelBulge > 0) {
        profileR = radius * (0.76 + Math.sin(k * Math.PI * 0.82) * barrelBulge);
      } else {
        const basePinch = k < 0.14 ? (0.86 + (k / 0.14) * 0.14) : 1.0;
        profileR = radius * basePinch * (1.0 - k * 0.08);
      }
    } else {
      // Плавный сферический купол по 3-4 верхним кольцам
      const dk = (t - domeStartT) / (1 - domeStartT); // 0..1
      const phi = dk * Math.PI * 0.46;
      const startR = barrelBulge > 0 ? radius * (0.76 + Math.sin(0.82 * Math.PI) * barrelBulge) : radius * 0.92;
      y = bodyH + Math.sin(phi) * domeR;
      profileR = startR * Math.cos(phi);
      domeFade = Math.max(0, 1 - dk * 0.85);
    }

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const ang = u * Math.PI * 2;
      const isRidge = (ix % 2) === 0;
      const r = profileR * (1 + (isRidge ? ribDepth : -ribDepth) * domeFade);

      positions.push(Math.cos(ang) * r, y, Math.sin(ang) * r);
      uvs.push(u * (ribs / 4), y * 0.85);

      cTmp.copy(isRidge ? cRidge : cValley);
      if (t < 0.14 && barrelBulge === 0) {
        cTmp.lerp(cCork, 1 - t / 0.14);
      } else if (t > domeStartT) {
        cTmp.lerp(cCrown, ((t - domeStartT) / (1 - domeStartT)) * 0.6);
      }
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  // Наружная обмотка (a, c, b) и (b, c, d) — проверено по векторному произведению
  const stride = radialSegs + 1;
  for (let iy = 0; iy < segH; iy++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = (iy + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  // Сферическая заглушка макушки (наружу вверх: topRow+ix, topCenter, topRow+ix+1)
  const topCenterIdx = positions.length / 3;
  positions.push(0, bodyH + domeR, 0);
  uvs.push(0.5, 0.5);
  colors.push(cCrown.r, cCrown.g, cCrown.b);
  const topRow = segH * stride;
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(topRow + ix, topCenterIdx, topRow + ix + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Строит изогнутую ребристую «руку» сагуаро с плавным куполом и наружными нормалями
 */
function createRibbedArmGeo({ radius, outLen, upLen, ribs = 8, ribDepth = 0.14 }) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0, 0),
    new THREE.Vector3(outLen * 0.62, -0.04, 0),
    new THREE.Vector3(outLen, 0.36, 0),
    new THREE.Vector3(outLen * 1.03, 0.36 + upLen * 0.55, 0),
    new THREE.Vector3(outLen * 1.00, 0.36 + upLen, 0)
  ]);

  const steps = 16;
  const radialSegs = ribs * 2;
  const positions = [];
  const uvs = [];
  const colors = [];
  const indices = [];

  const cValley = new THREE.Color('#44753d');
  const cRidge  = new THREE.Color('#78ad5e');
  const cCrown  = new THREE.Color('#9ec472');
  const cTmp    = new THREE.Color();

  const pts = curve.getPoints(steps);
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = pts[i];
    if (i === 0) tangent.subVectors(pts[1], pts[0]).normalize();
    else if (i === steps) tangent.subVectors(pts[steps], pts[steps - 1]).normalize();
    else tangent.subVectors(pts[i + 1], pts[i - 1]).normalize();

    normal.crossVectors(binormal, tangent).normalize();

    const baseJoin = t < 0.14 ? 0.78 + (t / 0.14) * 0.22 : 1.0;
    let tipDome = 1.0;
    let domeFade = 1.0;
    if (t > 0.82) {
      const dk = (t - 0.82) / 0.18;
      tipDome = Math.cos(dk * Math.PI * 0.45);
      domeFade = Math.max(0, 1 - dk * 0.85);
    }
    const localR = radius * baseJoin * (1 - t * 0.06) * tipDome;

    for (let ix = 0; ix <= radialSegs; ix++) {
      const u = ix / radialSegs;
      const ang = u * Math.PI * 2;
      const isRidge = (ix % 2) === 0;
      const r = localR * (1 + (isRidge ? ribDepth : -ribDepth) * domeFade);

      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      positions.push(
        p.x + normal.x * cosA * r + binormal.x * sinA * r,
        p.y + normal.y * cosA * r + binormal.y * sinA * r,
        p.z + normal.z * cosA * r + binormal.z * sinA * r
      );
      uvs.push(u * (ribs / 4), t * 2.4);

      cTmp.copy(isRidge ? cRidge : cValley);
      if (t > 0.82) cTmp.lerp(cCrown, ((t - 0.82) / 0.18) * 0.6);
      colors.push(cTmp.r, cTmp.g, cTmp.b);
    }
  }

  // Наружная обмотка для рукава (a, b, c) и (b, d, c)
  const stride = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let ix = 0; ix < radialSegs; ix++) {
      const a = i * stride + ix;
      const b = a + 1;
      const c = (i + 1) * stride + ix;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const tipP = pts[steps];
  const tipCenterIdx = positions.length / 3;
  positions.push(tipP.x, tipP.y + radius * 0.25, tipP.z);
  uvs.push(0.5, 0.5);
  colors.push(cCrown.r, cCrown.g, cCrown.b);
  const topRow = steps * stride;
  for (let ix = 0; ix < radialSegs; ix++) {
    indices.push(topRow + ix, topRow + ix + 1, tipCenterIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return { geo, tip: new THREE.Vector3(tipP.x, tipP.y + radius * 0.22, tipP.z) };
}

function buildCactusBlossom(colorHex, size = 0.09) {
  const g = new THREE.Group();
  const petalMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.62, flatShading: true });
  const centerMat = new THREE.MeshStandardMaterial({ color: 0xffd147, roughness: 0.5, flatShading: true });
  g.add(new THREE.Mesh(new THREE.DodecahedronGeometry(size * 0.45, 0), centerMat));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.ConeGeometry(size * 0.42, size * 1.15, 4), petalMat);
    p.position.set(Math.cos(a) * size * 0.55, size * 0.12, Math.sin(a) * size * 0.55);
    p.rotation.z = -Math.cos(a) * 0.85;
    p.rotation.x = Math.sin(a) * 0.85;
    g.add(p);
  }
  return g;
}

/**
 * Главный фабричный метод Модели №15 (v2): CanyonCactus
 */
export function createCanyonCactus(options = {}) {
  const {
    variant = 'giantSaguaro',
    seed = 415,
    scale = 1.0,
    withFlowers = true,
    isLegacyGL = false
  } = options;

  const rand = mulberry32(seed);
  const root = new THREE.Group();
  root.name = `CanyonCactus_${variant}`;

  const skinTex = createCactusSkinTexture(seed + 11);
  const cactusMat = new THREE.MeshStandardMaterial({
    map: isLegacyGL ? null : skinTex,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.03,
    flatShading: true
  });

  const padMat = new THREE.MeshStandardMaterial({
    map: isLegacyGL ? null : skinTex,
    color: 0x679e54,
    roughness: 0.78,
    metalness: 0.03,
    flatShading: true
  });

  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xb35d3a,
    roughness: 0.92,
    flatShading: true
  });

  const flowerGroup = new THREE.Group();
  flowerGroup.visible = withFlowers;
  root.add(flowerGroup);

  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.62, 0.12, 8),
    new THREE.MeshStandardMaterial({ color: 0xa6613a, roughness: 0.96, flatShading: true })
  );
  mound.position.y = 0.03;
  mound.receiveShadow = true;
  root.add(mound);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.9;
    const r = 0.10 + rand() * 0.10;
    const p = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), pebbleMat);
    p.position.set(Math.cos(a) * (0.42 + rand() * 0.25), r * 0.4, Math.sin(a) * (0.42 + rand() * 0.25));
    p.scale.set(1.3, 0.6, 1.0);
    p.rotation.set(rand(), rand(), rand());
    p.castShadow = true;
    root.add(p);
  }

  if (variant === 'giantSaguaro') {
    const trunkH = 4.35 + rand() * 0.75;
    const trunkR = 0.30 + rand() * 0.04;
    const trunk = new THREE.Mesh(
      createRibbedColumnGeo({ radius: trunkR, height: trunkH, ribs: 10, ribDepth: 0.14, segH: 14 }),
      cactusMat
    );
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    root.add(trunk);

    for (let f = 0; f < 3; f++) {
      const fa = (f / 3) * Math.PI * 2 + rand();
      const bl = buildCactusBlossom(0xfff5d6, 0.10);
      bl.position.set(Math.cos(fa) * 0.14, trunkH - 0.02, Math.sin(fa) * 0.14);
      flowerGroup.add(bl);
    }

    const armCount = rand() > 0.35 ? 3 : 2;
    for (let i = 0; i < armCount; i++) {
      const armH = trunkH * (0.34 + i * 0.15 + rand() * 0.08);
      const outLen = 0.58 + rand() * 0.24;
      const upLen = 1.15 + rand() * 0.85;
      const armR = trunkR * (0.72 + rand() * 0.10);
      const { geo, tip } = createRibbedArmGeo({ radius: armR, outLen, upLen, ribs: 8, ribDepth: 0.14 });
      const arm = new THREE.Mesh(geo, cactusMat);
      const azim = i * (Math.PI * 2 / armCount) + (rand() - 0.5) * 0.75;
      arm.position.set(0, armH, 0);
      arm.rotation.y = azim;
      arm.castShadow = true;
      arm.receiveShadow = true;
      root.add(arm);

      const tipWorld = tip.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), azim);
      const bl = buildCactusBlossom(0xfff5d6, 0.085);
      bl.position.set(tipWorld.x, armH + tipWorld.y, tipWorld.z);
      flowerGroup.add(bl);
    }
  } else if (variant === 'pricklyPear') {
    const fruitMat = new THREE.MeshStandardMaterial({ color: 0xd6336c, roughness: 0.55, flatShading: true });

    function addPad(parent, x, y, z, w, h, rotY, rotZ, depth) {
      const geo = new THREE.SphereGeometry(0.5, 10, 8);
      geo.scale(w, h, 0.14);
      geo.translate(0, h * 0.45, 0);
      const pad = new THREE.Mesh(geo, padMat);
      pad.position.set(x, y, z);
      pad.rotation.set((rand() - 0.5) * 0.25, rotY, rotZ);
      pad.castShadow = true;
      pad.receiveShadow = true;
      parent.add(pad);

      if (depth <= 0) {
        const count = 2 + Math.floor(rand() * 2);
        for (let k = 0; k < count; k++) {
          const ang = -0.55 + (k / Math.max(1, count - 1)) * 1.1;
          const fx = Math.sin(ang) * w * 0.42;
          const fy = h * 0.88 + Math.cos(ang) * 0.05;
          if (rand() > 0.45) {
            const fruit = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065, 0), fruitMat);
            fruit.scale.set(0.85, 1.35, 0.85);
            fruit.position.set(fx, fy, 0);
            fruit.visible = withFlowers;
            fruit.userData.isBlossom = true;
            pad.add(fruit);
          } else {
            const bl = buildCactusBlossom(0xffd43b, 0.075);
            bl.position.set(fx, fy, 0);
            bl.visible = withFlowers;
            bl.userData.isBlossom = true;
            pad.add(bl);
          }
        }
        return;
      }

      const branches = depth === 2 ? 2 : (rand() > 0.35 ? 2 : 1);
      for (let b = 0; b < branches; b++) {
        const side = branches === 1 ? (rand() > 0.5 ? 0.25 : -0.25) : (b === 0 ? -0.55 : 0.55);
        addPad(
          pad, side * w * 0.36, h * 0.78, 0,
          w * (0.76 + rand() * 0.14), h * (0.78 + rand() * 0.14),
          (rand() - 0.5) * 0.85, side * (0.45 + rand() * 0.25), depth - 1
        );
      }
    }

    addPad(root, -0.14, 0.04, 0.06, 0.48, 0.56, 0.3 + rand() * 0.4, -0.22, 2);
    addPad(root,  0.18, 0.04, -0.10, 0.44, 0.52, 2.2 + rand() * 0.5,  0.26, 2);
  } else if (variant === 'barrelCluster') {
    const barrels = [
      { x: 0.00, z:  0.00, r: 0.40, h: 0.82, ribs: 12 },
      { x: 0.52, z:  0.22, r: 0.26, h: 0.54, ribs: 10 },
      { x: -0.44, z: -0.26, r: 0.22, h: 0.44, ribs: 10 }
    ];
    barrels.forEach((b) => {
      const m = new THREE.Mesh(
        createRibbedColumnGeo({ radius: b.r, height: b.h, ribs: b.ribs, ribDepth: 0.18, segH: 12, barrelBulge: 0.32 }),
        cactusMat
      );
      m.position.set(b.x, 0.02, b.z);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);

      for (let f = 0; f < 5; f++) {
        const fa = (f / 5) * Math.PI * 2 + rand() * 0.3;
        const bl = buildCactusBlossom(f % 2 === 0 ? 0xffa928 : 0xffe042, b.r * 0.22);
        bl.position.set(b.x + Math.cos(fa) * b.r * 0.30, b.h - 0.01, b.z + Math.sin(fa) * b.r * 0.30);
        flowerGroup.add(bl);
      }
    });
  } else {
    const stemCount = 7;
    for (let i = 0; i < stemCount; i++) {
      const isCenter = i === 0;
      const a = (i / (stemCount - 1)) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const h = isCenter ? (3.35 + rand() * 0.45) : (2.10 + rand() * 1.35);
      const r = isCenter ? 0.19 : (0.14 + rand() * 0.04);
      const stem = new THREE.Mesh(
        createRibbedColumnGeo({ radius: r, height: h, ribs: 8, ribDepth: 0.14, segH: 12 }),
        cactusMat
      );
      const radOff = isCenter ? 0 : (0.24 + rand() * 0.16);
      stem.position.set(Math.cos(a) * radOff, 0.02, Math.sin(a) * radOff);
      if (!isCenter) {
        stem.rotation.z = -Math.cos(a) * (0.10 + rand() * 0.12);
        stem.rotation.x = Math.sin(a) * (0.10 + rand() * 0.12);
      }
      stem.castShadow = true;
      stem.receiveShadow = true;
      root.add(stem);

      if (i % 2 === 0) {
        const bl = buildCactusBlossom(0xffd6e0, 0.075);
        bl.position.set(
          stem.position.x + Math.sin(-stem.rotation.z) * h,
          h - 0.02,
          stem.position.z + Math.sin(stem.rotation.x) * h
        );
        flowerGroup.add(bl);
      }
    }
  }

  root.scale.setScalar(scale);
  root.userData = { modelId: 'CanyonCactus', variant, seed, flowerGroup };
  return root;
}
