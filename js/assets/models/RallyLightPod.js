// Модель №2: Раллийная «люстра» из 4 доп. фар (RallyLightPod.js)
// Каноническая ориентация авто: -Z вперёд (куда светят фары), +Z назад (к лобовому стеклу), +X вправо, +Y вверх.
// Точка привязки (0, 0, 0): нижний центр крепления на капоте/бампере.

import * as THREE from 'three';
import {
  createHeadlightLensTextures,
  createCarbonWeaveTextures,
  createLightBeamGradientTexture
} from '../textures/tex_pbr_utils.js';

export const RALLY_LIGHTPOD_PRESETS = {
  groupA_hood: {
    id: 'groupA_hood',
    label: 'Group A Hood Pod',
    style: 'pod',
    housingColor: 0xedeff2,
    accentColor: 0x1c222b,
    bezelColor: 0x1b2029,
    lensTint: 'clear',
    lampColor: 0xfff3d6,
    useCarbon: false,
    hasGuard: false
  },
  carbon_wrc: {
    id: 'carbon_wrc',
    label: 'WRC Carbon Xenon',
    style: 'pod',
    housingColor: 0x262b34,
    accentColor: 0x12161d,
    bezelColor: 0xd8e0eb,
    lensTint: 'xenon',
    lampColor: 0xdcf4ff,
    useCarbon: true,
    hasGuard: false
  },
  bumper_bar: {
    id: 'bumper_bar',
    label: 'Classic Steel Bar',
    style: 'bar',
    housingColor: 0x1f242c,
    accentColor: 0x2e3440,
    bezelColor: 0xd9e1ec,
    lensTint: 'clear',
    lampColor: 0xfff1cc,
    useCarbon: false,
    hasGuard: true
  },
  yellow_fog: {
    id: 'yellow_fog',
    label: 'French Yellow Fog',
    style: 'pod',
    housingColor: 0xc92828,
    accentColor: 0x1a1e26,
    bezelColor: 0x191d24,
    lensTint: 'yellow',
    lampColor: 0xffd54f,
    useCarbon: false,
    hasGuard: true
  }
};

/**
 * Строит ВОГНУТЫЙ параболический отражатель (LatheGeometry).
 * Широкий край лежит в z = 0, глубина чаши уходит ВНУТРЬ фары в +Z (до +depth).
 */
function buildReflectorGeometry(radius, depth, segments = 20) {
  const pts = [];
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = 0.008 + t * (radius - 0.008);
    const y = depth * (1 - t * t); // вершина (дно чаши) при y = +depth, край при y = 0
    pts.push(new THREE.Vector2(r, y));
  }
  const geom = new THREE.LatheGeometry(pts, segments);
  // Поворот на +PI/2 вокруг X переводит +Y -> +Z (вглубь корпуса фары), открытая чаша смотрит на -Z!
  geom.rotateX(Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Строит аэродинамический обтекатель капотной люстры,
 * точно охватывающий все 4 стакана фар без вылезания граней.
 */
function buildPodHousingGeometry(width = 0.80, height = 0.168, depth = 0.23) {
  const halfW = width * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(-halfW + 0.042, height);
  shape.lineTo(halfW - 0.042, height);
  shape.lineTo(halfW, 0);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 4, // сегменты по Z для плавного аэродинамического скоса назад
    bevelSize: 0.012,
    bevelThickness: 0.014
  });

  // Передняя грань корпуса около z = -0.075, задняя уходит до z = +0.155
  geom.translate(0, 0.012, -0.075);

  const pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Плавный скос обтекателя назад к капоту начинается ПОСЛЕ зоны стаканов (z > 0.025)
    if (z > 0.025 && y > 0.03) {
      const t = Math.min(1, (z - 0.025) / 0.145);
      const drop = t * t * 0.115;
      pos.setY(i, Math.max(0.014, y - drop));
    }

    // Дугообразный изгиб передней грани (как на реальной раллийной люстре)
    if (z < 0.0) {
      const edge = Math.abs(x) / halfW;
      pos.setZ(i, z + edge * edge * 0.032);
    }
  }
  geom.computeVertexNormals();
  return geom;
}

/**
 * Создаёт процедурную 3D-модель раллийной люстры из 4 фар.
 */
export function createRallyLightPod({
  preset = 'groupA_hood',
  lightsOn = true,
  beamIntensity = 0.85,
  isLegacy = false
} = {}) {
  const cfg = RALLY_LIGHTPOD_PRESETS[preset] || RALLY_LIGHTPOD_PRESETS.groupA_hood;

  const ownedGeometries = [];
  const ownedMaterials = [];
  const trackG = (g) => { ownedGeometries.push(g); return g; };
  const trackM = (m) => { ownedMaterials.push(m); return m; };

  const root = new THREE.Group();
  root.name = `RallyLightPod_${cfg.id}`;

  const carbonTex = cfg.useCarbon ? createCarbonWeaveTextures() : null;
  const lensTex = createHeadlightLensTextures(cfg.lensTint);
  const beamGrad = createLightBeamGradientTexture();

  const housingMat = trackM(
    isLegacy
      ? new THREE.MeshStandardMaterial({
          color: cfg.housingColor,
          map: carbonTex ? carbonTex.map : null,
          normalMap: carbonTex ? carbonTex.normalMap : null,
          roughness: cfg.useCarbon ? 0.36 : 0.3,
          metalness: cfg.useCarbon ? 0.25 : 0.15
        })
      : new THREE.MeshPhysicalMaterial({
          color: cfg.housingColor,
          map: carbonTex ? carbonTex.map : null,
          normalMap: carbonTex ? carbonTex.normalMap : null,
          roughness: cfg.useCarbon ? 0.32 : 0.26,
          metalness: cfg.useCarbon ? 0.25 : 0.15,
          clearcoat: 0.55,
          clearcoatRoughness: 0.18
        })
  );

  const darkMetalMat = trackM(new THREE.MeshStandardMaterial({
    color: cfg.accentColor,
    roughness: 0.45,
    metalness: 0.65
  }));

  const bezelMat = trackM(new THREE.MeshStandardMaterial({
    color: cfg.bezelColor,
    roughness: 0.25,
    metalness: cfg.bezelColor > 0x808080 ? 0.85 : 0.35
  }));

  const chromeMat = trackM(new THREE.MeshStandardMaterial({
    color: 0xeef3fa,
    roughness: 0.10,
    metalness: 0.94,
    side: THREE.DoubleSide
  }));

  const bulbMat = trackM(new THREE.MeshStandardMaterial({
    color: cfg.lampColor,
    emissive: new THREE.Color(cfg.lampColor),
    emissiveIntensity: lightsOn ? 2.8 * beamIntensity : 0.0,
    roughness: 0.2,
    metalness: 0.1
  }));

  const lensMat = trackM(new THREE.MeshStandardMaterial({
    map: lensTex.map,
    normalMap: lensTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    color: cfg.lensTint === 'yellow' ? 0xffe066 : 0xffffff,
    emissive: new THREE.Color(cfg.lampColor),
    emissiveIntensity: lightsOn ? 0.72 * beamIntensity : 0.0,
    roughness: 0.12,
    metalness: 0.05,
    transparent: true,
    opacity: 0.76
  }));

  // Мягкий объёмный луч с градиентным затуханием вдаль (от узкого края у фары к широкому в -Z)
  const beamMat = trackM(new THREE.MeshBasicMaterial({
    color: cfg.lampColor,
    map: beamGrad.map,
    alphaMap: beamGrad.map,
    transparent: true,
    opacity: lightsOn ? 0.24 * beamIntensity : 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  }));

  // 1. Корпус обтекателя или трубчатая стальная рама
  if (cfg.style === 'pod') {
    const podMesh = new THREE.Mesh(
      trackG(buildPodHousingGeometry(0.80, 0.168, 0.23)),
      housingMat
    );
    podMesh.name = 'PodHousing';
    podMesh.castShadow = true;
    podMesh.receiveShadow = true;
    root.add(podMesh);

    // Нижняя резиновая прокладка-уплотнитель на капот
    const gasket = new THREE.Mesh(
      trackG(new THREE.BoxGeometry(0.81, 0.010, 0.24)),
      darkMetalMat
    );
    gasket.position.set(0, 0.005, 0.042);
    root.add(gasket);
  } else {
    // Трубчатая раллийная дуга на бампер
    const barMain = new THREE.Mesh(
      trackG(new THREE.CylinderGeometry(0.015, 0.015, 0.80, 12)),
      darkMetalMat
    );
    barMain.rotation.z = Math.PI / 2;
    barMain.position.set(0, 0.028, -0.02);
    barMain.castShadow = true;
    root.add(barMain);

    const postGeom = trackG(new THREE.BoxGeometry(0.026, 0.036, 0.08));
    for (const sx of [-0.26, 0.26]) {
      const post = new THREE.Mesh(postGeom, darkMetalMat);
      post.position.set(sx, 0.018, 0.015);
      post.castShadow = true;
      root.add(post);
    }
  }

  // 2. Крепёжные кронштейны и быстросъёмные пины
  const bracketGeom = trackG(new THREE.BoxGeometry(0.034, 0.012, 0.052));
  const pinGeom = trackG(new THREE.CylinderGeometry(0.006, 0.006, 0.016, 8));
  for (const sx of [-0.34, 0.34]) {
    const br = new THREE.Mesh(bracketGeom, darkMetalMat);
    br.position.set(sx, 0.007, 0.165);
    root.add(br);

    const pin = new THREE.Mesh(pinGeom, bezelMat);
    pin.position.set(sx, 0.016, 0.172);
    root.add(pin);
  }

  // 3. Четыре раллийные фары (аккуратно утоплены в дугообразный фронт без клиппинга)
  const lampRadius = 0.068;
  const lampDepth = 0.072;
  const lampOffsets = [
    { x: -0.268, z: -0.076, yaw:  0.095 }, // левая внешняя (поворотная)
    { x: -0.092, z: -0.095, yaw:  0.015 }, // левая внутренняя (дальний)
    { x:  0.092, z: -0.095, yaw: -0.015 }, // правая внутренняя (дальний)
    { x:  0.268, z: -0.076, yaw: -0.095 }  // правая внешняя (поворотная)
  ];

  // Стакан фары: широкий край у z = 0, сужается назад в +Z (внутрь обтекателя)
  const canGeom = trackG(new THREE.CylinderGeometry(lampRadius * 0.68, lampRadius + 0.006, lampDepth, 20));
  canGeom.rotateX(Math.PI / 2); // +Y (узкий зад) -> +Z, -Y (широкий фронт) -> -Z
  canGeom.translate(0, 0, lampDepth * 0.5);

  const reflectorGeom = trackG(buildReflectorGeometry(lampRadius - 0.002, 0.052, 20));
  const bezelGeom = trackG(new THREE.TorusGeometry(lampRadius + 0.003, 0.0075, 8, 24));
  const lensGeom = trackG(new THREE.CircleGeometry(lampRadius - 0.001, 24));
  const bulbGeom = trackG(new THREE.SphereGeometry(0.015, 12, 10));

  // Усечённый конус луча: верхний (узкий) радиус = lampRadius*0.92 у фары (z=0),
  // нижний (широкий) радиус = 0.28 на расстоянии 1.35м впереди (-Z)!
  const beamLen = 1.35;
  const beamGeom = trackG(new THREE.CylinderGeometry(lampRadius * 0.92, 0.28, beamLen, 18, 1, true));
  beamGeom.rotateX(Math.PI / 2); // +Y (узкий край, V=1) -> +Z, -Y (широкий край, V=0) -> -Z
  beamGeom.translate(0, 0, -beamLen * 0.5);

  const guardBarGeom = trackG(new THREE.BoxGeometry(lampRadius * 1.9, 0.0045, 0.0045));
  const beamMeshes = [];

  for (let i = 0; i < lampOffsets.length; i++) {
    const info = lampOffsets[i];
    const lampGroup = new THREE.Group();
    lampGroup.name = `RallyLamp_${i + 1}`;
    lampGroup.position.set(info.x, 0.094, info.z);
    lampGroup.rotation.y = info.yaw;

    // Задний корпус-стакан (для bar виден целиком, для pod прячется внутри обтекателя)
    const can = new THREE.Mesh(canGeom, cfg.style === 'bar' ? housingMat : darkMetalMat);
    can.castShadow = cfg.style === 'bar';
    lampGroup.add(can);

    // Вогнутый параболический отражатель (уходит внутрь в +Z)
    const reflector = new THREE.Mesh(reflectorGeom, chromeMat);
    reflector.position.z = 0.002;
    lampGroup.add(reflector);

    // Лампочка в фокусе отражателя
    const bulb = new THREE.Mesh(bulbGeom, bulbMat);
    bulb.position.z = 0.030;
    lampGroup.add(bulb);

    // Рифлёное стекло-линза Френеля (смотрит на -Z)
    const lens = new THREE.Mesh(lensGeom, lensMat);
    lens.rotation.y = Math.PI;
    lens.position.z = -0.002;
    lampGroup.add(lens);

    // Наружный ободок фары
    const bezel = new THREE.Mesh(bezelGeom, bezelMat);
    bezel.position.z = -0.004;
    lampGroup.add(bezel);

    // Защитная решётка-крест
    if (cfg.hasGuard) {
      const gH = new THREE.Mesh(guardBarGeom, darkMetalMat);
      gH.position.z = -0.011;
      const gV = new THREE.Mesh(guardBarGeom, darkMetalMat);
      gV.rotation.z = Math.PI / 2;
      gV.position.z = -0.011;
      lampGroup.add(gH, gV);
    }

    // Световой конус, расходящийся ВПЕРЁД по -Z
    const beam = new THREE.Mesh(beamGeom, beamMat);
    beam.position.z = -0.006;
    beam.visible = lightsOn && beamIntensity > 0.01;
    lampGroup.add(beam);
    beamMeshes.push(beam);

    root.add(lampGroup);
  }

  let triangles = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry) {
      const idx = obj.geometry.index;
      triangles += idx ? idx.count / 3 : obj.geometry.attributes.position.count / 3;
    }
  });
  root.userData = { preset: cfg.id, triangles: Math.round(triangles) };

  let _lightsOn = !!lightsOn;
  let _beamIntensity = beamIntensity;

  function syncLighting() {
    const k = _lightsOn ? _beamIntensity : 0;
    bulbMat.emissiveIntensity = 2.8 * k;
    lensMat.emissiveIntensity = 0.72 * k;
    beamMat.opacity = 0.24 * k;
    for (const b of beamMeshes) b.visible = k > 0.01;
  }

  const api = {
    root,
    triangles: Math.round(triangles),
    setLights(on, intensity) {
      _lightsOn = !!on;
      if (intensity !== undefined) _beamIntensity = Math.max(0, Math.min(1.5, intensity));
      syncLighting();
    },
    setLightsOn(on) { _lightsOn = !!on; syncLighting(); },
    setBeamIntensity(val) { _beamIntensity = Math.max(0, Math.min(1.5, val)); syncLighting(); },
    setWireframe(on) { for (const m of ownedMaterials) if (m !== beamMat) m.wireframe = !!on; },
    dispose() { for (const g of ownedGeometries) g.dispose(); for (const m of ownedMaterials) m.dispose(); },
  };
  Object.assign(root.userData, api);
  Object.assign(root, api);
  return root;
}
