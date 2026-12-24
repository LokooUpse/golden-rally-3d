/**
 * NEON RALLY 3D — Модель №20: ValleyCloudMesh (Слоистые горные облака и туман долины)
 *
 * Биом #2 (Alpine / Forest Mountain Pass — ФИНАЛ БИОМА #2).
 * Каноническая система координат: 1 ед. = 1 метр.
 *
 * Архитектура:
 *   - 4 модульных облачных варианта (объёмные кучевые ядра с градиентом освещения
 *     + полупрозрачные мягкие туманные вуали по краям, без «жёстких шаров»):
 *     'valleyBank'      — широкое облачное море для глубоких альпийских долин
 *     'cumulusCluster'  — пышное кучевое облако с плоским основанием и ярусами куполов
 *     'gorgeMistRibbon' — вытянутая туманная лента, ползущая вдоль скал и серпантина
 *     'summitBanner'    — ветровой «облачный флаг» (шлейф, срывающийся с горного пика)
 *   - Плавная анимация дрейфа и дыхания слоёв: updateValleyCloudDrift(obj, time, speed).
 */

import * as THREE from 'three';

export const VALLEY_CLOUD_VARIANTS = {
  valleyBank:      { width: 34.0, depth: 24.0, height: 6.5 },
  cumulusCluster:  { width: 20.0, depth: 15.0, height: 8.5 },
  gorgeMistRibbon: { width: 28.0, depth: 8.0,  height: 3.2 },
  summitBanner:    { width: 22.0, depth: 10.0, height: 5.2 }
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
 * Процедурная мягкая текстура облачного клуба / дымки с плавным альфа-спадом
 */
export function createCloudPuffTexture(size = 256, seed = 201) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const half = size * 0.5;
  // Мягкое центральное ядро
  const core = ctx.createRadialGradient(half, half, size * 0.04, half, half, half * 0.92);
  core.addColorStop(0.0, 'rgba(255, 255, 255, 0.78)');
  core.addColorStop(0.45, 'rgba(248, 252, 255, 0.44)');
  core.addColorStop(0.78, 'rgba(235, 244, 255, 0.12)');
  core.addColorStop(1.0, 'rgba(235, 244, 255, 0.0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // Несколько смещённых мягких клубов для органичного контура
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.5;
    const dist = (0.12 + rand() * 0.22) * size;
    const cx = half + Math.cos(a) * dist;
    const cy = half + Math.sin(a) * dist;
    const rad = (0.20 + rand() * 0.20) * size;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.34)');
    g.addColorStop(0.6, 'rgba(244, 249, 255, 0.12)');
    g.addColorStop(1.0, 'rgba(244, 249, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
  }

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Создаёт мягко деформированный объёмный клуб облака с вертикальным цветовым градиентом
 * (освещённая верхушка -> прохладное затенённое брюхо) и приплюснутым основанием.
 */
function buildCloudLobeGeo(rx, ry, rz, seed, flatBottom = 0.45, topCol, botCol) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const tmpC = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);

    // Плавный органичный шум клубов
    const n =
      Math.sin(vx * 2.4 + vz * 1.9 + seed * 0.37) * 0.11 +
      Math.cos(vy * 2.7 - vx * 2.1 + seed * 0.61) * 0.08 +
      Math.sin(vz * 3.8 + vy * 2.5 + seed * 0.91) * 0.05;

    vx *= (1.0 + n) * rx;
    vz *= (1.0 + n) * rz;

    // Приплющиваем нижнюю часть (конвективная база облака)
    const yScale = vy < 0 ? ry * (1.0 - flatBottom) : ry;
    vy = vy * (1.0 + n * 0.7) * yScale;

    pos.setXYZ(i, vx, vy, vz);

    // Вертикальный градиент цвета: светлый верх -> прохладный низ
    const t = THREE.MathUtils.clamp((vy / Math.max(0.2, ry) + 0.55) / 1.45, 0, 1);
    tmpC.copy(botCol).lerp(topCol, Math.pow(t, 0.85));
    cols[i * 3] = tmpC.r;
    cols[i * 3 + 1] = tmpC.g;
    cols[i * 3 + 2] = tmpC.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Создание модульной модели горного облака (#20 ValleyCloudMesh)
 */
export function createValleyCloudMesh(options = {}) {
  const {
    variant = 'valleyBank',
    seed = 201,
    scale = 1.0,
    mood = 'morning', // 'morning' | 'sunset' | 'storm'
    puffTexture = null,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `ValleyCloudMesh_${variant}`;
  const rand = mulberry32(seed);

  const pTex = puffTexture || createCloudPuffTexture(256, seed);

  // Палитра облаков под время суток / погоду
  const palettes = {
    morning: { top: 0xffffff, bot: 0x9db8d6, veil: 0xeaf4ff, emissive: 0x222c38 },
    sunset:  { top: 0xffe4c4, bot: 0x7e6d94, veil: 0xffd2b0, emissive: 0x3b2226 },
    storm:   { top: 0xc2ccd6, bot: 0x566474, veil: 0x9aa8b8, emissive: 0x181f28 }
  };
  const pal = palettes[mood] || palettes.morning;
  const topCol = new THREE.Color(pal.top);
  const botCol = new THREE.Color(pal.bot);

  const solidMat = isLegacy
    ? new THREE.MeshLambertMaterial({
        vertexColors: true,
        transparent: true,
        opacity: variant === 'gorgeMistRibbon' ? 0.52 : 0.90
      })
    : new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.96,
        metalness: 0.0,
        emissive: new THREE.Color(pal.emissive),
        emissiveIntensity: 0.32,
        transparent: true,
        opacity: variant === 'gorgeMistRibbon' ? 0.48 : 0.92
      });

  const veilMat = new THREE.MeshBasicMaterial({
    map: pTex,
    color: pal.veil,
    transparent: true,
    opacity: variant === 'gorgeMistRibbon' ? 0.42 : 0.30,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const coreGroup = new THREE.Group();
  coreGroup.name = 'CloudCoreLayer';
  const veilGroup = new THREE.Group();
  veilGroup.name = 'CloudMistVeilLayer';
  group.add(coreGroup, veilGroup);

  const addLobe = (x, y, z, rx, ry, rz, flatBottom = 0.48, subSeed = 0) => {
    const geo = buildCloudLobeGeo(rx, ry, rz, seed + subSeed, flatBottom, topCol, botCol);
    const m = new THREE.Mesh(geo, solidMat);
    m.position.set(x, y, z);
    m.rotation.y = rand() * Math.PI * 2;
    coreGroup.add(m);
  };

  const addVeil = (x, y, z, w, h, rotX = -Math.PI * 0.5, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), veilMat);
    m.position.set(x, y, z);
    m.rotation.set(rotX, rotY, rand() * Math.PI * 2);
    veilGroup.add(m);
  };

  if (variant === 'valleyBank') {
    // Широкое облачное море долины (12 перекрывающихся пологих кучевых гряд + мягкие вуали)
    const count = 12;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const ang = t * Math.PI * 2 + (rand() - 0.5) * 0.4;
      const dist = i < 3 ? rand() * 4.5 : 5.5 + rand() * 8.5;
      const cx = Math.cos(ang) * dist * 1.25;
      const cz = Math.sin(ang) * dist * 0.85;
      const rx = (i < 3 ? 6.5 : 4.2) + rand() * 3.2;
      const ry = (i < 3 ? 2.8 : 1.7) + rand() * 1.3;
      const rz = rx * (0.72 + rand() * 0.35);
      addLobe(cx, (rand() - 0.3) * 1.1, cz, rx, ry, rz, 0.62, i * 17);
    }
    // Мягкие стелющиеся туманные слои по краям облачного моря
    for (let v = 0; v < 8; v++) {
      const a = (v / 8) * Math.PI * 2 + rand() * 0.4;
      const r = 6.0 + rand() * 9.0;
      addVeil(Math.cos(a) * r * 1.2, -0.4 + rand() * 1.8, Math.sin(a) * r * 0.85, 14 + rand() * 10, 12 + rand() * 8, -Math.PI * 0.5 + (rand() - 0.5) * 0.2);
    }
  } else if (variant === 'cumulusCluster') {
    // Пышное кучевое облако: плоская конвективная база + 3 яруса куполов
    addLobe(0, 0.2, 0, 6.2, 3.6, 4.8, 0.72, 1);
    addLobe(-4.6, -0.2, 0.8, 4.4, 2.8, 3.8, 0.72, 11);
    addLobe(4.8, -0.3, -0.6, 4.6, 2.7, 3.9, 0.72, 23);
    addLobe(-1.2, 2.3, -0.4, 4.2, 3.5, 3.6, 0.45, 37); // высокий центральный купол
    addLobe(2.4, 1.8, 0.9, 3.2, 2.6, 2.9, 0.45, 51);
    addLobe(-3.2, 1.2, -1.6, 3.0, 2.2, 2.8, 0.55, 67);
    addLobe(0.8, -0.4, 3.0, 3.6, 1.9, 2.6, 0.75, 83);
    // Мягкий ореол у основания
    for (let v = 0; v < 5; v++) {
      addVeil((rand() - 0.5) * 12, -0.5 + rand() * 2.2, (rand() - 0.5) * 8, 11 + rand() * 6, 9 + rand() * 5, -Math.PI * 0.45);
    }
  } else if (variant === 'gorgeMistRibbon') {
    // Длинная полупрозрачная лента горного тумана вдоль серпантина (28 м)
    const segs = 9;
    for (let i = 0; i < segs; i++) {
      const u = i / (segs - 1) - 0.5;
      const x = u * 24.0;
      const z = Math.sin(u * Math.PI * 1.8 + seed) * 2.2;
      const env = Math.sin((i + 0.5) / segs * Math.PI);
      addLobe(x, (rand() - 0.5) * 0.6, z, 3.4 + env * 2.2, 0.9 + env * 0.8, 2.2 + env * 1.4, 0.55, i * 19);
      addVeil(x, 0.2 + (rand() - 0.5) * 0.8, z, 8.5 + env * 4.0, 6.5 + env * 3.0, -Math.PI * 0.42 + (rand() - 0.5) * 0.25);
      // Наклонная вертикальная дымка, читаемая сбоку с дороги
      addVeil(x, 0.4, z + (rand() - 0.5) * 1.2, 7.5 + env * 3.5, 3.8 + env * 1.8, (rand() - 0.5) * 0.25, (rand() - 0.5) * 0.4);
    }
  } else {
    // summitBanner: «облачный флаг», срывающийся по ветру с вершины пика (+X)
    addLobe(-7.5, 0.6, 0, 4.2, 2.8, 3.6, 0.42, 3);
    addLobe(-4.0, 0.9, 0.4, 3.8, 2.4, 3.2, 0.45, 17);
    addLobe(-0.2, 0.7, -0.3, 3.6, 1.9, 2.6, 0.52, 31);
    addLobe(3.8, 0.4, 0.5, 3.2, 1.4, 2.0, 0.58, 47);
    addLobe(7.6, 0.1, -0.2, 2.6, 0.95, 1.4, 0.62, 61);
    // Вытянутый тающий хвост из мягких вуалей
    for (let v = 0; v < 7; v++) {
      const vx = -5.0 + v * 3.1;
      const taper = 1.0 - v * 0.10;
      addVeil(vx, 0.3 + (rand() - 0.5) * 0.6, (rand() - 0.5) * 1.4, 8.5 * taper, 4.8 * taper, (rand() - 0.5) * 0.3, (rand() - 0.5) * 0.2);
      addVeil(vx + 1.2, 0.1, (rand() - 0.5) * 1.6, 9.0 * taper, 5.2 * taper, -Math.PI * 0.48);
    }
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 20,
    name: 'ValleyCloudMesh',
    variant,
    seed,
    mood,
    driftPhase: (seed % 89) * 0.27,
    baseY: 0,
    coreGroup,
    veilGroup,
    dimensions: VALLEY_CLOUD_VARIANTS[variant] || VALLEY_CLOUD_VARIANTS.valleyBank
  };

  return group;
}

/**
 * Плавный дрейф и «дыхание» облачного слоя в альпийской долине
 */
export function updateValleyCloudDrift(cloudObj, time, speed = 1.0) {
  if (!cloudObj || !cloudObj.userData) return;
  const ph = cloudObj.userData.driftPhase || 0;
  const core = cloudObj.userData.coreGroup;
  const veil = cloudObj.userData.veilGroup;
  if (core) {
    core.position.y = Math.sin(time * 0.55 * speed + ph) * 0.35;
    core.position.x = Math.sin(time * 0.22 * speed + ph * 0.7) * 0.9;
  }
  if (veil) {
    veil.position.x = Math.sin(time * 0.34 * speed + ph + 1.1) * 1.6;
    veil.position.y = Math.cos(time * 0.48 * speed + ph) * 0.28;
  }
}
