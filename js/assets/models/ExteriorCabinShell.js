// Модель №4: Проработанный раллийный салон и каркас безопасности (ExteriorCabinShell.js)
// Канонические оси авто: -Z вперёд, +Z назад, +X вправо, +Y вверх.
// Детализация:
// - Алькантара с прострочкой и картой нормалей на скульптурных ковшах WRC/HANS
// - 4-точечные ремни, реально уходящие через прорези на перекладину каркаса + замок FIA Camlock
// - Каркас FIA с болтовыми пятками, косынками, сварными муфтами, поролоном и хомутами
// - Карбоновые дверные карты с красными петлями открывания, рифлёный алюминий под ногами, 3 педали
// - Профилированное торпедо с живыми жалюзи дефлекторов, цифровой приборкой, тумблерами и трипмастером
// - Задний отсек: бак FIA со стяжками и AN-фитингами, огнетушитель с манометром и закреплённая запаска

import * as THREE from 'three';
import {
  createAlcantaraSeatTextures,
  createDiamondPlateTextures,
  createCarbonWeaveTextures,
  createMiniDashDisplayTexture
} from '../textures/tex_pbr_utils.js';

export const CABIN_PRESETS = {
  groupA_classic: {
    id: 'groupA_classic',
    label: 'Group A Red/White',
    cageColor: 0xe8edf4,
    seatHex: '#c82222',
    seatShellColor: 0x191d24,
    harnessColor: 0x1b4fb8,
    dashColor: 0x1c2028,
    floorColor: 0x242a34,
    padColor: 0x13161c
  },
  wrc_blue: {
    id: 'wrc_blue',
    label: 'WRC Blue/Yellow',
    cageColor: 0x2b72d6,
    seatHex: '#1b3158',
    seatShellColor: 0x141820,
    harnessColor: 0xf4b400,
    dashColor: 0x181c24,
    floorColor: 0x1e242e,
    padColor: 0x11151b
  },
  drift_neon: {
    id: 'drift_neon',
    label: 'Drift Neon Lime',
    cageColor: 0x3be87a,
    seatHex: '#222732',
    seatShellColor: 0x13161c,
    harnessColor: 0xff477e,
    dashColor: 0x171a21,
    floorColor: 0x1d2129,
    padColor: 0x101318
  },
  tarmac_dark: {
    id: 'tarmac_dark',
    label: 'Tarmac Stealth',
    cageColor: 0x566070,
    seatHex: '#282d36',
    seatShellColor: 0x12151a,
    harnessColor: 0xd92626,
    dashColor: 0x161920,
    floorColor: 0x1b1f27,
    padColor: 0x0f1217
  }
};

function createTubeBetween(p1, p2, radius, radialSegments = 8) {
  return new THREE.TubeGeometry(new THREE.LineCurve3(p1, p2), 1, radius, radialSegments, false);
}

function createBentTube(points, radius, tubularSegments = 20, radialSegments = 8) {
  return new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.16),
    tubularSegments, radius, radialSegments, false
  );
}

/** Скульптурная боковина раллийного ковша */
function buildSeatBolsterSideGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.24, 0.05);
  s.lineTo(-0.22, 0.15);
  s.quadraticCurveTo(-0.08, 0.17, 0.04, 0.19);
  s.lineTo(0.11, 0.44);
  s.lineTo(0.16, 0.62);
  s.lineTo(0.24, 0.72);
  s.lineTo(0.29, 0.68);
  s.lineTo(0.24, 0.14);
  s.quadraticCurveTo(0.20, 0.04, 0.08, 0.03);
  s.lineTo(-0.20, 0.02);
  s.closePath();

  const geom = new THREE.ExtrudeGeometry(s, {
    depth: 0.046,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008
  });
  geom.translate(0, 0, -0.023);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Профилированное торпедо (ExtrudeGeometry по ширине салона) */
function buildContouredDashGeometry(width = 1.22) {
  const s = new THREE.Shape();
  // x -> Z (глубина: -0.22 у стекла до +0.16 к водителю), y -> Y (высота)
  s.moveTo(-0.22, 0.0);
  s.lineTo(-0.22, 0.19);
  s.quadraticCurveTo(-0.06, 0.22, 0.12, 0.185); // верхний козырёк
  s.lineTo(0.15, 0.145);                        // лицевая кромка
  s.lineTo(0.11, 0.03);                         // наклонная передняя панель
  s.lineTo(-0.08, -0.02);
  s.closePath();

  const geom = new THREE.ExtrudeGeometry(s, {
    depth: width,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.008,
    bevelThickness: 0.008
  });
  geom.translate(0, 0, -width * 0.5);
  geom.rotateY(-Math.PI / 2); // x -> +Z, z -> -X
  geom.computeVertexNormals();
  return geom;
}

/** Треугольная облегчённая косынка каркаса FIA */
function buildGussetPlateGeometry(size = 0.115, thickness = 0.007) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(size, 0);
  s.lineTo(0, size);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(size * 0.30, size * 0.30, size * 0.16, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const geom = new THREE.ExtrudeGeometry(s, { depth: thickness, bevelEnabled: false });
  geom.translate(0, 0, -thickness * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/** Детализированный дефлектор обдува с 3 горизонтальными ламелями */
function buildAirVent(frameMat, louverMat, trackG) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.092, 0.052, 0.016)), frameMat);
  g.add(frame);
  const slatG = trackG(new THREE.BoxGeometry(0.078, 0.004, 0.020));
  for (const ly of [-0.014, 0, 0.014]) {
    const slat = new THREE.Mesh(slatG, louverMat);
    slat.position.set(0, ly, 0.004);
    slat.rotation.x = 0.25;
    g.add(slat);
  }
  return g;
}

/** Детализированный гоночный ковш с алькантарой, ушами HANS и ремнями к каркасу */
function buildBucketSeat(seatMat, shellMat, padMat, harnessMat, steelMat, trackG) {
  const g = new THREE.Group();

  // Алюминиевые салазки + болты
  const railG = trackG(new THREE.BoxGeometry(0.012, 0.062, 0.38));
  const boltG = trackG(new THREE.CylinderGeometry(0.005, 0.005, 0.018, 6));
  boltG.rotateZ(Math.PI / 2);
  for (const sx of [-0.195, 0.195]) {
    const rail = new THREE.Mesh(railG, steelMat);
    rail.position.set(sx, 0.032, 0.02);
    g.add(rail);
    for (const bz of [-0.12, 0.12]) {
      const b = new THREE.Mesh(boltG, padMat);
      b.position.set(sx, 0.042, 0.02 + bz);
      g.add(b);
    }
  }

  // Скульптурные боковины
  const sideG = trackG(buildSeatBolsterSideGeometry());
  for (const sx of [-0.192, 0.192]) {
    const side = new THREE.Mesh(sideG, seatMat);
    side.position.set(sx, 0.03, 0);
    side.castShadow = true;
    g.add(side);
  }

  // Задняя карбоновая чаша спинки
  const shellBack = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.37, 0.65, 0.030)), shellMat);
  shellBack.position.set(0, 0.42, 0.215);
  shellBack.rotation.x = 0.22;
  shellBack.castShadow = true;
  g.add(shellBack);

  // Нижние сегментированные подушки
  for (let i = 0; i < 2; i++) {
    const pad = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.33, 0.056, 0.17)), seatMat);
    pad.position.set(0, 0.088 + i * 0.012, 0.07 - i * 0.185);
    pad.rotation.x = -0.09;
    g.add(pad);
  }

  // Наклонная спинка с 3 простёганными подушками и защитой головы HANS
  const backGroup = new THREE.Group();
  backGroup.position.set(0, 0.12, 0.155);
  backGroup.rotation.x = 0.22;
  g.add(backGroup);

  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.32, 0.135, 0.045)), seatMat);
    seg.position.set(0, 0.10 + i * 0.15, 0);
    backGroup.add(seg);
  }

  const shoulderPad = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.45, 0.145, 0.055)), seatMat);
  shoulderPad.position.set(0, 0.51, -0.006);
  backGroup.add(shoulderPad);

  const headrest = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.24, 0.16, 0.065)), seatMat);
  headrest.position.set(0, 0.65, -0.01);
  backGroup.add(headrest);

  const earG = trackG(new THREE.BoxGeometry(0.030, 0.148, 0.145));
  for (const sx of [-0.136, 0.136]) {
    const ear = new THREE.Mesh(earG, shellMat);
    ear.position.set(sx, 0.65, -0.055);
    ear.rotation.y = Math.sign(sx) * -0.18;
    backGroup.add(ear);
  }

  // Рамки прорезей ремней + передние лямки + задние хвосты, уходящие на каркас
  const grommetG = trackG(new THREE.BoxGeometry(0.078, 0.040, 0.068));
  const holeG = trackG(new THREE.BoxGeometry(0.056, 0.020, 0.072));
  for (const sx of [-0.078, 0.078]) {
    const gr = new THREE.Mesh(grommetG, steelMat);
    gr.position.set(sx, 0.515, -0.005);
    backGroup.add(gr);
    const hl = new THREE.Mesh(holeG, padMat);
    hl.position.set(sx, 0.515, -0.005);
    backGroup.add(hl);

    // Передняя плечевая лямка
    const strap = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.046, 0.38, 0.010)), harnessMat);
    strap.position.set(sx, 0.32, -0.036);
    backGroup.add(strap);

    // Регулятор длины ремня
    const adj = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.054, 0.022, 0.015)), steelMat);
    adj.position.set(sx, 0.36, -0.040);
    backGroup.add(adj);

    // Задняя лямка ремня, идущая из прорези назад на перекладину каркаса
    const rearStrap = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.044, 0.010, 0.20)), harnessMat);
    rearStrap.position.set(sx, 0.48, 0.10);
    rearStrap.rotation.x = 0.42;
    backGroup.add(rearStrap);
  }

  // Замок FIA Camlock
  const camlock = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.032, 0.032, 0.018, 14)), steelMat);
  camlock.rotation.x = Math.PI / 2;
  camlock.position.set(0, 0.14, -0.042);
  backGroup.add(camlock);
  const camKnob = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.044, 0.014, 0.022)), padMat);
  camKnob.position.set(0, 0.14, -0.044);
  backGroup.add(camKnob);

  return g;
}

/** Компактная запаска в заднем отсеке со стяжным ремнём */
function buildStrappedSpareWheel(padMat, steelMat, harnessMat, trackG) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(trackG(new THREE.TorusGeometry(0.20, 0.072, 12, 22)), padMat);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const rim = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.14, 0.14, 0.11, 16)), steelMat);
  g.add(rim);

  // Y-образный крепёжный ремень через центр запаски
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const strap = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.028, 0.010, 0.24)), harnessMat);
    strap.position.set(Math.sin(a) * 0.12, 0.076, Math.cos(a) * 0.12);
    strap.rotation.y = a;
    g.add(strap);
  }
  const ratchet = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 10)), steelMat);
  ratchet.position.y = 0.078;
  g.add(ratchet);
  return g;
}

/**
 * Создаёт проработанный салон и каркас безопасности для вида снаружи.
 */
export function createExteriorCabinShell({
  preset = 'groupA_classic',
  hasRearGear = true,
  isLegacy = false
} = {}) {
  const cfg = CABIN_PRESETS[preset] || CABIN_PRESETS.groupA_classic;
  const ownedGeometries = [];
  const ownedMaterials = [];
  const trackG = (g) => { ownedGeometries.push(g); return g; };
  const trackM = (m) => { ownedMaterials.push(m); return m; };

  const root = new THREE.Group();
  root.name = `ExteriorCabinShell_${cfg.id}`;

  // Процедурные PBR-текстуры
  const seatTex = createAlcantaraSeatTextures(cfg.seatHex);
  const diamondTex = createDiamondPlateTextures();
  const carbonTex = createCarbonWeaveTextures();
  const clusterTex = createMiniDashDisplayTexture('cluster');
  const tripTex = createMiniDashDisplayTexture('tripmaster');

  const cageMat = trackM(
    isLegacy
      ? new THREE.MeshStandardMaterial({ color: cfg.cageColor, roughness: 0.34, metalness: 0.35 })
      : new THREE.MeshPhysicalMaterial({ color: cfg.cageColor, roughness: 0.24, metalness: 0.34, clearcoat: 0.58, clearcoatRoughness: 0.16 })
  );
  const seatMat = trackM(new THREE.MeshStandardMaterial({
    map: seatTex.map, normalMap: seatTex.normalMap, normalScale: new THREE.Vector2(1.1, 1.1),
    roughness: 0.88, metalness: 0.02
  }));
  const carbonMat = trackM(new THREE.MeshStandardMaterial({
    color: 0x262c36, map: carbonTex.map, normalMap: carbonTex.normalMap,
    roughness: 0.36, metalness: 0.24
  }));
  const diamondMat = trackM(new THREE.MeshStandardMaterial({
    map: diamondTex.map, normalMap: diamondTex.normalMap, normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: 0.34, metalness: 0.86
  }));
  const harnessMat = trackM(new THREE.MeshStandardMaterial({ color: cfg.harnessColor, roughness: 0.72, metalness: 0.05 }));
  const dashMat = trackM(new THREE.MeshStandardMaterial({ color: cfg.dashColor, roughness: 0.86, metalness: 0.06 }));
  const floorMat = trackM(new THREE.MeshStandardMaterial({ color: cfg.floorColor, roughness: 0.76, metalness: 0.24 }));
  const padMat = trackM(new THREE.MeshStandardMaterial({ color: cfg.padColor, roughness: 0.90, metalness: 0.04 }));
  const steelMat = trackM(new THREE.MeshStandardMaterial({ color: 0xc2cbd8, roughness: 0.26, metalness: 0.88 }));
  const goldAnodizedMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd4a438, roughness: 0.24, metalness: 0.88 }));
  const yellowMat = trackM(new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.40, metalness: 0.05 }));
  const redAccentMat = trackM(new THREE.MeshStandardMaterial({ color: 0xd92626, roughness: 0.30, metalness: 0.32 }));
  const blueFittingMat = trackM(new THREE.MeshStandardMaterial({ color: 0x1f6feb, roughness: 0.25, metalness: 0.80 }));
  const clusterScreenMat = trackM(new THREE.MeshStandardMaterial({
    map: clusterTex.map, emissive: new THREE.Color(0xffffff), emissiveMap: clusterTex.map, emissiveIntensity: 0.9, roughness: 0.18
  }));
  const tripScreenMat = trackM(new THREE.MeshStandardMaterial({
    map: tripTex.map, emissive: new THREE.Color(0xffffff), emissiveMap: tripTex.map, emissiveIntensity: 0.85, roughness: 0.18
  }));

  // === 1. Пол, пороги, карбоновые дверные карты с петлями, рифлёный алюминий и педали ===
  const floorPan = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.30, 0.028, 1.84)), floorMat);
  floorPan.position.set(0, 0.014, 0.06);
  floorPan.receiveShadow = true;
  root.add(floorPan);

  // Карбоновые боковые дверные карты + нейлоновые красные петли закрывания двери
  const doorCardG = trackG(new THREE.BoxGeometry(0.024, 0.42, 1.02));
  const doorPullG = trackG(new THREE.BoxGeometry(0.012, 0.026, 0.12));
  for (const s of [-1, 1]) {
    const dc = new THREE.Mesh(doorCardG, carbonMat);
    dc.position.set(s * 0.642, 0.23, -0.26);
    dc.receiveShadow = true;
    root.add(dc);

    const pull = new THREE.Mesh(doorPullG, redAccentMat);
    pull.position.set(s * 0.625, 0.31, -0.44);
    pull.rotation.x = 0.25;
    root.add(pull);
  }

  // Продольные рёбра пола + рифлёный алюминий под ногами
  const ribG = trackG(new THREE.BoxGeometry(0.032, 0.014, 1.24));
  for (const rx of [-0.48, -0.22, 0.22, 0.48]) {
    const rib = new THREE.Mesh(ribG, floorMat);
    rib.position.set(rx, 0.032, -0.20);
    root.add(rib);
  }

  const heelPadG = trackG(new THREE.BoxGeometry(0.37, 0.008, 0.44));
  for (const sx of [-0.35, 0.35]) {
    const hp = new THREE.Mesh(heelPadG, diamondMat);
    hp.position.set(sx, 0.034, -0.56);
    root.add(hp);
  }
  // Наклонный упор для ног штурмана (co-driver footrest)
  const coFootrest = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.010, 0.24)), diamondMat);
  coFootrest.position.set(0.35, 0.11, -0.78);
  coFootrest.rotation.x = 0.68;
  root.add(coFootrest);

  // Тоннель и магистрали
  const tunnel = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.22, 0.14, 1.44)), floorMat);
  tunnel.position.set(0, 0.084, -0.08);
  root.add(tunnel);

  const lineG = trackG(new THREE.CylinderGeometry(0.006, 0.006, 1.38, 6));
  lineG.rotateX(Math.PI / 2);
  const fuelLine = new THREE.Mesh(lineG, blueFittingMat);
  fuelLine.position.set(0.118, 0.095, -0.08);
  const brakeLine = new THREE.Mesh(lineG, redAccentMat);
  brakeLine.position.set(0.118, 0.075, -0.08);
  root.add(fuelLine, brakeLine);

  // 3 педали
  const pedalArmG = trackG(new THREE.BoxGeometry(0.012, 0.14, 0.012));
  const pedalPadG = trackG(new THREE.BoxGeometry(0.048, 0.078, 0.010));
  for (const px of [-0.46, -0.36, -0.26]) {
    const arm = new THREE.Mesh(pedalArmG, steelMat);
    arm.position.set(px, 0.20, -0.76);
    arm.rotation.x = 0.24;
    const pad = new THREE.Mesh(pedalPadG, diamondMat);
    pad.position.set(px, 0.135, -0.74);
    pad.rotation.x = -0.32;
    root.add(arm, pad);
  }

  // Задняя переборка
  const rearDeck = new THREE.Mesh(trackG(new THREE.BoxGeometry(1.26, 0.19, 0.58)), floorMat);
  rearDeck.position.set(0, 0.11, 0.66);
  rearDeck.receiveShadow = true;
  root.add(rearDeck);

  // === 2. Каркас безопасности FIA ===
  const cageGroup = new THREE.Group();
  const rMain = 0.022;
  const rSub = 0.0165;

  const mainHoop = new THREE.Mesh(trackG(createBentTube([
    new THREE.Vector3(-0.60, 0.03, 0.22), new THREE.Vector3(-0.60, 0.42, 0.22),
    new THREE.Vector3(-0.50, 0.84, 0.20), new THREE.Vector3(0, 0.86, 0.20),
    new THREE.Vector3(0.50, 0.84, 0.20), new THREE.Vector3(0.60, 0.42, 0.22),
    new THREE.Vector3(0.60, 0.03, 0.22)
  ], rMain, 26, 10)), cageMat);
  mainHoop.castShadow = true;
  cageGroup.add(mainHoop);

  const footPlateG = trackG(new THREE.BoxGeometry(0.095, 0.012, 0.095));
  const gussetG = trackG(buildGussetPlateGeometry(0.115, 0.007));
  const zipTieG = trackG(new THREE.TorusGeometry(rMain + 0.010, 0.0025, 6, 12));
  const weldCollarG = trackG(new THREE.TorusGeometry(rMain + 0.003, 0.0035, 6, 12));

  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(trackG(createBentTube([
      new THREE.Vector3(s * 0.60, 0.03, -0.78), new THREE.Vector3(s * 0.60, 0.40, -0.76),
      new THREE.Vector3(s * 0.50, 0.82, -0.44), new THREE.Vector3(s * 0.50, 0.84, 0.20)
    ], rMain, 20, 10)), cageMat);
    leg.castShadow = true;
    cageGroup.add(leg);

    for (const [fx, fy, fz] of [[s * 0.60, 0.032, -0.78], [s * 0.60, 0.032, 0.22], [s * 0.54, 0.208, 0.86]]) {
      const fp = new THREE.Mesh(footPlateG, steelMat);
      fp.position.set(fx, fy, fz);
      cageGroup.add(fp);
    }

    // Косынка и сварная муфта на стыке с главной дугой
    const gFront = new THREE.Mesh(gussetG, cageMat);
    gFront.position.set(s * 0.50, 0.82, -0.44);
    gFront.rotation.y = Math.PI / 2;
    gFront.rotation.z = -Math.PI * 0.62;
    cageGroup.add(gFront);

    const collar = new THREE.Mesh(weldCollarG, steelMat);
    collar.position.set(s * 0.50, 0.84, 0.16);
    cageGroup.add(collar);

    const pad = new THREE.Mesh(trackG(createTubeBetween(
      new THREE.Vector3(s * 0.50, 0.83, -0.34), new THREE.Vector3(s * 0.50, 0.84, 0.12), rMain + 0.009, 10
    )), padMat);
    cageGroup.add(pad);

    for (const zz of [-0.26, -0.10, 0.06]) {
      const tie = new THREE.Mesh(zipTieG, yellowMat);
      tie.position.set(s * 0.50, 0.835, zz);
      cageGroup.add(tie);
    }

    cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(
      new THREE.Vector3(s * 0.60, 0.36, 0.22), new THREE.Vector3(s * 0.60, 0.14, -0.76), rSub, 8
    )), cageMat));
    cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(
      new THREE.Vector3(s * 0.60, 0.14, 0.22), new THREE.Vector3(s * 0.60, 0.34, -0.76), rSub * 0.9, 8
    )), cageMat));

    const stay = new THREE.Mesh(trackG(createTubeBetween(
      new THREE.Vector3(s * 0.50, 0.83, 0.20), new THREE.Vector3(s * 0.54, 0.21, 0.86), rMain, 10
    )), cageMat);
    stay.castShadow = true;
    cageGroup.add(stay);
  }

  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(-0.50, 0.82, -0.44), new THREE.Vector3(0.50, 0.82, -0.44), rSub, 8)), cageMat));
  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(-0.50, 0.82, -0.44), new THREE.Vector3(0.50, 0.84, 0.20), rSub * 0.9, 8)), cageMat));
  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(-0.58, 0.44, 0.22), new THREE.Vector3(0.58, 0.44, 0.22), rSub, 8)), cageMat));
  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(-0.54, 0.22, 0.86), new THREE.Vector3(0.54, 0.22, 0.86), rSub, 8)), cageMat));
  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(-0.48, 0.80, 0.23), new THREE.Vector3(0.52, 0.23, 0.84), rSub, 8)), cageMat));
  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(0.48, 0.80, 0.23), new THREE.Vector3(-0.52, 0.23, 0.84), rSub, 8)), cageMat));
  cageGroup.add(new THREE.Mesh(trackG(createTubeBetween(new THREE.Vector3(-0.48, 0.82, 0.20), new THREE.Vector3(0.58, 0.08, 0.22), rSub, 8)), cageMat));
  root.add(cageGroup);

  // === 3. Два простёганных ковша из алькантары ===
  const driverSeat = buildBucketSeat(seatMat, carbonMat, padMat, harnessMat, steelMat, trackG);
  driverSeat.position.set(-0.34, 0.028, -0.04);
  root.add(driverSeat);

  const codriverSeat = buildBucketSeat(seatMat, carbonMat, padMat, harnessMat, steelMat, trackG);
  codriverSeat.position.set(0.34, 0.028, 0.02);
  root.add(codriverSeat);

  // === 4. Профилированное торпедо, дефлекторы с жалюзи, цифровая приборка и органы управления ===
  const dashBody = new THREE.Mesh(trackG(buildContouredDashGeometry(1.22)), dashMat);
  dashBody.position.set(0, 0.34, -0.66);
  dashBody.castShadow = true;
  root.add(dashBody);

  // Козырёк приборки + реальная текстура LCD-приборки
  const binnacle = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.36, 0.115, 0.21)), dashMat);
  binnacle.position.set(-0.34, 0.565, -0.62);
  root.add(binnacle);

  const clusterScreen = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.27, 0.090)), clusterScreenMat);
  clusterScreen.position.set(-0.34, 0.565, -0.512);
  root.add(clusterScreen);

  // 4 дефлектора с ламелями
  for (const vx of [-0.54, -0.075, 0.075, 0.54]) {
    const vent = buildAirVent(padMat, steelMat, trackG);
    vent.position.set(vx, 0.455, -0.525);
    root.add(vent);
  }

  // Трипмастер штурмана с текстурой экрана
  const tripBox = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.18, 0.095, 0.068)), carbonMat);
  tripBox.position.set(0.32, 0.565, -0.57);
  tripBox.rotation.y = -0.18;
  const tripScreen = new THREE.Mesh(trackG(new THREE.PlaneGeometry(0.15, 0.072)), tripScreenMat);
  tripScreen.position.set(0.32, 0.565, -0.534);
  tripScreen.rotation.y = -0.18;
  root.add(tripBox, tripScreen);

  // Карбоновая центральная консоль с тумблерами, красной защитной крышкой и поворотными регуляторами
  const centerConsole = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.22, 0.28, 0.18)), carbonMat);
  centerConsole.position.set(0, 0.27, -0.54);
  centerConsole.rotation.x = 0.25;
  root.add(centerConsole);

  const swToggleG = trackG(new THREE.CylinderGeometry(0.004, 0.004, 0.022, 6));
  swToggleG.rotateX(Math.PI / 2 - 0.3);
  const swColors = [redAccentMat, yellowMat, blueFittingMat, steelMat];
  for (let i = 0; i < 4; i++) {
    const swBase = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.020, 0.026, 0.010)), swColors[i]);
    swBase.position.set(-0.06 + i * 0.04, 0.345, -0.464);
    const swPin = new THREE.Mesh(swToggleG, steelMat);
    swPin.position.set(-0.06 + i * 0.04, 0.345, -0.454);
    root.add(swBase, swPin);
  }
  // Два поворотных регулятора снизу консоли
  const dialG = trackG(new THREE.CylinderGeometry(0.016, 0.018, 0.016, 12));
  dialG.rotateX(Math.PI / 2);
  for (const dx of [-0.042, 0.042]) {
    const d = new THREE.Mesh(dialG, steelMat);
    d.position.set(dx, 0.265, -0.484);
    root.add(d);
  }

  // Рулевая колонка + подрулевые переключатели + быстросъёмная золотая муфта + руль
  const steerCol = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.024, 0.030, 0.24, 10)), padMat);
  steerCol.rotation.x = Math.PI / 2 - 0.28;
  steerCol.position.set(-0.34, 0.49, -0.49);
  root.add(steerCol);

  const stalkG = trackG(new THREE.CylinderGeometry(0.005, 0.006, 0.10, 6));
  stalkG.rotateZ(Math.PI / 2);
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(stalkG, padMat);
    st.position.set(-0.34 + s * 0.065, 0.51, -0.45);
    st.rotation.z = s * 0.22;
    root.add(st);
  }

  const quickRelease = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.034, 0.034, 0.032, 14)), goldAnodizedMat);
  quickRelease.rotation.x = Math.PI / 2 - 0.28;
  quickRelease.position.set(-0.34, 0.515, -0.415);
  root.add(quickRelease);

  const wheelRim = new THREE.Group();
  wheelRim.position.set(-0.34, 0.525, -0.375);
  wheelRim.rotation.x = -0.28;
  wheelRim.add(new THREE.Mesh(trackG(new THREE.TorusGeometry(0.148, 0.016, 10, 28)), padMat));
  const topMark = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.018, 0.034, 0.034)), yellowMat);
  topMark.position.set(0, 0.148, 0);
  wheelRim.add(topMark);
  const spH = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.265, 0.024, 0.009)), steelMat);
  spH.position.z = -0.015;
  const spV = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.026, 0.132, 0.009)), steelMat);
  spV.position.set(0, -0.066, -0.015);
  const hubPad = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.036, 0.042, 0.032, 14)), padMat);
  hubPad.rotation.x = Math.PI / 2;
  hubPad.position.z = -0.018;
  const hornBtn = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.016, 0.016, 0.008, 12)), yellowMat);
  hornBtn.rotation.x = Math.PI / 2;
  hornBtn.position.z = 0.001;
  wheelRim.add(spH, spV, hubPad, hornBtn);
  root.add(wheelRim);

  // Секвентальный рычаг КПП и гидроручник
  const shiftBoot = new THREE.Mesh(trackG(new THREE.ConeGeometry(0.038, 0.06, 10)), padMat);
  shiftBoot.position.set(-0.045, 0.18, -0.34);
  const shifter = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0075, 0.0085, 0.26, 8)), steelMat);
  shifter.position.set(-0.045, 0.28, -0.34);
  shifter.rotation.x = -0.10;
  const shiftKnob = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.015, 0.013, 0.065, 10)), padMat);
  shiftKnob.position.set(-0.045, 0.42, -0.355);
  shiftKnob.rotation.x = -0.10;
  root.add(shiftBoot, shifter, shiftKnob);

  const hbCylinder = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.018, 0.018, 0.11, 10)), steelMat);
  hbCylinder.rotation.x = Math.PI / 2;
  hbCylinder.position.set(0.052, 0.19, -0.27);
  const handbrake = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.0085, 0.011, 0.34, 8)), steelMat);
  handbrake.position.set(0.052, 0.32, -0.25);
  handbrake.rotation.x = 0.14;
  const hbGrip = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.016, 0.015, 0.105, 10)), redAccentMat);
  hbGrip.position.set(0.052, 0.46, -0.23);
  hbGrip.rotation.x = 0.14;
  root.add(hbCylinder, handbrake, hbGrip);

  // === 5. Задний отсек: топливный бак FIA, огнетушитель и закреплённая запаска ===
  if (hasRearGear) {
    // Топливный бак FIA (справа)
    const fuelCell = new THREE.Mesh(trackG(new THREE.BoxGeometry(0.46, 0.19, 0.32)), steelMat);
    fuelCell.position.set(0.28, 0.295, 0.68);
    fuelCell.castShadow = true;
    root.add(fuelCell);

    const strapG = trackG(new THREE.BoxGeometry(0.024, 0.202, 0.332));
    for (const sx of [0.16, 0.40]) {
      const st = new THREE.Mesh(strapG, padMat);
      st.position.set(sx, 0.295, 0.68);
      root.add(st);
    }
    const fuelCap = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.042, 0.046, 0.024, 14)), padMat);
    fuelCap.position.set(0.28, 0.40, 0.68);
    const an1 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6)), blueFittingMat);
    an1.position.set(0.18, 0.405, 0.58);
    const an2 = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 6)), redAccentMat);
    an2.position.set(0.23, 0.405, 0.58);
    root.add(fuelCap, an1, an2);

    // Запаска со стяжкой (слева в багажнике)
    const spare = buildStrappedSpareWheel(padMat, steelMat, harnessMat, trackG);
    spare.position.set(-0.24, 0.28, 0.66);
    spare.rotation.x = 0.12;
    root.add(spare);

    // Огнетушитель перед задней переборкой
    const ext = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.048, 0.048, 0.30, 16)), redAccentMat);
    ext.rotation.z = Math.PI / 2;
    ext.position.set(0.32, 0.255, 0.44);
    ext.castShadow = true;
    root.add(ext);

    const extClampG = trackG(new THREE.TorusGeometry(0.051, 0.0045, 6, 16));
    extClampG.rotateY(Math.PI / 2);
    for (const cx of [0.24, 0.40]) {
      const cl = new THREE.Mesh(extClampG, steelMat);
      cl.position.set(cx, 0.255, 0.44);
      root.add(cl);
    }
    const noz = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.015, 0.022, 0.048, 10)), steelMat);
    noz.rotation.z = Math.PI / 2;
    noz.position.set(0.145, 0.255, 0.44);
    const gauge = new THREE.Mesh(trackG(new THREE.CylinderGeometry(0.012, 0.012, 0.010, 10)), yellowMat);
    gauge.position.set(0.15, 0.28, 0.44);
    root.add(noz, gauge);
  }

  let triangles = 0;
  root.traverse((o) => {
    if (o.isMesh && o.geometry) {
      const idx = o.geometry.index;
      triangles += idx ? idx.count / 3 : o.geometry.attributes.position.count / 3;
    }
  });
  root.userData = { preset: cfg.id, triangles: Math.round(triangles) };

  const api = {
    root,
    triangles: Math.round(triangles),
    setWireframe(on) { for (const m of ownedMaterials) m.wireframe = !!on; },
    dispose() { for (const g of ownedGeometries) g.dispose(); for (const m of ownedMaterials) m.dispose(); },
  };
  Object.assign(root.userData, api);
  Object.assign(root, api);
  return root;
}
