// Модель №1: Раллийное колесо в сборе (RallyWheel.js)
// Двойной пивот: steerPivot (поворот по Y) -> rollPivot (вращение по X).
// Тормозной суппорт и защитный кожух закреплены на steerPivot (не вращаются при езде).
// Канонический масштаб: 1 ед. = 1 метр; центр ступицы в (0, 0, 0), нижняя точка шины в y = -radius.

import * as THREE from 'three';
import { createRallyTireTextures, createBrakeRotorTextures } from '../textures/tex_pbr_utils.js';

export const RALLY_WHEEL_PRESETS = {
  groupA_white: {
    id: 'groupA_white',
    label: 'Group A White (12-Spoke)',
    rimColor: 0xf0f2f5,
    lipColor: 0xdbe0e8,
    rimRoughness: 0.28,
    rimMetalness: 0.18,
    spokes: 12,
    spokeWidth: 0.022,
    spokeStyle: 'rally_multi',
    caliperColor: 0xd92626,
    capColor: 0x1c222d,
    tireVariant: 'gravel'
  },
  gravel_gold: {
    id: 'gravel_gold',
    label: 'WRC Gold (10-Spoke)',
    rimColor: 0xd4a438,
    lipColor: 0xe2ba58,
    rimRoughness: 0.24,
    rimMetalness: 0.68,
    spokes: 10,
    spokeWidth: 0.025,
    spokeStyle: 'rally_multi',
    caliperColor: 0x2a2f38,
    capColor: 0x151922,
    tireVariant: 'gravel'
  },
  tarmac_gunmetal: {
    id: 'tarmac_gunmetal',
    label: 'Tarmac Gunmetal (8-Spoke)',
    rimColor: 0x3b424d,
    lipColor: 0x626b7a,
    rimRoughness: 0.26,
    rimMetalness: 0.72,
    spokes: 8,
    spokeWidth: 0.030,
    spokeStyle: 'rally_multi',
    caliperColor: 0xf2b705,
    capColor: 0x11151d,
    tireVariant: 'tarmac'
  },
  raid_matte: {
    id: 'raid_matte',
    label: 'Gravel Raid (6-Spoke Heavy)',
    rimColor: 0x272a30,
    lipColor: 0x4b515c,
    rimRoughness: 0.48,
    rimMetalness: 0.45,
    spokes: 6,
    spokeWidth: 0.038,
    spokeStyle: 'rally_multi',
    caliperColor: 0xe65100,
    capColor: 0xd92626,
    tireVariant: 'gravel'
  }
};

/**
 * Строит профилированную геометрию шины через LatheGeometry.
 * Профиль в плоскости (r, y), затем поворачивается вокруг Z на -PI/2,
 * чтобы ось вращения колеса совпадала с локальной осью X.
 */
function buildTireGeometry(radius, rimRadius, width, radialSegments = 28) {
  const halfW = width * 0.5;
  const shoulderR = radius - 0.016;
  const sidewallMidR = (radius + rimRadius) * 0.53;
  const beadR = rimRadius - 0.006;

  // Замкнутый контур поперечного сечения шины (от внутреннего борта через протектор к внешнему)
  const pts = [
    new THREE.Vector2(beadR,        -halfW * 0.86),
    new THREE.Vector2(rimRadius + 0.012, -halfW * 0.94),
    new THREE.Vector2(sidewallMidR, -halfW * 1.03), // выпуклая боковина
    new THREE.Vector2(shoulderR,    -halfW * 0.96), // скруглённое плечо
    new THREE.Vector2(radius,       -halfW * 0.82), // начало пятна контакта
    new THREE.Vector2(radius + 0.003, 0),           // лёгкая корона протектора
    new THREE.Vector2(radius,        halfW * 0.82),
    new THREE.Vector2(shoulderR,     halfW * 0.96),
    new THREE.Vector2(sidewallMidR,  halfW * 1.03),
    new THREE.Vector2(rimRadius + 0.012, halfW * 0.94),
    new THREE.Vector2(beadR,         halfW * 0.86)
  ];

  const geom = new THREE.LatheGeometry(pts, radialSegments);
  // Поворачиваем так, чтобы ось шины была вдоль X (как у авто, едущего по -Z/+Z)
  geom.rotateZ(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/** Строит обод диска с утопленной полкой и защитной раллийной кромкой */
function buildRimBarrelGeometry(rimRadius, width, radialSegments = 24) {
  const halfW = width * 0.44;
  const innerR = rimRadius - 0.022;
  const outerLipR = rimRadius + 0.008;

  const pts = [
    new THREE.Vector2(innerR,     -halfW),
    new THREE.Vector2(rimRadius,  -halfW),
    new THREE.Vector2(rimRadius,  -halfW * 0.86),
    new THREE.Vector2(innerR,     -halfW * 0.78),
    new THREE.Vector2(innerR,      halfW * 0.62),
    new THREE.Vector2(rimRadius - 0.006, halfW * 0.82),
    new THREE.Vector2(outerLipR,   halfW * 0.96), // наружная защитная кромка
    new THREE.Vector2(outerLipR,   halfW * 1.04),
    new THREE.Vector2(rimRadius - 0.014, halfW * 1.04),
    new THREE.Vector2(innerR - 0.006, halfW * 0.74),
    new THREE.Vector2(innerR - 0.006, -halfW)
  ];

  const geom = new THREE.LatheGeometry(pts, radialSegments);
  geom.rotateZ(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Создаёт процедурную 3D-модель раллийного колеса.
 * @param {object} options
 * @param {string} [options.preset='groupA_white'] - ключ из RALLY_WHEEL_PRESETS
 * @param {number} [options.radius=0.34] - внешний радиус шины в метрах
 * @param {number} [options.width=0.235] - ширина шины в метрах
 * @param {'left'|'right'} [options.side='right'] - сторона установки (+X наружу для right, -X для left)
 * @param {boolean} [options.isLegacy=false] - упрощённый режим материалов для Legacy WebGL
 */
export function createRallyWheel({
  preset = 'groupA_white',
  radius = 0.34,
  width = 0.235,
  side = 'right',
  isLegacy = false
} = {}) {
  const PRESET_ALIASES = {
    gravelWhite: 'groupA_white',
    gravelGold: 'gravel_gold',
    tarmacGraphite: 'tarmac_graphite',
    tarmacBronze: 'tarmac_bronze',
  };
  const resolvedPreset = PRESET_ALIASES[preset] || preset;
  const cfg = RALLY_WHEEL_PRESETS[resolvedPreset] || RALLY_WHEEL_PRESETS.groupA_white;
  const rimRadius = radius * 0.61; // высокий профиль шины как у гравийного ралли
  const sideSign = (side === 'left' || side === -1) ? -1 : 1;

  const ownedGeometries = [];
  const ownedMaterials = [];
  const trackG = (g) => { ownedGeometries.push(g); return g; };
  const trackM = (m) => { ownedMaterials.push(m); return m; };

  // 1. Корневой узел и двойной пивот
  const root = new THREE.Group();
  root.name = `RallyWheel_${side}`;
  root.userData = { radius, width, side, preset: cfg.id, groundOffsetY: radius };

  const steerPivot = new THREE.Group();
  steerPivot.name = 'SteerPivot';
  root.add(steerPivot);

  const rollPivot = new THREE.Group();
  rollPivot.name = 'RollPivot';
  steerPivot.add(rollPivot);

  // Зеркалирование по оси X для левой стороны (чтобы лицевая часть диска смотрела наружу)
  const faceGroup = new THREE.Group();
  faceGroup.name = 'WheelFaceGroup';
  faceGroup.scale.x = sideSign;
  rollPivot.add(faceGroup);

  // 2. Текстуры и материалы
  const tireTex = createRallyTireTextures(cfg.tireVariant);
  const rotorTex = createBrakeRotorTextures();

  const tireMat = trackM(new THREE.MeshStandardMaterial({
    map: tireTex.map,
    normalMap: tireTex.normalMap,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: tireTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.04
  }));

  const rimMat = trackM(
    isLegacy
      ? new THREE.MeshStandardMaterial({
          color: cfg.rimColor,
          roughness: cfg.rimRoughness,
          metalness: cfg.rimMetalness
        })
      : new THREE.MeshPhysicalMaterial({
          color: cfg.rimColor,
          roughness: cfg.rimRoughness,
          metalness: cfg.rimMetalness,
          clearcoat: 0.45,
          clearcoatRoughness: 0.22
        })
  );

  const lipMat = trackM(new THREE.MeshStandardMaterial({
    color: cfg.lipColor,
    roughness: Math.max(0.18, cfg.rimRoughness - 0.05),
    metalness: Math.min(0.85, cfg.rimMetalness + 0.12)
  }));

  const darkMetalMat = trackM(new THREE.MeshStandardMaterial({
    color: 0x1c2028,
    roughness: 0.52,
    metalness: 0.65
  }));

  const lugSteelMat = trackM(new THREE.MeshStandardMaterial({
    color: 0xc8d0dc,
    roughness: 0.25,
    metalness: 0.88
  }));

  const capMat = trackM(new THREE.MeshStandardMaterial({
    color: cfg.capColor,
    roughness: 0.35,
    metalness: 0.35
  }));

  const rotorMat = trackM(new THREE.MeshStandardMaterial({
    map: rotorTex.map,
    normalMap: rotorTex.normalMap,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.36,
    metalness: 0.82
  }));

  const caliperMat = trackM(new THREE.MeshStandardMaterial({
    color: cfg.caliperColor,
    roughness: 0.32,
    metalness: 0.28
  }));

  // 3. Шина
  const tireMesh = new THREE.Mesh(
    trackG(buildTireGeometry(radius, rimRadius, width, 28)),
    tireMat
  );
  tireMesh.name = 'Tire';
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  faceGroup.add(tireMesh);

  // 4. Обод диска
  const barrelMesh = new THREE.Mesh(
    trackG(buildRimBarrelGeometry(rimRadius, width, 24)),
    rimMat
  );
  barrelMesh.name = 'RimBarrel';
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  faceGroup.add(barrelMesh);

  // Внешнее усиленное кольцо (характерно для Speedline/OZ ралли)
  const faceX = width * 0.38;
  const outerRing = new THREE.Mesh(
    trackG(new THREE.TorusGeometry(rimRadius - 0.012, 0.010, 8, 24)),
    lipMat
  );
  outerRing.rotation.y = Math.PI / 2;
  outerRing.position.x = faceX + 0.006;
  faceGroup.add(outerRing);

  // 5. Многоспицевая звезда (с лёгким вогнутым углом к ступице)
  const spokesGroup = new THREE.Group();
  spokesGroup.name = 'RimSpokes';
  const innerHubR = rimRadius * 0.34;
  const outerSpokeR = rimRadius - 0.015;
  const spokeLen = outerSpokeR - innerHubR;
  const spokeGeom = trackG(new THREE.BoxGeometry(0.018, spokeLen, cfg.spokeWidth));

  for (let i = 0; i < cfg.spokes; i++) {
    const angle = (i / cfg.spokes) * Math.PI * 2;
    const spoke = new THREE.Mesh(spokeGeom, rimMat);
    const midR = (innerHubR + outerSpokeR) * 0.5;
    spoke.position.set(
      faceX - 0.010,
      Math.cos(angle) * midR,
      Math.sin(angle) * midR
    );
    spoke.rotation.x = angle;
    // Лёгкий вогнутый наклон (dish) к центру ступицы
    spoke.rotation.z = -0.11;
    spoke.castShadow = true;
    spokesGroup.add(spoke);
  }
  faceGroup.add(spokesGroup);

  // 6. Центральная ступица, чаша под гайки и 5 колёсных гаек
  const hubCyl = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(innerHubR * 1.12, innerHubR * 1.24, 0.036, 16)),
    rimMat
  );
  hubCyl.rotation.z = Math.PI / 2;
  hubCyl.position.x = faceX - 0.022;
  faceGroup.add(hubCyl);

  const centerCap = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(innerHubR * 0.46, innerHubR * 0.52, 0.018, 16)),
    capMat
  );
  centerCap.rotation.z = Math.PI / 2;
  centerCap.position.x = faceX - 0.008;
  faceGroup.add(centerCap);

  const lugGeom = trackG(new THREE.CylinderGeometry(0.009, 0.009, 0.018, 6));
  const lugBoltR = innerHubR * 0.78;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const lug = new THREE.Mesh(lugGeom, lugSteelMat);
    lug.rotation.z = Math.PI / 2;
    lug.position.set(faceX - 0.006, Math.cos(a) * lugBoltR, Math.sin(a) * lugBoltR);
    faceGroup.add(lug);
  }

  // Ниппель накачки шины
  const valve = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.004, 0.004, 0.018, 6)),
    darkMetalMat
  );
  valve.position.set(faceX - 0.004, rimRadius - 0.032, 0);
  faceGroup.add(valve);

  // 7. Вентилируемый тормозной диск (вращается вместе с колесом)
  const rotorR = rimRadius * 0.76;
  const rotorMesh = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(rotorR, rotorR, 0.018, 24)),
    rotorMat
  );
  rotorMesh.rotation.z = Math.PI / 2;
  rotorMesh.position.x = -0.022;
  rotorMesh.name = 'BrakeRotor';
  faceGroup.add(rotorMesh);

  // 8. Неподвижный тормозной узел (закреплён на steerPivot — НЕ крутится с колесом)
  const brakeAssembly = new THREE.Group();
  brakeAssembly.name = 'StaticBrakeAssembly';
  brakeAssembly.scale.x = sideSign;
  steerPivot.add(brakeAssembly);

  // Защитный кожух тормоза
  const dustShield = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(rotorR * 0.92, rotorR * 0.92, 0.008, 18)),
    darkMetalMat
  );
  dustShield.rotation.z = Math.PI / 2;
  dustShield.position.x = -0.044;
  brakeAssembly.add(dustShield);

  // 4-поршневой тормозной суппорт (расположен сзади-сверху ротора)
  const caliperGroup = new THREE.Group();
  caliperGroup.position.set(-0.018, rotorR * 0.25, -rotorR * 0.72);
  caliperGroup.rotation.x = 0.34;

  const caliperBody = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.056, 0.105, 0.056)),
    caliperMat
  );
  caliperGroup.add(caliperBody);

  const caliperBridge = new THREE.Mesh(
    trackG(new THREE.BoxGeometry(0.062, 0.042, 0.046)),
    darkMetalMat
  );
  caliperBridge.position.x = 0.004;
  caliperGroup.add(caliperBridge);

  brakeAssembly.add(caliperGroup);

  // Внутренняя ось / приводной кулак
  const axleStub = new THREE.Mesh(
    trackG(new THREE.CylinderGeometry(0.036, 0.042, 0.06, 12)),
    darkMetalMat
  );
  axleStub.rotation.z = Math.PI / 2;
  axleStub.position.x = -0.072;
  brakeAssembly.add(axleStub);

  // Вспомогательная статистика полигонов
  let triangleCount = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const idx = obj.geometry.index;
      triangleCount += idx ? idx.count / 3 : obj.geometry.attributes.position.count / 3;
    }
  });
  root.userData.triangles = Math.round(triangleCount);

  const api = {
    root,
    steerPivot,
    rollPivot,
    radius,
    width,
    triangles: Math.round(triangleCount),
    setSteer(angleRad) { steerPivot.rotation.y = angleRad; },
    setSteerAngle(angleRad) { steerPivot.rotation.y = angleRad; },
    spin(deltaRad) { rollPivot.rotation.x += deltaRad; },
    addRoll(deltaRad) { rollPivot.rotation.x += deltaRad; },
    placeOnGround(y = 0) { root.position.y = y + radius; },
    setWireframe(enabled) { for (const m of ownedMaterials) m.wireframe = !!enabled; },
    dispose() { for (const g of ownedGeometries) g.dispose(); for (const m of ownedMaterials) m.dispose(); },
  };
  Object.assign(root.userData, api);
  Object.assign(root, api);
  return root;
}
