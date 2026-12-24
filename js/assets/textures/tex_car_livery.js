/**
 * NEON RALLY 3D — Генератор процедурных гоночных ливрей, оптики и номерных знаков (tex_car_livery.js)
 *
 * Все текстуры создаются процедурно через HTML5 Canvas + кешируются.
 * Поддерживает 4 фирменные раллийные ливреи (по концепт-артам игры) и
 * может применяться ко всем 4 кузовам (Strada, Apex, RallySedan, DriftWidebody).
 */

import * as THREE from 'three';
import { makeCanvas, canvasToTexture, getCachedTextureSet } from './tex_pbr_utils.js';

export const LIVERY_PRESETS = {
  stradaRedWhite: {
    name: 'Strada Group A (Red/White)',
    base: '#edf1f7',
    primary: '#d42622',
    secondary: '#1d4ed8',
    accent: '#facc15',
    number: '4',
    brand: 'TURBO',
    subBrand: 'STRADA 4WD',
    plate: 'STRADA 4WD',
    wheelColor: 0xe8edf4,
    mudflapColor: 0xc92622
  },
  alpineBlueWhite: {
    name: 'Alpine Works (Blue/White)',
    base: '#eef3f8',
    primary: '#1d5bbf',
    secondary: '#0ea5e9',
    accent: '#ef4444',
    number: '1',
    brand: 'ALPINE',
    subBrand: 'RALLY WORKS',
    plate: 'WRC 01-AL',
    wheelColor: 0xf1f5f9,
    mudflapColor: 0x1d4ed8
  },
  worksYellowBlue: {
    name: 'Canyon Works (Yellow/Navy)',
    base: '#eab308',
    primary: '#1e3a8a',
    secondary: '#0f172a',
    accent: '#38bdf8',
    number: '7',
    brand: 'RALLY RS',
    subBrand: 'CANYON SPEC',
    plate: 'CANYON 07',
    wheelColor: 0xd4a017,
    mudflapColor: 0x1e293b
  },
  nightCarbonNeon: {
    name: 'Neon Drift (Stealth/Cyan)',
    base: '#181c24',
    primary: '#ec4899',
    secondary: '#06b6d4',
    accent: '#facc15',
    number: '99',
    brand: 'NEON 3D',
    subBrand: 'DRIFT LAB',
    plate: 'NEON 99',
    wheelColor: 0x262c36,
    mudflapColor: 0xec4899
  }
};

/**
 * Боковая ливрея двери/крыла (номерная табличка, диагональные полосы, спонсоры)
 */
for (const preset of Object.values(LIVERY_PRESETS)) {
  preset.accent1 = preset.accent1 || preset.primary;
  preset.accent2 = preset.accent2 || preset.accent || preset.secondary;
  preset.plateText = preset.plateText || preset.plate;
}

export function createSideLiveryTexture(presetKey = 'stradaRedWhite') {
  return getCachedTextureSet(`livery_side_${presetKey}`, () => {
    const cfg = LIVERY_PRESETS[presetKey] || LIVERY_PRESETS.stradaRedWhite;
    const w = 1024;
    const h = 512;
    const { canvas, ctx } = makeCanvas(w, h);

    // Базовый цвет кузова
    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, w, h);

    // Верхняя диагональная красная/синяя гоночная секция (как в 1000039658.jpg и 1000039654.jpg)
    ctx.fillStyle = cfg.primary;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.42);
    ctx.lineTo(w * 0.68, h * 0.42);
    ctx.lineTo(w * 0.48, h * 0.22);
    ctx.lineTo(0, h * 0.22);
    ctx.closePath();
    ctx.fill();

    // Контрастные диагональные полосы Group A в нижней/средней части
    ctx.fillStyle = cfg.secondary;
    ctx.beginPath();
    ctx.moveTo(w * 0.14, h * 0.72);
    ctx.lineTo(w * 0.44, h * 0.44);
    ctx.lineTo(w * 0.50, h * 0.44);
    ctx.lineTo(w * 0.20, h * 0.72);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = cfg.accent;
    ctx.beginPath();
    ctx.moveTo(w * 0.21, h * 0.72);
    ctx.lineTo(w * 0.51, h * 0.44);
    ctx.lineTo(w * 0.54, h * 0.44);
    ctx.lineTo(w * 0.24, h * 0.72);
    ctx.closePath();
    ctx.fill();

    // Нижняя тёмная линия порога
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(0, h * 0.86, w, h * 0.14);

    // Белая/тёмная раллийная номерная табличка на двери
    const px = w * 0.38;
    const py = h * 0.36;
    const pw = 210;
    const ph = 185;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 8;
    ctx.strokeRect(px, py, pw, ph);

    // Верхняя плашка таблички (бренд)
    ctx.fillStyle = cfg.primary;
    ctx.fillRect(px + 4, py + 4, pw - 8, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.brand, px + pw * 0.5, py + 34);

    // Номер экипажа
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 116px sans-serif';
    ctx.fillText(cfg.number, px + pw * 0.5, py + 156);

    // Надпись TURBO / бренд на заднем крыле
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 44px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(cfg.brand, w * 0.70, h * 0.30);

    // Мелкие спонсорские блоки на переднем крыле
    const sponsorCols = [cfg.primary, cfg.secondary, cfg.accent];
    sponsorCols.forEach((sc, idx) => {
      ctx.fillStyle = sc;
      ctx.fillRect(w * 0.10, h * 0.46 + idx * 34, 86, 22);
    });

    // Тонкие линии расшивки двери
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(w * 0.32, h * 0.08, w * 0.34, h * 0.78);

    const tex = canvasToTexture(canvas, { isColor: true, repeat: [1, 1], anisotropy: 8 }); tex.map = tex; return tex;
  });
}

/**
 * Верхняя ливрея капота и крыши (парные раллийные полосы / гоночный капот)
 */
export function createTopLiveryTexture(presetKey = 'stradaRedWhite') {
  return getCachedTextureSet(`livery_top_${presetKey}`, () => {
    const cfg = LIVERY_PRESETS[presetKey] || LIVERY_PRESETS.stradaRedWhite;
    const w = 512;
    const h = 1024;
    const { canvas, ctx } = makeCanvas(w, h);

    ctx.fillStyle = cfg.base;
    ctx.fillRect(0, 0, w, h);

    // Парные продольные полосы + клин на капоте
    ctx.fillStyle = cfg.primary;
    if (presetKey === 'alpineBlueWhite') {
      // Две широкие синие полосы через весь кузов (как в 1000039653.jpg)
      ctx.fillRect(w * 0.26, 0, w * 0.18, h);
      ctx.fillRect(w * 0.56, 0, w * 0.18, h);
    } else {
      // Клиновидные боковины капота и крыши (как у Strada в 1000039658.jpg)
      ctx.fillRect(0, 0, w * 0.22, h * 0.46);
      ctx.fillRect(w * 0.78, 0, w * 0.22, h * 0.46);
      // Тонкие центральные полоски
      ctx.fillStyle = cfg.secondary;
      ctx.fillRect(w * 0.46, 0, w * 0.03, h);
      ctx.fillStyle = cfg.accent;
      ctx.fillRect(w * 0.51, 0, w * 0.03, h);
    }

    // Номер на крыше
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(w * 0.32, h * 0.56, w * 0.36, 150);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(w * 0.32, h * 0.56, w * 0.36, 150);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 100px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cfg.number, w * 0.5, h * 0.56 + 114);

    const tex = canvasToTexture(canvas, { isColor: true, repeat: [1, 1], anisotropy: 8 }); tex.map = tex; return tex;
  });
}

/**
 * Многосекционная текстура заднего фонаря Group A (красный габарит/стоп, янтарный поворотник, белый задний ход)
 */
export function createTailLightTexture() {
  return getCachedTextureSet('taillight_group_a', () => {
    const w = 256;
    const h = 128;
    const { canvas, ctx } = makeCanvas(w, h);

    ctx.fillStyle = '#140808';
    ctx.fillRect(0, 0, w, h);

    // Верхняя секция: янтарный поворотник (наружная часть) + красный габарит
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(8, 8, 92, 52);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(106, 8, 142, 52);

    // Нижняя секция: мощный стоп-сигнал + белый фонарь заднего хода
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(8, 68, 154, 52);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(168, 68, 80, 52);

    // Горизонтальное рифление рассеивателя Френеля
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 2;
    for (let y = 12; y < h - 8; y += 6) {
      ctx.beginPath();
      ctx.moveTo(8, y);
      ctx.lineTo(w - 8, y);
      ctx.stroke();
    }

    // Чёрные перегородки секций
    ctx.strokeStyle = '#090b0f';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.beginPath();
    ctx.moveTo(4, 64); ctx.lineTo(w - 4, 64);
    ctx.moveTo(103, 4); ctx.lineTo(103, 64);
    ctx.moveTo(165, 64); ctx.lineTo(165, h - 4);
    ctx.stroke();

    const tex = canvasToTexture(canvas, { isColor: true, repeat: [1, 1], anisotropy: 4 }); tex.map = tex; return tex;
  });
}

/**
 * Раллийный номерной знак
 */
export function createLicensePlateTexture(text = 'STRADA 4WD') {
  return getCachedTextureSet(`plate_${text}`, () => {
    const w = 256;
    const h = 64;
    const { canvas, ctx } = makeCanvas(w, h);

    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 32, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, w - 4, h - 4);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NR', 16, 42);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(text, 144, 42);

    const tex = canvasToTexture(canvas, { isColor: true, repeat: [1, 1], anisotropy: 4 }); tex.map = tex; return tex;
  });
}
