/**
 * NEON RALLY 3D — Модель №6: CockpitSteeringRig (Руль, живая цифровая приборка и руки в перчатках)
 *
 * Каноническая система координат:
 *   -Z = Вперёд, +Z = Назад (к пилоту), +X = Право, -X = Лево, +Y = Вверх.
 *   1 единица = 1 метр.
 *
 * Совместимость со стыками Модели №5 (CockpitInterior):
 *   - steeringRig крепится к якорю steeringHubPos: (-0.34, 0.852, -0.235), tiltX: -0.24 rad
 *   - liveDashModule устанавливается в нишу приборной панели позади руля (-0.34, 0.895, -0.525)
 *
 * Содержит:
 *   - Глубокий 3-спицевый раллийный руль с замшевым ободом, анатомическими наплывами,
 *     верхней нулевой меткой, 6 болтами ступицы, кнопками NITRO/RADIO и карбоновыми лепестками
 *   - Руки пилота в огнеупорных раллийных перчатках FIA (5 согнутых пальцев на ободе,
 *     защитные накладки на костяшках, акцентные вставки, ремешки на липучке и предплечья с IK-ориентацией)
 *   - Живой динамический цифровой дисплей приборной панели (CanvasTexture 512×256)
 *     с дугой тахометра, передачей, скоростью, наддувом и 3D-шифт-лайтом (7 LED)
 */

import * as THREE from 'three';
import {
  createCarbonWeaveTextures,
  createSuedeGripTextures
} from '../textures/tex_pbr_utils.js';

export const STEERING_PRESETS = {
  wrcYellow: {
    name: 'WRC Classic Yellow',
    markerColor: 0xfacc15,
    spokeColor: 0x3a414d,
    gloveAccent: 0xfacc15,
    sleeveColor: 0x1e293b,
    lcdAccent: '#38bdf8'
  },
  stradaRed: {
    name: 'Group A Strada Red',
    markerColor: 0xef4444,
    spokeColor: 0xcbd5e1,
    gloveAccent: 0xef4444,
    sleeveColor: 0x991b1b,
    lcdAccent: '#f87171'
  },
  neonCyan: {
    name: 'Neon Drift Spec',
    markerColor: 0x38bdf8,
    spokeColor: 0x1e242d,
    gloveAccent: 0x38bdf8,
    sleeveColor: 0x0f172a,
    lcdAccent: '#22d3ee'
  },
  worksOrange: {
    name: 'Canyon Works Orange',
    markerColor: 0xf97316,
    spokeColor: 0x2b303a,
    gloveAccent: 0xf97316,
    sleeveColor: 0x27272a,
    lcdAccent: '#fb923c'
  }
};

/**
 * Создаёт живой обновляемый CanvasTexture цифровой приборной панели (512×256)
 */
function createLiveDashCanvas(lcdAccent = '#38bdf8') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  function draw({
    rpm = 4800,
    maxRpm = 8000,
    speedKmh = 132,
    gear = '4',
    boost = 0.72,
    nitro = 0.65,
    stageTime = '01:48.3'
  } = {}) {
    const ratio = Math.max(0, Math.min(1, rpm / maxRpm));

    // Фон ЖК-дисплея с лёгким свечением (как на концепте 1000039656.jpg)
    const bgGrad = ctx.createRadialGradient(256, 128, 24, 256, 128, 290);
    bgGrad.addColorStop(0, '#10293d');
    bgGrad.addColorStop(1, '#06111a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 512, 256);

    // Тонкая сетка/рамка
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, 496, 240);

    // Дуга тахометра слева-вверху
    const cx = 195;
    const cy = 205;
    const r = 138;
    const startA = Math.PI * 1.06;
    const endA = Math.PI * 1.88;
    const segs = 28;

    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 0.78) / segs;
      const a0 = startA + (endA - startA) * t0;
      const a1 = startA + (endA - startA) * t1;
      const active = t0 <= ratio;

      let col = 'rgba(148, 163, 184, 0.16)';
      if (active) {
        if (t0 > 0.82) col = '#ef4444';
        else if (t0 > 0.65) col = '#facc15';
        else col = lcdAccent;
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.arc(cx, cy, r, a0, a1);
      ctx.stroke();
    }

    // Цифры оборотов вдоль шкалы (1..8)
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'center';
    for (let n = 1; n <= 8; n++) {
      const frac = (n - 1) / 7;
      const a = startA + (endA - startA) * frac;
      const tx = cx + Math.cos(a) * (r - 28);
      const ty = cy + Math.sin(a) * (r - 28) + 6;
      ctx.fillStyle = n >= 7 ? '#f87171' : '#cbd5e1';
      ctx.fillText(String(n), tx, ty);
    }

    // Крупная текущая передача в центре дуги
    ctx.fillStyle = ratio > 0.88 ? '#f87171' : '#f8fafc';
    ctx.font = 'bold 104px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(gear), cx + 12, 212);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('GEAR', cx + 12, 234);

    // Справа: скорость KM/H
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e0f2fe';
    ctx.font = 'bold 68px monospace';
    ctx.fillText(String(Math.round(speedKmh)).padStart(3, ' '), 482, 166);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('KM/H', 480, 194);

    // Верхний правый угол: RPM и время этапа
    ctx.fillStyle = lcdAccent;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${Math.round(rpm)} RPM`, 480, 48);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`STG ${stageTime}`, 480, 76);

    // Нижняя правая полоса TURBO BOOST & NITRO
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('BOOST', 332, 216);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(388, 205, 92, 11);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(388, 205, Math.round(92 * Math.max(0, Math.min(1, boost))), 11);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText('NITRO', 332, 236);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(388, 225, 92, 11);
    ctx.fillStyle = '#f472b6';
    ctx.fillRect(388, 225, Math.round(92 * Math.max(0, Math.min(1, nitro))), 11);

    texture.needsUpdate = true;
  }

  draw();
  return { canvas, texture, draw };
}

/**
 * Создаёт детализированную руку в гоночной перчатке FIA (5 пальцев, накладки на костяшки,
 * ремешок запястья) в локальной системе, центрированной на точке хвата обода руля.
 */
function buildGlovedHand(side, gloveMat, palmMat, accentMat, strapMat, skinMat) {
  // side = -1 (левая рука на 9 часов), +1 (правая рука на 3 часа)
  const hand = new THREE.Group();
  hand.name = side === -1 ? 'LeftGlovedHand' : 'RightGlovedHand';

  // Тыльная сторона ладони (скульптурная форма)
  const palmBack = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.088, 0.036), gloveMat);
  palmBack.position.set(side * 0.016, -0.008, 0.018);
  palmBack.rotation.z = side * 0.12;
  hand.add(palmBack);

  // Мягкая замшевая накладка ладони, прилегающая к ободу
  const palmPad = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.076, 0.014), palmMat);
  palmPad.position.set(side * 0.004, -0.006, 0.002);
  hand.add(palmPad);

  // Защитная акцентная полоса/броня на костяшках (как жёлтые вставки в 1000039656.jpg)
  const knuckleArmor = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.078, 0.022), accentMat);
  knuckleArmor.position.set(side * 0.038, -0.006, 0.026);
  knuckleArmor.rotation.z = side * 0.10;
  hand.add(knuckleArmor);

  // Боковая акцентная полоса вдоль внешнего ребра перчатки
  const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.095, 0.014), accentMat);
  sideStripe.position.set(side * 0.048, -0.042, 0.016);
  sideStripe.rotation.z = side * 0.14;
  hand.add(sideStripe);

  // 4 согнутых пальца, обхватывающих обод руля спереди и сзади
  const fingerYs = [0.028, 0.008, -0.012, -0.032];
  const fingerLens = [0.044, 0.048, 0.045, 0.038];
  fingerYs.forEach((fy, idx) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(side * 0.024, fy, 0.012);

    // Проксимальная фаланга (обходит обод спереди)
    const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.0095, fingerLens[idx] * 0.68, 8), gloveMat);
    seg1.rotation.z = Math.PI / 2;
    seg1.position.set(-side * 0.016, 0, -0.010);
    seg1.rotation.y = side * 0.48;
    fGroup.add(seg1);

    // Дистальная фаланга (загибается за обод руля)
    const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0082, 0.0088, fingerLens[idx] * 0.58, 8), palmMat);
    seg2.rotation.z = Math.PI / 2;
    seg2.position.set(-side * 0.028, 0, -0.026);
    seg2.rotation.y = -side * 0.42;
    fGroup.add(seg2);

    // Жёлтая накладка на сустав пальца
    if (idx < 3) {
      const fAccent = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.011, 0.006), accentMat);
      fAccent.position.set(-side * 0.008, 0, 0.001);
      fGroup.add(fAccent);
    }

    hand.add(fGroup);
  });

  // Большой палец (лежит сверху-внутри обода на выступе-упоре)
  const thumb1 = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0115, 0.042, 8), gloveMat);
  thumb1.position.set(-side * 0.014, 0.038, 0.015);
  thumb1.rotation.set(0.25, 0, side * 0.58);
  hand.add(thumb1);

  const thumb2 = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.032, 8), palmMat);
  thumb2.position.set(-side * 0.036, 0.048, 0.004);
  thumb2.rotation.set(0.45, 0, side * 1.15);
  hand.add(thumb2);

  // Манжета перчатки + застёжка на липучке на запястье
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.085, 12), gloveMat);
  cuff.position.set(side * 0.028, -0.072, 0.036);
  cuff.rotation.set(0.42, 0, side * -0.22);
  hand.add(cuff);

  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.041, 0.018, 12), strapMat);
  strap.position.set(side * 0.026, -0.068, 0.034);
  strap.rotation.set(0.42, 0, side * -0.22);
  hand.add(strap);

  // Точка стыка запястья для предплечья
  const wristAnchor = new THREE.Object3D();
  wristAnchor.position.set(side * 0.034, -0.105, 0.052);
  hand.add(wristAnchor);

  return { hand, wristAnchor };
}

/**
 * Главный фабричный метод Модели №6: CockpitSteeringRig
 */
export function createCockpitSteeringRig(options = {}) {
  const {
    preset = 'wrcYellow',
    showHands = true,
    includeLiveDash = true,
    isLegacyGL = false
  } = options;

  const cfg = STEERING_PRESETS[preset] || STEERING_PRESETS.wrcYellow;

  const root = new THREE.Group();
  root.name = 'CockpitSteeringRig';

  // --- Текстуры ---
  const suedeTex = createSuedeGripTextures(256);
  const carbonTex = createCarbonWeaveTextures(256);
  const liveDash = createLiveDashCanvas(cfg.lcdAccent);

  // --- Материалы ---
  const suedeMat = new THREE.MeshStandardMaterial({
    color: 0x20242c,
    map: suedeTex.map,
    normalMap: isLegacyGL ? null : suedeTex.normalMap,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.92,
    metalness: 0.04
  });

  const markerMat = new THREE.MeshStandardMaterial({
    color: cfg.markerColor,
    roughness: 0.55,
    metalness: 0.08
  });

  const spokeMat = new THREE.MeshStandardMaterial({
    color: cfg.spokeColor,
    roughness: 0.30,
    metalness: 0.82
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x232730,
    map: carbonTex.map,
    normalMap: isLegacyGL ? null : carbonTex.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughnessMap: carbonTex.roughnessMap,
    roughness: 0.32,
    metalness: 0.28
  });

  const billetAlumMat = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, roughness: 0.24, metalness: 0.92 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.42, metalness: 0.78 });
  const goldAnodMat = new THREE.MeshStandardMaterial({ color: 0xd9a126, roughness: 0.28, metalness: 0.86 });
  const redBtnMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.6, roughness: 0.35 });
  const yellowBtnMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x854d0e, emissiveIntensity: 0.5, roughness: 0.35 });

  // Материалы перчаток и рук
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.85, metalness: 0.06 });
  const glovePalmMat = new THREE.MeshStandardMaterial({
    color: 0x181b20,
    map: suedeTex.map,
    roughness: 0.94,
    metalness: 0.03
  });
  const gloveAccentMat = new THREE.MeshStandardMaterial({ color: cfg.gloveAccent, roughness: 0.62, metalness: 0.12 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.88, metalness: 0.08 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8a88a, roughness: 0.72, metalness: 0.02 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: cfg.sleeveColor, roughness: 0.86, metalness: 0.04 });

  // =========================================================================
  // 1. ЖИВАЯ ЦИФРОВАЯ ПРИБОРНАЯ ПАНЕЛЬ (устанавливается позади руля в козырьке)
  // =========================================================================
  const dashModule = new THREE.Group();
  dashModule.name = 'LiveDigitalDash';
  // Позиция относительно ступицы руля (если руль в (-0.34, 0.852, -0.235), то приборка на 0.29м впереди и чуть выше)
  dashModule.position.set(0, 0.048, -0.295);
  dashModule.rotation.x = -0.14;
  dashModule.visible = includeLiveDash;

  const dashHousing = new THREE.Mesh(new THREE.BoxGeometry(0.268, 0.138, 0.028), carbonMat);
  dashModule.add(dashHousing);

  const dashFrame = new THREE.Mesh(new THREE.BoxGeometry(0.248, 0.120, 0.032), darkMetalMat);
  dashModule.add(dashFrame);

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.226, 0.104),
    new THREE.MeshBasicMaterial({ map: liveDash.texture })
  );
  screenMesh.position.z = 0.017;
  dashModule.add(screenMesh);

  // 7 динамических 3D-светодиодов шифт-лайта над экраном
  const shiftLeds = [];
  const shiftColors = [0x22c55e, 0x22c55e, 0x22c55e, 0xfacc15, 0xfacc15, 0xef4444, 0xef4444];
  for (let i = 0; i < 7; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: shiftColors[i],
      emissive: shiftColors[i],
      emissiveIntensity: 0.15,
      roughness: 0.25
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.008), mat);
    led.position.set(-0.060 + i * 0.020, 0.062, 0.016);
    dashModule.add(led);
    shiftLeds.push({ mesh: led, mat, threshold: 0.52 + i * 0.065 });
  }

  // Боковые индикаторы слева и справа от ЖК-экрана
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const ind = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.004, 0.006, 8),
        new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.4 })
      );
      ind.rotation.x = Math.PI / 2;
      ind.position.set(s * 0.124, 0.022 - j * 0.016, 0.016);
      dashModule.add(ind);
    }
  }

  root.add(dashModule);

  // =========================================================================
  // 2. УЗЕЛ РУЛЕВОГО КОЛЕСА (С НАКЛОНОМ КАК В МОДЕЛИ №5)
  // =========================================================================
  const steeringMount = new THREE.Group();
  steeringMount.name = 'SteeringTiltMount';
  steeringMount.rotation.x = -0.24; // Совпадает со steeringTiltX из Модели №5

  // Задний фланец быстросъёма + подрулевые карбоновые лепестки (не вращаются или вращаются с рулём)
  const wheelPivot = new THREE.Group();
  wheelPivot.name = 'SteeringWheelPivot';

  const rimRadius = 0.168;
  const tubeRadius = 0.0175;
  const dishDepth = 0.058; // Глубокий спортивный вылет (deep dish)

  // Обод руля (замша с нормалями)
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimRadius, tubeRadius, 18, 44), suedeMat);
  rim.position.z = dishDepth;
  wheelPivot.add(rim);

  // Верхняя центральная нулевая метка (12 часов, жёлтая/красная)
  const topMark = new THREE.Mesh(
    new THREE.TorusGeometry(rimRadius, tubeRadius + 0.0012, 14, 10, 0.15),
    markerMat
  );
  topMark.position.z = dishDepth;
  topMark.rotation.z = Math.PI / 2 - 0.075;
  wheelPivot.add(topMark);

  // Анатомические утолщения под большие пальцы (на 10 и 2 часа)
  for (const ang of [Math.PI * 0.16, Math.PI * 0.84]) {
    const bulge = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10), suedeMat);
    bulge.scale.set(1.1, 1.35, 0.92);
    bulge.position.set(Math.cos(ang) * (rimRadius - 0.004), Math.sin(ang) * (rimRadius - 0.004), dishDepth);
    bulge.rotation.z = ang;
    wheelPivot.add(bulge);
  }

  // --- Глубокие 3 спицы из фрезерованного металла (выходят из ступицы z=0 к ободу z=dishDepth) ---
  // Центральная тарелка ступицы
  const hubPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.058, 0.014, 24), spokeMat);
  hubPlate.rotation.x = Math.PI / 2;
  hubPlate.position.z = 0.006;
  wheelPivot.add(hubPlate);

  // Кольцо с 6 винтами Sparco/OMP вокруг кнопки сигнала
  const hornBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.016, 20), darkMetalMat);
  hornBezel.rotation.x = Math.PI / 2;
  hornBezel.position.z = 0.012;
  wheelPivot.add(hornBezel);

  const hornCap = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.029, 0.012, 20), carbonMat);
  hornCap.rotation.x = Math.PI / 2;
  hornCap.position.z = 0.018;
  wheelPivot.add(hornCap);

  const hornRing = new THREE.Mesh(new THREE.TorusGeometry(0.029, 0.0022, 8, 20), markerMat);
  hornRing.position.z = 0.024;
  wheelPivot.add(hornRing);

  for (let b = 0; b < 6; b++) {
    const ba = (b / 6) * Math.PI * 2 + Math.PI / 6;
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0036, 0.0036, 0.008, 6), billetAlumMat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(Math.cos(ba) * 0.044, Math.sin(ba) * 0.044, 0.014);
    wheelPivot.add(bolt);
  }

  // Функция построения наклонённой глубокой спицы с облегчающим вырезом
  function buildDishedSpoke(angleZ, length, widthBase, widthTip) {
    const spGrp = new THREE.Group();
    spGrp.rotation.z = angleZ;

    // Профиль спицы в плоскости X-Y
    const s = new THREE.Shape();
    s.moveTo(0.044, -widthBase * 0.5);
    s.lineTo(length, -widthTip * 0.5);
    s.lineTo(length, widthTip * 0.5);
    s.lineTo(0.044, widthBase * 0.5);
    s.closePath();

    // Овальное облегчающее отверстие
    const hole = new THREE.Path();
    hole.absellipse(length * 0.62, 0, 0.022, widthTip * 0.24, 0, Math.PI * 2, true, 0);
    s.holes.push(hole);

    const spGeo = new THREE.ExtrudeGeometry(s, {
      depth: 0.008,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2
    });
    const spMesh = new THREE.Mesh(spGeo, spokeMat);
    // Вылет вперёд к ободу (deep-dish угол ~24°)
    spMesh.rotation.y = -0.36;
    spMesh.position.set(0, 0, 0.004);
    spGrp.add(spMesh);

    return spGrp;
  }

  // Левая, правая и нижняя спицы (классическая 3-спицевая геометрия как в 1000039656.jpg)
  wheelPivot.add(buildDishedSpoke(0, 0.168, 0.054, 0.036));
  wheelPivot.add(buildDishedSpoke(Math.PI, 0.168, 0.054, 0.036));
  wheelPivot.add(buildDishedSpoke(-Math.PI / 2, 0.168, 0.062, 0.044));

  // Кнопки NITRO (красная справа) и RADIO (жёлтая слева) на спицах
  for (const [bx, mat] of [[-0.088, yellowBtnMat], [0.088, redBtnMat]]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.012, 12), darkMetalMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(bx, 0.004, 0.038);
    wheelPivot.add(pod);

    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.010, 12), mat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(bx, 0.004, 0.043);
    wheelPivot.add(btn);
  }

  // Карбоновые подрулевые лепестки переключения передач позади руля
  for (const s of [-1, 1]) {
    const padShape = new THREE.Shape();
    padShape.moveTo(0, -0.025);
    padShape.lineTo(0.045, -0.035);
    padShape.lineTo(0.052, 0.055);
    padShape.lineTo(0.008, 0.042);
    padShape.closePath();

    const paddle = new THREE.Mesh(
      new THREE.ExtrudeGeometry(padShape, { depth: 0.004, bevelEnabled: false }),
      carbonMat
    );
    if (s === -1) {
      paddle.scale.x = -1;
      paddle.position.set(-0.072, 0.015, -0.022);
    } else {
      paddle.position.set(0.072, 0.015, -0.022);
    }
    wheelPivot.add(paddle);
  }

  // Задняя ступица-адаптер к быстросъёму Модели №5
  const rearBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.034, 0.042, 16), goldAnodMat);
  rearBoss.rotation.x = Math.PI / 2;
  rearBoss.position.z = -0.020;
  wheelPivot.add(rearBoss);

  // =========================================================================
  // 3. РУКИ ПИЛОТА В ПЕРЧАТКАХ FIA + ДИНАМИЧЕСКИЕ ПРЕДПЛЕЧЬЯ (IK К ПЛЕЧАМ)
  // =========================================================================
  const handsGroup = new THREE.Group();
  handsGroup.name = 'DriverHandsOnWheel';
  handsGroup.visible = showHands;

  // Левая рука на 9 часов, правая на 3 часа (чуть выше горизонтали)
  const leftHandData = buildGlovedHand(-1, gloveMat, glovePalmMat, gloveAccentMat, strapMat, skinMat);
  leftHandData.hand.position.set(-rimRadius - 0.002, 0.012, dishDepth + 0.004);
  handsGroup.add(leftHandData.hand);

  const rightHandData = buildGlovedHand(1, gloveMat, glovePalmMat, gloveAccentMat, strapMat, skinMat);
  rightHandData.hand.position.set(rimRadius + 0.002, 0.012, dishDepth + 0.004);
  handsGroup.add(rightHandData.hand);

  wheelPivot.add(handsGroup);
  steeringMount.add(wheelPivot);

  // Предплечья (крепятся в steeringMount и на каждом кадре ориентируются от запястья к плечам/локтям)
  const forearmsGroup = new THREE.Group();
  forearmsGroup.name = 'DriverForearms';
  forearmsGroup.visible = showHands;

  function buildForearmSegment() {
    const g = new THREE.Group();
    // Обнажённый краешек запястья + рукав гоночного комбинезона
    const wristSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.036, 0.05, 12), skinMat);
    wristSkin.rotation.x = Math.PI / 2;
    wristSkin.position.z = 0.025;
    g.add(wristSkin);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.052, 0.34, 14), sleeveMat);
    sleeve.rotation.x = Math.PI / 2;
    sleeve.position.z = 0.21;
    g.add(sleeve);

    // Акцентная полоса вдоль рукава комбинезона
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.32), gloveAccentMat);
    stripe.position.set(0, 0.044, 0.21);
    g.add(stripe);

    return g;
  }

  const leftForearm = buildForearmSegment();
  const rightForearm = buildForearmSegment();
  forearmsGroup.add(leftForearm);
  forearmsGroup.add(rightForearm);
  steeringMount.add(forearmsGroup);

  root.add(steeringMount);

  // Фиксированные точки локтей пилота в локальных координатах steeringMount
  const leftElbowTarget = new THREE.Vector3(-0.26, -0.28, 0.42);
  const rightElbowTarget = new THREE.Vector3(0.26, -0.28, 0.42);
  const tmpWrist = new THREE.Vector3();

  function updateForearms() {
    if (!forearmsGroup.visible) return;
    wheelPivot.updateMatrixWorld(true);

    // Левое предплечье: ставим в мировых/локальных координатах запястья и направляем к локтю
    tmpWrist.copy(leftHandData.wristAnchor.position);
    leftHandData.hand.localToWorld(tmpWrist);
    steeringMount.worldToLocal(tmpWrist);
    leftForearm.position.copy(tmpWrist);
    leftForearm.lookAt(steeringMount.localToWorld(leftElbowTarget.clone()));

    // Правое предплечье
    tmpWrist.copy(rightHandData.wristAnchor.position);
    rightHandData.hand.localToWorld(tmpWrist);
    steeringMount.worldToLocal(tmpWrist);
    rightForearm.position.copy(tmpWrist);
    rightForearm.lookAt(steeringMount.localToWorld(rightElbowTarget.clone()));
  }

  // Первичное выравнивание предплечий
  root.updateMatrixWorld(true);
  updateForearms();

  // =========================================================================
  // API УПРАВЛЕНИЯ (руль, телеметрия живой приборки, видимость рук)
  // =========================================================================
  root.userData = {
    preset,

    /** Поворот руля в радианах (от -1.4 до +1.4 рад) с IK-подстройкой предплечий */
    setSteering(angleRad) {
      // Положительный угол поворота вправо (по часовой стрелке от лица пилота) -> -Z rotation
      wheelPivot.rotation.z = -angleRad;
      updateForearms();
    },

    /** Обновление живой цифровой приборки и 3D-шифт-лайтов */
    updateTelemetry(data = {}) {
      liveDash.draw(data);
      const ratio = Math.max(0, Math.min(1, (data.rpm ?? 0) / (data.maxRpm ?? 8000)));
      const flash = ratio > 0.93 ? (Math.sin(performance.now() * 0.03) > 0 ? 2.4 : 0.2) : 1.8;
      shiftLeds.forEach((led) => {
        const on = ratio >= led.threshold;
        led.mat.emissiveIntensity = on ? flash : 0.08;
      });
    },

    /** Показать/скрыть руки в перчатках */
    setHandsVisible(visible) {
      handsGroup.visible = Boolean(visible);
      forearmsGroup.visible = Boolean(visible);
      if (visible) updateForearms();
    },

    /** Показать/скрыть встроенный блок живой приборки */
    setLiveDashVisible(visible) {
      dashModule.visible = Boolean(visible);
    },

    /** Прямой доступ к динамической текстуре (если нужно наложить на экран Модели №5) */
    liveDashTexture: liveDash.texture
  };

  return root;
}
