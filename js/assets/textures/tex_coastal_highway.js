/**
 * NEON RALLY 3D — Процедурные текстуры Биома #3 (Coastal Highway)
 *
 * Экспорты:
 *   - createCoastalCliffTextures(size, seed)   — тёплый прибрежный известняк / песчаник с выветриванием и трещинами
 *   - createCoastalGrassCapTexture(size, seed) — солнечный прибрежный дёрн для верхних террас утёсов
 *   - createCoastalAsphaltTextures(size, seed) — тёплый прибрежный асфальт с жёлтой двойной осевой
 *   - createOceanWaterTexture(size, seed)      — бирюзово-кобальтовая морская рябь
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

export function createCoastalCliffTextures(size = 512, seed = 301) {
  const rand = mulberry32(seed);
  const aCan = document.createElement('canvas'); aCan.width = aCan.height = size;
  const aCtx = aCan.getContext('2d');
  const bCan = document.createElement('canvas'); bCan.width = bCan.height = size;
  const bCtx = bCan.getContext('2d');

  // Светло-тёплая известняково-песчаниковая база (без провала в темноту при vertexColors)
  aCtx.fillStyle = '#c8beae';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);

  // Горизонтально-наклонная слоистость прибрежных осадочных пород
  for (let i = 0; i < 46; i++) {
    const y0 = rand() * size;
    const h = 8 + rand() * 28;
    const slope = (rand() - 0.5) * 0.14;
    const tone = rand();
    const col = tone < 0.34
      ? `rgba(146, 128, 102, ${0.22 + rand() * 0.20})`
      : tone < 0.68
      ? `rgba(232, 224, 206, ${0.20 + rand() * 0.22})`
      : `rgba(116, 118, 122, ${0.18 + rand() * 0.18})`;

    for (const dy of [-size, 0, size]) {
      aCtx.fillStyle = col;
      aCtx.beginPath();
      aCtx.moveTo(-10, y0 + dy);
      aCtx.lineTo(size + 10, y0 + dy + size * slope);
      aCtx.lineTo(size + 10, y0 + dy + size * slope + h);
      aCtx.lineTo(-10, y0 + dy + h);
      aCtx.closePath();
      aCtx.fill();

      bCtx.fillStyle = tone < 0.34 ? 'rgba(54,54,54,0.24)' : 'rgba(206,206,206,0.22)';
      bCtx.beginPath();
      bCtx.moveTo(-10, y0 + dy);
      bCtx.lineTo(size + 10, y0 + dy + size * slope);
      bCtx.lineTo(size + 10, y0 + dy + size * slope + h);
      bCtx.lineTo(-10, y0 + dy + h);
      bCtx.closePath();
      bCtx.fill();
    }
  }

  // Трещины выветривания + светлая известковая фаска
  for (let i = 0; i < 58; i++) {
    let cx = rand() * size, cy = rand() * size;
    const ang0 = (rand() < 0.55 ? Math.PI * 0.5 : 0.12) + (rand() - 0.5) * 0.8;
    const steps = 6 + Math.floor(rand() * 10);
    const pts = [[cx, cy]];
    for (let s = 0; s < steps; s++) {
      const a = ang0 + (rand() - 0.5) * 0.65;
      const len = 8 + rand() * 18;
      cx += Math.cos(a) * len;
      cy += Math.sin(a) * len;
      pts.push([cx, cy]);
    }
    aCtx.strokeStyle = 'rgba(246, 242, 232, 0.32)';
    aCtx.lineWidth = 1.4;
    aCtx.beginPath();
    pts.forEach(([px, py], idx) => idx === 0 ? aCtx.moveTo(px + 1.3, py - 1.3) : aCtx.lineTo(px + 1.3, py - 1.3));
    aCtx.stroke();

    aCtx.strokeStyle = `rgba(68, 60, 50, ${0.42 + rand() * 0.24})`;
    aCtx.lineWidth = 1.1 + rand() * 1.8;
    bCtx.strokeStyle = 'rgba(20, 20, 20, 0.88)';
    bCtx.lineWidth = 2.2;
    aCtx.beginPath(); bCtx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) { aCtx.moveTo(px, py); bCtx.moveTo(px, py); }
      else { aCtx.lineTo(px, py); bCtx.lineTo(px, py); }
    });
    aCtx.stroke(); bCtx.stroke();
  }

  // Мелкая песчаниковая зернистость
  for (let i = 0; i < 4800; i++) {
    const x = rand() * size, y = rand() * size, r = 0.8 + rand() * 2.0;
    aCtx.fillStyle = rand() > 0.5 ? 'rgba(248,242,230,0.18)' : 'rgba(72,62,50,0.18)';
    aCtx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(aCan);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bCan);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

export function createCoastalGrassCapTexture(size = 256, seed = 313) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#6f8e48';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size, y = rand() * size, r = 8 + rand() * 26, t = rand();
    const col = t < 0.42 ? 'rgba(92, 128, 54, 0.42)'
      : t < 0.78 ? 'rgba(154, 152, 82, 0.38)'
      : 'rgba(138, 124, 96, 0.28)';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(110, 140, 72, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 2000; i++) {
    const x = rand() * size, y = rand() * size, s = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(186, 198, 108, 0.28)' : 'rgba(54, 78, 36, 0.26)';
    ctx.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createCoastalAsphaltTextures(size = 512, seed = 327) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#3b4047';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 7000; i++) {
    const g = 46 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${g + 2},${g + 2},${g})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }

  // Лёгкая прибрежная пыль/песок у кромок дороги
  const edgeL = ctx.createLinearGradient(0, 0, 56, 0);
  edgeL.addColorStop(0, 'rgba(196, 178, 148, 0.34)');
  edgeL.addColorStop(1, 'rgba(196, 178, 148, 0)');
  ctx.fillStyle = edgeL; ctx.fillRect(0, 0, 56, size);

  const edgeR = ctx.createLinearGradient(size, 0, size - 56, 0);
  edgeR.addColorStop(0, 'rgba(196, 178, 148, 0.34)');
  edgeR.addColorStop(1, 'rgba(196, 178, 148, 0)');
  ctx.fillStyle = edgeR; ctx.fillRect(size - 56, 0, 56, size);

  // Белые краевые линии и тёплая жёлтая двойная осевая (Pacific Coast / Mediterranean highway)
  ctx.fillStyle = '#ebeef2';
  ctx.fillRect(28, 0, 8, size);
  ctx.fillRect(size - 36, 0, 8, size);

  ctx.fillStyle = '#f2be38';
  ctx.fillRect(size * 0.5 - 10, 0, 6, size);
  ctx.fillRect(size * 0.5 + 4, 0, 6, size);

  const map = new THREE.CanvasTexture(can);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return { map };
}

export function createOceanWaterTexture(size = 512, seed = 341) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#156c8c';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 95; i++) {
    const x = rand() * size, y = rand() * size;
    const w = 28 + rand() * 90, h = 4 + rand() * 14;
    const g = ctx.createRadialGradient(x, y, 2, x, y, w * 0.5);
    g.addColorStop(0, rand() > 0.45 ? 'rgba(64, 182, 206, 0.24)' : 'rgba(12, 66, 98, 0.28)');
    g.addColorStop(1, 'rgba(21, 108, 140, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
