/**
 * NEON RALLY 3D — Процедурные PBR-текстуры Биома #1: Red Rock Canyon (v2)
 *
 * Генерирует:
 *   1. createRedRockStrataTextures()   — естественный слоистый красный песчаник (Юта/Аризона)
 *      с мягкими переходами пластов, вертикальными подтёками пустынного загара (desert varnish)
 *      и трещинами выветривания.
 *   2. createRedRockCaprockTextures()  — выгоревшее растрескавшееся песчаниковое плато
 *      для плоских вершин столовых гор и валунов осыпи (без параллельных полос).
 *   3. createCanyonGravelRoadTextures() — гравийно-грунтовая раллийная трасса с колеями,
 *      рыхлой пылью и мелкой галькой.
 */

import * as THREE from 'three';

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
 * Слоистый красный песчаник Red Rock Canyon (512x512, бесшовный тайлинг)
 * Сбалансированный природный контраст + вертикальные потёки пустынного загара.
 */
export function createRedRockStrataTextures(size = 512, seed = 42) {
  const rand = mulberry32(seed);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // Тёплая базовая заливка навахского песчаника
  aCtx.fillStyle = '#b45434';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Сближенная природная палитра (терракота, охра, ржавчина — без «зебры»)
  const strataPalette = [
    '#bc5c39', '#a9492c', '#c76c44', '#9a4026',
    '#ce7a4f', '#b04e30', '#c0613c', '#8e3821',
    '#b85836', '#c56b43'
  ];

  // Горизонтальные осадочные слои с мягкими градиентными границами
  let y = 0;
  while (y < size) {
    const bandH = 12 + Math.floor(rand() * 34);
    const colA = strataPalette[Math.floor(rand() * strataPalette.length)];
    const colB = strataPalette[Math.floor(rand() * strataPalette.length)];
    const bumpVal = 102 + Math.floor(rand() * 64);
    const waveAmp = 1.2 + rand() * 3.2;
    const waveFreq = (1 + Math.floor(rand() * 2)) * Math.PI * 2 / size;
    const phase = rand() * Math.PI * 2;

    const grad = aCtx.createLinearGradient(0, y, 0, y + bandH + 6);
    grad.addColorStop(0, colA);
    grad.addColorStop(0.55, colB);
    grad.addColorStop(1, colA);

    aCtx.fillStyle = grad;
    bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;

    aCtx.beginPath();
    bCtx.beginPath();
    aCtx.moveTo(0, y);
    bCtx.moveTo(0, y);
    for (let x = 0; x <= size; x += 16) {
      const dy = Math.sin(x * waveFreq + phase) * waveAmp;
      aCtx.lineTo(x, y + dy);
      bCtx.lineTo(x, y + dy);
    }
    aCtx.lineTo(size, y + bandH + 6);
    aCtx.lineTo(0, y + bandH + 6);
    aCtx.closePath();
    aCtx.fill();

    bCtx.lineTo(size, y + bandH + 6);
    bCtx.lineTo(0, y + bandH + 6);
    bCtx.closePath();
    bCtx.fill();

    // Тонкий естественный эрозионный шов на границе твёрдого пласта
    if (rand() > 0.45) {
      aCtx.strokeStyle = 'rgba(68, 24, 14, 0.28)';
      aCtx.lineWidth = 1 + rand() * 1.4;
      bCtx.strokeStyle = 'rgba(32, 32, 32, 0.72)';
      bCtx.lineWidth = 1.8;
      aCtx.beginPath();
      bCtx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const dy = Math.sin(x * waveFreq + phase) * waveAmp;
        if (x === 0) { aCtx.moveTo(x, y + dy); bCtx.moveTo(x, y + dy); }
        else { aCtx.lineTo(x, y + dy); bCtx.lineTo(x, y + dy); }
      }
      aCtx.stroke();
      bCtx.stroke();
    }
    y += bandH;
  }

  // Вертикальные потёки пустынного загара (desert varnish — тёмные минеральные полосы)
  for (let i = 0; i < 28; i++) {
    const vx = rand() * size;
    const vw = 8 + rand() * 26;
    const vh = size * (0.35 + rand() * 0.65);
    const vy = rand() * (size - vh * 0.5);
    const g = aCtx.createLinearGradient(vx, vy, vx, vy + vh);
    g.addColorStop(0, 'rgba(54, 22, 14, 0.0)');
    g.addColorStop(0.25, `rgba(54, 22, 14, ${(0.08 + rand() * 0.14).toFixed(2)})`);
    g.addColorStop(0.8, `rgba(48, 18, 12, ${(0.05 + rand() * 0.10).toFixed(2)})`);
    g.addColorStop(1, 'rgba(48, 18, 12, 0.0)');
    aCtx.fillStyle = g;
    aCtx.fillRect(vx - vw * 0.5, vy, vw, vh);
  }

  // Вертикальные трещины скола породы
  for (let i = 0; i < 48; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    const steps = 6 + Math.floor(rand() * 14);
    aCtx.strokeStyle = 'rgba(52, 18, 10, 0.34)';
    aCtx.lineWidth = 1 + rand() * 1.4;
    bCtx.strokeStyle = 'rgba(18, 18, 18, 0.82)';
    bCtx.lineWidth = 1.6 + rand() * 1.6;
    aCtx.beginPath();
    bCtx.beginPath();
    aCtx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      cx += (rand() - 0.5) * 11;
      cy += 7 + rand() * 13;
      aCtx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    aCtx.stroke();
    bCtx.stroke();
  }

  // Пятна выветривания и мелкозернистый песчаник
  for (let i = 0; i < 4200; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 0.8 + rand() * 2.4;
    const light = rand() > 0.52;
    aCtx.fillStyle = light ? 'rgba(232, 168, 118, 0.13)' : 'rgba(60, 22, 12, 0.15)';
    aCtx.fillRect(px, py, r, r);
    bCtx.fillStyle = light ? 'rgba(218,218,218,0.22)' : 'rgba(38,38,38,0.25)';
    bCtx.fillRect(px, py, r, r);
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/**
 * Текстура выгоревшего растрескавшегося плато и валунов (caprock — без полос)
 */
export function createRedRockCaprockTextures(size = 512, seed = 64) {
  const rand = mulberry32(seed);

  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bCtx = b.getContext('2d');

  // Пыльная тёплая терракота-охра
  ctx.fillStyle = '#c47147';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, size, size);

  // Мягкие природные пятна пыли и выветренного камня
  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 76;
    const warm = rand() > 0.45;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, warm ? 'rgba(216, 146, 96, 0.24)' : 'rgba(138, 60, 34, 0.22)');
    g.addColorStop(1, 'rgba(180, 95, 58, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bg = bCtx.createRadialGradient(x, y, 2, x, y, r);
    const bv = warm ? 155 : 95;
    bg.addColorStop(0, `rgba(${bv},${bv},${bv},0.28)`);
    bg.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bg;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Трещины выветривания на поверхности камня
  for (let i = 0; i < 38; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    const ang0 = rand() * Math.PI * 2;
    const steps = 5 + Math.floor(rand() * 9);
    ctx.strokeStyle = 'rgba(72, 28, 16, 0.30)';
    ctx.lineWidth = 1 + rand() * 1.3;
    bCtx.strokeStyle = 'rgba(22, 22, 22, 0.78)';
    bCtx.lineWidth = 1.6;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < steps; s++) {
      const a = ang0 + (rand() - 0.5) * 1.1;
      const len = 10 + rand() * 20;
      cx += Math.cos(a) * len;
      cy += Math.sin(a) * len;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  // Каменное зерно и мелкий щебень
  for (let i = 0; i < 4500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 2.2;
    const light = rand() > 0.5;
    ctx.fillStyle = light ? 'rgba(236, 180, 128, 0.16)' : 'rgba(78, 32, 18, 0.16)';
    ctx.fillRect(x, y, r, r);
    bCtx.fillStyle = light ? 'rgba(215,215,215,0.24)' : 'rgba(42,42,42,0.24)';
    bCtx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  return { map, bumpMap };
}

/**
 * Раллийная гравийно-грунтовая дорога каньона (512x512, тайлится вдоль полотна)
 */
export function createCanyonGravelRoadTextures(size = 1024, seed = 108) {
  const rand = mulberry32(seed);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = b.height = size;
  const bCtx = b.getContext('2d');

  const r = document.createElement('canvas');
  r.width = r.height = size;
  const rCtx = r.getContext('2d');

  // Rich warm sunlit terracotta-ochre gravel base
  ctx.fillStyle = '#dc9356';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e2e2e2'; // matte sandy gravel base
  rCtx.fillRect(0, 0, size, size);

  // Soft loose terracotta-orange gravel shoulders along left & right edges
  for (const [x0, x1] of [[0, size * 0.16], [size * 0.84, size]]) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    if (x0 === 0) {
      g.addColorStop(0, '#be6735');
      g.addColorStop(1, 'rgba(190, 103, 53, 0)');
    } else {
      g.addColorStop(0, 'rgba(190, 103, 53, 0)');
      g.addColorStop(1, '#be6735');
    }
    ctx.fillStyle = g;
    ctx.fillRect(x0, 0, x1 - x0, size);
    rCtx.fillStyle = '#f5f5f5';
    rCtx.fillRect(x0, 0, x1 - x0, size);
  }

  // Sunlit golden sandy center crown
  const crownG = ctx.createLinearGradient(size * 0.36, 0, size * 0.64, 0);
  crownG.addColorStop(0, 'rgba(244, 192, 128, 0)');
  crownG.addColorStop(0.5, 'rgba(246, 198, 136, 0.78)');
  crownG.addColorStop(1, 'rgba(244, 192, 128, 0)');
  ctx.fillStyle = crownG;
  ctx.fillRect(size * 0.36, 0, size * 0.28, size);

  // Sculpted rally tire ruts (albedo groove + bump depression + slightly glossier compacted clay sheen!)
  for (const trackX of [size * 0.28, size * 0.72]) {
    const rw = size * 0.12;
    const g = ctx.createLinearGradient(trackX - rw, 0, trackX + rw, 0);
    g.addColorStop(0, 'rgba(176, 98, 46, 0)');
    g.addColorStop(0.5, 'rgba(154, 78, 34, 0.74)');
    g.addColorStop(1, 'rgba(176, 98, 46, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(trackX - rw, 0, rw * 2, size);

    // Subtle sunlit ridge along rut edges
    const bg = bCtx.createLinearGradient(trackX - rw, 0, trackX + rw, 0);
    bg.addColorStop(0, 'rgba(185,185,185,0.45)');
    bg.addColorStop(0.5, 'rgba(58,58,58,0.80)');
    bg.addColorStop(1, 'rgba(185,185,185,0.45)');
    bCtx.fillStyle = bg;
    bCtx.fillRect(trackX - rw, 0, rw * 2, size);

    // Compacted tire tracks catch subtle warm sun specular sheen!
    const rg = rCtx.createLinearGradient(trackX - rw, 0, trackX + rw, 0);
    rg.addColorStop(0, 'rgba(226,226,226,0)');
    rg.addColorStop(0.5, 'rgba(155,155,155,0.85)');
    rg.addColorStop(1, 'rgba(226,226,226,0)');
    rCtx.fillStyle = rg;
    rCtx.fillRect(trackX - rw, 0, rw * 2, size);
  }

  // Fine longitudinal tire grooves & swept dust streaks for crisp high-speed motion feel
  for (let i = 0; i < 140; i++) {
    const sx = rand() * size;
    const sy = rand() * size;
    const sw = 2 + rand() * 6;
    const sh = 45 + rand() * 140;
    const bright = rand() > 0.48;
    ctx.fillStyle = bright ? 'rgba(250, 210, 152, 0.22)' : 'rgba(156, 84, 40, 0.18)';
    ctx.fillRect(sx, sy, sw, sh);
    bCtx.fillStyle = bright ? 'rgba(175,175,175,0.28)' : 'rgba(85,85,85,0.28)';
    bCtx.fillRect(sx, sy, sw, sh);
  }

  // Subtle horizontal rally washboard ripples in bumpMap for tactile gravel depth
  for (let y = 0; y < size; y += 24) {
    bCtx.fillStyle = (y % 48 === 0) ? 'rgba(165,165,165,0.14)' : 'rgba(95,95,95,0.14)';
    bCtx.fillRect(0, y, size, 10);
  }

  // Hand-painted rounded cartoon gravel pebbles with highlight + bump relief!
  for (let i = 0; i < 480; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 2.6 + rand() * 6.0;
    const ry = 1.8 + rand() * 4.2;
    const bright = rand() > 0.44;
    ctx.fillStyle = bright ? 'rgba(248, 206, 148, 0.36)' : 'rgba(148, 78, 38, 0.28)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rand() * 0.5, 0, Math.PI * 2);
    ctx.fill();
    bCtx.fillStyle = bright ? 'rgba(235,235,235,0.55)' : 'rgba(65,65,65,0.45)';
    bCtx.beginPath();
    bCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(r);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return { map, bumpMap, roughnessMap };
}
