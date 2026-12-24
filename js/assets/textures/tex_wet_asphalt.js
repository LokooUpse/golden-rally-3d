/**
 * NEON RALLY 3D — Процедурные PBR-текстуры Биома #2: Alpine / Forest Mountain Pass
 *
 * Генерирует:
 *   1. createWetAsphaltRoadTextures()  — мокрый горный асфальт (albedo + bump + roughnessMap
 *      с глянцевыми лужами, потёртой белой/жёлтой разметкой и накатанными колеями).
 *   2. createAlpineBarkTexture()       — трещиноватая кора альпийской ели/сосны.
 *   3. createAlpineForestFloorTexture()— влажный горный мох, трава и опавшая хвоя.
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
 * Мокрый асфальт альпийского серпантина (512x512, тайлится вдоль дороги)
 */
export function createWetAsphaltRoadTextures(size = 512, seed = 202) {
  const rand = mulberry32(seed);

  const aCan = document.createElement('canvas'); aCan.width = aCan.height = size;
  const aCtx = aCan.getContext('2d');

  const bCan = document.createElement('canvas'); bCan.width = bCan.height = size;
  const bCtx = bCan.getContext('2d');

  const rCan = document.createElement('canvas'); rCan.width = rCan.height = size;
  const rCtx = rCan.getContext('2d');

  // Влажная тёмно-графитовая база асфальта
  aCtx.fillStyle = '#2d3138';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  // Базовая шероховатость ~0.72 (#b8)
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, size, size);

  // Минеральное зерно асфальта
  for (let i = 0; i < 9000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1 + rand() * 1.8;
    const v = 34 + Math.floor(rand() * 34);
    aCtx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    aCtx.fillRect(x, y, s, s);
    const bv = 82 + Math.floor(rand() * 92);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, s, s);
  }

  // Накатанные влажные колеи от шин (темнее и чуть более глянцевые)
  for (const trackX of [size * 0.28, size * 0.72]) {
    const gA = aCtx.createLinearGradient(trackX - 58, 0, trackX + 58, 0);
    gA.addColorStop(0, 'rgba(18,22,28,0)');
    gA.addColorStop(0.5, 'rgba(18,22,28,0.42)');
    gA.addColorStop(1, 'rgba(18,22,28,0)');
    aCtx.fillStyle = gA;
    aCtx.fillRect(trackX - 58, 0, 116, size);

    const gR = rCtx.createLinearGradient(trackX - 58, 0, trackX + 58, 0);
    gR.addColorStop(0, 'rgba(65,65,65,0)');
    gR.addColorStop(0.5, 'rgba(65,65,65,0.65)');
    gR.addColorStop(1, 'rgba(65,65,65,0)');
    rCtx.fillStyle = gR;
    rCtx.fillRect(trackX - 58, 0, 116, size);
  }

  // Глянцевые дождевые лужи (тёмные в albedo, зеркально-гладкие в roughnessMap)
  for (let i = 0; i < 16; i++) {
    const px = size * (0.12 + rand() * 0.76);
    const py = rand() * size;
    const rx = 22 + rand() * 48;
    const ry = 36 + rand() * 82;

    const gP = aCtx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    gP.addColorStop(0, 'rgba(14, 18, 24, 0.52)');
    gP.addColorStop(1, 'rgba(14, 18, 24, 0)');
    aCtx.fillStyle = gP;
    aCtx.beginPath();
    aCtx.ellipse(px, py, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    aCtx.fill();

    const gPR = rCtx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    gPR.addColorStop(0, 'rgba(24, 24, 24, 0.92)');
    gPR.addColorStop(0.7, 'rgba(38, 38, 38, 0.72)');
    gPR.addColorStop(1, 'rgba(180, 180, 180, 0)');
    rCtx.fillStyle = gPR;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Тонкие трещины асфальта
  for (let i = 0; i < 14; i++) {
    let cx = rand() * size;
    let cy = rand() * size;
    aCtx.strokeStyle = 'rgba(12, 14, 18, 0.55)';
    aCtx.lineWidth = 1.2;
    bCtx.strokeStyle = 'rgba(24, 24, 24, 0.85)';
    bCtx.lineWidth = 1.6;
    aCtx.beginPath(); bCtx.beginPath();
    aCtx.moveTo(cx, cy); bCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) {
      cx += (rand() - 0.5) * 20;
      cy += 10 + rand() * 24;
      aCtx.lineTo(cx, cy); bCtx.lineTo(cx, cy);
    }
    aCtx.stroke(); bCtx.stroke();
  }

  // Белые краевые линии обочины (с лёгкой потёртостью)
  aCtx.fillStyle = 'rgba(232, 236, 242, 0.82)';
  aCtx.fillRect(size * 0.055, 0, 10, size);
  aCtx.fillRect(size * 0.945 - 10, 0, 10, size);

  // Осевая пунктирная линия горного шоссе
  aCtx.fillStyle = 'rgba(242, 206, 84, 0.86)';
  for (let y = 18; y < size; y += 128) {
    aCtx.fillRect(size * 0.5 - 5, y, 10, 74);
  }

  // Припылённо-грязная кромка у самого края асфальта
  for (const ex of [0, size - 24]) {
    const g = aCtx.createLinearGradient(ex, 0, ex + 24, 0);
    g.addColorStop(0, ex === 0 ? 'rgba(84, 78, 62, 0.65)' : 'rgba(84, 78, 62, 0)');
    g.addColorStop(1, ex === 0 ? 'rgba(84, 78, 62, 0)' : 'rgba(84, 78, 62, 0.65)');
    aCtx.fillStyle = g;
    aCtx.fillRect(ex, 0, 24, size);
  }

  const map = new THREE.CanvasTexture(aCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(rCan);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 4;

  return { map, bumpMap, roughnessMap };
}

/**
 * Кора альпийской ели и сосны (256x256)
 */
export function createAlpineBarkTexture(size = 256, seed = 88) {
  const rand = mulberry32(seed);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#5c4030';
  ctx.fillRect(0, 0, size, size);

  // Вертикальные пластины коры
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 4 + rand() * 14;
    const h = 24 + rand() * 68;
    const pick = rand();
    ctx.fillStyle = pick > 0.65 ? '#75533e' : pick > 0.3 ? '#4a3225' : '#352218';
    ctx.fillRect(x, y, w, h);
  }

  // Глубокие вертикальные трещины
  ctx.strokeStyle = 'rgba(24, 14, 10, 0.72)';
  for (let i = 0; i < 34; i++) {
    let cx = rand() * size;
    ctx.lineWidth = 1.2 + rand() * 2.0;
    ctx.beginPath();
    ctx.moveTo(cx, 0);
    for (let y = 0; y <= size; y += 24) {
      cx += (rand() - 0.5) * 6;
      ctx.lineTo(cx, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Влажный альпийский луг / лесная подстилка (мох, трава, опавшая хвоя)
 */
export function createAlpineForestFloorTexture(size = 512, seed = 99) {
  const rand = mulberry32(seed);
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#3f5732';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const x = rand() * size, y = rand() * size, r = 22 + rand() * 64;
    const pick = rand();
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    const col = pick > 0.62 ? 'rgba(92, 118, 58, 0.32)' : pick > 0.3 ? 'rgba(54, 72, 38, 0.34)' : 'rgba(82, 64, 44, 0.28)';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(60, 80, 44, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }

  for (let i = 0; i < 5500; i++) {
    const x = rand() * size, y = rand() * size, r = 1 + rand() * 2.6, p = rand();
    ctx.fillStyle = p > 0.66 ? '#678442' : p > 0.33 ? '#354a28' : '#5e4b34';
    ctx.fillRect(x, y, r, r);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
