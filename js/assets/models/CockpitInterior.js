/**
 * NEON RALLY 3D — Модель №5: CockpitInterior Ultra (Кокпит от 1-го лица)
 *
 * Каноническая система координат:
 *   -Z = Вперёд (капот / дорога), +Z = Назад, +X = Право, -X = Лево, +Y = Вверх.
 *   1 единица = 1 метр. Позиция глаз пилота (LHD): (-0.34, 1.075, 0.18).
 *
 * Детализация уровня Ultra:
 *   - Многослойная антибликовая торпеда со строчкой, декоративной планкой и стеклом приборки
 *   - Дефлекторы с 5 ламелями, хромированной окантовкой и колёсиками регулировки
 *   - Карбоновая центральная консоль на болтах: авиационный тумблер IGN с красным защитным колпачком,
 *     кнопка START, рифлёные шайбы, чека пожаротушения FIA и витой кабель интеркома
 *   - Штурманский трипмастер на кронштейне, карбоновая вставка и поручень
 *   - Каркас безопасности с косынками FIA, мягкой защитной накладкой на хомутах, сварными муфтами,
 *     трапециевидным салонным зеркалом и бортовой камерой-регистратором
 *   - Лобовое стекло с чёрной шелкографией, солнцезащитной полосой, каплями дождя и шарнирными
 *     дворниками с форсунками омывателя
 *   - Профилированный капот с зазорами крыльев, воздухозаборником с сотовой сеткой, ламелями и замками
 *   - Дверные карты на заклёпках с решёткой динамика, красной петлёй и аэродинамическими зеркалами
 *   - Перфорированные педали с упором под левую ногу, секвентальная КПП с кольцом блокировки задней,
 *     облегчённый CNC-гидроручник с бачком и армированными шлангами с AN-фитингами
 */

import * as THREE from 'three';
import {
  createCarbonWeaveTextures,
  createHoneycombMeshTextures,
  createDiamondPlateTextures,
  createMiniDashDisplayTexture,
  createDashboardGrainTextures,
  createRainWindshieldTextures,
  createRallyHvacDialTexture,
  createCockpitBadgeTexture
} from '../textures/tex_pbr_utils.js';

export const COCKPIT_PRESETS = {
  subaruBlue: {
    name: 'Coastal Blue WRC',
    bodyColor: 0x2458b8,
    cageColor: 0x6b7280,
    dashTint: 0x262b33,
    accentColor: 0xfacc15
  },
  stradaRed: {
    name: 'Strada Red Group A',
    bodyColor: 0xc92622,
    cageColor: 0xdbe2ea,
    dashTint: 0x23272e,
    accentColor: 0xef4444
  },
  alpineWhite: {
    name: 'Alpine White Works',
    bodyColor: 0xe6ebf2,
    cageColor: 0x1d4ed8,
    dashTint: 0x22262e,
    accentColor: 0x38bdf8
  },
  driftYellow: {
    name: 'Canyon Yellow RS',
    bodyColor: 0xe5a918,
    cageColor: 0x1f242c,
    dashTint: 0x252830,
    accentColor: 0xf97316
  }
};

function tube(points, radius, mat, tubularSegments = 16, radialSegments = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false), mat);
}

function buildAirVent(w, h, d, trimMat, louverMat, chromeMat) {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), trimMat));

  const rim = new THREE.Mesh(new THREE.BoxGeometry(w - 0.006, h - 0.006, d * 0.3), chromeMat);
  rim.position.z = d * 0.40;
  g.add(rim);

  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x06080b, roughness: 0.96 });
  const cavity = new THREE.Mesh(new THREE.BoxGeometry(w - 0.014, h - 0.014, d * 0.65), cavityMat);
  cavity.position.z = d * 0.28;
  g.add(cavity);

  for (let i = 0; i < 5; i++) {
    const t = -0.36 + (i / 4) * 0.72;
    const vane = new THREE.Mesh(new THREE.BoxGeometry(w - 0.018, 0.0035, 0.018), louverMat);
    vane.position.set(0, t * h, d * 0.44);
    vane.rotation.x = 0.24;
    g.add(vane);
  }

  const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.004, h - 0.016, 0.012), louverMat);
  vBar.position.set(0, 0, d * 0.36);
  g.add(vBar);

  const slider = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.010, 0.014), chromeMat);
  slider.position.set(0, 0, d * 0.56);
  g.add(slider);

  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12), louverMat);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(w * 0.5 + 0.008, 0, d * 0.32);
  g.add(wheel);

  return g;
}

function buildRallyPedal(width, height, armMat, plateMat, holeMat, isThrottle = false) {
  const pivot = new THREE.Group();
  const clevis = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.026, 10), armMat);
  clevis.rotation.z = Math.PI / 2;
  pivot.add(clevis);

  pivot.add(tube([[0, 0, 0], [0, -0.10, 0.035], [0, -0.215, 0.075]], 0.0068, armMat, 10, 8));

  const padGroup = new THREE.Group();
  padGroup.position.set(0, -0.22, 0.083);
  padGroup.rotation.x = -0.35;
  padGroup.add(new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.007), plateMat));

  if (isThrottle) {
    const heelTab = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.044, 0.007), plateMat);
    heelTab.position.set(-width * 0.5 - 0.008, -height * 0.22, 0);
    padGroup.add(heelTab);
  }

  const rows = isThrottle ? 5 : 3;
  for (let r = 0; r < rows; r++) {
    const py = ((r / (rows - 1)) - 0.5) * (height - 0.026);
    for (const c of [-1, 1]) {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 10), holeMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(c * width * 0.22, py, 0.003);
      padGroup.add(hole);
    }
  }

  pivot.add(padGroup);
  return pivot;
}

function buildArticulatedWiper(armLen, bladeLen, metalMat, rubberMat) {
  const pivot = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.015, 0.024, 12), metalMat);
  cap.rotation.x = Math.PI / 2;
  pivot.add(cap);

  const baseArm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.015), metalMat);
  baseArm.position.set(-0.036, 0.004, -0.010);
  baseArm.rotation.z = -0.06;
  pivot.add(baseArm);

  const rod = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.009, 0.007), metalMat);
  rod.position.set(-armLen * 0.5 - 0.02, 0.016, -0.012);
  rod.rotation.z = -0.07;
  pivot.add(rod);

  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(bladeLen * 0.55, 0.016, 0.010), metalMat);
  spoiler.position.set(-armLen * 0.82, 0.030, -0.011);
  spoiler.rotation.set(0.25, 0, -0.04);
  pivot.add(spoiler);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(bladeLen, 0.009, 0.012), rubberMat);
  blade.position.set(-armLen * 0.82, 0.022, -0.002);
  blade.rotation.z = -0.04;
  pivot.add(blade);

  for (const ox of [-0.12, 0, 0.12]) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.008, 0.014), metalMat);
    clip.position.set(-armLen * 0.82 + ox, 0.026, -0.007);
    pivot.add(clip);
  }

  return pivot;
}

export function createCockpitInterior(options = {}) {
  const {
    preset = 'subaruBlue',
    bodyColor,
    cageColor,
    rainEnabled = true,
    isLegacyGL = false
  } = options;

  const cfg = COCKPIT_PRESETS[preset] || COCKPIT_PRESETS.subaruBlue;
  const paintHex = bodyColor ?? cfg.bodyColor;
  const cageHex = cageColor ?? cfg.cageColor;

  const root = new THREE.Group();
  root.name = 'CockpitInterior';

  const dashGrain = createDashboardGrainTextures(256);
  const carbonTex = createCarbonWeaveTextures(256);
  const meshTex = createHoneycombMeshTextures(128);
  const diamondTex = createDiamondPlateTextures(256);
  const rainTex = createRainWindshieldTextures(512);
  const dashLcd = createMiniDashDisplayTexture('cluster');
  const tripLcd = createMiniDashDisplayTexture('tripmaster');
  const tempDialTex = createRallyHvacDialTexture('temp');
  const fanDialTex = createRallyHvacDialTexture('fan');
  const biasDialTex = createRallyHvacDialTexture('bias');
  const fiaBadgeTex = createCockpitBadgeTexture('fia');
  const switchLabelTex = createCockpitBadgeTexture('switches');

  const dashMat = new THREE.MeshStandardMaterial({
    color: cfg.dashTint,
    map: dashGrain.map,
    normalMap: isLegacyGL ? null : dashGrain.normalMap,
    normalScale: new THREE.Vector2(0.65, 0.65),
    roughnessMap: dashGrain.roughnessMap,
    roughness: 0.90,
    metalness: 0.06
  });

  const trimDarkMat = new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.78, metalness: 0.14 });
  const trimMidMat = new THREE.MeshStandardMaterial({ color: 0x2d333d, roughness: 0.70, metalness: 0.20 });
  const stitchMat = new THREE.MeshStandardMaterial({ color: cfg.accentColor, roughness: 0.85, metalness: 0.05 });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x22262e,
    map: carbonTex.map,
    normalMap: isLegacyGL ? null : carbonTex.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: carbonTex.roughnessMap,
    roughness: 0.32,
    metalness: 0.30
  });

  const cageMat = new THREE.MeshStandardMaterial({ color: cageHex, roughness: 0.32, metalness: 0.64 });

  const bodyPaintMat = isLegacyGL
    ? new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.24, metalness: 0.35 })
    : new THREE.MeshPhysicalMaterial({
        color: paintHex,
        roughness: 0.20,
        metalness: 0.34,
        clearcoat: 0.88,
        clearcoatRoughness: 0.12
      });

  const billetAlumMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, roughness: 0.25, metalness: 0.90 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x313842, roughness: 0.40, metalness: 0.80 });
  const goldAnodMat = new THREE.MeshStandardMaterial({ color: 0xd9a126, roughness: 0.28, metalness: 0.86 });
  const redAnodMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.30, metalness: 0.78 });
  const blueAnodMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.30, metalness: 0.80 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x101216, roughness: 0.94, metalness: 0.04 });
  const foamPadMat = new THREE.MeshStandardMaterial({ color: 0x181b21, roughness: 0.96, metalness: 0.02 });
  const redFabricMat = new THREE.MeshStandardMaterial({ color: 0xcc2222, roughness: 0.88, metalness: 0.04 });
  const braidHoseMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, roughness: 0.42, metalness: 0.75 });

  const diamondFloorMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4b2,
    map: diamondTex.map,
    normalMap: isLegacyGL ? null : diamondTex.normalMap,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: diamondTex.roughnessMap,
    roughness: 0.40,
    metalness: 0.84
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0x12151a,
    map: meshTex.map,
    normalMap: isLegacyGL ? null : meshTex.normalMap,
    roughness: 0.58,
    metalness: 0.46
  });

  // 1. Торпеда
  const dashGroup = new THREE.Group();
  dashGroup.name = 'DashboardAssembly';

  const dashShape = new THREE.Shape();
  dashShape.moveTo(-0.78, 0.90);
  dashShape.lineTo(-0.46, 0.925);
  dashShape.lineTo(-0.41, 0.86);
  dashShape.lineTo(-0.43, 0.67);
  dashShape.lineTo(-0.56, 0.61);
  dashShape.lineTo(-0.78, 0.62);
  dashShape.closePath();

  const dashGeo = new THREE.ExtrudeGeometry(dashShape, {
    depth: 1.48,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 2
  });
  dashGeo.rotateY(-Math.PI / 2);
  dashGeo.translate(0.74, 0, 0);
  dashGroup.add(new THREE.Mesh(dashGeo, dashMat));

  const dashBrow = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.018, 0.22), dashMat);
  dashBrow.position.set(0, 0.924, -0.55);
  dashBrow.rotation.x = 0.05;
  dashGroup.add(dashBrow);

  const stitchLine = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.0035, 0.004), stitchMat);
  stitchLine.position.set(0, 0.920, -0.438);
  dashGroup.add(stitchLine);

  const accentStripR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.010), billetAlumMat);
  accentStripR.position.set(0.45, 0.855, -0.408);
  dashGroup.add(accentStripR);

  for (const x of [-0.34, 0.34]) {
    const defVent = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.008, 0.048), grilleMat);
    defVent.position.set(x, 0.926, -0.68);
    defVent.rotation.x = 0.06;
    dashGroup.add(defVent);
  }
  const sunSensor = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.012, 12), trimDarkMat);
  sunSensor.position.set(0, 0.928, -0.67);
  dashGroup.add(sunSensor);

  // Козырёк приборной панели
  const binnacleGroup = new THREE.Group();
  binnacleGroup.position.set(-0.34, 0.895, -0.49);

  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.225, -0.09);
  hoodShape.lineTo(-0.205, 0.068);
  hoodShape.quadraticCurveTo(0, 0.122, 0.205, 0.068);
  hoodShape.lineTo(0.225, -0.09);
  hoodShape.lineTo(0.188, -0.09);
  hoodShape.lineTo(0.170, 0.048);
  hoodShape.quadraticCurveTo(0, 0.094, -0.170, 0.048);
  hoodShape.lineTo(-0.188, -0.09);
  hoodShape.closePath();

  const binnacleHood = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hoodShape, {
      depth: 0.155,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.009,
      bevelSegments: 2
    }),
    dashMat
  );
  binnacleHood.position.set(0, 0, -0.068);
  binnacleGroup.add(binnacleHood);

  const clusterBack = new THREE.Mesh(new THREE.BoxGeometry(0.375, 0.168, 0.022), carbonMat);
  clusterBack.position.set(0, -0.004, -0.056);
  clusterBack.rotation.x = -0.14;
  binnacleGroup.add(clusterBack);

  const clusterBezel = new THREE.Mesh(new THREE.BoxGeometry(0.244, 0.118, 0.016), trimDarkMat);
  clusterBezel.position.set(0, -0.005, -0.045);
  clusterBezel.rotation.x = -0.14;
  binnacleGroup.add(clusterBezel);

  const clusterScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.218, 0.096),
    new THREE.MeshBasicMaterial({ map: dashLcd.map })
  );
  clusterScreen.name = 'ClusterScreenSlot';
  clusterScreen.position.set(0, -0.005, -0.035);
  clusterScreen.rotation.x = -0.14;
  binnacleGroup.add(clusterScreen);

  const clusterGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.355, 0.148),
    new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.10,
      roughness: 0.08,
      metalness: 0.25,
      depthWrite: false
    })
  );
  clusterGlass.position.set(0, -0.002, -0.016);
  clusterGlass.rotation.x = -0.14;
  binnacleGroup.add(clusterGlass);

  const ledGreenMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.6, roughness: 0.25 });
  const ledRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.9, roughness: 0.25 });
  const ledAmberMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 1.7, roughness: 0.25 });

  for (const side of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.005, 8), billetAlumMat);
      ring.rotation.x = Math.PI / 2 - 0.14;
      ring.position.set(side * 0.134, 0.022 - j * 0.016, -0.037);
      binnacleGroup.add(ring);

      const led = new THREE.Mesh(new THREE.CylinderGeometry(0.0044, 0.0044, 0.007, 8), ledGreenMat);
      led.rotation.x = Math.PI / 2 - 0.14;
      led.position.set(side * 0.134, 0.022 - j * 0.016, -0.036);
      binnacleGroup.add(led);
    }
    const warnRing = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.006, 10), billetAlumMat);
    warnRing.rotation.x = Math.PI / 2 - 0.14;
    warnRing.position.set(side * 0.160, -0.020, -0.037);
    binnacleGroup.add(warnRing);

    const warnLed = new THREE.Mesh(new THREE.CylinderGeometry(0.0074, 0.0074, 0.008, 10), ledRedMat);
    warnLed.rotation.x = Math.PI / 2 - 0.14;
    warnLed.position.set(side * 0.160, -0.020, -0.036);
    binnacleGroup.add(warnLed);
  }

  const shiftHousing = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.014, 0.012), trimDarkMat);
  shiftHousing.position.set(0, 0.058, -0.037);
  shiftHousing.rotation.x = -0.14;
  binnacleGroup.add(shiftHousing);

  [ledGreenMat, ledGreenMat, ledGreenMat, ledAmberMat, ledAmberMat, ledRedMat, ledRedMat].forEach((lMat, idx) => {
    const sLed = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.0065, 0.007), lMat);
    sLed.position.set(-0.048 + idx * 0.016, 0.058, -0.032);
    sLed.rotation.x = -0.14;
    binnacleGroup.add(sLed);
  });

  dashGroup.add(binnacleGroup);

  // 4 Дефлектора обдува
  const ventLeft = buildAirVent(0.112, 0.076, 0.026, trimDarkMat, trimMidMat, billetAlumMat);
  ventLeft.position.set(-0.635, 0.855, -0.414);
  ventLeft.rotation.y = 0.16;
  dashGroup.add(ventLeft);

  const ventCenterL = buildAirVent(0.115, 0.078, 0.026, trimDarkMat, trimMidMat, billetAlumMat);
  ventCenterL.position.set(0.032, 0.856, -0.411);
  dashGroup.add(ventCenterL);

  const ventCenterR = buildAirVent(0.115, 0.078, 0.026, trimDarkMat, trimMidMat, billetAlumMat);
  ventCenterR.position.set(0.168, 0.856, -0.411);
  dashGroup.add(ventCenterR);

  const ventRight = buildAirVent(0.112, 0.076, 0.026, trimDarkMat, trimMidMat, billetAlumMat);
  ventRight.position.set(0.625, 0.855, -0.414);
  ventRight.rotation.y = -0.16;
  dashGroup.add(ventRight);

  // Центральная панель тумблеров
  const centerStack = new THREE.Group();
  centerStack.position.set(0.10, 0.728, -0.414);
  centerStack.rotation.x = -0.08;

  centerStack.add(new THREE.Mesh(new THREE.BoxGeometry(0.292, 0.172, 0.014), trimDarkMat));
  const stackPlate = new THREE.Mesh(new THREE.BoxGeometry(0.278, 0.158, 0.016), carbonMat);
  stackPlate.position.z = 0.002;
  centerStack.add(stackPlate);

  for (const bx of [-0.128, 0, 0.128]) {
    for (const by of [-0.068, 0.068]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, 0.006, 6), billetAlumMat);
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set(bx, by, 0.011);
      centerStack.add(bolt);
    }
  }

  const labelStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(0.228, 0.022),
    new THREE.MeshBasicMaterial({ map: switchLabelTex.map })
  );
  labelStrip.position.set(0, 0.056, 0.011);
  centerStack.add(labelStrip);

  [
    { x: -0.084, color: 0x22c55e, emissive: 0x16a34a, intensity: 0.75, tilt: -0.18 },
    { x: -0.030, color: 0x475569, emissive: 0x000000, intensity: 0.0,  tilt: 0.14 },
    { x:  0.024, color: 0x64748b, emissive: 0x38bdf8, intensity: 0.45, tilt: -0.14 }
  ].forEach((sw) => {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.044, 0.014), trimDarkMat);
    bezel.position.set(sw.x, 0.018, 0.010);
    centerStack.add(bezel);

    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.034, 0.018),
      new THREE.MeshStandardMaterial({
        color: sw.color,
        emissive: sw.emissive,
        emissiveIntensity: sw.intensity,
        roughness: 0.42
      })
    );
    rocker.position.set(sw.x, 0.018, 0.016);
    rocker.rotation.x = sw.tilt;
    centerStack.add(rocker);
  });

  const ignCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.010, 6), billetAlumMat);
  ignCollar.rotation.x = Math.PI / 2;
  ignCollar.position.set(0.084, 0.016, 0.012);
  centerStack.add(ignCollar);

  const ignLever = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0024, 0.024, 8), billetAlumMat);
  ignLever.rotation.x = Math.PI / 2 - 0.35;
  ignLever.position.set(0.084, 0.020, 0.022);
  centerStack.add(ignLever);

  const flipCover = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.038, 0.018), redAnodMat);
  flipCover.position.set(0.084, 0.038, 0.024);
  flipCover.rotation.x = -0.95;
  centerStack.add(flipCover);

  const startRing = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.009, 16), billetAlumMat);
  startRing.rotation.x = Math.PI / 2;
  startRing.position.set(-0.114, -0.042, 0.012);
  centerStack.add(startRing);

  const startBtn = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9, roughness: 0.35 })
  );
  startBtn.rotation.x = Math.PI / 2;
  startBtn.position.set(-0.114, -0.042, 0.014);
  centerStack.add(startBtn);

  [
    { x: -0.056, tex: tempDialTex.map, rot: -0.5 },
    { x:  0.014, tex: fanDialTex.map,  rot: 0.25 },
    { x:  0.084, tex: biasDialTex.map, rot: -0.15 }
  ].forEach((d) => {
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(0.052, 0.052), new THREE.MeshBasicMaterial({ map: d.tex }));
    ring.position.set(d.x, -0.042, 0.011);
    centerStack.add(ring);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.020, 16), trimDarkMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(d.x, -0.042, 0.019);
    centerStack.add(knob);

    const knurl = new THREE.Mesh(new THREE.TorusGeometry(0.0152, 0.0022, 6, 16), billetAlumMat);
    knurl.position.set(d.x, -0.042, 0.026);
    centerStack.add(knurl);

    const pointer = new THREE.Mesh(new THREE.BoxGeometry(0.0038, 0.015, 0.006), billetAlumMat);
    pointer.position.set(d.x, -0.042, 0.030);
    pointer.rotation.z = d.rot;
    centerStack.add(pointer);
  });

  const fireBracket = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.016), billetAlumMat);
  fireBracket.position.set(-0.10, -0.102, 0.004);
  centerStack.add(fireBracket);
  const fireHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.046, 8), redAnodMat);
  fireHandle.rotation.z = Math.PI / 2;
  fireHandle.position.set(-0.10, -0.102, 0.024);
  centerStack.add(fireHandle);

  const cordPts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const ang = t * Math.PI * 10;
    cordPts.push([
      0.138 + Math.cos(ang) * 0.008,
      -0.065 - t * 0.145,
      0.015 + Math.sin(ang) * 0.008 + Math.sin(t * Math.PI) * 0.025
    ]);
  }
  centerStack.add(tube(cordPts, 0.0032, rubberMat, 32, 6));
  dashGroup.add(centerStack);

  // Штурманский трипмастер + карбон + поручень
  const tripPod = new THREE.Group();
  tripPod.position.set(0.36, 0.945, -0.49);
  tripPod.rotation.set(-0.12, -0.24, 0);

  const tripStand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.032, 0.045), darkMetalMat);
  tripStand.position.set(0, -0.032, -0.01);
  tripPod.add(tripStand);
  tripPod.add(new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.088, 0.048), trimDarkMat));

  const tripScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.158, 0.068),
    new THREE.MeshBasicMaterial({ map: tripLcd.map })
  );
  tripScreen.position.z = 0.025;
  tripPod.add(tripScreen);
  dashGroup.add(tripPod);

  const passPanel = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.135, 0.014), carbonMat);
  passPanel.position.set(0.45, 0.768, -0.415);
  dashGroup.add(passPanel);

  const fiaBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.115, 0.044),
    new THREE.MeshBasicMaterial({ map: fiaBadgeTex.map })
  );
  fiaBadge.position.set(0.45, 0.798, -0.406);
  dashGroup.add(fiaBadge);

  dashGroup.add(
    tube([[0.31, 0.735, -0.405], [0.33, 0.735, -0.362], [0.57, 0.735, -0.362], [0.59, 0.735, -0.405]], 0.0105, rubberMat, 12, 8)
  );

  // 2. Рулевая колонка
  const columnGroup = new THREE.Group();
  columnGroup.position.set(-0.34, 0.805, -0.42);
  columnGroup.rotation.x = -0.24;

  const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.18, 16), trimDarkMat);
  shroud.rotation.x = Math.PI / 2;
  shroud.position.z = 0.055;
  columnGroup.add(shroud);

  const shroudRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.004, 8, 18), trimMidMat);
  shroudRing.position.z = 0.142;
  columnGroup.add(shroudRing);

  for (const side of [-1, 1]) {
    columnGroup.add(
      tube([[side * 0.045, 0.008, 0.085], [side * 0.12, 0.022, 0.095], [side * 0.168, 0.032, 0.092]], 0.0062, trimDarkMat, 8, 8)
    );
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0082, 0.036, 10), trimMidMat);
    tip.rotation.z = side * (Math.PI / 2 - 0.18);
    tip.position.set(side * 0.175, 0.034, 0.092);
    columnGroup.add(tip);

    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.0096, 0.0096, 0.004, 10), billetAlumMat);
    ring.rotation.z = side * (Math.PI / 2 - 0.18);
    ring.position.set(side * 0.166, 0.032, 0.092);
    columnGroup.add(ring);
  }

  const ignBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.024, 12), billetAlumMat);
  ignBarrel.rotation.z = Math.PI / 2;
  ignBarrel.position.set(0.064, -0.012, 0.065);
  columnGroup.add(ignBarrel);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.075, 12), darkMetalMat);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = 0.15;
  columnGroup.add(shaft);

  const quickRelease = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.035, 0.038, 16), goldAnodMat);
  quickRelease.rotation.x = Math.PI / 2;
  quickRelease.position.z = 0.178;
  columnGroup.add(quickRelease);

  const qrRing = new THREE.Mesh(new THREE.TorusGeometry(0.0355, 0.004, 8, 16), redAnodMat);
  qrRing.position.z = 0.172;
  columnGroup.add(qrRing);

  dashGroup.add(columnGroup);
  dashGroup.add(
    tube([[-0.65, 0.62, -0.52], [-0.30, 0.61, -0.54], [0.05, 0.60, -0.49], [0.42, 0.62, -0.52]], 0.012, rubberMat, 14, 8)
  );
  root.add(dashGroup);

  // 3. Каркас, накладка FIA, косынки, зеркало и регистратор
  const frameGroup = new THREE.Group();
  frameGroup.name = 'PillarsAndRollCage';

  for (const side of [-1, 1]) {
    frameGroup.add(tube([[side * 0.745, 0.87, -0.70], [side * 0.695, 1.15, -0.49], [side * 0.635, 1.39, -0.27]], 0.036, trimDarkMat, 12, 8));
    frameGroup.add(tube([[side * 0.695, 0.82, -0.63], [side * 0.648, 1.12, -0.43], [side * 0.592, 1.35, -0.22], [side * 0.592, 1.36, 0.35]], 0.024, cageMat, 18, 10));

    const weldCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.029, 0.042, 12), cageMat);
    weldCollar.position.set(side * 0.595, 1.348, -0.222);
    weldCollar.rotation.z = Math.PI / 2;
    frameGroup.add(weldCollar);

    const gussetShape = new THREE.Shape();
    gussetShape.moveTo(0, 0);
    gussetShape.lineTo(0.185, 0);
    gussetShape.lineTo(0, -0.205);
    gussetShape.closePath();
    [[0.055, -0.055, 0.023], [0.118, -0.032, 0.015], [0.032, -0.118, 0.015]].forEach(([hx, hy, hr]) => {
      const h = new THREE.Path();
      h.absarc(hx, hy, hr, 0, Math.PI * 2, true);
      gussetShape.holes.push(h);
    });
    const gusset = new THREE.Mesh(new THREE.ExtrudeGeometry(gussetShape, { depth: 0.008, bevelEnabled: false }), cageMat);
    if (side === -1) gusset.position.set(-0.59, 1.345, -0.225);
    else { gusset.scale.x = -1; gusset.position.set(0.59, 1.345, -0.225); }
    gusset.rotation.x = -0.35;
    frameGroup.add(gusset);
  }

  frameGroup.add(tube([[-0.60, 1.35, -0.22], [0, 1.365, -0.235], [0.60, 1.35, -0.22]], 0.024, cageMat, 12, 10));

  const driverFoam = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.38, 12), foamPadMat);
  driverFoam.rotation.z = Math.PI / 2;
  driverFoam.position.set(-0.34, 1.358, -0.23);
  frameGroup.add(driverFoam);

  for (const zx of [-0.49, -0.34, -0.19]) {
    const zip = new THREE.Mesh(new THREE.TorusGeometry(0.0345, 0.003, 6, 14), trimDarkMat);
    zip.rotation.y = Math.PI / 2;
    zip.position.set(zx, 1.358, -0.23);
    frameGroup.add(zip);
  }

  const roofHeader = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.055, 0.64), trimDarkMat);
  roofHeader.position.set(0, 1.405, 0.04);
  frameGroup.add(roofHeader);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.018, 0.14), trimMidMat);
  visor.position.set(-0.33, 1.372, -0.14);
  visor.rotation.x = 0.12;
  frameGroup.add(visor);

  frameGroup.add(tube([[0, 1.36, -0.34], [0, 1.33, -0.30], [0, 1.298, -0.285]], 0.006, darkMetalMat, 8, 8));
  const mShape = new THREE.Shape();
  mShape.moveTo(-0.098, -0.024);
  mShape.lineTo(0.098, -0.024);
  mShape.lineTo(0.088, 0.026);
  mShape.lineTo(-0.088, 0.026);
  mShape.closePath();

  const rearMirrorBody = new THREE.Mesh(
    new THREE.ExtrudeGeometry(mShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }),
    trimDarkMat
  );
  rearMirrorBody.position.set(0, 1.295, -0.292);
  rearMirrorBody.rotation.y = -0.16;
  frameGroup.add(rearMirrorBody);

  const mirrorGlassMat = new THREE.MeshStandardMaterial({ color: 0xb8d4e8, roughness: 0.05, metalness: 0.97 });
  const rearMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.182, 0.042), mirrorGlassMat);
  rearMirrorGlass.position.set(0, 1.295, -0.269);
  rearMirrorGlass.rotation.y = -0.16;
  frameGroup.add(rearMirrorGlass);

  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.038, 0.032), trimMidMat);
  camBody.position.set(0.14, 1.318, -0.32);
  frameGroup.add(camBody);
  const camLed = new THREE.Mesh(new THREE.SphereGeometry(0.004, 8, 8), ledRedMat);
  camLed.position.set(0.156, 1.326, -0.303);
  frameGroup.add(camLed);
  root.add(frameGroup);

  // 4. Стекло + шелкография + полоса + дождь + шарнирные дворники
  const windshieldGroup = new THREE.Group();
  windshieldGroup.name = 'WindshieldAndWipers';

  const glassMat = isLegacyGL
    ? new THREE.MeshStandardMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.14, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false })
    : new THREE.MeshPhysicalMaterial({ color: 0xdff0ff, transparent: true, opacity: 0.12, roughness: 0.06, clearcoat: 1.0, side: THREE.DoubleSide, depthWrite: false });

  const wsPivot = new THREE.Group();
  wsPivot.position.set(0, 1.14, -0.495);
  wsPivot.rotation.x = -0.72;
  wsPivot.add(new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.68), glassMat));

  const sunStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(1.34, 0.088),
    new THREE.MeshBasicMaterial({ color: 0x090d14, transparent: true, opacity: 0.68, side: THREE.DoubleSide, depthWrite: false })
  );
  sunStrip.position.set(0, 0.295, -0.002);
  wsPivot.add(sunStrip);

  const fritMat = new THREE.MeshBasicMaterial({ color: 0x07090d, side: THREE.DoubleSide });
  const fritBottom = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.036), fritMat);
  fritBottom.position.set(0, -0.322, -0.001);
  wsPivot.add(fritBottom);

  for (const s of [-1, 1]) {
    const fritSide = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.68), fritMat);
    fritSide.position.set(s * 0.662, 0, -0.001);
    wsPivot.add(fritSide);
  }

  const rainLayerMat = new THREE.MeshStandardMaterial({
    color: 0xe6f2ff,
    alphaMap: rainTex.alphaMap,
    normalMap: isLegacyGL ? null : rainTex.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    transparent: true,
    opacity: rainEnabled ? 0.60 : 0.0,
    roughness: 0.10,
    metalness: 0.28,
    depthWrite: false
  });
  const rainLayer = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.66), rainLayerMat);
  rainLayer.position.z = -0.004;
  rainLayer.visible = rainEnabled;
  wsPivot.add(rainLayer);
  windshieldGroup.add(wsPivot);

  const wiperPlane = new THREE.Group();
  wiperPlane.position.set(0, 0.905, -0.715);
  wiperPlane.rotation.x = -0.72;
  const wiperPivots = [];
  [-0.24, 0.24].forEach((wx) => {
    const wp = buildArticulatedWiper(0.32, 0.40, darkMetalMat, rubberMat);
    wp.position.set(wx, 0, -0.012);
    wiperPlane.add(wp);
    wiperPivots.push(wp);
  });
  windshieldGroup.add(wiperPlane);
  root.add(windshieldGroup);

  // 5. Капот
  const hoodGroup = new THREE.Group();
  hoodGroup.name = 'VisibleHood';

  const hoodPanel = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.04, 1.05), bodyPaintMat);
  hoodPanel.position.set(0, 0.855, -1.26);
  hoodPanel.rotation.x = 0.045;
  hoodGroup.add(hoodPanel);

  const powerDome = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.022, 0.86), bodyPaintMat);
  powerDome.position.set(0, 0.872, -1.22);
  powerDome.rotation.x = 0.045;
  hoodGroup.add(powerDome);

  for (const side of [-1, 1]) {
    const gap = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.044, 1.04), trimDarkMat);
    gap.position.set(side * 0.625, 0.860, -1.25);
    gap.rotation.x = 0.045;
    hoodGroup.add(gap);

    const fenderRidge = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.056, 1.04), bodyPaintMat);
    fenderRidge.position.set(side * 0.705, 0.868, -1.25);
    fenderRidge.rotation.x = 0.04;
    hoodGroup.add(fenderRidge);

    const ventRecess = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.016, 0.16), trimDarkMat);
    ventRecess.position.set(side * 0.43, 0.880, -1.04);
    ventRecess.rotation.x = 0.045;
    hoodGroup.add(ventRecess);

    for (let l = 0; l < 4; l++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.005, 0.020), bodyPaintMat);
      fin.position.set(side * 0.43, 0.889 - l * 0.001, -0.985 - l * 0.036);
      fin.rotation.x = 0.28;
      hoodGroup.add(fin);
    }

    const pinBase = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.022, 0.007, 14), billetAlumMat);
    pinBase.position.set(side * 0.46, 0.848, -1.64);
    hoodGroup.add(pinBase);
    const pinClip = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0025, 6, 12), billetAlumMat);
    pinClip.rotation.x = Math.PI / 2;
    pinClip.position.set(side * 0.46, 0.854, -1.64);
    hoodGroup.add(pinClip);
  }

  const scoopShape = new THREE.Shape();
  scoopShape.moveTo(0, 0);
  scoopShape.lineTo(0.46, 0);
  scoopShape.lineTo(0.44, 0.076);
  scoopShape.quadraticCurveTo(0.20, 0.072, 0, 0.012);
  scoopShape.closePath();

  const scoopGeo = new THREE.ExtrudeGeometry(scoopShape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2
  });
  scoopGeo.rotateY(Math.PI / 2);
  scoopGeo.translate(-0.22, 0, 0);

  const hoodScoop = new THREE.Mesh(scoopGeo, bodyPaintMat);
  hoodScoop.position.set(0, 0.880, -0.96);
  hoodScoop.rotation.x = 0.045;
  hoodGroup.add(hoodScoop);

  const scoopMouth = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.058, 0.015), grilleMat);
  scoopMouth.position.set(0, 0.902, -1.405);
  hoodGroup.add(scoopMouth);

  const cowlPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.04, 0.16), trimDarkMat);
  cowlPanel.position.set(0, 0.885, -0.76);
  hoodGroup.add(cowlPanel);

  for (const nx of [-0.30, 0.30]) {
    const nozzle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.012, 0.026), rubberMat);
    nozzle.position.set(nx, 0.908, -0.77);
    hoodGroup.add(nozzle);
  }
  root.add(hoodGroup);

  // 6. Дверные карты и аэродинамические зеркала
  const doorsGroup = new THREE.Group();
  doorsGroup.name = 'DoorCardsAndMirrors';

  const mirShape = new THREE.Shape();
  mirShape.moveTo(0, -0.052);
  mirShape.lineTo(0.145, -0.042);
  mirShape.quadraticCurveTo(0.162, 0.0, 0.142, 0.048);
  mirShape.lineTo(0, 0.052);
  mirShape.quadraticCurveTo(-0.015, 0, 0, -0.052);
  const mirGeo = new THREE.ExtrudeGeometry(mirShape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.010,
    bevelSegments: 2
  });

  for (const side of [-1, 1]) {
    const door = new THREE.Group();
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.085, 1.06), dashMat);
    sill.position.set(side * 0.755, 0.84, -0.10);
    door.add(sill);

    const weatherStrip = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.022, 1.05), rubberMat);
    weatherStrip.position.set(side * 0.785, 0.888, -0.10);
    door.add(weatherStrip);

    const card = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 1.02), trimDarkMat);
    card.position.set(side * 0.765, 0.585, -0.10);
    door.add(card);

    const cardCarbon = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.26, 0.80), carbonMat);
    cardCarbon.position.set(side * 0.734, 0.625, -0.06);
    door.add(cardCarbon);

    for (const rz of [-0.42, -0.06, 0.30]) {
      for (const ry of [0.51, 0.74]) {
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.005, 8), billetAlumMat);
        rivet.rotation.z = Math.PI / 2;
        rivet.position.set(side * 0.727, ry, rz);
        door.add(rivet);
      }
    }

    const latchCup = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.058, 0.115), trimMidMat);
    latchCup.position.set(side * 0.728, 0.755, -0.20);
    door.add(latchCup);

    const latchPull = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.076), billetAlumMat);
    latchPull.position.set(side * 0.716, 0.755, -0.195);
    door.add(latchPull);

    const strapBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 10), billetAlumMat);
    strapBolt.rotation.z = Math.PI / 2;
    strapBolt.position.set(side * 0.725, 0.66, -0.08);
    door.add(strapBolt);

    const pullStrap = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.10, 0.028), redFabricMat);
    pullStrap.position.set(side * 0.718, 0.615, -0.08);
    pullStrap.rotation.z = side * 0.12;
    door.add(pullStrap);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.34), trimMidMat);
    armrest.position.set(side * 0.714, 0.625, 0.04);
    door.add(armrest);

    const spkRing = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.012, 18), trimMidMat);
    spkRing.rotation.z = Math.PI / 2;
    spkRing.position.set(side * 0.730, 0.495, -0.34);
    door.add(spkRing);

    const spkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.015, 18), grilleMat);
    spkMesh.rotation.z = Math.PI / 2;
    spkMesh.position.set(side * 0.728, 0.495, -0.34);
    door.add(spkMesh);

    const mirrorMount = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.115, 0.115), trimDarkMat);
    mirrorMount.position.set(side * 0.78, 0.905, -0.58);
    door.add(mirrorMount);

    for (const dy of [-0.018, 0.018]) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.014, 0.036), trimDarkMat);
      stalk.position.set(side * 0.835, 0.915 + dy, -0.575);
      door.add(stalk);
    }

    const mirHousing = new THREE.Mesh(mirGeo, bodyPaintMat);
    if (side === -1) {
      mirHousing.scale.x = -1;
      mirHousing.position.set(-0.845, 0.942, -0.605);
      mirHousing.rotation.y = 0.18;
    } else {
      mirHousing.position.set(0.845, 0.942, -0.605);
      mirHousing.rotation.y = -0.18;
    }
    door.add(mirHousing);

    const sideMirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.086), mirrorGlassMat);
    sideMirrorGlass.position.set(side * 0.922, 0.942, -0.538);
    sideMirrorGlass.rotation.y = side * -0.18;
    door.add(sideMirrorGlass);

    doorsGroup.add(door);
  }
  root.add(doorsGroup);

  // 7. Педали, КПП и CNC-гидроручник
  const controlsGroup = new THREE.Group();
  controlsGroup.name = 'PedalsAndConsole';

  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.03, 1.35), trimDarkMat);
  floorPan.position.set(0, 0.36, -0.22);
  controlsGroup.add(floorPan);

  const heelPlate = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.012, 0.46), diamondFloorMat);
  heelPlate.position.set(-0.34, 0.378, -0.46);
  controlsGroup.add(heelPlate);

  const deadPedal = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.18, 0.014), diamondFloorMat);
  deadPedal.position.set(-0.60, 0.47, -0.62);
  deadPedal.rotation.x = -0.52;
  controlsGroup.add(deadPedal);

  const clutchPedal = buildRallyPedal(0.058, 0.098, darkMetalMat, billetAlumMat, rubberMat, false);
  clutchPedal.position.set(-0.465, 0.675, -0.64);
  controlsGroup.add(clutchPedal);

  const brakePedal = buildRallyPedal(0.066, 0.098, darkMetalMat, billetAlumMat, rubberMat, false);
  brakePedal.position.set(-0.355, 0.675, -0.64);
  controlsGroup.add(brakePedal);

  const throttlePedal = buildRallyPedal(0.048, 0.138, darkMetalMat, billetAlumMat, rubberMat, true);
  throttlePedal.position.set(-0.242, 0.675, -0.65);
  controlsGroup.add(throttlePedal);

  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.94), trimDarkMat);
  tunnel.position.set(0.06, 0.47, -0.14);
  controlsGroup.add(tunnel);

  const tunnelTop = new THREE.Mesh(new THREE.BoxGeometry(0.245, 0.014, 0.74), carbonMat);
  tunnelTop.position.set(0.06, 0.584, -0.18);
  controlsGroup.add(tunnelTop);

  const shifterBase = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.022, 0.115), billetAlumMat);
  shifterBase.position.set(-0.005, 0.598, -0.21);
  controlsGroup.add(shifterBase);

  for (const bx of [-0.042, 0.042]) {
    for (const bz of [-0.048, 0.048]) {
      const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.008, 6), darkMetalMat);
      sb.position.set(-0.005 + bx, 0.611, -0.21 + bz);
      controlsGroup.add(sb);
    }
  }

  const bootPts = [
    new THREE.Vector2(0.040, 0.0), new THREE.Vector2(0.032, 0.018), new THREE.Vector2(0.036, 0.032),
    new THREE.Vector2(0.024, 0.048), new THREE.Vector2(0.028, 0.062), new THREE.Vector2(0.015, 0.078)
  ];
  const shifterBoot = new THREE.Mesh(new THREE.LatheGeometry(bootPts, 14), rubberMat);
  shifterBoot.position.set(-0.005, 0.605, -0.21);
  controlsGroup.add(shifterBoot);

  const shifterPivot = new THREE.Group();
  shifterPivot.position.set(-0.005, 0.605, -0.21);

  const shifterRod = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.010, 0.185, 10), billetAlumMat);
  shifterRod.position.y = 0.095;
  shifterPivot.add(shifterRod);

  const revCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.016, 14), redAnodMat);
  revCollar.position.y = 0.168;
  shifterPivot.add(revCollar);

  const knobPts = [
    new THREE.Vector2(0.012, 0.0), new THREE.Vector2(0.018, 0.018),
    new THREE.Vector2(0.020, 0.048), new THREE.Vector2(0.017, 0.072), new THREE.Vector2(0.004, 0.080)
  ];
  const shiftKnob = new THREE.Mesh(new THREE.LatheGeometry(knobPts, 16), billetAlumMat);
  shiftKnob.position.y = 0.182;
  shifterPivot.add(shiftKnob);
  controlsGroup.add(shifterPivot);

  const hbBase = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.056, 0.135), darkMetalMat);
  hbBase.position.set(0.105, 0.615, -0.17);
  controlsGroup.add(hbBase);

  const masterCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.098, 12), billetAlumMat);
  masterCyl.rotation.x = Math.PI / 2;
  masterCyl.position.set(0.105, 0.625, -0.265);
  controlsGroup.add(masterCyl);

  const fluidCap = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.014, 0.032, 12), trimMidMat);
  fluidCap.position.set(0.105, 0.654, -0.275);
  controlsGroup.add(fluidCap);

  const anFit1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 6), blueAnodMat);
  anFit1.rotation.x = Math.PI / 2;
  anFit1.position.set(0.105, 0.625, -0.320);
  controlsGroup.add(anFit1);

  const anFit2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.016, 6), redAnodMat);
  anFit2.rotation.z = Math.PI / 2;
  anFit2.position.set(0.125, 0.625, -0.255);
  controlsGroup.add(anFit2);

  controlsGroup.add(tube([[0.105, 0.625, -0.325], [0.105, 0.615, -0.39], [0.09, 0.57, -0.44]], 0.0042, braidHoseMat, 12, 6));
  controlsGroup.add(tube([[0.130, 0.625, -0.255], [0.155, 0.615, -0.30], [0.145, 0.575, -0.37]], 0.0042, braidHoseMat, 12, 6));

  const handbrakePivot = new THREE.Group();
  handbrakePivot.position.set(0.105, 0.635, -0.18);
  handbrakePivot.rotation.x = 0.06;

  const hbShape = new THREE.Shape();
  hbShape.moveTo(-0.014, 0);
  hbShape.lineTo(0.014, 0);
  hbShape.lineTo(0.011, 0.185);
  hbShape.lineTo(-0.011, 0.185);
  hbShape.closePath();
  [0.045, 0.095, 0.142].forEach((hy) => {
    const h = new THREE.Path();
    h.absarc(0, hy, 0.0055, 0, Math.PI * 2, true);
    hbShape.holes.push(h);
  });

  const hbArmGeo = new THREE.ExtrudeGeometry(hbShape, { depth: 0.014, bevelEnabled: false });
  hbArmGeo.rotateY(Math.PI / 2);
  hbArmGeo.translate(-0.007, 0, 0);
  handbrakePivot.add(new THREE.Mesh(hbArmGeo, darkMetalMat));

  const hbLock = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.016), redAnodMat);
  hbLock.position.set(0, 0.025, 0.016);
  handbrakePivot.add(hbLock);

  const hbGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.016, 0.120, 14), rubberMat);
  hbGrip.position.y = 0.242;
  handbrakePivot.add(hbGrip);

  for (let g = 0; g < 5; g++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0168, 0.0022, 6, 14), trimMidMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.y = 0.205 + g * 0.018;
    handbrakePivot.add(rib);
  }

  const hbTopCap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.018, 14), goldAnodMat);
  hbTopCap.position.y = 0.308;
  handbrakePivot.add(hbTopCap);

  controlsGroup.add(handbrakePivot);
  root.add(controlsGroup);

  root.userData = {
    preset,
    anchors: {
      cameraEyePos: new THREE.Vector3(-0.34, 1.075, 0.18),
      cameraLookTarget: new THREE.Vector3(-0.34, 0.99, -2.6),
      steeringHubPos: new THREE.Vector3(-0.34, 0.852, -0.235),
      steeringTiltX: -0.24,
      clusterScreenSlot: clusterScreen
    },
    setRainEnabled(enabled) {
      rainLayer.visible = Boolean(enabled);
      rainLayerMat.opacity = enabled ? 0.60 : 0.0;
    },
    setWiperPhase(phase) {
      const clamped = Math.max(0, Math.min(1, phase));
      const angle = -clamped * 1.42;
      wiperPivots[0].rotation.z = angle;
      wiperPivots[1].rotation.z = angle;
    },
    setPedals({ throttle = 0, brake = 0, clutch = 0 } = {}) {
      throttlePedal.rotation.x = -throttle * 0.26;
      brakePedal.rotation.x = -brake * 0.22;
      clutchPedal.rotation.x = -clutch * 0.26;
    },
    setShifterOffset(offset) {
      shifterPivot.rotation.x = THREE.MathUtils.clamp(offset, -1, 1) * 0.22;
    },
    setHandbrakePull(pull) {
      handbrakePivot.rotation.x = 0.06 + THREE.MathUtils.clamp(pull, 0, 1) * 0.38;
    },
    setPalette({ bodyColor: bCol, cageColor: cCol } = {}) {
      if (bCol !== undefined) bodyPaintMat.color.setHex(bCol);
      if (cCol !== undefined) cageMat.color.setHex(cCol);
    }
  };

  return root;
}
