/**
 * NEON RALLY 3D — Модель №19: AlpineStoneWall (Каменный парапет и подпорная стена серпантина)
 *
 * Биом #2 (Alpine / Forest Mountain Pass — дух Col de Turini / Stelvio Pass).
 * Каноническая система координат: 1 ед. = 1 метр, -Z = вперёд вдоль дороги, земля y = 0.
 *
 * Архитектура:
 *   - 4 модульных варианта альпийской каменной кладки:
 *     'passParapet'       — классический низкий парапет серпантина с гранитными плитами и водостоками
 *     'curvedHairpinWall' — дуговой каменный парапет для крутых шпилек (45°) с сигнальными столбиками
 *     'retainingWall'     — высокая подпорная стена склона (3.4м) с контрфорсами и дренажными трубами
 *     'damagedBreach'     — парапет со сколом/проломом, россыпью камней и сигнальной лентой ремонта
 *   - Процедурная текстура бутовой/тёсаной альпийской кладки с раствором, мхом и рельефом.
 */

import * as THREE from 'three';

export const ALPINE_STONE_WALL_VARIANTS = {
  passParapet:       { width: 0.68, depth: 6.0, height: 1.08 },
  curvedHairpinWall: { width: 4.5,  depth: 6.8, height: 1.15 },
  retainingWall:     { width: 1.35, depth: 6.0, height: 3.45 },
  damagedBreach:     { width: 1.30, depth: 6.0, height: 1.15 }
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
 * Процедурные PBR-текстуры альпийской каменной кладки (тёсаный гранит/сланец + швы + мох)
 */
export function createAlpineMasonryTextures(size = 512, seed = 191) {
  const rand = mulberry32(seed);
  const aCan = document.createElement('canvas'); aCan.width = aCan.height = size;
  const aCtx = aCan.getContext('2d');
  const bCan = document.createElement('canvas'); bCan.width = bCan.height = size;
  const bCtx = bCan.getContext('2d');

  // Раствор между камнями (тёплый серо-известковый)
  aCtx.fillStyle = '#6f726e';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#262626';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  const mortar = 4.5;

  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const h = rowH - mortar;
    const offset = (r % 2) * (size / 7) + (rand() - 0.5) * 14;
    let x = -offset;

    while (x < size + 40) {
      const w = 52 + rand() * 58;
      // Естественный разброс оттенков альпийского камня (серый гранит, сланец, тёплый известняк)
      const tone = rand();
      let R, G, B;
      if (tone < 0.45) {
        const v = 132 + Math.floor(rand() * 38);
        R = v; G = v + 3; B = v + 8;
      } else if (tone < 0.78) {
        const v = 104 + Math.floor(rand() * 30);
        R = v; G = v + 4; B = v + 10;
      } else {
        const v = 136 + Math.floor(rand() * 28);
        R = v + 10; G = v + 4; B = v - 6;
      }

      const drawStone = (sx) => {
        const bx = sx + mortar * 0.5;
        const by = y + mortar * 0.5;
        const bw = w - mortar;
        const bh = h;

        aCtx.fillStyle = `rgb(${R},${G},${B})`;
        aCtx.beginPath();
        aCtx.roundRect(bx, by, bw, bh, 4);
        aCtx.fill();

        // Светлая верхняя фаска и тёмная нижняя грань камня
        aCtx.fillStyle = 'rgba(245, 248, 252, 0.22)';
        aCtx.fillRect(bx + 2, by + 1, bw - 4, 4);
        aCtx.fillStyle = 'rgba(24, 28, 34, 0.26)';
        aCtx.fillRect(bx + 2, by + bh - 5, bw - 4, 4);

        // Рельеф для bumpMap
        const bv = 165 + Math.floor(rand() * 55);
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.beginPath();
        bCtx.roundRect(bx + 1, by + 1, bw - 2, bh - 2, 4);
        bCtx.fill();
      };

      drawStone(x);
      if (x < 0) drawStone(x + size);
      if (x + w > size) drawStone(x - size);

      x += w;
    }
  }

  // Зернистость камня и мелкий крап
  for (let i = 0; i < 4800; i++) {
    const px = rand() * size, py = rand() * size, s = 1 + rand() * 2;
    aCtx.fillStyle = rand() > 0.5 ? 'rgba(235,240,245,0.14)' : 'rgba(32,36,42,0.16)';
    aCtx.fillRect(px, py, s, s);
  }

  // Лёгкие пятна альпийского мха в швах и у основания
  for (let i = 0; i < 26; i++) {
    const px = rand() * size;
    const py = rand() < 0.55 ? size * (0.72 + rand() * 0.28) : rand() * size;
    const rad = 8 + rand() * 22;
    const g = aCtx.createRadialGradient(px, py, 1, px, py, rad);
    g.addColorStop(0, 'rgba(72, 108, 48, 0.42)');
    g.addColorStop(1, 'rgba(72, 108, 48, 0)');
    aCtx.fillStyle = g;
    aCtx.beginPath(); aCtx.arc(px, py, rad, 0, Math.PI * 2); aCtx.fill();
  }

  const map = new THREE.CanvasTexture(aCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Процедурная текстура тёсаной гранитной плиты-накрывки (coping slab)
 */
function createCopingTexture(size = 256, seed = 205) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#a4acb4';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size, y = rand() * size, s = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(240,245,250,0.18)' : 'rgba(48,54,62,0.18)';
    ctx.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 14; i++) {
    const x = rand() * size, y = rand() * size, r = 8 + rand() * 24;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(84, 114, 58, 0.28)');
    g.addColorStop(1, 'rgba(84, 114, 58, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Создаёт трапециевидный профиль стены (battered wall: шире у основания, уже сверху)
 */
function createBatteredBox(bottomW, topW, height, length) {
  const geo = new THREE.BoxGeometry(1, height, length, 1, 1, Math.max(1, Math.round(length)));
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const t = (vy + height * 0.5) / height; // 0 = низ, 1 = верх
    const w = THREE.MathUtils.lerp(bottomW, topW, t);
    pos.setX(i, vx * w);
    pos.setY(i, vy + height * 0.5);
  }
  // Корректные мировые UV для каменной кладки
  const uv = geo.attributes.uv;
  const norm = geo.attributes.normal;
  geo.computeVertexNormals();
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(norm.getX(i));
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    if (nx > 0.5) uv.setXY(i, pz * 0.42, py * 0.48);
    else uv.setXY(i, px * 0.42, py * 0.48);
  }
  return geo;
}

/**
 * Сигнальный европейский альпийский столбик-отражатель (delineator post)
 */
function createDelineatorPost(isLegacy) {
  const g = new THREE.Group();
  const whiteMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0xeaf0f5 })
    : new THREE.MeshStandardMaterial({ color: 0xeaf0f5, roughness: 0.45 });
  const blackMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0x1e242b })
    : new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.65 });
  const redRefl = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0xff3b2f, emissive: 0x550800 })
    : new THREE.MeshStandardMaterial({ color: 0xff3b2f, emissive: 0x8a140c, emissiveIntensity: 0.65, roughness: 0.2, metalness: 0.2 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.56, 0.06), whiteMat);
  body.position.y = 0.28; body.castShadow = true; g.add(body);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.14, 0.064), blackMat);
  band.position.y = 0.44; g.add(band);

  const refl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.068), redRefl);
  refl.position.y = 0.44; g.add(refl);

  return g;
}

/**
 * Создание модульной модели альпийской каменной стены (#19 AlpineStoneWall)
 */
export function createAlpineStoneWall(options = {}) {
  const {
    variant = 'passParapet',
    seed = 191,
    scale = 1.0,
    showMarkers = true,
    masonryTextures = null,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `AlpineStoneWall_${variant}`;
  const rand = mulberry32(seed);

  const mTex = masonryTextures || createAlpineMasonryTextures(512, seed);
  const copingTex = createCopingTexture(256, seed + 19);

  const wallMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: mTex.map })
    : new THREE.MeshStandardMaterial({
        map: mTex.map, bumpMap: mTex.bumpMap, bumpScale: 0.14,
        roughness: 0.88, metalness: 0.04
      });

  const copingMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: copingTex })
    : new THREE.MeshStandardMaterial({
        map: copingTex, roughness: 0.82, metalness: 0.05
      });

  const mossMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0x4c7436, flatShading: true })
    : new THREE.MeshStandardMaterial({ color: 0x4c7436, roughness: 0.92, flatShading: true });

  const darkMetalMat = isLegacy
    ? new THREE.MeshLambertMaterial({ color: 0x353c44 })
    : new THREE.MeshStandardMaterial({ color: 0x353c44, roughness: 0.45, metalness: 0.72 });

  if (variant === 'passParapet') {
    // Классический 6-метровый парапет серпантина с 2 водоотводными окнами внизу
    const body = new THREE.Mesh(createBatteredBox(0.62, 0.48, 0.86, 6.0), wallMat);
    body.castShadow = true; body.receiveShadow = true;
    group.add(body);

    // Водоотводные проёмы (scuppers) на уровне асфальта
    const scupperMat = isLegacy
      ? new THREE.MeshLambertMaterial({ color: 0x1b2026 })
      : new THREE.MeshStandardMaterial({ color: 0x1b2026, roughness: 0.95 });
    for (const sz of [-1.6, 1.6]) {
      const hole = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.18, 0.36), scupperMat);
      hole.position.set(0, 0.09, sz);
      group.add(hole);
    }

    // 5 массивных гранитных плит-накрывок с небольшими стыками и лёгкой неровностью
    const slabCount = 5;
    const slabLen = 6.0 / slabCount;
    for (let i = 0; i < slabCount; i++) {
      const z = -3.0 + slabLen * (i + 0.5);
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.15, slabLen - 0.03), copingMat);
      slab.position.set((rand() - 0.5) * 0.015, 0.935, z);
      slab.rotation.z = (rand() - 0.5) * 0.02;
      slab.castShadow = true; slab.receiveShadow = true;
      group.add(slab);
    }

    // Торцевые гранитные тумбы (усиленные столбы на концах секции)
    for (const ez of [-2.85, 2.85]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.04, 0.42), copingMat);
      pillar.position.set(0, 0.52, ez);
      pillar.castShadow = true; pillar.receiveShadow = true;
      group.add(pillar);
    }

    // Полоски мха у подножия и на стыках
    for (let m = 0; m < 4; m++) {
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14 + rand() * 0.08, 0), mossMat);
      moss.scale.set(0.65, 0.35, 1.8);
      moss.position.set((m % 2 === 0 ? 1 : -1) * 0.31, 0.05, -2.1 + m * 1.45);
      moss.receiveShadow = true;
      group.add(moss);
    }

    if (showMarkers) {
      for (const mz of [-2.85, 2.85]) {
        const post = createDelineatorPost(isLegacy);
        post.position.set(0, 1.04, mz);
        post.rotation.y = Math.PI * 0.5;
        group.add(post);
      }
    }
  } else if (variant === 'curvedHairpinWall') {
    // Дуговой каменный парапет для альпийской шпильки (6 сегментов по дуге 48°, R = 8.0м)
    const segs = 6;
    const radius = 8.0;
    const totalArc = Math.PI * 0.28;
    const segArc = totalArc / segs;
    const segLen = 2 * radius * Math.sin(segArc * 0.5) + 0.08;

    for (let i = 0; i < segs; i++) {
      const ang = -totalArc * 0.5 + segArc * (i + 0.5);
      const px = Math.cos(ang) * radius - radius;
      const pz = Math.sin(ang) * radius;

      const segGroup = new THREE.Group();
      segGroup.position.set(px, 0, pz);
      segGroup.rotation.y = -ang;

      const body = new THREE.Mesh(createBatteredBox(0.62, 0.48, 0.86, segLen), wallMat);
      body.castShadow = true; body.receiveShadow = true;
      segGroup.add(body);

      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.15, segLen - 0.02), copingMat);
      slab.position.y = 0.935;
      slab.castShadow = true; slab.receiveShadow = true;
      segGroup.add(slab);

      if (showMarkers && (i === 1 || i === 4)) {
        const post = createDelineatorPost(isLegacy);
        post.position.set(0, 1.01, 0);
        post.rotation.y = Math.PI * 0.5;
        segGroup.add(post);
      }

      group.add(segGroup);
    }
  } else if (variant === 'retainingWall') {
    // Высокая подпорная стена горного склона (3.4м) с контрфорсами и дренажными трубами
    const wall = new THREE.Mesh(createBatteredBox(1.25, 0.72, 3.25, 6.0), wallMat);
    wall.castShadow = true; wall.receiveShadow = true;
    group.add(wall);

    // Мощный цоколь у дороги
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.36, 6.04), copingMat);
    plinth.position.y = 0.18; plinth.castShadow = true; plinth.receiveShadow = true;
    group.add(plinth);

    // 3 выступающих каменных контрфорса
    for (const bz of [-2.2, 0.0, 2.2]) {
      const buttress = new THREE.Mesh(createBatteredBox(0.55, 0.22, 2.95, 0.62), copingMat);
      buttress.position.set(0.54, 0, bz);
      buttress.castShadow = true; buttress.receiveShadow = true;
      group.add(buttress);
    }

    // 2 чугунные дренажные трубы (weep holes) с тёмными влажными подтёками
    for (const dz of [-1.1, 1.1]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.38, 10), darkMetalMat);
      pipe.rotation.z = Math.PI * 0.5;
      pipe.position.set(0.56, 0.92, dz);
      pipe.castShadow = true;
      group.add(pipe);
    }

    // Верхний карниз и травянисто-мшистая бровка склона сверху
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.20, 6.08), copingMat);
    cap.position.y = 3.35; cap.castShadow = true; cap.receiveShadow = true;
    group.add(cap);

    const grassTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 5.95), mossMat);
    grassTop.position.set(-0.08, 3.49, 0);
    grassTop.receiveShadow = true;
    group.add(grassTop);
  } else {
    // damagedBreach: парапет со свежим проломом посередине, осыпью камней и сигнальной лентой
    for (const side of [-1, 1]) {
      const secLen = 2.05;
      const cz = side * (3.0 - secLen * 0.5);
      const sec = new THREE.Mesh(createBatteredBox(0.62, 0.48, 0.86, secLen), wallMat);
      sec.position.z = cz; sec.castShadow = true; sec.receiveShadow = true;
      group.add(sec);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.15, secLen - 0.08), copingMat);
      cap.position.set(0, 0.935, cz + side * 0.05);
      cap.castShadow = true; cap.receiveShadow = true;
      group.add(cap);

      // Рваный ступенчатый скол на краю пролома
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.45), wallMat);
      step.position.set(0, 0.21, side * 0.85);
      step.castShadow = true; step.receiveShadow = true;
      group.add(step);
    }

    // Разбитые каменные блоки и щебень в зоне пролома
    for (let i = 0; i < 11; i++) {
      const s = 0.16 + rand() * 0.24;
      const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), i % 3 === 0 ? copingMat : wallMat);
      chunk.scale.set(1.2, 0.68, 0.95);
      chunk.position.set((rand() - 0.5) * 1.15, s * 0.42, (rand() - 0.5) * 2.1);
      chunk.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      chunk.castShadow = true; chunk.receiveShadow = true;
      group.add(chunk);
    }

    // Временные ремонтные стойки и оранжево-белая сигнальная балка/лента
    if (showMarkers) {
      const postMat = isLegacy
        ? new THREE.MeshLambertMaterial({ color: 0xe85a1a })
        : new THREE.MeshStandardMaterial({ color: 0xe85a1a, roughness: 0.4 });
      const tapeMat = isLegacy
        ? new THREE.MeshLambertMaterial({ color: 0xff6a1a })
        : new THREE.MeshStandardMaterial({ color: 0xff6a1a, emissive: 0x3a1000, roughness: 0.35 });

      for (const pz of [-1.05, 1.05]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.12, 8), postMat);
        pole.position.set(0.05, 0.56, pz); pole.castShadow = true;
        group.add(pole);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 2.25), tapeMat);
      rail.position.set(0.05, 0.92, 0);
      rail.castShadow = true;
      group.add(rail);
    }
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 19,
    name: 'AlpineStoneWall',
    variant,
    seed,
    dimensions: ALPINE_STONE_WALL_VARIANTS[variant] || ALPINE_STONE_WALL_VARIANTS.passParapet
  };

  return group;
}
