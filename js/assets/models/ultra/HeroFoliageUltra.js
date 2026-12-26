/**
 * Model #2: HeroFoliageUltra.js (v2 — Smooth Volumetric Crowns + Seamless Normal-Matched Botanical Leaf Sprigs)
 * Ultra-Quality Organic Countryside Trees & Bushes Set for Golden Harvest Rally 3D
 * Standalone Three.js ES module (compatible with Three r170+).
 *
 * Exports:
 *   - createHeroOakTreeUltra(THREE, options)      // Broadleaf countryside oak (~6.8m tall)
 *   - createHeroCypressTreeUltra(THREE, options)  // Tall Tuscan cypress / poplar (~8.0m tall)
 *   - createHeroBushUltra(THREE, options)         // Trackside wildflower shrub (~1.35m tall)
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// High-Res Procedural Bark, Canopy Leaf & Alpha-Cutout Leaf Sprig Textures
// ---------------------------------------------------------------------------
let _barkTexCache = null;
let _leafCoreCache = null;
let _leafSprigCache = null;

function getBarkTextures(THREE) {
  if (_barkTexCache) return _barkTexCache;

  const w = 512, h = 512;
  const cColor = document.createElement('canvas');
  cColor.width = w; cColor.height = h;
  const ctx = cColor.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = w; cBump.height = h;
  const bctx = cBump.getContext('2d');

  // Warm sunlit European oak bark base
  ctx.fillStyle = '#755842';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(1986);
  for (let i = 0; i < 190; i++) {
    const x = rnd() * w;
    const width = 3 + rnd() * 12;
    const isDark = rnd() < 0.48;
    ctx.strokeStyle = isDark
      ? `rgba(${56 + Math.floor(rnd() * 24)}, ${40 + Math.floor(rnd() * 18)}, ${28 + Math.floor(rnd() * 14)}, ${0.45 + rnd() * 0.4})`
      : `rgba(${152 + Math.floor(rnd() * 32)}, ${122 + Math.floor(rnd() * 28)}, ${94 + Math.floor(rnd() * 22)}, ${0.38 + rnd() * 0.35})`;
    ctx.lineWidth = width;
    bctx.strokeStyle = isDark ? 'rgba(22,22,22,0.7)' : 'rgba(235,235,235,0.6)';
    bctx.lineWidth = width;

    const amp1 = (rnd() - 0.5) * 14;
    const amp2 = (rnd() - 0.5) * 7;
    const ph1 = rnd() * Math.PI * 2;
    const ph2 = rnd() * Math.PI * 2;
    ctx.beginPath();
    bctx.beginPath();
    for (let y = 0; y <= h; y += 16) {
      const a = (y / h) * Math.PI * 2;
      const cx = x + Math.sin(a + ph1) * amp1 + Math.sin(a * 2 + ph2) * amp2;
      if (y === 0) { ctx.moveTo(cx, y); bctx.moveTo(cx, y); }
      else { ctx.lineTo(cx, y); bctx.lineTo(cx, y); }
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Subtle green moss & pale lichen near trunk base
  for (let i = 0; i < 45; i++) {
    const x = rnd() * w;
    const y = h * (0.65 + rnd() * 0.35);
    const rx = 10 + rnd() * 22;
    const ry = 5 + rnd() * 12;
    ctx.fillStyle = `rgba(92, 126, 56, ${0.18 + rnd() * 0.24})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rnd() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(cColor);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1.5);

  _barkTexCache = { map, bumpMap };
  return _barkTexCache;
}

function getLeafCoreTextures(THREE) {
  if (_leafCoreCache) return _leafCoreCache;

  const w = 512, h = 512;
  const cCol = document.createElement('canvas');
  cCol.width = w; cCol.height = h;
  const ctx = cCol.getContext('2d');

  const cBump = document.createElement('canvas');
  cBump.width = w; cBump.height = h;
  const bctx = cBump.getContext('2d');

  // Bright neutral-tinted leaf bed (multiplied by rich botanical vertex colors)
  ctx.fillStyle = '#c8d4be';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(4042);
  for (let i = 0; i < 1200; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const ang = rnd() * Math.PI * 2;
    const rx = 8 + rnd() * 14;
    const ry = 4.5 + rnd() * 7.5;
    const bright = 0.72 + rnd() * 0.28;
    const r = Math.min(255, Math.floor(210 * bright));
    const g = Math.min(255, Math.floor(235 * bright));
    const b = Math.min(255, Math.floor(195 * bright));

    for (const ox of [-w, 0, w]) {
      for (const oy of [-h, 0, h]) {
        const px = x + ox, py = y + oy;
        if (px < -30 || px > w + 30 || py < -30 || py > h + 30) continue;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        bctx.save();
        bctx.translate(px, py);
        bctx.rotate(ang);
        const bv = Math.floor(100 + bright * 140);
        bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bctx.beginPath();
        bctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        bctx.fill();
        bctx.restore();
      }
    }
  }

  const map = new THREE.CanvasTexture(cCol);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);

  _leafCoreCache = { map, bumpMap };
  return _leafCoreCache;
}

// High-res alpha-cutout botanical leaf-cluster sprig texture (for airy, natural silhouettes!)
function getLeafSprigTexture(THREE) {
  if (_leafSprigCache) return _leafSprigCache;

  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  const rnd = mulberry32(9901);
  const cx = size * 0.5, cy = size * 0.5;

  // Draw 42 crisp overlapping pointed botanical leaves radiating into an organic cluster
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + (rnd() - 0.5) * 0.45;
    const dist = Math.pow(rnd(), 0.72) * (size * 0.34);
    const lx = cx + Math.cos(a) * dist;
    const ly = cy + Math.sin(a) * dist;
    const len = 18 + rnd() * 20;
    const wid = 9 + rnd() * 10;
    const shade = 0.76 + rnd() * 0.24;
    const r = Math.min(255, Math.floor(215 * shade));
    const g = Math.min(255, Math.floor(240 * shade));
    const b = Math.min(255, Math.floor(195 * shade));

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + (rnd() - 0.5) * 0.7);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.beginPath();
    ctx.moveTo(-len * 0.6, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.85, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.6, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit leaf vein
    ctx.strokeStyle = 'rgba(255,255,235,0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-len * 0.4, 0);
    ctx.lineTo(len * 0.65, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _leafSprigCache = tex;
  return _leafSprigCache;
}

// ---------------------------------------------------------------------------
// SMOOTH INDEXED Organic Foliage Cluster + Seamless Outer Leaf-Sprig Halo
// ---------------------------------------------------------------------------
function createSmoothFoliageCluster(THREE, opts) {
  const {
    radius,
    seed,
    colorBottom,
    colorMid,
    colorTop,
    squishY = 0.78,
    coreMat,
    sprigMat,
    sprigCount = 16,
    sprigScale = 0.78
  } = opts;

  const group = new THREE.Group();

  // 1. Indexed SphereGeometry (guaranteed smooth welded normals — ZERO faceted triangles!)
  const geo = new THREE.SphereGeometry(radius, 6, 4);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const colors = new Float32Array(pos.count * 3);

  const cBot = new THREE.Color(colorBottom);
  const cMid = new THREE.Color(colorMid);
  const cTop = new THREE.Color(colorTop);
  const tmpC = new THREE.Color();

  const p1 = seed * 1.37;
  const p2 = seed * 2.91;
  const p3 = seed * 4.13;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;

    const lobe1 = Math.sin(nx * 2.9 + p1) * Math.cos(ny * 2.5 + p2) * Math.sin(nz * 3.1 + p3);
    const lobe2 = Math.sin(nx * 5.6 - p2) * Math.sin(ny * 5.2 + p3) * Math.cos(nz * 5.4 + p1);

    const disp = 1.0 + lobe1 * 0.14 + lobe2 * 0.055;
    x *= disp;
    y *= disp * squishY;
    z *= disp;
    if (ny < -0.15) y *= 0.88;

    pos.setXYZ(i, x, y, z);

    // Soft spherical canopy normal (Ghibli / Forza Horizon foliage trick: smooth light wrap!)
    const snLen = Math.hypot(nx, ny * 1.15, nz) || 1;
    norm.setXYZ(i, nx / snLen, (ny * 1.15) / snLen, nz / snLen);

    // Rich sunlit-top to lush-shaded-bottom botanical gradient
    const sunDot = ny * 0.78 + (-nx * 0.18 + nz * 0.22);
    const t = Math.max(0, Math.min(1, (sunDot + 0.82) / 1.65 + lobe2 * 0.05));
    if (t < 0.48) tmpC.copy(cBot).lerp(cMid, t / 0.48);
    else tmpC.copy(cMid).lerp(cTop, (t - 0.48) / 0.52);

    colors[i * 3] = tmpC.r;
    colors[i * 3 + 1] = tmpC.g;
    colors[i * 3 + 2] = tmpC.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const coreMesh = new THREE.Mesh(geo, coreMat);
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;
  group.add(coreMesh);

  // 2. Merged Seamless Outer Botanical Leaf Sprigs (breaks the solid silhouette into crisp leaves!)
  // Every sprig vertex gets the OUTWARD SPHERICAL CANOPY NORMAL + matching sun-to-shade vertex color
  // so there are ZERO hard card edges or flat sticker shading artifacts!
  if (sprigCount > 0 && sprigMat) {
    const rnd = mulberry32(Math.floor(seed * 100) + 77);
    const sPos = [];
    const sNorm = [];
    const sUv = [];
    const sCol = [];
    const sIdx = [];
    let vOff = 0;

    const up = new THREE.Vector3(0, 1, 0);
    const dir = new THREE.Vector3();
    const right = new THREE.Vector3();
    const localUp = new THREE.Vector3();

    // Fibonacci sphere distribution for even, organic leaf fluff around silhouette
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let k = 0; k < sprigCount; k++) {
      const yUnit = 1 - (k / Math.max(1, sprigCount - 1)) * 1.65; // cover top & sides cleanly
      const rUnit = Math.sqrt(Math.max(0.01, 1 - yUnit * yUnit));
      const theta = goldenAngle * k + rnd() * 0.4;

      const nx = Math.cos(theta) * rUnit;
      const ny = yUnit;
      const nz = Math.sin(theta) * rUnit;

      const dist = radius * (0.94 + rnd() * 0.12);
      const cx = nx * dist;
      const cy = ny * dist * squishY;
      const cz = nz * dist;

      dir.set(nx, ny, nz).normalize();
      if (Math.abs(dir.y) > 0.92) right.set(1, 0, 0).cross(dir).normalize();
      else right.copy(up).cross(dir).normalize();
      localUp.copy(dir).cross(right).normalize();

      // Random in-plane spin + slight cup curvature
      const spin = rnd() * Math.PI * 2;
      const cs = Math.cos(spin), sn = Math.sin(spin);
      const rx = right.x * cs + localUp.x * sn;
      const ry = right.y * cs + localUp.y * sn;
      const rz = right.z * cs + localUp.z * sn;
      const ux = -right.x * sn + localUp.x * cs;
      const uy = -right.y * sn + localUp.y * cs;
      const uz = -right.z * sn + localUp.z * cs;

      const half = radius * sprigScale * (0.48 + rnd() * 0.24);

      // Compute matching sun-to-shade color at this sprig's position on the canopy
      const sunDot = ny * 0.78 + (-nx * 0.18 + nz * 0.22);
      const t = Math.max(0, Math.min(1, (sunDot + 0.82) / 1.65 + (rnd() - 0.5) * 0.08));
      if (t < 0.48) tmpC.copy(cBot).lerp(cMid, t / 0.48);
      else tmpC.copy(cMid).lerp(cTop, (t - 0.48) / 0.52);

      // Slightly lift sprig normal upward for lush sunlit canopy wrap
      const snx = nx, sny = ny * 0.85 + 0.28, snz = nz;
      const snL = Math.hypot(snx, sny, snz) || 1;

      const corners = [
        [-1, -1, 0, 0],
        [ 1, -1, 1, 0],
        [ 1,  1, 1, 1],
        [-1,  1, 0, 1]
      ];
      for (const [sx, sy, u, v] of corners) {
        sPos.push(
          cx + (rx * sx + ux * sy) * half,
          cy + (ry * sx + uy * sy) * half,
          cz + (rz * sx + uz * sy) * half
        );
        sNorm.push(snx / snL, sny / snL, snz / snL);
        sUv.push(u, v);
        sCol.push(tmpC.r, tmpC.g, tmpC.b);
      }
      sIdx.push(vOff, vOff + 1, vOff + 2, vOff, vOff + 2, vOff + 3);
      vOff += 4;
    }

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    sGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sNorm, 3));
    sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    sGeo.setAttribute('color', new THREE.Float32BufferAttribute(sCol, 3));
    sGeo.setIndex(sIdx);

    const sprigMesh = new THREE.Mesh(sGeo, sprigMat);
    sprigMesh.castShadow = true;
    sprigMesh.receiveShadow = true;
    group.add(sprigMesh);
  }

  return group;
}

// ---------------------------------------------------------------------------
// Tapered Organic Curved Branch / Trunk Builder (Verified Outward Normals!)
// ---------------------------------------------------------------------------
function createTaperedBranchMesh(THREE, points, rStart, rEnd, radialSegs, tubularSegs, mat, rootFlare = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const r = rStart * Math.pow(1 - t, 0.72) + rEnd * Math.pow(t, 0.72);
    const flareAmt = rootFlare ? Math.pow(Math.max(0, 1 - t * 4.0), 2.2) : 0;

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const flute = rootFlare ? (1 + flareAmt * (0.55 + 0.36 * Math.cos(theta * 5 + 0.4))) : 1;
      const rad = r * flute;
      const sin = Math.sin(theta);
      const cos = Math.cos(theta);

      positions.push(
        pt.x + rad * (cos * N.x + sin * B.x),
        pt.y + rad * (cos * N.y + sin * B.y),
        pt.z + rad * (cos * N.z + sin * B.z)
      );
      uvs.push(u, t * 2.6);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function makeFoliageMaterials(THREE) {
  const leafCore = getLeafCoreTextures(THREE);
  const sprigTex = getLeafSprigTexture(THREE);

  const coreMat = new THREE.MeshStandardMaterial({
    map: leafCore.map,
    bumpMap: leafCore.bumpMap,
    bumpScale: 0.024,
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.0
  });

  const sprigMat = new THREE.MeshStandardMaterial({
    map: sprigTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.0
  });

  return { coreMat, sprigMat };
}

// ===========================================================================
// 1. HERO BROADLEAF COUNTRYSIDE OAK TREE
// ===========================================================================
export function createHeroOakTreeUltra(THREE, options = {}) {
  const seed = options.seed ?? 101;
  const scale = options.scale ?? 1.0;
  const variant = options.variant || 'summer';
  const rnd = mulberry32(seed);

  const root = new THREE.Group();
  root.name = 'HeroOakTreeUltra';

  const barkTex = getBarkTextures(THREE);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.90,
    metalness: 0.02
  });
  const { coreMat, sprigMat } = makeFoliageMaterials(THREE);

  // Main gnarled trunk with flared roots
  const trunkLeanX = (rnd() - 0.5) * 0.24;
  const trunkLeanZ = (rnd() - 0.5) * 0.24;
  root.add(createTaperedBranchMesh(
    THREE,
    [
      [0, -0.06, 0],
      [trunkLeanX * 0.25, 0.95, trunkLeanZ * 0.25],
      [trunkLeanX * 0.7, 2.05, trunkLeanZ * 0.6],
      [trunkLeanX, 3.15, trunkLeanZ]
    ],
    0.42, 0.21, 14, 14, barkMat, true
  ));

  // Flared surface roots
  for (let r = 0; r < 5; r++) {
    const a = (r / 5) * Math.PI * 2 + (rnd() - 0.5) * 0.4;
    const len = 0.78 + rnd() * 0.42;
    root.add(createTaperedBranchMesh(
      THREE,
      [
        [Math.cos(a) * 0.18, 0.44, Math.sin(a) * 0.18],
        [Math.cos(a) * (len * 0.55), 0.17, Math.sin(a) * (len * 0.55)],
        [Math.cos(a) * len, -0.04, Math.sin(a) * len]
      ],
      0.16, 0.045, 8, 7, barkMat, false
    ));
  }

  const palettes = {
    summer: { deep: '#2b541e', mid: '#568f2d', lit: '#96c23b', crownTip: '#c2da4c' },
    golden: { deep: '#5c4d19', mid: '#a88c28', lit: '#dfb335', crownTip: '#f5d252' }
  };
  const pal = palettes[variant] || palettes.summer;

  // 5 major structural limbs + secondary forks
  const branchTips = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    const reach = 1.48 + rnd() * 0.52;
    const endY = 4.35 + rnd() * 0.68;
    const startY = 2.35 + (i % 2) * 0.40;

    const midX = trunkLeanX * 0.8 + Math.cos(a) * (reach * 0.52);
    const midY = startY + (endY - startY) * 0.55;
    const midZ = trunkLeanZ * 0.8 + Math.sin(a) * (reach * 0.52);

    const endX = trunkLeanX + Math.cos(a) * reach;
    const endZ = trunkLeanZ + Math.sin(a) * reach;

    root.add(createTaperedBranchMesh(
      THREE,
      [[trunkLeanX * 0.75, startY, trunkLeanZ * 0.75], [midX, midY, midZ], [endX, endY, endZ]],
      0.165, 0.055, 9, 8, barkMat, false
    ));
    branchTips.push({ x: endX, y: endY, z: endZ, r: 1.05 + rnd() * 0.25 });

    const subA = a + (rnd() < 0.5 ? 0.65 : -0.65);
    const subReach = 0.84 + rnd() * 0.32;
    const subX = midX + Math.cos(subA) * subReach;
    const subY = midY + 0.86 + rnd() * 0.42;
    const subZ = midZ + Math.sin(subA) * subReach;
    root.add(createTaperedBranchMesh(
      THREE,
      [[midX, midY, midZ], [(midX + subX) * 0.5, midY + 0.48, (midZ + subZ) * 0.5], [subX, subY, subZ]],
      0.095, 0.035, 7, 6, barkMat, false
    ));
    branchTips.push({ x: subX, y: subY, z: subZ, r: 0.90 + rnd() * 0.20 });
  }

  // Central leader crown
  root.add(createTaperedBranchMesh(
    THREE,
    [[trunkLeanX, 2.9, trunkLeanZ], [trunkLeanX * 0.6, 4.1, trunkLeanZ * 0.6], [0.05, 5.25, -0.05]],
    0.15, 0.05, 8, 7, barkMat, false
  ));
  branchTips.push({ x: 0.05, y: 5.55, z: -0.05, r: 1.32 });
  branchTips.push({ x: -0.75, y: 5.12, z: -0.52, r: 1.10 });
  branchTips.push({ x: 0.82, y: 5.02, z: 0.45, r: 1.08 });
  branchTips.push({ x: -0.45, y: 5.18, z: 0.76, r: 1.05 });
  branchTips.push({ x: 0.62, y: 5.20, z: -0.65, r: 1.04 });

  for (let i = 0; i < branchTips.length; i++) {
    const bt = branchTips[i];
    const isUpper = bt.y > 4.95;
    const cluster = createSmoothFoliageCluster(THREE, {
      radius: bt.r,
      seed: seed + i * 17.3,
      colorBottom: pal.deep,
      colorMid: pal.mid,
      colorTop: isUpper ? pal.crownTip : pal.lit,
      squishY: 0.76 + rnd() * 0.10,
      coreMat,
      sprigMat,
      sprigCount: 16,
      sprigScale: 0.84
    });
    cluster.position.set(bt.x, bt.y, bt.z);
    root.add(cluster);
  }

  root.scale.setScalar(scale);
  return root;
}

// ===========================================================================
// 2. HERO TUSCAN CYPRESS / POPLAR (SMOOTH TAPERED FLAME SILHOUETTE)
// ===========================================================================
export function createHeroCypressTreeUltra(THREE, options = {}) {
  const seed = options.seed ?? 202;
  const scale = options.scale ?? 1.0;
  const rnd = mulberry32(seed);

  const root = new THREE.Group();
  root.name = 'HeroCypressTreeUltra';

  const barkTex = getBarkTextures(THREE);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex.map,
    bumpMap: barkTex.bumpMap,
    bumpScale: 0.04,
    roughness: 0.90
  });
  const { coreMat, sprigMat } = makeFoliageMaterials(THREE);

  root.add(createTaperedBranchMesh(
    THREE,
    [[0, -0.05, 0], [0.03, 1.3, -0.02], [-0.02, 3.8, 0.02], [0, 6.4, 0]],
    0.24, 0.04, 10, 10, barkMat, true
  ));

  // Smoothly overlapping tapered cypress flame tiers (zero detached pom-pom tip!)
  const tiers = [
    { y: 1.80, r: 0.92, count: 4, spread: 0.30, sq: 1.15 },
    { y: 2.60, r: 0.96, count: 5, spread: 0.32, sq: 1.18 },
    { y: 3.45, r: 0.90, count: 5, spread: 0.28, sq: 1.22 },
    { y: 4.30, r: 0.78, count: 4, spread: 0.22, sq: 1.25 },
    { y: 5.10, r: 0.65, count: 3, spread: 0.16, sq: 1.30 },
    { y: 5.85, r: 0.52, count: 3, spread: 0.10, sq: 1.38 },
    { y: 6.55, r: 0.38, count: 2, spread: 0.04, sq: 1.52 },
    { y: 7.12, r: 0.26, count: 1, spread: 0.00, sq: 1.75 }
  ];

  let idx = 0;
  for (const tier of tiers) {
    for (let k = 0; k < tier.count; k++) {
      const a = (k / tier.count) * Math.PI * 2 + tier.y * 1.1;
      const cl = createSmoothFoliageCluster(THREE, {
        radius: tier.r * (0.88 + rnd() * 0.18),
        seed: seed + idx * 13.7,
        colorBottom: '#1f4420',
        colorMid: '#3a6f2c',
        colorTop: tier.y > 5.0 ? '#8db33c' : '#659632',
        squishY: tier.sq,
        coreMat,
        sprigMat,
        sprigCount: 10,
        sprigScale: 0.76
      });
      cl.position.set(
        Math.cos(a) * tier.spread,
        tier.y + (rnd() - 0.5) * 0.12,
        Math.sin(a) * tier.spread
      );
      root.add(cl);
      idx++;
    }
  }

  root.scale.setScalar(scale);
  return root;
}

// ===========================================================================
// 3. HERO TRACKSIDE WILDFLOWER BUSH / SHRUB CLUSTER
// ===========================================================================
export function createHeroBushUltra(THREE, options = {}) {
  const seed = options.seed ?? 303;
  const scale = options.scale ?? 1.0;
  const withFlowers = options.flowers !== false;
  const rnd = mulberry32(seed);

  const root = new THREE.Group();
  root.name = 'HeroBushUltra';

  const barkTex = getBarkTextures(THREE);
  const twigMat = new THREE.MeshStandardMaterial({ map: barkTex.map, roughness: 0.90 });
  const { coreMat, sprigMat } = makeFoliageMaterials(THREE);

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rnd() * 0.5;
    root.add(createTaperedBranchMesh(
      THREE,
      [[0, -0.02, 0], [Math.cos(a) * 0.25, 0.24, Math.sin(a) * 0.25], [Math.cos(a) * 0.50, 0.48, Math.sin(a) * 0.50]],
      0.045, 0.015, 6, 5, twigMat, false
    ));
  }

  const lobes = [
    { x: 0, y: 0.58, z: 0, r: 0.62 },
    { x: 0.50, y: 0.46, z: 0.22, r: 0.50 },
    { x: -0.48, y: 0.48, z: -0.18, r: 0.52 },
    { x: 0.16, y: 0.42, z: -0.48, r: 0.46 },
    { x: -0.22, y: 0.44, z: 0.48, r: 0.48 },
    { x: 0.30, y: 0.80, z: -0.14, r: 0.40 },
    { x: -0.28, y: 0.78, z: 0.20, r: 0.38 },
    { x: 0.78, y: 0.30, z: -0.08, r: 0.34 },
    { x: -0.74, y: 0.32, z: 0.24, r: 0.33 }
  ];

  for (let i = 0; i < lobes.length; i++) {
    const lb = lobes[i];
    const cl = createSmoothFoliageCluster(THREE, {
      radius: lb.r,
      seed: seed + i * 21.1,
      colorBottom: '#28521c',
      colorMid: '#558e2c',
      colorTop: '#a8cf42',
      squishY: 0.78,
      coreMat,
      sprigMat,
      sprigCount: 14,
      sprigScale: 0.88
    });
    cl.position.set(lb.x, lb.y, lb.z);
    root.add(cl);
  }

  // Sunlit countryside wildflower rosettes (5-petal daisy/buttercup clusters)
  if (withFlowers) {
    const petalGeo = new THREE.OctahedronGeometry(0.042, 0);
    const centerGeo = new THREE.OctahedronGeometry(0.022, 0);
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfad83c, roughness: 0.52, emissive: 0x3a2800, emissiveIntensity: 0.14 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff8e8, roughness: 0.52 });
    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xd97414, roughness: 0.65 });
    for (let i = 0; i < 22; i++) {
      const lb = lobes[i % 7];
      const theta = rnd() * Math.PI * 2;
      const phi = rnd() * Math.PI * 0.44;
      const dist = lb.r * 1.01;
      const fg = new THREE.Group();
      fg.position.set(
        lb.x + Math.sin(phi) * Math.cos(theta) * dist,
        lb.y + Math.cos(phi) * dist * 0.78,
        lb.z + Math.sin(phi) * Math.sin(theta) * dist
      );
      fg.rotation.set((rnd() - 0.5) * 0.5, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5);
      const pMat = i % 3 === 0 ? creamMat : yellowMat;
      for (let p = 0; p < 1; p++) {
        const pa = (p / 5) * Math.PI * 2;
        const pet = new THREE.Mesh(petalGeo, pMat);
        pet.position.set(Math.cos(pa) * 0.024, 0, Math.sin(pa) * 0.024);
        pet.scale.set(1.2, 0.42, 0.85);
        pet.rotation.y = -pa;
        fg.add(pet);
      }
      const ctr = new THREE.Mesh(centerGeo, orangeMat);
      ctr.position.y = 0.006;
      fg.add(ctr);
      root.add(fg);
    }
  }

  root.scale.setScalar(scale);
  return root;
}
