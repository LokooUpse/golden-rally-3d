/**
 * NEON RALLY 3D — Модель №7: Car_StradaHatch Ultra (Group A 4WD Widebody Hatchback)
 *
 * Референсы: STRADA TURBO 4WD (гараж 1000039658.jpg), каньон (1000039654.jpg), Альпы (1000039653.jpg).
 * Каноническая система координат:
 *   -Z = Вперёд (нос, -2.01м), +Z = Назад (корма, +1.98м), +X = Право, -X = Лево, +Y = Вверх.
 *   Плоскость земли: y = 0. Колёсная база: 2.48м (перед -1.24м, зад +1.24м), колея: 1.58м (±0.79м).
 *
 * Архитектура Ultra v2:
 *   - Реальная полая остеклённая кабина с завалом стоек (tumblehome), 3D-стойками A/B/C,
 *     жабрами C-стоек, водостоками крыши и прозрачными тонированными стёклами с видимым салоном (#4)
 *   - Профилированный нижний кузов с реальными колёсными нишами и подкрылками (без просветов и заглушек)
 *   - Скульптурные расширенные арки Group A (Integrale box-flares) с вентиляцией тормозов и порогами
 *   - Рельефный капот с силовым горбом, 4 утопленными жабрами, замками капота и дворниками
 *   - Передний бампер со сплиттером на тягах, видимым алюминиевым интеркулером, противотуманками и 4 круглыми фарами
 *   - Корма с утопленной нишей номера, подсветкой, обогревом стекла, задним дворником, фонарями и диффузором
 *   - Бесшовная сборка с Моделями #1–#4 по точным якорям STRADA_ANCHORS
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

export const STRADA_ANCHORS = {
  wheelPositions: [
    { name: 'FL', x: -0.79, y: 0.34, z: -1.24, isFront: true,  side: -1 },
    { name: 'FR', x:  0.79, y: 0.34, z: -1.24, isFront: true,  side:  1 },
    { name: 'RL', x: -0.79, y: 0.34, z:  1.24, isFront: false, side: -1 },
    { name: 'RR', x:  0.79, y: 0.34, z:  1.24, isFront: false, side:  1 }
  ],
  lightPodPos: [0, 0.835, -1.60],
  lightPodRotX: 0.085,
  roofScoopPos: [0, 1.368, -0.06],
  hatchWingPos: [0, 1.335, 1.24],
  exhaustPos: [-0.47, 0.255, 1.94],
  antennaPos: [0.0, 1.362, 0.82],
  towHookPos: [0.46, 0.255, -2.00],
  cabinPos: [0, 0.14, 0.06]
};

/**
 * Точная 4-угольная панель по 4 мировым 3D-точкам (исключает ошибки ориентации PlaneGeometry).
 * Порядок вершин против часовой стрелки при взгляде снаружи: pBL, pBR, pTR, pTL.
 */
function buildQuadGeo(pBL, pBR, pTR, pTL) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array([
    pBL[0], pBL[1], pBL[2],
    pBR[0], pBR[1], pBR[2],
    pTR[0], pTR[1], pTR[2],
    pBL[0], pBL[1], pBL[2],
    pTR[0], pTR[1], pTR[2],
    pTL[0], pTL[1], pTL[2]
  ]);
  const uvs = new Float32Array([
    0, 0,  1, 0,  1, 1,
    0, 0,  1, 1,  0, 1
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Строит объёмный брус / стойку между двумя 3D-точками с заданным сечением.
 */
function buildStrutBetween(pA, pB, widthX, thicknessZ, mat) {
  const vA = new THREE.Vector3(...pA);
  const vB = new THREE.Vector3(...pB);
  const dir = new THREE.Vector3().subVectors(vB, vA);
  const len = dir.length();
  const geo = new THREE.BoxGeometry(widthX, len, thicknessZ);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(vA).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

/**
 * Профилированная боковая дверь / борт с реальным автомобильным рельефом (tumblehome + выштамповка).
 * Выдавливается вдоль Z от zStart до zEnd.
 */
function buildSculptedSidePanel(side, zStart, zEnd, mat) {
  const len = zEnd - zStart;
  const s = new THREE.Shape();
  // Профиль в локальной плоскости X-Y для правой стороны (+X), затем для левой отразим по X
  s.moveTo(0.70, 0.24);   // низ порога
  s.lineTo(0.815, 0.27);  // нижний срез порога
  s.lineTo(0.835, 0.42);  // нижний пояс
  s.lineTo(0.842, 0.68);  // основная боковина
  s.lineTo(0.822, 0.83);  // плечевая грань
  s.lineTo(0.765, 0.89);  // подоконная линия (beltline)
  s.lineTo(0.71, 0.89);   // внутренний откос окна
  s.lineTo(0.68, 0.24);   // внутренняя стенка
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: len,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2
  });
  geo.translate(0, 0, zStart);
  if (side < 0) {
    geo.scale(-1, 1, 1);
    // Исправление обхода треугольников после зеркалирования
    const idx = geo.index;
    if (idx) {
      for (let i = 0; i < idx.count; i += 3) {
        const tmp = idx.getX(i + 1);
        idx.setX(i + 1, idx.getX(i + 2));
        idx.setX(i + 2, tmp);
      }
      idx.needsUpdate = true;
    } else {
      const p = geo.attributes.position;
      const n = geo.attributes.normal;
      for (let i = 0; i < p.count; i += 3) {
        for (const attr of [p, n]) {
          if (!attr) continue;
          for (let k = 0; k < 3; k++) {
            const a = attr.getComponent(i + 1, k);
            const b = attr.getComponent(i + 2, k);
            attr.setComponent(i + 1, k, b);
            attr.setComponent(i + 2, k, a);
          }
        }
      }
      p.needsUpdate = true;
      if (n) n.needsUpdate = true;
    }
    geo.computeVertexNormals();
  }
  return new THREE.Mesh(geo, mat);
}

/**
 * Скульптурная расширенная арка Group A (Integrale Box-Flare) с фаской плеча,
 * резиновой кромкой, глубоким подкрылком и вентиляционным вырезом.
 */
function buildIntegraleFender(side, zCenter, isFront, paintMat, accentMat, trimMat, linerMat) {
  const g = new THREE.Group();
  g.position.set(0, 0, zCenter);

  const hw = isFront ? 0.49 : 0.51;
  const topY = isFront ? 0.815 : 0.845;
  const baseY = 0.24;
  const flareOut = 0.115; // вылет арки наружу от базового борта (до ±0.92м)

  // Главный блистер арки (форма в Z-Y, выдавливается по X)
  const s = new THREE.Shape();
  s.moveTo(-hw, baseY);
  s.lineTo(-hw + 0.055, topY - 0.04);
  s.quadraticCurveTo(-hw + 0.08, topY, -hw + 0.15, topY);
  s.lineTo(hw - 0.15, topY);
  s.quadraticCurveTo(hw - 0.08, topY, hw - 0.055, topY - 0.04);
  s.lineTo(hw, baseY);
  // Плавный трапециевидно-арочный вырез под колесо (r = 0.34, запас до 0.42)
  s.lineTo(0.415, baseY);
  s.lineTo(0.39, 0.46);
  s.quadraticCurveTo(0.33, 0.72, 0.0, 0.745);
  s.quadraticCurveTo(-0.33, 0.72, -0.39, 0.46);
  s.lineTo(-0.415, baseY);
  s.closePath();

  const flareGeo = new THREE.ExtrudeGeometry(s, {
    depth: flareOut,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3
  });
  // После rotateY(PI/2): local X -> -Z, local Z (depth) -> +X
  flareGeo.rotateY(Math.PI / 2);
  const flareMesh = new THREE.Mesh(flareGeo, paintMat);
  flareMesh.position.x = side > 0 ? 0.79 : -(0.79 + flareOut);
  g.add(flareMesh);

  // Фирменная акцентная гоночная полоса по верхнему плечу арки
  const stripeLen = hw * 1.48;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.018, stripeLen), accentMat);
  stripe.position.set(side * 0.855, topY + 0.015, 0);
  stripe.rotation.z = side * -0.18;
  g.add(stripe);

  // Тёмная резиновая отбортовка кромки арки (полукольцо)
  const lipGeo = new THREE.TorusGeometry(0.402, 0.016, 8, 22, Math.PI * 1.06);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, trimMat);
  lip.position.set(side * 0.905, 0.34, 0);
  lip.rotation.x = -Math.PI * 0.03;
  g.add(lip);

  // Глубокий тёмный полукруглый подкрылок внутри арки
  const liner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.405, 0.405, 0.34, 22, 1, true, 0, Math.PI),
    linerMat
  );
  liner.rotation.z = Math.PI / 2;
  liner.position.set(side * 0.74, 0.34, 0);
  g.add(liner);

  // Вентиляционная прорезь (вытяжка горячего воздуха тормозов сзади передней арки / воздухозаборник спереди задней)
  const ventZ = isFront ? (hw - 0.025) : -(hw - 0.025);
  const ventBacking = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.24, 0.018), trimMat);
  ventBacking.position.set(side * 0.86, 0.45, ventZ);
  g.add(ventBacking);
  for (let i = 0; i < 3; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.012, 0.026), paintMat);
    slat.position.set(side * 0.862, 0.38 + i * 0.065, ventZ);
    g.add(slat);
  }

  return g;
}

/**
 * Главный фабричный метод Модели №7: Car_StradaHatch Ultra
 */
export function createCarStradaHatch(options = {}) {
  const {
    livery = 'stradaRedWhite',
    assembleFull = true,
    includeLightPod = true,
    headlightsOn = true,
    brakeLightsOn = false,
    isLegacyGL = false
  } = options;

  const cfg = LIVERY_PRESETS[livery] || LIVERY_PRESETS.stradaRedWhite;
  const root = new THREE.Group();
  root.name = 'Car_StradaHatch';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'ChassisBody';

  // --- Процедурные текстуры ---
  const sideTex = createSideLiveryTexture(livery);
  const topTex = createTopLiveryTexture(livery);
  const meshTex = createHoneycombMeshTextures(128);
  const lensTex = createHeadlightLensTextures(128);
  const carbonTex = createCarbonWeaveTextures(128);
  const tailTex = createTailLightTexture(brakeLightsOn);
  const plateTex = createLicensePlateTexture(cfg.plateText || 'STRADA 4WD');

  // --- Материалы (Clearcoat лак для WebGL2, Standard fallback для Legacy) ---
  const makePaintMat = (colorHex, mapTex = null) => {
    if (!isLegacyGL) {
      return new THREE.MeshPhysicalMaterial({
        color: mapTex ? 0xffffff : colorHex,
        map: mapTex || null,
        metalness: 0.16,
        roughness: 0.24,
        clearcoat: 0.94,
        clearcoatRoughness: 0.08
      });
    }
    return new THREE.MeshStandardMaterial({
      color: mapTex ? 0xffffff : colorHex,
      map: mapTex || null,
      metalness: 0.18,
      roughness: 0.28
    });
  };

  const bodyPaintMat = makePaintMat(cfg.base);
  const accentPaintMat = makePaintMat(cfg.accent1);
  const accent2Mat = makePaintMat(cfg.accent2);
  const sideLiveryMat = makePaintMat(0xffffff, sideTex);
  const topLiveryMat = makePaintMat(0xffffff, topTex);

  const trimBlackMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    metalness: 0.18,
    roughness: 0.74
  });

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x101216,
    metalness: 0.05,
    roughness: 0.9
  });

  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c10,
    metalness: 0.05,
    roughness: 0.96,
    side: THREE.DoubleSide
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex.map,
    bumpMap: carbonTex.bumpMap,
    bumpScale: 0.008,
    metalness: 0.32,
    roughness: 0.34
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.95,
    roughness: 0.10
  });

  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0xc2ccd6,
    metalness: 0.85,
    roughness: 0.28
  });

  const siliconeBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1a6dff,
    metalness: 0.08,
    roughness: 0.35
  });

  const grilleMat = new THREE.MeshStandardMaterial({
    map: meshTex.map,
    bumpMap: meshTex.bumpMap,
    bumpScale: 0.015,
    color: 0x1f242c,
    metalness: 0.45,
    roughness: 0.52
  });

  const glassMat = !isLegacyGL
    ? new THREE.MeshPhysicalMaterial({
        color: 0x0b1622,
        metalness: 0.12,
        roughness: 0.06,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    : new THREE.MeshStandardMaterial({
        color: 0x0e1a28,
        metalness: 0.3,
        roughness: 0.12,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        side: THREE.DoubleSide
      });

  const sunStripMat = new THREE.MeshStandardMaterial({
    color: cfg.accent1,
    metalness: 0.15,
    roughness: 0.35,
    side: THREE.DoubleSide
  });

  const headlightLensMat = new THREE.MeshStandardMaterial({
    map: lensTex.map,
    bumpMap: lensTex.bumpMap,
    bumpScale: 0.012,
    color: 0xffffff,
    emissive: new THREE.Color(headlightsOn ? 0xfff3d8 : 0x000000),
    emissiveIntensity: headlightsOn ? 2.4 : 0.0,
    metalness: 0.1,
    roughness: 0.08
  });

  const fogLensMat = new THREE.MeshStandardMaterial({
    color: 0xffd24d,
    emissive: new THREE.Color(headlightsOn ? 0xffb824 : 0x000000),
    emissiveIntensity: headlightsOn ? 1.8 : 0.0,
    metalness: 0.1,
    roughness: 0.12
  });

  const amberTurnMat = new THREE.MeshStandardMaterial({
    color: 0xff8c1a,
    emissive: new THREE.Color(headlightsOn ? 0xff6a00 : 0x000000),
    emissiveIntensity: headlightsOn ? 0.55 : 0.0,
    metalness: 0.1,
    roughness: 0.18
  });

  const tailLightMat = new THREE.MeshStandardMaterial({
    map: tailTex,
    emissiveMap: tailTex,
    emissive: new THREE.Color(0xff2020),
    emissiveIntensity: brakeLightsOn ? 2.6 : (headlightsOn ? 0.85 : 0.15),
    metalness: 0.12,
    roughness: 0.18
  });

  // =========================================================================
  // 1. ВНУТРЕННЕЕ ШАССИ, ДНИЩЕ И КОЛЁСНЫЕ НИШИ (утопленный тёмный каркас)
  // =========================================================================
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.06, 3.64), linerMat);
  floorPan.position.set(0, 0.235, -0.02);
  bodyGroup.add(floorPan);

  // Защита картера спереди (алюминиевая раллийная лыжа под углом)
  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.025, 0.62), aluminumMat);
  skidPlate.position.set(0, 0.24, -1.66);
  skidPlate.rotation.x = 0.16;
  bodyGroup.add(skidPlate);

  // Внутренняя тёмная силовая ванна кузова (уже колёсной колеи, чтобы не перекрывать ниши)
  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.54, 3.42), linerMat);
  innerTub.position.set(0, 0.52, -0.02);
  bodyGroup.add(innerTub);

  // =========================================================================
  // 2. СКУЛЬПТУРНЫЕ БОКОВИНЫ КУЗОВА (с разрывами под колёсные арки)
  // =========================================================================
  for (const side of [-1, 1]) {
    // Центральная секция дверей (между арками: z = -0.80 .. +0.80)
    const doorSection = buildSculptedSidePanel(side, -0.80, 0.80, bodyPaintMat);
    bodyGroup.add(doorSection);

    // Переднее крыло до арки (z = -1.94 .. -1.66)
    const frontCorner = buildSculptedSidePanel(side, -1.94, -1.66, bodyPaintMat);
    bodyGroup.add(frontCorner);

    // Задняя часть крыла за аркой (z = +1.68 .. +1.92)
    const rearCorner = buildSculptedSidePanel(side, 1.68, 1.92, bodyPaintMat);
    bodyGroup.add(rearCorner);

    // Верхняя полка переднего крыла над аркой (z = -1.72 .. -0.76, y = 0.77..0.88)
    const frontUpperFender = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.96), bodyPaintMat);
    frontUpperFender.position.set(side * 0.74, 0.805, -1.24);
    frontUpperFender.rotation.x = -0.065;
    bodyGroup.add(frontUpperFender);

    // Верхняя полка заднего крыла над аркой (z = +0.76 .. +1.82, y = 0.80..0.89)
    const rearUpperFender = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 1.06), bodyPaintMat);
    rearUpperFender.position.set(side * 0.74, 0.84, 1.29);
    bodyGroup.add(rearUpperFender);

    // Декальная панель ливреи на борту (двери + порог)
    const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.56), sideLiveryMat);
    sideDecal.position.set(side * 0.854, 0.56, 0.0);
    sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(sideDecal);

    // Широкий раллийный порог (side skirt) между арками + карбоновое лезвие
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.125, 1.56), bodyPaintMat);
    skirt.position.set(side * 0.855, 0.285, 0.0);
    bodyGroup.add(skirt);

    const skirtBlade = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.022, 1.58), carbonMat);
    skirtBlade.position.set(side * 0.875, 0.222, 0.0);
    bodyGroup.add(skirtBlade);

    // Чёрный защитный молдинг вдоль дверей с тонкой акцентной линией
    const rubStrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.042, 1.54), trimBlackMat);
    rubStrip.position.set(side * 0.855, 0.52, 0.0);
    bodyGroup.add(rubStrip);

    // Тонкие линии зазоров дверей (передняя, центральная, задняя)
    for (const seamZ of [-0.74, 0.12, 0.76]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.58, 0.008), trimBlackMat);
      seam.position.set(side * 0.852, 0.58, seamZ);
      bodyGroup.add(seam);
    }

    // 2 утопленные дверные ручки на сторону (4-дверный кузов Group A!)
    for (const hZ of [0.01, 0.64]) {
      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.13), trimBlackMat);
      pocket.position.set(side * 0.848, 0.745, hZ);
      bodyGroup.add(pocket);

      const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.02, 0.11), trimBlackMat);
      handleBar.position.set(side * 0.858, 0.745, hZ);
      bodyGroup.add(handleBar);
    }

    // 4 расширенные арки Integrale Box-Flare (2 передние, 2 задние)
    bodyGroup.add(buildIntegraleFender(side, -1.24, true, bodyPaintMat, accentPaintMat, rubberMat, linerMat));
    bodyGroup.add(buildIntegraleFender(side,  1.24, false, bodyPaintMat, accentPaintMat, rubberMat, linerMat));
  }

  // Алюминиевая гоночная крышка бензобака на правом заднем крыле
  const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.016, 16), aluminumMat);
  fuelCap.rotation.z = Math.PI / 2;
  fuelCap.position.set(0.845, 0.79, 1.48);
  bodyGroup.add(fuelCap);
  const fuelRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.006, 6, 16), trimBlackMat);
  fuelRing.rotation.y = Math.PI / 2;
  fuelRing.position.set(0.854, 0.79, 1.48);
  bodyGroup.add(fuelRing);

  // =========================================================================
  // 3. РЕЛЬЕФНЫЙ КАПОТ, СИЛОВОЙ ГОРБ, ЖАБРЫ И ЗАМКИ КАПОТА
  // =========================================================================
  const hoodGroup = new THREE.Group();
  // Основная наклонная плита капота (z = -1.94 .. -0.78, y = 0.785 -> 0.885)
  const hoodMain = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 1.16), bodyPaintMat);
  hoodMain.position.set(0, 0.822, -1.36);
  hoodMain.rotation.x = 0.082;
  hoodGroup.add(hoodMain);

  // Центральный силовой горб Integrale (с плавными боковыми гранями)
  const bulgeGeo = new THREE.BoxGeometry(0.76, 0.052, 1.04);
  const bulge = new THREE.Mesh(bulgeGeo, bodyPaintMat);
  bulge.position.set(0, 0.855, -1.33);
  bulge.rotation.x = 0.082;
  hoodGroup.add(bulge);

  // Декоративные акцентные полосы на капоте (по бокам горба)
  for (const side of [-1, 1]) {
    const hStripe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 1.02), accentPaintMat);
    hStripe.position.set(side * 0.44, 0.856, -1.34);
    hStripe.rotation.x = 0.082;
    hoodGroup.add(hStripe);
  }

  // 2 передних центральных и 2 задних боковых утопленных жаберных окна на капоте
  for (const side of [-1, 1]) {
    // Передние центральные жабры
    const fVent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.22), trimBlackMat);
    fVent.position.set(side * 0.17, 0.884, -1.36);
    fVent.rotation.x = 0.082;
    hoodGroup.add(fVent);
    for (let s = 0; s < 4; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.008, 0.014), carbonMat);
      slat.position.set(side * 0.17, 0.892, -1.43 + s * 0.048);
      slat.rotation.x = 0.35;
      hoodGroup.add(slat);
    }
    // Задние боковые жабры (возле лобового)
    const rVent = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.16), trimBlackMat);
    rVent.position.set(side * 0.48, 0.88, -0.96);
    rVent.rotation.x = 0.082;
    hoodGroup.add(rVent);
    for (let s = 0; s < 3; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.008, 0.012), carbonMat);
      slat.position.set(side * 0.48, 0.888, -1.01 + s * 0.045);
      slat.rotation.x = 0.35;
      hoodGroup.add(slat);
    }
  }

  // Хромированные спортивные замки капота (hood pins)
  for (const side of [-1, 1]) {
    const pinPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 12), chromeMat);
    pinPlate.position.set(side * 0.56, 0.808, -1.84);
    pinPlate.rotation.x = 0.082;
    hoodGroup.add(pinPlate);
    const pinClip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.01), chromeMat);
    pinClip.position.set(side * 0.56, 0.815, -1.84);
    hoodGroup.add(pinClip);
  }

  // Чёрная панель жабо (воздухозаборник печки под лобовым стеклом)
  const cowlPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.032, 0.16), trimBlackMat);
  cowlPanel.position.set(0, 0.882, -0.78);
  hoodGroup.add(cowlPanel);

  bodyGroup.add(hoodGroup);

  // =========================================================================
  // 4. ПОЛАЯ ОСТЕКЛЁННАЯ КАБИНА (Стойки A/B/C, крыша с ливреей и 3D-стёкла)
  // =========================================================================
  const greenhouse = new THREE.Group();
  greenhouse.name = 'Greenhouse';

  // Координаты контура остекления (beltline y=0.885 -> roof y=1.345, tumblehome ±0.76 -> ±0.60)
  const yBelt = 0.885;
  const yRoof = 1.345;
  const xBelt = 0.755;
  const xRoof = 0.605;

  // Передние стойки A (левая и правая)
  for (const side of [-1, 1]) {
    const aPillar = buildStrutBetween(
      [side * (xBelt - 0.01), yBelt, -0.75],
      [side * (xRoof - 0.005), yRoof, -0.22],
      0.052, 0.068, bodyPaintMat
    );
    greenhouse.add(aPillar);

    // Внешний резиновый уплотнитель вдоль стойки A
    const aTrim = buildStrutBetween(
      [side * (xBelt - 0.035), yBelt, -0.76],
      [side * (xRoof - 0.03), yRoof, -0.23],
      0.018, 0.022, rubberMat
    );
    greenhouse.add(aTrim);

    // Средние стойки B (чёрные матовые)
    const bPillar = buildStrutBetween(
      [side * xBelt, yBelt, 0.13],
      [side * xRoof, yRoof, 0.17],
      0.036, 0.095, trimBlackMat
    );
    greenhouse.add(bPillar);

    // Межоконная перемычка задней двери
    const rearDiv = buildStrutBetween(
      [side * xBelt, yBelt, 0.77],
      [side * xRoof, yRoof, 0.77],
      0.026, 0.042, trimBlackMat
    );
    greenhouse.add(rearDiv);

    // Массивные фирменные задние стойки C (трапециевидные объёмные панели)
    const cOuterGeo = buildQuadGeo(
      side > 0 ? [xBelt, yBelt, 1.72] : [-xBelt, yBelt, 1.12],
      side > 0 ? [xBelt, yBelt, 1.12] : [-xBelt, yBelt, 1.72],
      side > 0 ? [xRoof, yRoof, 0.98] : [-xRoof, yRoof, 1.28],
      side > 0 ? [xRoof, yRoof, 1.28] : [-xRoof, yRoof, 0.98]
    );
    greenhouse.add(new THREE.Mesh(cOuterGeo, bodyPaintMat));

    // Задняя кромка стойки C (примыкание к заднему стеклу)
    const cRearStrut = buildStrutBetween(
      [side * (xBelt - 0.02), yBelt, 1.72],
      [side * (xRoof - 0.015), yRoof, 1.27],
      0.065, 0.08, bodyPaintMat
    );
    greenhouse.add(cRearStrut);

    // Передняя кромка стойки C
    const cFrontStrut = buildStrutBetween(
      [side * (xBelt - 0.015), yBelt, 1.12],
      [side * (xRoof - 0.01), yRoof, 0.98],
      0.052, 0.075, bodyPaintMat
    );
    greenhouse.add(cFrontStrut);

    // Вентиляционные жабры на C-стойке (фирменная деталь Delta Integrale!)
    for (let v = 0; v < 3; v++) {
      const t = 0.25 + v * 0.22;
      const vx = side * (xBelt + (xRoof - xBelt) * t + 0.008);
      const vy = yBelt + (yRoof - yBelt) * t;
      const vz = 1.40 - t * 0.24;
      const cVent = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.14), trimBlackMat);
      cVent.position.set(vx, vy, vz);
      cVent.rotation.z = side * 0.30;
      greenhouse.add(cVent);
    }

    // Продольная верхняя балка крыши (над боковыми окнами)
    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.042, 1.56), bodyPaintMat);
    roofRail.position.set(side * (xRoof - 0.015), yRoof - 0.005, 0.53);
    greenhouse.add(roofRail);

    // Чёрный водосточный молдинг крыши (drip rail)
    const dripRail = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 1.54), rubberMat);
    dripRail.position.set(side * (xRoof + 0.012), yRoof + 0.012, 0.53);
    greenhouse.add(dripRail);

    // Чёрный подоконный уплотнитель по линии beltline
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 1.88), rubberMat);
    beltTrim.position.set(side * (xBelt + 0.005), yBelt, 0.19);
    greenhouse.add(beltTrim);
  }

  // Выпуклая крыша с процедурной раллийной ливреей (topTex)
  const roofMain = new THREE.Mesh(new THREE.BoxGeometry(1.19, 0.036, 1.52), bodyPaintMat);
  roofMain.position.set(0, yRoof + 0.006, 0.53);
  greenhouse.add(roofMain);

  const roofDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.12, 1.44), topLiveryMat);
  roofDecal.rotation.x = -Math.PI / 2;
  roofDecal.position.set(0, yRoof + 0.026, 0.53);
  greenhouse.add(roofDecal);

  // Передняя и задняя поперечины крыши (рамки лобового и заднего стёкол)
  const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.042, 0.06), bodyPaintMat);
  frontHeader.position.set(0, yRoof - 0.002, -0.22);
  greenhouse.add(frontHeader);

  const rearHeader = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.048, 0.075), bodyPaintMat);
  rearHeader.position.set(0, yRoof - 0.004, 1.28);
  greenhouse.add(rearHeader);

  // --- ТОЧНЫЕ 3D-СТЁКЛА ПО КООРДИНАТАМ СТОЕК (гарантированно правильная ориентация!) ---
  // 1) Лобовое стекло (смотрим спереди -Z: лево=-X, право=+X)
  const wsBL = [-xBelt + 0.035, yBelt + 0.005, -0.74];
  const wsBR = [ xBelt - 0.035, yBelt + 0.005, -0.74];
  const wsTR = [ xRoof - 0.025, yRoof - 0.01,  -0.23];
  const wsTL = [-xRoof + 0.025, yRoof - 0.01,  -0.23];
  // При взгляде спереди (-Z) обход CCW: BR -> BL -> TL -> TR
  const windshield = new THREE.Mesh(buildQuadGeo(wsBR, wsBL, wsTL, wsTR), glassMat);
  greenhouse.add(windshield);

  // Гоночная солнцезащитная полоса сверху лобового стекла
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const ssBL = lerp3(wsBL, wsTL, 0.80);
  const ssBR = lerp3(wsBR, wsTR, 0.80);
  const sunStrip = new THREE.Mesh(
    buildQuadGeo(
      [ssBR[0], ssBR[1], ssBR[2] - 0.003],
      [ssBL[0], ssBL[1], ssBL[2] - 0.003],
      [wsTL[0], wsTL[1], wsTL[2] - 0.003],
      [wsTR[0], wsTR[1], wsTR[2] - 0.003]
    ),
    sunStripMat
  );
  greenhouse.add(sunStrip);

  // Дворники лобового стекла (левый и правый)
  for (const wx of [-0.36, 0.14]) {
    const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 0.014), trimBlackMat);
    wiperArm.position.set(wx + 0.16, yBelt + 0.035, -0.735);
    wiperArm.rotation.z = 0.08;
    wiperArm.rotation.y = 0.06;
    greenhouse.add(wiperArm);
  }

  // 2) Заднее стекло крышки багажника (смотрим сзади +Z: лево=-X, право=+X -> CCW: BL, BR, TR, TL)
  const rwBL = [-xBelt + 0.04, yBelt + 0.01, 1.72];
  const rwBR = [ xBelt - 0.04, yBelt + 0.01, 1.72];
  const rwTR = [ xRoof - 0.03, yRoof - 0.01, 1.28];
  const rwTL = [-xRoof + 0.03, yRoof - 0.01, 1.28];
  const rearGlass = new THREE.Mesh(buildQuadGeo(rwBL, rwBR, rwTR, rwTL), glassMat);
  greenhouse.add(rearGlass);

  // Нити обогрева заднего стекла
  const defrosterMat = new THREE.MeshBasicMaterial({ color: 0xb85c28, transparent: true, opacity: 0.45 });
  for (let i = 1; i <= 5; i++) {
    const t = i / 6;
    const pL = lerp3(rwBL, rwTL, t);
    const pR = lerp3(rwBR, rwTR, t);
    const lineMesh = new THREE.Mesh(
      new THREE.BoxGeometry((pR[0] - pL[0]) * 0.86, 0.003, 0.003),
      defrosterMat
    );
    lineMesh.position.set(0, pL[1], pL[2] + 0.004);
    greenhouse.add(lineMesh);
  }

  // Задний дворник
  const rearWiper = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.014, 0.014), trimBlackMat);
  rearWiper.position.set(-0.10, yBelt + 0.045, 1.705);
  rearWiper.rotation.z = 0.12;
  greenhouse.add(rearWiper);

  // 3) Боковые стёкла (левые и правые: переднее, заднее, форточка) + раллийные форточки Lexan
  for (const side of [-1, 1]) {
    const xB = side * (xBelt - 0.012);
    const xR = side * (xRoof - 0.012);
    const makeSidePane = (zFrontB, zBackB, zFrontR, zBackR) => {
      const p1 = [xB, yBelt + 0.005, zFrontB];
      const p2 = [xB, yBelt + 0.005, zBackB];
      const p3 = [xR, yRoof - 0.01,  zBackR];
      const p4 = [xR, yRoof - 0.01,  zFrontR];
      return new THREE.Mesh(
        side > 0 ? buildQuadGeo(p2, p1, p4, p3) : buildQuadGeo(p1, p2, p3, p4),
        glassMat
      );
    };
    // Переднее боковое окно
    greenhouse.add(makeSidePane(-0.71, 0.11, -0.21, 0.15));
    // Заднее боковое окно
    greenhouse.add(makeSidePane(0.15, 0.76, 0.19, 0.76));
    // Задняя форточка перед C-стойкой
    greenhouse.add(makeSidePane(0.78, 1.11, 0.78, 0.98));

    // Сдвижная раллийная форточка Lexan на переднем стекле
    const sliderFrame = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.14, 0.22), trimBlackMat);
    sliderFrame.position.set(side * (xBelt - 0.055), yBelt + 0.13, -0.22);
    sliderFrame.rotation.z = side * 0.31;
    greenhouse.add(sliderFrame);

    // Аэродинамическое зеркало заднего вида Group A / DTM на двойной ножке
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.78, 0.915, -0.58);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.032, 0.055), trimBlackMat);
    stalk.position.set(side * 0.035, 0.015, 0);
    mirrorGroup.add(stalk);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.088, 0.072), accentPaintMat);
    housing.position.set(side * 0.10, 0.042, 0.01);
    housing.rotation.y = side * -0.18;
    mirrorGroup.add(housing);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.068), chromeMat);
    mirrorGlass.position.set(side * 0.10, 0.042, 0.048);
    mirrorGlass.rotation.y = side * -0.18;
    mirrorGroup.add(mirrorGlass);
    greenhouse.add(mirrorGroup);
  }

  bodyGroup.add(greenhouse);

  // =========================================================================
  // 5. ПЕРЕДНЯЯ ЧАСТЬ: 4 КРУГЛЫЕ ФАРЫ, РЕШЁТКА, БАМПЕР, ИНТЕРКУЛЕР И СПЛИТТЕР
  // =========================================================================
  const frontGroup = new THREE.Group();

  // Утопленная маска решётки и фар (z = -1.94)
  const frontMask = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.25, 0.05), trimBlackMat);
  frontMask.position.set(0, 0.65, -1.94);
  frontGroup.add(frontMask);

  // Центральная сотовая решётка радиатора с тонкой хромированной рамкой
  const upperGrille = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.165, 0.045), grilleMat);
  upperGrille.position.set(0, 0.655, -1.955);
  frontGroup.add(upperGrille);

  const grilleFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.012, 0.052), chromeMat);
  grilleFrameTop.position.set(0, 0.742, -1.958);
  frontGroup.add(grilleFrameTop);
  const grilleFrameBot = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.012, 0.052), chromeMat);
  grilleFrameBot.position.set(0, 0.568, -1.958);
  frontGroup.add(grilleFrameBot);

  // Красный шильдик "HF / TURBO" на решётке
  const grillBadge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.018), accentPaintMat);
  grillBadge.position.set(0, 0.655, -1.982);
  frontGroup.add(grillBadge);

  // 4 круглые фары Group A (внешние Ø164мм, внутренние Ø138мм) с хромовыми ободками и отражателями
  const lampSpecs = [
    { x: -0.615, r: 0.082 },
    { x: -0.445, r: 0.069 },
    { x:  0.445, r: 0.069 },
    { x:  0.615, r: 0.082 }
  ];
  for (const spec of lampSpecs) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(spec.r + 0.010, spec.r + 0.014, 0.055, 22), chromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(spec.x, 0.655, -1.958);
    frontGroup.add(bezel);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(spec.r, 22), headlightLensMat);
    lens.rotation.y = Math.PI;
    lens.position.set(spec.x, 0.655, -1.987);
    frontGroup.add(lens);
  }

  // Боковые оранжевые поворотники на углах передних крыльев
  for (const side of [-1, 1]) {
    const cornerTurn = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.07), amberTurnMat);
    cornerTurn.position.set(side * 0.77, 0.65, -1.945);
    frontGroup.add(cornerTurn);
  }

  // Скульптурный передний бампер (верхняя балка + боковые клыки + ниша интеркулера)
  const bumperUpper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.11, 0.16), bodyPaintMat);
  bumperUpper.position.set(0, 0.515, -1.94);
  frontGroup.add(bumperUpper);

  // Чёрная резиновая накладка бампера
  const bumperRub = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.032, 0.17), trimBlackMat);
  bumperRub.position.set(0, 0.545, -1.95);
  frontGroup.add(bumperRub);

  // Боковые клыки переднего бампера с нишами противотуманок и воздуховодов
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.25, 0.15), bodyPaintMat);
    cheek.position.set(side * 0.64, 0.355, -1.94);
    frontGroup.add(cheek);

    // Прямоугольная противотуманка в чёрной рамке
    const fogFrame = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.088, 0.03), trimBlackMat);
    fogFrame.position.set(side * 0.58, 0.415, -2.012);
    frontGroup.add(fogFrame);

    const fogGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.064, 0.015), fogLensMat);
    fogGlass.position.set(side * 0.58, 0.415, -2.022);
    frontGroup.add(fogGlass);

    // Боковой канал охлаждения тормозов
    const brakeDuct = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.03), grilleMat);
    brakeDuct.position.set(side * 0.60, 0.31, -2.012);
    frontGroup.add(brakeDuct);
  }

  // Центральный открытый воздухозаборник с видимым алюминиевым интеркулером
  const icBacking = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.23, 0.04), linerMat);
  icBacking.position.set(0, 0.355, -1.86);
  frontGroup.add(icBacking);

  const intercoolerCore = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.165, 0.065), aluminumMat);
  intercoolerCore.position.set(0, 0.355, -1.915);
  frontGroup.add(intercoolerCore);

  // Горизонтальные рёбра интеркулера
  for (let f = 0; f < 5; f++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.008, 0.07), trimBlackMat);
    fin.position.set(0, 0.295 + f * 0.03, -1.918);
    frontGroup.add(fin);
  }
  // Литые боковые бачки и синие силиконовые патрубки интеркулера
  for (const side of [-1, 1]) {
    const endTank = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.175, 0.075), aluminumMat);
    endTank.position.set(side * 0.35, 0.355, -1.915);
    frontGroup.add(endTank);

    const coupler = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 10), siliconeBlueMat);
    coupler.rotation.z = Math.PI / 2;
    coupler.position.set(side * 0.39, 0.355, -1.915);
    frontGroup.add(coupler);
  }

  // Тонкая защитная сетка перед интеркулером
  const lowerMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.80, 0.21), grilleMat);
  lowerMesh.rotation.y = Math.PI;
  lowerMesh.position.set(0, 0.355, -1.975);
  frontGroup.add(lowerMesh);

  // Карбоновый передний сплиттер + 2 металлические тяги (splitter rods)
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.024, 0.22), carbonMat);
  frontSplitter.position.set(0, 0.225, -1.975);
  frontGroup.add(frontSplitter);

  for (const side of [-1, 1]) {
    const rod = buildStrutBetween(
      [side * 0.34, 0.235, -2.055],
      [side * 0.34, 0.475, -1.995],
      0.010, 0.010, chromeMat
    );
    frontGroup.add(rod);
  }

  // Передний раллийный номерной знак (смещённый влево, чтобы не перекрывать центр интеркулера)
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.12 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.088, 0.014), plateMat);
  frontPlate.position.set(-0.22, 0.495, -2.025);
  frontGroup.add(frontPlate);

  bodyGroup.add(frontGroup);

  // =========================================================================
  // 6. КОРМА: КРЫШКА БАГАЖНИКА, ФОНАРИ GROUP A, НИША НОМЕРА И ДИФФУЗОР
  // =========================================================================
  const rearGroup = new THREE.Group();

  // Верхняя крышка багажника под задним стеклом (z = +1.72 .. +1.93)
  const hatchLower = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.40, 0.22), bodyPaintMat);
  hatchLower.position.set(0, 0.70, 1.82);
  rearGroup.add(hatchLower);

  // Акцентная раллийная полоса через всю корму
  const rearStripe = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.055, 0.03), accentPaintMat);
  rearStripe.position.set(0, 0.84, 1.925);
  rearGroup.add(rearStripe);

  // Утопленная тёмная рама задней оптики и ниши номерного знака
  const rearPanelFrame = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 0.035), trimBlackMat);
  rearPanelFrame.position.set(0, 0.67, 1.925);
  rearGroup.add(rearPanelFrame);

  // Левый и правый многосекционные задние фонари Group A
  for (const side of [-1, 1]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.185, 0.032), trimBlackMat);
    housing.position.set(side * 0.50, 0.67, 1.938);
    rearGroup.add(housing);

    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.445, 0.165), tailLightMat);
    lens.position.set(side * 0.50, 0.67, 1.956);
    if (side < 0) lens.scale.x = -1;
    rearGroup.add(lens);
  }

  // Задний номерной знак в центральной нише + 2 фонарика подсветки
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 0.015), plateMat);
  rearPlate.position.set(0, 0.66, 1.946);
  rearGroup.add(rearPlate);

  const plateLampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(headlightsOn ? 0xfff0d0 : 0x000000),
    emissiveIntensity: headlightsOn ? 1.5 : 0.0
  });
  for (const lx of [-0.11, 0.11]) {
    const pLamp = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.014, 0.022), plateLampMat);
    pLamp.position.set(lx, 0.745, 1.945);
    rearGroup.add(pLamp);
  }

  // Скульптурный задний бампер с чёрной накладкой
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.22, 0.16), bodyPaintMat);
  rearBumper.position.set(0, 0.39, 1.90);
  rearGroup.add(rearBumper);

  const rearRub = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.035, 0.17), trimBlackMat);
  rearRub.position.set(0, 0.465, 1.91);
  rearGroup.add(rearRub);

  // Карбоновый задний диффузор с 4 вертикальными килями (strakes)
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.095, 0.14), carbonMat);
  diffuser.position.set(0, 0.255, 1.905);
  rearGroup.add(diffuser);

  for (const fx of [-0.42, -0.14, 0.14, 0.42]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.085, 0.15), trimBlackMat);
    fin.position.set(fx, 0.245, 1.915);
    rearGroup.add(fin);
  }

  bodyGroup.add(rearGroup);
  root.add(bodyGroup);

  // =========================================================================
  // 7. МОДУЛЬНАЯ СБОРКА С МОДЕЛЯМИ #1, #2, #3 И #4
  // =========================================================================
  const modulesGroup = new THREE.Group();
  modulesGroup.name = 'AttachedModules';
  const wheels = [];
  let lightPod = null;
  let aeroKit = null;
  let cabinShell = null;

  if (assembleFull) {
    // Модель #1: 4 раллийных колеса (RallyWheel)
    const wheelPreset = livery === 'nightCarbonNeon' ? 'tarmacGraphite' : 'gravelWhite';
    for (const wp of STRADA_ANCHORS.wheelPositions) {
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

    // Модель #2: 4-ламповая раллийная люстра на капоте (RallyLightPod) — чётко над поверхностью капота
    if (includeLightPod) {
      const podPreset = livery === 'nightCarbonNeon' ? 'wrcCarbon' : 'groupAHood';
      lightPod = createRallyLightPod({
        preset: podPreset,
        lightsOn: headlightsOn,
        withBeamCones: false,
        isLegacyGL
      });
      lightPod.position.set(...STRADA_ANCHORS.lightPodPos);
      lightPod.rotation.x = STRADA_ANCHORS.lightPodRotX;
      lightPod.scale.setScalar(0.92);
      modulesGroup.add(lightPod);
    }

    // Модель #3: Аэрообвес (RallyAeroKit)
    const aeroTheme =
      livery === 'alpineBlueWhite' ? 'alpineBlue' :
      livery === 'worksYellowBlue' ? 'worksYellow' :
      livery === 'nightCarbonNeon' ? 'carbonStealth' : 'stradaRed';

    aeroKit = createRallyAeroKit({ theme: aeroTheme, isLegacyGL });

    if (aeroKit.userData.parts?.hatchWing) {
      aeroKit.userData.parts.hatchWing.position.set(...STRADA_ANCHORS.hatchWingPos);
      aeroKit.userData.parts.hatchWing.scale.set(0.94, 0.94, 0.94);
    }
    if (aeroKit.userData.parts?.roofScoop) {
      aeroKit.userData.parts.roofScoop.position.set(...STRADA_ANCHORS.roofScoopPos);
      aeroKit.userData.parts.roofScoop.scale.setScalar(0.92);
    }
    if (aeroKit.userData.parts?.exhaust) {
      aeroKit.userData.parts.exhaust.position.set(...STRADA_ANCHORS.exhaustPos);
    }
    if (aeroKit.userData.parts?.antenna) {
      aeroKit.userData.parts.antenna.position.set(...STRADA_ANCHORS.antennaPos);
    }
    if (aeroKit.userData.parts?.towHook) {
      aeroKit.userData.parts.towHook.position.set(...STRADA_ANCHORS.towHookPos);
    }
    if (aeroKit.userData.parts?.hoodScoop) {
      aeroKit.userData.parts.hoodScoop.visible = false; // У Strada капот с собственными жабрами Integrale
    }
    if (aeroKit.userData.parts?.sedanWing) {
      aeroKit.userData.parts.sedanWing.visible = false;
    }

    // Расставляем 4 брызговика за колёсами
    if (aeroKit.userData.parts?.mudflap) {
      const baseFlap = aeroKit.userData.parts.mudflap;
      baseFlap.visible = false;
      for (const wp of STRADA_ANCHORS.wheelPositions) {
        const flap = baseFlap.clone();
        flap.visible = true;
        flap.position.set(wp.x + wp.side * 0.02, 0.165, wp.z + 0.375);
        modulesGroup.add(flap);
      }
    }
    modulesGroup.add(aeroKit);

    // Модель #4: Салон, видимый через прозрачные тонированные стёкла (ExteriorCabinShell)
    cabinShell = createExteriorCabinShell({
      preset: livery === 'nightCarbonNeon' ? 'carbonNeon' : 'worksRed',
      isLegacyGL
    });
    cabinShell.position.set(...STRADA_ANCHORS.cabinPos);
    cabinShell.scale.set(0.94, 0.96, 0.94);
    modulesGroup.add(cabinShell);
  }

  root.add(modulesGroup);

  // Включаем тени
  root.traverse((obj) => {
    if (obj.isMesh && obj.material !== glassMat) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // --- API управления состоянием автомобиля ---
  root.userData = {
    modelId: 'Car_StradaHatch',
    livery,
    anchors: STRADA_ANCHORS,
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
      headlightLensMat.emissive.setHex(headOn ? 0xfff3d8 : 0x000000);
      headlightLensMat.emissiveIntensity = headOn ? 2.4 : 0.0;
      fogLensMat.emissive.setHex(headOn ? 0xffb824 : 0x000000);
      fogLensMat.emissiveIntensity = headOn ? 1.8 : 0.0;
      amberTurnMat.emissive.setHex(headOn ? 0xff6a00 : 0x000000);
      amberTurnMat.emissiveIntensity = headOn ? 0.55 : 0.0;
      plateLampMat.emissive.setHex(headOn ? 0xfff0d0 : 0x000000);
      plateLampMat.emissiveIntensity = headOn ? 1.5 : 0.0;

      tailLightMat.emissiveIntensity = brakeOn ? 2.6 : (headOn ? 0.85 : 0.15);
      if (lightPod?.userData?.setLights) {
        lightPod.userData.setLights(headOn, headOn ? 1.0 : 0.0);
      }
    },
    setModulesVisible(visible) {
      modulesGroup.visible = visible;
    }
  };

  return root;
}
