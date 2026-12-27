/**
 * GOLDEN HARVEST RALLY 3D — TrackBuilder.js (v30 — Golden Harvest Countryside Rally Stage)
 * Combines Golden Harvest 3D's vibrant stylized cartoon art direction (cerulean sky shader,
 * animated sunbeams, 18 fluffy outlined clouds, emerald rolling hills, golden wheat fields,
 * outlined trees/bushes/sunflowers, red farm barns, spinning windmills, hay bales, wooden fences)
 * with our ~3.2 km, 5-sector DiRT simcade rally track, camber, crests & WRC 1-6 pacenotes!
 */
import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from '../render/StaticBatcher.js';
import { createPhysicalRayleighSkyDome } from '../render/NextGenShaderPack.js';
import { ObstacleSpatialGrid } from '../physics/RallyCollisionDamage.js';
import { getStageById } from '../game/StageCatalog.js';
import { generateTrackLayout, createSeededRng, normalizeSeed } from './SeededTrackGen.js';
import { samplePuddleWetness, samplePuddleWetnessWorld } from './RoadPuddleField.js';
import {
  createUltraRallyRoadTextures,
  createUltraMeadowTextures,
  patchUltraRoadPuddleShader,
  buildUltraRoadsideVergeProps
} from '../assets/models/ultra/HeroRoadSurfaceUltra.js';
import {
  createFIASpectatorTape,
  createRoadsideReflectorPost,
  createLayeredCountrysideHorizon,
  createSunShaftsUltra
} from '../assets/models/ultra/HeroAtmosphereVFXUltra.js';
import { createHeroServiceTentUltra } from '../assets/models/ultra/HeroRallyArchUltra.js';


function yieldToMain() {
  if (typeof globalThis !== 'undefined' && globalThis.scheduler && typeof globalThis.scheduler.yield === 'function') {
    return globalThis.scheduler.yield();
  }
  return new Promise((r) => setTimeout(r, 0));
}

const TEX_SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'displacementMap', 'alphaMap'];
function disposeTrackRoot(root) {
  if (!root) return;
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  root.traverse((obj) => {
    if (obj.isInstancedMesh && typeof obj.dispose === 'function') {
      obj.dispose();
    }
    if (obj.geometry && !obj.geometry.userData?.shared) {
      geos.add(obj.geometry);
    }
    const mList = Array.isArray(obj.material) ? obj.material : (obj.material ? [obj.material] : []);
    for (const m of mList) {
      if (!m || m.userData?.shared) continue;
      mats.add(m);
      for (const slot of TEX_SLOTS) {
        const t = m[slot];
        if (t && !t.userData?.shared) texs.add(t);
      }
    }
  });
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  for (const g of geos) g.dispose();
}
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
  setWorldAtmoPreset,
  normalizeAtmoMood,
  WORLD_ATMO_PRESETS,
  buildCountrysideBirds,
} from '../assets/models/GoldenHarvestWorldPack.js';
import {
  buildStartFinishArch,
  buildTurnChevron,
  buildDist100Sign,
  buildTireWall,
  resetCanyonCartoonAnimations,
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

function buildGreenHillRibbon(samples, side, profile, seed, roadClearRadius = 8.2, closed = true) {
  const N = samples.length;
  const P = profile.length;
  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];
  const col = new THREE.Color();
  const clearSq = roadClearRadius * roadClearRadius;

  const rowMax = closed ? N : N - 1;
  for (let i = 0; i <= rowMax; i++) {
    const idx = closed ? (i % N) : i;
    const s = samples[idx];
    const sinC = Math.sin(s.camberAngle || 0);
    for (let j = 0; j < P; j++) {
      const pt = profile[j];
      const n1 = (hash1D(idx * 3 + j * 17, seed) - 0.5) * 2;
      const n2 = (hash1D(idx * 7 + j * 31, seed + 13) - 0.5) * 2;
      const d = pt.dist + n1 * (pt.jitterD || 0);
      const bankFade = j === 0 ? 1.0 : (j === 1 ? 0.65 : 0.25);
      const bankY = side * Math.min(d, 10.5) * sinC * bankFade;
      let vx = s.point.x + s.right.x * side * d;
      let vy = s.point.y + pt.y + bankY + n2 * (pt.jitterY || 0);
      let vz = s.point.z + s.right.z * side * d;

      // Safety clearance: NEVER allow any hill ribbon vertex to poke through a tight corner or switchback road!
      if (j >= 1) {
        for (let k = 0; k < N; k += 2) {
          const sp = samples[k].point;
          const dx = vx - sp.x;
          const dz = vz - sp.z;
          if (dx * dx + dz * dz < clearSq) {
            vy = Math.min(vy, sp.y - 0.85);
          }
        }
      }

      positions.push(vx, vy, vz);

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

  const segCount = closed ? N : N - 1;
  for (let i = 0; i < segCount; i++) {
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

  const keepGeos = new Set();
  for (const obj of keepStandalone) {
    if (obj && obj.geometry) keepGeos.add(obj.geometry);
  }
  const mergedSrcGeos = new Set();

  for (const [mat, meshes] of buckets.entries()) {
    const posChunks = [];
    const normChunks = [];
    const uvChunks = [];
    const colorChunks = [];
    let anyHasColor = false;
    let totalVerts = 0;

    for (const m of meshes) {
      if (m.geometry && !m.geometry.userData?._shared && !m.geometry.userData?.shared) mergedSrcGeos.add(m.geometry);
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
      const colAttr = src.attributes.color;
      if (colAttr && colAttr.itemSize === 3) {
        anyHasColor = true;
        colorChunks.push(new Float32Array(colAttr.array.buffer, colAttr.array.byteOffset, count * 3));
      } else {
        const white = new Float32Array(count * 3);
        white.fill(1);
        colorChunks.push(white);
      }
      totalVerts += count;
      src.dispose();
    }

    if (totalVerts === 0) continue;
    const mergedPos = new Float32Array(totalVerts * 3);
    const mergedNorm = new Float32Array(totalVerts * 3);
    const mergedUv = new Float32Array(totalVerts * 2);
    const mergedCol = anyHasColor ? new Float32Array(totalVerts * 3) : null;
    let off3 = 0, off2 = 0;
    for (let i = 0; i < posChunks.length; i++) {
      mergedPos.set(posChunks[i], off3);
      mergedNorm.set(normChunks[i], off3);
      mergedUv.set(uvChunks[i], off2);
      if (mergedCol) mergedCol.set(colorChunks[i], off3);
      off3 += posChunks[i].length;
      off2 += uvChunks[i].length;
    }

    const mergedGeo = new THREE.BufferGeometry();
    mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
    mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
    mergedGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));
    if (mergedCol) mergedGeo.setAttribute('color', new THREE.BufferAttribute(mergedCol, 3));
    mergedGeo.computeBoundingSphere();

    const batchMesh = new THREE.Mesh(mergedGeo, mat);
    const isInkOutline = mat.side === THREE.BackSide;
    const anyCast = meshes.some((item) => item && item.castShadow);
    batchMesh.castShadow = !isInkOutline && anyCast;
    batchMesh.receiveShadow = !isInkOutline;
    targetRoot.add(batchMesh);
  }

  for (const geo of mergedSrcGeos) {
    if (!keepGeos.has(geo) && typeof geo.dispose === 'function') {
      geo.dispose();
    }
  }
}

export function buildRallyTrack(stageId = 'canyon', options = {}) {
  return _buildRallyTrackCore(stageId, options);
}

export async function buildRallyTrackAsync(stageId = 'canyon', options = {}, onProgress = null) {
  const report = async (pct, label, layoutObj = null) => {
    if (typeof onProgress === 'function') {
      onProgress({ pct, label, layout: layoutObj });
    }
    await yieldToMain();
  };
  const seed = normalizeSeed(options.seed || 'HARVEST-84');
  const mode = options.mode === 'stage' ? 'stage' : 'circuit';
  await report(12, 'Генерация траектории и 3D-рельефа...', null);
  const layout = options.layout || generateTrackLayout(seed, mode);
  await report(34, 'Построение гравийного полотна и трамплинов...', layout);
  const track = _buildRallyTrackCore(stageId, { ...options, seed, mode, layout });
  await report(78, 'Расстановка ферм, мельниц, деревьев и арок...', layout);
  await report(94, 'Сборка стенограмм и прогрев 3D-сцены...', layout);
  return track;
}

function _buildRallyTrackCore(stageId = 'canyon', options = {}) {
  const stage = getStageById(stageId);
  const seed = normalizeSeed(options.seed || 'HARVEST-84');
  const mode = options.mode === 'stage' ? 'stage' : 'circuit';
  const layout = options.layout || generateTrackLayout(seed, mode);
  const closed = layout.closed;
  const startIdx = layout.startIdx;
  const finishIdx = layout.finishIdx;
  const rng = createSeededRng(seed, `scenery:${mode}`);
  resetGoldenHarvestAnimations();
  resetCanyonCartoonAnimations();

  const root = new THREE.Group();
  root.name = `Track_GoldenHarvest_${stage.id}_${seed}_${mode}`;

  // 1. Exact Golden Harvest 3D Cartoon Sky Dome (GLSL Sun + Animated Sunbeams!) & 18 Fluffy Outlined Clouds!
  const skyDome = createPhysicalRayleighSkyDome('noon');
  root.add(skyDome);
  const cloudsGroup = createGoldenHarvestClouds();
  root.add(cloudsGroup);

  const SAMPLE_COUNT = layout.sampleCount;
  const roadHalfW = stage.trackWidth * 0.5;
  const shoulderW = 2.1;
  const wallLimit = roadHalfW + shoulderW - 0.55;

  const spacedPoints = layout.spacedPoints;
  const JUMP_CRESTS = layout.jumpCrests;
  const jumpCrestFlags = layout.jumpCrestFlags;
  const jumpCrestTypes = layout.jumpCrestTypes || null;

  const samples = [];
  let totalLength = 0;
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const p = spacedPoints[i];
    const iNext = closed ? (i + 1) % SAMPLE_COUNT : Math.min(SAMPLE_COUNT - 1, i + 1);
    const iPrev = closed ? (i - 1 + SAMPLE_COUNT) % SAMPLE_COUNT : Math.max(0, i - 1);
    const pNext = spacedPoints[iNext];
    const pPrev = spacedPoints[iPrev];
    const tan = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
    const right = new THREE.Vector3().crossVectors(tan, _up).normalize();
    const normal = new THREE.Vector3().crossVectors(right, tan).normalize();

    const iA = closed ? (i + 4) % SAMPLE_COUNT : Math.min(SAMPLE_COUNT - 1, i + 4);
    const iB = closed ? (i - 4 + SAMPLE_COUNT) % SAMPLE_COUNT : Math.max(0, i - 4);
    const tNext = new THREE.Vector3().subVectors(spacedPoints[iA], p).normalize();
    const tPrev = new THREE.Vector3().subVectors(p, spacedPoints[iB]).normalize();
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
      progress: closed ? (i / SAMPLE_COUNT) : THREE.MathUtils.clamp((i - startIdx) / Math.max(1, finishIdx - startIdx), 0, 1),
      isJumpCrest: !!jumpCrestFlags[i],
      jumpCrestType: jumpCrestTypes ? jumpCrestTypes[i] : (jumpCrestFlags[i] ? 1 : 0),
    });
  }
  if (closed) {
    totalLength += spacedPoints[0].distanceTo(spacedPoints[SAMPLE_COUNT - 1]);
  }

  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = samples[i];
    const iAhead = closed ? (i + 5) % SAMPLE_COUNT : Math.min(SAMPLE_COUNT - 1, i + 5);
    const iBehind = closed ? (i - 5 + SAMPLE_COUNT) % SAMPLE_COUNT : Math.max(0, i - 5);
    const sAhead = samples[iAhead];
    const sBehind = samples[iBehind];
    const crossY = sBehind.tangent.z * sAhead.tangent.x - sBehind.tangent.x * sAhead.tangent.z;
    const rawCamber = THREE.MathUtils.clamp(crossY * 0.24, -0.096, 0.096);
    let bankFade = 1.0;
    if (!closed) {
      if (i <= startIdx + 8 || i >= finishIdx - 8) bankFade = 0.0;
      else bankFade = Math.min(1.0, Math.min(i - startIdx - 8, finishIdx - 8 - i) / 14.0);
    } else {
      bankFade = Math.min(1.0, Math.min(i, SAMPLE_COUNT - i) / 16.0);
    }
    const camberWave = Math.sin(s.progress * Math.PI * 12);
    const camberBlend = THREE.MathUtils.smoothstep(camberWave, -0.65, -0.35);
    s.camberAngle = rawCamber * bankFade * THREE.MathUtils.lerp(-0.45, 1.0, camberBlend);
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
  const roadRowMax = closed ? SAMPLE_COUNT : SAMPLE_COUNT - 1;
  const roadPuddleSeam = [];
  for (let i = 0; i <= roadRowMax; i++) {
    const s = samples[closed ? (i % SAMPLE_COUNT) : i];
    const vCoord = (closed && i === SAMPLE_COUNT ? totalLength : s.dist) * vScale;
    const seamProg = closed && i === SAMPLE_COUNT ? 1.0 : s.progress;
    const seamFade = closed
      ? Math.min(1, Math.min(seamProg, 1 - seamProg) / 0.02)
      : 1.0;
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
      roadPuddleSeam.push(seamFade);
    }

    // 11-column exact-matched sculpted grass shoulder (same inner X stations as roadMesh, strictly 6.5cm below — ZERO green slivers!)
    const shHalf = roadHalfW + shoulderW + 1.4;
    const shCols = [
      -shHalf,
      ...colFracs.map((cf) => cf * visualHalfW),
      shHalf,
    ];
    const SH_COLS = shCols.length;
    for (let sIdx = 0; sIdx < SH_COLS; sIdx++) {
      const latS = shCols[sIdx];
      const absNormS = Math.abs(latS) / roadHalfW;
      const profS = (sIdx > 0 && sIdx < SH_COLS - 1) ? evalRoadCrossProfileY(absNormS) : -0.055;
      const bankS = latS * sinC;
      const dropY = (sIdx > 0 && sIdx < SH_COLS - 1) ? -0.065 : -0.065;
      _colPt.copy(s.point).addScaledVector(s.right, latS);
      shoulderPositions.push(_colPt.x, _colPt.y + 0.025 + profS + bankS + dropY, _colPt.z);
      shoulderNormals.push(_bankNorm.x, _bankNorm.y, _bankNorm.z);
      shoulderUvs.push(((latS / shHalf) + 1.0) * 0.9, vCoord * 0.35);
    }

    if (i < roadRowMax) {
      const rowA = i * ROAD_COLS;
      const rowB = (i + 1) * ROAD_COLS;
      for (let cIdx = 0; cIdx < ROAD_COLS - 1; cIdx++) {
        const a = rowA + cIdx, b = a + 1, c = rowB + cIdx, d = c + 1;
        roadIndices.push(a, b, c, b, d, c);
      }
      const sRowA = i * SH_COLS;
      const sRowB = (i + 1) * SH_COLS;
      for (let sIdx = 0; sIdx < SH_COLS - 1; sIdx++) {
        const sa = sRowA + sIdx, sb = sa + 1, sc = sRowB + sIdx, sd = sc + 1;
        shoulderIndices.push(sa, sb, sc, sb, sd, sc);
      }
    }
  }

  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
  roadGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNormals, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
  roadGeo.setAttribute('aPuddleSeam', new THREE.Float32BufferAttribute(roadPuddleSeam, 1));
  roadGeo.setIndex(roadIndices);

  const shoulderGeo = new THREE.BufferGeometry();
  shoulderGeo.setAttribute('position', new THREE.Float32BufferAttribute(shoulderPositions, 3));
  shoulderGeo.setAttribute('normal', new THREE.Float32BufferAttribute(shoulderNormals, 3));
  shoulderGeo.setAttribute('uv', new THREE.Float32BufferAttribute(shoulderUvs, 2));
  shoulderGeo.setIndex(shoulderIndices);

  const roadTex = createUltraRallyRoadTextures(THREE, 512);
  const meadowUltraTex = createUltraMeadowTextures(THREE, 512);
  const grassTex = meadowUltraTex.map;
  grassTex.repeat.set(64, 64);
  const grassNorm = meadowUltraTex.normalMap;
  grassNorm.repeat.set(64, 64);

  const toonGrad = createToonGradientMap();
  const roadShaderUniforms = {
    uSunDir: { value: new THREE.Vector3(0.58, 0.44, -0.52).normalize() },
    uSkyReflect: { value: new THREE.Color(0x6ec6ff) },
    uSunSpec: { value: new THREE.Color(0xfff5cc) },
    uPuddleEnable: { value: 1.0 },
    uWeatherWetness: { value: 0.22 },
    uRainIntensity: { value: 0.0 },
    uRainTime: { value: 0.0 },
  };
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex.map,
    normalMap: roadTex.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    roughnessMap: roadTex.roughnessMap,
    roughness: 1.0,
    metalness: 0.02,
    envMapIntensity: 1.15,
    transparent: true,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  roadMat.userData.roadUniforms = roadShaderUniforms;
  patchUltraRoadPuddleShader(roadMat, roadShaderUniforms);
  // Dedicated shoulder texture repeat (1.5x instead of meadowFloor's 64x — eliminates corduroy stripes!)
  const shoulderGrassTex = grassTex.clone();
  shoulderGrassTex.repeat.set(1.5, 1.5);
  shoulderGrassTex.needsUpdate = true;
  const shoulderGrassNorm = grassNorm.clone();
  shoulderGrassNorm.repeat.set(1.5, 1.5);
  shoulderGrassNorm.needsUpdate = true;
  const shoulderMat = new THREE.MeshStandardMaterial({
    map: shoulderGrassTex,
    normalMap: shoulderGrassNorm,
    normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.45,
  });

  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  roadMesh.renderOrder = 2;
  root.add(roadMesh);

  const shoulderMesh = new THREE.Mesh(shoulderGeo, shoulderMat);
  shoulderMesh.receiveShadow = true;
  shoulderMesh.renderOrder = 0;
  root.add(shoulderMesh);

  const _isMobGround = typeof window !== 'undefined' && (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
  // Lush Emerald Rolling Countryside Valley Floor (skip normalMap on mobile for fillrate)
  const meadowFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(4600, 4600),
    new THREE.MeshStandardMaterial({
      map: grassTex,
      normalMap: _isMobGround ? null : grassNorm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.93,
      metalness: 0.0,
      envMapIntensity: 0.35,
    })
  );
  meadowFloor.rotation.x = -Math.PI / 2;
  meadowFloor.position.set(0, -1.5, 0);
  meadowFloor.receiveShadow = true;
  root.add(meadowFloor);

  // Broad Rolling Countryside Meadow Shelves on BOTH sides so barns, tractors, windmills & trees NEVER float!
  const edge = roadHalfW + shoulderW;
  const leftHillProf = [
    { dist: edge - 0.15, y: -0.10, colorHex: 0x5c6e38, jitterD: 0.10, jitterY: 0.02 },
    { dist: edge + 4.0,  y: -0.02, colorHex: 0x596b36, jitterD: 0.30, jitterY: 0.05 },
    { dist: edge + 14.0, y: 1.25,  colorHex: 0x667940, jitterD: 0.65, jitterY: 0.28 },
    { dist: edge + 28.0, y: 2.90,  colorHex: 0x4d5e30, jitterD: 1.10, jitterY: 0.55 },
    { dist: edge + 50.0, y: 1.40,  colorHex: 0x47572c, jitterD: 1.50, jitterY: 0.65 },
    { dist: edge + 78.0, y: -14.0, colorHex: 0x3f4e27, jitterD: 1.80, jitterY: 0.85 },
  ];
  const rightHillProf = [
    { dist: edge - 0.15, y: -0.10, colorHex: 0x5c6e38, jitterD: 0.10, jitterY: 0.02 },
    { dist: edge + 4.0,  y: -0.04, colorHex: 0x60733c, jitterD: 0.30, jitterY: 0.05 },
    { dist: edge + 16.0, y: -0.35, colorHex: 0x5a6d37, jitterD: 0.60, jitterY: 0.22 },
    { dist: edge + 30.0, y: -0.95, colorHex: 0x536534, jitterD: 1.00, jitterY: 0.35 },
    { dist: edge + 52.0, y: -2.40, colorHex: 0x48582d, jitterD: 1.40, jitterY: 0.55 },
    { dist: edge + 80.0, y: -15.0, colorHex: 0x425229, jitterD: 1.70, jitterY: 0.85 },
  ];
  root.add(buildGreenHillRibbon(samples, -1, leftHillProf, 17, 8.2, closed));
  root.add(buildGreenHillRibbon(samples, 1, rightHillProf, 31, 8.2, closed));

  // Exact piecewise-linear terrain surface height sampler so every building, tractor & tree sits firmly on ground
  function sampleRibbonSurfaceY(side, distFromCenter) {
    const prof = side < 0 ? leftHillProf : rightHillProf;
    if (distFromCenter <= prof[0].dist) return prof[0].y;
    for (let pi = 0; pi < prof.length - 1; pi++) {
      const a = prof[pi], b = prof[pi + 1];
      if (distFromCenter <= b.dist) {
        const t = (distFromCenter - a.dist) / Math.max(0.001, b.dist - a.dist);
        return a.y + (b.y - a.y) * t;
      }
    }
    return prof[prof.length - 1].y;
  }

  // Grounding stone/earth plinth under barns & windmills so slopes never reveal an air gap under foundations
  const _plinthMat = new THREE.MeshStandardMaterial({ color: 0x4c5830, roughness: 0.95, metalness: 0.0 });
  function addGroundPlinth(obj, w, d, h = 2.6) {
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), _plinthMat);
    plinth.position.y = -h * 0.5 + 0.12;
    plinth.receiveShadow = true;
    obj.add(plinth);
  }

  function isClearOfRoad(x, z, minClearance) {
    const minSq = minClearance * minClearance;
    for (let j = 0; j < SAMPLE_COUNT; j += 2) {
      const sp = samples[j].point;
      const dx = x - sp.x;
      const dz = z - sp.z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  }

  // O(1) 2D Spatial Hash Clearance Registry — guarantees ZERO clipping between
  // barns, windmills, tractors, fences, signs, hay bales, trees, bushes, sunflowers & wheat!
  const CLEAR_CELL = 10.0;
  const occupiedGrid = new Map();
  const obstacleGrid = new ObstacleSpatialGrid(14);
  const registerZone = (x, z, r, tag) => {
    const cx = Math.floor(x / CLEAR_CELL);
    const cz = Math.floor(z / CLEAR_CELL);
    const key = cx + ',' + cz;
    let bucket = occupiedGrid.get(key);
    if (!bucket) {
      bucket = [];
      occupiedGrid.set(key, bucket);
    }
    bucket.push({ x, z, r, tag });
  };
  const isClearOfZones = (x, z, r, ignoreTag = null) => {
    const span = Math.ceil((r + 10.0) / CLEAR_CELL);
    const cx = Math.floor(x / CLEAR_CELL);
    const cz = Math.floor(z / CLEAR_CELL);
    for (let gx = cx - span; gx <= cx + span; gx++) {
      for (let gz = cz - span; gz <= cz + span; gz++) {
        const bucket = occupiedGrid.get(gx + ',' + gz);
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const zObj = bucket[bi];
          if (ignoreTag && zObj.tag === ignoreTag) continue;
          const minR = r + zObj.r;
          const dx = x - zObj.x;
          const dz = z - zObj.z;
          if (dx * dx + dz * dz < minR * minR) return false;
        }
      }
    }
    return true;
  };

  const sceneryGroup = new THREE.Group();

  // 3. Start/Finish Rally Arch + Golden Harvest Red Barns & Spinning Windmills!
  const s0 = samples[startIdx];
  const startArch = buildStartFinishArch(stage.trackWidth + 2.8);
  startArch.position.copy(s0.point);
  startArch.rotation.y = Math.atan2(s0.tangent.x, s0.tangent.z);
  sceneryGroup.add(startArch);
  for (const side of [-1, 1]) {
    registerZone(
      s0.point.x + s0.right.x * side * (roadHalfW + 1.4),
      s0.point.z + s0.right.z * side * (roadHalfW + 1.4),
      2.6, 'arch'
    );
    obstacleGrid.addCircle(s0.point.x + s0.right.x * side * (roadHalfW + 1.4), s0.point.z + s0.right.z * side * (roadHalfW + 1.4), 0.75, 'arch');
  }
  // Service Paddock Tents + Arch Leg Tire Barriers + Paddock FIA Tape near Start/Finish!
  {
    const archYaw = Math.atan2(s0.tangent.x, s0.tangent.z);
    for (const side of [-1, 1]) {
      const tbArch = buildTireWall(3);
      tbArch.position.set(
        s0.point.x + s0.right.x * side * (roadHalfW + 1.85) - s0.tangent.x * 1.4,
        s0.point.y,
        s0.point.z + s0.right.z * side * (roadHalfW + 1.85) - s0.tangent.z * 1.4
      );
      tbArch.rotation.y = archYaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
      sceneryGroup.add(tbArch);
    }
    for (let ti = 0; ti < 2; ti++) {
      const sTent = samples[closed ? ((startIdx + ti * 2 + 1) % SAMPLE_COUNT) : Math.min(SAMPLE_COUNT - 1, startIdx + ti * 2 + 1)];
      const tx = sTent.point.x + sTent.right.x * (roadHalfW + 7.4);
      const tz = sTent.point.z + sTent.right.z * (roadHalfW + 7.4);
      if (isClearOfRoad(tx, tz, roadHalfW + 4.8) && isClearOfZones(tx, tz, 3.8)) {
        const tent = createHeroServiceTentUltra(THREE, {});
        tent.position.set(tx, sTent.point.y, tz);
        tent.rotation.y = Math.atan2(sTent.tangent.x, sTent.tangent.z) - Math.PI * 0.5;
        sceneryGroup.add(tent);
        registerZone(tx, tz, 4.4, 'paddock');
        obstacleGrid.addBox(tx, tz, 2.2, 2.2, tent.rotation.y, 'paddock');
      }
    }
  }
  const flagColors = [0xef4444, 0xfacc15, 0x3b82f6, 0x22c55e];
  for (let f = 0; f < 4; f++) {
    const sf = samples[closed ? ((startIdx + f * 4 + 2) % SAMPLE_COUNT) : Math.min(SAMPLE_COUNT - 1, startIdx + f * 4 + 2)];
    for (const side of [-1, 1]) {
      const fPos = sf.point.clone().addScaledVector(sf.right, side * (roadHalfW + 2.3));
      const fp = buildFestivalFlagPole(flagColors[(f + (side > 0 ? 1 : 0)) % flagColors.length], fPos);
      fp.position.copy(fPos);
      fp.rotation.y = Math.atan2(sf.tangent.x, sf.tangent.z) + (side > 0 ? Math.PI : 0);
      sceneryGroup.add(fp);
      registerZone(fPos.x, fPos.z, 1.35, 'flag');
    }
  }

  // Open A->B Special Stage: Flying Finish Gantry + FIA Stop-Control Barrier!
  if (!closed) {
    const sFin = samples[finishIdx];
    const finArch = buildStartFinishArch(stage.trackWidth + 2.8);
    finArch.position.copy(sFin.point);
    finArch.rotation.y = Math.atan2(sFin.tangent.x, sFin.tangent.z);
    sceneryGroup.add(finArch);
    for (const side of [-1, 1]) {
      const pxArch = sFin.point.x + sFin.right.x * side * (roadHalfW + 1.4);
      const pzArch = sFin.point.z + sFin.right.z * side * (roadHalfW + 1.4);
      registerZone(pxArch, pzArch, 2.6, 'arch');
      obstacleGrid.addCircle(pxArch, pzArch, 0.75, 'arch');
      for (let f = -1; f <= 1; f += 2) {
        const fIdx = THREE.MathUtils.clamp(finishIdx + f * 3, 0, SAMPLE_COUNT - 1);
        const sff = samples[fIdx];
        const fPos = sff.point.clone().addScaledVector(sff.right, side * (roadHalfW + 2.3));
        const fp = buildFestivalFlagPole(side > 0 ? 0xfacc15 : 0xef4444, fPos);
        fp.position.copy(fPos);
        fp.rotation.y = Math.atan2(sff.tangent.x, sff.tangent.z);
        sceneryGroup.add(fp);
        registerZone(fPos.x, fPos.z, 1.35, 'flag');
      }
    }
    const sStop = samples[SAMPLE_COUNT - 3];
    for (let b = -2; b <= 2; b++) {
      const bPos = sStop.point.clone().addScaledVector(sStop.right, b * 2.2);
      const bol = buildRallyBollard();
      bol.position.copy(bPos);
      sceneryGroup.add(bol);
    }
    const stopWall = buildTireWall(5);
    stopWall.position.copy(sStop.point).addScaledVector(sStop.tangent, 3.0);
    stopWall.rotation.y = Math.atan2(sStop.tangent.x, sStop.tangent.z) + Math.PI * 0.5;
    sceneryGroup.add(stopWall);
    obstacleGrid.addBox(stopWall.position.x, stopWall.position.z, 3.0, 0.85, stopWall.rotation.y, 'tirewall');
  }

  // Reactive Rally Flags along key corners & crests + 14 Fence-Perched Bird Flocks!
  for (let k = 0; k < 6; k++) {
    const idx = Math.floor(((k + 0.5) / 6) * SAMPLE_COUNT) % SAMPLE_COUNT;
    const s = samples[idx];
    const side = (k % 2 === 0) ? 1 : -1;
    // Perched countryside bird flock on honey-oak fence rail
    const bOrigin = s.point.clone().addScaledVector(s.right, side * (roadHalfW + 1.85));
    if (isClearOfRoad(bOrigin.x, bOrigin.z, roadHalfW + 1.4)) {
      sceneryGroup.add(buildPerchedBirdFlock(bOrigin, side, 3 + (k % 2)));
      registerZone(bOrigin.x, bOrigin.z, 1.1, 'bird');
    }
    // Fluttering rally pennant flag at every second corner/crest
    if (k % 2 === 0) {
      const fpPos = s.point.clone().addScaledVector(s.right, -side * (roadHalfW + 2.2));
      if (isClearOfRoad(fpPos.x, fpPos.z, roadHalfW + 1.6) && isClearOfZones(fpPos.x, fpPos.z, 1.2)) {
        const fp2 = buildFestivalFlagPole(flagColors[k % flagColors.length], fpPos);
        fp2.position.copy(fpPos);
        fp2.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
        sceneryGroup.add(fp2);
        registerZone(fpPos.x, fpPos.z, 1.35, 'flag');
      }
    }
  }

  // Place 5 Iconic Spinning Farm Windmills & 6 Classic Red Barns overlooking the fields!
  [18, 108, 215, 335, 445].forEach((idx, k) => {
    const s = samples[idx % SAMPLE_COUNT];
    const side = k % 2 === 0 ? -1 : 1;
    const wx = s.point.x + s.right.x * side * (edge + 14.5);
    const wz = s.point.z + s.right.z * side * (edge + 14.5);
    if (isClearOfRoad(wx, wz, roadHalfW + 10.5) && isClearOfZones(wx, wz, 7.2)) {
      const mill = buildFarmWindmill(1.15 + (k % 2) * 0.2);
      addGroundPlinth(mill, 5.2, 5.2, 3.2);
      mill.position.set(wx, s.point.y + sampleRibbonSurfaceY(side, edge + 14.5) - 0.35, wz);
      mill.rotation.y = Math.atan2(-s.right.x * side, -s.right.z * side);
      sceneryGroup.add(mill);
      registerZone(wx, wz, 7.8, 'windmill');
      obstacleGrid.addCircle(wx, wz, 2.8, 'windmill');
    }
  });

  [10, 78, 175, 278, 388, 476].forEach((idx, k) => {
    const s = samples[idx % SAMPLE_COUNT];
    const side = k % 2 === 0 ? 1 : -1;
    const bx = s.point.x + s.right.x * side * (edge + 12.5);
    const bz = s.point.z + s.right.z * side * (edge + 12.5);
    if (isClearOfRoad(bx, bz, roadHalfW + 9.5) && isClearOfZones(bx, bz, 8.8)) {
      const barn = buildFarmBarn(1.0 + (k % 2) * 0.15);
      addGroundPlinth(barn, 8.6, 10.6, 3.2);
      barn.position.set(bx, s.point.y + sampleRibbonSurfaceY(side, edge + 12.5) - 0.35, bz);
      barn.rotation.y = Math.atan2(s.tangent.x, s.tangent.z);
      sceneryGroup.add(barn);
      registerZone(bx, bz, 9.2, 'barn');
      obstacleGrid.addBox(bx, bz, 4.4, 5.2, barn.rotation.y, 'barn');
      // Park a charming Golden Harvest green tractor right next to the farmyard!
      const tx = bx - s.tangent.x * 7.8;
      const tz = bz - s.tangent.z * 7.8;
      if (isClearOfRoad(tx, tz, roadHalfW + 5.0) && isClearOfZones(tx, tz, 3.6, 'barn')) {
        const tr = buildCartoonTractor(0.95);
        tr.position.set(tx, s.point.y + sampleRibbonSurfaceY(side, edge + 12.5) - 0.18, tz);
        tr.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + 0.65 * side;
        sceneryGroup.add(tr);
        registerZone(tx, tz, 3.8, 'tractor');
        obstacleGrid.addBox(tx, tz, 1.3, 2.1, tr.rotation.y, 'tractor');
      }
    }
  });

  // 4a. Long Continuous Curved Honey-Oak Ranch Fences placed & registered BEFORE foliage so NOTHING clips through rails!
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
        for (let fi = 0; fi < segPts.length; fi++) {
          registerZone(segPts[fi].x, segPts[fi].z, 1.45, 'fence');
          if (fi + 1 < segPts.length) {
            const mx = (segPts[fi].x + segPts[fi + 1].x) * 0.5;
            const mz = (segPts[fi].z + segPts[fi + 1].z) * 0.5;
            const dx = segPts[fi + 1].x - segPts[fi].x;
            const dz = segPts[fi + 1].z - segPts[fi].z;
            const segLen = Math.hypot(dx, dz);
            registerZone(mx, mz, 1.35, 'fence');
            if (segLen > 0.25) {
              obstacleGrid.addBox(mx, mz, 0.38, segLen * 0.52, Math.atan2(dx, dz), 'fence', 1.15);
            }
          }
        }
      }
      segPts = [];
    };
    for (let idx = run.start; idx < Math.min(run.end, SAMPLE_COUNT - 2); idx++) {
      const sA = samples[idx];
      if (!closed && idx >= SAMPLE_COUNT - 1) { flushSeg(); continue; }
      const sB = samples[closed ? ((idx + 1) % SAMPLE_COUNT) : (idx + 1)];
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
        if (isClearOfRoad(fx, fz, roadHalfW + 1.45) && isClearOfZones(fx, fz, 1.1, 'fence')) {
          segPts.push({ x: fx, y: py - 0.04, z: fz });
        } else {
          flushSeg();
        }
      }
    }
    flushSeg();
  }

  // 4a-jump. Twin Red-White Rally Jump Crest Gate Bollards & Caution Boards at all 6 Jump Crests!
  for (let j = 0; j < JUMP_CRESTS.length; j++) {
    const peakIdx = closed
      ? (Math.round(JUMP_CRESTS[j].prog * SAMPLE_COUNT) % SAMPLE_COUNT)
      : THREE.MathUtils.clamp(Math.round(JUMP_CRESTS[j].prog * SAMPLE_COUNT), 6, SAMPLE_COUNT - 6);
    const preIdx = closed
      ? ((peakIdx - 4 + SAMPLE_COUNT) % SAMPLE_COUNT)
      : Math.max(0, peakIdx - 4);
    const sPeak = samples[peakIdx];
    const sPre = samples[preIdx];
    for (const side of [-1, 1]) {
      const bxJ = sPeak.point.x + sPeak.right.x * side * (roadHalfW + 1.05);
      const bzJ = sPeak.point.z + sPeak.right.z * side * (roadHalfW + 1.05);
      if (isClearOfRoad(bxJ, bzJ, roadHalfW + 0.80)) {
        const bolJ = buildRallyBollard();
        bolJ.position.set(bxJ, sPeak.point.y, bzJ);
        sceneryGroup.add(bolJ);
        registerZone(bxJ, bzJ, 1.0, 'bollard');
      }
      const bxP = sPre.point.x + sPre.right.x * side * (roadHalfW + 1.15);
      const bzP = sPre.point.z + sPre.right.z * side * (roadHalfW + 1.15);
      if (isClearOfRoad(bxP, bzP, roadHalfW + 0.85)) {
        const bolP = buildRallyBollard();
        bolP.position.set(bxP, sPre.point.y, bzP);
        sceneryGroup.add(bolP);
        registerZone(bxP, bzP, 1.0, 'bollard');
      }
    }
    const kind = JUMP_CRESTS[j].kind || 'standard';
    if (kind === 'big' || kind === 'blind_corner') {
      const warnIdx = closed
        ? ((peakIdx - 9 + SAMPLE_COUNT) % SAMPLE_COUNT)
        : Math.max(0, peakIdx - 9);
      const sWarn = samples[warnIdx];
      const wSide = (j % 2 === 0) ? 1 : -1;
      const wx = sWarn.point.x + sWarn.right.x * wSide * (roadHalfW + 1.45);
      const wz = sWarn.point.z + sWarn.right.z * wSide * (roadHalfW + 1.45);
      if (isClearOfRoad(wx, wz, roadHalfW + 1.05) && isClearOfZones(wx, wz, 1.3)) {
        const wSign = buildDist100Sign();
        wSign.position.set(wx, sWarn.point.y, wz);
        wSign.rotation.y = Math.atan2(-sWarn.tangent.x, -sWarn.tangent.z);
        sceneryGroup.add(wSign);
        registerZone(wx, wz, 1.45, 'sign');
      }
    }
  }

  // 4b. Corner Rally Chevrons, 100m Boards, Bollards & Golden Hay Bales (clearance-checked!)
  for (let i = 10; i < SAMPLE_COUNT - 6; i += 6) {
    const s = samples[i];
    const absCurv = Math.abs(s.curvature);
    if (absCurv > 0.15) {
      const outSide = s.curvature > 0 ? -1 : 1;
      const faceYaw = Math.atan2(-s.tangent.x, -s.tangent.z);

      const cx = s.point.x + s.right.x * outSide * (roadHalfW + 1.4);
      const cz = s.point.z + s.right.z * outSide * (roadHalfW + 1.4);
      if (isClearOfRoad(cx, cz, roadHalfW + 1.0) && isClearOfZones(cx, cz, 1.25)) {
        const chevron = buildTurnChevron(s.curvature > 0 ? 'right' : 'left');
        chevron.position.set(cx, s.point.y, cz);
        chevron.rotation.y = faceYaw;
        sceneryGroup.add(chevron);
        registerZone(cx, cz, 1.55, 'sign');
      }

      if (absCurv > 0.24) {
        if (i % 12 === 0) {
          const twX = s.point.x + s.right.x * outSide * (roadHalfW + 1.65);
          const twZ = s.point.z + s.right.z * outSide * (roadHalfW + 1.65);
          if (isClearOfRoad(twX, twZ, roadHalfW + 1.15) && isClearOfZones(twX, twZ, 1.8, 'sign')) {
            const tireWall = buildTireWall();
            tireWall.position.set(twX, s.point.y, twZ);
            tireWall.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + (outSide > 0 ? -Math.PI / 2 : Math.PI / 2);
            sceneryGroup.add(tireWall);
            registerZone(twX, twZ, 2.3, 'tirewall');
            obstacleGrid.addBox(twX, twZ, 1.8, 0.75, tireWall.rotation.y, 'tirewall');
          }
        }

        if (i % 18 === 0) {
          const sPre = samples[closed ? ((i - 10 + SAMPLE_COUNT) % SAMPLE_COUNT) : Math.max(0, i - 10)];
          const dx100 = sPre.point.x + sPre.right.x * outSide * (roadHalfW + 1.45);
          const dz100 = sPre.point.z + sPre.right.z * outSide * (roadHalfW + 1.45);
          if (isClearOfRoad(dx100, dz100, roadHalfW + 1.05) && isClearOfZones(dx100, dz100, 1.3)) {
            const d100 = buildDist100Sign();
            d100.position.set(dx100, sPre.point.y, dz100);
            d100.rotation.y = Math.atan2(-sPre.tangent.x, -sPre.tangent.z);
            sceneryGroup.add(d100);
            registerZone(dx100, dz100, 1.45, 'sign');
          }
        }
      }
    }

    // Crisp Red-White Cartoon Rally Corner Bollards on bends!
    if (absCurv > 0.075 && absCurv <= 0.16) {
      const outSide = s.curvature > 0 ? -1 : 1;
      const bxB = s.point.x + s.right.x * outSide * (roadHalfW + 1.05);
      const bzB = s.point.z + s.right.z * outSide * (roadHalfW + 1.05);
      if (isClearOfRoad(bxB, bzB, roadHalfW + 0.85) && isClearOfZones(bxB, bzB, 0.95)) {
        const bol = buildRallyBollard();
        bol.position.set(bxB, s.point.y, bzB);
        sceneryGroup.add(bol);
        registerZone(bxB, bzB, 1.05, 'bollard');
      }
    }

    // Golden Rolled Hay Bales & Conical Haystacks scattered cleanly in open meadows!
    if (i % 12 === 0) {
      const side = (i % 24 === 0) ? -1 : 1;
      const hx = s.point.x + s.right.x * side * (edge + 3.2 + rng() * 5.2);
      const hz = s.point.z + s.right.z * side * (edge + 3.2 + rng() * 5.2);
      if (isClearOfRoad(hx, hz, roadHalfW + 3.6) && isClearOfZones(hx, hz, 2.3)) {
        const prop = (i % 24 === 0) ? buildHaystack(0.92 + rng() * 0.28) : buildHayBale(0.95 + rng() * 0.25);
        prop.position.set(hx, s.point.y + (side < 0 ? 0.42 : 0.05), hz);
        prop.rotation.y = rng() * Math.PI * 2;
        sceneryGroup.add(prop);
        registerZone(hx, hz, 2.4, 'hay');
        obstacleGrid.addCircle(hx, hz, 1.15, 'hay');
      }
    }
  }

  // 5. Instanced Outlined Cartoon Trees, Bushes, Tall Sunflowers & Golden Wheat Fields (spatial-hash cleared!)
  const _isMobTrack = typeof window !== 'undefined' && (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
  const _maxTrees = _isMobTrack ? 140 : 220;
  const _maxBushes = _isMobTrack ? 110 : 180;
  const _maxWheat = _isMobTrack ? 220 : 400;
  const treeSpots = [];
  const bushSpots = [];
  const sunflowerSpots = [];
  const wheatSpots = [];

  for (let i = 4; i < SAMPLE_COUNT; i += 2) {
    const s = samples[i];
    // Dense natural tree copses (grouped oaks + cypresses + base bushes) framing hill crests & roadsides
    if (i % 2 === 0) {
      for (const side of [-1, 1]) {
        const dist = edge + 5.2 + rng() * 21.0;
        const tx = s.point.x + s.right.x * side * dist;
        const tz = s.point.z + s.right.z * side * dist;
        if (treeSpots.length < _maxTrees && isClearOfRoad(tx, tz, roadHalfW + 5.2) && isClearOfZones(tx, tz, 3.4)) {
          const ty = s.point.y + sampleRibbonSurfaceY(side, dist) - 0.35;
          const sc = 1.02 + rng() * 0.58;
          treeSpots.push({ x: tx, y: ty, z: tz, s: sc, rot: rng() * Math.PI * 2 });
          registerZone(tx, tz, 3.5, 'tree');
          obstacleGrid.addCircle(tx, tz, 0.58 * sc, 'tree');
          // Tuck a wildflower bush at the base of the tree for natural ground-to-canopy layering
          const bAng = rng() * Math.PI * 2;
          const btx = tx + Math.cos(bAng) * 2.15;
          const btz = tz + Math.sin(bAng) * 2.15;
          if (bushSpots.length < _maxBushes && isClearOfRoad(btx, btz, roadHalfW + 2.6) && isClearOfZones(btx, btz, 1.35, 'tree')) {
            bushSpots.push({ x: btx, y: ty, z: btz, s: 0.78 + rng() * 0.45 });
            registerZone(btx, btz, 1.35, 'bush');
          }
        }
      }
    }
    // Lush sculpted bushes hugging open shoulders (never piercing fences, signs, hay or trees!)
    if (i % 2 === 0) {
      const side = (i % 6 === 0) ? 1 : -1;
      const bDist = edge + 2.4 + rng() * 4.2;
      const bx = s.point.x + s.right.x * side * bDist;
      const bz = s.point.z + s.right.z * side * bDist;
      if (bushSpots.length < _maxBushes && isClearOfRoad(bx, bz, roadHalfW + 2.6) && isClearOfZones(bx, bz, 1.65)) {
        bushSpots.push({ x: bx, y: s.point.y + sampleRibbonSurfaceY(side, bDist) - 0.15, z: bz, s: 0.8 + rng() * 0.45 });
        registerZone(bx, bz, 1.65, 'bush');
      }
    }
    // Cheerful tall golden sunflowers clustering along farm lanes (stepping outside fence corridors!)
    if (i % 2 === 0) {
      const side = (i % 4 === 0) ? -1 : 1;
      for (let attempt = 0; attempt < 2; attempt++) {
        const sfDist = edge + (attempt === 0 ? 1.2 + rng() * 2.4 : 3.6 + rng() * 2.2);
        const sx = s.point.x + s.right.x * side * sfDist;
        const sz = s.point.z + s.right.z * side * sfDist;
        if (isClearOfRoad(sx, sz, roadHalfW + 2.0) && isClearOfZones(sx, sz, 1.05)) {
          sunflowerSpots.push({ x: sx, y: s.point.y + 0.05, z: sz, s: 0.85 + rng() * 0.38, rot: rng() * Math.PI * 2 });
          registerZone(sx, sz, 1.05, 'sunflower');
          break;
        }
      }
    }
    // Lush Dense Golden Wheat Field Bays hugging BOTH sides (strictly clear of fences, barns, hay & trees!)
    if (i % 2 === 0 && wheatSpots.length < _maxWheat) {
      const sides = (Math.floor(i / 14) % 2 === 0) ? [-1, 1] : [(Math.floor(i / 14) % 3 === 0) ? 1 : -1];
      for (const side of sides) {
        const count = sides.length === 2 ? 9 : 14;
        for (let w = 0; w < count; w++) {
          const wd = edge + 1.8 + rng() * 11.2;
          const wx = s.point.x + s.right.x * side * wd + (rng() - 0.5) * 4.2;
          const wz = s.point.z + s.right.z * side * wd + (rng() - 0.5) * 4.2;
          if (isClearOfRoad(wx, wz, roadHalfW + 2.4) && isClearOfZones(wx, wz, 0.85, 'wheat')) {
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

  // Removed old cartoon mountain wall; using realistic layered countryside horizon below!
  // Layered Countryside Horizon Hills + Subtle Sun Shafts (zero spectators, zero floating dots!)
  const ultraHorizon = createLayeredCountrysideHorizon(THREE, { radius: Math.max(260, maxTrackR + 120) });
  ultraHorizon.position.set(trackCx, -2.0, trackCz);
  root.add(ultraHorizon);
  const ultraSunShafts = createSunShaftsUltra(THREE, { rayOpacity: 0.18 });
  ultraSunShafts.position.set(trackCx, 0, trackCz);
  root.add(ultraSunShafts);

  // Ultra 3D Instanced Roadside Verge Cobbles & Arched Grass Clumps!
  root.add(buildUltraRoadsideVergeProps(THREE, samples, roadHalfW, {
    sampleStep: 2,
    maxRocks: _isMobTrack ? 150 : 280,
    maxClumps: _isMobTrack ? 180 : 360
  }));

  // Double-Tier FIA Tape Fences on sharp outer corners + Roadside Reflector Posts!
  {
    let cornerPts = [];
    let cornerSide = 0;
    const flushFiaTape = () => {
      if (cornerPts.length >= 3) {
        sceneryGroup.add(createFIASpectatorTape(THREE, cornerPts));
      }
      cornerPts = [];
      cornerSide = 0;
    };
    for (let i = 10; i < SAMPLE_COUNT - 8; i += 2) {
      const s = samples[i];
      const absC = Math.abs(s.curvature);
      if (absC > 0.19) {
        const outSide = s.curvature > 0 ? -1 : 1;
        if (cornerSide !== 0 && cornerSide !== outSide) flushFiaTape();
        cornerSide = outSide;
        const fx = s.point.x + s.right.x * outSide * (roadHalfW + 2.35);
        const fz = s.point.z + s.right.z * outSide * (roadHalfW + 2.35);
        if (isClearOfRoad(fx, fz, roadHalfW + 1.65) && isClearOfZones(fx, fz, 1.0, 'fence')) {
          cornerPts.push(new THREE.Vector3(fx, s.point.y, fz));
        } else {
          flushFiaTape();
        }
      } else {
        flushFiaTape();
      }
    }
    flushFiaTape();

    // Roadside Reflector Posts every ~6 samples along both shoulders
    for (let i = 8; i < SAMPLE_COUNT - 8; i += 10) {
      const s = samples[i];
      for (const side of [-1, 1]) {
        const rx = s.point.x + s.right.x * side * (roadHalfW + 0.92);
        const rz = s.point.z + s.right.z * side * (roadHalfW + 0.92);
        if (isClearOfRoad(rx, rz, roadHalfW + 0.72) && isClearOfZones(rx, rz, 0.75)) {
          const post = createRoadsideReflectorPost(THREE);
          post.position.set(rx, s.point.y, rz);
          sceneryGroup.add(post);
        }
      }
    }
  }
  root.add(buildCountrysideBirds(trackCx, trackCz));

  // 6 Iconic Hilltop Horizon Windmills strictly outside the track loop (grounded on sculpted hill mounds)!
  const hillMoundMat = new THREE.MeshToonMaterial({ color: 0x6b9a3c, gradientMap: toonGrad });
  for (let hm = 0; hm < 6; hm++) {
    const ang = (hm / 6) * Math.PI * 2 + 0.35;
    const rad = maxTrackR + 115 + (hm % 2) * 32;
    const mx = trackCx + Math.cos(ang) * rad;
    const mz = trackCz + Math.sin(ang) * rad;
    const hillY = 16 + (hm % 2) * 6;
    const moundTopR = 14 + (hm % 2) * 3;
    const moundBotR = 36 + (hm % 2) * 8;
    const mound = new THREE.Mesh(
      new THREE.CylinderGeometry(moundTopR, moundBotR, hillY + 0.35, 14),
      hillMoundMat
    );
    mound.position.set(mx, (hillY + 0.35) * 0.5 - 0.15, mz);
    sceneryGroup.add(mound);
    const hillMill = buildFarmWindmill(2.6);
    hillMill.position.set(mx, hillY, mz);
    hillMill.rotation.y = ang + Math.PI;
    sceneryGroup.add(hillMill);
  }

  // 3D Cartoon Grass Tufts breaking up the straight road-to-meadow border (hairpin-safe!)
  const grassTuftSpots = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    const s = samples[i];
    for (const side of [-1, 1]) {
      const dist = roadHalfW + 0.72 + rng() * 1.45;
      const gx = s.point.x + s.right.x * side * dist;
      const gz = s.point.z + s.right.z * side * dist;
      if (isClearOfRoad(gx, gz, roadHalfW + 0.58)) {
        grassTuftSpots.push({
          x: gx,
          y: s.point.y - 0.02,
          z: gz,
          s: 1.15 + rng() * 0.65,
          rot: rng() * Math.PI * 2,
        });
      }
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

  function _wrapSampleIdx(i) {
    if (closed) return ((i % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
    return i < 0 ? 0 : (i >= SAMPLE_COUNT ? SAMPLE_COUNT - 1 : i);
  }

  function _catmullRom(p0, p1, p2, p3, t) {
    const t2 = t * t;
    const t3 = t2 * t;
    return 0.5 * (
      (2 * p1) +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3
    );
  }

  function _catmullRomDeriv(p0, p1, p2, p3, t) {
    const t2 = t * t;
    return 0.5 * (
      (-p0 + p2) +
      2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * t +
      3 * (-p0 + 3 * p1 - 3 * p2 + p3) * t2
    );
  }

  const _projOut = { i0: 0, i1: 1, frac: 0, segLen: 1, lat: 0, bestIdx: 0 };
  function _projectOntoTrack(wx, wz, hintIdx, searchRadius) {
    let bestIdx = startIdx;
    let bestDistSq = Infinity;
    if (hintIdx >= 0 && hintIdx < SAMPLE_COUNT) {
      for (let off = -searchRadius; off <= searchRadius; off++) {
        const rawIdx = hintIdx + off;
        if (!closed && (rawIdx < 0 || rawIdx >= SAMPLE_COUNT)) continue;
        const idx = closed ? ((rawIdx + SAMPLE_COUNT) % SAMPLE_COUNT) : rawIdx;
        const sp = samples[idx].point;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = idx; }
      }
    }
    if (bestDistSq > 196) {
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const sp = samples[i].point;
        const dx = wx - sp.x;
        const dz = wz - sp.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < bestDistSq) { bestDistSq = dSq; bestIdx = i; }
      }
    }

    // Continuous projection onto adjacent segment [i0 -> i1] (zero discrete sample-seam snapping!)
    const iPrev = _wrapSampleIdx(bestIdx - 1);
    const iNext = _wrapSampleIdx(bestIdx + 1);
    const pCur = samples[bestIdx].point;
    const pNext = samples[iNext].point;
    const pPrev = samples[iPrev].point;

    const ax = pNext.x - pCur.x;
    const az = pNext.z - pCur.z;
    const aLenSq = ax * ax + az * az;
    const tNext = aLenSq > 1e-5 ? THREE.MathUtils.clamp(((wx - pCur.x) * ax + (wz - pCur.z) * az) / aLenSq, 0, 1) : 0;
    const nx = pCur.x + ax * tNext;
    const nz = pCur.z + az * tNext;
    const dNextSq = (wx - nx) * (wx - nx) + (wz - nz) * (wz - nz);

    const bx = pCur.x - pPrev.x;
    const bz = pCur.z - pPrev.z;
    const bLenSq = bx * bx + bz * bz;
    const tPrev = bLenSq > 1e-5 ? THREE.MathUtils.clamp(((wx - pPrev.x) * bx + (wz - pPrev.z) * bz) / bLenSq, 0, 1) : 1;
    const px = pPrev.x + bx * tPrev;
    const pz = pPrev.z + bz * tPrev;
    const dPrevSq = (wx - px) * (wx - px) + (wz - pz) * (wz - pz);

    let i0, i1, frac, projX, projZ, segLen;
    if (dNextSq <= dPrevSq || (!closed && bestIdx === 0)) {
      i0 = bestIdx;
      i1 = iNext;
      frac = tNext;
      projX = nx;
      projZ = nz;
      segLen = Math.max(0.1, Math.sqrt(aLenSq));
    } else {
      i0 = iPrev;
      i1 = bestIdx;
      frac = tPrev;
      projX = px;
      projZ = pz;
      segLen = Math.max(0.1, Math.sqrt(bLenSq));
    }

    const s0 = samples[i0];
    const s1 = samples[i1];
    const rx = THREE.MathUtils.lerp(s0.right.x, s1.right.x, frac);
    const rz = THREE.MathUtils.lerp(s0.right.z, s1.right.z, frac);
    const rLen = Math.hypot(rx, rz) || 1;
    const lat = ((wx - projX) * rx + (wz - projZ) * rz) / rLen;

    _projOut.i0 = i0;
    _projOut.i1 = i1;
    _projOut.frac = frac;
    _projOut.segLen = segLen;
    _projOut.lat = lat;
    _projOut.bestIdx = bestIdx;
    return _projOut;
  }

  function sampleNearest(worldPos, hintIdx = -1, out = queryOut) {
    const pr = _projectOntoTrack(worldPos.x, worldPos.z, hintIdx, 20);
    const s0 = samples[pr.i0];
    const s1 = samples[pr.i1];
    const sm1 = samples[_wrapSampleIdx(pr.i0 - 1)];
    const sp2 = samples[_wrapSampleIdx(pr.i1 + 1)];
    const frac = pr.frac;

    const interpY = _catmullRom(sm1.point.y, s0.point.y, s1.point.y, sp2.point.y, frac);
    const dyDt = _catmullRomDeriv(sm1.point.y, s0.point.y, s1.point.y, sp2.point.y, frac);
    const slopePitch = Math.atan2(dyDt, pr.segLen);

    out.point.set(
      THREE.MathUtils.lerp(s0.point.x, s1.point.x, frac),
      interpY,
      THREE.MathUtils.lerp(s0.point.z, s1.point.z, frac)
    );
    out.tangent.lerpVectors(s0.tangent, s1.tangent, frac).normalize();
    out.right.lerpVectors(s0.right, s1.right, frac).normalize();
    out.normal.lerpVectors(s0.normal, s1.normal, frac).normalize();
    out.lateralOffset = pr.lat;
    out.absLateral = Math.abs(pr.lat);
    out.offRoad = out.absLateral > roadHalfW;
    out.sampleIdx = pr.bestIdx;
    const p1 = (closed && s1.progress < s0.progress) ? 1.0 : s1.progress;
    const rawProg = THREE.MathUtils.lerp(s0.progress, p1, frac);
    out.progress = closed ? (rawProg % 1.0) : Math.min(1.0, Math.max(0.0, rawProg));
    out.surfaceHeight = interpY + 0.03;
    out.slopePitch = slopePitch;
    const roadU = (pr.lat / (roadHalfW + 0.85) + 1.0) * 0.5;
    const roadV = (s0.dist + pr.segLen * frac) * vScale;
    const seamFade = closed
      ? Math.min(1, Math.min(out.progress, 1 - out.progress) / 0.02)
      : 1.0;
    out.puddleWetness = out.offRoad
      ? 0
      : Math.min(1, samplePuddleWetnessWorld(roadU, worldPos.x, worldPos.z, roadShaderUniforms.uWeatherWetness.value) * seamFade);
    out.isBermEdge = !out.offRoad && out.absLateral > roadHalfW * 0.62;
    return out;
  }

  function sampleWheelGround(wx, wz, hintIdx = -1, bumpScale = 1.0, out = {}) {
    const pr = _projectOntoTrack(wx, wz, hintIdx, 16);
    const s0 = samples[pr.i0];
    const s1 = samples[pr.i1];
    const sm1 = samples[_wrapSampleIdx(pr.i0 - 1)];
    const sp2 = samples[_wrapSampleIdx(pr.i1 + 1)];
    const frac = pr.frac;

    const interpY = _catmullRom(sm1.point.y, s0.point.y, s1.point.y, sp2.point.y, frac);
    const camberAngle = THREE.MathUtils.lerp(s0.camberAngle, s1.camberAngle, frac);

    const lat = pr.lat;
    const absLat = Math.abs(lat);
    const absNorm = absLat / Math.max(roadHalfW, 1);
    const offRoad = absLat > roadHalfW;
    const edgeFactor = THREE.MathUtils.clamp((absNorm - 0.68) / 0.36, 0, 1);
    const rutFactor = offRoad ? 0.0 : evalRoadRutFactor(absNorm);
    const offBlend = THREE.MathUtils.clamp((absNorm - 0.96) / 0.12, 0, 1);
    const profileY = THREE.MathUtils.lerp(evalRoadCrossProfileY(Math.min(1.0, absNorm)), -0.028, offBlend);
    const bankOffsetY = lat * Math.sin(camberAngle);
    // Smooth rolling gravel undulation (no high-frequency 3.8m washboard buzz)
    const baseAmp = THREE.MathUtils.lerp((0.011 + edgeFactor * 0.018 - rutFactor * 0.004) * bumpScale, 0.045 * bumpScale, offBlend);
    const bump =
      (Math.sin(wx * 0.24 + wz * 0.21) * 0.65 +
        Math.cos(wx * 0.52 - wz * 0.45) * 0.35) * baseAmp;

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

  function getUpcomingPacenote(sampleIdx, speedMs = 26) {
    const stepM = totalLength / SAMPLE_COUNT;
    const speedExtraM = THREE.MathUtils.clamp((speedMs - 18) * 3.6, 0, 95);
    const lookAheadM = 120 + speedExtraM; // 120m low speed -> up to 215m at 150+ km/h!
    const minSteps = Math.max(4, Math.round(20 / stepM));
    const maxSteps = Math.max(16, Math.round(lookAheadM / stepM));

    let peakAngle = 0;
    let peakOffset = minSteps;
    let peakSign = 0;
    let crestFound = false;
    let crestOffset = -1;
    let crestType = 0;

    const distToFin = !closed ? (finishIdx - sampleIdx) * stepM : Infinity;
    const curveStep = Math.max(2, Math.round(20 / stepM));
    const spanSteps = Math.max(1, maxSteps - minSteps);
    let peakScore = 0;
    for (let off = minSteps; off <= maxSteps; off += 2) {
      if (!closed && sampleIdx + off + curveStep >= finishIdx) break;
      const i0 = closed ? ((sampleIdx + off) % SAMPLE_COUNT) : Math.min(SAMPLE_COUNT - 1, sampleIdx + off);
      const i2 = closed ? ((sampleIdx + off + curveStep) % SAMPLE_COUNT) : Math.min(SAMPLE_COUNT - 1, sampleIdx + off + curveStep);
      const t0 = samples[i0].tangent;
      const t2 = samples[i2].tangent;

      const crossY = t0.z * t2.x - t0.x * t2.z;
      const dotXZ = t0.x * t2.x + t0.z * t2.z;
      const ang = Math.abs(Math.atan2(crossY, dotXZ));
      const score = ang * (1.0 - 0.35 * ((off - minSteps) / spanSteps));
      if (score > peakScore) {
        peakScore = score;
        peakAngle = ang;
        peakOffset = off;
        peakSign = crossY >= 0 ? -1 : 1;
      }
      if (!crestFound && off < maxSteps * 0.90) {
        if (samples[i0].isJumpCrest || (t0.y > 0.042 && t2.y < -0.018)) {
          crestFound = true;
          crestOffset = off;
          crestType = samples[i0].jumpCrestType || 1;
        }
      }
    }

    const deg = THREE.MathUtils.radToDeg(peakAngle);
    if (!closed && distToFin >= -10 && (distToFin <= 60 || (distToFin <= 175 && deg < 13 && !crestFound))) {
      return {
        grade: 6,
        isHairpin: false,
        isCrest: false,
        isBigJump: false,
        isDoubleCrest: false,
        isBlindCorner: false,
        isFinish: true,
        dir: 0,
        distM: Math.max(10, Math.round(Math.max(0, distToFin) / 10) * 10),
        sampleBucket: finishIdx,
      };
    }
    const useCrestDist = crestFound && (deg < 13 || crestOffset < peakOffset - 2);
    const distM = Math.max(10, Math.round(((useCrestDist ? crestOffset : peakOffset) * stepM) / 10) * 10);

    let grade = 6;
    let isHairpin = false;
    if (deg >= 74) { grade = 1; isHairpin = true; }
    else if (deg >= 60) grade = 1;
    else if (deg >= 46) grade = 2;
    else if (deg >= 33) grade = 3;
    else if (deg >= 22) grade = 4;
    else if (deg >= 13) grade = 5;

    const isBlindCorner = crestFound && (crestType === 4 || (deg >= 22 && peakOffset > crestOffset && peakOffset - crestOffset <= 12));
    const targetOffset = useCrestDist ? crestOffset : peakOffset;
    const targetIdx = closed ? ((sampleIdx + targetOffset) % SAMPLE_COUNT) : Math.min(SAMPLE_COUNT - 1, sampleIdx + targetOffset);
    const sampleBucket = Math.floor(targetIdx / Math.max(4, Math.round(35 / stepM)));

    return {
      grade,
      isHairpin,
      isCrest: crestFound,
      isBigJump: crestFound && crestType === 2,
      isDoubleCrest: crestFound && crestType === 3,
      isBlindCorner,
      dir: deg >= 10 ? peakSign : 0,
      distM,
      crestDistM: crestFound ? Math.max(10, Math.round((crestOffset * stepM) / 10) * 10) : 0,
      sampleBucket,
    };
  }

  // Batch static roadside props, barns, fences, signs & mountain backdrop by material
  // while leaving animated objects (skyDome, clouds, windmill blades, flags, birds, start gantry lights) untouched!
  try {
    mergeStaticMeshesByMaterial(root, (node) => {
      if (node === skyDome || node === cloudsGroup || node === roadMesh) return true;
      const n = (node.name || '').toLowerCase();
      if (n.includes('windmill') || n.includes('blade') || n.includes('rotor') ||
          n.includes('flag') || n.includes('bird') || n.includes('flock') ||
          n.includes('cloud') || n.includes('sky') || n.includes('gantry') ||
          n.includes('start') || n.includes('light') || n.includes('lamp') ||
          n.includes('road') || n.includes('terrain')) {
        return true;
      }
      if (node.userData && (node.userData.animated || node.userData.isDynamic || node.userData.rotor || node.userData.isFlag || node.userData.isBird)) {
        return true;
      }
      return false;
    }, { chunkSize: 380 });
  } catch (_) {}

  return {
    root,
    skyDome,
    obstacleGrid,
    stage,
    seed,
    mode,
    closed,
    startIdx,
    finishIdx,
    startDist: layout.startDist,
    finishDist: layout.finishDist,
    competitiveLength: layout.competitiveLength,
    telemetry: layout.telemetry,
    bounds: layout.bounds,
    samples,
    totalLength,
    roadHalfW,
    wallLimit,
    sampleNearest,
    sampleGroundHeight,
    sampleWheelGround,
    getUpcomingPacenote,
    dispose() {
      disposeTrackRoot(root);
    },
    getSpawnTransform() {
      const sp = samples[startIdx];
      return {
        position: sp.point.clone().add(new THREE.Vector3(0, 0.04, 0)),
        yaw: Math.atan2(sp.tangent.x, sp.tangent.z) + Math.PI,
      };
    },
    setSunsetMode(moodOrBool) {
      const mood = normalizeAtmoMood(moodOrBool);
      if (skyDome && skyDome.userData && skyDome.userData.setMood) skyDome.userData.setMood(mood);
      const p = WORLD_ATMO_PRESETS[mood];
      const u = skyDome.userData?.uniforms;
      if (u) {
        u.uZenith.value.set(p.zenith);
        u.uMidSky.value.set(p.midSky);
        u.uHorizon.value.set(p.horizon);
        u.uSunColor.value.set(p.sunColor);
        skyDome.userData._baseSky = {
          zenith: new THREE.Color(p.zenith),
          midSky: new THREE.Color(p.midSky),
          horizon: new THREE.Color(p.horizon),
          sunColor: new THREE.Color(p.sunColor),
        };
        u.uSunDir.value.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
        if (u.uStarAmount) u.uStarAmount.value = p.starAmount;
        if (u.uCelBandMix) u.uCelBandMix.value = p.celBandMix;
      }
      if (cloudsGroup?.userData) {
        cloudsGroup.userData.baseCloudColor = new THREE.Color(p.cloudTop);
      }
      if (cloudsGroup?.userData?.setMoodColors) {
        cloudsGroup.userData.setMoodColors(p.cloudTop, p.cloudBottom, p.cloudInk);
      } else if (cloudsGroup?.userData?.cloudMat) {
        cloudsGroup.userData.cloudMat.color.setHex(p.cloudTop);
      }
      if (roadMat?.userData?.roadUniforms) {
        const ru = roadMat.userData.roadUniforms;
        ru.uSunDir.value.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
        ru.uSkyReflect.value.setHex(p.roadSkyReflect);
        ru.uSunSpec.value.setHex(p.roadSunSpec);
        setWorldAtmoPreset(mood, ru.uSunDir.value);
      } else {
        setWorldAtmoPreset(mood);
      }
    },
    sunflowerSpots,
    setWeatherState(wState) {
      if (!wState) return;
      const ru = roadMat?.userData?.roadUniforms;
      if (ru) {
        if (ru.uWeatherWetness) ru.uWeatherWetness.value = Math.max(0, Math.min(1, wState.wetness || 0));
        if (ru.uRainIntensity) ru.uRainIntensity.value = Math.max(0, Math.min(1, wState.rainIntensity || 0));
      }
      const su = skyDome?.userData?.uniforms;
      if (su) {
        if (!skyDome.userData._baseSky) {
          skyDome.userData._baseSky = {
            zenith: su.uZenith.value.clone(),
            midSky: su.uMidSky.value.clone(),
            horizon: su.uHorizon.value.clone(),
            sunColor: su.uSunColor.value.clone(),
          };
        }
        const bs = skyDome.userData._baseSky;
        const dark = Math.max(0, Math.min(1, wState.cloudDarkness || 0));
        const flash = Math.max(0, Math.min(1, wState.lightningFlash || 0));
        if (!skyDome.userData._ovZ) {
          skyDome.userData._ovZ = new THREE.Color(0x3a4d63);
          skyDome.userData._ovM = new THREE.Color(0x607387);
          skyDome.userData._ovH = new THREE.Color(0x8a99a8);
          skyDome.userData._ovS = new THREE.Color(0xb8c6d4);
          skyDome.userData._flC = new THREE.Color(0xdcecff);
        }
        const ovT = dark * 0.78;
        su.uZenith.value.copy(bs.zenith).lerp(skyDome.userData._ovZ, ovT).lerp(skyDome.userData._flC, flash * 0.35);
        su.uMidSky.value.copy(bs.midSky).lerp(skyDome.userData._ovM, ovT).lerp(skyDome.userData._flC, flash * 0.32);
        su.uHorizon.value.copy(bs.horizon).lerp(skyDome.userData._ovH, ovT).lerp(skyDome.userData._flC, flash * 0.25);
        su.uSunColor.value.copy(bs.sunColor).lerp(skyDome.userData._ovS, ovT);
      }
      if (cloudsGroup?.userData?.cloudMat) {
        const dark = Math.max(0, Math.min(1, wState.cloudDarkness || 0));
        const flash = Math.max(0, Math.min(1, wState.lightningFlash || 0));
        const lum = Math.min(1.25, (1.0 - dark * 0.56) + flash * 0.65);
        const bc = cloudsGroup.userData.baseCloudColor;
        const br = bc ? bc.r : 1.0, bg = bc ? bc.g : 1.0, bb = bc ? bc.b : 1.0;
        cloudsGroup.userData.cloudMat.color.setRGB(
          br * lum * (1 - dark * 0.08) + flash * 0.25,
          bg * lum * (1 - dark * 0.04) + flash * 0.25,
          bb * lum + flash * 0.28
        );
      }
    },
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
      if (roadMat?.userData?.roadUniforms?.uRainTime) {
        roadMat.userData.roadUniforms.uRainTime.value = timeSec;
      }
      if (cloudsGroup?.userData?.update) {
        cloudsGroup.userData.update(timeSec, playerPos);
      }
      updateGoldenHarvestAnimations(timeSec, playerPos, playerVel, backfirePop);
    },
  };
}
