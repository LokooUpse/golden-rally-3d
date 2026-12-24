/**
 * NEON RALLY 3D — Модель №14: DesertShrub (Пустынная растительность Red Rock Canyon)
 *
 * Референсы: Red Rock Canyon (1000039657.jpg, 1000039654.jpg).
 * Каноническая система координат: 1 ед. = 1 метр, плоскость земли y = 0.
 *
 * Архитектура:
 *   - 4 характерных пустынных растения Юты/Аризоны для оживления обочин и чувства скорости:
 *     'sageBrush'   — серебристо-оливковая пустынная полынь (ветвистый стволик + объёмные пучки кроны)
 *     'desertAgave' — скульптурная розетка агавы / юкки с изогнутыми V-образными листьями-мечами
 *     'dryGrassTuft'— выгоревший золотисто-охристый пучок пустынной травы с мелкими камнями у корней
 *     'deadScrub'   — высушенный солнцем ветвистый сухостой / креозотовый куст
 *   - Настоящая 3D-геометрия (без плоских крестообразных спрайтов), вершинное затенение (AO у корней)
 *     и поддержка плавного покачивания на пустынном ветру через updateDesertShrubWind()
 */

import * as THREE from 'three';

export const DESERT_SHRUB_VARIANTS = {
  sageBrush:    { radius: 0.95, height: 1.05 },
  desertAgave:  { radius: 0.85, height: 1.15 },
  dryGrassTuft: { radius: 0.72, height: 0.82 },
  deadScrub:    { radius: 0.90, height: 1.25 }
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Процедурная текстура листвы полыни (мелкая зернистость и светлые прожилки)
 */
function createSageFoliageTexture(seed = 41) {
  const rand = mulberry32(seed);
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#6c7a52';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1.5 + rand() * 4.5;
    const pick = rand();
    ctx.fillStyle = pick > 0.62 ? '#8f9c6e' : pick > 0.28 ? '#5a6842' : '#434d30';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.55, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Создаёт изогнутый 3D-лист агавы/юкки с V-образным желобком и острым тёмным шипом на конце
 */
function createAgaveBladeGeometry(length, baseWidth, archAngle) {
  const segs = 6;
  const positions = [];
  const colors = [];
  const indices = [];

  const cRoot = new THREE.Color('#3d5a42');
  const cMid  = new THREE.Color('#5f8360');
  const cTip  = new THREE.Color('#8e9e68');
  const cSpine = new THREE.Color('#4a2d1b');
  const cTmp = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = baseWidth * Math.pow(1 - t, 0.82);
    const foldY = 0.045 * (1 - t); // V-образный жёлоб листа
    const y = Math.sin(archAngle * t) * length * 0.72 + t * length * 0.35;
    const z = (1 - Math.cos(archAngle * t)) * length * 0.65 + t * length * 0.38;

    // 3 вершины поперёк сечения: левый край, центр желобка, правый край
    positions.push(-w, y + foldY, z);
    positions.push(0,  y,         z);
    positions.push(w,  y + foldY, z);

    if (t > 0.86) cTmp.copy(cTip).lerp(cSpine, (t - 0.86) / 0.14);
    else if (t < 0.45) cTmp.copy(cRoot).lerp(cMid, t / 0.45);
    else cTmp.copy(cMid).lerp(cTip, (t - 0.45) / 0.41);

    for (let k = 0; k < 3; k++) {
      const shade = k === 1 ? 0.86 : 1.04; // Центр желобка чуть темнее
      colors.push(cTmp.r * shade, cTmp.g * shade, cTmp.b * shade);
    }
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 3;
    const r1 = (i + 1) * 3;
    // Левая половинка листа
    indices.push(r0, r1, r0 + 1, r1, r1 + 1, r0 + 1);
    // Правая половинка листа
    indices.push(r0 + 1, r1 + 1, r0 + 2, r1 + 1, r1 + 2, r0 + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Создаёт изогнутую 3D-травинку с градиентом от тёмного корня к выгоревшему кончику
 */
function createGrassBladeGeometry(height, baseWidth, bend) {
  const segs = 5;
  const positions = [];
  const colors = [];
  const indices = [];

  const cBase = new THREE.Color('#6b4d2b');
  const cMid  = new THREE.Color('#b88c4a');
  const cTip  = new THREE.Color('#e0c078');
  const cTmp  = new THREE.Color();

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = baseWidth * (1 - t * 0.92);
    const y = height * t - Math.pow(t, 2.2) * bend * 0.25;
    const z = Math.pow(t, 1.85) * bend;

    positions.push(-w, y, z);
    positions.push( w, y, z);

    if (t < 0.45) cTmp.copy(cBase).lerp(cMid, t / 0.45);
    else cTmp.copy(cMid).lerp(cTip, (t - 0.45) / 0.55);

    colors.push(cTmp.r, cTmp.g, cTmp.b, cTmp.r, cTmp.g, cTmp.b);
  }

  for (let i = 0; i < segs; i++) {
    const r0 = i * 2;
    const r1 = (i + 1) * 2;
    indices.push(r0, r1, r0 + 1, r1, r1 + 1, r0 + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Рекурсивная сухая ветка пустынного кустарника
 */
function buildWoodyBranch(parent, startPos, dir, length, radius, depth, rand, woodMat, tipsOut) {
  const endPos = startPos.clone().addScaledVector(dir, length);
  const midPos = startPos.clone().lerp(endPos, 0.5);
  const geo = new THREE.CylinderGeometry(radius * 0.62, radius, length, 5, 1);
  const mesh = new THREE.Mesh(geo, woodMat);
  mesh.position.copy(midPos);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (depth <= 0) {
    tipsOut.push(endPos);
    return;
  }

  const subCount = depth === 2 ? 3 : 2;
  for (let i = 0; i < subCount; i++) {
    const spread = 0.52 + rand() * 0.38;
    const azim = (i / subCount) * Math.PI * 2 + rand() * 1.4;
    const nextDir = dir.clone()
      .add(new THREE.Vector3(Math.cos(azim) * spread, 0.25 + rand() * 0.25, Math.sin(azim) * spread))
      .normalize();
    buildWoodyBranch(
      parent,
      endPos,
      nextDir,
      length * (0.64 + rand() * 0.16),
      radius * 0.62,
      depth - 1,
      rand,
      woodMat,
      tipsOut
    );
  }
}

/**
 * Главный фабричный метод Модели №14: DesertShrub
 */
export function createDesertShrub(options = {}) {
  const {
    variant = 'sageBrush',
    seed = 314,
    scale = 1.0,
    isLegacyGL = false
  } = options;

  const rand = mulberry32(seed);
  const root = new THREE.Group();
  root.name = `DesertShrub_${variant}`;

  const swayGroup = new THREE.Group();
  root.add(swayGroup);

  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x7d6856,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true
  });

  const pebbleMat = new THREE.MeshStandardMaterial({
    color: 0xb05a38,
    roughness: 0.92,
    metalness: 0.02,
    flatShading: true
  });

  // Небольшой пыльный холмик у корней, прижимающий куст к земле
  const moundGeo = new THREE.CylinderGeometry(0.28, 0.56, 0.12, 8);
  const mound = new THREE.Mesh(
    moundGeo,
    new THREE.MeshStandardMaterial({ color: 0xa6613a, roughness: 0.96, flatShading: true })
  );
  mound.position.y = 0.03;
  mound.receiveShadow = true;
  root.add(mound);

  if (variant === 'sageBrush') {
    const foliageTex = createSageFoliageTexture(seed + 7);
    const foliageMat = new THREE.MeshStandardMaterial({
      map: isLegacyGL ? null : foliageTex,
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.0,
      flatShading: true
    });

    // Стволики и ветки полыни
    const tips = [];
    const mainStems = 3 + Math.floor(rand() * 2);
    for (let s = 0; s < mainStems; s++) {
      const a = (s / mainStems) * Math.PI * 2 + rand() * 0.6;
      const dir = new THREE.Vector3(Math.cos(a) * 0.42, 0.88, Math.sin(a) * 0.42).normalize();
      buildWoodyBranch(swayGroup, new THREE.Vector3(0, 0.02, 0), dir, 0.34 + rand() * 0.12, 0.042, 1, rand, woodMat, tips);
    }

    // Объёмные гранёные пучки листвы на концах веток + ядро куста
    const cDark = new THREE.Color('#4c5938');
    const cLight = new THREE.Color('#97a474');
    const cTmp = new THREE.Color();

    tips.forEach((tipPos, idx) => {
      const subClusters = 2;
      for (let k = 0; k < subClusters; k++) {
        const r = 0.22 + rand() * 0.16;
        const g = new THREE.DodecahedronGeometry(r, 1);
        const pos = g.attributes.position;
        const cols = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
          const n = 0.78 + 0.38 * Math.sin(vx * 9 + idx + k) * Math.cos(vz * 9 + seed);
          pos.setXYZ(i, vx * n * 1.18, vy * n * 0.82, vz * n * 1.15);
          const hT = Math.max(0, Math.min(1, (vy / r + 1) * 0.5));
          cTmp.copy(cDark).lerp(cLight, hT);
          cols[i * 3] = cTmp.r; cols[i * 3 + 1] = cTmp.g; cols[i * 3 + 2] = cTmp.b;
        }
        g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
        g.computeVertexNormals();
        const tuft = new THREE.Mesh(g, foliageMat);
        tuft.position.set(
          tipPos.x + (rand() - 0.5) * 0.26,
          tipPos.y + (rand() - 0.3) * 0.18,
          tipPos.z + (rand() - 0.5) * 0.26
        );
        tuft.castShadow = true;
        tuft.receiveShadow = true;
        swayGroup.add(tuft);
      }
    });
  } else if (variant === 'desertAgave') {
    const bladeMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.72,
      metalness: 0.04,
      side: THREE.DoubleSide,
      flatShading: true
    });

    // 3 яруса мечевидных листьев агавы по спирали золотого сечения
    const tiers = [
      { count: 10, len: 0.88, width: 0.13, pitch: 1.05, arch: 0.82, yOff: 0.06 },
      { count: 9,  len: 0.76, width: 0.11, pitch: 0.68, arch: 0.62, yOff: 0.10 },
      { count: 7,  len: 0.58, width: 0.085, pitch: 0.28, arch: 0.36, yOff: 0.14 }
    ];

    const goldenAngle = 2.39996;
    let idx = 0;
    tiers.forEach(tier => {
      for (let i = 0; i < tier.count; i++) {
        const len = tier.len * (0.90 + rand() * 0.22);
        const geo = createAgaveBladeGeometry(len, tier.width, tier.arch);
        const blade = new THREE.Mesh(geo, bladeMat);
        blade.position.y = tier.yOff;
        blade.rotation.order = 'YXZ';
        blade.rotation.y = idx * goldenAngle + (rand() - 0.5) * 0.22;
        blade.rotation.x = tier.pitch + (rand() - 0.5) * 0.12;
        blade.castShadow = true;
        blade.receiveShadow = true;
        swayGroup.add(blade);
        idx++;
      }
    });

    // Центральное плотное «копьё» розетки
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.48, 5), bladeMat);
    core.position.y = 0.34;
    swayGroup.add(core);
  } else if (variant === 'dryGrassTuft') {
    const grassMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.86,
      metalness: 0.0,
      side: THREE.DoubleSide,
      flatShading: true
    });

    const bladeCount = 28;
    for (let i = 0; i < bladeCount; i++) {
      const h = 0.42 + rand() * 0.48;
      const w = 0.028 + rand() * 0.026;
      const bend = 0.22 + rand() * 0.42;
      const geo = createGrassBladeGeometry(h, w, bend);
      const blade = new THREE.Mesh(geo, grassMat);
      const ang = (i / bladeCount) * Math.PI * 2 + (rand() - 0.5) * 0.35;
      const rad = rand() * 0.24;
      blade.position.set(Math.cos(ang) * rad, 0.03, Math.sin(ang) * rad);
      blade.rotation.y = ang + (rand() - 0.5) * 0.4;
      blade.castShadow = true;
      swayGroup.add(blade);
    }

    // 3 мелких камешка песчаника у корней травы
    for (let i = 0; i < 3; i++) {
      const r = 0.09 + rand() * 0.08;
      const p = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), pebbleMat);
      const a = rand() * Math.PI * 2;
      p.position.set(Math.cos(a) * 0.34, r * 0.45, Math.sin(a) * 0.34);
      p.scale.set(1.3, 0.65, 1.0);
      p.rotation.set(rand(), rand(), rand());
      p.castShadow = true;
      root.add(p);
    }
  } else {
    // 'deadScrub': высушенный ветвистый сухостой / креозотовый куст
    const dryWoodMat = new THREE.MeshStandardMaterial({
      color: 0x8e7c6a,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true
    });
    const podMat = new THREE.MeshStandardMaterial({
      color: 0xb68a4c,
      roughness: 0.90,
      flatShading: true
    });

    const tips = [];
    const trunks = 3;
    for (let i = 0; i < trunks; i++) {
      const a = (i / trunks) * Math.PI * 2 + rand() * 0.7;
      const dir = new THREE.Vector3(Math.cos(a) * 0.48, 0.85, Math.sin(a) * 0.48).normalize();
      buildWoodyBranch(swayGroup, new THREE.Vector3(0, 0.02, 0), dir, 0.38 + rand() * 0.14, 0.044, 2, rand, dryWoodMat, tips);
    }

    // Несколько редких сухих коробочек/пучков на кончиках веток
    tips.forEach((tipPos) => {
      if (rand() > 0.42) {
        const pod = new THREE.Mesh(new THREE.OctahedronGeometry(0.055 + rand() * 0.04, 0), podMat);
        pod.position.copy(tipPos);
        pod.scale.set(1.2, 0.8, 1.2);
        swayGroup.add(pod);
      }
    });
  }

  root.scale.setScalar(scale);
  root.userData = {
    modelId: 'DesertShrub',
    variant,
    seed,
    swayGroup,
    swayPhase: rand() * Math.PI * 2
  };

  return root;
}

/**
 * Плавное покачивание пустынного кустарника на ветру (вызывать в render loop)
 */
export function updateDesertShrubWind(shrubRoot, elapsedTime, windStrength = 1.0) {
  const sg = shrubRoot.userData && shrubRoot.userData.swayGroup;
  if (!sg) return;
  const ph = shrubRoot.userData.swayPhase || 0;
  const amp = (shrubRoot.userData.variant === 'desertAgave' ? 0.018 : 0.048) * windStrength;
  sg.rotation.z = Math.sin(elapsedTime * 2.1 + ph) * amp;
  sg.rotation.x = Math.cos(elapsedTime * 1.6 + ph * 1.3) * amp * 0.65;
}
