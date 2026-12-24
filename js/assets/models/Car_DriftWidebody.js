/**
 * NEON RALLY 3D — Модель №10: Car_DriftWidebody (DRIFT MONSTER — Широкофюзеляжное дрифт-купе)
 *
 * Референс: DRIFT MONSTER (карусель гаража 1000039658.jpg).
 * Каноническая система координат:
 *   -Z = Вперёд (нос, -2.18м), +Z = Назад (корма, +2.18м), +X = Право, -X = Лево, +Y = Вверх.
 *   Плоскость земли: y = 0. Колёсная база: 2.62м (перед -1.31м, зад +1.31м), колея: 1.68м (±0.84м).
 *
 * Архитектура Ultra:
 *   - Низкое 2-дверное фастбэк-купе (крыша 1.225м) с полой остеклённой кабиной и видимым каркасом (#4)
 *   - Экстремальные клёпаные расширители арок (Pandem / Rocket Bunny) с 7 заклёпками на крыло и открытой вытяжкой
 *   - Длинный капот с карбоновым воздуховодом и двойными титановыми выхлопными трубами вестгейта (hood-exit)
 *   - Открытый передок с трубчатым краш-баром (bash bar), огромным интеркулером, маслокулером и LED-оптикой
 *   - Задний трубчатый баш-бар, массивный 6-килевый диффузор, двойной титановый выхлоп-дробовик с синим обжигом
 *     и высокое карбоновое GT-антикрыло с креплением в шасси (chassis-mounted wing)
 *   - Глубокие дрифт-диски с отрицательным развалом и бесшовная сборка с Моделями #1–#4 по DRIFT_ANCHORS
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
import { createRallyAeroKit } from './RallyAeroKit.js';
import { createExteriorCabinShell } from './ExteriorCabinShell.js';

export const DRIFT_ANCHORS = {
  wheelPositions: [
    { name: 'FL', x: -0.84, y: 0.34, z: -1.31, isFront: true,  side: -1, camber:  0.075 },
    { name: 'FR', x:  0.84, y: 0.34, z: -1.31, isFront: true,  side:  1, camber: -0.075 },
    { name: 'RL', x: -0.84, y: 0.34, z:  1.31, isFront: false, side: -1, camber:  0.040 },
    { name: 'RR', x:  0.84, y: 0.34, z:  1.31, isFront: false, side:  1, camber: -0.040 }
  ],
  roofScoopPos: [0, 1.24, 0.04],
  antennaPos: [0.0, 1.235, 0.72],
  towHookPos: [0.44, 0.25, -2.14],
  cabinPos: [0, 0.11, 0.12]
};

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

function buildCoupeSidePanel(side, zStart, zEnd, mat) {
  const len = zEnd - zStart;
  const s = new THREE.Shape();
  s.moveTo(0.72, 0.21);
  s.lineTo(0.84, 0.24);
  s.lineTo(0.87, 0.42);
  s.lineTo(0.845, 0.58);
  s.lineTo(0.875, 0.72);
  s.lineTo(0.785, 0.815);
  s.lineTo(0.72, 0.815);
  s.lineTo(0.70, 0.21);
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
 * Экстремальный клёпаный расширитель арки (Pandem / Rocket Bunny) с 7 серебристыми болтами
 * и открытой задней кромкой сброса воздуха.
 */
function buildRivetedOverfender(side, zCenter, isFront, paintMat, accentMat, carbonMat, chromeMat, linerMat) {
  const g = new THREE.Group();
  g.position.set(0, 0, zCenter);

  const hw = isFront ? 0.52 : 0.56;
  const topY = isFront ? 0.785 : 0.825;
  const baseY = 0.21;
  const flareOut = isFront ? 0.14 : 0.16; // экстремальный вылет до ±0.98м!

  const s = new THREE.Shape();
  s.moveTo(-hw, baseY);
  s.quadraticCurveTo(-hw + 0.05, topY - 0.01, -hw + 0.18, topY);
  s.lineTo(hw - 0.16, topY);
  s.quadraticCurveTo(hw - 0.04, topY - 0.01, hw, baseY);
  s.lineTo(0.43, baseY);
  s.lineTo(0.405, 0.46);
  s.quadraticCurveTo(0.34, 0.72, 0.0, 0.745);
  s.quadraticCurveTo(-0.34, 0.72, -0.405, 0.46);
  s.lineTo(-0.43, baseY);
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
  flareMesh.position.x = side > 0 ? 0.80 : -(0.80 + flareOut);
  g.add(flareMesh);

  // 7 видимых серебристых заклёпок/болтов по дуге расширителя
  for (let i = 0; i < 7; i++) {
    const a = 0.22 + (i / 6) * (Math.PI - 0.44);
    const rx = side * (0.80 + flareOut * 0.72);
    const ry = 0.34 + Math.sin(a) * 0.435;
    const rz = -Math.cos(a) * 0.455;
    const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.018, 6), chromeMat);
    rivet.rotation.z = Math.PI / 2;
    rivet.position.set(rx, ry, rz);
    g.add(rivet);
  }

  // Карбоновая кромка арки
  const lipGeo = new THREE.TorusGeometry(0.415, 0.014, 8, 24, Math.PI * 1.06);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, carbonMat);
  lip.position.set(side * (0.80 + flareOut), 0.34, 0);
  lip.rotation.x = -Math.PI * 0.03;
  g.add(lip);

  // Подкрылок
  const liner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.38, 22, 1, true, 0, Math.PI),
    linerMat
  );
  liner.rotation.z = Math.PI / 2;
  liner.position.set(side * 0.76, 0.34, 0);
  g.add(liner);

  // Акцентный кант по верху арки
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.014, hw * 1.25), accentMat);
  stripe.position.set(side * (0.80 + flareOut * 0.55), topY + 0.015, 0);
  stripe.rotation.z = side * -0.22;
  g.add(stripe);

  return g;
}

/**
 * Главный фабричный метод Модели №10: Car_DriftWidebody
 */
export function createCarDriftWidebody(options = {}) {
  const {
    livery = 'nightCarbonNeon',
    assembleFull = true,
    headlightsOn = true,
    brakeLightsOn = false,
    underglowOn = true,
    isLegacyGL = false
  } = options;

  const cfg = LIVERY_PRESETS[livery] || LIVERY_PRESETS.nightCarbonNeon;
  const root = new THREE.Group();
  root.name = 'Car_DriftWidebody';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'ChassisBody';

  // --- Текстуры ---
  const sideTex = createSideLiveryTexture(livery);
  const topTex = createTopLiveryTexture(livery);
  const meshTex = createHoneycombMeshTextures(128);
  const carbonTex = createCarbonWeaveTextures(128);
  const plateTex = createLicensePlateTexture(cfg.plateText || 'DRIFT 99');

  // --- Материалы ---
  const makePaintMat = (colorHex, mapTex = null) => {
    if (!isLegacyGL) {
      return new THREE.MeshPhysicalMaterial({
        color: mapTex ? 0xffffff : colorHex,
        map: mapTex || null,
        metalness: 0.30,
        roughness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05
      });
    }
    return new THREE.MeshStandardMaterial({
      color: mapTex ? 0xffffff : colorHex,
      map: mapTex || null,
      metalness: 0.32,
      roughness: 0.24
    });
  };

  const bodyPaintMat = makePaintMat(cfg.base);
  const accentPaintMat = makePaintMat(cfg.accent1);
  const accent2Mat = makePaintMat(cfg.accent2);
  const sideLiveryMat = makePaintMat(0xffffff, sideTex);
  const topLiveryMat = makePaintMat(0xffffff, topTex);

  const trimBlackMat = new THREE.MeshStandardMaterial({ color: 0x13171e, metalness: 0.24, roughness: 0.68 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0d0f14, metalness: 0.05, roughness: 0.90 });
  const linerMat = new THREE.MeshStandardMaterial({ color: 0x080a0e, metalness: 0.05, roughness: 0.96, side: THREE.DoubleSide });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex.map, bumpMap: carbonTex.bumpMap, bumpScale: 0.009, metalness: 0.36, roughness: 0.28
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe8f0f8, metalness: 0.96, roughness: 0.08 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, metalness: 0.88, roughness: 0.24 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x9aaec4, metalness: 0.92, roughness: 0.18 });
  const burntBlueMat = new THREE.MeshStandardMaterial({ color: 0x2d6bff, metalness: 0.92, roughness: 0.16 });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: meshTex.map, bumpMap: meshTex.bumpMap, bumpScale: 0.015, color: 0x1e242e, metalness: 0.45, roughness: 0.48
  });

  const glassMat = !isLegacyGL
    ? new THREE.MeshPhysicalMaterial({
        color: 0x081320, metalness: 0.12, roughness: 0.04,
        clearcoat: 1.0, clearcoatRoughness: 0.02,
        transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        color: 0x0d1a2a, metalness: 0.3, roughness: 0.10,
        transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide
      });

  const sunStripMat = new THREE.MeshStandardMaterial({ color: cfg.accent1, roughness: 0.30, side: THREE.DoubleSide });

  const neonHeadMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(headlightsOn ? (cfg.accent2 || 0x00e5ff) : 0x000000),
    emissiveIntensity: headlightsOn ? 3.2 : 0.0,
    roughness: 0.08
  });
  const neonTailMat = new THREE.MeshStandardMaterial({
    color: 0xff1e56,
    emissive: new THREE.Color(0xff1448),
    emissiveIntensity: brakeLightsOn ? 3.6 : (headlightsOn ? 1.8 : 0.2),
    roughness: 0.12
  });
  const underglowMat = new THREE.MeshStandardMaterial({
    color: cfg.accent2 || 0x00e5ff,
    emissive: new THREE.Color(cfg.accent2 || 0x00e5ff),
    emissiveIntensity: underglowOn ? 3.0 : 0.0,
    transparent: true,
    opacity: underglowOn ? 0.92 : 0.0
  });

  // =========================================================================
  // 1. КАРБОНОВОЕ ДНИЩЕ, НЕОНОВАЯ ПОДСВЕТКА И ВНУТРЕННЯЯ ВАННА
  // =========================================================================
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 4.02), carbonMat);
  floorPan.position.set(0, 0.205, 0.0);
  bodyGroup.add(floorPan);

  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.48, 3.76), linerMat);
  innerTub.position.set(0, 0.47, 0.0);
  bodyGroup.add(innerTub);

  // Скрытые светодиодные трубки неоновой подсветки днища
  for (const side of [-1, 1]) {
    const uStrip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 2.30), underglowMat);
    uStrip.position.set(side * 0.78, 0.185, 0.0);
    bodyGroup.add(uStrip);
  }

  // =========================================================================
  // 2. БОКОВИНЫ 2-ДВЕРНОГО КУПЕ, БАРДЖБОРДЫ И КЛЁПАНЫЕ АРКИ PANDEM
  // =========================================================================
  for (const side of [-1, 1]) {
    bodyGroup.add(buildCoupeSidePanel(side, -0.84,  0.84, bodyPaintMat));
    bodyGroup.add(buildCoupeSidePanel(side, -2.08, -1.76, bodyPaintMat));
    bodyGroup.add(buildCoupeSidePanel(side,  1.80,  2.06, bodyPaintMat));

    const fUp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.095, 1.02), bodyPaintMat);
    fUp.position.set(side * 0.76, 0.755, -1.31);
    fUp.rotation.x = -0.075;
    bodyGroup.add(fUp);

    const rUp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.105, 1.12), bodyPaintMat);
    rUp.position.set(side * 0.76, 0.805, 1.32);
    bodyGroup.add(rUp);

    const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 0.48), sideLiveryMat);
    sideDecal.position.set(side * 0.882, 0.53, 0.0);
    sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(sideDecal);

    // Широкий карбоновый порог с вертикальным задним плавником
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 1.66), bodyPaintMat);
    skirt.position.set(side * 0.89, 0.25, 0.0);
    bodyGroup.add(skirt);
    const skirtExt = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.02, 1.68), carbonMat);
    skirtExt.position.set(side * 0.92, 0.195, 0.0);
    bodyGroup.add(skirtExt);
    const skirtFin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.16, 0.26), carbonMat);
    skirtFin.position.set(side * 1.00, 0.27, 0.62);
    bodyGroup.add(skirtFin);

    // Зазоры 2-дверного купе и утопленная ручка
    for (const seamZ of [-0.74, 0.48]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.52, 0.008), trimBlackMat);
      seam.position.set(side * 0.878, 0.53, seamZ);
      bodyGroup.add(seam);
    }
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.12), trimBlackMat);
    handle.position.set(side * 0.882, 0.70, 0.34);
    bodyGroup.add(handle);

    bodyGroup.add(buildRivetedOverfender(side, -1.31, true, bodyPaintMat, accentPaintMat, carbonMat, chromeMat, linerMat));
    bodyGroup.add(buildRivetedOverfender(side,  1.31, false, bodyPaintMat, accentPaintMat, carbonMat, chromeMat, linerMat));
  }

  // =========================================================================
  // 3. ДЛИННЫЙ КАРБОНОВЫЙ КАПОТ С ВЕСТГЕЙТ-ТРУБАМИ (HOOD-EXIT SCREAMERS!)
  // =========================================================================
  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.048, 1.42), carbonMat);
  hoodMain.position.set(0, 0.755, -1.38);
  hoodMain.rotation.x = 0.085;
  bodyGroup.add(hoodMain);

  // Боковые окрашенные кромки капота (двухцветный дрифт-стиль)
  for (const side of [-1, 1]) {
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.052, 1.40), bodyPaintMat);
    edge.position.set(side * 0.66, 0.755, -1.38);
    edge.rotation.x = 0.085;
    bodyGroup.add(edge);

    const hVent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.018, 0.38), trimBlackMat);
    hVent.position.set(side * 0.32, 0.788, -1.36);
    hVent.rotation.x = 0.085;
    bodyGroup.add(hVent);
    for (let s = 0; s < 5; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.015), accentPaintMat);
      slat.position.set(side * 0.32, 0.796, -1.50 + s * 0.068);
      slat.rotation.x = 0.38;
      bodyGroup.add(slat);
    }

    // Две титановые трубы выхлопа вестгейта, торчащие прямо из капота!
    const screamer = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 16), titaniumMat);
    screamer.position.set(side * 0.14, 0.805, -1.62);
    screamer.rotation.x = -0.35;
    bodyGroup.add(screamer);
    const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.006, 8, 16), burntBlueMat);
    sRing.rotation.x = Math.PI / 2 - 0.35;
    sRing.position.set(side * 0.14, 0.868, -1.595);
    bodyGroup.add(sRing);

    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.085), chromeMat);
    latch.position.set(side * 0.56, 0.715, -1.96);
    latch.rotation.x = 0.085;
    bodyGroup.add(latch);
  }

  const cowlPanel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.028, 0.14), trimBlackMat);
  cowlPanel.position.set(0, 0.81, -0.66);
  bodyGroup.add(cowlPanel);

  // =========================================================================
  // 4. НИЗКАЯ ПОЛАЯ ФАСТБЭК-КАБИНА КУПЕ (крыша 1.225м!)
  // =========================================================================
  const yBelt = 0.815;
  const yRoof = 1.225;
  const xBelt = 0.78;
  const xRoof = 0.59;
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  for (const side of [-1, 1]) {
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.01), yBelt, -0.64], [side * (xRoof - 0.005), yRoof, -0.02], 0.045, 0.06, trimBlackMat));
    bodyGroup.add(buildStrutBetween([side * xBelt, yBelt, 0.44], [side * xRoof, yRoof, 0.48], 0.03, 0.075, trimBlackMat));
    // Пологая дуга фастбэка от крыши к самой корме (z = +0.86 -> +1.72)
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.015), yBelt, 1.72], [side * (xRoof - 0.01), yRoof, 0.86], 0.065, 0.08, bodyPaintMat));

    const cQuarterGeo = buildQuadGeo(
      side > 0 ? [xBelt, yBelt, 1.72] : [-xBelt, yBelt, 1.18],
      side > 0 ? [xBelt, yBelt, 1.18] : [-xBelt, yBelt, 1.72],
      side > 0 ? [xRoof, yRoof, 0.74] : [-xRoof, yRoof, 0.86],
      side > 0 ? [xRoof, yRoof, 0.86] : [-xRoof, yRoof, 0.74]
    );
    bodyGroup.add(new THREE.Mesh(cQuarterGeo, bodyPaintMat));

    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.036, 0.92), bodyPaintMat);
    roofRail.position.set(side * (xRoof - 0.012), yRoof - 0.004, 0.42);
    bodyGroup.add(roofRail);

    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 2.36), rubberMat);
    beltTrim.position.set(side * (xBelt + 0.004), yBelt, 0.54);
    bodyGroup.add(beltTrim);

    const xB = side * (xBelt - 0.012), xR = side * (xRoof - 0.012);
    const makeSidePane = (zFB, zBB, zFR, zBR) => {
      const p1 = [xB, yBelt + 0.005, zFB], p2 = [xB, yBelt + 0.005, zBB];
      const p3 = [xR, yRoof - 0.01, zBR], p4 = [xR, yRoof - 0.01, zFR];
      return new THREE.Mesh(side > 0 ? buildQuadGeo(p2, p1, p4, p3) : buildQuadGeo(p1, p2, p3, p4), glassMat);
    };
    bodyGroup.add(makeSidePane(-0.60, 0.42, -0.01, 0.46));
    bodyGroup.add(makeSidePane(0.46, 1.16, 0.50, 0.74));

    // Карбоновые компактные дрифт-зеркала (Ganador стиль)
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.81, 0.84, -0.42);
    mirrorGroup.add(buildStrutBetween([0, 0, 0], [side * 0.10, 0.045, 0.02], 0.02, 0.04, carbonMat));
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.062, 0.065), carbonMat);
    housing.position.set(side * 0.11, 0.052, 0.02);
    housing.rotation.y = side * -0.24;
    mirrorGroup.add(housing);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.105, 0.046), chromeMat);
    mGlass.position.set(side * 0.11, 0.052, 0.055);
    mGlass.rotation.y = side * -0.24;
    mirrorGroup.add(mGlass);
    bodyGroup.add(mirrorGroup);
  }

  // Карбоновая крыша купе + декаль
  const roofMain = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.032, 0.90), carbonMat);
  roofMain.position.set(0, yRoof + 0.005, 0.42);
  bodyGroup.add(roofMain);

  const roofDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.82), topLiveryMat);
  roofDecal.rotation.x = -Math.PI / 2;
  roofDecal.position.set(0, yRoof + 0.023, 0.42);
  bodyGroup.add(roofDecal);

  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.038, 0.05), bodyPaintMat);
  frontHeader.position.set(0, yRoof - 0.002, -0.02);
  bodyGroup.add(frontHeader);
  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.038, 0.06), bodyPaintMat);
  rearHeader.position.set(0, yRoof - 0.003, 0.86);
  bodyGroup.add(rearHeader);

  // Сильно наклонённое лобовое стекло + солнцезащитная полоса
  const wsBL = [-xBelt + 0.035, yBelt + 0.005, -0.63], wsBR = [xBelt - 0.035, yBelt + 0.005, -0.63];
  const wsTR = [xRoof - 0.025, yRoof - 0.01, -0.03], wsTL = [-xRoof + 0.025, yRoof - 0.01, -0.03];
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(wsBR, wsBL, wsTL, wsTR), glassMat));
  const ssBL = lerp3(wsBL, wsTL, 0.78), ssBR = lerp3(wsBR, wsTR, 0.78);
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(
    [ssBR[0], ssBR[1], ssBR[2] - 0.003], [ssBL[0], ssBL[1], ssBL[2] - 0.003],
    [wsTL[0], wsTL[1], wsTL[2] - 0.003], [wsTR[0], wsTR[1], wsTR[2] - 0.003]
  ), sunStripMat));

  // Пологое заднее фастбэк-стекло (от z=0.86 до z=1.72)
  const rwBL = [-xBelt + 0.04, yBelt + 0.005, 1.72], rwBR = [xBelt - 0.04, yBelt + 0.005, 1.72];
  const rwTR = [xRoof - 0.03, yRoof - 0.01, 0.86], rwTL = [-xRoof + 0.03, yRoof - 0.01, 0.86];
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(rwBL, rwBR, rwTR, rwTL), glassMat));

  // =========================================================================
  // 5. ОТКРЫТЫЙ ДРИФТ-ПЕРЕДОК: БАШ-БАР, ОГРОМНЫЙ ИНТЕРКУЛЕР, LED-БРИТВЫ, СПЛИТТЕР
  // =========================================================================
  // Узкая агрессивная оптика с неоновыми LED-лезвиями
  for (const side of [-1, 1]) {
    const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.10), trimBlackMat);
    lampBox.position.set(side * 0.57, 0.615, -2.06);
    lampBox.rotation.y = side * -0.18;
    bodyGroup.add(lampBox);

    const ledBlade1 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.02), neonHeadMat);
    ledBlade1.position.set(side * 0.57, 0.635, -2.11);
    ledBlade1.rotation.y = side * -0.18;
    ledBlade1.rotation.z = side * -0.06;
    bodyGroup.add(ledBlade1);

    const ledBlade2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.02), neonHeadMat);
    ledBlade2.position.set(side * 0.59, 0.59, -2.11);
    ledBlade2.rotation.y = side * -0.18;
    bodyGroup.add(ledBlade2);

    // Боковые клыки бампера + двойные карбоновые канарды
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.16), bodyPaintMat);
    cheek.position.set(side * 0.72, 0.38, -2.04);
    bodyGroup.add(cheek);

    for (const cy of [0.31, 0.43]) {
      const canard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.18), carbonMat);
      canard.position.set(side * 0.92, cy, -2.02);
      canard.rotation.z = side * 0.25;
      canard.rotation.y = side * 0.16;
      bodyGroup.add(canard);
    }
  }

  // Огромный открытый фронтальный интеркулер + внешний маслокулер + трубчатый баш-бар!
  const icCore = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.08), aluminumMat);
  icCore.position.set(0, 0.36, -2.02);
  bodyGroup.add(icCore);
  for (let f = 0; f < 6; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.008, 0.085), trimBlackMat);
    fin.position.set(0, 0.26 + f * 0.04, -2.022);
    bodyGroup.add(fin);
  }
  // Трубчатый силовой баш-бар (bash bar) перед интеркулером
  const bashTop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.18, 10), accentPaintMat);
  bashTop.rotation.z = Math.PI / 2;
  bashTop.position.set(0, 0.52, -2.11);
  bodyGroup.add(bashTop);
  const bashBot = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.06, 10), accentPaintMat);
  bashBot.rotation.z = Math.PI / 2;
  bashBot.position.set(0, 0.36, -2.13);
  bodyGroup.add(bashBot);
  for (const bx of [-0.42, 0.42]) {
    bodyGroup.add(buildStrutBetween([bx, 0.36, -2.13], [bx, 0.52, -2.11], 0.024, 0.024, accentPaintMat));
  }

  // Гигантский карбоновый передний сплиттер с 4 тягами и торцевыми шайбами
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.024, 0.32), carbonMat);
  frontSplitter.position.set(0, 0.195, -2.11);
  bodyGroup.add(frontSplitter);
  for (const side of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.28), carbonMat);
    fin.position.set(side * 0.96, 0.25, -2.09);
    bodyGroup.add(fin);
  }
  for (const rx of [-0.52, -0.22, 0.22, 0.52]) {
    bodyGroup.add(buildStrutBetween([rx, 0.205, -2.23], [rx, 0.52, -2.11], 0.009, 0.009, chromeMat));
  }

  // =========================================================================
  // 6. КОРМА DRIFT MONSTER: CHASSIS-MOUNTED GT WING, LED-КОЛЬЦА, БАШ-БАР, ДВОЙНОЙ ДРОБОВИК
  // =========================================================================
  const trunkDeck = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.40), bodyPaintMat);
  trunkDeck.position.set(0, 0.80, 1.88);
  bodyGroup.add(trunkDeck);

  // Ducktail-накладка на кромке багажника
  const ducktail = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.075, 0.08), carbonMat);
  ducktail.position.set(0, 0.84, 2.05);
  ducktail.rotation.x = -0.35;
  bodyGroup.add(ducktail);

  const rearFascia = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.32, 0.18), trimBlackMat);
  rearFascia.position.set(0, 0.63, 2.00);
  bodyGroup.add(rearFascia);

  // 4 горящих неоновых LED-кольца (Skyline / Cyber-Drift стиль)
  for (const lx of [-0.62, -0.38, 0.38, 0.62]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.014, 10, 22), neonTailMat);
    ring.position.set(lx, 0.66, 2.095);
    bodyGroup.add(ring);
  }
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.12 });
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.015), plateMat);
  rearPlate.position.set(0, 0.64, 2.096);
  bodyGroup.add(rearPlate);

  // Урезанный задний бампер с открытым трубчатым баш-баром и огромным 6-килевым диффузором
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.18, 0.24), carbonMat);
  diffuser.position.set(0, 0.27, 2.04);
  bodyGroup.add(diffuser);
  for (const fx of [-0.68, -0.44, -0.20, 0.20, 0.44, 0.68]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.17, 0.28), trimBlackMat);
    fin.position.set(fx, 0.26, 2.06);
    bodyGroup.add(fin);
  }

  // Задний силовой баш-бар
  const rearBash = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.32, 10), accentPaintMat);
  rearBash.rotation.z = Math.PI / 2;
  rearBash.position.set(0, 0.44, 2.13);
  bodyGroup.add(rearBash);

  // Двойной титановый выхлоп-дробовик (shotgun dual tips) с синим обжигом
  for (const ex of [-0.30, -0.18]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.26, 16), titaniumMat);
    pipe.rotation.x = Math.PI / 2 - 0.14;
    pipe.position.set(ex, 0.25, 2.16);
    bodyGroup.add(pipe);
    const tipRing = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.007, 8, 16), burntBlueMat);
    tipRing.position.set(ex, 0.268, 2.288);
    bodyGroup.add(tipRing);
  }

  // =========================================================================
  // 7. ГИГАНТСКОЕ КАРБОНОВОЕ GT-АНТИКРЫЛО С КРЕПЛЕНИЕМ В ШАССИ (CHASSIS-MOUNTED)
  // =========================================================================
  const gtWing = new THREE.Group();
  gtWing.name = 'ChassisMountedGTWing';

  const wingMain = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.036, 0.34), carbonMat);
  wingMain.position.set(0, 1.24, 2.12);
  wingMain.rotation.x = 0.14;
  gtWing.add(wingMain);

  const gurney = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.024, 0.014), accentPaintMat);
  gurney.position.set(0, 1.28, 2.285);
  gtWing.add(gurney);

  for (const side of [-1, 1]) {
    // Высокие CNC-стойки от самого диффузора вверх к антикрылу
    const upright = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.86, 0.16), trimBlackMat);
    upright.position.set(side * 0.56, 0.81, 2.13);
    upright.rotation.x = -0.06;
    gtWing.add(upright);

    // Боковые карбоновые торцевые шайбы
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.30, 0.44), carbonMat);
    endplate.position.set(side * 0.88, 1.22, 2.12);
    gtWing.add(endplate);
    const epStripe = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.04, 0.40), accent2Mat);
    epStripe.position.set(side * 0.88, 1.33, 2.12);
    gtWing.add(epStripe);
  }
  bodyGroup.add(gtWing);

  root.add(bodyGroup);

  // =========================================================================
  // 8. МОДУЛЬНАЯ СБОРКА С МОДЕЛЯМИ #1, #3 И #4
  // =========================================================================
  const modulesGroup = new THREE.Group();
  modulesGroup.name = 'AttachedModules';
  const wheels = [];
  let aeroKit = null;
  let cabinShell = null;

  if (assembleFull) {
    const wheelPreset =
      livery === 'nightCarbonNeon' ? 'tarmacGraphite' :
      livery === 'worksYellowBlue' ? 'gravelGold' : 'tarmacBronze';

    for (const wp of DRIFT_ANCHORS.wheelPositions) {
      const wheel = createRallyWheel({
        preset: wheelPreset,
        side: wp.side,
        isFront: wp.isFront,
        isLegacyGL
      });
      wheel.name = `Wheel_${wp.name}`;
      wheel.position.set(wp.x, wp.y, wp.z);
      wheel.rotation.z = wp.camber; // Фирменный отрицательный развал дрифт-машины!
      modulesGroup.add(wheel);
      wheels.push(wheel);
    }

    const aeroTheme = livery === 'nightCarbonNeon' ? 'carbonStealth' : 'stradaRed';
    aeroKit = createRallyAeroKit({ theme: aeroTheme, isLegacyGL });
    for (const key of ['hatchWing', 'sedanWing', 'hoodScoop', 'exhaust', 'mudflap']) {
      if (aeroKit.userData.parts?.[key]) aeroKit.userData.parts[key].visible = false;
    }
    if (aeroKit.userData.parts?.roofScoop) {
      aeroKit.userData.parts.roofScoop.position.set(...DRIFT_ANCHORS.roofScoopPos);
      aeroKit.userData.parts.roofScoop.scale.setScalar(0.84);
    }
    if (aeroKit.userData.parts?.antenna) {
      aeroKit.userData.parts.antenna.position.set(...DRIFT_ANCHORS.antennaPos);
    }
    if (aeroKit.userData.parts?.towHook) {
      aeroKit.userData.parts.towHook.position.set(...DRIFT_ANCHORS.towHookPos);
    }
    modulesGroup.add(aeroKit);

    cabinShell = createExteriorCabinShell({
      preset: livery === 'nightCarbonNeon' ? 'carbonNeon' : 'worksRed',
      isLegacyGL
    });
    cabinShell.position.set(...DRIFT_ANCHORS.cabinPos);
    cabinShell.scale.set(0.92, 0.88, 0.92);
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
    modelId: 'Car_DriftWidebody',
    livery,
    anchors: DRIFT_ANCHORS,
    bodyGroup,
    modulesGroup,
    wheels,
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
    setLights(headOn, brakeOn, neonUnder = true) {
      neonHeadMat.emissive.setHex(headOn ? (cfg.accent2 || 0x00e5ff) : 0x000000);
      neonHeadMat.emissiveIntensity = headOn ? 3.2 : 0.0;
      neonTailMat.emissiveIntensity = brakeOn ? 3.6 : (headOn ? 1.8 : 0.2);
      underglowMat.emissiveIntensity = neonUnder ? 3.0 : 0.0;
      underglowMat.opacity = neonUnder ? 0.92 : 0.0;
    },
    setModulesVisible(visible) {
      modulesGroup.visible = visible;
    }
  };

  return root;
}
