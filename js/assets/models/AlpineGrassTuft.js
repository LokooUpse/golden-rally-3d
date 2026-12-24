/**
 * NEON RALLY 3D — Модель №18: AlpineGrassTuft (Альпийские травяные пучки, папоротник и полевые цветы)
 *
 * Биом #2 (Alpine / Forest Mountain Pass).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Архитектура:
 *   - 4 модульных ботанических варианта с настоящей объёмной 3D-геометрией (без плоских крестов):
 *     'meadowTuft'      — густой пучок V-образных изогнутых альпийских трав и колосков
 *     'mountainFern'    — розетка горного папоротника с зубчатыми вайями и завитками в центре
 *     'wildflowerClump' — луговые травы с 3D-цветами (горная арника, люпин/горечавка, эдельвейс)
 *     'mossyTussock'    — влажная мшистая кочка с осокой, черничником и мелкими гранитными камнями
 *   - Плавная анимация горного ветра через updateAlpineGrassWind(obj, time, windStrength).
 */

import * as THREE from 'three';

export const ALPINE_GRASS_VARIANTS = {
  meadowTuft:      { width: 0.95, depth: 0.95, height: 0.72 },
  mountainFern:    { width: 1.35, depth: 1.35, height: 0.78 },
  wildflowerClump: { width: 1.15, depth: 1.15, height: 0.85 },
  mossyTussock:    { width: 1.05, depth: 1.05, height: 0.56 }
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
 * Процедурная светло-нейтральная текстура продольных жилок травы и листьев
 * (итоговый оттенок задаётся через vertexColors без двойного затемнения)
 */
export function createAlpineFoliageTexture(size = 256, seed = 181) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');

  ctx.fillStyle = '#e4eedc';
  ctx.fillRect(0, 0, size, size);

  // Продольные жилки листа
  for (let i = 0; i < 42; i++) {
    const x = rand() * size;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(255, 255, 255, 0.36)' : 'rgba(130, 152, 118, 0.28)';
    ctx.lineWidth = 1 + rand() * 2.2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 6, size);
    ctx.stroke();
  }

  // Тонкая центральная прожилка
  ctx.strokeStyle = 'rgba(255, 255, 240, 0.48)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 0);
  ctx.lineTo(size * 0.5, size);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Добавляет в общие буферы один 3D V-сложенный изогнутый стебель/травинку
 */
function appendGrassBlade(buf, opts) {
  const {
    ox, oz, baseY = 0,
    yaw = 0, lean = 0.35, curve = 0.45,
    height = 0.55, baseWidth = 0.045,
    segs = 5,
    colBase, colMid, colTip
  } = opts;

  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const tmpC = new THREE.Color();
  const baseIdx = buf.pos.length / 3;

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // Изгиб дугой вперёд вдоль направления yaw
    const reach = lean * height * t + curve * height * t * t;
    const py = baseY + height * (t - 0.24 * curve * t * t * t);
    const halfW = baseWidth * 0.5 * Math.pow(1.0 - t, 0.72);
    const vCrease = halfW * 0.36 * (1.0 - t * 0.5);

    if (t < 0.5) tmpC.copy(colBase).lerp(colMid, t * 2);
    else tmpC.copy(colMid).lerp(colTip, (t - 0.5) * 2);

    // 3 вершины по ширине (левый край, центральный киль, правый край) для V-объёма
    const sideOffsets = [
      { s: -halfW, d: -vCrease, u: 0.0 },
      { s: 0,      d:  vCrease, u: 0.5 },
      { s:  halfW, d: -vCrease, u: 1.0 }
    ];

    for (let k = 0; k < 3; k++) {
      const o = sideOffsets[k];
      const lx = reach + o.d;
      const lz = o.s;
      const wx = ox + lx * cosY - lz * sinY;
      const wz = oz + lx * sinY + lz * cosY;
      buf.pos.push(wx, py, wz);
      buf.uv.push(o.u, t);
      buf.col.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = baseIdx + i * 3;
    const r1 = r0 + 3;
    // Левая грань V-профиля
    buf.idx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    // Правая грань V-профиля
    buf.idx.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }
}

/**
 * Добавляет объёмную зубчатую вайю горного папоротника (pinnate frond)
 */
function appendFernFrond(buf, opts) {
  const {
    ox = 0, oz = 0, baseY = 0.02,
    yaw = 0, length = 0.78, maxWidth = 0.24,
    archHeight = 0.42, droop = 0.28,
    pairs = 8,
    colBase, colMid, colTip
  } = opts;

  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  const tmpC = new THREE.Color();
  const baseIdx = buf.pos.length / 3;
  const rows = pairs * 2 + 1;

  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    // Красивая дуга вайи папоротника: подъём вверх и плавный изгиб к земле на кончике
    const reach = length * t;
    const py = baseY + archHeight * Math.sin(t * Math.PI * 0.78) - droop * Math.pow(t, 2.2) + 0.04;

    // Огибающая ширины вайи (узкий черешок -> широкая середина -> острый кончик)
    const env = t < 0.14 ? (t / 0.14) * 0.22 : Math.sin(Math.pow((t - 0.08) / 0.92, 0.78) * Math.PI);
    // Зубчатость перистых листочков (чередование выступов и вырезов)
    const isNotch = r > 1 && r < rows && (r % 2 === 1);
    const tooth = isNotch ? 0.34 : 1.0;
    const halfW = Math.max(0.008, maxWidth * 0.5 * Math.max(0, env) * tooth);
    const vFold = halfW * 0.24;

    if (t < 0.45) tmpC.copy(colBase).lerp(colMid, t / 0.45);
    else tmpC.copy(colMid).lerp(colTip, (t - 0.45) / 0.55);

    const pts = [
      { s: -halfW, dy:  vFold, u: 0.0 },
      { s: 0,      dy: -vFold * 0.5, u: 0.5 },
      { s:  halfW, dy:  vFold, u: 1.0 }
    ];

    for (let k = 0; k < 3; k++) {
      const p = pts[k];
      const wx = ox + reach * cosY - p.s * sinY;
      const wz = oz + reach * sinY + p.s * cosY;
      buf.pos.push(wx, Math.max(0.01, py + p.dy), wz);
      buf.uv.push(p.u, t * 2.0);
      buf.col.push(tmpC.r, tmpC.g, tmpC.b);
    }
  }

  for (let r = 0; r < rows; r++) {
    const r0 = baseIdx + r * 3;
    const r1 = r0 + 3;
    buf.idx.push(r0, r1, r0 + 1, r0 + 1, r1, r1 + 1);
    buf.idx.push(r0 + 1, r1 + 1, r0 + 2, r0 + 2, r1 + 1, r1 + 2);
  }
}

/**
 * Добавляет 3D-цветок (ромашка/арника или альпийская звезда) на заданной позиции
 */
function appendBlossom(buf, opts) {
  const { cx, cy, cz, radius = 0.055, petals = 7, tiltX = 0, tiltZ = 0, colPetal, colCenter } = opts;
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tiltX, 0, tiltZ));
  const v = new THREE.Vector3();

  // Центр цветка (маленькая выпуклая сердцевина из 6 сегментов)
  const centerIdx = buf.pos.length / 3;
  const cRad = radius * 0.34;
  v.set(0, cRad * 0.55, 0).applyQuaternion(q);
  buf.pos.push(cx + v.x, cy + v.y, cz + v.z);
  buf.uv.push(0.5, 0.5);
  buf.col.push(colCenter.r, colCenter.g, colCenter.b);

  const ringSegs = 6;
  for (let i = 0; i < ringSegs; i++) {
    const a = (i / ringSegs) * Math.PI * 2;
    v.set(Math.cos(a) * cRad, 0, Math.sin(a) * cRad).applyQuaternion(q);
    buf.pos.push(cx + v.x, cy + v.y, cz + v.z);
    buf.uv.push(0.5, 0.5);
    buf.col.push(colCenter.r * 0.85, colCenter.g * 0.85, colCenter.b * 0.85);
  }
  for (let i = 0; i < ringSegs; i++) {
    const n = (i + 1) % ringSegs;
    buf.idx.push(centerIdx, centerIdx + 1 + n, centerIdx + 1 + i);
  }

  // Лепестки (ромбовидные чашевидные 3D-лепестки)
  for (let p = 0; p < petals; p++) {
    const a = (p / petals) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    const px = -sa, pz = ca;
    const pw = radius * 0.24;
    const pBase = buf.pos.length / 3;

    const localPts = [
      [ca * cRad * 0.8, 0.0, sa * cRad * 0.8],
      [ca * radius * 0.55 + px * pw, radius * 0.14, sa * radius * 0.55 + pz * pw],
      [ca * radius * 0.55 - px * pw, radius * 0.14, sa * radius * 0.55 - pz * pw],
      [ca * radius, radius * 0.08, sa * radius]
    ];
    localPts.forEach(([lx, ly, lz], k) => {
      v.set(lx, ly, lz).applyQuaternion(q);
      buf.pos.push(cx + v.x, cy + v.y, cz + v.z);
      buf.uv.push(k === 0 ? 0.5 : 0.8, k === 3 ? 1.0 : 0.5);
      const bright = k === 0 ? 0.85 : (k === 3 ? 1.06 : 1.0);
      buf.col.push(
        Math.min(1, colPetal.r * bright),
        Math.min(1, colPetal.g * bright),
        Math.min(1, colPetal.b * bright)
      );
    });
    buf.idx.push(pBase, pBase + 2, pBase + 1, pBase + 1, pBase + 2, pBase + 3);
  }
}

function buildGeometryFromBuf(buf) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(buf.uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setIndex(buf.idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Создание модульной модели альпийской растительности (#18 AlpineGrassTuft)
 */
export function createAlpineGrassTuft(options = {}) {
  const {
    variant = 'meadowTuft',
    seed = 181,
    scale = 1.0,
    foliageTexture = null,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `AlpineGrassTuft_${variant}`;
  const rand = mulberry32(seed);

  const fTex = foliageTexture || createAlpineFoliageTexture(256, seed);

  const foliageMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: fTex, vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({
        map: fTex,
        vertexColors: true,
        roughness: 0.72,
        metalness: 0.02,
        side: THREE.DoubleSide
      });

  const flowerMat = isLegacy
    ? new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.55,
        metalness: 0.02,
        side: THREE.DoubleSide
      });

  const swayPivot = new THREE.Group();
  swayPivot.name = 'WindSwayPivot';
  group.add(swayPivot);

  const leafBuf = { pos: [], uv: [], col: [], idx: [] };
  const flowerBuf = { pos: [], uv: [], col: [], idx: [] };

  const cGrassDark = new THREE.Color(0x284d22);
  const cGrassMid  = new THREE.Color(0x4f8632);
  const cGrassSun  = new THREE.Color(0x88b848);
  const cGrassGold = new THREE.Color(0xb8be58);

  if (variant === 'meadowTuft') {
    // 26 V-сложенных изогнутых альпийских травинок + колоски
    const count = 26;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const dist = Math.sqrt(rand()) * 0.24;
      const isOuter = dist > 0.13;
      const golden = rand() < 0.22;
      appendGrassBlade(leafBuf, {
        ox: Math.cos(a) * dist,
        oz: Math.sin(a) * dist,
        yaw: a + (rand() - 0.5) * 0.55,
        lean: isOuter ? 0.36 + rand() * 0.28 : 0.12 + rand() * 0.22,
        curve: 0.35 + rand() * 0.42,
        height: (isOuter ? 0.36 : 0.48) + rand() * 0.24,
        baseWidth: 0.044 + rand() * 0.024,
        segs: 5,
        colBase: cGrassDark,
        colMid: cGrassMid,
        colTip: golden ? cGrassGold : cGrassSun
      });
    }

    // 3 тонких высоких колоска с тёплыми золотистыми метёлками
    const cEar = new THREE.Color(0xd2c474);
    for (let s = 0; s < 3; s++) {
      const a = rand() * Math.PI * 2;
      const r = 0.04 + rand() * 0.10;
      const h = 0.62 + rand() * 0.16;
      const lean = 0.18 + rand() * 0.16;
      appendGrassBlade(leafBuf, {
        ox: Math.cos(a) * r, oz: Math.sin(a) * r, yaw: a,
        lean, curve: 0.32, height: h, baseWidth: 0.022, segs: 5,
        colBase: cGrassDark, colMid: cGrassMid, colTip: cEar
      });
      const tipR = (lean + 0.32) * h;
      const ear = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.018, 0.08, 4, 6),
        isLegacy
          ? new THREE.MeshLambertMaterial({ color: 0xd9cb7c })
          : new THREE.MeshStandardMaterial({ color: 0xd9cb7c, roughness: 0.8 })
      );
      ear.position.set(Math.cos(a) * (r + tipR), h * 0.92, Math.sin(a) * (r + tipR));
      ear.rotation.set((rand() - 0.5) * 0.4, a, -0.35);
      swayPivot.add(ear);
    }
  } else if (variant === 'mountainFern') {
    const cFernDark = new THREE.Color(0x1f4720);
    const cFernMid  = new THREE.Color(0x3a7a2e);
    const cFernTip  = new THREE.Color(0x6db042);

    // Внешнее кольцо крупных раскидистых вай (8 шт.)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      appendFernFrond(leafBuf, {
        ox: Math.cos(a) * 0.05, oz: Math.sin(a) * 0.05,
        yaw: a, length: 0.68 + rand() * 0.18, maxWidth: 0.24 + rand() * 0.05,
        archHeight: 0.34 + rand() * 0.12, droop: 0.22 + rand() * 0.10,
        pairs: 8, colBase: cFernDark, colMid: cFernMid, colTip: cFernTip
      });
    }
    // Внутренний ярус более вертикальных молодых вай (5 шт.)
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.35 + (rand() - 0.5) * 0.25;
      appendFernFrond(leafBuf, {
        ox: Math.cos(a) * 0.02, oz: Math.sin(a) * 0.02,
        yaw: a, length: 0.46 + rand() * 0.14, maxWidth: 0.18 + rand() * 0.04,
        archHeight: 0.48 + rand() * 0.14, droop: 0.12,
        pairs: 6, colBase: cFernDark, colMid: cFernTip, colTip: new THREE.Color(0x90cc52)
      });
    }

    // 3 молодых спиральных побега («улитки» папоротника) в центре розетки
    const shootMat = isLegacy
      ? new THREE.MeshLambertMaterial({ color: 0x7cb844 })
      : new THREE.MeshStandardMaterial({ color: 0x7cb844, roughness: 0.65 });
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + rand() * 0.5;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.18, 5), shootMat);
      stem.position.set(Math.cos(a) * 0.03, 0.09, Math.sin(a) * 0.03);
      stem.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
      swayPivot.add(stem);

      const curl = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.009, 5, 10, Math.PI * 1.4), shootMat);
      curl.position.set(Math.cos(a) * 0.05, 0.19, Math.sin(a) * 0.05);
      curl.rotation.y = a;
      swayPivot.add(curl);
    }
  } else if (variant === 'wildflowerClump') {
    // Пышная основа из 20 луговых травинок
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const dist = Math.sqrt(rand()) * 0.28;
      appendGrassBlade(leafBuf, {
        ox: Math.cos(a) * dist, oz: Math.sin(a) * dist,
        yaw: a + (rand() - 0.5) * 0.5,
        lean: 0.28 + rand() * 0.28, curve: 0.36 + rand() * 0.34,
        height: 0.32 + rand() * 0.24, baseWidth: 0.042 + rand() * 0.02,
        segs: 4, colBase: cGrassDark, colMid: cGrassMid, colTip: cGrassSun
      });
    }

    // 9 цветущих стеблей: горная арника (жёлтая), альпийская горечавка (сине-фиолетовая), эдельвейс (белый)
    const palette = [
      { petal: new THREE.Color(0xffd23f), center: new THREE.Color(0xd96b18) }, // горная арника
      { petal: new THREE.Color(0x6c7bff), center: new THREE.Color(0xfff0a0) }, // альпийская горечавка / люпин
      { petal: new THREE.Color(0xf7f9fc), center: new THREE.Color(0xf4c538) }, // горная ромашка / эдельвейс
      { petal: new THREE.Color(0xf26aa8), center: new THREE.Color(0xffe17d) }  // альпийская гвоздика
    ];

    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const dist = 0.06 + rand() * 0.24;
      const ox = Math.cos(a) * dist, oz = Math.sin(a) * dist;
      const h = 0.42 + rand() * 0.34;
      const lean = 0.14 + rand() * 0.22;
      const curve = 0.22 + rand() * 0.20;

      // Стебель цветка
      appendGrassBlade(leafBuf, {
        ox, oz, yaw: a, lean, curve, height: h, baseWidth: 0.022, segs: 4,
        colBase: cGrassDark, colMid: cGrassMid, colTip: cGrassSun
      });

      const reach = (lean + curve) * h;
      const fx = ox + reach * Math.cos(a);
      const fz = oz + reach * Math.sin(a);
      const fy = h * (1.0 - 0.24 * curve);
      const pal = palette[f % palette.length];

      appendBlossom(flowerBuf, {
        cx: fx, cy: fy, cz: fz,
        radius: 0.062 + rand() * 0.032,
        petals: 6 + (f % 3),
        tiltX: (rand() - 0.5) * 0.45,
        tiltZ: (rand() - 0.5) * 0.45,
        colPetal: pal.petal,
        colCenter: pal.center
      });
    }
  } else {
    // mossyTussock: влажная мшистая кочка + пара гранитных камней + осока + кустик черничника с ягодами
    const moundGeo = new THREE.SphereGeometry(0.42, 12, 8);
    const mPos = moundGeo.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      const vx = mPos.getX(i), vy = mPos.getY(i), vz = mPos.getZ(i);
      const n = 1.0 + Math.sin(vx * 7 + seed) * 0.12 + Math.cos(vz * 6 - seed) * 0.10;
      mPos.setXYZ(i, vx * n * 1.15, Math.max(0, vy * 0.42 + 0.02), vz * n);
    }
    moundGeo.computeVertexNormals();
    const moundMat = isLegacy
      ? new THREE.MeshLambertMaterial({ color: 0x4b7034, flatShading: true })
      : new THREE.MeshStandardMaterial({ color: 0x4b7034, roughness: 0.92, flatShading: true });
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.receiveShadow = true; mound.castShadow = true;
    group.add(mound);

    // 2 вросших гранитных камушка у основания кочки
    const stoneMat = isLegacy
      ? new THREE.MeshLambertMaterial({ color: 0x7f8994, flatShading: true })
      : new THREE.MeshStandardMaterial({ color: 0x7f8994, roughness: 0.88, flatShading: true });
    for (let s = 0; s < 2; s++) {
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11 + s * 0.04, 0), stoneMat);
      st.scale.set(1.2, 0.65, 0.9);
      st.position.set(s === 0 ? 0.30 : -0.26, 0.04, s === 0 ? 0.18 : -0.22);
      st.rotation.set(rand(), rand(), rand());
      st.castShadow = true; st.receiveShadow = true;
      group.add(st);
    }

    // Пучок жёсткой альпийской осоки на кочке
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const dist = Math.sqrt(rand()) * 0.28;
      appendGrassBlade(leafBuf, {
        ox: Math.cos(a) * dist, oz: Math.sin(a) * dist, baseY: 0.10,
        yaw: a, lean: 0.26 + rand() * 0.25, curve: 0.32 + rand() * 0.28,
        height: 0.26 + rand() * 0.20, baseWidth: 0.036 + rand() * 0.016,
        segs: 4, colBase: cGrassDark, colMid: new THREE.Color(0x4b7e34), colTip: new THREE.Color(0x92b44e)
      });
    }

    // Кустик альпийского черничника с мелкими синими ягодами
    const berryMat = isLegacy
      ? new THREE.MeshLambertMaterial({ color: 0x2e3b6e })
      : new THREE.MeshStandardMaterial({ color: 0x2e3b6e, roughness: 0.32, metalness: 0.08 });
    for (let b = 0; b < 7; b++) {
      const a = rand() * Math.PI * 2, r = 0.06 + rand() * 0.22;
      const berry = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), berryMat);
      berry.position.set(Math.cos(a) * r, 0.19 + rand() * 0.08, Math.sin(a) * r);
      swayPivot.add(berry);
    }
  }

  // Собираем меш зелени
  if (leafBuf.pos.length > 0) {
    const leafMesh = new THREE.Mesh(buildGeometryFromBuf(leafBuf), foliageMat);
    leafMesh.castShadow = true;
    leafMesh.receiveShadow = true;
    swayPivot.add(leafMesh);
  }

  // Собираем меш цветов (если есть)
  if (flowerBuf.pos.length > 0) {
    const flowerMesh = new THREE.Mesh(buildGeometryFromBuf(flowerBuf), flowerMat);
    flowerMesh.castShadow = true;
    swayPivot.add(flowerMesh);
  }

  // Небольшой тёмно-земляной корневой диск (для не-кочковых вариантов)
  if (variant !== 'mossyTussock') {
    const rootDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.28, 0.035, 9),
      isLegacy
        ? new THREE.MeshLambertMaterial({ color: 0x3b472b })
        : new THREE.MeshStandardMaterial({ color: 0x3b472b, roughness: 0.95 })
    );
    rootDisc.position.y = 0.015;
    rootDisc.receiveShadow = true;
    group.add(rootDisc);
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 18,
    name: 'AlpineGrassTuft',
    variant,
    seed,
    windPhase: (seed % 97) * 0.31,
    swayPivot,
    dimensions: ALPINE_GRASS_VARIANTS[variant] || ALPINE_GRASS_VARIANTS.meadowTuft
  };

  return group;
}

/**
 * Плавное покачивание альпийской травы и папоротника на горном ветру
 */
export function updateAlpineGrassWind(grassObj, time, windStrength = 1.0) {
  if (!grassObj || !grassObj.userData || !grassObj.userData.swayPivot) return;
  const pivot = grassObj.userData.swayPivot;
  const ph = grassObj.userData.windPhase || 0;
  const gust = 0.72 + 0.28 * Math.sin(time * 0.9 + ph * 0.7);
  pivot.rotation.z = Math.sin(time * 2.25 + ph) * 0.085 * windStrength * gust;
  pivot.rotation.x = Math.cos(time * 1.75 + ph * 1.3) * 0.055 * windStrength * gust;
}
