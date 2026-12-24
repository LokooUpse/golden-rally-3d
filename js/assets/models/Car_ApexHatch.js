/**
 * NEON RALLY 3D — Модель №8: Car_ApexHatch (Современный WRC Rally1 компакт-хэтчбек)
 *
 * Референсы: APEX HATCH (гараж 1000039658.jpg), Альпы (1000039653.jpg — бело-синий хэтчбек).
 * Каноническая система координат:
 *   -Z = Вперёд (нос, -1.94м), +Z = Назад (корма, +1.92м), +X = Право, -X = Лево, +Y = Вверх.
 *   Плоскость земли: y = 0. Колёсная база: 2.46м (перед -1.23м, зад +1.23м), колея: 1.62м (±0.81м).
 *
 * Архитектура Ultra:
 *   - Полая 3-дверная кабина с сильным современным завалом стоек (tumblehome), точными 3D-стёклами и видимым салоном (#4)
 *   - Агрессивная светодиодная оптика (LED DRL лезвия + линзованные прожекторы) и широкая задняя LED-полоса
 *   - WRC Rally1 widebody-крылья с развитыми каналами отвода воздуха, карбоновыми канардами и боковыми порогами-барджбордами
 *   - Капот с утопленным центральным V-воздуховодом и замками AeroCatch
 *   - Двухэтажное высокое антикрыло WRC с торцевыми шайбами, развитый диффузор Вентури, центральный титановый выхлоп и FIA rain-light
 *   - Бесшовная сборка с Моделями #1–#4 по точным якорям APEX_ANCHORS
 */

import * as THREE from 'three';
import {
  createHoneycombMeshTextures,
  createCarbonWeaveTextures
} from '../textures/tex_pbr_utils.js';
import {
  LIVERY_PRESETS,
  createSideLiveryTexture,
  createTopLiveryTexture,
  createLicensePlateTexture
} from '../textures/tex_car_livery.js';
import { createRallyWheel } from './RallyWheel.js';
import { createRallyLightPod } from './RallyLightPod.js';
import { createRallyAeroKit } from './RallyAeroKit.js';
import { createExteriorCabinShell } from './ExteriorCabinShell.js';

export const APEX_ANCHORS = {
  wheelPositions: [
    { name: 'FL', x: -0.81, y: 0.34, z: -1.23, isFront: true,  side: -1 },
    { name: 'FR', x:  0.81, y: 0.34, z: -1.23, isFront: true,  side:  1 },
    { name: 'RL', x: -0.81, y: 0.34, z:  1.23, isFront: false, side: -1 },
    { name: 'RR', x:  0.81, y: 0.34, z:  1.23, isFront: false, side:  1 }
  ],
  lightPodPos: [0, 0.815, -1.52],
  lightPodRotX: 0.11,
  roofScoopPos: [0, 1.335, -0.02],
  antennaPos: [0.0, 1.33, 0.78],
  towHookPos: [0.42, 0.255, -1.96],
  cabinPos: [0, 0.13, 0.08]
};

/**
 * Точная 4-угольная панель по 4 мировым 3D-точкам (исключает ошибки ориентации).
 */
function buildQuadGeo(pBL, pBR, pTR, pTL) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([
    pBL[0], pBL[1], pBL[2], pBR[0], pBR[1], pBR[2], pTR[0], pTR[1], pTR[2],
    pBL[0], pBL[1], pBL[2], pTR[0], pTR[1], pTR[2], pTL[0], pTL[1], pTL[2]
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Объёмная стойка / тяга между двумя 3D-точками.
 */
function buildStrutBetween(pA, pB, widthX, thicknessZ, mat) {
  const vA = new THREE.Vector3(...pA);
  const vB = new THREE.Vector3(...pB);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(widthX, len, thicknessZ), mat);
  mesh.position.copy(vA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/**
 * Скульптурная современная боковина хэтчбека WRC с глубокой выштамповкой и завалом.
 */
function buildWrcSidePanel(side, zStart, zEnd, mat) {
  const len = zEnd - zStart;
  const s = new THREE.Shape();
  s.moveTo(0.71, 0.23);
  s.lineTo(0.835, 0.26);
  s.lineTo(0.855, 0.40);
  s.lineTo(0.825, 0.56); // агрессивная подштамповка (scallop) вдоль двери
  s.lineTo(0.865, 0.74); // мускулистое плечо
  s.lineTo(0.785, 0.87); // подоконная линия
  s.lineTo(0.72, 0.87);
  s.lineTo(0.69, 0.23);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: len,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.009,
    bevelSegments: 2
  });
  geo.translate(0, 0, zStart);

  if (side < 0) {
    geo.scale(-1, 1, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const a = p.getComponent(i + 1, k);
        const b = p.getComponent(i + 2, k);
        p.setComponent(i + 1, k, b);
        p.setComponent(i + 2, k, a);
      }
    }
    p.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return new THREE.Mesh(geo, mat);
}

/**
 * Широкое аэродинамическое крыло WRC Rally1 с вырезом под колесо,
 * карбоновой кромкой, отводными жабрами сзади и охлаждением гибрида/тормозов.
 */
function buildWrcWideFender(side, zCenter, isFront, paintMat, accentMat, carbonMat, linerMat) {
  const g = new THREE.Group();
  g.position.set(0, 0, zCenter);

  const hw = isFront ? 0.50 : 0.53;
  const topY = isFront ? 0.80 : 0.855;
  const baseY = 0.23;
  const flareOut = 0.135; // экстремальный вылет WRC (до ±0.94м)

  const s = new THREE.Shape();
  s.moveTo(-hw, baseY);
  s.lineTo(-hw + 0.04, topY - 0.05);
  s.quadraticCurveTo(-hw + 0.08, topY, -hw + 0.16, topY);
  s.lineTo(hw - 0.14, topY);
  s.quadraticCurveTo(hw - 0.06, topY, hw - 0.03, topY - 0.05);
  s.lineTo(hw, baseY);
  // Арочный вырез под колесо
  s.lineTo(0.425, baseY);
  s.lineTo(0.40, 0.47);
  s.quadraticCurveTo(0.34, 0.73, 0.0, 0.755);
  s.quadraticCurveTo(-0.34, 0.73, -0.40, 0.47);
  s.lineTo(-0.425, baseY);
  s.closePath();

  const flareGeo = new THREE.ExtrudeGeometry(s, {
    depth: flareOut,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.02,
    bevelSegments: 3
  });
  flareGeo.rotateY(Math.PI / 2);
  const flareMesh = new THREE.Mesh(flareGeo, paintMat);
  flareMesh.position.x = side > 0 ? 0.79 : -(0.79 + flareOut);
  g.add(flareMesh);

  // Карбоновая кромка арки
  const lipGeo = new THREE.TorusGeometry(0.41, 0.016, 8, 24, Math.PI * 1.06);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, carbonMat);
  lip.position.set(side * 0.925, 0.34, 0);
  lip.rotation.x = -Math.PI * 0.03;
  g.add(lip);

  // Внутренний тёмный подкрылок
  const liner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.415, 0.415, 0.36, 22, 1, true, 0, Math.PI),
    linerMat
  );
  liner.rotation.z = Math.PI / 2;
  liner.position.set(side * 0.75, 0.34, 0);
  g.add(liner);

  // Акцентный аэродинамический гребень на верхней грани крыла
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, hw * 1.35), accentMat);
  crest.position.set(side * 0.875, topY + 0.014, 0);
  crest.rotation.z = side * -0.22;
  g.add(crest);

  // Карбоновая решётка сброса давления сзади арки (фирменная деталь Rally1!)
  const ventZ = isFront ? (hw - 0.02) : (hw - 0.02);
  const ventBack = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.32, 0.02), linerMat);
  ventBack.position.set(side * 0.87, 0.48, ventZ);
  g.add(ventBack);
  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.012, 0.032), carbonMat);
    fin.position.set(side * 0.875, 0.36 + i * 0.075, ventZ + 0.005);
    fin.rotation.x = 0.25;
    g.add(fin);
  }

  // На заднем крыле — передний боковой воздухозаборник охлаждения тормозов / гибрида
  if (!isFront) {
    const intakeFrame = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.22, 0.03), carbonMat);
    intakeFrame.position.set(side * 0.875, 0.56, -hw + 0.01);
    g.add(intakeFrame);
    const intakeHole = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.17, 0.035), linerMat);
    intakeHole.position.set(side * 0.878, 0.56, -hw + 0.008);
    g.add(intakeHole);
  }

  return g;
}

/**
 * Главный фабричный метод Модели №8: Car_ApexHatch
 */
export function createCarApexHatch(options = {}) {
  const {
    livery = 'alpineBlueWhite',
    assembleFull = true,
    includeLightPod = false,
    headlightsOn = true,
    brakeLightsOn = false,
    isLegacyGL = false
  } = options;

  const cfg = LIVERY_PRESETS[livery] || LIVERY_PRESETS.alpineBlueWhite;
  const root = new THREE.Group();
  root.name = 'Car_ApexHatch';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'ChassisBody';

  // --- Текстуры ---
  const sideTex = createSideLiveryTexture(livery);
  const topTex = createTopLiveryTexture(livery);
  const meshTex = createHoneycombMeshTextures(128);
  const carbonTex = createCarbonWeaveTextures(128);
  const plateTex = createLicensePlateTexture(cfg.plateText || 'APEX WRC');

  // --- Материалы ---
  const makePaintMat = (colorHex, mapTex = null) => {
    if (!isLegacyGL) {
      return new THREE.MeshPhysicalMaterial({
        color: mapTex ? 0xffffff : colorHex,
        map: mapTex || null,
        metalness: 0.22,
        roughness: 0.20,
        clearcoat: 0.98,
        clearcoatRoughness: 0.06
      });
    }
    return new THREE.MeshStandardMaterial({
      color: mapTex ? 0xffffff : colorHex,
      map: mapTex || null,
      metalness: 0.24,
      roughness: 0.26
    });
  };

  const bodyPaintMat = makePaintMat(cfg.base);
  const accentPaintMat = makePaintMat(cfg.accent1);
  const accent2Mat = makePaintMat(cfg.accent2);
  const sideLiveryMat = makePaintMat(0xffffff, sideTex);
  const topLiveryMat = makePaintMat(0xffffff, topTex);

  const trimBlackMat = new THREE.MeshStandardMaterial({ color: 0x151920, metalness: 0.22, roughness: 0.70 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0e1015, metalness: 0.05, roughness: 0.90 });
  const linerMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, metalness: 0.05, roughness: 0.96, side: THREE.DoubleSide });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex.map,
    bumpMap: carbonTex.bumpMap,
    bumpScale: 0.009,
    metalness: 0.36,
    roughness: 0.30
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6eef6, metalness: 0.96, roughness: 0.08 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x9aaec4, metalness: 0.90, roughness: 0.22 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, metalness: 0.85, roughness: 0.26 });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: meshTex.map,
    bumpMap: meshTex.bumpMap,
    bumpScale: 0.016,
    color: 0x202630,
    metalness: 0.45,
    roughness: 0.48
  });

  const glassMat = !isLegacyGL
    ? new THREE.MeshPhysicalMaterial({
        color: 0x091522,
        metalness: 0.12,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        color: 0x0d1b2b,
        metalness: 0.3,
        roughness: 0.12,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        side: THREE.DoubleSide
      });

  const sunStripMat = new THREE.MeshStandardMaterial({ color: cfg.accent1, roughness: 0.32, side: THREE.DoubleSide });

  const drlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(headlightsOn ? 0xd8f6ff : 0x000000),
    emissiveIntensity: headlightsOn ? 3.2 : 0.0,
    roughness: 0.1
  });
  const projectorMat = new THREE.MeshStandardMaterial({
    color: 0xccf0ff,
    emissive: new THREE.Color(headlightsOn ? 0xeef9ff : 0x000000),
    emissiveIntensity: headlightsOn ? 2.6 : 0.0,
    roughness: 0.06
  });
  const tailLedMat = new THREE.MeshStandardMaterial({
    color: 0xff1e38,
    emissive: new THREE.Color(0xff1430),
    emissiveIntensity: brakeLightsOn ? 3.4 : (headlightsOn ? 1.6 : 0.2),
    roughness: 0.14
  });
  const rainLightMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: new THREE.Color(0xff1010),
    emissiveIntensity: headlightsOn ? 2.8 : 0.15
  });

  // =========================================================================
  // 1. ДНИЩЕ, КАРБОНОВЫЙ ПЛОСКИЙ ПОЛ И ВНУТРЕННЯЯ ВАННА
  // =========================================================================
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.055, 3.56), carbonMat);
  floorPan.position.set(0, 0.225, -0.01);
  bodyGroup.add(floorPan);

  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.024, 0.58), aluminumMat);
  skidPlate.position.set(0, 0.23, -1.62);
  skidPlate.rotation.x = 0.18;
  bodyGroup.add(skidPlate);

  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.50, 3.32), linerMat);
  innerTub.position.set(0, 0.50, -0.01);
  bodyGroup.add(innerTub);

  // =========================================================================
  // 2. СКУЛЬПТУРНЫЕ БОКОВИНЫ, ПОРОГИ-БАРДЖБОРДЫ И КРЫЛЬЯ WRC RALLY1
  // =========================================================================
  for (const side of [-1, 1]) {
    // Центральная дверь (3-дверный спорт-хэтчбек) + передний и задний углы
    bodyGroup.add(buildWrcSidePanel(side, -0.78, 0.78, bodyPaintMat));
    bodyGroup.add(buildWrcSidePanel(side, -1.88, -1.66, bodyPaintMat));
    bodyGroup.add(buildWrcSidePanel(side,  1.68,  1.86, bodyPaintMat));

    // Верхние полки крыльев над колёсами
    const fUp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.94), bodyPaintMat);
    fUp.position.set(side * 0.75, 0.785, -1.23);
    fUp.rotation.x = -0.085;
    bodyGroup.add(fUp);

    const rUp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 1.04), bodyPaintMat);
    rUp.position.set(side * 0.75, 0.835, 1.26);
    bodyGroup.add(rUp);

    // Панель ливреи на борту
    const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.52), sideLiveryMat);
    sideDecal.position.set(side * 0.872, 0.57, 0.0);
    sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(sideDecal);

    // Агрессивный карбоновый порог-барджборд с вертикальным винглетом перед задней аркой
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.105, 1.54), bodyPaintMat);
    skirt.position.set(side * 0.875, 0.275, 0.0);
    bodyGroup.add(skirt);

    const aeroFloorEdge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 1.56), carbonMat);
    aeroFloorEdge.position.set(side * 0.90, 0.215, 0.0);
    bodyGroup.add(aeroFloorEdge);

    const bargeWinglet = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.22), carbonMat);
    bargeWinglet.position.set(side * 0.96, 0.28, 0.56);
    bodyGroup.add(bargeWinglet);

    // Зазоры 3-дверного кузова и утопленная современная ручка
    for (const seamZ of [-0.72, 0.42]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.008), trimBlackMat);
      seam.position.set(side * 0.868, 0.58, seamZ);
      bodyGroup.add(seam);
    }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.13), trimBlackMat);
    handle.position.set(side * 0.872, 0.745, 0.28);
    bodyGroup.add(handle);

    // 4 расширенных крыла WRC Rally1
    bodyGroup.add(buildWrcWideFender(side, -1.23, true, bodyPaintMat, accentPaintMat, carbonMat, linerMat));
    bodyGroup.add(buildWrcWideFender(side,  1.23, false, bodyPaintMat, accentPaintMat, carbonMat, linerMat));
  }

  // Заправочный лючок быстрого пит-стопа
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.015, 16), carbonMat);
  fuelCap.rotation.z = Math.PI / 2;
  fuelCap.position.set(0.865, 0.78, 1.46);
  bodyGroup.add(fuelCap);

  // =========================================================================
  // 3. СКУЛЬПТУРНЫЙ КАПОТ С ЦЕНТРАЛЬНЫМ V-ВОЗДУХОВОДОМ И AEROCATCH
  // =========================================================================
  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.052, 1.14), bodyPaintMat);
  hoodMain.position.set(0, 0.795, -1.32);
  hoodMain.rotation.x = 0.115;
  bodyGroup.add(hoodMain);

  // Центральный утопленный карбоновый V-экстрактор горячего воздуха
  const vDuctFrame = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.025, 0.44), carbonMat);
  vDuctFrame.position.set(0, 0.822, -1.34);
  vDuctFrame.rotation.x = 0.115;
  bodyGroup.add(vDuctFrame);

  const vDuctMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.015, 0.34), grilleMat);
  vDuctMesh.position.set(0, 0.832, -1.34);
  vDuctMesh.rotation.x = 0.115;
  bodyGroup.add(vDuctMesh);

  for (const side of [-1, 1]) {
    // Боковые силовые рёбра капота + акцентные полосы
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.032, 0.98), bodyPaintMat);
    rib.position.set(side * 0.44, 0.825, -1.30);
    rib.rotation.x = 0.115;
    bodyGroup.add(rib);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.96), accentPaintMat);
    stripe.position.set(side * 0.56, 0.818, -1.31);
    stripe.rotation.x = 0.115;
    bodyGroup.add(stripe);

    // Скрытые замки AeroCatch
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.010, 0.085), trimBlackMat);
    latch.position.set(side * 0.54, 0.768, -1.78);
    latch.rotation.x = 0.115;
    bodyGroup.add(latch);
  }

  const cowlPanel = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.03, 0.15), trimBlackMat);
  cowlPanel.position.set(0, 0.865, -0.75);
  bodyGroup.add(cowlPanel);

  // =========================================================================
  // 4. ПОЛАЯ 3-ДВЕРНАЯ ОСТЕКЛЁННАЯ КАБИНА WRC (сильный завал стоек)
  // =========================================================================
  const yBelt = 0.87;
  const yRoof = 1.315;
  const xBelt = 0.77;
  const xRoof = 0.59;
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  for (const side of [-1, 1]) {
    // Пологая передняя стойка A
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.01), yBelt, -0.72], [side * (xRoof - 0.005), yRoof, -0.14], 0.048, 0.065, trimBlackMat));
    // Средняя стойка B (чёрный глянец/карбон)
    bodyGroup.add(buildStrutBetween([side * xBelt, yBelt, 0.36], [side * xRoof, yRoof, 0.38], 0.032, 0.085, trimBlackMat));

    // Скульптурная наклонная задняя стойка C (современный динамичный фастбэк-хэтчбек)
    const cOuterGeo = buildQuadGeo(
      side > 0 ? [xBelt, yBelt, 1.66] : [-xBelt, yBelt, 1.12],
      side > 0 ? [xBelt, yBelt, 1.12] : [-xBelt, yBelt, 1.66],
      side > 0 ? [xRoof, yRoof, 0.94] : [-xRoof, yRoof, 1.24],
      side > 0 ? [xRoof, yRoof, 1.24] : [-xRoof, yRoof, 0.94]
    );
    bodyGroup.add(new THREE.Mesh(cOuterGeo, bodyPaintMat));
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.02), yBelt, 1.66], [side * (xRoof - 0.015), yRoof, 1.23], 0.06, 0.075, bodyPaintMat));
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.015), yBelt, 1.12], [side * (xRoof - 0.01), yRoof, 0.94], 0.048, 0.07, bodyPaintMat));

    // Верхняя дуга крыши и уплотнитель
    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.04, 1.44), bodyPaintMat);
    roofRail.position.set(side * (xRoof - 0.012), yRoof - 0.005, 0.55);
    bodyGroup.add(roofRail);

    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 1.84), rubberMat);
    beltTrim.position.set(side * (xBelt + 0.004), yBelt, 0.22);
    bodyGroup.add(beltTrim);

    // Боковые стёкла (переднее большое + заднее треугольное окно)
    const xB = side * (xBelt - 0.012);
    const xR = side * (xRoof - 0.012);
    const makeSidePane = (zFB, zBB, zFR, zBR) => {
      const p1 = [xB, yBelt + 0.005, zFB], p2 = [xB, yBelt + 0.005, zBB];
      const p3 = [xR, yRoof - 0.01, zBR], p4 = [xR, yRoof - 0.01, zFR];
      return new THREE.Mesh(side > 0 ? buildQuadGeo(p2, p1, p4, p3) : buildQuadGeo(p1, p2, p3, p4), glassMat);
    };
    bodyGroup.add(makeSidePane(-0.68, 0.34, -0.13, 0.36));
    bodyGroup.add(makeSidePane(0.38, 1.11, 0.40, 0.94));

    // Поликарбонатная сдвижная форточка
    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.13, 0.24), trimBlackMat);
    slider.position.set(side * (xBelt - 0.06), yBelt + 0.125, -0.12);
    slider.rotation.z = side * 0.38;
    bodyGroup.add(slider);

    // Карбоновые аэрозеркала Rally1 на выносной дверной ножке
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.82, 0.875, -0.46);
    const stalk = buildStrutBetween([0, 0, 0], [side * 0.11, 0.055, 0.02], 0.022, 0.045, carbonMat);
    mirrorGroup.add(stalk);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.072, 0.068), carbonMat);
    housing.position.set(side * 0.125, 0.065, 0.02);
    housing.rotation.y = side * -0.22;
    mirrorGroup.add(housing);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), chromeMat);
    mGlass.position.set(side * 0.125, 0.065, 0.056);
    mGlass.rotation.y = side * -0.22;
    mirrorGroup.add(mGlass);
    bodyGroup.add(mirrorGroup);
  }

  // Крыша + ливрея
  const roofMain = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.036, 1.42), bodyPaintMat);
  roofMain.position.set(0, yRoof + 0.006, 0.55);
  bodyGroup.add(roofMain);

  const roofDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.10, 1.34), topLiveryMat);
  roofDecal.rotation.x = -Math.PI / 2;
  roofDecal.position.set(0, yRoof + 0.026, 0.55);
  bodyGroup.add(roofDecal);

  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.055), bodyPaintMat);
  frontHeader.position.set(0, yRoof - 0.002, -0.14);
  bodyGroup.add(frontHeader);

  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.045, 0.07), bodyPaintMat);
  rearHeader.position.set(0, yRoof - 0.004, 1.24);
  bodyGroup.add(rearHeader);

  // Лобовое стекло + солнцезащитная полоса + дворники
  const wsBL = [-xBelt + 0.035, yBelt + 0.005, -0.71], wsBR = [xBelt - 0.035, yBelt + 0.005, -0.71];
  const wsTR = [xRoof - 0.025, yRoof - 0.01, -0.15], wsTL = [-xRoof + 0.025, yRoof - 0.01, -0.15];
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(wsBR, wsBL, wsTL, wsTR), glassMat));

  const ssBL = lerp3(wsBL, wsTL, 0.78), ssBR = lerp3(wsBR, wsTR, 0.78);
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(
    [ssBR[0], ssBR[1], ssBR[2] - 0.003], [ssBL[0], ssBL[1], ssBL[2] - 0.003],
    [wsTL[0], wsTL[1], wsTL[2] - 0.003], [wsTR[0], wsTR[1], wsTR[2] - 0.003]
  ), sunStripMat));

  for (const wx of [-0.34, 0.14]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.011, 0.013), trimBlackMat);
    wiper.position.set(wx + 0.15, yBelt + 0.032, -0.705);
    wiper.rotation.z = 0.08;
    bodyGroup.add(wiper);
  }

  // Заднее стекло + нити обогрева
  const rwBL = [-xBelt + 0.04, yBelt + 0.01, 1.66], rwBR = [xBelt - 0.04, yBelt + 0.01, 1.66];
  const rwTR = [xRoof - 0.03, yRoof - 0.01, 1.24], rwTL = [-xRoof + 0.03, yRoof - 0.01, 1.24];
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(rwBL, rwBR, rwTR, rwTL), glassMat));

  const defrosterMat = new THREE.MeshBasicMaterial({ color: 0xb85c28, transparent: true, opacity: 0.42 });
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const pL = lerp3(rwBL, rwTL, t), pR = lerp3(rwBR, rwTR, t);
    const lineM = new THREE.Mesh(new THREE.BoxGeometry((pR[0] - pL[0]) * 0.84, 0.003, 0.003), defrosterMat);
    lineM.position.set(0, pL[1], pL[2] + 0.004);
    bodyGroup.add(lineM);
  }

  // =========================================================================
  // 5. АГРЕССИВНЫЙ ПЕРЕДОК WRC: LED-ФАРЫ, ОГРОМНАЯ ПАСТЬ, КАНАРДЫ И СПЛИТТЕР
  // =========================================================================
  // Верхняя узкая решётка между фарами с шильдиком
  const upperNose = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.08), trimBlackMat);
  upperNose.position.set(0, 0.655, -1.89);
  bodyGroup.add(upperNose);

  const badgeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.02), accentPaintMat);
  badgeAccent.position.set(0, 0.655, -1.932);
  bodyGroup.add(badgeAccent);

  // Агрессивные угловые LED-фары с DRL-лезвиями и линзованными модулями
  for (const side of [-1, 1]) {
    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.135, 0.11), trimBlackMat);
    lampHousing.position.set(side * 0.57, 0.655, -1.875);
    lampHousing.rotation.y = side * -0.18;
    bodyGroup.add(lampHousing);

    // Нижняя L-образная светодиодная полоса DRL
    const drlLower = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.02), drlMat);
    drlLower.position.set(side * 0.56, 0.605, -1.925);
    drlLower.rotation.y = side * -0.18;
    drlLower.rotation.z = side * 0.06;
    bodyGroup.add(drlLower);

    // Внешний косой клык DRL
    const drlOuter = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.10, 0.02), drlMat);
    drlOuter.position.set(side * 0.725, 0.66, -1.898);
    drlOuter.rotation.z = side * -0.22;
    bodyGroup.add(drlOuter);

    // Две квадратные LED-линзы внутри фары
    for (const px of [0.47, 0.60]) {
      const proj = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.025), projectorMat);
      proj.position.set(side * px, 0.665, -1.925);
      proj.rotation.y = side * -0.18;
      bodyGroup.add(proj);
    }

    // Боковые клыки переднего бампера + карбоновые канарды (dive planes)
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.16), bodyPaintMat);
    cheek.position.set(side * 0.67, 0.405, -1.87);
    bodyGroup.add(cheek);

    // Вертикальная воздушная шторка (air curtain)
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.03), grilleMat);
    curtain.position.set(side * 0.72, 0.40, -1.948);
    bodyGroup.add(curtain);

    // Двойные карбоновые канарды на углах бампера
    for (const cy of [0.34, 0.46]) {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.014, 0.16), carbonMat);
      canard.position.set(side * 0.87, cy, -1.86);
      canard.rotation.z = side * 0.24;
      canard.rotation.y = side * 0.18;
      bodyGroup.add(canard);
    }
  }

  // Огромный центральный трапециевидный воздухозаборник с видимым интеркулером
  const mouthBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.32, 0.04), linerMat);
  mouthBack.position.set(0, 0.385, -1.80);
  bodyGroup.add(mouthBack);

  const icCore = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.06), aluminumMat);
  icCore.position.set(0, 0.38, -1.855);
  bodyGroup.add(icCore);

  const mouthMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.30), grilleMat);
  mouthMesh.rotation.y = Math.PI;
  mouthMesh.position.set(0, 0.385, -1.915);
  bodyGroup.add(mouthMesh);

  // Карбоновая рамка и развитый многоплоскостной сплиттер с боковыми шайбами и тягами
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.024, 0.28), carbonMat);
  frontSplitter.position.set(0, 0.215, -1.925);
  bodyGroup.add(frontSplitter);

  for (const side of [-1, 1]) {
    const splitterFin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.11, 0.24), carbonMat);
    splitterFin.position.set(side * 0.925, 0.265, -1.91);
    bodyGroup.add(splitterFin);

    bodyGroup.add(buildStrutBetween([side * 0.36, 0.225, -2.02], [side * 0.36, 0.535, -1.93], 0.010, 0.010, chromeMat));
  }

  // Передняя поперечина бампера с номерным знаком
  const bumperBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.075, 0.14), bodyPaintMat);
  bumperBar.position.set(0, 0.56, -1.89);
  bodyGroup.add(bumperBar);

  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.12 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.082, 0.014), plateMat);
  frontPlate.position.set(0, 0.555, -1.966);
  bodyGroup.add(frontPlate);

  // =========================================================================
  // 6. КОРМА WRC: LED-ПОЛОСА, ДИФФУЗОР ВЕНТУРИ, ЦЕНТРАЛЬНЫЙ ВЫХЛОП И FIA RAIN LIGHT
  // =========================================================================
  const hatchLower = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.38, 0.22), bodyPaintMat);
  hatchLower.position.set(0, 0.69, 1.76);
  bodyGroup.add(hatchLower);

  // Чёрная глянцевая перемычка через всю корму с непрерывной LED-линией
  const rearLightBarHousing = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.14, 0.045), trimBlackMat);
  rearLightBarHousing.position.set(0, 0.72, 1.87);
  bodyGroup.add(rearLightBarHousing);

  const ledStripMain = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.028, 0.018), tailLedMat);
  ledStripMain.position.set(0, 0.73, 1.895);
  bodyGroup.add(ledStripMain);

  // C-образные угловые секции LED-фонарей
  for (const side of [-1, 1]) {
    const cTop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.02), tailLedMat);
    cTop.position.set(side * 0.58, 0.768, 1.895);
    bodyGroup.add(cTop);
    const cBot = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.024, 0.02), tailLedMat);
    cBot.position.set(side * 0.58, 0.675, 1.895);
    bodyGroup.add(cBot);
    const cOut = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.115, 0.02), tailLedMat);
    cOut.position.set(side * 0.73, 0.72, 1.895);
    bodyGroup.add(cOut);
  }

  // Задний номерной знак
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.095, 0.015), plateMat);
  rearPlate.position.set(0, 0.56, 1.878);
  bodyGroup.add(rearPlate);

  // Широкий задний бампер с боковыми вытяжными прорезями
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.80, 0.24, 0.18), bodyPaintMat);
  rearBumper.position.set(0, 0.42, 1.82);
  bodyGroup.add(rearBumper);

  // Агрессивный карбоновый диффузор Вентури (6 глубоких килей)
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.14, 0.18), carbonMat);
  diffuser.position.set(0, 0.275, 1.84);
  bodyGroup.add(diffuser);

  for (const fx of [-0.62, -0.38, -0.18, 0.18, 0.38, 0.62]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.13, 0.21), trimBlackMat);
    fin.position.set(fx, 0.265, 1.86);
    bodyGroup.add(fin);
  }

  // Центральный титановый выхлоп WRC + светодиодный дождевой фонарь FIA
  const centerExhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.052, 0.16, 18), titaniumMat);
  centerExhaust.rotation.x = Math.PI / 2;
  centerExhaust.position.set(0, 0.265, 1.92);
  bodyGroup.add(centerExhaust);

  const exhaustInner = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.04, 16), linerMat);
  exhaustInner.rotation.x = Math.PI / 2;
  exhaustInner.position.set(0, 0.265, 1.985);
  bodyGroup.add(exhaustInner);

  const rainLightFrame = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.025), trimBlackMat);
  rainLightFrame.position.set(0, 0.365, 1.915);
  bodyGroup.add(rainLightFrame);
  const rainLight = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.03, 0.015), rainLightMat);
  rainLight.position.set(0, 0.365, 1.926);
  bodyGroup.add(rainLight);

  // =========================================================================
  // 7. ФИРМЕННОЕ ДВУХЭТАЖНОЕ АНТИКРЫЛО WRC RALLY1 (ВСТРОЕНО В КУЗОВ APEX)
  // =========================================================================
  const wrcWing = new THREE.Group();
  wrcWing.name = 'WrcDualWing';
  wrcWing.position.set(0, 1.32, 1.24);

  // Верхняя основная плоскость крыла
  const upperPlane = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.036, 0.28), carbonMat);
  upperPlane.position.set(0, 0.135, 0.24);
  upperPlane.rotation.x = 0.16;
  wrcWing.add(upperPlane);

  // Закрылок Герни (Gurney flap) на задней кромке
  const gurney = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.024, 0.014), accentPaintMat);
  gurney.position.set(0, 0.172, 0.375);
  wrcWing.add(gurney);

  // Нижняя дополнительная плоскость крыла (bi-plane WRC)
  const lowerPlane = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.028, 0.22), accentPaintMat);
  lowerPlane.position.set(0, 0.035, 0.26);
  lowerPlane.rotation.x = 0.22;
  wrcWing.add(lowerPlane);

  // Высокие боковые торцевые шайбы и центральные пилоны "лебединая шея"
  for (const side of [-1, 1]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.28, 0.42), bodyPaintMat);
    endplate.position.set(side * 0.71, 0.07, 0.22);
    wrcWing.add(endplate);

    const endAccent = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.045, 0.38), accentPaintMat);
    endAccent.position.set(side * 0.71, 0.18, 0.22);
    wrcWing.add(endAccent);

    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.17, 0.16), carbonMat);
    pylon.position.set(side * 0.34, 0.06, 0.14);
    pylon.rotation.x = -0.25;
    wrcWing.add(pylon);
  }
  bodyGroup.add(wrcWing);

  root.add(bodyGroup);

  // =========================================================================
  // 8. МОДУЛЬНАЯ СБОРКА С МОДЕЛЯМИ #1, #2, #3 И #4
  // =========================================================================
  const modulesGroup = new THREE.Group();
  modulesGroup.name = 'AttachedModules';
  const wheels = [];
  let lightPod = null;
  let aeroKit = null;
  let cabinShell = null;

  if (assembleFull) {
    // #1 Колёса RallyWheel (асфальтово-гравийный микс, 18" низкий профиль)
    const wheelPreset =
      livery === 'nightCarbonNeon' ? 'tarmacGraphite' :
      livery === 'worksYellowBlue' ? 'gravelGold' : 'gravelWhite';

    for (const wp of APEX_ANCHORS.wheelPositions) {
      const wheel = createRallyWheel({
        preset: wheelPreset,
        side: wp.side,
        isFront: wp.isFront,
        isLegacyGL
      });
      wheel.name = `Wheel_${wp.name}`;
      wheel.position.set(wp.x, wp.y, wp.z);
      modulesGroup.add(wheel);
      wheels.push(wheel);
    }

    // #2 Опциональная ночная люстра WRC Carbon
    if (includeLightPod) {
      lightPod = createRallyLightPod({
        preset: 'wrcCarbon',
        lightsOn: headlightsOn,
        withBeamCones: false,
        isLegacyGL
      });
      lightPod.position.set(...APEX_ANCHORS.lightPodPos);
      lightPod.rotation.x = APEX_ANCHORS.lightPodRotX;
      lightPod.scale.setScalar(0.88);
      modulesGroup.add(lightPod);
    }

    // #3 Аэрообвес: крышной воздухозаборник, антенна, брызговики, проушина
    const aeroTheme =
      livery === 'alpineBlueWhite' ? 'alpineBlue' :
      livery === 'worksYellowBlue' ? 'worksYellow' :
      livery === 'nightCarbonNeon' ? 'carbonStealth' : 'stradaRed';

    aeroKit = createRallyAeroKit({ theme: aeroTheme, isLegacyGL });
    if (aeroKit.userData.parts?.hatchWing) aeroKit.userData.parts.hatchWing.visible = false; // у Apex своё двухэтажное WRC-крыло
    if (aeroKit.userData.parts?.sedanWing) aeroKit.userData.parts.sedanWing.visible = false;
    if (aeroKit.userData.parts?.hoodScoop) aeroKit.userData.parts.hoodScoop.visible = false;
    if (aeroKit.userData.parts?.exhaust) aeroKit.userData.parts.exhaust.visible = false; // у Apex центральный выхлоп в диффузоре

    if (aeroKit.userData.parts?.roofScoop) {
      aeroKit.userData.parts.roofScoop.position.set(...APEX_ANCHORS.roofScoopPos);
      aeroKit.userData.parts.roofScoop.scale.setScalar(0.90);
    }
    if (aeroKit.userData.parts?.antenna) {
      aeroKit.userData.parts.antenna.position.set(...APEX_ANCHORS.antennaPos);
    }
    if (aeroKit.userData.parts?.towHook) {
      aeroKit.userData.parts.towHook.position.set(...APEX_ANCHORS.towHookPos);
    }
    if (aeroKit.userData.parts?.mudflap) {
      const baseFlap = aeroKit.userData.parts.mudflap;
      baseFlap.visible = false;
      for (const wp of APEX_ANCHORS.wheelPositions) {
        const flap = baseFlap.clone();
        flap.visible = true;
        flap.position.set(wp.x + wp.side * 0.02, 0.16, wp.z + 0.38);
        modulesGroup.add(flap);
      }
    }
    modulesGroup.add(aeroKit);

    // #4 Видимый салон с каркасом безопасности FIA
    cabinShell = createExteriorCabinShell({
      preset: livery === 'nightCarbonNeon' ? 'carbonNeon' : 'worksRed',
      isLegacyGL
    });
    cabinShell.position.set(...APEX_ANCHORS.cabinPos);
    cabinShell.scale.set(0.92, 0.93, 0.92);
    modulesGroup.add(cabinShell);
  }

  root.add(modulesGroup);

  root.traverse((obj) => {
    if (obj.isMesh && obj.material !== glassMat) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  root.userData = {
    modelId: 'Car_ApexHatch',
    livery,
    anchors: APEX_ANCHORS,
    bodyGroup,
    modulesGroup,
    wheels,
    lightPod,
    aeroKit,
    cabinShell,
    setSteerAngle(rad) {
      for (const w of wheels) {
        if (w.position.z < 0 && w.userData?.setSteerAngle) {
          // Real Ackermann geometry: inner front wheel turns ~12% sharper than outer wheel
          const isInner = (rad > 0 && w.position.x < 0) || (rad < 0 && w.position.x > 0);
          w.userData.setSteerAngle(rad * (isInner ? 1.08 : 0.95));
        }
      }
    },
    spinWheels(deltaRad, lockRear = false) {
      for (const w of wheels) {
        if (lockRear && w.position.z > 0) continue; // Rear wheels physically lock on handbrake!
        if (w.userData?.spin) w.userData.spin(deltaRad);
      }
    },
    setLights(headOn, brakeOn) {
      drlMat.emissive.setHex(headOn ? 0xd8f6ff : 0x000000);
      drlMat.emissiveIntensity = headOn ? 3.2 : 0.0;
      projectorMat.emissive.setHex(headOn ? 0xeef9ff : 0x000000);
      projectorMat.emissiveIntensity = headOn ? 2.6 : 0.0;
      tailLedMat.emissiveIntensity = brakeOn ? 3.4 : (headOn ? 1.6 : 0.2);
      rainLightMat.emissiveIntensity = headOn ? 2.8 : 0.15;
      if (lightPod?.userData?.setLights) lightPod.userData.setLights(headOn, headOn ? 1.0 : 0.0);
    },
    setModulesVisible(visible) {
      modulesGroup.visible = visible;
    }
  };

  return root;
}
