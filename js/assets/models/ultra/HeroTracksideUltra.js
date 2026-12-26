/**
 * Model #4: HeroTracksideUltra.js (v2 — Sculpted Mortise-and-Tenon Fence + Sunlit Veined Sunflower Leaves)
 * Ultra-Quality Trackside Props Set for Golden Harvest Rally 3D
 * Standalone Three.js ES module (compatible with Three r170+).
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

const _cache = {};

// ---------------------------------------------------------------------------
// High-Res Procedural PBR Textures
// ---------------------------------------------------------------------------
function getTimberTextures(THREE) {
  if (_cache.timber) return _cache.timber;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  // Rich weathered European cedar/oak
  ctx.fillStyle = '#9c7146';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(4101);
  // Subtle wood grain fibers + weathered knots
  for (let i = 0; i < 280; i++) {
    const x = rnd() * w;
    const dark = rnd() < 0.52;
    ctx.strokeStyle = dark
      ? `rgba(62, 38, 18, ${0.18 + rnd() * 0.28})`
      : `rgba(216, 182, 134, ${0.16 + rnd() * 0.24})`;
    ctx.lineWidth = 1.2 + rnd() * 4.5;
    bctx.strokeStyle = dark ? 'rgba(28,28,28,0.55)' : 'rgba(225,225,225,0.45)';
    bctx.lineWidth = ctx.lineWidth;

    const amp = (rnd() - 0.5) * 7;
    const ph = rnd() * Math.PI * 2;
    ctx.beginPath(); bctx.beginPath();
    for (let y = 0; y <= h; y += 16) {
      const cx = x + Math.sin((y / h) * Math.PI * 2 + ph) * amp;
      if (y === 0) { ctx.moveTo(cx, y); bctx.moveTo(cx, y); }
      else { ctx.lineTo(cx, y); bctx.lineTo(cx, y); }
    }
    ctx.stroke(); bctx.stroke();
  }

  // 4 natural wood knots
  for (let k = 0; k < 4; k++) {
    const kx = 60 + rnd() * (w - 120);
    const ky = 60 + rnd() * (h - 120);
    for (let r = 18; r >= 4; r -= 4) {
      ctx.strokeStyle = r < 9 ? 'rgba(46,28,14,0.65)' : 'rgba(72,46,22,0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 0.65, r * 1.35, 0.1, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  _cache.timber = { map, bumpMap };
  return _cache.timber;
}

function getHorizontalTimberTextures(THREE) {
  if (_cache.timberH) return _cache.timberH;
  const base = getTimberTextures(THREE);
  const map = base.map.clone();
  map.needsUpdate = true;
  map.center.set(0.5, 0.5);
  map.rotation = Math.PI / 2;
  map.repeat.set(1, 2.5);
  const bumpMap = base.bumpMap.clone();
  bumpMap.needsUpdate = true;
  bumpMap.center.set(0.5, 0.5);
  bumpMap.rotation = Math.PI / 2;
  bumpMap.repeat.set(1, 2.5);
  _cache.timberH = { map, bumpMap };
  return _cache.timberH;
}

function getWheatEarTexture(THREE) {
  if (_cache.wheatEar) return _cache.wheatEar;
  const w = 128, h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c89228';
  ctx.fillRect(0, 0, w, h);
  for (let row = 0; row < 12; row++) {
    const y = row * 22;
    for (let col = 0; col < 4; col++) {
      const x = col * 32 + (row % 2) * 16;
      ctx.fillStyle = (row + col) % 2 === 0 ? '#f2c74b' : '#dfaa32';
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 10, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(110, 68, 12, 0.55)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cache.wheatEar = tex;
  return tex;
}

function getSunflowerLeafTexture(THREE) {
  if (_cache.sunLeaf) return _cache.sunLeaf;
  const s = 256;
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#4f8a26');
  g.addColorStop(0.5, '#62a330');
  g.addColorStop(1, '#79ba3c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  // Bright yellow-green central midrib & branching botanical veins
  ctx.strokeStyle = 'rgba(176, 224, 96, 0.72)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 240); ctx.stroke();
  ctx.lineWidth = 2.5;
  for (let y = 32; y < 220; y += 34) {
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(128, y);
      ctx.quadraticCurveTo(128 + side * 48, y + 12, 128 + side * 98, y + 36);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cache.sunLeaf = tex;
  return tex;
}

function getSunflowerDiskTexture(THREE) {
  if (_cache.sunDisk) return _cache.sunDisk;
  const s = 512;
  const c = document.createElement('canvas'); c.width = s; c.height = s;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = s; b.height = s;
  const bctx = b.getContext('2d');
  const cx = s / 2, cy = s / 2;

  const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 250);
  grad.addColorStop(0, '#2a180c');
  grad.addColorStop(0.68, '#3f2410');
  grad.addColorStop(0.88, '#7a4a16');
  grad.addColorStop(1.0, '#c78c1a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, s, s);

  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < 620; i++) {
    const r = Math.sqrt(i / 620) * 238;
    const a = i * golden;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    const sr = 3.5 + (r / 240) * 5.2;
    const rimT = r / 240;

    ctx.fillStyle = rimT > 0.78
      ? `rgb(${155 + Math.floor(rimT * 70)}, ${102 + Math.floor(rimT * 50)}, 24)`
      : `rgb(${48 + Math.floor(rimT * 42)}, ${28 + Math.floor(rimT * 24)}, 14)`;
    ctx.beginPath(); ctx.arc(px, py, sr, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = 'rgba(255,215,120,0.22)';
    ctx.beginPath(); ctx.arc(px - sr * 0.28, py - sr * 0.28, sr * 0.35, 0, Math.PI * 2); ctx.fill();

    bctx.fillStyle = '#e0e0e0';
    bctx.beginPath(); bctx.arc(px, py, sr * 0.85, 0, Math.PI * 2); bctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  _cache.sunDisk = { map, bumpMap };
  return _cache.sunDisk;
}

function getChevronSignTexture(THREE, direction = 'right') {
  const key = 'chevron_' + direction;
  if (_cache[key]) return _cache[key];

  const w = 512, h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f2be1a';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let y = 0; y < h; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < w; x += 8) ctx.fillRect(x, y, 3, 3);
  }

  ctx.fillStyle = '#14161a';
  const dir = direction === 'left' ? -1 : 1;
  for (let i = 0; i < 3; i++) {
    const cx = 100 + i * 155;
    ctx.beginPath();
    ctx.moveTo(cx - 42 * dir, 14);
    ctx.lineTo(cx + 28 * dir, 14);
    ctx.lineTo(cx + 96 * dir, h / 2);
    ctx.lineTo(cx + 28 * dir, h - 14);
    ctx.lineTo(cx - 42 * dir, h - 14);
    ctx.lineTo(cx + 26 * dir, h / 2);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#14161a';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, w - 14, h - 14);

  const dust = ctx.createLinearGradient(0, h * 0.72, 0, h);
  dust.addColorStop(0, 'rgba(155, 128, 86, 0)');
  dust.addColorStop(1, 'rgba(145, 118, 78, 0.34)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  ctx.fillStyle = '#9aa0a8';
  for (const [rx, ry] of [[36, 36], [w - 36, 36], [36, h - 36], [w - 36, h - 36]]) {
    ctx.beginPath(); ctx.arc(rx, ry, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  _cache[key] = map;
  return map;
}

// Helper: beveled rounded-square prism (for hand-hewn timber posts & rails — ZERO sharp 90° boxes!)
function createBeveledBeamGeo(THREE, width, height, depth, radius = 0.022) {
  const s = new THREE.Shape();
  const hw = width * 0.5, hh = height * 0.5, r = Math.min(radius, hw * 0.4, hh * 0.4);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: r * 0.6,
    bevelSize: r * 0.5,
    bevelSegments: 2,
    curveSegments: 4
  });
  geo.center();
  return geo;
}

// ===========================================================================
// 1. ULTRA-CRAFTED COUNTRYSIDE TIMBER & STONE-PLINTH FENCE SEGMENT
// ===========================================================================
export function createHeroFenceSegmentUltra(THREE, options = {}) {
  const length = options.length ?? 3.0;
  const includeEndPost = options.includeEndPost !== false;
  const seed = options.seed ?? 11;
  const rnd = mulberry32(seed);

  const root = new THREE.Group();
  root.name = 'HeroFenceSegmentUltra';

  const timber = getTimberTextures(THREE);
  const timberH = getHorizontalTimberTextures(THREE);

  const postWoodMat = new THREE.MeshStandardMaterial({
    map: timber.map,
    bumpMap: timber.bumpMap,
    bumpScale: 0.038,
    roughness: 0.84,
    metalness: 0.02
  });
  const railWoodMat = new THREE.MeshStandardMaterial({
    map: timberH.map,
    bumpMap: timberH.bumpMap,
    bumpScale: 0.036,
    roughness: 0.84,
    metalness: 0.02
  });
  const stonePlinthMat = new THREE.MeshStandardMaterial({
    color: 0xa69d8e,
    roughness: 0.92,
    metalness: 0.02
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xb8623d, // warm sculpted terracotta cap
    roughness: 0.72,
    metalness: 0.04
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x3b4048,
    metalness: 0.82,
    roughness: 0.38
  });
  const mossStoneMat = new THREE.MeshStandardMaterial({
    color: 0x8d887a,
    roughness: 0.94
  });

  // Shared beveled geometries
  const postGeo = createBeveledBeamGeo(THREE, 0.21, 1.06, 0.21, 0.028);
  const railGeo = createBeveledBeamGeo(THREE, length - 0.14, 0.14, 0.088, 0.020);
  const stoneCollarGeo = createBeveledBeamGeo(THREE, 0.29, 0.22, 0.29, 0.035);

  const buildPost = (xPos) => {
    const pg = new THREE.Group();
    pg.position.set(xPos, 0, 0);
    pg.rotation.set((rnd() - 0.5) * 0.025, (rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.025);

    // 1. Weathered carved stone footing plinth anchoring post into ground
    const plinth = new THREE.Mesh(stoneCollarGeo, stonePlinthMat);
    plinth.position.y = 0.10;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    pg.add(plinth);

    // 2-3 small natural fieldstones nestled at base of post
    for (let k = 0; k < 3; k++) {
      const a = k * 2.1 + rnd() * 0.8;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.065 + rnd() * 0.035, 1), mossStoneMat);
      rock.position.set(Math.cos(a) * 0.18, 0.035, Math.sin(a) * 0.18);
      rock.scale.set(1.2, 0.65, 1.0);
      rock.rotation.y = rnd() * Math.PI;
      rock.receiveShadow = true;
      pg.add(rock);
    }

    // 2. Hand-hewn beveled oak timber post
    const post = new THREE.Mesh(postGeo, postWoodMat);
    post.position.y = 0.72;
    post.castShadow = true;
    post.receiveShadow = true;
    pg.add(post);

    // 3. Stepped cornice molding + sculpted terracotta pyramidal finial cap
    const neck = new THREE.Mesh(createBeveledBeamGeo(THREE, 0.24, 0.045, 0.24, 0.012), postWoodMat);
    neck.position.y = 1.24;
    pg.add(neck);

    const capSkirt = new THREE.Mesh(createBeveledBeamGeo(THREE, 0.27, 0.055, 0.27, 0.014), capMat);
    capSkirt.position.y = 1.29;
    capSkirt.castShadow = true;
    pg.add(capSkirt);

    const capPyr = new THREE.Mesh(new THREE.ConeGeometry(0.185, 0.11, 4).rotateY(Math.PI / 4), capMat);
    capPyr.position.y = 1.37;
    capPyr.castShadow = true;
    pg.add(capPyr);

    const finialBall = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), capMat);
    finialBall.position.y = 1.43;
    pg.add(finialBall);

    // 4. Forged steel mortise corner-plates + hex bolt heads flanking rail joints
    for (const ry of [0.48, 0.94]) {
      for (const zSide of [-1, 1]) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.016), ironMat);
        plate.position.set(0, ry, zSide * 0.11);
        pg.add(plate);
        for (const bx of [-0.075, 0.075]) {
          const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.024, 6).rotateX(Math.PI / 2), ironMat);
          bolt.position.set(bx, ry, zSide * 0.118);
          pg.add(bolt);
        }
      }
    }

    return pg;
  };

  root.add(buildPost(0));
  if (includeEndPost) root.add(buildPost(length));

  // Two beveled mortise-and-tenon horizontal oak rails (entering cleanly into posts)
  for (const ry of [0.48, 0.94]) {
    const rail = new THREE.Mesh(railGeo, railWoodMat);
    rail.position.set(length * 0.5, ry, 0);
    rail.castShadow = true;
    rail.receiveShadow = true;
    root.add(rail);
  }

  // Subtle rustic angled timber cross-brace between lower & upper rails (classic European ranch fence!)
  const pA = new THREE.Vector3(0.16, 0.48, 0.0);
  const pB = new THREE.Vector3(length * 0.34, 0.94, 0.0);
  const braceLen = pA.distanceTo(pB);
  const brace = new THREE.Mesh(createBeveledBeamGeo(THREE, 0.085, braceLen, 0.068, 0.014), postWoodMat);
  brace.position.copy(pA).add(pB).multiplyScalar(0.5);
  brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), pB.clone().sub(pA).normalize());
  brace.castShadow = true;
  root.add(brace);

  return root;
}

// ===========================================================================
// 2. HERO SCULPTED SUNFLOWER (CLEAN SUNLIT VEINED LEAVES — ZERO BLACK BLOBS!)
// ===========================================================================
export function createHeroSunflowerUltra(THREE, options = {}) {
  const height = options.height ?? 1.85;
  const seed = options.seed ?? 22;
  const rnd = mulberry32(seed);

  const root = new THREE.Group();
  root.name = 'HeroSunflowerUltra';

  const diskTex = getSunflowerDiskTexture(THREE);
  const leafTex = getSunflowerLeafTexture(THREE);

  const stemMat = new THREE.MeshStandardMaterial({
    color: 0x548c2b,
    roughness: 0.76
  });
  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    roughness: 0.68,
    emissive: 0x182b08,
    emissiveIntensity: 0.22, // subtle backlit leaf translucency so leaves NEVER turn black!
    side: THREE.DoubleSide
  });
  const petalMat = new THREE.MeshStandardMaterial({
    color: 0xfac81e,
    emissive: 0x3a2400,
    emissiveIntensity: 0.14,
    roughness: 0.50,
    side: THREE.DoubleSide
  });
  const petalInnerMat = new THREE.MeshStandardMaterial({
    color: 0xffdc3d,
    emissive: 0x422a00,
    emissiveIntensity: 0.16,
    roughness: 0.46,
    side: THREE.DoubleSide
  });
  const diskMat = new THREE.MeshStandardMaterial({
    map: diskTex.map,
    bumpMap: diskTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.88
  });

  // Curved organic sunflower stalk
  const bendX = (rnd() - 0.5) * 0.14;
  const bendZ = 0.08 + rnd() * 0.12;
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0),
    new THREE.Vector3(bendX * 0.4, height * 0.35, bendZ * 0.25),
    new THREE.Vector3(bendX * 0.85, height * 0.72, bendZ * 0.65),
    new THREE.Vector3(bendX, height, bendZ)
  ]);
  const stemMesh = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 14, 0.028, 8, false), stemMat);
  stemMesh.castShadow = true;
  root.add(stemMesh);

  // Sculpted broad heart-shaped sunflower leaves with upward-facing sunlit UVs & normals
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(0.14, 0.04, 0.21, 0.18, 0.0, 0.32);
  leafShape.bezierCurveTo(-0.21, 0.18, -0.14, 0.04, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 10);
  // Normalize UVs cleanly to [0..1] and arch outward gracefully
  const lPos = leafGeo.attributes.position;
  const lUv = leafGeo.attributes.uv;
  for (let i = 0; i < lPos.count; i++) {
    const lx = lPos.getX(i);
    const ly = lPos.getY(i);
    lUv.setXY(i, (lx + 0.22) / 0.44, ly / 0.32);
    // Arch leaf gently downward along length so upper surface faces sky/sun!
    lPos.setZ(i, Math.sin((ly / 0.32) * Math.PI) * 0.055);
  }
  leafGeo.computeVertexNormals();

  // Place leaves gracefully along lower/mid stem (t = 0.25, 0.45, 0.65), splayed sideways to catch sunlight!
  const leafSpecs = [
    { t: 0.26, yaw: -1.15, scale: 1.05 },
    { t: 0.46, yaw:  1.25, scale: 0.96 },
    { t: 0.64, yaw: -1.45, scale: 0.82 }
  ];
  for (const ls of leafSpecs) {
    const pt = stemCurve.getPointAt(ls.t);
    const lMesh = new THREE.Mesh(leafGeo, leafMat);
    lMesh.position.copy(pt);
    // Rotate leaf horizontally outward so its sunlit top face points UP (+Y) toward the sun!
    lMesh.rotation.order = 'YXZ';
    lMesh.rotation.y = ls.yaw + (rnd() - 0.5) * 0.25;
    lMesh.rotation.x = Math.PI * 0.42; // splayed outward ~75° from vertical, facing sky!
    lMesh.scale.setScalar(ls.scale);
    lMesh.castShadow = true;
    lMesh.receiveShadow = true;
    root.add(lMesh);
  }

  // Flower Head Assembly
  const head = new THREE.Group();
  head.position.set(bendX, height, bendZ);
  head.rotation.x = 0.22;
  root.add(head);

  const calyx = new THREE.Mesh(
    new THREE.SphereGeometry(0.19, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(-Math.PI / 2),
    stemMat
  );
  calyx.scale.set(1, 1, 0.55);
  calyx.position.z = -0.02;
  calyx.castShadow = true;
  head.add(calyx);

  const disk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.185, 0.055, 24).rotateX(Math.PI / 2),
    diskMat
  );
  disk.position.z = 0.025;
  disk.castShadow = true;
  head.add(disk);

  const pShape = new THREE.Shape();
  pShape.moveTo(0, 0);
  pShape.quadraticCurveTo(0.048, 0.08, 0.032, 0.17);
  pShape.quadraticCurveTo(0.0, 0.23, 0.0, 0.245);
  pShape.quadraticCurveTo(0.0, 0.23, -0.032, 0.17);
  pShape.quadraticCurveTo(-0.048, 0.08, 0, 0);
  const petalGeo = new THREE.ShapeGeometry(pShape, 6);
  const pPos = petalGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const py = pPos.getY(i);
    pPos.setZ(i, Math.sin(py * 10) * 0.018 - py * py * 0.25);
  }
  petalGeo.computeVertexNormals();

  for (let layer = 0; layer < 2; layer++) {
    const count = 14;
    const mat = layer === 0 ? petalMat : petalInnerMat;
    const zOff = layer === 0 ? 0.008 : 0.024;
    const scaleL = layer === 0 ? 1.05 : 0.86;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + layer * (Math.PI / count);
      const pg = new THREE.Group();
      pg.rotation.z = a;
      const pet = new THREE.Mesh(petalGeo, mat);
      pet.position.set(0, 0.155, zOff);
      pet.rotation.x = layer === 0 ? -0.18 : 0.06;
      pet.scale.setScalar(scaleL);
      pet.castShadow = true;
      pg.add(pet);
      head.add(pg);
    }
  }

  return root;
}

// ===========================================================================
// 3. GOLDEN HARVEST WHEAT CLUSTER (BRAIDED WHEAT HEADS)
// ===========================================================================
export function createHeroWheatClusterUltra(THREE, options = {}) {
  const seed = options.seed ?? 33;
  const count = options.stalks ?? 20;
  const scale = options.scale ?? 1.0;
  const rnd = mulberry32(seed);

  const root = new THREE.Group();
  root.name = 'HeroWheatClusterUltra';

  const stalkMat = new THREE.MeshStandardMaterial({ color: 0xc29e44, roughness: 0.82 });
  const earMat = new THREE.MeshStandardMaterial({
    map: getWheatEarTexture(THREE),
    emissive: 0x2b1c00,
    emissiveIntensity: 0.08,
    roughness: 0.78
  });
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x7c9834, roughness: 0.80, side: THREE.DoubleSide });

  const earProfile = [
    new THREE.Vector2(0.008, -0.11),
    new THREE.Vector2(0.024, -0.075),
    new THREE.Vector2(0.032, -0.03),
    new THREE.Vector2(0.030,  0.02),
    new THREE.Vector2(0.025,  0.065),
    new THREE.Vector2(0.015,  0.10),
    new THREE.Vector2(0.003,  0.135)
  ];
  const earGeo = new THREE.LatheGeometry(earProfile, 10);

  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = Math.sqrt(rnd()) * 0.34;
    const bx = Math.cos(a) * rad;
    const bz = Math.sin(a) * rad;
    const h = 0.88 + rnd() * 0.42;
    const lean = 0.18 + rnd() * 0.24;
    const dirX = Math.cos(a + (rnd() - 0.5) * 0.5);
    const dirZ = Math.sin(a + (rnd() - 0.5) * 0.5);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bx, -0.02, bz),
      new THREE.Vector3(bx + dirX * lean * 0.3, h * 0.5, bz + dirZ * lean * 0.3),
      new THREE.Vector3(bx + dirX * lean, h, bz + dirZ * lean)
    ]);
    const st = new THREE.Mesh(new THREE.TubeGeometry(curve, 6, 0.011, 5, false), stalkMat);
    st.castShadow = true;
    root.add(st);

    const tip = curve.getPointAt(1);
    const tan = curve.getTangentAt(1);
    const ear = new THREE.Mesh(earGeo, earMat);
    ear.position.copy(tip).addScaledVector(tan, 0.08);
    const droop = tan.clone().add(new THREE.Vector3(dirX * 0.35, -0.25, dirZ * 0.35)).normalize();
    ear.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), droop);
    ear.castShadow = true;
    root.add(ear);
  }

  const bladeGeo = new THREE.PlaneGeometry(0.055, 0.46, 1, 3);
  bladeGeo.translate(0, 0.23, 0);
  const bPos = bladeGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const by = bPos.getY(i);
    bPos.setX(i, bPos.getX(i) * (1 - by / 0.50));
    bPos.setZ(i, by * by * 0.45);
  }
  bladeGeo.computeVertexNormals();

  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2 + rnd() * 0.4;
    const bl = new THREE.Mesh(bladeGeo, bladeMat);
    bl.position.set(Math.cos(a) * 0.22, -0.02, Math.sin(a) * 0.22);
    bl.rotation.y = -a + Math.PI / 2;
    bl.rotation.x = 0.22 + rnd() * 0.25;
    root.add(bl);
  }

  root.scale.setScalar(scale);
  return root;
}

// ===========================================================================
// 4. GROUP B REFLECTIVE RALLY CHEVRON TURN SIGN
// ===========================================================================
export function createHeroRallySignUltra(THREE, options = {}) {
  const direction = options.direction || 'right';
  const root = new THREE.Group();
  root.name = 'HeroRallySignUltra';

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xb2bac2, metalness: 0.78, roughness: 0.34 });
  const backMetalMat = new THREE.MeshStandardMaterial({ color: 0x5c636b, metalness: 0.58, roughness: 0.48 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x99958c, roughness: 0.94 });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: getChevronSignTexture(THREE, direction),
    roughness: 0.32,
    metalness: 0.14
  });

  for (const sx of [-0.52, 0.52]) {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.14, 12), concreteMat);
    collar.position.set(sx, 0.05, 0);
    collar.receiveShadow = true;
    root.add(collar);

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 1.92, 12), steelMat);
    post.position.set(sx, 0.96, 0);
    post.castShadow = true;
    root.add(post);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 12), backMetalMat);
    cap.position.set(sx, 1.93, 0);
    root.add(cap);

    for (const cy of [1.26, 1.72]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.09), steelMat);
      clamp.position.set(sx, cy, 0.01);
      root.add(clamp);
    }
  }

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(1.68, 0.78, 0.036),
    [backMetalMat, backMetalMat, backMetalMat, backMetalMat, signFaceMat, backMetalMat]
  );
  board.position.set(0, 1.49, 0.052);
  board.castShadow = true;
  board.receiveShadow = true;
  root.add(board);

  return root;
}
