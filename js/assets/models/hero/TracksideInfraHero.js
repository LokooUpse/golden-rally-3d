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
  g.name = 'ContinuousRanchFenceHero';
  if (!points || points.length < 2) return g;

  const M = getBaseMats(helpers);
  const addOutlined = makeAddOutlined(helpers, M);

  const postGeo = new THREE.BoxGeometry(0.24, 1.38, 0.24);
  const footGeo = new THREE.BoxGeometry(0.32, 0.16, 0.32);
  const collarGeo = new THREE.BoxGeometry(0.30, 0.055, 0.30);
  const capGeo = new THREE.CylinderGeometry(0.11, 0.20, 0.085, 4);
  capGeo.rotateY(Math.PI / 4);
  const strapGeo = new THREE.BoxGeometry(0.275, 0.06, 0.275);
  const boltGeo = new THREE.BoxGeometry(0.055, 0.045, 0.045);
  const railGeo = new THREE.BoxGeometry(0.11, 0.165, 1.0);
  const braceGeo = new THREE.BoxGeometry(0.075, 0.105, 1.0);

  const railHeights = [0.44, 0.94];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(points.length - 1, i + 1)];
    const postYaw = Math.atan2(pNext.x - pPrev.x, pNext.z - pPrev.z);

    const tiltZ = Math.sin(i * 2.37 + p.x * 0.3) * 0.032;
    const tiltX = Math.cos(i * 1.91 + p.z * 0.3) * 0.022;
    const hVar = Math.sin(i * 3.13) * 0.03;

    const postGroup = new THREE.Group();
    postGroup.position.set(p.x, p.y, p.z);
    postGroup.rotation.order = 'YXZ';
    postGroup.rotation.y = postYaw;

    addPart(postGroup, addOutlined, footGeo, M.postFooting, { pos: [0, 0.05, 0], outline: 1.07 });

    const timber = new THREE.Group();
    timber.rotation.set(tiltX, 0, tiltZ);

    addPart(timber, addOutlined, postGeo, M.woodWarm, { pos: [0, 0.56 + hVar * 0.5, 0], outline: 1.08 });
    addPart(timber, addOutlined, collarGeo, M.woodDark, { pos: [0, 1.245 + hVar, 0], outline: 1.075 });
    addPart(timber, addOutlined, capGeo, M.woodDark, { pos: [0, 1.31 + hVar, 0], outline: 1.085 });

    for (const ry of railHeights) {
      addPart(timber, addOutlined, strapGeo, M.ironBolt, { pos: [0, ry, 0], outline: 1.07 });
      const bL = new THREE.Mesh(boltGeo, M.steelLight);
      bL.position.set(-0.145, ry, 0);
      timber.add(bL);
      const bR = new THREE.Mesh(boltGeo, M.steelLight);
      bR.position.set(0.145, ry, 0);
      timber.add(bR);
    }

    postGroup.add(timber);
    g.add(postGroup);

    if (i < points.length - 1) {
      const q = points[i + 1];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const dz = q.z - p.z;
      const horizLen = Math.hypot(dx, dz);
      const segLen = Math.hypot(dx, dy, dz);
      if (segLen < 0.2) continue;

      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(dy, Math.max(0.001, horizLen));
      const mx = (p.x + q.x) * 0.5;
      const my = (p.y + q.y) * 0.5;
      const mz = (p.z + q.z) * 0.5;

      for (const ry of railHeights) {
        const railHolder = new THREE.Group();
        railHolder.position.set(mx, my + ry, mz);
        railHolder.rotation.order = 'YXZ';
        railHolder.rotation.y = yaw;
        railHolder.rotation.x = pitch;

        const rMesh = new THREE.Mesh(railGeo, M.woodWarm);
        rMesh.scale.set(1, 1, segLen + 0.06);
        rMesh.receiveShadow = true;
        railHolder.add(rMesh);

        const rOut = new THREE.Mesh(railGeo, M.ink);
        rOut.scale.set(1.22, 1.20, segLen + 0.10);
        railHolder.add(rOut);

        g.add(railHolder);
      }

      let isCorner = false;
      if (i > 0) {
        const prev = points[i - 1];
        const px = p.x - prev.x;
        const pz = p.z - prev.z;
        const pLen = Math.hypot(px, pz);
        if (pLen > 0.2 && horizLen > 0.2) {
          const cosAng = (px * dx + pz * dz) / (pLen * horizLen);
          if (cosAng < 0.95) isCorner = true;
        }
      }
      const isBracedBay = (i === 0) || (i === points.length - 2) || isCorner || (i % 3 === 1);
      if (isBracedBay && segLen > 1.2) {
        const flipDir = (i % 2 === 0) ? 1 : -1;
        const y0 = flipDir > 0 ? 0.36 : 0.96;
        const y1 = flipDir > 0 ? 0.96 : 0.36;
        const bdy = (q.y + y1) - (p.y + y0);
        const bLen = Math.hypot(dx, bdy, dz);
        const bPitch = -Math.atan2(bdy, Math.max(0.001, horizLen));

        const braceHolder = new THREE.Group();
        braceHolder.position.set(mx, (p.y + y0 + q.y + y1) * 0.5, mz);
        braceHolder.rotation.order = 'YXZ';
        braceHolder.rotation.y = yaw;
        braceHolder.rotation.x = bPitch;

        const bMesh = new THREE.Mesh(braceGeo, M.woodBrace);
        bMesh.scale.set(1, 1, Math.max(0.4, bLen - 0.18));
        bMesh.receiveShadow = true;
        braceHolder.add(bMesh);

        const bOut = new THREE.Mesh(braceGeo, M.ink);
        bOut.scale.set(1.26, 1.24, Math.max(0.4, bLen - 0.14));
        braceHolder.add(bOut);

        g.add(braceHolder);
      }
    }
  }

  return g;
}

/**
 * 2. HERO FESTIVAL FLAG POLE
 */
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
  const g = new THREE.Group();
  g.name = 'TireWallHero';

  const M = getBaseMats(helpers);
  const addOutlined = makeAddOutlined(helpers, M);

  const stackCount = Math.max(2, Math.min(6, Math.round(Number(count) || 4)));
  const spacing = 0.78;
  const totalSpan = (stackCount - 1) * spacing;
  const startX = -totalSpan * 0.5;

  const tireGeo = new THREE.TorusGeometry(0.28, 0.165, 6, 8);
  tireGeo.rotateX(Math.PI / 2);
  const rimLipGeo = new THREE.CylinderGeometry(0.185, 0.185, 0.08, 6, 1, true);
  const treadGeo = new THREE.CylinderGeometry(0.448, 0.448, 0.045, 8, 1, true);

  const tireStepY = 0.32;
  const baseCenterY = 0.165;

  for (let i = 0; i < stackCount; i++) {
    const sx = startX + i * spacing;
    const sz = i % 2 === 0 ? -0.04 : 0.03;
    const tiers = i === stackCount - 1 ? 2 : 3;
    const stackH = (tiers - 1) * tireStepY + 0.31;

    const coreGeo = new THREE.CylinderGeometry(0.175, 0.175, stackH, 6);
    const core = new THREE.Mesh(coreGeo, M.rubber);
    core.position.set(sx, stackH * 0.5, sz);
    core.receiveShadow = true;
    g.add(core);

    for (let k = 0; k < tiers; k++) {
      const ty = baseCenterY + k * tireStepY;
      const yaw = (k % 2 === 0 ? 0.12 : -0.14) + sx * 0.05;
      const isRed = (i + k) % 2 === 0;
      const tireMat = isRed ? M.barnRed : M.creamTrim;

      addPart(g, addOutlined, tireGeo, tireMat, {
        pos: [sx, ty, sz],
        rot: [0, yaw, 0],
        outline: 1.045,
        castShadow: true,
      });

      const tread = new THREE.Mesh(treadGeo, M.rubber);
      tread.position.set(sx, ty, sz);
      tread.rotation.y = yaw;
      g.add(tread);

      if (k === tiers - 1) {
        const rim = new THREE.Mesh(rimLipGeo, M.steelLight);
        rim.position.set(sx, ty + 0.11, sz);
        g.add(rim);
      }
    }
  }

  const fullStrapW = totalSpan + 0.88;
  const upperBackW = Math.max(0.88, (stackCount - 2) * spacing + 0.88);
  const fullStrapGeo = new THREE.BoxGeometry(fullStrapW, 0.055, 0.03);
  const upperBackGeo = new THREE.BoxGeometry(upperBackW, 0.055, 0.03);
  const clampGeo = new THREE.BoxGeometry(0.085, 0.48, 0.045);
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.04, 6);
  boltGeo.rotateX(Math.PI / 2);

  addPart(g, addOutlined, fullStrapGeo, M.steelLight, { pos: [0, 0.28, 0.455], outline: 1.04 });
  addPart(g, addOutlined, fullStrapGeo, M.steelLight, { pos: [0, 0.61, 0.455], outline: 1.04 });
  addPart(g, addOutlined, fullStrapGeo, M.steelLight, { pos: [0, 0.28, -0.455], outline: 1.04 });
  addPart(g, addOutlined, upperBackGeo, M.steelLight, { pos: [-spacing * 0.5, 0.66, -0.455], outline: 1.04 });

  for (let i = 0; i < stackCount - 1; i++) {
    const cx = startX + (i + 0.5) * spacing;
    addPart(g, addOutlined, clampGeo, M.steelDark, { pos: [cx, 0.44, -0.47], outline: 1.05 });
    for (const by of [0.28, 0.62]) {
      const bolt = new THREE.Mesh(boltGeo, M.steelLight);
      bolt.position.set(cx, by, -0.495);
      g.add(bolt);
    }
  }

  return g;
}
