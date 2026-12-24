/**
 * NEON RALLY 3D — Модель №17: AlpineMountainRock v2.1 (Альпийские гранитные скалы, утёсы и снежные пики)
 *
 * Биом #2 (Alpine / Forest Mountain Pass).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Архитектура:
 *   - 4 модульных варианта рубленого альпийского гранита:
 *     'graniteCliffWall'   — отвесная рубленая гранитная стена серпантина с диагональными слоями и полками
 *     'snowPeak'           — массивный зубчатый альпийский пик с естественной снежной шапкой и рёбрами
 *     'mossyOutcrop'       — угловатый придорожный гранитный утёс со ступенчатыми мшистыми полками
 *     'graniteBoulderPile' — группа остроугольных колотых гранитных глыб и щебня у обочины
 */

import * as THREE from 'three';

export const ALPINE_ROCK_VARIANTS = {
  graniteCliffWall:   { width: 16.0, depth: 10.0, height: 13.5 },
  snowPeak:           { width: 25.0, depth: 19.0, height: 22.0 },
  mossyOutcrop:       { width: 6.8,  depth: 4.6,  height: 3.8 },
  graniteBoulderPile: { width: 5.6,  depth: 4.5,  height: 2.0 }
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

function fbmRock(x, y, z, seed) {
  const s = seed * 0.137;
  return (
    Math.sin(x * 0.62 + z * 0.48 + s) * 0.44 +
    Math.cos(x * 1.35 - y * 0.92 + z * 1.18 + s * 1.7) * 0.28 +
    Math.sin(x * 2.7 + y * 2.1 - z * 2.3 + s * 2.3) * 0.18 +
    Math.cos(x * 5.2 - z * 4.7 + y * 2.6 + s * 3.1) * 0.10
  );
}

function ridgedRock(x, y, z, seed) {
  const s = seed * 0.213;
  const n1 = 1.0 - Math.abs(Math.sin(x * 0.78 + z * 0.64 + y * 0.35 + s));
  const n2 = 1.0 - Math.abs(Math.cos(x * 1.75 - y * 1.32 + z * 1.54 + s * 1.9));
  const n3 = 1.0 - Math.abs(Math.sin(x * 3.4 + y * 2.8 - z * 3.1 + s * 2.7));
  return n1 * n1 * 0.52 + n2 * n2 * 0.32 + n3 * n3 * 0.16;
}

/**
 * Процедурные PBR-текстуры альпийского гранита (светло-серая база без провала в чёрный)
 */
export function createAlpineGraniteTextures(size = 512, seed = 77) {
  const rand = mulberry32(seed);
  const aCan = document.createElement('canvas'); aCan.width = aCan.height = size;
  const aCtx = aCan.getContext('2d');
  const bCan = document.createElement('canvas'); bCan.width = bCan.height = size;
  const bCtx = bCan.getContext('2d');
  const rCan = document.createElement('canvas'); rCan.width = rCan.height = size;
  const rCtx = rCan.getContext('2d');

  // Нейтрально-светлая гранитная база, чтобы тени оставались благородно-серыми
  aCtx.fillStyle = '#aeb6bf';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#828282';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // 1. Диагональные сланцевые полосы
  for (let i = 0; i < 40; i++) {
    const y0 = rand() * size, h = 12 + rand() * 34, slope = (rand() - 0.3) * 0.30, tone = rand();
    const col = tone < 0.35 ? `rgba(74, 82, 92, ${0.18 + rand() * 0.18})`
      : tone < 0.75 ? `rgba(218, 224, 232, ${0.18 + rand() * 0.20})`
      : `rgba(146, 136, 120, ${0.14 + rand() * 0.14})`;
    for (const dy of [-size, 0, size]) {
      aCtx.fillStyle = col;
      aCtx.beginPath();
      aCtx.moveTo(-10, y0 + dy);
      aCtx.lineTo(size + 10, y0 + dy + size * slope);
      aCtx.lineTo(size + 10, y0 + dy + size * slope + h);
      aCtx.lineTo(-10, y0 + dy + h);
      aCtx.closePath(); aCtx.fill();

      bCtx.fillStyle = tone < 0.35 ? 'rgba(48,48,48,0.24)' : 'rgba(205,205,205,0.22)';
      bCtx.beginPath();
      bCtx.moveTo(-10, y0 + dy);
      bCtx.lineTo(size + 10, y0 + dy + size * slope);
      bCtx.lineTo(size + 10, y0 + dy + size * slope + h);
      bCtx.lineTo(-10, y0 + dy + h);
      bCtx.closePath(); bCtx.fill();
    }
  }

  // 2. Угловатые пятна породы
  for (let i = 0; i < 64; i++) {
    const cx = rand() * size, cy = rand() * size, rx = 18 + rand() * 54, ry = 14 + rand() * 42;
    const dark = rand() < 0.50, sides = 4 + Math.floor(rand() * 4), rot = rand() * Math.PI * 2;
    aCtx.fillStyle = dark ? `rgba(70, 78, 88, ${0.16 + rand() * 0.16})` : `rgba(228, 234, 240, ${0.15 + rand() * 0.18})`;
    bCtx.fillStyle = dark ? 'rgba(60,60,60,0.22)' : 'rgba(205,205,205,0.22)';
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (cx + ox < -80 || cx + ox > size + 80 || cy + oy < -80 || cy + oy > size + 80) continue;
        aCtx.beginPath(); bCtx.beginPath();
        for (let k = 0; k < sides; k++) {
          const a = rot + (k / sides) * Math.PI * 2;
          const px = cx + ox + Math.cos(a) * rx, py = cy + oy + Math.sin(a) * ry;
          if (k === 0) { aCtx.moveTo(px, py); bCtx.moveTo(px, py); }
          else { aCtx.lineTo(px, py); bCtx.lineTo(px, py); }
        }
        aCtx.closePath(); bCtx.closePath(); aCtx.fill(); bCtx.fill();
      }
    }
  }

  // 3. Лёгкие влажные потёки
  for (let i = 0; i < 20; i++) {
    const x = rand() * size, w = 6 + rand() * 16;
    const g = aCtx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(54, 62, 72, 0)');
    g.addColorStop(0.5, `rgba(54, 62, 72, ${0.14 + rand() * 0.14})`);
    g.addColorStop(1, 'rgba(54, 62, 72, 0)');
    aCtx.fillStyle = g; aCtx.fillRect(x, 0, w, size);
    const rg = rCtx.createLinearGradient(x, 0, x + w, 0);
    rg.addColorStop(0, 'rgba(110,110,110,0)');
    rg.addColorStop(0.5, 'rgba(95,95,95,0.5)');
    rg.addColorStop(1, 'rgba(110,110,110,0)');
    rCtx.fillStyle = rg; rCtx.fillRect(x, 0, w, size);
  }

  // 4. Трещины скола + светлая кромка-фаска
  for (let i = 0; i < 64; i++) {
    let cx = rand() * size, cy = rand() * size;
    const ang0 = (rand() < 0.55 ? Math.PI * 0.5 : 0.25) + (rand() - 0.5) * 0.9;
    const steps = 6 + Math.floor(rand() * 11), pts = [[cx, cy]];
    for (let s = 0; s < steps; s++) {
      const a = ang0 + (rand() - 0.5) * 0.72, len = 9 + rand() * 18;
      cx += Math.cos(a) * len; cy += Math.sin(a) * len; pts.push([cx, cy]);
    }
    aCtx.strokeStyle = 'rgba(240, 245, 250, 0.34)'; aCtx.lineWidth = 1.5;
    aCtx.beginPath();
    pts.forEach(([px, py], idx) => idx === 0 ? aCtx.moveTo(px + 1.4, py - 1.4) : aCtx.lineTo(px + 1.4, py - 1.4));
    aCtx.stroke();

    aCtx.strokeStyle = `rgba(38, 44, 52, ${0.46 + rand() * 0.26})`; aCtx.lineWidth = 1.1 + rand() * 1.9;
    bCtx.strokeStyle = 'rgba(16, 16, 16, 0.90)'; bCtx.lineWidth = 2.4;
    aCtx.beginPath(); bCtx.beginPath();
    pts.forEach(([px, py], idx) => {
      if (idx === 0) { aCtx.moveTo(px, py); bCtx.moveTo(px, py); }
      else { aCtx.lineTo(px, py); bCtx.lineTo(px, py); }
    });
    aCtx.stroke(); bCtx.stroke();
  }

  // 5. Кварцевые прожилки и лишайник
  for (let i = 0; i < 16; i++) {
    let cx = rand() * size, cy = rand() * size;
    aCtx.strokeStyle = 'rgba(242, 246, 252, 0.32)'; aCtx.lineWidth = 1.0;
    aCtx.beginPath(); aCtx.moveTo(cx, cy);
    for (let s = 0; s < 8; s++) { cx += (rand() - 0.5) * 26; cy += 9 + rand() * 18; aCtx.lineTo(cx, cy); }
    aCtx.stroke();
  }
  for (let i = 0; i < 32; i++) {
    const x = rand() * size, y = rand() * size, r = 5 + rand() * 14;
    const g = aCtx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(146, 164, 126, 0.28)');
    g.addColorStop(1, 'rgba(146, 164, 126, 0)');
    aCtx.fillStyle = g; aCtx.beginPath(); aCtx.arc(x, y, r, 0, Math.PI * 2); aCtx.fill();
  }

  // 6. Зерно гранита
  for (let i = 0; i < 5500; i++) {
    const x = rand() * size, y = rand() * size, r = 0.8 + rand() * 2.1, light = rand() > 0.48;
    aCtx.fillStyle = light ? 'rgba(240, 245, 250, 0.20)' : 'rgba(52, 58, 66, 0.20)';
    aCtx.fillRect(x, y, r, r);
    bCtx.fillStyle = light ? 'rgba(230,230,230,0.24)' : 'rgba(38,38,38,0.26)';
    bCtx.fillRect(x, y, r, r);
  }

  const map = new THREE.CanvasTexture(aCan);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 4;
  const bumpMap = new THREE.CanvasTexture(bCan); bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  const roughnessMap = new THREE.CanvasTexture(rCan); roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap, roughnessMap };
}

function createAlpineMossTexture(size = 256, seed = 109) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#567d40'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 160; i++) {
    const x = rand() * size, y = rand() * size, r = 6 + rand() * 22, t = rand();
    const col = t < 0.35 ? 'rgba(46,74,34,0.42)' : t < 0.72 ? 'rgba(114,154,68,0.38)' : 'rgba(136,130,92,0.22)';
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(70,100,50,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  for (let i = 0; i < 2200; i++) {
    const x = rand() * size, y = rand() * size, s = 1 + rand() * 2.2;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(156,192,94,0.28)' : 'rgba(34,56,26,0.26)';
    ctx.fillRect(x, y, s, s);
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAlpineSnowTexture(size = 256, seed = 211) {
  const rand = mulberry32(seed);
  const can = document.createElement('canvas'); can.width = can.height = size;
  const ctx = can.getContext('2d');
  ctx.fillStyle = '#f0f5fb'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 44; i++) {
    const y = rand() * size;
    ctx.strokeStyle = rand() > 0.45 ? 'rgba(186,206,228,0.32)' : 'rgba(255,255,255,0.52)';
    ctx.lineWidth = 2 + rand() * 5;
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(size * 0.33, y + (rand() - 0.5) * 18, size * 0.66, y + (rand() - 0.5) * 18, size, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(can);
  tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function splitGraniteAndCap(srcGeo, opts) {
  const {
    capThreshold = 0.54,
    capMode = 'moss',
    capMinHeight = 0.3,
    totalHeight = 10.0,
    seed = 77,
    uvScale = 0.22,
    isPeakSnow = false,
    ridgeExposureFn = null
  } = opts;

  const nonIdx = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  const pos = nonIdx.attributes.position;
  const triCount = pos.count / 3;

  const rockPos = [], rockNorm = [], rockUv = [], rockCol = [];
  const capPos  = [], capNorm  = [], capUv  = [], capCol  = [];

  // Благородный альпийский гранит (не проваливается в чёрный в тенях!)
  const cRockDark  = new THREE.Color(0x5c6773);
  const cRockMid   = new THREE.Color(0x8e99a4);
  const cRockLight = new THREE.Color(0xc4cdd6);
  const cMossDark  = new THREE.Color(0x456934);
  const cMossLush  = new THREE.Color(0x7aa852);
  const cSnowShade = new THREE.Color(0xd2e2f2);
  const cSnowPeak  = new THREE.Color(0xf9fcff);
  const tmpC = new THREE.Color();

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3, i1 = t * 3 + 1, i2 = t * 3 + 2;
    const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
    const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
    const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);
    const cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3, cz = (z0 + z1 + z2) / 3;

    const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
    const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
    let fnx = uy * vz - uz * vy, fny = uz * vx - ux * vz, fnz = ux * vy - uy * vx;
    const flen = Math.hypot(fnx, fny, fnz) || 1;
    fnx /= flen; fny /= flen; fnz /= flen;

    const nNoise = fbmRock(cx * 0.35, cy * 0.28, cz * 0.35, seed + 19);
    const hRatio = THREE.MathUtils.clamp(cy / Math.max(0.5, totalHeight), 0, 1);

    let isCap = false;
    if (capMode === 'moss') {
      isCap = cy > capMinHeight && fny > (capThreshold + nNoise * 0.14);
    } else if (capMode === 'snow') {
      if (isPeakSnow) {
        // Естественная альпийская линия снега: цельная шапка наверху + снежные кулуары вниз,
        // а крутые гранитные рёбра чуть выше прорезают кромку снега без "шахматной доски"
        const ridgeExp = ridgeExposureFn ? ridgeExposureFn(cx, cy, cz) : 0;
        const snowLine = 0.50 + nNoise * 0.10 + ridgeExp * 0.18 - Math.max(0, fny - 0.45) * 0.35;
        isCap = hRatio > snowLine || (hRatio > 0.36 && fny > 0.62);
      } else {
        isCap = cy > capMinHeight && fny > (capThreshold + nNoise * 0.14);
      }
    }

    const verts = [[x0, y0, z0], [x1, y1, z1], [x2, y2, z2]];
    const useXProj = Math.abs(fnx) > Math.abs(fnz);

    for (let k = 0; k < 3; k++) {
      const [px, py, pz] = verts[k];
      const vh = THREE.MathUtils.clamp(py / Math.max(0.5, totalHeight), 0, 1);
      const baseAO = 0.72 + 0.28 * Math.pow(vh, 0.5);
      const overhangAO = fny < -0.05 ? 0.80 : 1.0;
      const vn = fbmRock(px * 0.5, py * 0.42, pz * 0.5, seed + 53);

      if (isCap) {
        capPos.push(px, py, pz); capNorm.push(fnx, fny, fnz); capUv.push(px * 0.28, pz * 0.28);
        if (capMode === 'snow') tmpC.copy(cSnowShade).lerp(cSnowPeak, THREE.MathUtils.clamp(0.4 + fny * 0.45 + vh * 0.25, 0, 1));
        else tmpC.copy(cMossDark).lerp(cMossLush, THREE.MathUtils.clamp(0.45 + vn * 0.38 + fny * 0.22, 0, 1));
        capCol.push(tmpC.r, tmpC.g, tmpC.b);
      } else {
        rockPos.push(px, py, pz); rockNorm.push(fnx, fny, fnz);
        rockUv.push((useXProj ? pz : px) * uvScale, py * uvScale);
        const shade = THREE.MathUtils.clamp(0.32 + vh * 0.34 + vn * 0.26 + Math.max(0, fny) * 0.22, 0, 1);
        if (shade < 0.5) tmpC.copy(cRockDark).lerp(cRockMid, shade * 2);
        else tmpC.copy(cRockMid).lerp(cRockLight, (shade - 0.5) * 2);
        tmpC.multiplyScalar(baseAO * overhangAO);
        rockCol.push(tmpC.r, tmpC.g, tmpC.b);
      }
    }
  }

  const outGeo = new THREE.BufferGeometry();
  outGeo.setAttribute('position', new THREE.Float32BufferAttribute([...rockPos, ...capPos], 3));
  outGeo.setAttribute('normal', new THREE.Float32BufferAttribute([...rockNorm, ...capNorm], 3));
  outGeo.setAttribute('uv', new THREE.Float32BufferAttribute([...rockUv, ...capUv], 2));
  outGeo.setAttribute('color', new THREE.Float32BufferAttribute([...rockCol, ...capCol], 3));

  const rockVerts = rockPos.length / 3, capVerts = capPos.length / 3;
  if (rockVerts > 0) outGeo.addGroup(0, rockVerts, 0);
  if (capVerts > 0) outGeo.addGroup(rockVerts, capVerts, 1);
  return outGeo;
}

function buildChiseledGraniteBlock(opts) {
  const {
    rx = 4.0, ry = 5.0, rz = 3.2, detail = 3, seed = 77,
    cleaveCount = 7, strataTilt = 0.42, strataStrength = 0.20,
    jaggedness = 0.26, baseFlare = 0.20,
    capMode = 'moss', capThreshold = 0.52, capMinHeight = 0.35
  } = opts;

  const rand = mulberry32(seed);
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const pos = geo.attributes.position;

  const planes = [];
  for (let p = 0; p < cleaveCount; p++) {
    const theta = (p / cleaveCount) * Math.PI * 2 + (rand() - 0.5) * 0.65;
    const elev = (rand() - 0.25) * 1.15;
    const nx = Math.cos(theta) * Math.cos(elev), ny = Math.sin(elev), nz = Math.sin(theta) * Math.cos(elev);
    const len = Math.hypot(nx, ny, nz) || 1;
    planes.push({ nx: nx / len, ny: ny / len, nz: nz / len, d: 0.50 + rand() * 0.28, strength: 0.72 + rand() * 0.22 });
  }
  const topTiltX = (rand() - 0.5) * 0.52, topTiltZ = (rand() - 0.5) * 0.52;
  const tLen = Math.hypot(topTiltX, 1, topTiltZ);
  planes.push({ nx: topTiltX / tLen, ny: 1 / tLen, nz: topTiltZ / tLen, d: 0.65 + rand() * 0.14, strength: 0.84 });

  const sinT = Math.sin(strataTilt), cosT = Math.cos(strataTilt);
  let minY = Infinity;

  for (let i = 0; i < pos.count; i++) {
    let vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
    for (let p = 0; p < planes.length; p++) {
      const pl = planes[p];
      const dot = vx * pl.nx + vy * pl.ny + vz * pl.nz;
      if (dot > pl.d) {
        const excess = (dot - pl.d) * pl.strength;
        vx -= pl.nx * excess; vy -= pl.ny * excess; vz -= pl.nz * excess;
      }
    }
    const rN = ridgedRock(vx * 1.65, vy * 1.5, vz * 1.65, seed);
    const fN = fbmRock(vx * 2.1, vy * 1.9, vz * 2.1, seed + 13);
    const disp = 1.0 + (rN - 0.42) * jaggedness * 1.40 + fN * jaggedness * 0.52;
    vx *= disp; vy *= 1.0 + (rN - 0.4) * jaggedness * 0.72; vz *= disp;

    const strataCoord = (vx * sinT + vy * cosT) * 3.8;
    const step = Math.floor(strataCoord) + Math.pow(strataCoord - Math.floor(strataCoord), 2.4);
    const ledgeShift = (step - strataCoord) * strataStrength;
    vx += cosT * ledgeShift * 0.65;
    vz += sinT * ledgeShift * 0.45;

    const hNorm = THREE.MathUtils.clamp((vy + 1.0) * 0.5, 0, 1);
    const flare = 1.0 + baseFlare * Math.pow(1.0 - hNorm, 2.0);
    vx = vx * rx * flare; vz = vz * rz * flare; vy = (vy + 0.85) * 0.54 * ry;
    if (vy < minY) minY = vy;
    pos.setXYZ(i, vx, vy, vz);
  }
  for (let i = 0; i < pos.count; i++) {
    let py = pos.getY(i) - minY;
    if (py < 0.08) py = 0;
    pos.setY(i, py);
  }
  return splitGraniteAndCap(geo, { capThreshold, capMode, capMinHeight, totalHeight: ry, seed, uvScale: 0.24 });
}

/**
 * Мощный альпийский горный хребет-пик (широкие плечи, острые гребни-ареты,
 * БЕЗ игольчатой «ведьминой шляпы» и БЕЗ шахматных пятен снега).
 * Outward CCW winding verified: (a, c, b), (b, c, d).
 */
function buildAlpineMassifPeak(opts) {
  const { baseRadiusX = 9.5, baseRadiusZ = 7.8, height = 22.0, ridgeCount = 4, seed = 77, capMode = 'snow' } = opts;
  const rand = mulberry32(seed);
  const segR = 26, segH = 14;
  const ridgeAngles = [];
  for (let k = 0; k < ridgeCount; k++) {
    ridgeAngles.push({
      ang: (k / ridgeCount) * Math.PI * 2 + (rand() - 0.5) * 0.55,
      weight: 0.22 + rand() * 0.18,
      twist: (rand() - 0.5) * 0.35
    });
  }
  const leanX = (rand() - 0.5) * baseRadiusX * 0.24;
  const leanZ = (rand() - 0.5) * baseRadiusZ * 0.20;
  // Небольшой вытянутый гребень на самой вершине вместо иглы
  const crestDir = rand() * Math.PI;

  const positions = [], indices = [];
  for (let iy = 0; iy <= segH; iy++) {
    const v = iy / segH;
    // Сильный пирамидально-выпуклый горный силуэт (pow 0.86) — массивные плечи, никаких «шляп»!
    const profile = Math.pow(1.0 - v, 0.86);
    const yBase = v * height;
    const cxOff = leanX * Math.pow(v, 1.35);
    const czOff = leanZ * Math.pow(v, 1.35);

    for (let ix = 0; ix <= segR; ix++) {
      const ang = (ix / segR) * Math.PI * 2;
      let ridgeBoost = 0;
      for (let k = 0; k < ridgeAngles.length; k++) {
        const ra = ridgeAngles[k];
        const diff = Math.atan2(Math.sin(ang - (ra.ang + ra.twist * v)), Math.cos(ang - (ra.ang + ra.twist * v)));
        const sharp = Math.exp(-Math.abs(diff) * 2.6);
        if (sharp * ra.weight > ridgeBoost) ridgeBoost = sharp * ra.weight;
      }

      const crag = fbmRock(Math.cos(ang) * 2.0, v * 4.5, Math.sin(ang) * 2.0, seed);
      const rNoise = ridgedRock(Math.cos(ang) * 1.6, v * 3.6, Math.sin(ang) * 1.6, seed + 31);

      const radScale = profile * (0.82 + ridgeBoost * (1.05 - v * 0.25) + crag * 0.13 + (rNoise - 0.45) * 0.15);
      // Вершина сходится в короткий острый гребень, а не в иглу
      let px, pz;
      if (iy === segH) {
        const crestSpan = 0.35;
        const along = Math.cos(ang - crestDir);
        px = cxOff + Math.cos(crestDir) * along * crestSpan;
        pz = czOff + Math.sin(crestDir) * along * crestSpan;
      } else {
        const finalR = Math.max(0.06, radScale);
        px = cxOff + Math.cos(ang) * baseRadiusX * finalR;
        pz = czOff + Math.sin(ang) * baseRadiusZ * finalR;
      }
      const py = iy === 0 ? 0.0 : (iy === segH ? height : Math.max(0, yBase + crag * 0.55 * (1 - v) + ridgeBoost * 0.9 * (1 - v)));
      positions.push(px, py, pz);
    }
  }

  const stride = segR + 1;
  for (let iy = 0; iy < segH; iy++) {
    for (let ix = 0; ix < segR; ix++) {
      const a = iy * stride + ix, b = a + 1, c = a + stride, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const rawGeo = new THREE.BufferGeometry();
  rawGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  rawGeo.setIndex(indices);

  const ridgeExposureFn = (cx, cy, cz) => {
    const ang = Math.atan2(cz, cx), v = THREE.MathUtils.clamp(cy / height, 0, 1);
    let maxR = 0;
    for (let k = 0; k < ridgeAngles.length; k++) {
      const ra = ridgeAngles[k];
      const diff = Math.atan2(Math.sin(ang - (ra.ang + ra.twist * v)), Math.cos(ang - (ra.ang + ra.twist * v)));
      const sharp = Math.exp(-Math.abs(diff) * 3.0);
      if (sharp > maxR) maxR = sharp;
    }
    return maxR; // 1 = на гребне (снег выше), 0 = в кулуаре (снег спускается ниже)
  };

  return splitGraniteAndCap(rawGeo, {
    capThreshold: 0.54,
    capMode,
    capMinHeight: capMode === 'snow' ? height * 0.35 : 0.8,
    totalHeight: height,
    seed,
    uvScale: 0.15,
    isPeakSnow: capMode === 'snow',
    ridgeExposureFn
  });
}

export function createAlpineMountainRock(options = {}) {
  const {
    variant = 'graniteCliffWall',
    seed = 77,
    scale = 1.0,
    snowCover = 'auto',
    graniteTextures = null,
    isLegacy = false
  } = options;

  const group = new THREE.Group();
  group.name = `AlpineMountainRock_${variant}`;
  const rand = mulberry32(seed);

  const gTex = graniteTextures || createAlpineGraniteTextures(512, seed);
  const mossTex = createAlpineMossTexture(256, seed + 17);
  const snowTex = createAlpineSnowTexture(256, seed + 43);

  const useSnow = snowCover === 'always' || (snowCover === 'auto' && variant === 'snowPeak');
  const capMode = useSnow ? 'snow' : 'moss';

  const rockMat = isLegacy
    ? new THREE.MeshLambertMaterial({ map: gTex.map, vertexColors: true, flatShading: true })
    : new THREE.MeshStandardMaterial({
        map: gTex.map, bumpMap: gTex.bumpMap, bumpScale: 0.30,
        roughnessMap: gTex.roughnessMap, roughness: 0.85, metalness: 0.05,
        vertexColors: true, flatShading: true
      });

  const capMat = useSnow
    ? (isLegacy
        ? new THREE.MeshLambertMaterial({ map: snowTex, vertexColors: true, flatShading: true })
        : new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.46, metalness: 0.04, vertexColors: true, flatShading: true }))
    : (isLegacy
        ? new THREE.MeshLambertMaterial({ map: mossTex, vertexColors: true, flatShading: true })
        : new THREE.MeshStandardMaterial({ map: mossTex, roughness: 0.88, metalness: 0.02, vertexColors: true, flatShading: true }));

  const mats = [rockMat, capMat];
  const addBlock = (geo, px, py, pz, ry = 0, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mats);
    m.position.set(px, py, pz); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true; group.add(m);
  };

  if (variant === 'graniteCliffWall') {
    addBlock(buildChiseledGraniteBlock({ rx: 5.2, ry: 13.5, rz: 3.8, detail: 3, seed: seed + 1, cleaveCount: 8, strataTilt: 0.46, strataStrength: 0.24, jaggedness: 0.30, capMode, capThreshold: useSnow ? 0.56 : 0.50, capMinHeight: 1.4 }), -0.5, 0, -0.3, 0.14);
    addBlock(buildChiseledGraniteBlock({ rx: 4.1, ry: 9.2, rz: 3.3, detail: 3, seed: seed + 19, cleaveCount: 7, strataTilt: 0.42, strataStrength: 0.22, jaggedness: 0.28, capMode, capThreshold: useSnow ? 0.56 : 0.48, capMinHeight: 1.0 }), -4.9, 0, 0.8, -0.45, 0.04, -0.05);
    addBlock(buildChiseledGraniteBlock({ rx: 4.4, ry: 10.6, rz: 3.5, detail: 3, seed: seed + 37, cleaveCount: 7, strataTilt: 0.50, strataStrength: 0.25, jaggedness: 0.32, capMode, capThreshold: useSnow ? 0.56 : 0.50, capMinHeight: 1.2 }), 4.5, 0, 0.4, 0.62, -0.04, 0.06);
    addBlock(buildChiseledGraniteBlock({ rx: 3.0, ry: 4.0, rz: 2.3, detail: 2, seed: seed + 55, cleaveCount: 6, strataTilt: 0.36, strataStrength: 0.18, jaggedness: 0.24, capMode, capThreshold: 0.46, capMinHeight: 0.5 }), 1.2, 0, 2.8, 0.85);
    for (let i = 0; i < 5; i++) {
      const bx = -6.2 + i * 3.0 + (rand() - 0.5) * 0.9, bz = 2.6 + rand() * 1.4, s = 0.72 + rand() * 0.85;
      addBlock(buildChiseledGraniteBlock({ rx: s * 1.2, ry: s * 0.82, rz: s * 0.9, detail: 2, seed: seed + 90 + i * 11, cleaveCount: 6, strataStrength: 0.10, jaggedness: 0.22, baseFlare: 0.10, capMode: i % 2 === 0 ? capMode : 'none', capThreshold: 0.56, capMinHeight: 0.2 }), bx, 0, bz, rand() * Math.PI * 2);
    }
  } else if (variant === 'snowPeak') {
    addBlock(buildAlpineMassifPeak({ baseRadiusX: 10.2, baseRadiusZ: 8.6, height: 22.0, ridgeCount: 4, seed: seed + 5, capMode }), 0, 0, -0.6, 0.25);
    addBlock(buildAlpineMassifPeak({ baseRadiusX: 7.2, baseRadiusZ: 6.2, height: 15.2, ridgeCount: 3, seed: seed + 29, capMode }), -7.0, 0, 1.4, -0.7);
    addBlock(buildAlpineMassifPeak({ baseRadiusX: 6.0, baseRadiusZ: 5.4, height: 12.2, ridgeCount: 3, seed: seed + 61, capMode }), 7.0, 0, 2.0, 1.15);
    addBlock(buildChiseledGraniteBlock({ rx: 4.2, ry: 5.8, rz: 3.4, detail: 2, seed: seed + 83, cleaveCount: 7, strataTilt: 0.45, strataStrength: 0.22, jaggedness: 0.28, capMode, capThreshold: 0.58, capMinHeight: 2.0 }), -2.2, 0, 4.8, 0.4);
    addBlock(buildChiseledGraniteBlock({ rx: 3.4, ry: 4.5, rz: 2.8, detail: 2, seed: seed + 97, cleaveCount: 6, strataTilt: 0.38, strataStrength: 0.20, jaggedness: 0.26, capMode, capThreshold: 0.60, capMinHeight: 1.8 }), 3.8, 0, 4.4, -0.5);
  } else if (variant === 'mossyOutcrop') {
    addBlock(buildChiseledGraniteBlock({ rx: 2.8, ry: 3.8, rz: 2.0, detail: 3, seed: seed + 11, cleaveCount: 7, strataTilt: 0.52, strataStrength: 0.26, jaggedness: 0.28, capMode, capThreshold: 0.46, capMinHeight: 0.45 }), -0.4, 0, 0, 0.22);
    addBlock(buildChiseledGraniteBlock({ rx: 2.2, ry: 2.4, rz: 1.6, detail: 2, seed: seed + 33, cleaveCount: 6, strataTilt: 0.48, strataStrength: 0.22, jaggedness: 0.25, capMode, capThreshold: 0.44, capMinHeight: 0.35 }), 1.9, 0, 0.6, -0.55);
    addBlock(buildChiseledGraniteBlock({ rx: 1.7, ry: 2.9, rz: 1.4, detail: 2, seed: seed + 47, cleaveCount: 6, strataTilt: 0.58, strataStrength: 0.20, jaggedness: 0.30, capMode, capThreshold: 0.50, capMinHeight: 0.45 }), -2.0, 0, -0.5, 0.9);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 1.4 - 0.6, dist = 1.9 + rand() * 1.1, s = 0.48 + rand() * 0.5;
      addBlock(buildChiseledGraniteBlock({ rx: s * 1.2, ry: s * 0.72, rz: s * 0.9, detail: 2, seed: seed + 71 + i * 7, cleaveCount: 6, strataStrength: 0.12, jaggedness: 0.22, baseFlare: 0.08, capMode: i < 2 ? capMode : 'none', capThreshold: 0.52, capMinHeight: 0.15 }), Math.cos(a) * dist, 0, Math.sin(a) * dist * 0.75 + 0.8, rand() * Math.PI * 2);
    }
  } else {
    const layout = [
      { x: 0.0,  z: 0.0,  rx: 1.65, ry: 1.55, rz: 1.25 },
      { x: -1.5, z: 0.55, rx: 1.15, ry: 0.95, rz: 0.95 },
      { x: 1.55, z: -0.35,rx: 1.25, ry: 1.15, rz: 0.95 },
      { x: 0.7,  z: 1.2,  rx: 0.85, ry: 0.62, rz: 0.72 },
      { x: -0.75,z: -1.1, rx: 1.05, ry: 0.78, rz: 0.80 },
      { x: 2.1,  z: 0.85, rx: 0.62, ry: 0.45, rz: 0.52 },
      { x: -2.2, z: -0.4, rx: 0.68, ry: 0.48, rz: 0.56 }
    ];
    layout.forEach((b, idx) => {
      addBlock(buildChiseledGraniteBlock({ rx: b.rx, ry: b.ry, rz: b.rz, detail: 2, seed: seed + 13 + idx * 19, cleaveCount: 7, strataTilt: 0.35 + idx * 0.12, strataStrength: 0.12, jaggedness: 0.26, baseFlare: 0.06, capMode: idx < 4 ? capMode : 'none', capThreshold: 0.52, capMinHeight: 0.2 }), b.x, 0, b.z, rand() * Math.PI * 2);
    });
  }

  group.scale.setScalar(scale);
  group.userData = {
    modelId: 17,
    name: 'AlpineMountainRock',
    variant,
    seed,
    snowCover,
    dimensions: ALPINE_ROCK_VARIANTS[variant] || ALPINE_ROCK_VARIANTS.graniteCliffWall
  };

  return group;
}
