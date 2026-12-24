/**
 * NEON RALLY 3D — Модель №9: Car_RallySedan Ultra (Классический 4-дверный WRC раллийный седан)
 *
 * Референсы: COSWORTH RS (гараж 1000039658.jpg), главное меню (1000039659.jpg), каньон (1000039654.jpg).
 * Каноническая система координат:
 *   -Z = Вперёд (нос, -2.16м), +Z = Назад (корма, +2.18м), +X = Право, -X = Лево, +Y = Вверх.
 *   Плоскость земли: y = 0. Колёсная база: 2.56м (перед -1.28м, зад +1.28м), колея: 1.60м (±0.80м).
 *
 * Архитектура Ultra v2:
 *   - Красные сигналы Hella за верхней решёткой, защитные решётки камнеотбойников на круглых жёлтых ПТФ
 *   - Хрустальные фары с двойными рефлекторами, тяги сплиттера, литые бачки и рёбра интеркулера
 *   - Генераторы вихрей (vortex generators) на задней кромке крыши, двойные раллийные антенны, лючок вентиляции крыши
 *   - Повторители поворотников на крыльях, замки капота с тросиками, зазоры багажника и крышка бензобака с болтами
 *   - Объёмные секционные фонари седана, подсветка номера, титановый выхлоп с синим обжигом и задняя проушина
 */

import * as THREE from 'three';
import {
  createHoneycombMeshTextures,
  createHeadlightLensTextures,
  createCarbonWeaveTextures
} from '../textures/tex_pbr_utils.js';
import {
  LIVERY_PRESETS,
  createSideLiveryTexture,
  createTopLiveryTexture,
  createTailLightTexture,
  createLicensePlateTexture
} from '../textures/tex_car_livery.js';
import { createRallyWheel } from './RallyWheel.js';
import { createRallyLightPod } from './RallyLightPod.js';
import { createRallyAeroKit } from './RallyAeroKit.js';
import { createExteriorCabinShell } from './ExteriorCabinShell.js';

export const SEDAN_ANCHORS = {
  wheelPositions: [
    { name: 'FL', x: -0.80, y: 0.34, z: -1.28, isFront: true,  side: -1 },
    { name: 'FR', x:  0.80, y: 0.34, z: -1.28, isFront: true,  side:  1 },
    { name: 'RL', x: -0.80, y: 0.34, z:  1.28, isFront: false, side: -1 },
    { name: 'RR', x:  0.80, y: 0.34, z:  1.28, isFront: false, side:  1 }
  ],
  lightPodPos: [0, 0.81, -1.78],
  lightPodRotX: 0.085,
  roofScoopPos: [0, 1.345, -0.05],
  antennaPos: [0.0, 1.34, 0.68],
  towHookPos: [0.46, 0.25, -2.15],
  cabinPos: [0, 0.135, 0.04]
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

function buildSedanSidePanel(side, zStart, zEnd, mat) {
  const len = zEnd - zStart;
  const s = new THREE.Shape();
  s.moveTo(0.71, 0.235);
  s.lineTo(0.825, 0.27);
  s.lineTo(0.848, 0.44);
  s.lineTo(0.852, 0.68);
  s.lineTo(0.828, 0.815);
  s.lineTo(0.77, 0.875);
  s.lineTo(0.71, 0.875);
  s.lineTo(0.69, 0.235);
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

function buildSedanWideFender(side, zCenter, isFront, paintMat, accentMat, rubberMat, linerMat, trimMat) {
  const g = new THREE.Group();
  g.position.set(0, 0, zCenter);

  const hw = isFront ? 0.51 : 0.53;
  const topY = isFront ? 0.81 : 0.84;
  const baseY = 0.235;
  const flareOut = 0.105;

  const s = new THREE.Shape();
  s.moveTo(-hw, baseY);
  s.quadraticCurveTo(-hw + 0.04, topY - 0.02, -hw + 0.16, topY);
  s.lineTo(hw - 0.16, topY);
  s.quadraticCurveTo(hw - 0.04, topY - 0.02, hw, baseY);
  s.lineTo(0.415, baseY);
  s.lineTo(0.39, 0.46);
  s.quadraticCurveTo(0.33, 0.725, 0.0, 0.745);
  s.quadraticCurveTo(-0.33, 0.725, -0.39, 0.46);
  s.lineTo(-0.415, baseY);
  s.closePath();

  const flareGeo = new THREE.ExtrudeGeometry(s, {
    depth: flareOut,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.020,
    bevelSegments: 3
  });
  flareGeo.rotateY(Math.PI / 2);
  const flareMesh = new THREE.Mesh(flareGeo, paintMat);
  flareMesh.position.x = side > 0 ? 0.795 : -(0.795 + flareOut);
  g.add(flareMesh);

  const lipGeo = new THREE.TorusGeometry(0.402, 0.015, 8, 24, Math.PI * 1.05);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, rubberMat);
  lip.position.set(side * 0.902, 0.34, 0);
  lip.rotation.x = -Math.PI * 0.025;
  g.add(lip);

  const liner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.408, 0.408, 0.34, 22, 1, true, 0, Math.PI),
    linerMat
  );
  liner.rotation.z = Math.PI / 2;
  liner.position.set(side * 0.74, 0.34, 0);
  g.add(liner);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, hw * 1.3), accentMat);
  stripe.position.set(side * 0.86, topY + 0.012, 0);
  stripe.rotation.z = side * -0.20;
  g.add(stripe);

  // Вентиляционная вытяжка горячего воздуха позади передней арки
  if (isFront) {
    const ventBack = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.018), trimMat);
    ventBack.position.set(side * 0.865, 0.46, hw - 0.02);
    g.add(ventBack);
    for (let i = 0; i < 3; i++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.010, 0.024), paintMat);
      slat.position.set(side * 0.867, 0.39 + i * 0.06, hw - 0.02);
      g.add(slat);
    }
  }

  return g;
}

/**
 * Главный фабричный метод Модели №9: Car_RallySedan Ultra
 */
export function createCarRallySedan(options = {}) {
  const {
    livery = 'worksYellowBlue',
    assembleFull = true,
    includeLightPod = false,
    headlightsOn = true,
    brakeLightsOn = false,
    isLegacyGL = false
  } = options;

  const cfg = LIVERY_PRESETS[livery] || LIVERY_PRESETS.worksYellowBlue;
  const root = new THREE.Group();
  root.name = 'Car_RallySedan';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'ChassisBody';

  // --- Текстуры ---
  const sideTex = createSideLiveryTexture(livery);
  const topTex = createTopLiveryTexture(livery);
  const meshTex = createHoneycombMeshTextures(128);
  const lensTex = createHeadlightLensTextures(128);
  const carbonTex = createCarbonWeaveTextures(128);
  const tailTex = createTailLightTexture(brakeLightsOn);
  const plateTex = createLicensePlateTexture(cfg.plateText || 'COSWORTH RS');

  // --- Материалы ---
  const makePaintMat = (colorHex, mapTex = null) => {
    if (!isLegacyGL) {
      return new THREE.MeshPhysicalMaterial({
        color: mapTex ? 0xffffff : colorHex,
        map: mapTex || null,
        metalness: 0.22,
        roughness: 0.20,
        clearcoat: 0.96,
        clearcoatRoughness: 0.07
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
  const sideLiveryMat = makePaintMat(0xffffff, sideTex);
  const topLiveryMat = makePaintMat(0xffffff, topTex);

  const trimBlackMat = new THREE.MeshStandardMaterial({ color: 0x151920, metalness: 0.22, roughness: 0.70 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0e1015, metalness: 0.05, roughness: 0.90 });
  const linerMat = new THREE.MeshStandardMaterial({ color: 0x090b0f, metalness: 0.05, roughness: 0.96, side: THREE.DoubleSide });
  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex.map, bumpMap: carbonTex.bumpMap, bumpScale: 0.008, metalness: 0.34, roughness: 0.32
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6eef6, metalness: 0.96, roughness: 0.08 });
  const aluminumMat = new THREE.MeshStandardMaterial({ color: 0xc2ccd6, metalness: 0.86, roughness: 0.26 });
  const titaniumMat = new THREE.MeshStandardMaterial({ color: 0x9aaec4, metalness: 0.90, roughness: 0.20 });
  const burntBlueMat = new THREE.MeshStandardMaterial({ color: 0x2d6bff, metalness: 0.92, roughness: 0.16 });
  const hellaRedMat = new THREE.MeshStandardMaterial({ color: 0xe61c24, metalness: 0.45, roughness: 0.28 });
  const siliconeBlueMat = new THREE.MeshStandardMaterial({ color: 0x1a6dff, metalness: 0.08, roughness: 0.35 });
  const grilleMat = new THREE.MeshStandardMaterial({
    map: meshTex.map, bumpMap: meshTex.bumpMap, bumpScale: 0.015, color: 0x202630, metalness: 0.45, roughness: 0.50
  });

  const glassMat = !isLegacyGL
    ? new THREE.MeshPhysicalMaterial({
        color: 0x0a1624, metalness: 0.12, roughness: 0.05,
        clearcoat: 1.0, clearcoatRoughness: 0.03,
        transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        color: 0x0e1c2c, metalness: 0.3, roughness: 0.12,
        transparent: true, opacity: 0.48, depthWrite: false, side: THREE.DoubleSide
      });

  const sunStripMat = new THREE.MeshStandardMaterial({ color: cfg.accent1, roughness: 0.32, side: THREE.DoubleSide });
  const headlightMat = new THREE.MeshStandardMaterial({
    map: lensTex.map, color: 0xffffff,
    emissive: new THREE.Color(headlightsOn ? 0xfff4dc : 0x000000),
    emissiveIntensity: headlightsOn ? 2.5 : 0.0, roughness: 0.08
  });
  const fogYellowMat = new THREE.MeshStandardMaterial({
    map: lensTex.map, color: 0xffd54a,
    emissive: new THREE.Color(headlightsOn ? 0xffbb24 : 0x000000),
    emissiveIntensity: headlightsOn ? 2.2 : 0.0, roughness: 0.10
  });
  const amberTurnMat = new THREE.MeshStandardMaterial({
    color: 0xff8c1a,
    emissive: new THREE.Color(headlightsOn ? 0xff6a00 : 0x000000),
    emissiveIntensity: headlightsOn ? 0.65 : 0.0, roughness: 0.16
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    map: tailTex, emissiveMap: tailTex,
    emissive: new THREE.Color(0xff2020),
    emissiveIntensity: brakeLightsOn ? 2.8 : (headlightsOn ? 0.95 : 0.15),
    roughness: 0.16
  });
  const plateLampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(headlightsOn ? 0xfff0d0 : 0x000000),
    emissiveIntensity: headlightsOn ? 1.6 : 0.0
  });

  // =========================================================================
  // 1. ДНИЩЕ, ЗАЩИТА КАРТЕРА И ВНУТРЕННЯЯ СИЛОВАЯ ВАННА
  // =========================================================================
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.055, 3.96), linerMat);
  floorPan.position.set(0, 0.23, 0.0);
  bodyGroup.add(floorPan);

  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.025, 0.64), aluminumMat);
  skidPlate.position.set(0, 0.235, -1.78);
  skidPlate.rotation.x = 0.16;
  bodyGroup.add(skidPlate);

  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.51, 3.74), linerMat);
  innerTub.position.set(0, 0.505, 0.0);
  bodyGroup.add(innerTub);

  // =========================================================================
  // 2. БОКОВИНЫ 4-ДВЕРНОГО СЕДАНА, ПОРОГИ, ПОВТОРИТЕЛИ И АРКИ
  // =========================================================================
  for (const side of [-1, 1]) {
    bodyGroup.add(buildSedanSidePanel(side, -0.82,  0.82, bodyPaintMat));
    bodyGroup.add(buildSedanSidePanel(side, -2.08, -1.72, bodyPaintMat));
    bodyGroup.add(buildSedanSidePanel(side,  1.74,  2.10, bodyPaintMat));

    const fUp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.105, 0.98), bodyPaintMat);
    fUp.position.set(side * 0.745, 0.795, -1.28);
    fUp.rotation.x = -0.075;
    bodyGroup.add(fUp);

    const rUp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.105, 1.12), bodyPaintMat);
    rUp.position.set(side * 0.745, 0.835, 1.32);
    bodyGroup.add(rUp);

    const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.60, 0.54), sideLiveryMat);
    sideDecal.position.set(side * 0.864, 0.56, 0.0);
    sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(sideDecal);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.115, 1.62), bodyPaintMat);
    skirt.position.set(side * 0.86, 0.28, 0.0);
    bodyGroup.add(skirt);
    const skirtBlade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.02, 1.64), carbonMat);
    skirtBlade.position.set(side * 0.88, 0.22, 0.0);
    bodyGroup.add(skirtBlade);

    // Боковой повторитель поворотника на переднем крыле
    const repeater = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.024, 0.068), amberTurnMat);
    repeater.position.set(side * 0.862, 0.67, -0.86);
    bodyGroup.add(repeater);

    // Зазоры 4 дверей и утопленные ручки + замочная скважина
    for (const seamZ of [-0.76, 0.10, 0.80]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.56, 0.008), trimBlackMat);
      seam.position.set(side * 0.86, 0.57, seamZ);
      bodyGroup.add(seam);
    }
    for (const hZ of [-0.02, 0.66]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.04, 0.13), trimBlackMat);
      pocket.position.set(side * 0.858, 0.74, hZ);
      bodyGroup.add(pocket);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.11), trimBlackMat);
      handle.position.set(side * 0.868, 0.74, hZ);
      bodyGroup.add(handle);
    }
    const keyhole = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.01, 8), chromeMat);
    keyhole.rotation.z = Math.PI / 2;
    keyhole.position.set(side * 0.865, 0.71, 0.03);
    bodyGroup.add(keyhole);

    bodyGroup.add(buildSedanWideFender(side, -1.28, true, bodyPaintMat, accentPaintMat, rubberMat, linerMat, trimBlackMat));
    bodyGroup.add(buildSedanWideFender(side,  1.28, false, bodyPaintMat, accentPaintMat, rubberMat, linerMat, trimBlackMat));
  }

  // Крышка бензобака с 6 болтами на правом заднем крыле
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.014, 16), aluminumMat);
  fuelCap.rotation.z = Math.PI / 2;
  fuelCap.position.set(0.855, 0.78, 1.56);
  bodyGroup.add(fuelCap);
  const fuelRing = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.006, 6, 16), trimBlackMat);
  fuelRing.rotation.y = Math.PI / 2;
  fuelRing.position.set(0.863, 0.78, 1.56);
  bodyGroup.add(fuelRing);

  // =========================================================================
  // 3. КАПОТ СЕДАНА С КОВШОМ ИНТЕРКУЛЕРА, РАЗДЕЛИТЕЛЕМ ПОТОКА И ЖАБРАМИ
  // =========================================================================
  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.052, 1.32), bodyPaintMat);
  hoodMain.position.set(0, 0.805, -1.42);
  hoodMain.rotation.x = 0.088;
  bodyGroup.add(hoodMain);

  const scoopGroup = new THREE.Group();
  scoopGroup.position.set(0, 0.845, -1.40);
  scoopGroup.rotation.x = 0.088;
  const scoopShell = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.078, 0.44), bodyPaintMat);
  scoopShell.position.set(0, 0.032, 0);
  scoopGroup.add(scoopShell);
  const scoopMouth = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.054, 0.03), grilleMat);
  scoopMouth.position.set(0, 0.032, -0.215);
  scoopGroup.add(scoopMouth);
  const scoopVane = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.052, 0.06), carbonMat);
  scoopVane.position.set(0, 0.032, -0.205);
  scoopGroup.add(scoopVane);
  const scoopLip = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.014, 0.045), carbonMat);
  scoopLip.position.set(0, 0.072, -0.21);
  scoopGroup.add(scoopLip);
  bodyGroup.add(scoopGroup);

  for (const side of [-1, 1]) {
    const sideVent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.24), trimBlackMat);
    sideVent.position.set(side * 0.48, 0.842, -1.32);
    sideVent.rotation.x = 0.088;
    bodyGroup.add(sideVent);
    for (let s = 0; s < 4; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.014), carbonMat);
      slat.position.set(side * 0.48, 0.85, -1.40 + s * 0.05);
      slat.rotation.x = 0.35;
      bodyGroup.add(slat);
    }
    // Спортивный замок капота с шплинтом и тросиком
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 12), chromeMat);
    pin.position.set(side * 0.56, 0.775, -1.96);
    pin.rotation.x = 0.088;
    bodyGroup.add(pin);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.008, 0.01), chromeMat);
    clip.position.set(side * 0.56, 0.782, -1.96);
    bodyGroup.add(clip);
  }

  const cowlPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.03, 0.16), trimBlackMat);
  cowlPanel.position.set(0, 0.87, -0.76);
  bodyGroup.add(cowlPanel);

  // =========================================================================
  // 4. ПОЛАЯ 4-ДВЕРНАЯ КАБИНА + ГЕНЕРАТОРЫ ВИХРЕЙ НА КРЫШЕ
  // =========================================================================
  const yBelt = 0.875, yRoof = 1.33, xBelt = 0.765, xRoof = 0.605;
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  for (const side of [-1, 1]) {
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.01), yBelt, -0.74], [side * (xRoof - 0.005), yRoof, -0.18], 0.048, 0.065, bodyPaintMat));
    bodyGroup.add(buildStrutBetween([side * xBelt, yBelt, 0.10], [side * xRoof, yRoof, 0.14], 0.034, 0.09, trimBlackMat));
    bodyGroup.add(buildStrutBetween([side * (xBelt - 0.015), yBelt, 1.48], [side * (xRoof - 0.01), yRoof, 0.96], 0.068, 0.085, bodyPaintMat));

    const cQuarterGeo = buildQuadGeo(
      side > 0 ? [xBelt, yBelt, 1.48] : [-xBelt, yBelt, 1.12],
      side > 0 ? [xBelt, yBelt, 1.12] : [-xBelt, yBelt, 1.48],
      side > 0 ? [xRoof, yRoof, 0.82] : [-xRoof, yRoof, 0.96],
      side > 0 ? [xRoof, yRoof, 0.96] : [-xRoof, yRoof, 0.82]
    );
    bodyGroup.add(new THREE.Mesh(cQuarterGeo, bodyPaintMat));

    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.04, 1.18), bodyPaintMat);
    roofRail.position.set(side * (xRoof - 0.012), yRoof - 0.005, 0.39);
    bodyGroup.add(roofRail);
    const dripRail = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 1.16), rubberMat);
    dripRail.position.set(side * (xRoof + 0.012), yRoof + 0.012, 0.39);
    bodyGroup.add(dripRail);

    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 2.22), rubberMat);
    beltTrim.position.set(side * (xBelt + 0.004), yBelt, 0.37);
    bodyGroup.add(beltTrim);

    const xB = side * (xBelt - 0.012), xR = side * (xRoof - 0.012);
    const makeSidePane = (zFB, zBB, zFR, zBR) => {
      const p1 = [xB, yBelt + 0.005, zFB], p2 = [xB, yBelt + 0.005, zBB];
      const p3 = [xR, yRoof - 0.01, zBR], p4 = [xR, yRoof - 0.01, zFR];
      return new THREE.Mesh(side > 0 ? buildQuadGeo(p2, p1, p4, p3) : buildQuadGeo(p1, p2, p3, p4), glassMat);
    };
    bodyGroup.add(makeSidePane(-0.70, 0.08, -0.17, 0.12));
    bodyGroup.add(makeSidePane(0.12, 0.80, 0.16, 0.72));
    bodyGroup.add(makeSidePane(0.82, 1.12, 0.74, 0.83));

    const slider = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.13, 0.22), trimBlackMat);
    slider.position.set(side * (xBelt - 0.055), yBelt + 0.125, -0.18);
    slider.rotation.z = side * 0.33;
    bodyGroup.add(slider);

    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.79, 0.905, -0.56);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.028, 0.05), trimBlackMat);
    stalk.position.set(side * 0.035, 0.012, 0);
    mirrorGroup.add(stalk);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.068), carbonMat);
    housing.position.set(side * 0.10, 0.036, 0.01);
    housing.rotation.y = side * -0.18;
    mirrorGroup.add(housing);
    const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.058), chromeMat);
    mGlass.position.set(side * 0.10, 0.036, 0.046);
    mGlass.rotation.y = side * -0.18;
    mirrorGroup.add(mGlass);
    bodyGroup.add(mirrorGroup);
  }

  const roofMain = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.036, 1.16), bodyPaintMat);
  roofMain.position.set(0, yRoof + 0.006, 0.39);
  bodyGroup.add(roofMain);

  const roofDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.08), topLiveryMat);
  roofDecal.rotation.x = -Math.PI / 2;
  roofDecal.position.set(0, yRoof + 0.026, 0.39);
  bodyGroup.add(roofDecal);

  // 7 карбоновых генераторов вихрей (vortex generators) вдоль задней кромки крыши!
  for (let i = -3; i <= 3; i++) {
    const vg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.024, 0.065), carbonMat);
    vg.position.set(i * 0.145, yRoof + 0.032, 0.92);
    vg.rotation.x = -0.18;
    bodyGroup.add(vg);
  }

  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.04, 0.055), bodyPaintMat);
  frontHeader.position.set(0, yRoof - 0.002, -0.18);
  bodyGroup.add(frontHeader);
  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.042, 0.065), bodyPaintMat);
  rearHeader.position.set(0, yRoof - 0.004, 0.96);
  bodyGroup.add(rearHeader);

  // Лобовое стекло + солнцезащитная полоса + шарнирные дворники
  const wsBL = [-xBelt + 0.035, yBelt + 0.005, -0.73], wsBR = [xBelt - 0.035, yBelt + 0.005, -0.73];
  const wsTR = [xRoof - 0.025, yRoof - 0.01, -0.19], wsTL = [-xRoof + 0.025, yRoof - 0.01, -0.19];
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(wsBR, wsBL, wsTL, wsTR), glassMat));
  const ssBL = lerp3(wsBL, wsTL, 0.78), ssBR = lerp3(wsBR, wsTR, 0.78);
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(
    [ssBR[0], ssBR[1], ssBR[2] - 0.003], [ssBL[0], ssBL[1], ssBL[2] - 0.003],
    [wsTL[0], wsTL[1], wsTL[2] - 0.003], [wsTR[0], wsTR[1], wsTR[2] - 0.003]
  ), sunStripMat));
  for (const wx of [-0.36, 0.14]) {
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.022, 8), trimBlackMat);
    pivot.position.set(wx - 0.05, yBelt + 0.02, -0.73);
    bodyGroup.add(pivot);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.011, 0.013), trimBlackMat);
    wiper.position.set(wx + 0.15, yBelt + 0.034, -0.725);
    wiper.rotation.z = 0.08;
    bodyGroup.add(wiper);
  }

  // Пологое заднее стекло седана + нити обогрева
  const rwBL = [-xBelt + 0.04, yBelt + 0.005, 1.48], rwBR = [xBelt - 0.04, yBelt + 0.005, 1.48];
  const rwTR = [xRoof - 0.03, yRoof - 0.01, 0.96], rwTL = [-xRoof + 0.03, yRoof - 0.01, 0.96];
  bodyGroup.add(new THREE.Mesh(buildQuadGeo(rwBL, rwBR, rwTR, rwTL), glassMat));
  const defrosterMat = new THREE.MeshBasicMaterial({ color: 0xb85c28, transparent: true, opacity: 0.42 });
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const pL = lerp3(rwBL, rwTL, t), pR = lerp3(rwBR, rwTR, t);
    const lineM = new THREE.Mesh(new THREE.BoxGeometry((pR[0] - pL[0]) * 0.85, 0.003, 0.003), defrosterMat);
    lineM.position.set(0, pL[1], pL[2] + 0.004);
    bodyGroup.add(lineM);
  }

  // =========================================================================
  // 5. ПЕРЕДНЯЯ ЧАСТЬ: СИГНАЛЫ HELLA, ЗАЩИТНЫЕ РЕШЁТКИ ПТФ, ТЯГИ СПЛИТТЕРА
  // =========================================================================
  const upperGrilleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.15, 0.06), trimBlackMat);
  upperGrilleFrame.position.set(0, 0.65, -2.07);
  bodyGroup.add(upperGrilleFrame);

  // Два фирменных красных сигнала Hella Supertone за решёткой радиатора!
  for (const hx of [-0.14, 0.14]) {
    const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.025, 16), hellaRedMat);
    horn.rotation.x = Math.PI / 2;
    horn.position.set(hx, 0.65, -2.06);
    bodyGroup.add(horn);
    const hornCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.03, 12), trimBlackMat);
    hornCap.rotation.x = Math.PI / 2;
    hornCap.position.set(hx, 0.65, -2.062);
    bodyGroup.add(hornCap);
  }

  const upperGrille = new THREE.Mesh(new THREE.PlaneGeometry(0.60, 0.115), grilleMat);
  upperGrille.rotation.y = Math.PI;
  upperGrille.position.set(0, 0.65, -2.102);
  bodyGroup.add(upperGrille);

  const rsBadge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.018), accentPaintMat);
  rsBadge.position.set(0, 0.65, -2.11);
  bodyGroup.add(rsBadge);

  // Прямоугольные хрустальные фары с внутренними хромированными отражателями
  for (const side of [-1, 1]) {
    const hFrame = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.155, 0.08), trimBlackMat);
    hFrame.position.set(side * 0.54, 0.65, -2.065);
    hFrame.rotation.y = side * -0.08;
    bodyGroup.add(hFrame);

    const hLens = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.125, 0.02), headlightMat);
    hLens.position.set(side * 0.54, 0.65, -2.10);
    hLens.rotation.y = side * -0.08;
    bodyGroup.add(hLens);

    // Две внутренние круглые оптики-рефлектора
    for (const rx of [0.46, 0.61]) {
      const bowl = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.006, 8, 16), chromeMat);
      bowl.position.set(side * rx, 0.65, -2.112);
      bowl.rotation.y = side * -0.08;
      bodyGroup.add(bowl);
    }

    const cornerTurn = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.13, 0.08), amberTurnMat);
    cornerTurn.position.set(side * 0.77, 0.65, -2.05);
    bodyGroup.add(cornerTurn);
  }

  // Передний бампер с большими круглыми жёлтыми ПТФ и защитными камнеотбойниками
  const bumperTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.10, 0.16), bodyPaintMat);
  bumperTop.position.set(0, 0.525, -2.06);
  bodyGroup.add(bumperTop);

  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.16), bodyPaintMat);
    cheek.position.set(side * 0.65, 0.36, -2.06);
    bodyGroup.add(cheek);

    const fogRing = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.094, 0.06, 22), trimBlackMat);
    fogRing.rotation.x = Math.PI / 2;
    fogRing.position.set(side * 0.61, 0.38, -2.125);
    bodyGroup.add(fogRing);

    const fogLens = new THREE.Mesh(new THREE.CircleGeometry(0.078, 22), fogYellowMat);
    fogLens.rotation.y = Math.PI;
    fogLens.position.set(side * 0.61, 0.38, -2.156);
    bodyGroup.add(fogLens);

    // Защитная решётка-камнеотбойник на каждой ПТФ (крестовина + прутья)
    for (const barY of [-0.032, 0, 0.032]) {
      const guardBar = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.006, 0.008), trimBlackMat);
      guardBar.position.set(side * 0.61, 0.38 + barY, -2.162);
      bodyGroup.add(guardBar);
    }
    const guardVert = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.145, 0.008), trimBlackMat);
    guardVert.position.set(side * 0.61, 0.38, -2.162);
    bodyGroup.add(guardVert);

    // Боковой воздухозаборник охлаждения тормозов на углу бампера
    const sideIntake = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.10), grilleMat);
    sideIntake.position.set(side * 0.875, 0.36, -2.04);
    bodyGroup.add(sideIntake);
  }

  // Центральный интеркулер с рёбрами, литыми бачками и синими патрубками
  const icBack = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.23, 0.04), linerMat);
  icBack.position.set(0, 0.36, -1.98);
  bodyGroup.add(icBack);
  const icCore = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.17, 0.06), aluminumMat);
  icCore.position.set(0, 0.36, -2.035);
  bodyGroup.add(icCore);
  for (let f = 0; f < 5; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.007, 0.065), trimBlackMat);
    fin.position.set(0, 0.30 + f * 0.03, -2.038);
    bodyGroup.add(fin);
  }
  for (const side of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.175, 0.07), aluminumMat);
    tank.position.set(side * 0.35, 0.36, -2.035);
    bodyGroup.add(tank);
    const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.055, 10), siliconeBlueMat);
    coupler.rotation.z = Math.PI / 2;
    coupler.position.set(side * 0.39, 0.36, -2.035);
    bodyGroup.add(coupler);
  }
  const lowerGrille = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 0.21), grilleMat);
  lowerGrille.rotation.y = Math.PI;
  lowerGrille.position.set(0, 0.36, -2.095);
  bodyGroup.add(lowerGrille);

  // Нижняя губа-сплиттер STI + 2 стальные тяги
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.026, 0.24), carbonMat);
  frontLip.position.set(0, 0.22, -2.10);
  bodyGroup.add(frontLip);
  for (const side of [-1, 1]) {
    bodyGroup.add(buildStrutBetween([side * 0.34, 0.23, -2.19], [side * 0.34, 0.49, -2.12], 0.009, 0.009, chromeMat));
  }

  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.12 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.085, 0.014), plateMat);
  frontPlate.position.set(0, 0.50, -2.148);
  bodyGroup.add(frontPlate);

  // =========================================================================
  // 6. КОРМА: БАГАЖНИК, ПОДСВЕТКА НОМЕРА, ТИТАНОВЫЙ ВЫХЛОП С ОБЖИГОМ
  // =========================================================================
  const trunkDeck = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.64), bodyPaintMat);
  trunkDeck.position.set(0, 0.855, 1.78);
  bodyGroup.add(trunkDeck);

  // Линии зазора крышки багажника
  for (const side of [-1, 1]) {
    const tSeam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.01, 0.60), trimBlackMat);
    tSeam.position.set(side * 0.66, 0.884, 1.78);
    bodyGroup.add(tSeam);
  }

  const trunkRear = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.38, 0.20), bodyPaintMat);
  trunkRear.position.set(0, 0.68, 2.00);
  bodyGroup.add(trunkRear);

  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.20, 0.03), trimBlackMat);
  rearPanel.position.set(0, 0.72, 2.095);
  bodyGroup.add(rearPanel);

  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.03), trimBlackMat);
    bezel.position.set(side * 0.50, 0.72, 2.104);
    bodyGroup.add(bezel);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.455, 0.16), tailLightMat);
    lens.position.set(side * 0.50, 0.72, 2.122);
    if (side < 0) lens.scale.x = -1;
    bodyGroup.add(lens);
  }

  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.098, 0.015), plateMat);
  rearPlate.position.set(0, 0.70, 2.114);
  bodyGroup.add(rearPlate);

  // Подсветка заднего номера + личинка замка багажника
  for (const lx of [-0.11, 0.11]) {
    const pLamp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.022), plateLampMat);
    pLamp.position.set(lx, 0.785, 2.112);
    bodyGroup.add(pLamp);
  }
  const trunkLock = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 10), chromeMat);
  trunkLock.rotation.x = Math.PI / 2;
  trunkLock.position.set(0, 0.835, 2.102);
  bodyGroup.add(trunkLock);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.24, 0.18), bodyPaintMat);
  rearBumper.position.set(0, 0.40, 2.08);
  bodyGroup.add(rearBumper);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.10, 0.14), carbonMat);
  diffuser.position.set(0, 0.26, 2.09);
  bodyGroup.add(diffuser);
  for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.09, 0.15), trimBlackMat);
    fin.position.set(fx, 0.25, 2.10);
    bodyGroup.add(fin);
  }

  // Крупная титановая банка выхлопа с обожжённым синим ободком + задняя буксировочная проушина
  const mufflerTip = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.052, 0.16, 18), titaniumMat);
  mufflerTip.rotation.x = Math.PI / 2;
  mufflerTip.rotation.y = 0.08;
  mufflerTip.position.set(0.52, 0.255, 2.15);
  bodyGroup.add(mufflerTip);

  const burntRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 18), burntBlueMat);
  burntRing.position.set(0.528, 0.255, 2.23);
  bodyGroup.add(burntRing);

  const rearTow = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.009, 8, 16), accentPaintMat);
  rearTow.rotation.x = Math.PI / 2;
  rearTow.position.set(-0.46, 0.245, 2.18);
  bodyGroup.add(rearTow);

  // =========================================================================
  // 7. ВЫСОКОЕ ДВУХЭТАЖНОЕ АНТИКРЫЛО WRC НА БАГАЖНИКЕ
  // =========================================================================
  const sedanWing = new THREE.Group();
  sedanWing.name = 'WrcSedanWing';
  sedanWing.position.set(0, 0.885, 1.94);

  const topBlade = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.036, 0.26), bodyPaintMat);
  topBlade.position.set(0, 0.34, 0.04);
  topBlade.rotation.x = 0.08;
  sedanWing.add(topBlade);

  const gurney = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.022, 0.014), accentPaintMat);
  gurney.position.set(0, 0.365, 0.17);
  sedanWing.add(gurney);

  const midBlade = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.026, 0.18), carbonMat);
  midBlade.position.set(0, 0.175, 0.06);
  midBlade.rotation.x = 0.12;
  sedanWing.add(midBlade);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.36, 0.32), bodyPaintMat);
    sideWall.position.set(side * 0.72, 0.18, 0.02);
    sedanWing.add(sideWall);
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.06, 0.28), accentPaintMat);
    sideStripe.position.set(side * 0.72, 0.29, 0.02);
    sedanWing.add(sideStripe);
  }
  const centerStrut = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.34, 0.14), carbonMat);
  centerStrut.position.set(0, 0.17, 0.06);
  sedanWing.add(centerStrut);

  bodyGroup.add(sedanWing);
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
    const wheelPreset =
      livery === 'nightCarbonNeon' ? 'tarmacGraphite' :
      livery === 'stradaRedWhite' ? 'gravelWhite' : 'gravelGold';

    for (const wp of SEDAN_ANCHORS.wheelPositions) {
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

    if (includeLightPod) {
      lightPod = createRallyLightPod({
        preset: livery === 'nightCarbonNeon' ? 'wrcCarbon' : 'groupAHood',
        lightsOn: headlightsOn,
        withBeamCones: false,
        isLegacyGL
      });
      lightPod.position.set(...SEDAN_ANCHORS.lightPodPos);
      lightPod.rotation.x = SEDAN_ANCHORS.lightPodRotX;
      lightPod.scale.setScalar(0.92);
      modulesGroup.add(lightPod);
    }

    const aeroTheme =
      livery === 'alpineBlueWhite' ? 'alpineBlue' :
      livery === 'worksYellowBlue' ? 'worksYellow' :
      livery === 'nightCarbonNeon' ? 'carbonStealth' : 'stradaRed';

    aeroKit = createRallyAeroKit({ theme: aeroTheme, isLegacyGL });
    if (aeroKit.userData.parts?.hatchWing) aeroKit.userData.parts.hatchWing.visible = false;
    if (aeroKit.userData.parts?.sedanWing) aeroKit.userData.parts.sedanWing.visible = false;
    if (aeroKit.userData.parts?.hoodScoop) aeroKit.userData.parts.hoodScoop.visible = false;
    if (aeroKit.userData.parts?.exhaust) aeroKit.userData.parts.exhaust.visible = false;

    if (aeroKit.userData.parts?.roofScoop) {
      aeroKit.userData.parts.roofScoop.position.set(...SEDAN_ANCHORS.roofScoopPos);
      aeroKit.userData.parts.roofScoop.scale.setScalar(0.90);
    }
    if (aeroKit.userData.parts?.antenna) {
      aeroKit.userData.parts.antenna.position.set(...SEDAN_ANCHORS.antennaPos);
    }
    if (aeroKit.userData.parts?.towHook) {
      aeroKit.userData.parts.towHook.position.set(...SEDAN_ANCHORS.towHookPos);
    }
    if (aeroKit.userData.parts?.mudflap) {
      const baseFlap = aeroKit.userData.parts.mudflap;
      baseFlap.visible = false;
      for (const wp of SEDAN_ANCHORS.wheelPositions) {
        const flap = baseFlap.clone();
        flap.visible = true;
        flap.position.set(wp.x + wp.side * 0.02, 0.16, wp.z + 0.38);
        modulesGroup.add(flap);
      }
    }
    modulesGroup.add(aeroKit);

    cabinShell = createExteriorCabinShell({
      preset: livery === 'nightCarbonNeon' ? 'carbonNeon' : 'worksRed',
      isLegacyGL
    });
    cabinShell.position.set(...SEDAN_ANCHORS.cabinPos);
    cabinShell.scale.set(0.94, 0.94, 0.94);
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
    modelId: 'Car_RallySedan',
    livery,
    anchors: SEDAN_ANCHORS,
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
      headlightMat.emissive.setHex(headOn ? 0xfff4dc : 0x000000);
      headlightMat.emissiveIntensity = headOn ? 2.5 : 0.0;
      fogYellowMat.emissive.setHex(headOn ? 0xffbb24 : 0x000000);
      fogYellowMat.emissiveIntensity = headOn ? 2.2 : 0.0;
      amberTurnMat.emissive.setHex(headOn ? 0xff6a00 : 0x000000);
      amberTurnMat.emissiveIntensity = headOn ? 0.65 : 0.0;
      plateLampMat.emissive.setHex(headOn ? 0xfff0d0 : 0x000000);
      plateLampMat.emissiveIntensity = headOn ? 1.6 : 0.0;
      tailLightMat.emissiveIntensity = brakeOn ? 2.8 : (headOn ? 0.95 : 0.15);
      if (lightPod?.userData?.setLights) lightPod.userData.setLights(headOn, headOn ? 1.0 : 0.0);
    },
    setModulesVisible(visible) {
      modulesGroup.visible = visible;
    }
  };

  return root;
}
