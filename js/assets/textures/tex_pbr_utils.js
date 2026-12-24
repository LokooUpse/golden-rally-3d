// Базовый движок процедурных PBR-текстур (tex_pbr_utils.js)
// Детерминированный PRNG, тайловый шум, 3x3 фильтр Собеля (height -> normalMap),
// кэширование CanvasTexture и генераторы текстур для колеса (протектор шины и тормозной диск).

import * as THREE from 'three';

const _textureCache = new Map();

/** Детерминированный генератор псевдослучайных чисел (Mulberry32) */
export function createRng(seed = 1337) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Создаёт offscreen-холст указанного размера */
export function makeCanvas(width = 256, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

/** Превращает Canvas в THREE.CanvasTexture с правильным цветовым пространством */
export function canvasToTexture(canvas, {
  isColor = true,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 4
} = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Кэшированная генерация текстурного набора */
export function getCachedTextureSet(key, builder) {
  if (_textureCache.has(key)) return _textureCache.get(key);
  const set = builder();
  _textureCache.set(key, set);
  return set;
}

/**
 * Конвертирует grayscale heightmap Canvas в RGB tangent-space normalMap
 * с помощью 3x3 фильтра Собеля (тайловый перенос по краям).
 */
export function heightCanvasToNormalCanvas(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const srcData = srcCtx.getImageData(0, 0, w, h).data;

  const { canvas: outCanvas, ctx: outCtx } = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return srcData[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      const idx = (y * w + x) * 4;
      dst[idx]     = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);
  return outCanvas;
}

/**
 * Процедурные PBR-карты раллийной шины (протектор + боковины).
 * U идёт вдоль окружности шины (тайлится), V идёт поперёк профиля (от внутренней боковины к внешней).
 */
export function createRallyTireTextures(variant = 'gravel') {
  return getCachedTextureSet(`rally_tire_${variant}`, () => {
    const W = 512;
    const H = 512;
    const rng = createRng(variant === 'gravel' ? 2026 : 3033);

    const { canvas: cCol, ctx: gCol } = makeCanvas(W, H);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(W, H);
    const { canvas: cRgh, ctx: gRgh } = makeCanvas(W, H);

    // 1. Базовая тёмная вулканизированная резина
    gCol.fillStyle = '#202226';
    gCol.fillRect(0, 0, W, H);

    // Базовая высота канавок и шероховатость (высокая матовость резины)
    gHgt.fillStyle = '#383838';
    gHgt.fillRect(0, 0, W, H);
    gRgh.fillStyle = '#dcdddd'; // ~0.86 roughness
    gRgh.fillRect(0, 0, W, H);

    // 2. Зернистость резины
    for (let i = 0; i < 6500; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const s = 1 + rng() * 2;
      const shade = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
      gCol.fillStyle = shade;
      gCol.fillRect(x, y, s, s);
    }

    // Зона протектора по оси V: от 22% до 78% высоты холста
    const treadTop = Math.round(H * 0.22);
    const treadBot = Math.round(H * 0.78);
    const treadMid = Math.round(H * 0.50);

    // Лёгкая пыль в канавках гравийной шины
    if (variant === 'gravel') {
      const dustGrad = gCol.createLinearGradient(0, treadTop, 0, treadBot);
      dustGrad.addColorStop(0.0, 'rgba(130, 98, 72, 0.08)');
      dustGrad.addColorStop(0.5, 'rgba(148, 112, 82, 0.22)');
      dustGrad.addColorStop(1.0, 'rgba(130, 98, 72, 0.08)');
      gCol.fillStyle = dustGrad;
      gCol.fillRect(0, treadTop, W, treadBot - treadTop);
    }

    // 3. Рисуем шашки раллийного протектора (тайловый шаг по X)
    const cols = variant === 'gravel' ? 16 : 20;
    const stepX = W / cols;

    const drawLug = (x, y, w, h, skew) => {
      const drawPoly = (ctx, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + w, y);
        ctx.lineTo(x + w + skew, y + h);
        ctx.lineTo(x + skew, y + h);
        ctx.closePath();
        ctx.fill();
      };
      drawPoly(gCol, '#282b30');
      drawPoly(gHgt, '#e6e6e6');
      drawPoly(gRgh, '#c2c2c2'); // верхушки шашек чуть глаже (~0.76)

      // Ламели (тонкие прорези на шашках)
      gHgt.strokeStyle = '#606060';
      gHgt.lineWidth = 2;
      gHgt.beginPath();
      gHgt.moveTo(x + w * 0.2, y + h * 0.5);
      gHgt.lineTo(x + w * 0.8 + skew * 0.5, y + h * 0.5);
      gHgt.stroke();
    };

    for (let i = -1; i <= cols; i++) {
      const bx = i * stepX;
      // Внешний плечевой блок (верх)
      drawLug(bx + 3, treadTop + 4, stepX * 0.72, 48, 8);
      // Средний шеврон (верхняя половина)
      drawLug(bx + stepX * 0.25, treadTop + 62, stepX * 0.68, 68, 14);
      // Средний шеврон (нижняя половина — зеркально V-образно)
      drawLug(bx + stepX * 0.25, treadMid + 12, stepX * 0.68, 68, -14);
      // Внутренний плечевой блок (низ)
      drawLug(bx + 3, treadBot - 52, stepX * 0.72, 48, -8);
    }

    // Центральная дренажная канавка
    gHgt.fillStyle = '#202020';
    gHgt.fillRect(0, treadMid - 6, W, 12);

    // 4. Рельефные кольца и полосы на боковинах (V < 0.22 и V > 0.78)
    const drawSidewallRibs = (yStart, dir) => {
      for (let r = 0; r < 2; r++) {
        const ry = yStart + dir * (18 + r * 24);
        gHgt.fillStyle = '#9a9a9a';
        gHgt.fillRect(0, ry, W, 5);
        gCol.fillStyle = '#2b2e34';
        gCol.fillRect(0, ry, W, 5);
      }
      // Тонкая контрастная надпись / насечки на боковине
      gCol.fillStyle = 'rgba(220, 224, 232, 0.24)';
      gCol.font = 'bold 14px monospace';
      for (let k = 0; k < 4; k++) {
        gCol.fillText('NEON RALLY // GRAVEL-SPEC', k * 128 + 8, yStart + dir * 56);
      }
    };
    drawSidewallRibs(treadTop - 10, -1);
    drawSidewallRibs(treadBot + 10, 1);

    const cNorm = heightCanvasToNormalCanvas(cHgt, 2.8);

    return {
      map: canvasToTexture(cCol, { isColor: true, repeatX: 2, repeatY: 1, anisotropy: 8 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, repeatX: 2, repeatY: 1, anisotropy: 8 }),
      roughnessMap: canvasToTexture(cRgh, { isColor: false, repeatX: 2, repeatY: 1, anisotropy: 8 })
    };
  });
}

/** Процедурные PBR-карты вентилируемого тормозного диска с насечками */
export function createBrakeRotorTextures() {
  return getCachedTextureSet('brake_rotor_slotted', () => {
    const S = 256;
    const cx = S / 2;
    const cy = S / 2;
    const { canvas: cCol, ctx: gCol } = makeCanvas(S, S);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(S, S);

    gCol.fillStyle = '#9aa1ab';
    gCol.fillRect(0, 0, S, S);
    gHgt.fillStyle = '#b0b0b0';
    gHgt.fillRect(0, 0, S, S);

    // Концентрические следы проточки от колодок
    for (let r = 44; r < 122; r += 2) {
      const v = 135 + Math.round(Math.sin(r * 1.7) * 18);
      gCol.strokeStyle = `rgb(${v},${v + 3},${v + 8})`;
      gCol.lineWidth = 1.5;
      gCol.beginPath();
      gCol.arc(cx, cy, r, 0, Math.PI * 2);
      gCol.stroke();

      gHgt.strokeStyle = `rgb(${v},${v},${v})`;
      gHgt.beginPath();
      gHgt.arc(cx, cy, r, 0, Math.PI * 2);
      gHgt.stroke();
    }

    // Центральная ступичная часть (тёмный металл)
    gCol.fillStyle = '#3c4047';
    gCol.beginPath();
    gCol.arc(cx, cy, 46, 0, Math.PI * 2);
    gCol.fill();

    // Косые вентиляционные насечки
    gCol.strokeStyle = '#32363d';
    gHgt.strokeStyle = '#252525';
    gCol.lineWidth = 3;
    gHgt.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x1 = cx + Math.cos(a) * 56;
      const y1 = cy + Math.sin(a) * 56;
      const x2 = cx + Math.cos(a + 0.25) * 116;
      const y2 = cy + Math.sin(a + 0.25) * 116;
      gCol.beginPath(); gCol.moveTo(x1, y1); gCol.lineTo(x2, y2); gCol.stroke();
      gHgt.beginPath(); gHgt.moveTo(x1, y1); gHgt.lineTo(x2, y2); gHgt.stroke();
    }

    const cNorm = heightCanvasToNormalCanvas(cHgt, 2.0);
    return {
      map: canvasToTexture(cCol, { isColor: true, anisotropy: 4 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, anisotropy: 4 })
    };
  });
}

/**
 * Процедурные текстуры рифлёного стекла раллийной фары (линза Френеля).
 * Возвращает map + normalMap (Собель 3x3).
 */
export function createHeadlightLensTextures(tint = 'clear') {
  return getCachedTextureSet(`headlight_lens_${tint}`, () => {
    const S = 256;
    const cx = S / 2;
    const cy = S / 2;
    const { canvas: cCol, ctx: gCol } = makeCanvas(S, S);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(S, S);

    const baseFill = tint === 'yellow' ? '#ffe066' : tint === 'xenon' ? '#e3f4ff' : '#f4f7fb';
    gCol.fillStyle = baseFill;
    gCol.fillRect(0, 0, S, S);
    gHgt.fillStyle = '#808080';
    gHgt.fillRect(0, 0, S, S);

    // Вертикальные рифлёные призмы (классическая оптика Hella/Cibie)
    for (let x = 0; x < S; x += 8) {
      const grad = gHgt.createLinearGradient(x, 0, x + 8, 0);
      grad.addColorStop(0.0, '#484848');
      grad.addColorStop(0.5, '#e8e8e8');
      grad.addColorStop(1.0, '#484848');
      gHgt.fillStyle = grad;
      gHgt.fillRect(x, 0, 8, S);
    }

    // Концентрические кольца рассеивателя
    for (let r = 24; r < 126; r += 22) {
      gHgt.strokeStyle = 'rgba(255,255,255,0.45)';
      gHgt.lineWidth = 4;
      gHgt.beginPath();
      gHgt.arc(cx, cy, r, 0, Math.PI * 2);
      gHgt.stroke();

      gCol.strokeStyle = 'rgba(255,255,255,0.22)';
      gCol.lineWidth = 2;
      gCol.beginPath();
      gCol.arc(cx, cy, r, 0, Math.PI * 2);
      gCol.stroke();
    }

    // Центральный круглый фокус
    gHgt.fillStyle = '#d0d0d0';
    gHgt.beginPath();
    gHgt.arc(cx, cy, 24, 0, Math.PI * 2);
    gHgt.fill();

    const cNorm = heightCanvasToNormalCanvas(cHgt, 2.2);
    return {
      map: canvasToTexture(cCol, { isColor: true, anisotropy: 4 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, anisotropy: 4 })
    };
  });
}

/** Процедурная текстура карбонового плетения для раллийных обвесов и кокпита */
export function createCarbonWeaveTextures() {
  return getCachedTextureSet('carbon_weave', () => {
    const S = 128;
    const { canvas: cCol, ctx: gCol } = makeCanvas(S, S);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(S, S);

    gCol.fillStyle = '#181b21';
    gCol.fillRect(0, 0, S, S);
    gHgt.fillStyle = '#606060';
    gHgt.fillRect(0, 0, S, S);

    const cell = 16;
    for (let y = 0; y < S; y += cell) {
      for (let x = 0; x < S; x += cell) {
        const diag = ((x / cell) + (y / cell)) % 2 === 0;
        gCol.fillStyle = diag ? '#252a33' : '#14171c';
        gCol.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        gHgt.fillStyle = diag ? '#c8c8c8' : '#404040';
        gHgt.fillRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }

    const cNorm = heightCanvasToNormalCanvas(cHgt, 1.6);
    return {
      map: canvasToTexture(cCol, { isColor: true, repeatX: 6, repeatY: 6, anisotropy: 4 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, repeatX: 6, repeatY: 6, anisotropy: 4 })
    };
  });
}

/**
 * Процедурная мягкая альфа-текстура светового конуса (плавное затухание от фары вдаль).
 * V=1 — у самой фары (ярко), V=0 — дальний край конуса (прозрачно).
 */
export function createLightBeamGradientTexture() {
  return getCachedTextureSet('light_beam_gradient', () => {
    const { canvas, ctx } = makeCanvas(64, 256);
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    // В Three.js flipY=true: y=0 холста соответствует V=1 (узкий край у фары)
    grad.addColorStop(0.0,  'rgba(255,255,255,0.95)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.55)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1.0,  'rgba(255,255,255,0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return { map: tex };
  });
}

/**
 * Процедурная текстура сотовой сетки для воздухозаборников капота/крыши и решёток радиатора.
 */
export function createHoneycombMeshTextures() {
  return getCachedTextureSet('honeycomb_mesh', () => {
    const S = 128;
    const { canvas: cCol, ctx: gCol } = makeCanvas(S, S);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(S, S);

    gCol.fillStyle = '#090b0f';
    gCol.fillRect(0, 0, S, S);
    gHgt.fillStyle = '#181818';
    gHgt.fillRect(0, 0, S, S);

    const drawHexGrid = (ctx, stroke, lw) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      const r = 10;
      const dx = r * 1.5;
      const dy = r * Math.sqrt(3);
      for (let row = -1; row < S / dy + 2; row++) {
        for (let col = -1; col < S / dx + 2; col++) {
          const cx = col * dx;
          const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            const px = cx + Math.cos(a) * r;
            const py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
    };

    drawHexGrid(gCol, '#2e3440', 2.4);
    drawHexGrid(gHgt, '#d8d8d8', 2.8);

    const cNorm = heightCanvasToNormalCanvas(cHgt, 2.0);
    return {
      map: canvasToTexture(cCol, { isColor: true, repeatX: 3, repeatY: 1.5, anisotropy: 4 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, repeatX: 3, repeatY: 1.5, anisotropy: 4 })
    };
  });
}

/**
 * Процедурная текстура алькантары / гоночной замши с прострочкой для раллийных ковшей.
 */
export function createAlcantaraSeatTextures(baseHex = '#c82222') {
  return getCachedTextureSet(`alcantara_seat_${baseHex}`, () => {
    const S = 256;
    const rng = createRng(7711);
    const { canvas: cCol, ctx: gCol } = makeCanvas(S, S);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(S, S);

    gCol.fillStyle = baseHex;
    gCol.fillRect(0, 0, S, S);
    gHgt.fillStyle = '#909090';
    gHgt.fillRect(0, 0, S, S);

    // Бархатистое зерно алькантары
    for (let i = 0; i < 4200; i++) {
      const x = rng() * S;
      const y = rng() * S;
      const a = 0.03 + rng() * 0.06;
      gCol.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a * 1.4})`;
      gCol.fillRect(x, y, 2, 2);
      const hv = rng() > 0.5 ? 158 : 118;
      gHgt.fillStyle = `rgb(${hv},${hv},${hv})`;
      gHgt.fillRect(x, y, 2, 2);
    }

    // Горизонтальные простёганные рёбра и швы
    for (let y = 32; y < S; y += 64) {
      gCol.fillStyle = 'rgba(0,0,0,0.28)';
      gCol.fillRect(0, y - 2, S, 4);
      gHgt.fillStyle = '#383838';
      gHgt.fillRect(0, y - 3, S, 6);

      // Пунктирная контрастная строчка
      gCol.fillStyle = 'rgba(240,244,250,0.42)';
      for (let x = 4; x < S; x += 12) {
        gCol.fillRect(x, y - 6, 6, 1.5);
        gCol.fillRect(x, y + 5, 6, 1.5);
      }
    }

    const cNorm = heightCanvasToNormalCanvas(cHgt, 1.8);
    return {
      map: canvasToTexture(cCol, { isColor: true, repeatX: 1, repeatY: 2, anisotropy: 4 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, repeatX: 1, repeatY: 2, anisotropy: 4 })
    };
  });
}

/**
 * Процедурная текстура рифлёного алюминия (diamond plate) для подножек в салоне.
 */
export function createDiamondPlateTextures() {
  return getCachedTextureSet('aluminum_diamond_plate', () => {
    const S = 128;
    const { canvas: cCol, ctx: gCol } = makeCanvas(S, S);
    const { canvas: cHgt, ctx: gHgt } = makeCanvas(S, S);

    gCol.fillStyle = '#aeb8c6';
    gCol.fillRect(0, 0, S, S);
    gHgt.fillStyle = '#686868';
    gHgt.fillRect(0, 0, S, S);

    const step = 16;
    for (let y = 0; y < S; y += step) {
      for (let x = 0; x < S; x += step) {
        const horiz = ((x / step) + (y / step)) % 2 === 0;
        const cx = x + step * 0.5;
        const cy = y + step * 0.5;
        const drawDiamond = (ctx, fill) => {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(horiz ? Math.PI / 4 : -Math.PI / 4);
          ctx.fillStyle = fill;
          ctx.beginPath();
          ctx.ellipse(0, 0, 5.2, 1.9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        };
        drawDiamond(gCol, '#dce3ee');
        drawDiamond(gHgt, '#e8e8e8');
      }
    }

    const cNorm = heightCanvasToNormalCanvas(cHgt, 2.2);
    return {
      map: canvasToTexture(cCol, { isColor: true, repeatX: 3, repeatY: 3, anisotropy: 4 }),
      normalMap: canvasToTexture(cNorm, { isColor: false, repeatX: 3, repeatY: 3, anisotropy: 4 })
    };
  });
}

/**
 * Процедурная текстура компактной цифровой приборки / трипмастера (для вида салона).
 */
export function createMiniDashDisplayTexture(mode = 'cluster') {
  return getCachedTextureSet(`mini_dash_${mode}`, () => {
    const { canvas, ctx } = makeCanvas(256, 128);
    ctx.fillStyle = '#07141f';
    ctx.fillRect(0, 0, 256, 128);

    // Рамка
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 248, 120);

    if (mode === 'cluster') {
      // Shift-лампы сверху
      const leds = ['#22c55e', '#22c55e', '#22c55e', '#facc15', '#facc15', '#ef4444', '#ef4444'];
      for (let i = 0; i < leds.length; i++) {
        ctx.fillStyle = leds[i];
        ctx.beginPath();
        ctx.arc(46 + i * 27, 18, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Шкала RPM дугой
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(100, 96, 54, Math.PI * 1.05, Math.PI * 1.88);
      ctx.stroke();

      // Передача и скорость
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 44px monospace';
      ctx.fillText('4', 86, 102);
      ctx.font = 'bold 30px monospace';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText('132', 160, 86);
      ctx.font = '13px monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText('KM/H', 176, 106);
    } else {
      // Трипмастер штурмана
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('TRIPMASTER // S-02', 18, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px monospace';
      ctx.fillText('04.28 KM', 18, 74);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('SPLIT -0.45s', 18, 106);
    }

    return { map: canvasToTexture(canvas, { isColor: true, anisotropy: 4 }) };
  });
}

/**
 * Мелкозернистая антибликовая текстура торпеды (soft-touch / флок) с нормалями
 */
export function createDashboardGrainTextures(size = 256) {
  return getCachedTextureSet(`dash_grain_${size}`, () => {
    const rand = createRng(4041);
    const { canvas: colorC, ctx: cCtx } = makeCanvas(size, size);
    const { canvas: heightC, ctx: hCtx } = makeCanvas(size, size);
    const { canvas: roughC, ctx: rCtx } = makeCanvas(size, size);

    cCtx.fillStyle = '#252a32';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillRect(0, 0, size, size);

    // Мелкое автомобильное «кожаное» зерно
    for (let i = 0; i < 6500; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.4;
      const v = rand();
      cCtx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
      cCtx.beginPath();
      cCtx.arc(x, y, r, 0, Math.PI * 2);
      cCtx.fill();

      const hVal = Math.floor(110 + v * 42);
      hCtx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      hCtx.beginPath();
      hCtx.arc(x, y, r, 0, Math.PI * 2);
      hCtx.fill();

      const rVal = Math.floor(205 + (1 - v) * 35);
      rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rCtx.fillRect(x, y, 2, 2);
    }

    const normalC = heightCanvasToNormalCanvas(heightC, 1.35);
    return {
      map: canvasToTexture(colorC, { isColor: true, repeat: [4, 2], anisotropy: 4 }),
      normalMap: canvasToTexture(normalC, { isColor: false, repeat: [4, 2], anisotropy: 4 }),
      roughnessMap: canvasToTexture(roughC, { isColor: false, repeat: [4, 2], anisotropy: 4 })
    };
  });
}

/**
 * Процедурные капли дождя на лобовом стекле (с очищенной зоной дворников)
 */
export function createRainWindshieldTextures(size = 512) {
  return getCachedTextureSet(`rain_glass_${size}`, () => {
    const rand = createRng(5150);
    const { canvas: alphaC, ctx: aCtx } = makeCanvas(size, size);
    const { canvas: heightC, ctx: hCtx } = makeCanvas(size, size);

    aCtx.fillStyle = '#000000';
    aCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    // Функция проверки, попадает ли точка в зону взмаха дворников (меньше капель)
    const inWiperArc = (u, v) => {
      const d1 = Math.hypot(u - 0.34, v - 1.05);
      const d2 = Math.hypot(u - 0.72, v - 1.05);
      return (d1 < 0.78 && d1 > 0.16 && v > 0.24) || (d2 < 0.72 && d2 > 0.16 && v > 0.28);
    };

    // Многочисленные капли и потёки по краям стекла
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const u = x / size;
      const v = y / size;
      if (inWiperArc(u, v) && rand() < 0.86) continue;

      const rx = 2.0 + rand() * 5.2;
      const ry = rx * (1.1 + rand() * 0.9);
      const gradA = aCtx.createRadialGradient(x - rx * 0.2, y - ry * 0.2, 0.3, x, y, Math.max(rx, ry));
      gradA.addColorStop(0, 'rgba(255,255,255,0.92)');
      gradA.addColorStop(0.7, 'rgba(210,230,255,0.55)');
      gradA.addColorStop(1, 'rgba(0,0,0,0)');
      aCtx.fillStyle = gradA;
      aCtx.beginPath();
      aCtx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      aCtx.fill();

      const gradH = hCtx.createRadialGradient(x, y, 0.5, x, y, Math.max(rx, ry));
      gradH.addColorStop(0, '#ffffff');
      gradH.addColorStop(0.75, '#b8b8b8');
      gradH.addColorStop(1, '#808080');
      hCtx.fillStyle = gradH;
      hCtx.beginPath();
      hCtx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      hCtx.fill();

      // Лёгкий след-струйка вверх/вниз от ветра
      if (rand() < 0.25 && rx > 3.5) {
        const len = 10 + rand() * 26;
        aCtx.strokeStyle = 'rgba(200,225,255,0.28)';
        aCtx.lineWidth = rx * 0.45;
        aCtx.beginPath();
        aCtx.moveTo(x, y);
        aCtx.lineTo(x + (rand() - 0.5) * 6, y - len);
        aCtx.stroke();
      }
    }

    const normalC = heightCanvasToNormalCanvas(heightC, 3.2);
    return {
      alphaMap: canvasToTexture(alphaC, { isColor: false, repeat: [1, 1], anisotropy: 4 }),
      normalMap: canvasToTexture(normalC, { isColor: false, repeat: [1, 1], anisotropy: 4 })
    };
  });
}

/**
 * Шкалы поворотных регуляторов климата / баланса тормозов
 */
export function createRallyHvacDialTexture(mode = 'temp') {
  return getCachedTextureSet(`hvac_dial_${mode}`, () => {
    const size = 128;
    const { canvas, ctx } = makeCanvas(size, size);
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = '#14171d';
    ctx.fillRect(0, 0, size, size);

    // Кольцевая шкала
    if (mode === 'temp') {
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(cx, cy, 46, Math.PI * 0.78, Math.PI * 1.48);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy, 46, Math.PI * 1.52, Math.PI * 2.22);
      ctx.stroke();
    } else if (mode === 'bias') {
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx, cy, 46, Math.PI * 0.8, Math.PI * 2.2);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('F', cx - 34, cy + 44);
      ctx.fillText('R', cx + 34, cy + 44);
    } else {
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#94a3b8';
      for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.82 + i * 0.34);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
        ctx.lineTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
        ctx.stroke();
      }
    }

    return { map: canvasToTexture(canvas, { isColor: true, repeat: [1, 1], anisotropy: 4 }) };
  });
}

/**
 * Табличка FIA / маркировка тумблеров кокпита
 */
export function createCockpitBadgeTexture(type = 'fia') {
  return getCachedTextureSet(`cockpit_badge_${type}`, () => {
    const w = 256;
    const h = type === 'switches' ? 64 : 96;
    const { canvas, ctx } = makeCanvas(w, h);

    if (type === 'switches') {
      ctx.fillStyle = '#12151b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      const labels = ['FAN', 'PUMP', 'LIGHTS', 'IGN'];
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      labels.forEach((lbl, idx) => {
        const x = (idx + 0.5) * (w / labels.length);
        ctx.fillStyle = idx === 3 ? '#f87171' : '#cbd5e1';
        ctx.fillText(lbl, x, 40);
      });
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('NEON RALLY // GRP-A', 16, 34);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '14px monospace';
      ctx.fillText('FIA HOMOLOGATED #042', 16, 60);
      ctx.fillStyle = '#facc15';
      ctx.fillText('4WD TURBO SPEC', 16, 80);
    }

    return { map: canvasToTexture(canvas, { isColor: true, repeat: [1, 1], anisotropy: 4 }) };
  });
}

/**
 * Текстура гоночной замши / алькантары для обода руля и ладоней перчаток
 */
export function createSuedeGripTextures(size = 256) {
  return getCachedTextureSet(`suede_grip_${size}`, () => {
    const rand = createRng(6260);
    const { canvas: colorC, ctx: cCtx } = makeCanvas(size, size);
    const { canvas: heightC, ctx: hCtx } = makeCanvas(size, size);

    cCtx.fillStyle = '#1c1f26';
    cCtx.fillRect(0, 0, size, size);
    hCtx.fillStyle = '#808080';
    hCtx.fillRect(0, 0, size, size);

    // Бархатистый ворс замши
    for (let i = 0; i < 9000; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const v = rand();
      cCtx.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
      cCtx.fillRect(x, y, 1.5, 1.5);
      const hv = Math.floor(96 + v * 64);
      hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
      hCtx.fillRect(x, y, 2, 2);
    }

    // Внутренний продольный шов (перфорация нити)
    cCtx.strokeStyle = 'rgba(220,225,235,0.22)';
    cCtx.lineWidth = 2;
    cCtx.setLineDash([5, 4]);
    cCtx.beginPath();
    cCtx.moveTo(0, size * 0.5);
    cCtx.lineTo(size, size * 0.5);
    cCtx.stroke();

    const normalC = heightCanvasToNormalCanvas(heightC, 1.5);
    return {
      map: canvasToTexture(colorC, { isColor: true, repeat: [6, 1], anisotropy: 4 }),
      normalMap: canvasToTexture(normalC, { isColor: false, repeat: [6, 1], anisotropy: 4 })
    };
  });
}
