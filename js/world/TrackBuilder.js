/**
 * GOLDEN HARVEST RALLY 3D — TrackBuilder.js (v30 — Golden Harvest Countryside Rally Stage)
 * Combines Golden Harvest 3D's vibrant stylized cartoon art direction (cerulean sky shader,
 * animated sunbeams, 18 fluffy outlined clouds, emerald rolling hills, golden wheat fields,
 * outlined trees/bushes/sunflowers, red farm barns, spinning windmills, hay bales, wooden fences)
 * with our ~3.2 km, 5-sector DiRT simcade rally track, camber, crests & WRC 1-6 pacenotes!
 */
import * as THREE from 'three';
import { getStageById } from '../game/StageCatalog.js';
import {
  resetGoldenHarvestAnimations,
  updateGoldenHarvestAnimations,
  createToonGradientMap,
  createGoldenHarvestSkyDome,
  createGoldenHarvestClouds,
  createMeadowGrassTexture,
  createCountryRallyRoadTextures,
  buildFarmBarn,
  buildFarmWindmill,
  buildHayBale,
  buildWoodFenceSection,
  buildContinuousRanchFence,
  buildCountrysideInstancedFoliage,
  buildRoadsideGrassTufts,
  buildHaystack,
  buildCartoonTractor,
  buildRallyBollard,
  buildFestivalFlagPole,
  buildPerchedBirdFlock,
  resetPerchedBirdFlocks,
  buildScenicMountainBackdrop,
  buildCountrysideBirds,
} from '../assets/models/GoldenHarvestWorldPack.js';
import {
  buildStartFinishArch,
  buildTurnChevron,
  buildDist100Sign,
  buildTireWall,
} from '../assets/models/CanyonCartoonPack.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash1D(i, seed) {
  const x = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

// ~3.2 km flowing 5-sector countryside rally stage (rolling hills, wheat valleys, farmyards, hairpins & crest jump!)
const COUNTRYSIDE_WAYPOINTS = [
  [0, 14.0, 0],
  [0, 15.2, -130],
  [48, 19.0, -265],
  [165, 22.8, -355],
  [310, 25.5, -390],
  [455, 24.0, -340],
  [540, 21.0, -225],
  [520, 18.5, -95],
  [425, 17.5, -20],
  [465, 19.2, 115],
  [535, 16.0, 255],
  [475, 16.0, 385],
  [345, 17.8, 445],
  [215, 20.5, 385],
  [255, 22.0, 275],
  [150, 23.8, 210],
  [55, 21.5, 310],
  [-85, 19.2, 345],
  [-210, 17.5, 265],
  [-250, 18.8, 130],
  [-195, 16.2, 10],
  [-110, 14.8, 75],
  [-32, 14.2, 95],
];

const _tmpVec = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

function buildGreenHillRibbon(samples, side, profile, seed) {
  const N = samples.length;
  const P = profile.length;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const col = new THREE.Color();

  for (let i = 0; i <= N; i++) {
    const idx = i % N;
    const s = samples[idx];
    for (let j = 0; j < P; j++) {
      const pt = profile[j];
      const n1 = (hash1D(idx * 3 + j * 17, seed) - 0.5) * 2;
      const n2 = (hash1D(idx * 7 + j * 31, seed + 13) - 0.5) * 2;
      const d = pt.dist + n1 * (pt.jitterD || 0);
      const y = pt.y + n2 * (pt.jitterY || 0);

      positions.push(
        s.point.x + s.right.x * side * d,
        s.point.y + y,
        s.point.z + s.right.z * side * d
      );

      col.setHex(pt.colorHex);
      const shade = 0.94 + hash1D(idx * 11 + j * 5, seed + 29) * 0.12;
      colors.push(
        Math.min(1, col.r * shade),
        Math.min(1, col.g * shade),
        Math.min(1, col.b * shade)
      );
      uvs.push(d * 0.08, s.dist * 0.055);
    }
  }

  for (let i = 0; i < N; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      const b = a + 1;
      const c = (i + 1) * P + j;
      const d = c + 1;
      if (side > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: createToonGradientMap(),
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function hasNoMergeAncestor(obj, stopAt) {
  let cur = obj;
  while (cur && cur !== stopAt) {
    if (cur.userData && cur.userData.noMerge) return true;
    cur = cur.parent;
  }
  return false;
}

function mergeStaticScenery(sceneryGroup, targetRoot) {
  sceneryGroup.updateMatrixWorld(true);
  const buckets = new Map();
  const keepStandalone = [];

  sceneryGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.geometry || !obj.material) return;
    if (hasNoMergeAncestor(obj, sceneryGroup) || Array.isArray(obj.material)) {
      keepStandalone.push(obj);
      return;
    }
    let arr = buckets.get(obj.material);
    if (!arr) {
      arr = [];
      buckets.set(obj.material, arr);
    }
    arr.push(obj);
  });

  for (const obj of keepStandalone) {
    if (obj.userData && obj.userData.noMerge) {
      targetRoot.attach(obj);
    } else if (hasNoMergeAncestor(obj, sceneryGroup)) {
      let piv = obj;
      while (piv.parent && piv.parent !== sceneryGroup && !(piv.userData && piv.userData.noMerge)) {
        piv = piv.parent;
      }
      if (piv.parent !== targetRoot) targetRoot.attach(piv);
    } else {
      targetRoot.attach(obj);
    }
  }

  for (const [mat, meshes] of buckets.entries()) {
    const posChunks = [];
    const normChunks = [];
    const uvChunks = [];
    let totalVerts = 0;

    for (const m of meshes) {
      const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      src.applyMatrix4(m.matrixWorld);
      if (!src.attributes.normal) src.computeVertexNormals();
      const posAttr = src.attributes.position;
      if (!posAttr || posAttr.count === 0) { src.dispose(); continue; }
      const count = posAttr.count;
      posChunks.push(new Float32Array(posAttr.array.buffer, posAttr.array.byteOffset, count * 3));
      const normAttr = src.attributes.normal;
      normChunks.push(new Float32Array(normAttr.array.buffer, normAttr.array.byteOffset, count * 3));
      const uvAttr = src.attributes.uv;
      if (uvAttr) {
        uvChunks.push(new Float32Array(uvAttr.array.buffer, uvAttr.array.byteOffset, count * 2));
      } else {
        uvChunks.push(new Float32Array(count * 2));
      }
      totalVerts += count;
      src.dispose();
    }

    if (totalVerts === 0) continue;
    const mergedPos = new Float32Array(totalVerts * 3);
    const mergedNorm = new Float32Array(totalVerts * 3);
    const mergedUv = new Float32Array(totalVerts * 2);
    let off3 = 0, off2 = 0;
    for (let i = 0; i < posChunks.length; i++) {
      mergedPos.set(posChunks[i], off3);
      mergedNorm.set(normChunks[i], off3);
      mergedUv.set(uvChunks[i], off2);
      off3 += posChunks[i].length;
      off2 += uvChunks[i].length;
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    mergedGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
    mergedGeo.computeBoundingSphere();

    const batchMesh = new THREE.Mesh(mergedGeo, mat);
    const isInkOutline = mat.side === THREE.BackSide;
    batchMesh.castShadow = !isInkOutline;
    batchMesh.receiveShadow = !isInkOutline;
    targetRoot.add(batchMesh);
  }
}

export function buildRallyTrack(stageId = 'canyon', options = {}) {
  const stage = getStageById(stageId);
  const rng = mulberry32(303);
  resetGoldenHarvestAnimations();

  const root = new THREE.Group();
  root.name = `Track_GoldenHarvest_${stage.id}`;

  // 1. Exact Golden Harvest 3D Cartoon Sky Dome (GLSL Sun + Animated Sunbeams!) & 18 Fluffy Outlined Clouds!
  const skyDome = createGoldenHarvestSkyDome();
  root.add(skyDome);
  const cloudsGroup = createGoldenHarvestClouds();
  root.add(cloudsGroup);

  const rawPts = COUNTRYSIDE_WAYPOINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(rawPts, true, 'catmullrom', 0.5);

  const SAMPLE_COUNT = 520;
  const roadHalfW = stage.trackWidth * 0.5;
  const shoulderW = 2.1;
  const wallLimit = roadHalfW + shoulderW - 0.55;

  const samples = [];
  const spacedPoints = curve.getSpacedPoints(SAMPLE_COUNT);
  // Add organic DiRT Rally rolling crests, dips & gentle jump humps along fast sections (keep start/finish smooth!)
  for (let i = 0; i < spacedPoints.length; i++) {
    const prog = i / SAMPLE_COUNT;
    const startQuiet = Math.min(1.0, Math.min(i, SAMPLE_COUNT - i) / 24.0);
    const crestWave =
      Math.sin(prog * Math.PI * 18.0) * 0.72 +
      Math.sin(prog * Math.PI * 34.0 + 1.1) * 0.36 +
      Math.max(0.0, Math.sin(prog * Math.PI * 10.0 - 0.6)) * 0.85;
    spacedPoints[i].y += crestWave * startQuiet;
  }
  let totalLength = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = spacedPoints[i];
    const pNext = spacedPoints[(i + 1) % SAMPLE_COUNT];
    const pPrev = spacedPoints[(i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const tan = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const right = new THREE.Vector3().crossVectors(tan, _up).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tan).normalize();

    const tNext = new THREE.Vector3().subVectors(spacedPoints[(i + 4) % SAMPLE_COUNT], p).normalize();
    const tPrev = new THREE.Vector3().subVectors(p, spacedPoints[(i - 4 + SAMPLE_COUNT) % SAMPLE_COUNT]).normalize();
    const crossY = tPrev.z * tNext.x - tPrev.x * tNext.z;

    if (i > 0) totalLength += p.distanceTo(spacedPoints[i - 1]);
    samples.push({
      index: i,
      point: p.clone(),
      tangent: tan,
      right,
      normal,
      curvature: crossY,
      dist: totalLength,
      progress: i / SAMPLE_COUNT,
    });
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = samples[i];
    const sAhead = samples[(i + 5) % SAMPLE_COUNT];
    const sBehind = samples[(i - 5 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const crossY = sBehind.tangent.z * sAhead.tangent.x - sBehind.tangent.x * sAhead.tangent.z;
    // Stronger DiRT-style superelevation banking (~5.5 deg) in sweeping turns + occasional subtle off-camber twist
    const rawCamber = THREE.MathUtils.clamp(crossY * 0.24, -0.096, 0.096);
    s.camberAngle = rawCamber * (Math.sin(s.progress * Math.PI * 12) > -0.50 ? 1.0 : -0.45);
  }

  // 2. Country Dirt Rally Road & Lush Grassy Shoulders
  const roadPositions = [];
  const roadNormals = [];
  const roadUvs = [];
  const roadIndices = [];
  const shoulderPositions = [];
  const shoulderNormals = [];
  const shoulderUvs = [];
  const shoulderIndices = [];

  // Shared DiRT-style sculpted 13m cross-section profile (center crown, recessed compacted twin ruts, raised outer gravel berm!)
  function evalRoadCrossProfileY(absNorm) {
    // absNorm: 0.0 = center, 0.36 = compacted tire rut, 0.84 = loose outer gravel berm, 1.0+ = wavy meadow feather
    const crown = 0.032 * Math.exp(-Math.pow(absNorm / 0.24, 2));
    const rutGroove = -0.056 * Math.exp(-Math.pow((absNorm - 0.36) / 0.14, 2));
    const outerBerm = 0.072 * Math.exp(-Math.pow((absNorm - 0.84) / 0.13, 2));
    const featherDrop = absNorm > 0.94 ? -0.055 * Math.min(1.0, (absNorm - 0.94) / 0.18) : 0.0;
    return crown + rutGroove + outerBerm + featherDrop;
  }
  function evalRoadRutFactor(absNorm) {
    // 1.0 right inside the compacted twin wheel-rut racing grooves (|lat|/roadHalfW ~ 0.36)
    return Math.exp(-Math.pow((absNorm - 0.36) / 0.16, 2));
  }

  const ROAD_COLS = 9;
  const colFracs = [-1.0, -0.82, -0.60, -0.34, 0.0, 0.34, 0.60, 0.82, 1.0];
  const vScale = 0.068;
  const _bankNorm = new THREE.Vector3();
  const _colPt = new THREE.Vector3();
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const s = samples[i % SAMPLE_COUNT];
    const vCoord = (i === SAMPLE_COUNT ? totalLength + 5 : s.dist) * vScale;
    const sinC = Math.sin(s.camberAngle);
    const visualHalfW = roadHalfW + 0.85;
    _bankNorm.copy(s.normal).addScaledVector(s.right, -sinC).normalize();

    for (let cIdx = 0; cIdx < ROAD_COLS; cIdx++) {
      const f = colFracs[cIdx]; // -1..+1 across visualHalfW
      const latM = f * visualHalfW;
      const absNorm = Math.abs(latM) / roadHalfW;
      const profY = evalRoadCrossProfileY(absNorm);
      const bankY = latM * sinC;
      _colPt.copy(s.point).addScaledVector(s.right, latM);
      roadPositions.push(_colPt.x, _colPt.y + 0.025 + profY + bankY, _colPt.z);
      // Tilt normal subtly according to local cross-section slope so sunlight catches the ruts & outer berms!
      const dProf = (evalRoadCrossProfileY(Math.abs((latM + 0.12) / roadHalfW)) - evalRoadCrossProfileY(Math.abs((latM - 0.12) / roadHalfW))) / 0.24;
      const nx = _bankNorm.x - s.right.x * dProf * 0.85;
      const ny = _bankNorm.y;
      const nz = _bankNorm.z - s.right.z * dProf * 0.85;
      const nl = Math.hypot(nx, ny, nz) || 1;
      roadNormals.push(nx / nl, ny / nl, nz / nl);
      roadUvs.push((f + 1.0) * 0.5, vCoord);
    }

    const shHalf = roadHalfW + shoulderW + 1.4;
    const shBankY = shHalf * sinC * 0.78;
    const sl = s.point.clone().addScaledVector(s.right, -shHalf);
    const sr = s.point.clone().addScaledVector(s.right, shHalf);
    shoulderPositions.push(sl.x, sl.y - 0.022 - shBankY, sl.z, sr.x, sr.y - 0.022 + shBankY, sr.z);
    shoulderNormals.push(_bankNorm.x, _bankNorm.y, _bankNorm.z, _bankNorm.x, _bankNorm.y, _bankNorm.z);
    shoulderUvs.push(0, vCoord * 0.35, 1.8, vCoord * 0.35);

    if (i < SAMPLE_COUNT) {
      const rowA = i * ROAD_COLS;
      const rowB = (i + 1) * ROAD_COLS;
      for (let cIdx = 0; cIdx < ROAD_COLS - 1; cIdx++) {
        const a = rowA + cIdx, b = a + 1, c = rowB + cIdx, d = c + 1;
        roadIndices.push(a, b, c, b, d, c);
      }
      const sa = i * 2, sb = sa + 1, sc = sa + 2, sd = sa + 3;
      shoulderIndices.push(sa, sb, sc, sb, sd, sc);
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setIndex(roadIndices);

  const shoulderGeo = new THREE.BufferGeometry();
  shoulderGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPositions, 3));
  shoulderGeo.setAttribute('normal', new THREE.Float32BufferAttribute(shoulderNormals, 3));
  shoulderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUvs, 2));
  shoulderGeo.setIndex(shoulderIndices);

  const roadTex = createCountryRallyRoadTextures(1024);
  const grassTex = createMeadowGrassTexture(1024);

  const toonGrad = createToonGradientMap();
  const roadMat = new THREE.MeshToonMaterial({
    map: roadTex.map,
    gradientMap: toonGrad,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const shoulderMat = new THREE.MeshToonMaterial({
    map: grassTex,
    color: 0xffffff,
    gradientMap: toonGrad,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.renderOrder = 1;
  root.add(roadMesh);

  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  root.add(shoulderMesh);

  // Lush Emerald Rolling Countryside Valley Floor
  const meadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(2600, 2600),
    new THREE.MeshToonMaterial({ map: grassTex, gradientMap: toonGrad })
  );
  meadowFloor.rotation.x = -Math.PI / 2;
  meadowFloor.position.set(160, 0.5, 40);
  meadowFloor.receiveShadow = true;
  root.add(meadowFloor);

  // Soft Rolling Emerald-Green Countryside Hills — flush shoulder so car NEVER clips under green terrain!
  const edge = roadHalfW + shoulderW;
  root.add(buildGreenHillRibbon(samples, -1, [
    { dist: edge - 0.15, y: -0.10, colorHex: 0x5bb342, jitterD: 0.10, jitterY: 0.02 },
    { dist: edge + 3.2,  y: -0.04, colorHex: 0x5ab340, jitterD: 0.35, jitterY: 0.06 },
    { dist: edge + 10.5, y: 1.85,  colorHex: 0x6ac44a, jitterD: 0.85, jitterY: 0.55 },
    { dist: edge + 20.0, y: 4.40,  colorHex: 0x4fa339, jitterD: 1.40, jitterY: 1.05 },
    { dist: edge + 34.0, y: -12.0, colorHex: 0x459132, jitterD: 1.80, jitterY: 0.90 },
  ], 17));

  root.add(buildGreenHillRibbon(samples, 1, [
    { dist: edge - 0.15, y: -0.10, colorHex: 0x5bb342, jitterD: 0.10, jitterY: 0.02 },
    { dist: edge + 3.6,  y: -0.05, colorHex: 0x62ba44, jitterD: 0.35, jitterY: 0.06 },
    { dist: edge + 11.5, y: -1.65, colorHex: 0x56ad3c, jitterD: 0.95, jitterY: 0.55 },
    { dist: edge + 25.0, y: -13.5, colorHex: 0x489634, jitterD: 1.50, jitterY: 0.95 },
  ], 31));

  function isClearOfRoad(x, z, minClearance) {
    const minSq = minClearance * minClearance;
    for (let j = 0; j < SAMPLE_COUNT; j += 4) {
      const sp = samples[j].point;
      const dx = x - sp.x;
      const dz = z - sp.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  }

  const sceneryGroup = new THREE.Group();

  // 3. Start/Finish Rally Arch + Golden Harvest Red Barns & Spinning Windmills!
  const s0 = samples[0];
  const startArch = buildStartFinishArch(stage.trackWidth + 2.8);
  startArch.position.copy(s0.point);
  startArch.rotation.y = Math.atan2(s0.tangent.x, s0.tangent.z);
  sceneryGroup.add(startArch);
  const flagColors = [0xef4444, 0xfacc15, 0x3b82f6, 0x22c55e];
  for (let f = 0; f < 4; f++) {
    const sf = samples[(f * 4 + 2) % SAMPLE_COUNT];
    for (const side of [-1, 1]) {
      const fPos = sf.point.clone().addScaledVector(sf.right, side * (roadHalfW + 2.3));
      const fp = buildFestivalFlagPole(flagColors[(f + (side > 0 ? 1 : 0)) % flagColors.length], fPos);
      fp.position.copy(fPos);
      fp.rotation.y = Math.atan2(sf.tangent.x, sf.tangent.z) + (side > 0 ? Math.PI : 0);
      sceneryGroup.add(fp);
    }
  }

  // Reactive Rally Flags along key corners & crests + 14 Fence-Perched Bird Flocks!
  for (let k = 0; k < 14; k++) {
    const idx = Math.floor(((k + 0.5) / 14) * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    const side = (k % 2 === 0) ? 1 : -1;
    // Perched countryside bird flock on honey-oak fence rail
    const bOrigin = s.point.clone().addScaledVector(s.right, side * (roadHalfW + 1.85));
    sceneryGroup.add(buildPerchedBirdFlock(bOrigin, side, 3 + (k % 2)));
    // Fluttering rally pennant flag at every second corner/crest
    if (k % 2 === 0) {
      const fpPos = s.point.clone().addScaledVector(s.right, -side * (roadHalfW + 2.2));
      const fp2 = buildFestivalFlagPole(flagColors[k % flagColors.length], fpPos);
      fp2.position.copy(fpPos);
      fp2.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      sceneryGroup.add(fp2);
    }
  }

  // Place 5 Iconic Spinning Farm Windmills & 6 Classic Red Barns overlooking the fields!
  [18, 108, 215, 335, 445].forEach((idx, k) => {
    const s = samples[idx % SAMPLE_COUNT];
    const side = k % 2 === 0 ? -1 : 1;
    const wx = s.point.x + s.right.x * side * (edge + 14.5);
    const wz = s.point.z + s.right.z * side * (edge + 14.5);
    if (isClearOfRoad(wx, wz, roadHalfW + 10)) {
      const mill = buildFarmWindmill(1.15 + (k % 2) * 0.2);
      mill.position.set(wx, s.point.y + (side < 0 ? 1.8 : -0.6), wz);
      mill.rotation.y = Math.atan2(-s.right.x * side, -s.right.z * side);
      sceneryGroup.add(mill);
    }
  });

  [10, 78, 175, 278, 388, 476].forEach((idx, k) => {
    const s = samples[idx % SAMPLE_COUNT];
    const side = k % 2 === 0 ? 1 : -1;
    const bx = s.point.x + s.right.x * side * (edge + 12.5);
    const bz = s.point.z + s.right.z * side * (edge + 12.5);
    if (isClearOfRoad(bx, bz, roadHalfW + 9)) {
      const barn = buildFarmBarn(1.0 + (k % 2) * 0.15);
      barn.position.set(bx, s.point.y + (side < 0 ? 1.4 : -0.4), bz);
      barn.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      sceneryGroup.add(barn);
      // Park a charming Golden Harvest green tractor right next to the farmyard!
      const tx = bx - s.tangent.x * 7.2;
      const tz = bz - s.tangent.z * 7.2;
      if (isClearOfRoad(tx, tz, roadHalfW + 4.5)) {
        const tr = buildCartoonTractor(0.95);
        tr.position.set(tx, s.point.y + (side < 0 ? 1.0 : -0.2), tz);
        tr.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + 0.65 * side;
        sceneryGroup.add(tr);
      }
    }
  });

  // 4. Corner Rally Chevrons, 100m Boards, Rustic Wooden Farm Fences & Golden Hay Bales!
  for (let i = 10; i < SAMPLE_COUNT - 6; i += 6) {
    const s = samples[i];
    const absCurv = Math.abs(s.curvature);
    if (absCurv > 0.15) {
      const outSide = s.curvature > 0 ? -1 : 1;
      const faceYaw = Math.atan2(-s.tangent.x, -s.tangent.z);

      const chevron = buildTurnChevron(s.curvature > 0 ? 'right' : 'left');
      chevron.position.copy(s.point).addScaledVector(s.right, outSide * (roadHalfW + 1.4));
      chevron.rotation.y = faceYaw;
      sceneryGroup.add(chevron);

      if (absCurv > 0.24) {
        if (i % 12 === 0) {
          const tireWall = buildTireWall();
          tireWall.position.copy(s.point).addScaledVector(s.right, outSide * (roadHalfW + 1.65));
          tireWall.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + (outSide > 0 ? -Math.PI / 2 : Math.PI / 2);
          sceneryGroup.add(tireWall);
        }

        if (i % 18 === 0) {
          const sPre = samples[(i - 10 + SAMPLE_COUNT) % SAMPLE_COUNT];
          const d100 = buildDist100Sign();
          d100.position.copy(sPre.point).addScaledVector(sPre.right, outSide * (roadHalfW + 1.45));
          d100.rotation.y = Math.atan2(-sPre.tangent.x, -sPre.tangent.z);
          sceneryGroup.add(d100);
        }
      }
    }

    // Crisp Red-White Cartoon Rally Corner Bollards on bends!
    if (absCurv > 0.075 && absCurv <= 0.16) {
      const outSide = s.curvature > 0 ? -1 : 1;
      const bol = buildRallyBollard();
      bol.position.copy(s.point).addScaledVector(s.right, outSide * (roadHalfW + 1.05));
      sceneryGroup.add(bol);
    }

    // Golden Rolled Hay Bales & Conical Haystacks scattered along both meadows!
    if (i % 12 === 0) {
      const side = (i % 24 === 0) ? -1 : 1;
      const hx = s.point.x + s.right.x * side * (edge + 2.4 + rng() * 5.2);
      const hz = s.point.z + s.right.z * side * (edge + 2.4 + rng() * 5.2);
      if (isClearOfRoad(hx, hz, roadHalfW + 3.0)) {
        const prop = (i % 24 === 0) ? buildHaystack(0.92 + rng() * 0.28) : buildHayBale(0.95 + rng() * 0.25);
        prop.position.set(hx, s.point.y + (side < 0 ? 0.42 : 0.05), hz);
        prop.rotation.y = rng() * Math.PI * 2;
        sceneryGroup.add(prop);
      }
    }
  }

  // 4b. Long Continuous Curved Honey-Oak Ranch Fences following the road spline (~3.1m post spacing!)
  const fenceRuns = [
    { start: 8,   end: 34,  side: -1 },
    { start: 12,  end: 42,  side:  1 },
    { start: 54,  end: 84,  side: -1 },
    { start: 66,  end: 96,  side:  1 },
    { start: 112, end: 146, side: -1 },
    { start: 122, end: 158, side:  1 },
    { start: 174, end: 210, side: -1 },
    { start: 186, end: 222, side:  1 },
    { start: 238, end: 274, side: -1 },
    { start: 252, end: 290, side:  1 },
    { start: 306, end: 342, side: -1 },
    { start: 320, end: 358, side:  1 },
    { start: 374, end: 412, side: -1 },
    { start: 392, end: 432, side:  1 },
    { start: 446, end: 484, side: -1 },
    { start: 458, end: 494, side:  1 },
  ];
  const fenceOffset = roadHalfW + 1.85;
  for (const run of fenceRuns) {
    let segPts = [];
    const flushSeg = () => {
      if (segPts.length >= 2) {
        sceneryGroup.add(buildContinuousRanchFence(segPts));
      }
      segPts = [];
    };
    for (let idx = run.start; idx < Math.min(run.end, SAMPLE_COUNT - 2); idx++) {
      const sA = samples[idx];
      const sB = samples[(idx + 1) % SAMPLE_COUNT];
      // Subdivide each ~6m sample interval into 2 steps (~3.1m post spacing)
      for (let sub = 0; sub < 2; sub++) {
        const f = sub * 0.5;
        const px = sA.point.x + (sB.point.x - sA.point.x) * f;
        const py = sA.point.y + (sB.point.y - sA.point.y) * f;
        const pz = sA.point.z + (sB.point.z - sA.point.z) * f;
        const rx = sA.right.x + (sB.right.x - sA.right.x) * f;
        const rz = sA.right.z + (sB.right.z - sA.right.z) * f;
        const rLen = Math.hypot(rx, rz) || 1;
        const fx = px + (rx / rLen) * run.side * fenceOffset;
        const fz = pz + (rz / rLen) * run.side * fenceOffset;
        if (isClearOfRoad(fx, fz, roadHalfW + 1.45)) {
          segPts.push({ x: fx, y: py - 0.04, z: fz });
        } else {
          flushSeg();
        }
      }
    }
    flushSeg();
  }

  // 5. Instanced Outlined Cartoon Trees, Bushes, Tall Sunflowers & Golden Wheat Fields!
  const treeSpots = [];
  const bushSpots = [];
  const sunflowerSpots = [];
  const wheatSpots = [];

  for (let i = 4; i < SAMPLE_COUNT; i += 2) {
    const s = samples[i];
    // Outlined puffy cartoon trees along hill crests & roadside groves
    if (i % 4 === 0) {
      for (const side of [-1, 1]) {
        const dist = edge + 6.5 + rng() * 18.0;
        const tx = s.point.x + s.right.x * side * dist;
        const tz = s.point.z + s.right.z * side * dist;
        if (isClearOfRoad(tx, tz, roadHalfW + 5.5)) {
          const ty = s.point.y + (side < 0 ? Math.min(3.5, (dist - edge) * 0.22) : -Math.min(2.2, (dist - edge) * 0.12));
          treeSpots.push({ x: tx, y: ty, z: tz, s: 0.95 + rng() * 0.55, rot: rng() * Math.PI * 2 });
        }
      }
    }
    // Outlined bushes hugging both shoulders
    if (i % 3 === 0) {
      const side = (i % 6 === 0) ? 1 : -1;
      const bDist = edge + 1.4 + rng() * 3.8;
      const bx = s.point.x + s.right.x * side * bDist;
      const bz = s.point.z + s.right.z * side * bDist;
      if (isClearOfRoad(bx, bz, roadHalfW + 2.2)) {
        bushSpots.push({ x: bx, y: s.point.y + (side < 0 ? 0.25 : 0.0), z: bz, s: 0.8 + rng() * 0.45 });
      }
    }
    // Cheerful tall golden sunflowers clustering along both farm lanes!
    if (i % 2 === 0) {
      const side = (i % 4 === 0) ? -1 : 1;
      const sfDist = edge + 0.5 + rng() * 2.4;
      const sx = s.point.x + s.right.x * side * sfDist;
      const sz = s.point.z + s.right.z * side * sfDist;
      if (isClearOfRoad(sx, sz, roadHalfW + 1.6)) {
        sunflowerSpots.push({ x: sx, y: s.point.y + 0.05, z: sz, s: 0.85 + rng() * 0.38, rot: rng() * Math.PI * 2 });
      }
    }
    // Lush Dense Golden Wheat Field Bays hugging BOTH sides of the country rally road (zero bare hills!)
    if (i % 2 === 0 && wheatSpots.length < 3200) {
      const sides = (Math.floor(i / 18) % 3 === 0) ? [-1, 1] : [(Math.floor(i / 18) % 2 === 0) ? 1 : -1];
      for (const side of sides) {
        const count = sides.length === 2 ? 7 : 12;
        for (let w = 0; w < count; w++) {
          const wd = edge + 0.65 + rng() * 11.0;
          const wx = s.point.x + s.right.x * side * wd + (rng() - 0.5) * 4.2;
          const wz = s.point.z + s.right.z * side * wd + (rng() - 0.5) * 4.2;
          if (isClearOfRoad(wx, wz, roadHalfW + 2.1)) {
            const wy = s.point.y + (side < 0 ? Math.min(2.2, (wd - edge) * 0.17) : -Math.min(1.1, (wd - edge) * 0.08));
            wheatSpots.push({ x: wx, y: wy, z: wz, s: 0.92 + rng() * 0.42, rot: rng() * Math.PI * 2 });
          }
        }
      }
    }
  }

  // Compute exact Track Bounding Center & Max Radius so NO mountain or backdrop prop EVER touches the road!
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = samples[i].point;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }
  const trackCx = (minX + maxX) * 0.5;
  const trackCz = (minZ + maxZ) * 0.5;
  let maxTrackR = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = samples[i].point;
    const r = Math.hypot(p.x - trackCx, p.z - trackCz);
    if (r > maxTrackR) maxTrackR = r;
  }

  root.add(buildScenicMountainBackdrop(trackCx, trackCz, maxTrackR + 65));
  root.add(buildCountrysideBirds(trackCx, trackCz));

  // 6 Iconic Hilltop Horizon Windmills strictly outside the track loop!
  for (let hm = 0; hm < 6; hm++) {
    const ang = (hm / 6) * Math.PI * 2 + 0.35;
    const rad = maxTrackR + 115 + (hm % 2) * 32;
    const mx = trackCx + Math.cos(ang) * rad;
    const mz = trackCz + Math.sin(ang) * rad;
    const hillMill = buildFarmWindmill(2.6);
    hillMill.position.set(mx, 16 + (hm % 2) * 6, mz);
    hillMill.rotation.y = ang + Math.PI;
    sceneryGroup.add(hillMill);
  }

  // 3D Cartoon Grass Tufts breaking up the straight road-to-meadow border!
  const grassTuftSpots = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const dist = roadHalfW + 0.65 + rng() * 1.45;
      grassTuftSpots.push({
        x: s.point.x + s.right.x * side * dist,
        y: s.point.y - 0.02,
        z: s.point.z + s.right.z * side * dist,
        s: 1.15 + rng() * 0.65,
        rot: rng() * Math.PI * 2,
      });
    }
  }
  root.add(buildRoadsideGrassTufts(grassTuftSpots));

  const foliageGroup = buildCountrysideInstancedFoliage(treeSpots, bushSpots, sunflowerSpots, wheatSpots);
  root.add(foliageGroup);

  mergeStaticScenery(sceneryGroup, root);

  const queryOut = {
    point: new THREE.Vector3(),
    tangent: new THREE.Vector3(),
    right: new THREE.Vector3(),
    normal: new THREE.Vector3(),
    lateralOffset: 0,
    absLateral: 0,
    offRoad: false,
    wallLimit,
    roadHalfW,
    sampleIdx: 0,
    progress: 0,
    surfaceHeight: 0,
    slopePitch: 0,
  };

  function sampleNearest(worldPos, hintIdx = -1) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    if (hintIdx >= 0 && hintIdx < SAMPLE_COUNT) {
      for (let off = -20; off <= 20; off++) {
        const idx = (hintIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const sp = samples[idx].point;
        const dx = worldPos.x - sp.x;
        const dz = worldPos.z - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = idx; }
      }
    }
    if (bestDistSq > 900) {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const sp = samples[i].point;
        const dx = worldPos.x - sp.x;
        const dz = worldPos.z - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = i; }
      }
    }
    const s = samples[bestIdx];
    const sNext = samples[(bestIdx + 1) % SAMPLE_COUNT];
    const sPrev = samples[(bestIdx - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    _tmpVec.subVectors(worldPos, s.point);
    const lat = _tmpVec.dot(s.right);
    const along = _tmpVec.dot(s.tangent);

    let interpY = s.point.y;
    let slopePitch = 0;
    if (along >= 0) {
      const segLen = Math.max(0.1, s.point.distanceTo(sNext.point));
      const frac = THREE.MathUtils.clamp(along / segLen, 0, 1);
      interpY = THREE.MathUtils.lerp(s.point.y, sNext.point.y, frac);
      slopePitch = Math.atan2(sNext.point.y - s.point.y, segLen);
    } else {
      const segLen = Math.max(0.1, s.point.distanceTo(sPrev.point));
      const frac = THREE.MathUtils.clamp(-along / segLen, 0, 1);
      interpY = THREE.MathUtils.lerp(s.point.y, sPrev.point.y, frac);
      slopePitch = Math.atan2(s.point.y - sPrev.point.y, segLen);
    }

    queryOut.point.copy(s.point);
    queryOut.point.y = interpY;
    queryOut.tangent.copy(s.tangent);
    queryOut.right.copy(s.right);
    queryOut.normal.copy(s.normal);
    queryOut.lateralOffset = lat;
    queryOut.absLateral = Math.abs(lat);
    queryOut.offRoad = queryOut.absLateral > roadHalfW;
    queryOut.sampleIdx = bestIdx;
    queryOut.progress = s.progress;
    queryOut.surfaceHeight = interpY + 0.03;
    queryOut.slopePitch = slopePitch;
    return queryOut;
  }

  function sampleWheelGround(wx, wz, hintIdx = -1, bumpScale = 1.0, out = {}) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    if (hintIdx >= 0 && hintIdx < SAMPLE_COUNT) {
      for (let off = -16; off <= 16; off++) {
        const idx = (hintIdx + off + SAMPLE_COUNT) % SAMPLE_COUNT;
        const sp = samples[idx].point;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = idx; }
      }
    }
    if (bestDistSq > 900) {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const sp = samples[i].point;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = i; }
      }
    }
    const s = samples[bestIdx];
    const sNext = samples[(bestIdx + 1) % SAMPLE_COUNT];
    const sPrev = samples[(bestIdx - 1 + SAMPLE_COUNT) % SAMPLE_COUNT];
    const rx = wx - s.point.x;
    const rz = wz - s.point.z;
    const lat = rx * s.right.x + rz * s.right.z;
    const along = rx * s.tangent.x + rz * s.tangent.z;
    let interpY = s.point.y;
    if (along >= 0) {
      const segLen = Math.max(0.1, s.point.distanceTo(sNext.point));
      interpY = THREE.MathUtils.lerp(s.point.y, sNext.point.y, THREE.MathUtils.clamp(along / segLen, 0, 1));
    } else {
      const segLen = Math.max(0.1, s.point.distanceTo(sPrev.point));
      interpY = THREE.MathUtils.lerp(s.point.y, sPrev.point.y, THREE.MathUtils.clamp(-along / segLen, 0, 1));
    }

    const camberAngle = along >= 0
      ? THREE.MathUtils.lerp(s.camberAngle, sNext.camberAngle, THREE.MathUtils.clamp(along / Math.max(0.1, s.point.distanceTo(sNext.point)), 0, 1))
      : THREE.MathUtils.lerp(s.camberAngle, sPrev.camberAngle, THREE.MathUtils.clamp(-along / Math.max(0.1, s.point.distanceTo(sPrev.point)), 0, 1));

    const absLat = Math.abs(lat);
    const absNorm = absLat / Math.max(roadHalfW, 1);
    const offRoad = absLat > roadHalfW;
    const edgeFactor = THREE.MathUtils.clamp((absNorm - 0.68) / 0.36, 0, 1);
    const rutFactor = offRoad ? 0.0 : evalRoadRutFactor(absNorm);
    const profileY = offRoad ? -0.028 : evalRoadCrossProfileY(absNorm);
    const bankOffsetY = lat * Math.sin(camberAngle);
    const baseAmp = offRoad ? 0.085 : (0.026 + edgeFactor * 0.032 - rutFactor * 0.008) * bumpScale;
    const bump =
      (Math.sin(wx * 0.42 + wz * 0.37) * 0.55 +
        Math.cos(wx * 0.95 - wz * 0.82) * 0.30 +
        Math.sin(wx * 1.65 + wz * 1.48) * 0.15) * baseAmp;

    out.height = interpY + 0.025 + profileY + bankOffsetY + bump;
    out.offRoad = offRoad;
    out.edgeFactor = edgeFactor;
    out.rutFactor = rutFactor;
    out.camberAngle = camberAngle;
    return out;
  }

  function sampleGroundHeight(wx, wz, hintIdx = -1, bumpScale = 1.0) {
    return sampleWheelGround(wx, wz, hintIdx, bumpScale, {}).height;
  }

  function getUpcomingPacenote(sampleIdx) {
    const stepM = totalLength / SAMPLE_COUNT;
    const minSteps = Math.max(4, Math.round(24 / stepM));
    const maxSteps = Math.max(12, Math.round(115 / stepM));

    let peakAngle = 0;
    let peakOffset = minSteps;
    let peakSign = 0;
    let crestFound = false;

    for (let off = minSteps; off <= maxSteps; off += 2) {
      const i0 = (sampleIdx + off) % SAMPLE_COUNT;
      const i2 = (sampleIdx + off + 8) % SAMPLE_COUNT;
      const t0 = samples[i0].tangent;
      const t2 = samples[i2].tangent;

      const crossY = t0.z * t2.x - t0.x * t2.z;
      const dotXZ = t0.x * t2.x + t0.z * t2.z;
      const ang = Math.abs(Math.atan2(crossY, dotXZ));
      if (ang > peakAngle) {
        peakAngle = ang;
        peakOffset = off;
        peakSign = crossY >= 0 ? -1 : 1;
      }
      if (!crestFound && off < maxSteps * 0.7) {
        if (t0.y > 0.035 && t2.y < -0.015) crestFound = true;
      }
    }

    const deg = THREE.MathUtils.radToDeg(peakAngle);
    const distM = Math.max(10, Math.round((peakOffset * stepM) / 10) * 10);

    let grade = 6;
    let isHairpin = false;
    if (deg >= 74) { grade = 1; isHairpin = true; }
    else if (deg >= 60) grade = 1;
    else if (deg >= 46) grade = 2;
    else if (deg >= 33) grade = 3;
    else if (deg >= 22) grade = 4;
    else if (deg >= 13) grade = 5;

    return {
      grade,
      isHairpin,
      isCrest: crestFound,
      dir: deg >= 10 ? peakSign : 0,
      distM,
    };
  }

  return {
    root,
    skyDome,
    stage,
    samples,
    totalLength,
    roadHalfW,
    wallLimit,
    sampleNearest,
    sampleGroundHeight,
    sampleWheelGround,
    getUpcomingPacenote,
    getSpawnTransform() {
      const sp = samples[0];
      return {
        position: sp.point.clone().add(new THREE.Vector3(0, 0.04, 0)),
        yaw: Math.atan2(sp.tangent.x, sp.tangent.z) + Math.PI,
      };
    },
    setSunsetMode(isSunset) {
      const u = skyDome.userData?.uniforms;
      if (u) {
        if (isSunset) {
          u.uZenith.value.set('#2b1847');
          u.uMidSky.value.set('#9e4058');
          u.uHorizon.value.set('#ff9b4a');
          u.uSunColor.value.set('#ffd27a');
          u.uSunDir.value.set(0.55, 0.24, 0.45).normalize();
        } else {
          u.uZenith.value.set('#1d86ec');
          u.uMidSky.value.set('#63c5ff');
          u.uHorizon.value.set('#fff2c9');
          u.uSunColor.value.set('#fff9d6');
          u.uSunDir.value.set(0.48, 0.62, -0.52).normalize();
        }
      }
      if (cloudsGroup?.userData?.cloudMat) {
        cloudsGroup.userData.cloudMat.color.setHex(isSunset ? 0xffcaa6 : 0xffffff);
      }
    },
    sunflowerSpots,
    resetReactiveWorld() {
      resetPerchedBirdFlocks();
    },
    update(timeSec, playerPos, playerVel = null, backfirePop = false) {
      if (playerPos) {
        skyDome.position.set(playerPos.x, playerPos.y - 20, playerPos.z);
      }
      if (skyDome.userData?.uniforms) {
        skyDome.userData.uniforms.uTime.value = timeSec;
      }
      if (cloudsGroup?.userData?.update) {
        cloudsGroup.userData.update(timeSec, playerPos);
      }
      updateGoldenHarvestAnimations(timeSec, playerPos, playerVel, backfirePop);
    },
  };
}
