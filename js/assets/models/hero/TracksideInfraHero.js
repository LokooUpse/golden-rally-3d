import { createHeroFenceSegmentUltra } from '../ultra/HeroTracksideUltra.js';
/**
 * GOLDEN HARVEST RALLY 3D — TracksideInfraHero.js (Wave 3 / v6.8)
 * High-detail stylized cel-shaded trackside infrastructure hero props:
 *  - buildContinuousRanchFenceHero(points, helpers = {})
 *  - buildFestivalFlagPoleHero(colorHex = 0xef4444, worldPos = null, helpers = {})
 *  - buildRallyBollardHero(helpers = {})
 *  - buildTireWallHero(count = 4, helpers = {})
 *
 * ZERO people/spectators. 100% StaticBatcher & Node ESM headless compatible
 * (no window/document access). Pass optional `helpers` from GoldenHarvestWorldPack
 * or CanyonCartoonPack to reuse shared materials, toon gradientMap, addOutlined,
 * and flag animation registration.
 */
import * as THREE from 'three';
import { createRallyTireBarrier } from '../ultra/HeroAtmosphereVFXUltra.js';

let _fallbackGradMap = null;
let _fallbackMats = null;
const _extraMatCache = new WeakMap();

function getFallbackGradMap() {
  if (_fallbackGradMap) return _fallbackGradMap;
  const data = new Uint8Array([
    78, 78, 78, 255,
    152, 152, 152, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _fallbackGradMap = tex;
  return tex;
}

function getBaseMats(helpers) {
  const M = (helpers && (helpers.M || helpers.MAT)) || null;
  const gradMap = (helpers && helpers.gradMap) || getFallbackGradMap();

  if (!_fallbackMats) {
    _fallbackMats = {
      ink: new THREE.MeshBasicMaterial({ color: 0x1e140c, side: THREE.BackSide }),
      woodWarm: new THREE.MeshToonMaterial({ color: 0xd99a50, gradientMap: gradMap }),
      woodDark: new THREE.MeshToonMaterial({ color: 0xa6703d, gradientMap: gradMap }),
      woodBrace: new THREE.MeshToonMaterial({ color: 0xe2b278, gradientMap: gradMap }),
      ironBolt: new THREE.MeshToonMaterial({ color: 0x3a322d, gradientMap: gradMap }),
      postFooting: new THREE.MeshToonMaterial({ color: 0x7b7568, gradientMap: gradMap }),
      creamTrim: new THREE.MeshToonMaterial({ color: 0xf7f0dc, gradientMap: gradMap }),
      barnRed: new THREE.MeshToonMaterial({ color: 0xc93028, gradientMap: gradMap }),
      hayGold: new THREE.MeshToonMaterial({ color: 0xebba46, gradientMap: gradMap }),
      steelLight: new THREE.MeshToonMaterial({ color: 0xbac2cc, gradientMap: gradMap }),
      steelDark: new THREE.MeshToonMaterial({ color: 0x454d57, gradientMap: gradMap }),
      rubber: new THREE.MeshToonMaterial({ color: 0x26292e, gradientMap: gradMap }),
    };
  }

  return {
    gradMap,
    ink: (M && M.ink) || _fallbackMats.ink,
    woodWarm: (M && M.woodWarm) || _fallbackMats.woodWarm,
    woodDark: (M && M.woodDark) || _fallbackMats.woodDark,
    woodBrace: (M && M.woodBrace) || _fallbackMats.woodBrace,
    ironBolt: (M && (M.ironBolt || M.steelDark)) || _fallbackMats.ironBolt,
    postFooting: (M && (M.postFooting || M.concrete)) || _fallbackMats.postFooting,
    creamTrim: (M && (M.creamTrim || M.whiteRally)) || _fallbackMats.creamTrim,
    barnRed: (M && (M.barnRed || M.redRally)) || _fallbackMats.barnRed,
    hayGold: (M && M.hayGold) || _fallbackMats.hayGold,
    steelLight: (M && M.steelLight) || _fallbackMats.steelLight,
    steelDark: (M && M.steelDark) || _fallbackMats.steelDark,
    rubber: (M && M.rubber) || _fallbackMats.rubber,
  };
}

function getExtraMats(gradMap) {
  let cached = _extraMatCache.get(gradMap);
  if (cached) return cached;
  cached = {
    amberReflector: new THREE.MeshToonMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.72,
      gradientMap: gradMap,
    }),
    poleWhite: new THREE.MeshToonMaterial({ color: 0xf1f5f9, gradientMap: gradMap }),
    flagStripe: new THREE.MeshToonMaterial({ color: 0xfefce8, gradientMap: gradMap }),
  };
  Object.values(cached).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  _extraMatCache.set(gradMap, cached);
  return cached;
}

function makeAddOutlined(helpers, mats) {
  if (helpers && typeof helpers.addOutlined === 'function') {
    return helpers.addOutlined;
  }
  return (parent, geo, mat, scaleOut = 1.055, castShadow = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    parent.add(m);
    const out = new THREE.Mesh(geo, mats.ink);
    out.scale.setScalar(scaleOut);
    out.castShadow = false;
    out.receiveShadow = false;
    parent.add(out);
    return m;
  };
}

function addPart(parent, addOutlined, geo, mat, opts = {}) {
  const {
    pos = [0, 0, 0],
    rot = [0, 0, 0],
    scale = [1, 1, 1],
    outline = 1.05,
    castShadow = false,
  } = opts;
  const wrap = new THREE.Group();
  wrap.position.set(pos[0], pos[1], pos[2]);
  if (rot[0] || rot[1] || rot[2]) wrap.rotation.set(rot[0], rot[1], rot[2]);
  if (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1) wrap.scale.set(scale[0], scale[1], scale[2]);
  addOutlined(wrap, geo, mat, outline, castShadow);
  parent.add(wrap);
  return wrap;
}

/**
 * 1. HERO CONTINUOUS RANCH FENCE
 */
export function buildContinuousRanchFenceHero(points, helpers = {}) {
  const g = new THREE.Group();
  g.name = 'ContinuousRanchFenceHeroUltra';
  if (!points || points.length < 2) return g;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const horizLen = Math.hypot(dx, dz);
    if (horizLen < 0.35) continue;

    const segLen = Math.hypot(horizLen, dy);
    const seg = createHeroFenceSegmentUltra(THREE, {
      length: segLen,
      includeEndPost: i === points.length - 2,
      seed: 17 + i * 13
    });
    seg.position.set(p0.x, p0.y, p0.z);
    seg.rotation.order = 'YZX';
    seg.rotation.y = Math.atan2(-dz, dx);
    seg.rotation.z = Math.atan2(dy, horizLen);
    g.add(seg);
  }
  return g;
}

export function buildFestivalFlagPoleHero(colorHex = 0xef4444, worldPos = null, helpers = {}) {
  const g = new THREE.Group();
  g.name = 'FestivalFlagPoleBase';

  const M = getBaseMats(helpers);
  const extra = getExtraMats(M.gradMap);
  const addOutlined = makeAddOutlined(helpers, M);

  const basePadGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.08, 8);
  const baseCollarGeo = new THREE.CylinderGeometry(0.105, 0.15, 0.26, 8);
  addPart(g, addOutlined, basePadGeo, M.ironBolt, { pos: [0, 0.04, 0], outline: 1.07 });
  addPart(g, addOutlined, baseCollarGeo, M.steelDark, { pos: [0, 0.21, 0], outline: 1.07 });

  const lowerMastGeo = new THREE.CylinderGeometry(0.072, 0.082, 1.45, 6);
  const upperMastGeo = new THREE.CylinderGeometry(0.048, 0.068, 2.95, 6);
  const couplerGeo = new THREE.CylinderGeometry(0.076, 0.076, 0.08, 6);
  addPart(g, addOutlined, lowerMastGeo, extra.poleWhite, { pos: [0, 1.06, 0], outline: 1.10 });
  const coupler = new THREE.Mesh(couplerGeo, M.ironBolt);
  coupler.position.y = 1.78;
  g.add(coupler);
  addPart(g, addOutlined, upperMastGeo, M.creamTrim, { pos: [0, 3.24, 0], outline: 1.10 });

  const neckGeo = new THREE.CylinderGeometry(0.062, 0.052, 0.06, 6);
  const finialGeo = new THREE.SphereGeometry(0.12, 8, 6);
  const neck = new THREE.Mesh(neckGeo, M.ironBolt);
  neck.position.y = 4.68;
  g.add(neck);
  addPart(g, addOutlined, finialGeo, M.hayGold, { pos: [0, 4.80, 0], outline: 1.08 });

  const flagPivot = new THREE.Group();
  flagPivot.name = 'FestivalFlagPivot';
  flagPivot.userData = { isFlag: true, animated: true, noMerge: true };
  flagPivot.position.set(0.045, 4.02, 0);
  g.add(flagPivot);

  const sleeveGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.09, 6);
  for (const sy of [-0.28, 0.28]) {
    const sl = new THREE.Mesh(sleeveGeo, M.ironBolt);
    sl.position.set(-0.045, sy, 0);
    flagPivot.add(sl);
  }

  const pLen = 1.75;
  const pH = 0.80;
  const pThick = 0.028;
  const flagGeo = new THREE.BoxGeometry(pLen, pH, pThick, 8, 2, 1);
  flagGeo.translate(pLen * 0.5, 0, 0);
  const pos = flagGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp(x / pLen, 0, 1);
    y *= 1.0 - t * 0.30;
    if (t > 0.86 && Math.abs(y) < 0.14) {
      x -= 0.24 * (1.0 - Math.abs(y) / 0.14) * ((t - 0.86) / 0.14);
    }
    const wave = Math.sin(t * Math.PI * 2.1) * 0.105 * t + Math.sin(t * Math.PI * 4.0) * 0.022 * t;
    pos.setXYZ(i, x, y, z + wave);
  }
  flagGeo.computeVertexNormals();

  const flagMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap: M.gradMap });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.receiveShadow = true;
  flagPivot.add(flagMesh);

  const flagOut = new THREE.Mesh(flagGeo, M.ink);
  flagOut.scale.set(1.022, 1.06, 1.75);
  flagPivot.add(flagOut);

  const stripeW = 0.26;
  const stripeStart = 0.36;
  const stripeGeo = new THREE.BoxGeometry(stripeW, pH * 0.96, pThick + 0.012, 2, 2, 1);
  stripeGeo.translate(stripeStart + stripeW * 0.5, 0, 0);
  const sPos = stripeGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    let y = sPos.getY(i);
    const z = sPos.getZ(i);
    const t = THREE.MathUtils.clamp(x / pLen, 0, 1);
    y *= 1.0 - t * 0.30;
    const wave = Math.sin(t * Math.PI * 2.1) * 0.105 * t + Math.sin(t * Math.PI * 4.0) * 0.022 * t;
    sPos.setXYZ(i, x, y, z + wave);
  }
  stripeGeo.computeVertexNormals();
  const stripeMesh = new THREE.Mesh(stripeGeo, extra.flagStripe);
  stripeMesh.receiveShadow = true;
  flagPivot.add(stripeMesh);

  if (helpers && typeof helpers.registerFlag === 'function') {
    helpers.registerFlag(flagPivot, worldPos);
  }

  return g;
}

/**
 * 3. HERO RALLY BOLLARD
 */
export function buildRallyBollardHero(helpers = {}) {
  const g = new THREE.Group();
  g.name = 'RallyBollardHero';

  const M = getBaseMats(helpers);
  const extra = getExtraMats(M.gradMap);
  const addOutlined = makeAddOutlined(helpers, M);

  const plateGeo = new THREE.CylinderGeometry(0.18, 0.20, 0.04, 8);
  addPart(g, addOutlined, plateGeo, M.ironBolt, { pos: [0, 0.02, 0], outline: 1.07 });

  const boltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.032, 6);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const b = new THREE.Mesh(boltGeo, M.steelLight);
    b.position.set(Math.cos(a) * 0.145, 0.046, Math.sin(a) * 0.145);
    g.add(b);
  }

  const bodyGeo = new THREE.CylinderGeometry(0.105, 0.128, 0.88, 8);
  addPart(g, addOutlined, bodyGeo, M.creamTrim, { pos: [0, 0.48, 0], outline: 1.09 });

  const ringSpecs = [
    { y: 0.34, rTop: 0.121, rBot: 0.125, h: 0.12, mat: M.barnRed },
    { y: 0.56, rTop: 0.115, rBot: 0.119, h: 0.11, mat: M.creamTrim },
    { y: 0.77, rTop: 0.109, rBot: 0.114, h: 0.14, mat: M.barnRed },
  ];
  for (const rs of ringSpecs) {
    const rGeo = new THREE.CylinderGeometry(rs.rTop, rs.rBot, rs.h, 8);
    const rMesh = new THREE.Mesh(rGeo, rs.mat);
    rMesh.position.y = rs.y;
    rMesh.receiveShadow = true;
    g.add(rMesh);
  }

  const collarGeo = new THREE.CylinderGeometry(0.11, 0.114, 0.06, 8);
  addPart(g, addOutlined, collarGeo, M.ironBolt, { pos: [0, 0.94, 0], outline: 1.08 });

  const lensBaseGeo = new THREE.CylinderGeometry(0.062, 0.088, 0.075, 6);
  const lensDomeGeo = new THREE.SphereGeometry(0.062, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const lensBase = new THREE.Mesh(lensBaseGeo, extra.amberReflector);
  lensBase.position.y = 1.005;
  g.add(lensBase);
  const lensDome = new THREE.Mesh(lensDomeGeo, extra.amberReflector);
  lensDome.position.y = 1.04;
  lensDome.scale.set(1, 0.72, 1);
  g.add(lensDome);

  return g;
}

/**
 * 4. HERO TIRE WALL (parameterized Group B stacks with recessed rims & tread grooves)
 */
export function buildTireWallHero(count = 4, helpers = {}) {
  const stackCount = Math.max(2, Math.min(7, Math.round(Number(count) || 5)));
  const wall = createRallyTireBarrier(THREE, stackCount);
  wall.name = 'TireWallHero';
  return wall;
}
