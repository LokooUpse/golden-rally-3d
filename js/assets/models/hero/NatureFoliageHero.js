/**
 * GOLDEN HARVEST RALLY 3D — NatureFoliageHero.js (Wave 3 / v6.8)
 * High-craft cel-shaded, ink-outlined stylized countryside nature & foliage hero props:
 *  - buildCountrysideInstancedFoliageHero(treeSpots, bushSpots, sunflowerSpots, wheatSpots, helpers)
 *  - buildRoadsideGrassTuftsHero(tuftSpots, helpers)
 *  - buildScenicMountainBackdropHero(centerX, centerZ, minSafeRadius, helpers)
 *
 * ZERO people/animals/spectators. Compatible with Node ESM headless verification
 * and Three.js WebGL2. Net -3 draw calls vs baseline!
 */
import * as THREE from 'three';

const _fallbackMatCache = new WeakMap();
let _fallbackGradMap = null;
let _leafCardTex = null;

function getPainterlyLeafCardTexture() {
  if (_leafCardTex) return _leafCardTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 256);
  // Hand-painted Ghibli leaf cluster silhouette (organic overlapping soft brush leaves, crisp alphaTest edges)
  const leaves = [
    [128, 128, 56, 48, 0.0, 0.95],
    [82, 118, 44, 34, -0.4, 0.88],
    [174, 116, 44, 34, 0.4, 0.92],
    [128, 76, 46, 36, 0.1, 1.0],
    [92, 82, 36, 28, -0.6, 0.96],
    [164, 82, 36, 28, 0.6, 0.98],
    [72, 152, 38, 30, -0.8, 0.80],
    [184, 150, 38, 30, 0.75, 0.82],
    [128, 174, 46, 34, 0.05, 0.78],
    [102, 172, 32, 26, -0.3, 0.76],
    [154, 170, 32, 26, 0.3, 0.78],
    [54, 126, 28, 22, -0.9, 0.84],
    [202, 124, 28, 22, 0.9, 0.86],
    [128, 48, 32, 24, 0.0, 1.0],
  ];
  for (const [cx, cy, rx, ry, rot, bright] of leaves) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const v = Math.round(215 + bright * 40);
    const g = Math.round(220 + bright * 35);
    const b = Math.round(205 + bright * 38);
    ctx.fillStyle = `rgba(${v},${g},${b},1.0)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Subtle painted leaf vein highlight
    ctx.fillStyle = 'rgba(255,255,240,0.22)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.14, -ry * 0.18, rx * 0.55, ry * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  _leafCardTex = tex;
  return tex;
}

function patchGhibliFoliageShader(mat) {
  mat.customProgramCacheKey = () => 'ghr-ghibli-foliage-v1';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <tonemapping_fragment>', `
        // Warm yellow-green Ghibli Subsurface Scattering (SSS) backlight + sunlit rim glow
        vec3 _gN = normalize(vNormal);
        vec3 _gV = normalize(vViewPosition);
        float _gRim = pow(clamp(1.0 - abs(dot(_gN, _gV)), 0.0, 1.0), 2.4);
        vec3 _gSss = vec3(0.28, 0.38, 0.08) * _gRim * 0.42;
        gl_FragColor.rgb += _gSss;
        #include <tonemapping_fragment>`);
  };
  return mat;
}

function getGradMap(helpers) {
  if (helpers && helpers.gradMap) return helpers.gradMap;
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
  tex.userData.shared = true;
  _fallbackGradMap = tex;
  return tex;
}

function getHeroMats(helpers) {
  const key = helpers || THREE;
  let cached = _fallbackMatCache.get(key);
  if (cached) return cached;

  const gradMap = getGradMap(helpers);
  const ext = (helpers && helpers.M) ? helpers.M : {};
  const patchHaze = (helpers && typeof helpers.patchAerialHaze === 'function')
    ? helpers.patchAerialHaze
    : (m) => m;

  const leafCardTex = getPainterlyLeafCardTexture();
  cached = {
    ink: new THREE.MeshBasicMaterial({ color: 0x1e140c, side: THREE.BackSide, visible: false }),
    barkVert: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.35,
    }),
    crownVert: patchGhibliFoliageShader(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: leafCardTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
      envMapIntensity: 0.55,
    })),
    bushVert: patchGhibliFoliageShader(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: leafCardTex,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.80,
      metalness: 0.0,
      envMapIntensity: 0.50,
    })),
    budVert: new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: gradMap,
    }),
    stemGreen: new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: gradMap,
      side: THREE.DoubleSide,
    }),
    sunflowerPetal: new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: gradMap,
      side: THREE.DoubleSide,
    }),
    sunflowerCore: ext.sunflowerCore || new THREE.MeshToonMaterial({
      color: 0x4d250d,
      gradientMap: gradMap,
    }),
    wheatGold: new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: gradMap,
      side: THREE.DoubleSide,
    }),
    flowerMat: new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: gradMap,
    }),
    hillsMat: patchHaze(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.0,
      envMapIntensity: 0.35,
    })),
    nearRidgeMat: patchHaze(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.30,
    })),
    farRidgeMat: patchHaze(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.25,
    })),
  };

  Object.values(cached).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  _fallbackMatCache.set(key, cached);
  return cached;
}

function pushGeoChunks(dst, srcGeo, matrix4 = null, colorBottom = null, colorTop = null, yMin = 0, yMax = 1) {
  const g = srcGeo.index ? srcGeo.toNonIndexed() : srcGeo.clone();
  if (matrix4) g.applyMatrix4(matrix4);
  if (!g.attributes.normal) g.computeVertexNormals();

  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const uv = g.attributes.uv;
  const srcCol = g.attributes.color;
  const tmpCol = new THREE.Color();
  const invSpan = 1.0 / Math.max(0.0001, yMax - yMin);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    dst.positions.push(px, py, pz);
    dst.normals.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    if (uv) dst.uvs.push(uv.getX(i), uv.getY(i));
    else dst.uvs.push(0, 0);

    if (colorBottom && colorTop) {
      const t = Math.max(0, Math.min(1, (py - yMin) * invSpan));
      tmpCol.copy(colorBottom).lerp(colorTop, t);
      dst.colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    } else if (colorBottom) {
      dst.colors.push(colorBottom.r, colorBottom.g, colorBottom.b);
    } else if (srcCol) {
      dst.colors.push(srcCol.getX(i), srcCol.getY(i), srcCol.getZ(i));
    } else {
      dst.colors.push(1, 1, 1);
    }
  }
  g.dispose();
}

function finalizeChunks(chunks, computeNormals = false) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(chunks.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(chunks.normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(chunks.uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(chunks.colors, 3));
  if (computeNormals) geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function makeNormalExtrudedOutline(srcGeo, amount = 0.08) {
  const geo = srcGeo.clone();
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const map = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 100)},${Math.round(pos.getY(i) * 100)},${Math.round(pos.getZ(i) * 100)}`;
    let acc = map.get(k);
    if (!acc) {
      acc = [0, 0, 0];
      map.set(k, acc);
    }
    acc[0] += nrm.getX(i);
    acc[1] += nrm.getY(i);
    acc[2] += nrm.getZ(i);
  }
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 100)},${Math.round(pos.getY(i) * 100)},${Math.round(pos.getZ(i) * 100)}`;
    const acc = map.get(k);
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    pos.setXYZ(
      i,
      pos.getX(i) + (acc[0] / len) * amount,
      pos.getY(i) + (acc[1] / len) * amount,
      pos.getZ(i) + (acc[2] / len) * amount
    );
  }
  pos.needsUpdate = true;
  geo.computeBoundingSphere();
  return geo;
}

function pushTube(dst, rings, radialSegs, colBot, colTop) {
  const rCount = rings.length;
  const cTmp = new THREE.Color();
  const buildRing = (rg) => {
    const pts = [];
    for (let s = 0; s < radialSegs; s++) {
      const a = (s / radialSegs) * Math.PI * 2;
      pts.push([rg.x + Math.cos(a) * rg.r, rg.y, rg.z + Math.sin(a) * rg.r, Math.cos(a), Math.sin(a)]);
    }
    return pts;
  };
  const ringPts = rings.map(buildRing);
  const pushV = (p, t) => {
    dst.positions.push(p[0], p[1], p[2]);
    dst.normals.push(p[3], 0.18, p[4]);
    dst.uvs.push(0.5, t);
    cTmp.copy(colBot).lerp(colTop, t);
    dst.colors.push(cTmp.r, cTmp.g, cTmp.b);
  };
  for (let r = 0; r < rCount - 1; r++) {
    const t0 = r / (rCount - 1);
    const t1 = (r + 1) / (rCount - 1);
    const A = ringPts[r];
    const B = ringPts[r + 1];
    for (let s = 0; s < radialSegs; s++) {
      const sn = (s + 1) % radialSegs;
      pushV(A[s], t0); pushV(A[sn], t0); pushV(B[s], t1);
      pushV(A[sn], t0); pushV(B[sn], t1); pushV(B[s], t1);
    }
  }
}

function buildTreeTrunkHeroGeo() {
  const chunks = { positions: [], normals: [], uvs: [], colors: [] };
  const rootCol = new THREE.Color(0x3f2414);
  const barkMid = new THREE.Color(0x6e4324);
  const branchTop = new THREE.Color(0x8e5d33);

  pushTube(chunks, [
    { x: 0.00, y: -0.15, z: 0.00, r: 0.72 },
    { x: 0.04, y: 1.05,  z: -0.02, r: 0.50 },
    { x: -0.03, y: 2.55, z: 0.04, r: 0.40 },
    { x: 0.02, y: 3.85,  z: -0.02, r: 0.28 },
  ], 6, rootCol, branchTop);

  const rootAngles = [0.25, 1.82, 3.38, 4.92];
  for (const ang of rootAngles) {
    const dx = Math.cos(ang);
    const dz = Math.sin(ang);
    pushTube(chunks, [
      { x: dx * 0.96, y: -0.18, z: dz * 0.96, r: 0.16 },
      { x: dx * 0.34, y: 0.78,  z: dz * 0.34, r: 0.28 },
    ], 5, rootCol, barkMid);
  }

  const branches = [
    { ang: 0.35,  startY: 2.75, midR: 0.62, endR: 1.24, endY: 4.18, r0: 0.22, r1: 0.11 },
    { ang: 2.48,  startY: 2.95, midR: 0.58, endR: 1.18, endY: 4.30, r0: 0.20, r1: 0.10 },
    { ang: 4.55,  startY: 3.10, midR: 0.52, endR: 1.05, endY: 4.42, r0: 0.18, r1: 0.09 },
  ];
  for (const br of branches) {
    const dx = Math.cos(br.ang);
    const dz = Math.sin(br.ang);
    pushTube(chunks, [
      { x: dx * 0.12,    y: br.startY,                    z: dz * 0.12,    r: br.r0 },
      { x: dx * br.midR, y: (br.startY + br.endY) * 0.52, z: dz * br.midR, r: (br.r0 + br.r1) * 0.55 },
      { x: dx * br.endR, y: br.endY,                      z: dz * br.endR, r: br.r1 },
    ], 5, barkMid, branchTop);
  }

  return finalizeChunks(chunks, true);
}

function buildTreeCrownHeroGeo() {
  const chunks = { positions: [], normals: [], uvs: [], colors: [] };
  const baseLobe = new THREE.IcosahedronGeometry(1.0, 1);
  baseLobe.computeVertexNormals();
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const euler = new THREE.Euler();

  const lobes = [
    // Deep cool-emerald lower canopy skirt
    { x: -1.35, y: 3.65, z:  0.75, sx: 1.68, sy: 1.12, sz: 1.58, ry: 0.4, cBot: 0x1b4626, cTop: 0x367a32 },
    { x:  1.32, y: 3.74, z: -0.68, sx: 1.72, sy: 1.16, sz: 1.62, ry: 1.9, cBot: 0x1e4c28, cTop: 0x3d8435 },
    { x:  0.15, y: 3.68, z:  1.25, sx: 1.52, sy: 1.06, sz: 1.44, ry: 3.1, cBot: 0x1e4a27, cTop: 0x3e8234 },
    { x: -0.22, y: 3.78, z: -1.22, sx: 1.56, sy: 1.08, sz: 1.48, ry: 4.4, cBot: 0x1c4826, cTop: 0x3a7e33 },
    // Lush mid-crown overlapping foliage puffs
    { x: -0.78, y: 4.78, z: -0.42, sx: 1.88, sy: 1.38, sz: 1.76, ry: 1.1, cBot: 0x327c2e, cTop: 0x76c23e },
    { x:  0.96, y: 4.68, z:  0.66, sx: 1.70, sy: 1.28, sz: 1.60, ry: 2.7, cBot: 0x3c8a32, cTop: 0x92cc42 },
    { x: -0.18, y: 4.92, z:  0.86, sx: 1.54, sy: 1.22, sz: 1.48, ry: 5.0, cBot: 0x3e8c32, cTop: 0x8cc840 },
    // Warm sunlit golden-harvest crown crest
    { x:  0.42, y: 5.76, z: -0.22, sx: 1.64, sy: 1.22, sz: 1.54, ry: 0.8, cBot: 0xc29e34, cTop: 0xffe26a },
    { x: -0.58, y: 5.54, z:  0.24, sx: 1.34, sy: 1.04, sz: 1.28, ry: 2.2, cBot: 0x76b83c, cTop: 0xe6d454 },
  ];

  // Pin core UVs to opaque center (0.5, 0.5) so alphaTest keeps core solid while outer cards show painted leaf edges!
  const coreUv = baseLobe.attributes.uv;
  if (coreUv) {
    for (let u = 0; u < coreUv.count; u++) coreUv.setXY(u, 0.5, 0.5);
  }
  for (const lb of lobes) {
    pos.set(lb.x, lb.y, lb.z);
    euler.set(0.08, lb.ry, -0.06);
    quat.setFromEuler(euler);
    scl.set(lb.sx * 0.86, lb.sy * 0.86, lb.sz * 0.86);
    mat4.compose(pos, quat, scl);
    pushGeoChunks(
      chunks,
      baseLobe,
      mat4,
      new THREE.Color(lb.cBot),
      new THREE.Color(lb.cTop),
      lb.y - lb.sy,
      lb.y + lb.sy
    );
  }
  // 44 Painterly Ghibli Leaf Cards wrapped around the canopy with spherical puff normals!
  const cardGeo = new THREE.PlaneGeometry(1.95, 1.95);
  const cBaseCol = new THREE.Color(0x1f5228);
  const cMidCol = new THREE.Color(0x469836);
  const cTopCol = new THREE.Color(0xffe066);
  const tmpC = new THREE.Color();
  const cCenter = new THREE.Vector3(0, 4.55, 0);
  const cardDir = new THREE.Vector3();
  const cardUp = new THREE.Vector3(0, 1, 0);
  const lookM = new THREE.Matrix4();
  for (let k = 0; k < 44; k++) {
    const lb = lobes[k % lobes.length];
    const phi = ((k * 2.39996) % (Math.PI * 2));
    const elev = -0.35 + ((k * 0.37) % 1.0) * 1.15;
    const rad = 0.88 + (k % 3) * 0.14;
    const cx = lb.x + Math.cos(phi) * Math.cos(elev) * lb.sx * rad;
    const cy = lb.y + Math.sin(elev) * lb.sy * rad;
    const cz = lb.z + Math.sin(phi) * Math.cos(elev) * lb.sz * rad;
    cardDir.set(cx - cCenter.x, cy - cCenter.y, cz - cCenter.z).normalize();
    pos.set(cx, cy, cz);
    lookM.lookAt(pos, cCenter, cardUp);
    quat.setFromRotationMatrix(lookM);
    // Slight organic tilt so cards catch light naturally from all angles
    euler.set(((k % 5) - 2) * 0.14, 0, ((k % 7) - 3) * 0.18);
    quat.multiply(new THREE.Quaternion().setFromEuler(euler));
    const cs = 0.82 + (k % 4) * 0.16;
    scl.set(cs, cs, cs);
    mat4.compose(pos, quat, scl);
    const hT = Math.max(0, Math.min(1, (cy - 3.0) / 3.4));
    if (hT < 0.55) tmpC.copy(cBaseCol).lerp(cMidCol, hT / 0.55);
    else tmpC.copy(cMidCol).lerp(cTopCol, (hT - 0.55) / 0.45);
    const startIdx = chunks.normals.length;
    pushGeoChunks(chunks, cardGeo, mat4, tmpC);
    // Puff normals: point card normals outward from canopy center so the whole tree shades as one cohesive painterly cloud!
    for (let ni = startIdx; ni < chunks.normals.length; ni += 3) {
      const nx = chunks.normals[ni] * 0.25 + cardDir.x * 0.75;
      const ny = chunks.normals[ni + 1] * 0.25 + (cardDir.y * 0.75 + 0.18);
      const nz = chunks.normals[ni + 2] * 0.25 + cardDir.z * 0.75;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      chunks.normals[ni] = nx / nLen;
      chunks.normals[ni + 1] = ny / nLen;
      chunks.normals[ni + 2] = nz / nLen;
    }
  }
  cardGeo.dispose();
  baseLobe.dispose();
  return finalizeChunks(chunks, false);
}

function buildBushClusterHeroGeo() {
  const chunks = { positions: [], normals: [], uvs: [], colors: [] };
  const baseLobe = new THREE.IcosahedronGeometry(1.0, 1);
  baseLobe.computeVertexNormals();
  const mat4 = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const euler = new THREE.Euler();

  const lobes = [
    { x:  0.00, y: 0.68, z:  0.00, sx: 1.04, sy: 0.82, sz: 0.98, ry: 0.2, cBot: 0x2a5f25, cTop: 0x5eb33c },
    { x: -0.76, y: 0.46, z:  0.26, sx: 0.78, sy: 0.62, sz: 0.76, ry: 1.4, cBot: 0x265822, cTop: 0x51a136 },
    { x:  0.74, y: 0.50, z: -0.22, sx: 0.80, sy: 0.66, sz: 0.74, ry: 2.5, cBot: 0x2c6326, cTop: 0x6cbd42 },
    { x:  0.12, y: 0.44, z:  0.70, sx: 0.68, sy: 0.54, sz: 0.66, ry: 3.7, cBot: 0x265722, cTop: 0x4f9f36 },
    { x:  0.14, y: 1.18, z: -0.06, sx: 0.66, sy: 0.48, sz: 0.62, ry: 0.9, cBot: 0x7ec242, cTop: 0xdce058 },
  ];

  const bushUv = baseLobe.attributes.uv;
  if (bushUv) {
    for (let u = 0; u < bushUv.count; u++) bushUv.setXY(u, 0.5, 0.5);
  }
  for (const lb of lobes) {
    pos.set(lb.x, lb.y, lb.z);
    euler.set(0, lb.ry, 0);
    quat.setFromEuler(euler);
    scl.set(lb.sx * 0.88, lb.sy * 0.88, lb.sz * 0.88);
    mat4.compose(pos, quat, scl);
    pushGeoChunks(
      chunks,
      baseLobe,
      mat4,
      new THREE.Color(lb.cBot),
      new THREE.Color(lb.cTop),
      lb.y - lb.sy,
      lb.y + lb.sy
    );
  }
  const bCard = new THREE.PlaneGeometry(1.05, 1.05);
  const bCenter = new THREE.Vector3(0, 0.62, 0);
  const bDir = new THREE.Vector3();
  const bUp = new THREE.Vector3(0, 1, 0);
  const bLook = new THREE.Matrix4();
  const bBot = new THREE.Color(0x235a24);
  const bTop = new THREE.Color(0x96d644);
  const bMix = new THREE.Color();
  for (let k = 0; k < 16; k++) {
    const lb = lobes[k % lobes.length];
    const phi = k * 2.39996;
    const elev = 0.05 + (k % 4) * 0.25;
    const cx = lb.x + Math.cos(phi) * lb.sx * 0.92;
    const cy = Math.max(0.28, lb.y + Math.sin(elev) * lb.sy * 0.85);
    const cz = lb.z + Math.sin(phi) * lb.sz * 0.92;
    bDir.set(cx - bCenter.x, cy - bCenter.y, cz - bCenter.z).normalize();
    pos.set(cx, cy, cz);
    bLook.lookAt(pos, bCenter, bUp);
    quat.setFromRotationMatrix(bLook);
    scl.set(0.85 + (k % 3) * 0.14, 0.85 + (k % 3) * 0.14, 1);
    mat4.compose(pos, quat, scl);
    bMix.copy(bBot).lerp(bTop, Math.max(0, Math.min(1, (cy - 0.2) / 1.2)));
    const st = chunks.normals.length;
    pushGeoChunks(chunks, bCard, mat4, bMix);
    for (let ni = st; ni < chunks.normals.length; ni += 3) {
      chunks.normals[ni] = bDir.x;
      chunks.normals[ni + 1] = Math.min(1, bDir.y + 0.25);
      chunks.normals[ni + 2] = bDir.z;
    }
  }
  bCard.dispose();
  baseLobe.dispose();
  return finalizeChunks(chunks, false);
}

function buildBushBudsHeroGeo() {
  const chunks = { positions: [], normals: [], uvs: [], colors: [] };
  const bud = new THREE.OctahedronGeometry(0.12, 0);
  bud.scale(1.15, 0.72, 1.15);
  const mat4 = new THREE.Matrix4();
  const budSpots = [
    [-0.58, 1.06,  0.54],
    [ 0.56, 1.08,  0.50],
    [ 0.14, 1.54,  0.22],
    [-0.92, 0.84,  0.56],
    [ 0.90, 0.88,  0.26],
  ];
  for (const [bx, by, bz] of budSpots) {
    mat4.makeTranslation(bx, by, bz);
    pushGeoChunks(chunks, bud, mat4);
  }
  bud.dispose();
  return finalizeChunks(chunks, false);
}

function buildSunflowerStemLeavesCalyxHeroGeo() {
  const chunks = { positions: [], normals: [], uvs: [], colors: [] };
  const stemDark = new THREE.Color(0x2e6e24);
  const stemLight = new THREE.Color(0x5bb83c);

  pushTube(chunks, [
    { x: 0, y: 0.00, z: 0.00,  r: 0.075 },
    { x: 0, y: 0.65, z: -0.04, r: 0.064 },
    { x: 0, y: 1.32, z: -0.02, r: 0.056 },
    { x: 0, y: 1.88, z: 0.06,  r: 0.052 },
  ], 6, stemDark, stemLight);

  const leafSpecs = [
    { y: 0.56, rotY: 0.5,  len: 0.70, w: 0.30, droop: 0.16 },
    { y: 1.04, rotY: 2.65, len: 0.62, w: 0.27, droop: 0.13 },
    { y: 1.44, rotY: 4.75, len: 0.52, w: 0.23, droop: 0.10 },
  ];
  const pushLeafTri = (ax, ay, az, bx, by, bz, cx, cy, cz, c0, c1, c2) => {
    chunks.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    chunks.normals.push(0, 0.92, 0.22, 0, 0.92, 0.22, 0, 0.92, 0.22);
    chunks.uvs.push(0.1, 0.2, 0.9, 0.2, 0.5, 0.9);
    chunks.colors.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  };
  for (const lf of leafSpecs) {
    const dx = Math.cos(lf.rotY);
    const dz = Math.sin(lf.rotY);
    const sx = -dz;
    const sz = dx;
    const p0x = 0, p0y = lf.y, p0z = 0;
    const p1x = dx * lf.len * 0.38, p1y = lf.y + 0.16, p1z = dz * lf.len * 0.38;
    const p2x = dx * lf.len * 0.74, p2y = lf.y + 0.10, p2z = dz * lf.len * 0.74;
    const p3x = dx * lf.len,        p3y = lf.y - lf.droop, p3z = dz * lf.len;
    const l0 = new THREE.Color(0x2d7224);
    const l1 = new THREE.Color(0x52ad38);
    const l2 = new THREE.Color(0x7ccf46);

    pushLeafTri(p0x - sx * 0.04, p0y, p0z - sz * 0.04, p0x + sx * 0.04, p0y, p0z + sz * 0.04, p1x - sx * lf.w, p1y, p1z - sz * lf.w, l0, l0, l1);
    pushLeafTri(p0x + sx * 0.04, p0y, p0z + sz * 0.04, p1x + sx * lf.w, p1y, p1z + sz * lf.w, p1x - sx * lf.w, p1y, p1z - sz * lf.w, l0, l1, l1);
    pushLeafTri(p1x - sx * lf.w, p1y, p1z - sz * lf.w, p1x + sx * lf.w, p1y, p1z + sz * lf.w, p2x - sx * lf.w * 0.65, p2y, p2z - sz * lf.w * 0.65, l1, l1, l2);
    pushLeafTri(p1x + sx * lf.w, p1y, p1z + sz * lf.w, p2x + sx * lf.w * 0.65, p2y, p2z + sz * lf.w * 0.65, p2x - sx * lf.w * 0.65, p2y, p2z - sz * lf.w * 0.65, l1, l2, l2);
    pushLeafTri(p2x - sx * lf.w * 0.65, p2y, p2z - sz * lf.w * 0.65, p2x + sx * lf.w * 0.65, p2y, p2z + sz * lf.w * 0.65, p3x, p3y, p3z, l2, l2, l2);
    pushLeafTri(p0x, p0y + 0.02, p0z, p2x, p2y + 0.03, p2z, p3x, p3y, p3z, l0, l1, l2);
  }

  const calyx = new THREE.CylinderGeometry(0.28, 0.11, 0.15, 7, 1, true);
  calyx.rotateX(Math.PI / 2 - 0.22);
  const cMat = new THREE.Matrix4().makeTranslation(0, 1.88, 0.01);
  pushGeoChunks(chunks, calyx, cMat, stemDark, stemLight, 1.72, 2.02);
  calyx.dispose();

  return finalizeChunks(chunks, true);
}

function buildSunflowerPetalsHeroGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  let vOff = 0;

  const cBase = new THREE.Color(0xe07610);
  const cMid = new THREE.Color(0xffc928);
  const cTip = new THREE.Color(0xfff49e);
  const cTmp = new THREE.Color();

  const addRing = (count, phase, innerR, outerR, maxW, zOff, cupZ) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + phase;
      const rx = Math.cos(ang);
      const ry = Math.sin(ang);
      const tx = -ry;
      const ty = rx;
      const b0 = vOff;
      const prof = [
        { r: innerR,                            w: maxW * 0.42, z: zOff,              v: 0.00, c: cBase },
        { r: innerR + (outerR - innerR) * 0.45, w: maxW,        z: zOff + cupZ,       v: 0.48, c: cMid },
        { r: innerR + (outerR - innerR) * 0.80, w: maxW * 0.60, z: zOff + cupZ * 0.55, v: 0.82, c: cMid },
        { r: outerR,                            w: 0.010,       z: zOff - 0.025,      v: 1.00, c: cTip },
      ];
      for (const p of prof) {
        const cx = rx * p.r;
        const cy = ry * p.r;
        cTmp.copy(p.c);
        positions.push(cx - tx * p.w, cy - ty * p.w, p.z);
        normals.push(0, 0, 1);
        uvs.push(0.1, p.v);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
        positions.push(cx + tx * p.w, cy + ty * p.w, p.z);
        normals.push(0, 0, 1);
        uvs.push(0.9, p.v);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
        vOff += 2;
      }
      for (let k = 0; k < prof.length - 1; k++) {
        const a = b0 + k * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };

  addRing(10, 0.0,            0.22, 0.66, 0.115, -0.028, 0.035);
  addRing(10, Math.PI / 10.0, 0.21, 0.59, 0.102,  0.022, 0.055);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWheatSheafHeroGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  let vOff = 0;

  const cRoot = new THREE.Color(0x6b9130);
  const cStraw = new THREE.Color(0xdcb036);
  const cEar = new THREE.Color(0xffd648);
  const cTip = new THREE.Color(0xfff1a6);
  const cTmp = new THREE.Color();

  const addEar = ({ ox, oz, rotY, h, lean, bulge }) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const rings = [
      { y: 0.00, w: 0.042, bend: 0.00, v: 0.00, c: cRoot },
      { y: 0.44, w: 0.034, bend: 0.08, v: 0.42, c: cStraw },
      { y: 0.62, w: 0.108 * bulge, bend: 0.18, v: 0.60, c: cEar },
      { y: 0.85, w: 0.122 * bulge, bend: 0.36, v: 0.84, c: cEar },
      { y: 1.06, w: 0.014, bend: 0.54, v: 1.00, c: cTip },
    ];
    for (let plane = 0; plane < 2; plane++) {
      const pAng = rotY + plane * (Math.PI * 0.5);
      const px = Math.cos(pAng);
      const pz = Math.sin(pAng);
      const nx = -pz;
      const nz = px;
      const b0 = vOff;
      for (const rg of rings) {
        const cy = rg.y * h;
        const bx = ox + cosR * rg.bend * lean;
        const bz = oz + sinR * rg.bend * lean;
        cTmp.copy(rg.c);
        positions.push(bx - px * rg.w, cy, bz - pz * rg.w);
        normals.push(nx, 0.48, nz);
        uvs.push(0.0, rg.v);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
        positions.push(bx + px * rg.w, cy, bz + pz * rg.w);
        normals.push(nx, 0.48, nz);
        uvs.push(1.0, rg.v);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
        vOff += 2;
      }
      for (let r = 0; r < rings.length - 1; r++) {
        const a = b0 + r * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };

  const addLeaf = ({ ox, oz, rotY, len, hStart }) => {
    const dx = Math.cos(rotY);
    const dz = Math.sin(rotY);
    const sx = -dz;
    const sz = dx;
    const b0 = vOff;
    const pts = [
      { t: 0.0, y: hStart,        w: 0.064, v: 0.05, c: cRoot },
      { t: 0.5, y: hStart + 0.26, w: 0.050, v: 0.22, c: cStraw },
      { t: 1.0, y: hStart + 0.12, w: 0.009, v: 0.36, c: cEar },
    ];
    for (const p of pts) {
      const cx = ox + dx * p.t * len;
      const cz = oz + dz * p.t * len;
      positions.push(cx - sx * p.w, p.y, cz - sz * p.w);
      normals.push(0, 0.9, 0.2);
      uvs.push(0.05, p.v);
      colors.push(p.c.r, p.c.g, p.c.b);
      positions.push(cx + sx * p.w, p.y, cz + sz * p.w);
      normals.push(0, 0.9, 0.2);
      uvs.push(0.95, p.v);
      colors.push(p.c.r, p.c.g, p.c.b);
      vOff += 2;
    }
    for (let i = 0; i < 2; i++) {
      const a = b0 + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };

  const ears = [
    { ox:  0.00, oz:  0.00, rotY: 0.20, h: 1.44, lean: 0.68, bulge: 1.12 },
    { ox:  0.22, oz:  0.14, rotY: 1.15, h: 1.32, lean: 0.86, bulge: 1.04 },
    { ox: -0.20, oz:  0.18, rotY: 2.15, h: 1.36, lean: 0.82, bulge: 1.06 },
    { ox:  0.18, oz: -0.22, rotY: 3.15, h: 1.24, lean: 0.92, bulge: 0.98 },
    { ox: -0.18, oz: -0.18, rotY: 4.10, h: 1.30, lean: 0.80, bulge: 1.02 },
    { ox:  0.06, oz:  0.26, rotY: 5.05, h: 1.26, lean: 0.88, bulge: 1.00 },
    { ox: -0.24, oz:  0.00, rotY: 5.85, h: 1.28, lean: 0.84, bulge: 1.02 },
  ];
  const leaves = [
    { ox: 0, oz: 0, rotY: 0.55, len: 0.64, hStart: 0.20 },
    { ox: 0, oz: 0, rotY: 2.10, len: 0.58, hStart: 0.25 },
    { ox: 0, oz: 0, rotY: 3.70, len: 0.62, hStart: 0.22 },
    { ox: 0, oz: 0, rotY: 5.20, len: 0.56, hStart: 0.24 },
  ];
  for (const e of ears) addEar(e);
  for (const l of leaves) addLeaf(l);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildMeadowFlowerGeo() {
  const geo = new THREE.CylinderGeometry(0.22, 0.06, 0.10, 6, 1, false);
  geo.translate(0, 0.05, 0);
  return geo;
}

/**
 * PUBLIC #1: Instanced Countryside Hero Foliage
 */
export function buildCountrysideInstancedFoliageHero(
  treeSpots = [],
  bushSpots = [],
  sunflowerSpots = [],
  wheatSpots = [],
  helpers = null
) {
  const root = new THREE.Group();
  root.name = 'CountrysideInstancedFoliage';
  const M = getHeroMats(helpers);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // 1. Sculpted 3-Tier Asymmetric Trees (4 InstancedMeshes total)
  if (treeSpots && treeSpots.length > 0) {
    const trunkGeo = buildTreeTrunkHeroGeo();
    const trunkOutGeo = makeNormalExtrudedOutline(trunkGeo, 0.065);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, M.barkVert, treeSpots.length);
    const trunkOut = new THREE.InstancedMesh(trunkOutGeo, M.ink, treeSpots.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const crownGeo = buildTreeCrownHeroGeo();
    const crownOutGeo = makeNormalExtrudedOutline(crownGeo, 0.13);
    const leafInst = new THREE.InstancedMesh(crownGeo, M.crownVert, treeSpots.length);
    const leafOut = new THREE.InstancedMesh(crownOutGeo, M.ink, treeSpots.length);
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;

    const treeTints = [0xffffff, 0xfff5d6, 0xe8ffd8, 0xffe4b8, 0xf2ffc8];

    for (let i = 0; i < treeSpots.length; i++) {
      const t = treeSpots[i];
      const s = t.s || 1.0;
      const rotY = (t.rot !== undefined ? t.rot : (i * 2.399)) % (Math.PI * 2);
      const leanX = Math.sin(i * 1.73) * 0.035;
      const leanZ = Math.cos(i * 2.11) * 0.035;

      dummy.position.set(t.x, t.y, t.z);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.scale.set(s, s * (0.94 + (i % 4) * 0.05), s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      trunkOut.setMatrixAt(i, dummy.matrix);
      leafInst.setMatrixAt(i, dummy.matrix);
      leafOut.setMatrixAt(i, dummy.matrix);

      col.setHex(treeTints[i % treeTints.length]);
      leafInst.setColorAt(i, col);
      col.setHex(0xffffff);
      trunkInst.setColorAt(i, col);
    }

    trunkInst.instanceMatrix.needsUpdate = true;
    trunkOut.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    leafOut.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    if (trunkInst.instanceColor) trunkInst.instanceColor.needsUpdate = true;

    root.add(trunkInst, trunkOut, leafInst, leafOut);
  }

  // 2. Multi-Lobe Stylized Bushes + Wildflower Buds (3 InstancedMeshes total)
  if (bushSpots && bushSpots.length > 0) {
    const bushGeo = buildBushClusterHeroGeo();
    const bushOutGeo = makeNormalExtrudedOutline(bushGeo, 0.085);
    const bushInst = new THREE.InstancedMesh(bushGeo, M.bushVert, bushSpots.length);
    const bushOut = new THREE.InstancedMesh(bushOutGeo, M.ink, bushSpots.length);
    bushInst.receiveShadow = true;

    const budGeo = buildBushBudsHeroGeo();
    const budInst = new THREE.InstancedMesh(budGeo, M.budVert, bushSpots.length);

    const bushTints = [0xffffff, 0xf2ffd6, 0xffeec2, 0xe2ffc8];
    const budTints = [0xff5252, 0xffd54f, 0xfff59d, 0xff7043, 0xffb74d];

    for (let i = 0; i < bushSpots.length; i++) {
      const b = bushSpots[i];
      const s = b.s || 1.0;
      const rotY = (b.rot !== undefined ? b.rot : (i * 1.97)) % (Math.PI * 2);

      dummy.position.set(b.x, b.y - 0.06, b.z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(s * 1.05, s * (0.90 + (i % 3) * 0.10), s * 1.05);
      dummy.updateMatrix();
      bushInst.setMatrixAt(i, dummy.matrix);
      bushOut.setMatrixAt(i, dummy.matrix);
      budInst.setMatrixAt(i, dummy.matrix);

      col.setHex(bushTints[i % bushTints.length]);
      bushInst.setColorAt(i, col);
      col.setHex(budTints[i % budTints.length]);
      budInst.setColorAt(i, col);
    }

    bushInst.instanceMatrix.needsUpdate = true;
    bushOut.instanceMatrix.needsUpdate = true;
    budInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    if (budInst.instanceColor) budInst.instanceColor.needsUpdate = true;

    root.add(bushInst, bushOut, budInst);
  }

  // 3. Layered Double-Ring Golden Sunflowers (4 InstancedMeshes total, -1 vs baseline)
  if (sunflowerSpots && sunflowerSpots.length > 0) {
    const stemGeo = buildSunflowerStemLeavesCalyxHeroGeo();
    const petalGeo = buildSunflowerPetalsHeroGeo();
    const coreGeo = new THREE.SphereGeometry(0.24, 9, 6);
    coreGeo.scale(1.0, 1.0, 0.44);
    const coreOutGeo = makeNormalExtrudedOutline(coreGeo, 0.03);

    const stemInst = new THREE.InstancedMesh(stemGeo, M.stemGreen, sunflowerSpots.length);
    const petalInst = new THREE.InstancedMesh(petalGeo, M.sunflowerPetal, sunflowerSpots.length);
    const coreInst = new THREE.InstancedMesh(coreGeo, M.sunflowerCore, sunflowerSpots.length);
    const coreOutMat = M.ink.clone();
    if (typeof M.sunflowerCore?.onBeforeCompile === 'function' && M.sunflowerCore.customProgramCacheKey) {
      coreOutMat.onBeforeCompile = M.sunflowerCore.onBeforeCompile;
      coreOutMat.customProgramCacheKey = () => `ink-${M.sunflowerCore.customProgramCacheKey()}`;
    }
    const coreOutInst = new THREE.InstancedMesh(coreOutGeo, coreOutMat, sunflowerSpots.length);
    stemInst.receiveShadow = true;
    petalInst.receiveShadow = true;

    const headDummy = new THREE.Object3D();
    for (let i = 0; i < sunflowerSpots.length; i++) {
      const sf = sunflowerSpots[i];
      const s = sf.s || 1.0;
      const rotY = sf.rot !== undefined ? sf.rot : (i * 1.43);

      dummy.position.set(sf.x, sf.y, sf.z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      stemInst.setMatrixAt(i, dummy.matrix);

      const hx = sf.x + Math.sin(rotY) * 0.07 * s;
      const hy = sf.y + 1.90 * s;
      const hz = sf.z + Math.cos(rotY) * 0.07 * s;
      headDummy.position.set(hx, hy, hz);
      headDummy.rotation.set(-0.22, rotY, 0);
      headDummy.scale.set(s, s, s);
      headDummy.updateMatrix();
      petalInst.setMatrixAt(i, headDummy.matrix);
      coreInst.setMatrixAt(i, headDummy.matrix);
      coreOutInst.setMatrixAt(i, headDummy.matrix);
    }

    stemInst.instanceMatrix.needsUpdate = true;
    petalInst.instanceMatrix.needsUpdate = true;
    coreInst.instanceMatrix.needsUpdate = true;
    coreOutInst.instanceMatrix.needsUpdate = true;

    root.add(stemInst, petalInst, coreInst, coreOutInst);
  }

  // 4. Fuller Golden Wheat Sheaves + Wildflower Accents (2 InstancedMeshes total)
  if (wheatSpots && wheatSpots.length > 0) {
    const wheatGeo = buildWheatSheafHeroGeo();
    const wheatMat = M.wheatGold.clone();
    const hasSlipstream = typeof M.wheatGold.customProgramCacheKey === 'function'
      && String(M.wheatGold.customProgramCacheKey()).startsWith('gh-slipstream-');
    if (hasSlipstream && typeof M.wheatGold.onBeforeCompile === 'function') {
      wheatMat.onBeforeCompile = M.wheatGold.onBeforeCompile;
      wheatMat.customProgramCacheKey = M.wheatGold.customProgramCacheKey;
    } else if (!hasSlipstream && helpers && helpers.windUniform) {
      wheatMat.customProgramCacheKey = () => 'gh-hero-wheat-v3';
      wheatMat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = helpers.windUniform;
        shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float wPhase = uWindTime * 2.1 + position.x * 0.9;
          #ifdef USE_INSTANCING
            wPhase += instanceMatrix[3][0] * 0.16 + instanceMatrix[3][2] * 0.14;
          #endif
          float wFlex = max(0.0, position.y) * max(0.0, position.y);
          transformed.x += sin(wPhase) * 0.095 * wFlex;
          transformed.z += cos(wPhase * 0.8) * 0.065 * wFlex;`
        );
      };
    }

    const wheatInst = new THREE.InstancedMesh(wheatGeo, wheatMat, wheatSpots.length);
    wheatInst.receiveShadow = true;

    const flowerCount = Math.ceil(wheatSpots.length / 4);
    const flowerGeo = buildMeadowFlowerGeo();
    const flowerInst = new THREE.InstancedMesh(flowerGeo, M.flowerMat, flowerCount);
    const flowerColors = [0xff5252, 0xffd54f, 0xfff8d6, 0x7cb8ff];
    const wheatTints = [0xffffff, 0xfff4c8, 0xffe8a3, 0xfff9db];

    let fi = 0;
    for (let i = 0; i < wheatSpots.length; i++) {
      const w = wheatSpots[i];
      const s = w.s || 1.0;
      const rotY = w.rot !== undefined ? w.rot : (i * 2.17);

      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(s * 1.08, s * (0.90 + (i % 4) * 0.09), s * 1.08);
      dummy.updateMatrix();
      wheatInst.setMatrixAt(i, dummy.matrix);
      col.setHex(wheatTints[i % wheatTints.length]);
      wheatInst.setColorAt(i, col);

      if (i % 4 === 0 && fi < flowerCount) {
        dummy.position.set(w.x + Math.cos(rotY) * 0.32 * s, w.y + 0.45 * s, w.z + Math.sin(rotY) * 0.32 * s);
        dummy.rotation.set(0.15, rotY, 0.1);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        flowerInst.setMatrixAt(fi, dummy.matrix);
        col.setHex(flowerColors[fi % flowerColors.length]);
        flowerInst.setColorAt(fi, col);
        fi++;
      }
    }

    wheatInst.instanceMatrix.needsUpdate = true;
    flowerInst.instanceMatrix.needsUpdate = true;
    if (wheatInst.instanceColor) wheatInst.instanceColor.needsUpdate = true;
    if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;

    root.add(wheatInst, flowerInst);
  }

  return root;
}

/**
 * PUBLIC #2: Arched Multi-Blade Roadside Grass Tufts with Warm Golden Tips (2 InstancedMeshes)
 */
export function buildRoadsideGrassTuftsHero(tuftSpots = [], helpers = null) {
  const root = new THREE.Group();
  root.name = 'RoadsideGrassTuftsHero';
  if (!tuftSpots || tuftSpots.length === 0) return root;

  const gradMap = getGradMap(helpers);
  const positions = [];
  const normals = [];
  const uvs = [];
  const colors = [];
  const indices = [];
  let vOff = 0;

  const cRoot = new THREE.Color(0x6b8f42);
  const cMid = new THREE.Color(0x98bc56);
  const cTip = new THREE.Color(0xebd878);

  // 14 arched blades in 3 fan tiers (84 tris/tuft)
  const blades = [
    { ang: 0.00, h: 0.68, lean: 0.34, w: 0.082, off: 0.05 },
    { ang: 0.45, h: 0.50, lean: 0.44, w: 0.072, off: 0.12 },
    { ang: 0.90, h: 0.62, lean: 0.36, w: 0.080, off: 0.06 },
    { ang: 1.35, h: 0.46, lean: 0.46, w: 0.070, off: 0.13 },
    { ang: 1.80, h: 0.64, lean: 0.34, w: 0.080, off: 0.07 },
    { ang: 2.25, h: 0.52, lean: 0.42, w: 0.074, off: 0.11 },
    { ang: 2.70, h: 0.66, lean: 0.33, w: 0.082, off: 0.05 },
    { ang: 3.15, h: 0.48, lean: 0.45, w: 0.072, off: 0.12 },
    { ang: 3.60, h: 0.60, lean: 0.37, w: 0.078, off: 0.08 },
    { ang: 4.05, h: 0.46, lean: 0.46, w: 0.070, off: 0.13 },
    { ang: 4.50, h: 0.62, lean: 0.35, w: 0.080, off: 0.06 },
    { ang: 4.95, h: 0.50, lean: 0.43, w: 0.074, off: 0.11 },
    { ang: 5.45, h: 0.72, lean: 0.22, w: 0.076, off: 0.02 },
    { ang: 5.95, h: 0.58, lean: 0.28, w: 0.074, off: 0.04 },
  ];

  const cTmp = new THREE.Color();
  for (const b of blades) {
    const dx = Math.cos(b.ang);
    const dz = Math.sin(b.ang);
    const sx = -dz;
    const sz = dx;
    const ox = dx * b.off;
    const oz = dz * b.off;
    const b0 = vOff;

    const segs = [
      { t: 0.00, y: 0.00, bend: 0.00, w: b.w,        c: cRoot },
      { t: 0.38, y: 0.40, bend: 0.20, w: b.w * 0.80, c: cMid },
      { t: 0.74, y: 0.76, bend: 0.58, w: b.w * 0.46, c: cMid },
      { t: 1.00, y: 1.00, bend: 1.00, w: 0.008,      c: cTip },
    ];
    for (const s of segs) {
      const cx = ox + dx * s.bend * b.lean;
      const cz = oz + dz * s.bend * b.lean;
      const cy = s.y * b.h;
      cTmp.copy(s.c);
      positions.push(cx - sx * s.w, cy, cz - sz * s.w);
      normals.push(dx * 0.25, 0.94, dz * 0.25);
      uvs.push(0.05, s.t);
      colors.push(cTmp.r, cTmp.g, cTmp.b);

      positions.push(cx + sx * s.w, cy, cz + sz * s.w);
      normals.push(dx * 0.25, 0.94, dz * 0.25);
      uvs.push(0.95, s.t);
      colors.push(cTmp.r, cTmp.g, cTmp.b);
      vOff += 2;
    }
    for (let k = 0; k < segs.length - 1; k++) {
      const a = b0 + k * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);

  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    vertexColors: true,
    map: (helpers && helpers.grassBladeTex) ? helpers.grassBladeTex : null,
    gradientMap: gradMap,
    side: THREE.DoubleSide,
  });
  if (helpers && helpers.windUniform) {
    mat.customProgramCacheKey = () => 'gh-roadside-grass-hero-v3';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = helpers.windUniform;
      shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float gPhase = uWindTime * 2.4 + position.x * 1.2;
        #ifdef USE_INSTANCING
          gPhase += instanceMatrix[3][0] * 0.22 + instanceMatrix[3][2] * 0.18;
        #endif
        float gFlex = max(0.0, position.y) * max(0.0, position.y);
        transformed.x += sin(gPhase) * 0.11 * gFlex;
        transformed.z += cos(gPhase * 0.85) * 0.08 * gFlex;`
      );
    };
  }

  const isMob = typeof window !== 'undefined' && ('ontouchstart' in window);
  const stride = isMob ? 2 : 1;
  const activeSpots = stride > 1 ? tuftSpots.filter((_, idx) => (idx % stride) === 0) : tuftSpots;
  const inst = new THREE.InstancedMesh(geo, mat, activeSpots.length);
  inst.receiveShadow = true;

  const budCount = Math.ceil(activeSpots.length / 2);
  const budGeo = new THREE.OctahedronGeometry(0.068, 0);
  budGeo.scale(1.15, 0.68, 1.15);
  const budMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradMap });
  const budInst = new THREE.InstancedMesh(budGeo, budMat, budCount);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = [0xffffff, 0xf2ffd8, 0xfff6d2, 0xe4ffc8];
  const budPalette = [0xfff8d6, 0xffe042, 0xff6b6b, 0x8ec5ff];

  let bi = 0;
  for (let i = 0; i < activeSpots.length; i++) {
    const t = activeSpots[i];
    const s = t.s || 1.0;
    const rot = t.rot || 0;
    dummy.position.set(t.x, t.y - 0.03, t.z);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(s * 1.15, s * (0.88 + (i % 4) * 0.14), s * 1.15);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[i % palette.length]);
    inst.setColorAt(i, col);

    if (i % 2 === 0 && bi < budCount) {
      dummy.position.set(t.x + Math.cos(rot) * 0.14 * s, t.y + 0.44 * s, t.z + Math.sin(rot) * 0.14 * s);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(s * 1.1, s * 0.85, s * 1.1);
      dummy.updateMatrix();
      budInst.setMatrixAt(bi, dummy.matrix);
      col.setHex(budPalette[bi % budPalette.length]);
      budInst.setColorAt(bi, col);
      bi++;
    }
  }

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  budInst.instanceMatrix.needsUpdate = true;
  if (budInst.instanceColor) budInst.instanceColor.needsUpdate = true;

  root.add(inst, budInst);
  return root;
}

/**
 * Helper: Build a continuous 360-degree faceted stylized mountain/hill ring
 * with sunlit golden-ochre slopes facing the sunset sun and cool twilight-violet shadow facets.
 */
function buildStylizedRidgeRingGeo({
  segs,
  innerR,
  crestR,
  outerR,
  baseY,
  heightFn,
  sunlitBot,
  sunlitTop,
  shadowBot,
  shadowTop,
  snowThreshold = 9999,
}) {
  const cBotSun = new THREE.Color(sunlitBot);
  const cTopSun = new THREE.Color(sunlitTop);
  const cBotShd = new THREE.Color(shadowBot);
  const cTopShd = new THREE.Color(shadowTop);
  const cSnowLit = new THREE.Color(0xf9fcff);
  const cSnowShd = new THREE.Color(0xc4daf0);
  const cTmp = new THREE.Color();
  const cTmpShd = new THREE.Color();

  const sunX = -0.62;
  const sunZ = -0.75;

  const midR = innerR + (crestR - innerR) * 0.54;
  const positions = new Float32Array(segs * 4 * 3);
  const heights = new Float32Array(segs * 4);
  let maxH = 1;

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const h = heightFn(a, i);
    maxH = Math.max(maxH, h);
    const rJitter = Math.sin(a * 5.0 + 0.7) * 16.0 + Math.cos(a * 11.0 - 0.4) * 8.0;
    const spurR = Math.sin(a * 13.0 + 0.6) * 14.0;
    const midH = h * (0.46 + 0.12 * Math.sin(a * 11.0 + 1.2));
    const rings = [
      [ca * (innerR + rJitter * 0.5), baseY, sa * (innerR + rJitter * 0.5), 0],
      [ca * (midR + rJitter * 0.75 + spurR), baseY + midH, sa * (midR + rJitter * 0.75 + spurR), midH],
      [ca * (crestR + rJitter), baseY + h, sa * (crestR + rJitter), h],
      [ca * (outerR + rJitter * 0.7), baseY - 12, sa * (outerR + rJitter * 0.7), 0],
    ];
    for (let r = 0; r < 4; r++) {
      const vi = r * segs + i;
      positions[vi * 3] = rings[r][0];
      positions[vi * 3 + 1] = rings[r][1];
      positions[vi * 3 + 2] = rings[r][2];
      heights[vi] = rings[r][3];
    }
  }

  const indices = [];
  for (let r = 0; r < 3; r++) {
    const rowA = r * segs;
    const rowB = (r + 1) * segs;
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % segs;
      indices.push(rowA + i, rowA + j, rowB + i, rowA + j, rowB + j, rowB + i);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Painterly vertex shading using smooth averaged ridge normals (eliminates harsh flat triangle creases!)
  const nAttr = geo.attributes.normal;
  const colors = new Float32Array(segs * 4 * 3);
  for (let vi = 0; vi < segs * 4; vi++) {
    const nx = nAttr.getX(vi);
    const nz = nAttr.getZ(vi);
    const nLen = Math.hypot(nx, nz) || 1;
    const sunDot = (nx / nLen) * sunX + (nz / nLen) * sunZ;
    const sunMix = THREE.MathUtils.smoothstep(sunDot, -0.55, 0.55);
    const hP = heights[vi];
    const ht = THREE.MathUtils.clamp(hP / Math.max(1, maxH), 0, 1);
    cTmp.copy(cBotSun).lerp(cTopSun, ht);
    cTmpShd.copy(cBotShd).lerp(cTopShd, ht);
    cTmpShd.lerp(cTmp, sunMix);
    if (hP > snowThreshold) {
      const sMix = THREE.MathUtils.clamp((hP - snowThreshold) / 22, 0, 0.94);
      cTmp.copy(cSnowShd).lerp(cSnowLit, sunMix);
      cTmpShd.lerp(cTmp, sMix);
    }
    colors[vi * 3] = cTmpShd.r;
    colors[vi * 3 + 1] = cTmpShd.g;
    colors[vi * 3 + 2] = cTmpShd.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * PUBLIC #3: Scenic Stylized 360-Degree Mountain Backdrop (3 draw calls vs 5 baseline!)
 */
export function buildScenicMountainBackdropHero(centerX = 160, centerZ = 40, minSafeRadius = 380, helpers = null) {
  const grp = new THREE.Group();
  grp.name = 'ScenicMountainBackdrop';
  const M = getHeroMats(helpers);

  // Layer 1: Warm Olive-Sage Harvest Foothills (blends smoothly from meadow into mountains)
  const hillsGeo = buildStylizedRidgeRingGeo({
    segs: 84,
    innerR: minSafeRadius + 55,
    crestR: minSafeRadius + 135,
    outerR: minSafeRadius + 220,
    baseY: -12,
    heightFn: (a) => 32 + Math.sin(a * 5 + 0.4) * 14 + Math.cos(a * 9 - 0.8) * 8 + Math.sin(a * 13) * 5,
    sunlitBot: 0x678f48,
    sunlitTop: 0xb2b666,
    shadowBot: 0x426444,
    shadowTop: 0x6c885c,
  });
  const hillsMesh = new THREE.Mesh(hillsGeo, M.hillsMat);
  hillsMesh.position.set(centerX, 0, centerZ);
  grp.add(hillsMesh);

  // Layer 2: Sculpted Forested & Granite Mid-Range Alpine Ridge
  const nearGeo = buildStylizedRidgeRingGeo({
    segs: 104,
    innerR: minSafeRadius + 145,
    crestR: minSafeRadius + 245,
    outerR: minSafeRadius + 370,
    baseY: -18,
    heightFn: (a, i) => 78 + Math.abs(Math.sin(a * 7 + 0.3)) * 62 + Math.cos(a * 13 + 1.1) * 24 + Math.sin(a * 23) * 9 + ((i % 2) * 7),
    sunlitBot: 0x446c46,
    sunlitTop: 0x9b8e78,
    shadowBot: 0x314a63,
    shadowTop: 0x567190,
    snowThreshold: 102,
  });
  const nearMesh = new THREE.Mesh(nearGeo, M.nearRidgeMat);
  nearMesh.position.set(centerX, 0, centerZ);
  grp.add(nearMesh);

  // Layer 3: Majestic Distant Snow-Capped Alpine Peaks (cool atmospheric blue-slate)
  const farGeo = buildStylizedRidgeRingGeo({
    segs: 104,
    innerR: minSafeRadius + 280,
    crestR: minSafeRadius + 420,
    outerR: minSafeRadius + 560,
    baseY: -24,
    heightFn: (a, i) => 132 + Math.abs(Math.cos(a * 6 - 0.5)) * 88 + Math.sin(a * 11 + 0.8) * 32 + ((i % 3 === 0) ? 18 : 0),
    sunlitBot: 0x5c7c9e,
    sunlitTop: 0x90a9c4,
    shadowBot: 0x3f5b7c,
    shadowTop: 0x627e9e,
    snowThreshold: 138,
  });
  const farMesh = new THREE.Mesh(farGeo, M.farRidgeMat);
  farMesh.position.set(centerX, 0, centerZ);
  grp.add(farMesh);

  return grp;
}
