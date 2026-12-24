// Модель №3: Детализированный набор раллийного обвеса и навесных деталей (RallyAeroKit.js)
// Канонические оси авто: -Z вперёд, +Z назад, +X вправо, +Y вверх.
// Модульные детали:
// 1. Hatch Wing (спойлер Group A со скульптурными торцевыми шайбами, закрылком Герни и болтами)
// 2. Sedan Wing (двухъярусное антикрыло WRC с аэродинамическими пилонами и рассекателями)
// 3. Hood Scoop (воздухозаборник интеркулера с утопленным тоннелем, сплиттер-рёбрами и сеткой)
// 4. Roof Scoop (вентиляционный заборник крыши с перегородкой, окантовкой и крепежом)
// 5. Mudflap (фигурный брызговик с фаской, полосой, металлической планкой и 4 болтами)
// 6. Rally Exhaust (банка с хомутами-креплениями, подводящей трубой, перфорацией и титановым градиентом)
// 7. Roof Antenna (антенна на витой пружине с резиновым пыльником и наконечником)
// 8. FIA Tow Hook (фрезерованная проушина с кронштейном, осью и болтами)

import * as THREE from 'three';
import { createCarbonWeaveTextures, createHoneycombMeshTextures } from '../textures/tex_pbr_utils.js';

export const RALLY_AERO_THEMES = {
  strada_red: {
    id: 'strada_red',
    label: 'Strada Red',
    paintColor: 0xd62828,
    accentColor: 0x1c212b,
    mudflapColor: 0xc92020,
    stripeColor: 0xf4f6fa,
    towColor: 0xe63946,
    useCarbon: false
  },
  apex_blue: {
    id: 'apex_blue',
    label: 'Apex Rally Blue',
    paintColor: 0x1d63c4,
    accentColor: 0x161b24,
    mudflapColor: 0x1a4e9e,
    stripeColor: 0xffd166,
    towColor: 0xffc300,
    useCarbon: false
  },
  wrc_white: {
    id: 'wrc_white',
    label: 'Group A White',
    paintColor: 0xedf1f7,
    accentColor: 0x1a2029,
    mudflapColor: 0xd62828,
    stripeColor: 0x1a2029,
    towColor: 0xd62828,
    useCarbon: false
  },
  carbon_pro: {
    id: 'carbon_pro',
    label: 'WRC Carbon Pro',
    paintColor: 0x262c36,
    accentColor: 0x141820,
    mudflapColor: 0x1b2028,
    stripeColor: 0x5ce1ff,
    towColor: 0xffbe0b,
    useCarbon: true
  }
};

function makeMaterialBundle(theme, isLegacy = false) {
  const carbon = theme.useCarbon ? createCarbonWeaveTextures() : null;
  const honeycomb = createHoneycombMeshTextures();

  const paintMat = isLegacy
    ? new THREE.MeshStandardMaterial({
        color: theme.paintColor,
        map: carbon ? carbon.map : null,
        normalMap: carbon ? carbon.normalMap : null,
        roughness: theme.useCarbon ? 0.34 : 0.28,
        metalness: theme.useCarbon ? 0.24 : 0.16
      })
    : new THREE.MeshPhysicalMaterial({
        color: theme.paintColor,
        map: carbon ? carbon.map : null,
        normalMap: carbon ? carbon.normalMap : null,
        roughness: theme.useCarbon ? 0.30 : 0.24,
        metalness: theme.useCarbon ? 0.24 : 0.16,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16
      });

  const trimMat = new THREE.MeshStandardMaterial({
    color: theme.accentColor,
    roughness: 0.46,
    metalness: 0.48
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: honeycomb.map,
    normalMap: honeycomb.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughness: 0.62,
    metalness: 0.35
  });

  const flapMat = new THREE.MeshStandardMaterial({
    color: theme.mudflapColor,
    roughness: 0.54,
    metalness: 0.05
  });

  const stripeMat = new THREE.MeshStandardMaterial({
    color: theme.stripeColor,
    roughness: 0.38,
    metalness: 0.12
  });

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd4e0,
    roughness: 0.22,
    metalness: 0.90
  });

  const heatGoldMat = new THREE.MeshStandardMaterial({
    color: 0xc99b52,
    roughness: 0.24,
    metalness: 0.92
  });

  const heatBlueMat = new THREE.MeshStandardMaterial({
    color: 0x456bb8,
    roughness: 0.22,
    metalness: 0.94
  });

  const darkBoreMat = new THREE.MeshStandardMaterial({
    color: 0x090b0f,
    roughness: 0.95,
    metalness: 0.1
  });

  const towMat = new THREE.MeshStandardMaterial({
    color: theme.towColor,
    roughness: 0.32,
    metalness: 0.32
  });

  return {
    paintMat, trimMat, grilleMat, flapMat, stripeMat, steelMat, heatGoldMat, heatBlueMat, darkBoreMat, towMat,
    all: [paintMat, trimMat, grilleMat, flapMat, stripeMat, steelMat, heatGoldMat, heatBlueMat, darkBoreMat, towMat]
  };
}

/** Аэродинамический профиль крыла (leading edge в -Z, trailing edge в +Z) */
function buildAirfoilBladeGeometry(span = 1.24, chord = 0.22, thickness = 0.032) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.004);
  shape.quadraticCurveTo(chord * 0.22, thickness * 0.88, chord * 0.62, thickness * 0.46);
  shape.lineTo(chord, 0.014);
  shape.lineTo(chord, -0.004);
  shape.quadraticCurveTo(chord * 0.55, -thickness * 0.24, chord * 0.18, -thickness * 0.34);
  shape.quadraticCurveTo(0, -thickness * 0.18, 0, 0.004);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: span,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.005
  });
  geom.translate(-chord * 0.5, 0, -span * 0.5);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Скульптурная торцевая шайба крыла (endplate) в плоскости YZ, вытянутая по X */
function buildEndplateGeometry(length = 0.26, height = 0.18, thickness = 0.012) {
  const halfL = length * 0.5;
  const halfH = height * 0.5;
  const shape = new THREE.Shape();
  // x в Shape -> Z (длина), y -> Y (высота)
  shape.moveTo(-halfL, -halfH * 0.65);
  shape.lineTo(-halfL * 0.72, halfH);
  shape.lineTo(halfL, halfH * 0.92);
  shape.lineTo(halfL, -halfH * 0.85);
  shape.lineTo(halfL * 0.15, -halfH);
  shape.lineTo(-halfL * 0.55, -halfH * 0.95);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.0025,
    bevelThickness: 0.0025
  });
  geom.translate(0, 0, -thickness * 0.5);
  // Поворачиваем на -PI/2 вокруг Y: x -> +Z, z -> -X
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Аэродинамическая скошенная стойка-пилон для высокого крыла WRC */
function buildSweptPylonGeometry(height = 0.24, baseChord = 0.17, topChord = 0.13, thickness = 0.016) {
  const shape = new THREE.Shape();
  shape.moveTo(-baseChord * 0.5, 0);
  shape.lineTo(-topChord * 0.35 + 0.03, height);
  shape.lineTo(topChord * 0.65 + 0.03, height);
  shape.lineTo(baseChord * 0.5, 0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.002,
    bevelThickness: 0.002
  });
  geom.translate(0, 0, -thickness * 0.5);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Скульптурный воздухозаборник с утопленной передней кромкой (-Z вперёд) */
function buildScoopShellGeometry(width, height, length) {
  const halfW = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfW * 0.82, height);
  shape.lineTo(halfW * 0.82, height);
  shape.lineTo(halfW, 0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: length,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 6,
    bevelSize: 0.007,
    bevelThickness: 0.007
  });

  geom.translate(0, 0.005, -length * 0.5);

  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (z + length * 0.5) / length));
    if (y > 0.012) {
      const drop = Math.pow(t, 1.8) * (height * 0.90);
      pos.setY(i, Math.max(0.006, y - drop));
    }
    const taper = 1 - t * 0.24;
    pos.setX(i, x * taper);
  }
  geom.computeVertexNormals();
  return geom;
}

/** Фигурный раллийный брызговик с закруглёнными нижними углами */
function buildMudflapGeometry(width = 0.23, height = 0.22, thickness = 0.007) {
  const hw = width * 0.5;
  const r = 0.024;
  const shape = new THREE.Shape();
  shape.moveTo(-hw * 0.92, 0);
  shape.lineTo(hw * 0.92, 0);
  shape.lineTo(hw, -height + r);
  shape.quadraticCurveTo(hw, -height, hw - r, -height);
  shape.lineTo(-hw + r, -height);
  shape.quadraticCurveTo(-hw, -height, -hw, -height + r);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 1,
    steps: 1,
    bevelSize: 0.0018,
    bevelThickness: 0.0018
  });
  geom.translate(0, 0, -thickness * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/** Полая выпускная труба с завальцованной кромкой (+Z назад) */
function buildExhaustPipeGeometry(radius = 0.045, length = 0.21) {
  const wall = 0.006;
  const pts = [
    new THREE.Vector2(radius - wall, 0),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius, length - 0.008),
    new THREE.Vector2(radius + 0.0025, length - 0.003), // лёгкий валик на срезе
    new THREE.Vector2(radius - 0.001, length),
    new THREE.Vector2(radius - wall, length - 0.003),
    new THREE.Vector2(radius - wall, 0.02)
  ];
  const geom = new THREE.LatheGeometry(pts, 22);
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Фрезерованная проушина FIA Tow Hook (плоское кольцо с фаской) */
function buildTowLoopGeometry() {
  const outerR = 0.036;
  const innerR = 0.021;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.002,
    bevelThickness: 0.002
  });
  geom.translate(0, 0, -0.0045);
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Создаёт детализированный набор RallyAeroKit.
 */
export function createRallyAeroKit({ theme = 'strada_red', isLegacy = false } = {}) {
  const cfg = RALLY_AERO_THEMES[theme] || RALLY_AERO_THEMES.strada_red;
  const mats = makeMaterialBundle(cfg, isLegacy);
  const ownedGeometries = [];
  const trackG = (g) => { ownedGeometries.push(g); return g; };

  // Общие мелкие метизы (болты/заклёпки)
  const hexBoltG = trackG(new THREE.CylinderGeometry(0.0045, 0.0045, 0.006, 6));
  const hexBoltSideG = trackG(new THREE.CylinderGeometry(0.004, 0.004, 0.005, 6));
  hexBoltSideG.rotateZ(Math.PI / 2);

  // === 1. Спойлер на крышу хэтчбека (Group A / Strada Turbo) ===
  const hatchWing = new THREE.Group();
  hatchWing.name = 'Aero_HatchWing';

  const hatchBlade = new THREE.Mesh(trackG(buildAirfoilBladeGeometry(1.16, 0.20, 0.028)), mats.paintMat);
  hatchBlade.position.set(0, 0.098, 0.04);
  hatchBlade.rotation.x = 0.22;
  hatchBlade.castShadow = true;
  hatchWing.add(hatchBlade);

  // Закрылок Герни (Gurney flap) на задней кромке крыла
  const hatchGurney = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.15, 0.014, 0.008)), mats.trimMat);
  hatchGurney.position.set(0, 0.125, 0.135);
  hatchGurney.rotation.x = 0.22;
  hatchWing.add(hatchGurney);

  // Скульптурные торцевые шайбы с видимыми болтами
  const hatchEpG = trackG(buildEndplateGeometry(0.24, 0.135, 0.014));
  for (const sx of [-0.585, 0.585]) {
    const ep = new THREE.Mesh(hatchEpG, mats.paintMat);
    ep.position.set(sx, 0.078, 0.042);
    ep.rotation.x = 0.14;
    ep.castShadow = true;
    hatchWing.add(ep);

    // Болты крепления на внешней стороне шайбы
    const sign = Math.sign(sx);
    for (const bz of [-0.03, 0.06]) {
      const bolt = new THREE.Mesh(hexBoltSideG, mats.steelMat);
      bolt.position.set(sx + sign * 0.009, 0.095, 0.04 + bz);
      hatchWing.add(bolt);
    }

    // Опорные площадки на кромку крыши
    const foot = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.038, 0.016, 0.11)), mats.trimMat);
    foot.position.set(sx * 0.88, 0.008, -0.01);
    hatchWing.add(foot);
  }

  const hatchPost = new THREE.Mesh(trackG(buildSweptPylonGeometry(0.09, 0.11, 0.08, 0.024)), mats.trimMat);
  hatchPost.position.set(0, 0, 0.01);
  hatchWing.add(hatchPost);

  // === 2. Двухъярусное раллийное антикрыло седана (WRC / Cosworth RS) ===
  const sedanWing = new THREE.Group();
  sedanWing.name = 'Aero_SedanWing';

  // Верхнее основное крыло
  const sedanBlade = new THREE.Mesh(trackG(buildAirfoilBladeGeometry(1.36, 0.24, 0.034)), mats.paintMat);
  sedanBlade.position.set(0, 0.248, 0.03);
  sedanBlade.rotation.x = 0.13;
  sedanBlade.castShadow = true;
  sedanWing.add(sedanBlade);

  // Закрылок Герни
  const sedanGurney = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.35, 0.015, 0.008)), mats.trimMat);
  sedanGurney.position.set(0, 0.272, 0.145);
  sedanGurney.rotation.x = 0.13;
  sedanWing.add(sedanGurney);

  // Нижний вспомогательный элемент (WRC биплан)
  const lowerDeck = new THREE.Mesh(trackG(buildAirfoilBladeGeometry(0.82, 0.15, 0.020)), mats.trimMat);
  lowerDeck.position.set(0, 0.145, 0.055);
  lowerDeck.rotation.x = 0.10;
  lowerDeck.castShadow = true;
  sedanWing.add(lowerDeck);

  // Скошенные аэродинамические пилоны + опорные пластины с болтами
  const pylonG = trackG(buildSweptPylonGeometry(0.245, 0.17, 0.13, 0.018));
  const footPlateG = trackG(new THREE.BoxGeometry(0.062, 0.010, 0.19));
  for (const sx of [-0.42, 0.42]) {
    const p = new THREE.Mesh(pylonG, mats.trimMat);
    p.position.set(sx, 0.008, 0.01);
    p.castShadow = true;
    sedanWing.add(p);

    const fp = new THREE.Mesh(footPlateG, mats.trimMat);
    fp.position.set(sx, 0.005, 0.01);
    sedanWing.add(fp);

    for (const bz of [-0.065, 0.065]) {
      const b = new THREE.Mesh(hexBoltG, mats.steelMat);
      b.position.set(sx, 0.012, 0.01 + bz);
      sedanWing.add(b);
    }
  }

  // Скульптурные торцевые шайбы WRC + болты
  const sedanEpG = trackG(buildEndplateGeometry(0.30, 0.23, 0.014));
  for (const sx of [-0.686, 0.686]) {
    const ep = new THREE.Mesh(sedanEpG, mats.paintMat);
    ep.position.set(sx, 0.215, 0.032);
    ep.castShadow = true;
    sedanWing.add(ep);

    const sign = Math.sign(sx);
    for (const [by, bz] of [[0.25, -0.04], [0.25, 0.08], [0.16, 0.02]]) {
      const bolt = new THREE.Mesh(hexBoltSideG, mats.steelMat);
      bolt.position.set(sx + sign * 0.009, by, bz);
      sedanWing.add(bolt);
    }
  }

  // Внутренние вертикальные стабилизаторы (WRC)
  const vaneG = trackG(buildEndplateGeometry(0.21, 0.115, 0.008));
  for (const sx of [-0.19, 0.19]) {
    const v = new THREE.Mesh(vaneG, mats.trimMat);
    v.position.set(sx, 0.195, 0.04);
    sedanWing.add(v);
  }

  // === 3. Воздухозаборник на капот (Hood Scoop) ===
  const hoodScoop = new THREE.Group();
  hoodScoop.name = 'Aero_HoodScoop';

  const hoodShell = new THREE.Mesh(trackG(buildScoopShellGeometry(0.48, 0.076, 0.38)), mats.paintMat);
  hoodShell.castShadow = true;
  hoodShell.receiveShadow = true;
  hoodScoop.add(hoodShell);

  // Тёмный внутренний тоннель зева (чтобы сетка была утоплена, а не «приклеена»)
  const hoodCavity = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.38, 0.056, 0.036)), mats.darkBoreMat);
  hoodCavity.position.set(0, 0.040, -0.175);
  hoodScoop.add(hoodCavity);

  // Сотовая решётка внутри тоннеля
  const hoodGrille = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.37, 0.052)), mats.grilleMat);
  hoodGrille.rotation.y = Math.PI;
  hoodGrille.position.set(0, 0.040, -0.194);
  hoodScoop.add(hoodGrille);

  // Направляющие вертикальные перегородки (сплиттеры потока) внутри зева
  const hoodVaneG = trackG(new THREE.BoxGeometry(0.009, 0.054, 0.032));
  for (const vx of [-0.11, 0, 0.11]) {
    const vane = new THREE.Mesh(hoodVaneG, mats.trimMat);
    vane.position.set(vx, 0.040, -0.186);
    hoodScoop.add(vane);
  }

  // Нижняя окантовка-губа зева + боковые крепёжные заклёпки
  const hoodLip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.44, 0.011, 0.028)), mats.trimMat);
  hoodLip.position.set(0, 0.011, -0.188);
  hoodScoop.add(hoodLip);

  for (const sx of [-0.21, 0.21]) {
    for (const sz of [-0.12, 0.0, 0.12]) {
      const bolt = new THREE.Mesh(hexBoltG, mats.steelMat);
      bolt.position.set(sx * (1 - (sz + 0.19) / 0.38 * 0.2), 0.012, sz);
      hoodScoop.add(bolt);
    }
  }

  // === 4. Воздухозаборник на крышу (Roof Scoop) ===
  const roofScoop = new THREE.Group();
  roofScoop.name = 'Aero_RoofScoop';

  const roofShell = new THREE.Mesh(trackG(buildScoopShellGeometry(0.25, 0.072, 0.31)), mats.paintMat);
  roofShell.castShadow = true;
  roofScoop.add(roofShell);

  const roofGrille = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.19, 0.048)), mats.grilleMat);
  roofGrille.rotation.y = Math.PI;
  roofGrille.position.set(0, 0.039, -0.161);
  roofScoop.add(roofGrille);

  // Центральная перегородка и нижняя губа
  const roofVane = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.010, 0.050, 0.026)), mats.trimMat);
  roofVane.position.set(0, 0.039, -0.156);
  roofScoop.add(roofVane);

  const roofLip = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.22, 0.010, 0.022)), mats.trimMat);
  roofLip.position.set(0, 0.011, -0.156);
  roofScoop.add(roofLip);

  // === 5. Фигурный раллийный брызговик (Mudflap) ===
  const mudflap = new THREE.Group();
  mudflap.name = 'Aero_Mudflap';

  const flapPivot = new THREE.Group();
  flapPivot.rotation.x = 0.09; // лёгкий отгиб назад
  mudflap.add(flapPivot);

  const flapPlate = new THREE.Mesh(trackG(buildMudflapGeometry(0.235, 0.22, 0.008)), mats.flapMat);
  flapPlate.castShadow = true;
  flapPivot.add(flapPlate);

  // Контрастная гоночная полоса в нижней части брызговика
  const flapStripe = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.205, 0.022, 0.0105)), mats.stripeMat);
  flapStripe.position.set(0, -0.175, 0);
  flapPivot.add(flapStripe);

  // Стальная прижимная планка + 4 шестигранных болта
  const flapBracket = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.21, 0.024, 0.013)), mats.steelMat);
  flapBracket.position.set(0, -0.018, 0);
  flapPivot.add(flapBracket);

  const rivetG = trackG(new THREE.CylinderGeometry(0.005, 0.005, 0.017, 6));
  rivetG.rotateX(Math.PI / 2);
  for (const rx of [-0.082, -0.028, 0.028, 0.082]) {
    const rv = new THREE.Mesh(rivetG, mats.trimMat);
    rv.position.set(rx, -0.018, 0);
    flapPivot.add(rv);
  }

  // === 6. Прямоточный раллийный выхлоп (Rally Exhaust) ===
  const exhaust = new THREE.Group();
  exhaust.name = 'Aero_Exhaust';

  // Подводящая труба спереди (-Z)
  const inletPipe = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.030, 0.032, 0.14, 14)), mats.steelMat);
  inletPipe.rotation.x = Math.PI / 2;
  inletPipe.position.set(0, 0.075, -0.32);
  exhaust.add(inletPipe);

  // Банка глушителя с торцевыми крышками
  const muffler = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.074, 0.074, 0.28, 20)), mats.steelMat);
  muffler.rotation.x = Math.PI / 2;
  muffler.position.set(0, 0.075, -0.12);
  muffler.castShadow = true;
  exhaust.add(muffler);

  // Два стальных монтажных хомута с ушками подвеса
  const strapG = trackG(new THREE.TorusGeometry(0.076, 0.0045, 8, 22));
  const hangerG = trackG(new THREE.BoxGeometry(0.012, 0.032, 0.014));
  for (const sz of [-0.20, -0.04]) {
    const strap = new THREE.Mesh(strapG, mats.trimMat);
    strap.position.set(0, 0.075, sz);
    exhaust.add(strap);

    const hanger = new THREE.Mesh(hangerG, mats.trimMat);
    hanger.position.set(0, 0.162, sz);
    exhaust.add(hanger);
  }

  // Полая выпускная труба назад (+Z)
  const tailpipe = new THREE.Mesh(trackG(buildExhaustPipeGeometry(0.045, 0.21)), mats.steelMat);
  tailpipe.position.set(0, 0.075, 0.01);
  tailpipe.castShadow = true;
  exhaust.add(tailpipe);

  // Термо-побежалость титана (золотистый переход + синий срез)
  const goldBand = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0458, 0.0458, 0.034, 22, 1, true)), mats.heatGoldMat);
  goldBand.rotation.x = Math.PI / 2;
  goldBand.position.set(0, 0.075, 0.165);
  exhaust.add(goldBand);

  const blueBand = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0462, 0.0462, 0.032, 22, 1, true)), mats.heatBlueMat);
  blueBand.rotation.x = Math.PI / 2;
  blueBand.position.set(0, 0.075, 0.198);
  exhaust.add(blueBand);

  const tipRing = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.043, 0.0045, 8, 22)), mats.heatBlueMat);
  tipRing.position.set(0, 0.075, 0.218);
  exhaust.add(tipRing);

  // Тёмная глубина внутри трубы
  const boreCap = new THREE.Mesh(trackG(new THREE.CircleGeometry(0.039, 16)), mats.darkBoreMat);
  boreCap.position.set(0, 0.075, 0.05);
  exhaust.add(boreCap);

  // === 7. Радиоантенна на витой пружине (Roof Antenna) ===
  const antenna = new THREE.Group();
  antenna.name = 'Aero_RoofAntenna';

  // Резиновый пыльник основания
  const antGrommet = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.016, 0.025, 0.018, 12)), mats.trimMat);
  antGrommet.position.y = 0.009;
  antenna.add(antGrommet);

  // Витая металлическая пружина демпфера (4 витка)
  const coilG = trackG(new THREE.TorusGeometry(0.010, 0.0024, 6, 14));
  coilG.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(coilG, mats.steelMat);
    c.position.set(0, 0.022 + i * 0.007, i * 0.0014);
    c.rotation.x = 0.18;
    antenna.add(c);
  }

  // Хлыст антенны + верхний защитный шарик
  const antWhip = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0022, 0.0055, 0.40, 8)), mats.trimMat);
  antWhip.position.set(0, 0.24, 0.048);
  antWhip.rotation.x = 0.21;
  antenna.add(antWhip);

  const antTip = new THREE.Mesh(trackG(new THREE.SphereGeometry(0.0055, 8, 8)), mats.towMat);
  antTip.position.set(0, 0.436, 0.090);
  antenna.add(antTip);

  // === 8. Фрезерованная буксировочная петля FIA (Tow Hook) ===
  const towHook = new THREE.Group();
  towHook.name = 'Aero_TowHook';

  // Монтажная площадка с 2 болтами
  const towMount = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.056, 0.010, 0.042)), mats.trimMat);
  towMount.position.set(0, 0.005, -0.042);
  towHook.add(towMount);

  for (const bx of [-0.018, 0.018]) {
    const b = new THREE.Mesh(hexBoltG, mats.steelMat);
    b.position.set(bx, 0.012, -0.042);
    towHook.add(b);
  }

  // Вилка-кронштейн (clevis) + стальной штифт
  const towStem = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.026, 0.016, 0.052)), mats.trimMat);
  towStem.position.set(0, 0.016, -0.018);
  towHook.add(towStem);

  const towPin = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0055, 0.0055, 0.024, 10)), mats.steelMat);
  towPin.position.set(0, 0.016, 0.004);
  towHook.add(towPin);

  // Фрезерованное плоское кольцо с фаской
  const towRing = new THREE.Mesh(trackG(buildTowLoopGeometry()), mats.towMat);
  towRing.position.set(0, 0.016, 0.036);
  towRing.castShadow = true;
  towHook.add(towRing);

  const parts = {
    hatchWing,
    sedanWing,
    hoodScoop,
    roofScoop,
    mudflap,
    exhaust,
    antenna,
    towHook
  };

  function countTriangles(obj) {
    let tris = 0;
    obj.traverse((o) => {
      if (o.isMesh && o.geometry) {
        const idx = o.geometry.index;
        tris += idx ? idx.count / 3 : o.geometry.attributes.position.count / 3;
      }
    });
    return Math.round(tris);
  }

  let totalTriangles = 0;
  for (const p of Object.values(parts)) totalTriangles += countTriangles(p);

  const root = new THREE.Group();
  root.name = 'RallyAeroKit';
  for (const part of Object.values(parts)) {
    if (part) root.add(part);
  }
  const api = {
    root,
    parts,
    totalTriangles,
    countTriangles,
    setWireframe(on) { for (const m of mats.all) m.wireframe = !!on; },
    dispose() { for (const g of ownedGeometries) g.dispose(); for (const m of mats.all) m.dispose(); },
  };
  Object.assign(root.userData, api);
  Object.assign(root, api);
  return root;
}
