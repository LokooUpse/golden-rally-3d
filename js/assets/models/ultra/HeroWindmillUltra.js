/**
 * Model #3: HeroWindmillUltra.js
 * Ultra-Quality European Countryside Stone & Timber Windmill for Golden Harvest Rally 3D
 * Standalone Three.js ES module (compatible with Three r170+).
 *
 * Exports:
 *   - createHeroWindmillUltra(THREE, options) -> { root, rotorPivot, update(dt) }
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
// High-Res Procedural PBR Textures (Stone, Aged Stucco, Terracotta Roof, Oak Timber, Canvas)
// ---------------------------------------------------------------------------
const _texCache = {};

function getStoneTextures(THREE) {
  if (_texCache.stone) return _texCache.stone;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  // Mortar bed
  ctx.fillStyle = '#9c9385';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#282828';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(3101);
  const rows = 10;
  const rowH = h / rows;

  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * 34 - 20;
    while (x < w + 40) {
      const sw = 44 + rnd() * 48;
      const sh = rowH - 6;
      const shade = 115 + Math.floor(rnd() * 58);
      const warm = Math.floor((rnd() - 0.35) * 24);
      const col = `rgb(${Math.min(255, shade + warm + 12)}, ${Math.min(255, shade + warm * 0.5 + 4)}, ${Math.max(50, shade - 8)})`;

      for (const ox of [-w, 0, w]) {
        const px = x + ox;
        if (px + sw < -10 || px > w + 10) continue;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.roundRect(px + 3, r * rowH + 3, sw - 6, sh, 7);
        ctx.fill();
        // Subtle top highlight on each stone block
        ctx.strokeStyle = 'rgba(255,248,235,0.22)';
        ctx.lineWidth = 2;
        ctx.stroke();

        bctx.fillStyle = `rgb(${175 + Math.floor(rnd() * 65)},${175 + Math.floor(rnd() * 65)},${175 + Math.floor(rnd() * 65)})`;
        bctx.beginPath();
        bctx.roundRect(px + 4, r * rowH + 4, sw - 8, sh - 2, 6);
        bctx.fill();
      }
      x += sw;
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1.2);

  _texCache.stone = { map, bumpMap };
  return _texCache.stone;
}

function getStuccoTextures(THREE) {
  if (_texCache.stucco) return _texCache.stucco;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  // Warm cream Mediterranean/countryside lime plaster
  ctx.fillStyle = '#ebe1cf';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(3102);
  // Subtle organic plaster mottling & trowel texture
  for (let i = 0; i < 650; i++) {
    const x = rnd() * w, y = rnd() * h;
    const rad = 10 + rnd() * 34;
    const dark = rnd() < 0.5;
    ctx.fillStyle = dark ? 'rgba(175, 154, 124, 0.09)' : 'rgba(255, 250, 240, 0.11)';
    ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2); ctx.fill();

    bctx.fillStyle = dark ? 'rgba(105,105,105,0.16)' : 'rgba(155,155,155,0.16)';
    bctx.beginPath(); bctx.arc(x, y, rad * 0.7, 0, Math.PI * 2); bctx.fill();
  }

  // A few exposed rustic stone patches peeking through aged plaster
  for (let p = 0; p < 10; p++) {
    const px = rnd() * w;
    const py = h * (0.18 + rnd() * 0.72);
    for (let k = 0; k < 5; k++) {
      const sx = px + (rnd() - 0.5) * 44;
      const sy = py + (rnd() - 0.5) * 26;
      const sw = 18 + rnd() * 18;
      const sh = 11 + rnd() * 10;
      ctx.fillStyle = `rgb(${152 + Math.floor(rnd() * 30)}, ${138 + Math.floor(rnd() * 24)}, ${118 + Math.floor(rnd() * 20)})`;
      ctx.beginPath(); ctx.roundRect(sx, sy, sw, sh, 4); ctx.fill();
      bctx.fillStyle = '#555555';
      bctx.beginPath(); bctx.roundRect(sx, sy, sw, sh, 4); bctx.fill();
    }
  }

  // Subtle weathered ochre warmth at lower edge
  const grad = ctx.createLinearGradient(0, h * 0.75, 0, h);
  grad.addColorStop(0, 'rgba(165, 136, 98, 0)');
  grad.addColorStop(1, 'rgba(140, 112, 78, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.75, w, h * 0.25);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.5, 1.5);

  _texCache.stucco = { map, bumpMap };
  return _texCache.stucco;
}

function getTerracottaRoofTextures(THREE) {
  if (_texCache.roof) return _texCache.roof;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#7e2a1d';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(3103);
  const rows = 14;
  const cols = 12;
  const rw = w / cols;
  const rh = h / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + offset;
      const y = r * rh;
      const v = Math.floor((rnd() - 0.5) * 32);
      const R = Math.min(255, Math.max(120, 178 + v));
      const G = Math.min(200, Math.max(40, 62 + Math.floor(v * 0.6)));
      const B = Math.min(140, Math.max(28, 44 + Math.floor(v * 0.4)));

      // Rounded-bottom clay shingle
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + rw - 2, y);
      ctx.lineTo(x + rw - 2, y + rh * 0.65);
      ctx.quadraticCurveTo(x + rw * 0.5, y + rh * 1.12, x + 2, y + rh * 0.65);
      ctx.closePath();
      ctx.fill();

      // Shadow lip beneath each shingle
      ctx.strokeStyle = 'rgba(42, 12, 8, 0.52)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      bctx.fillStyle = '#d8d8d8';
      bctx.beginPath();
      bctx.moveTo(x + 3, y + 2);
      bctx.lineTo(x + rw - 3, y + 2);
      bctx.lineTo(x + rw - 3, y + rh * 0.62);
      bctx.quadraticCurveTo(x + rw * 0.5, y + rh * 1.05, x + 3, y + rh * 0.62);
      bctx.closePath();
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.8);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1.8);

  _texCache.roof = { map, bumpMap };
  return _texCache.roof;
}

function getWoodTextures(THREE) {
  if (_texCache.wood) return _texCache.wood;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#7a5233';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(3104);
  // Plank joints
  const planks = 6;
  const pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const shade = (rnd() - 0.5) * 26;
    ctx.fillStyle = `rgb(${124 + shade}, ${84 + shade * 0.7}, ${52 + shade * 0.5})`;
    ctx.fillRect(p * pw + 2, 0, pw - 4, h);
    ctx.fillStyle = 'rgba(28,16,8,0.65)';
    ctx.fillRect(p * pw, 0, 3, h);
    bctx.fillStyle = '#242424';
    bctx.fillRect(p * pw, 0, 3, h);
  }
  // Wood grain streaks
  for (let i = 0; i < 240; i++) {
    const x = rnd() * w;
    ctx.strokeStyle = rnd() < 0.5 ? 'rgba(54,32,16,0.22)' : 'rgba(176,132,88,0.18)';
    ctx.lineWidth = 1 + rnd() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rnd() - 0.5) * 8, h);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;

  _texCache.wood = { map, bumpMap };
  return _texCache.wood;
}

function getSailCanvasTexture(THREE) {
  if (_texCache.sail) return _texCache.sail;
  const w = 256, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Warm sun-bleached linen sail cloth
  ctx.fillStyle = '#f2e8d2';
  ctx.fillRect(0, 0, w, h);

  // Subtle woven linen grid
  ctx.fillStyle = 'rgba(135, 114, 82, 0.08)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 1.5);
  for (let x = 0; x < w; x += 6) ctx.fillRect(x, 0, 1.5, h);

  // Stitched horizontal reinforcement seams & red-ochre rustic stripe near tip
  ctx.fillStyle = 'rgba(166, 52, 36, 0.72)';
  ctx.fillRect(0, 42, w, 24);
  ctx.fillRect(0, 76, w, 8);

  ctx.strokeStyle = 'rgba(120, 98, 68, 0.35)';
  ctx.lineWidth = 2;
  for (let y = 120; y < h; y += 90) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  // Subtle border hem
  ctx.strokeStyle = 'rgba(110, 88, 58, 0.45)';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  _texCache.sail = map;
  return _texCache.sail;
}

// ---------------------------------------------------------------------------
// Main Factory: createHeroWindmillUltra
// ---------------------------------------------------------------------------
export function createHeroWindmillUltra(THREE, options = {}) {
  const scale = options.scale ?? 1.0;
  const root = new THREE.Group();
  root.name = 'HeroWindmillUltra';

  const stoneTex = getStoneTextures(THREE);
  const stuccoTex = getStuccoTextures(THREE);
  const roofTex = getTerracottaRoofTextures(THREE);
  const woodTex = getWoodTextures(THREE);
  const sailTex = getSailCanvasTexture(THREE);

  // --- PBR Materials ---
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.90,
    metalness: 0.02
  });

  const cutStoneMat = new THREE.MeshStandardMaterial({
    color: 0xc2b7a5,
    roughness: 0.86,
    metalness: 0.02
  });

  const stuccoMat = new THREE.MeshStandardMaterial({
    map: stuccoTex.map,
    bumpMap: stuccoTex.bumpMap,
    bumpScale: 0.032,
    roughness: 0.88,
    metalness: 0.01
  });

  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex.map,
    bumpMap: roofTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.72,
    metalness: 0.04
  });

  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTex.map,
    bumpMap: woodTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.82,
    metalness: 0.03
  });

  const darkWoodMat = new THREE.MeshStandardMaterial({
    color: 0x6e4a2d,
    map: woodTex.map,
    roughness: 0.86
  });

  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x3b6346, // classic countryside muted sage-green shutters!
    roughness: 0.76
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x26292e,
    metalness: 0.78,
    roughness: 0.42
  });

  const windowGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b2d3e,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 0.9,
    emissive: 0x3a2810,
    emissiveIntensity: 0.18 // faint warm interior lantern glow
  });

  const sailMat = new THREE.MeshStandardMaterial({
    map: sailTex,
    roughness: 0.86,
    metalness: 0.0,
    side: THREE.DoubleSide
  });

  const burlapMat = new THREE.MeshStandardMaterial({
    color: 0xc5a87d,
    roughness: 0.94
  });

  // =========================================================================
  // 1. TAPERED FIELDSTONE FOUNDATION PLINTH + STUCCO TOWER BODY
  // =========================================================================
  // Lower fieldstone plinth (y = 0 to 1.85m, radius 2.85 -> 2.52)
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.52, 2.88, 1.85, 20), stoneMat);
  plinth.position.y = 0.925;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Carved stone water-table cornice ring between plinth & stucco tower
  const belt1 = new THREE.Mesh(new THREE.CylinderGeometry(2.58, 2.66, 0.22, 20), cutStoneMat);
  belt1.position.y = 1.88;
  belt1.castShadow = true;
  belt1.receiveShadow = true;
  root.add(belt1);

  // Main tapered whitewashed stucco tower (y = 1.95 to 7.45m, radius 2.50 -> 1.82)
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.82, 2.50, 5.55, 24), stuccoMat);
  tower.position.y = 4.72;
  tower.castShadow = true;
  tower.receiveShadow = true;
  root.add(tower);

  // Upper decorative stone cornice ring under rotating cap
  const belt2 = new THREE.Mesh(new THREE.CylinderGeometry(1.94, 1.84, 0.24, 24), cutStoneMat);
  belt2.position.y = 7.42;
  belt2.castShadow = true;
  root.add(belt2);

  // Wooden rotating cap curb ring
  const capCurb = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 1.98, 0.22, 24), darkWoodMat);
  capCurb.position.y = 7.62;
  capCurb.castShadow = true;
  root.add(capCurb);

  // =========================================================================
  // 2. RECESSED STONE ARCHED DOORWAY + HEAVY OAK DOOR + STEPS
  // =========================================================================
  const doorGroup = new THREE.Group();
  doorGroup.position.set(0, 0, 2.56);
  root.add(doorGroup);

  // Stone surround arch & jambs
  const doorSurround = new THREE.Mesh(new THREE.BoxGeometry(1.58, 2.15, 0.42), cutStoneMat);
  doorSurround.position.set(0, 1.075, -0.04);
  doorSurround.castShadow = true;
  doorSurround.receiveShadow = true;
  doorGroup.add(doorSurround);

  const archTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.79, 0.79, 0.42, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2),
    cutStoneMat
  );
  archTop.position.set(0, 2.14, -0.04);
  archTop.castShadow = true;
  doorGroup.add(archTop);

  // Heavy oak plank door recessed inside surround
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.96, 0.14), darkWoodMat);
  doorLeaf.position.set(0, 1.06, 0.12);
  doorGroup.add(doorLeaf);
  const doorArchLeaf = new THREE.Mesh(
    new THREE.CylinderGeometry(0.59, 0.59, 0.14, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2),
    darkWoodMat
  );
  doorArchLeaf.position.set(0, 2.02, 0.12);
  doorGroup.add(doorArchLeaf);

  // Wrought-iron strap hinges & ring handle
  for (const hy of [0.55, 1.52]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.075, 0.04), ironMat);
    strap.position.set(-0.14, hy, 0.195);
    doorGroup.add(strap);
  }
  const ringHandle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.015, 8, 14), ironMat);
  ringHandle.position.set(0.36, 1.05, 0.21);
  doorGroup.add(ringHandle);

  // Two stone entrance steps
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.18, 0.62), cutStoneMat);
  step1.position.set(0, 0.09, 0.38);
  step1.receiveShadow = true;
  doorGroup.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.36), cutStoneMat);
  step2.position.set(0, 0.24, 0.24);
  step2.receiveShadow = true;
  doorGroup.add(step2);

  // =========================================================================
  // 3. WRAP-AROUND TIMBER GALLERY DECK + KNEE BRACES + RAILINGS (y = 3.85m)
  // =========================================================================
  const deckY = 3.85;
  const deckInnerR = 2.15;
  const deckOuterR = 3.22;

  // Planked circular gallery deck ring
  const deckGeo = new THREE.CylinderGeometry(deckOuterR, deckOuterR, 0.14, 24);
  const deckMesh = new THREE.Mesh(deckGeo, woodMat);
  deckMesh.position.y = deckY;
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  root.add(deckMesh);

  // 12 heavy angled timber knee-braces + vertical railing posts + dual handrail rings
  const postCount = 12;
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    const cos = Math.cos(a), sin = Math.sin(a);

    // Angled knee-brace strut supporting deck from tower wall
    const p1 = new THREE.Vector3(cos * (deckInnerR + 0.05), deckY - 0.98, sin * (deckInnerR + 0.05));
    const p2 = new THREE.Vector3(cos * (deckOuterR - 0.12), deckY - 0.06, sin * (deckOuterR - 0.12));
    const len = p1.distanceTo(p2);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, len, 0.14), darkWoodMat);
    brace.position.copy(p1).add(p2).multiplyScalar(0.5);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    brace.castShadow = true;
    root.add(brace);

    // Vertical railing post
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.02, 0.11), darkWoodMat);
    post.position.set(cos * (deckOuterR - 0.08), deckY + 0.56, sin * (deckOuterR - 0.08));
    post.rotation.y = -a;
    post.castShadow = true;
    root.add(post);

    // Top & mid rail segments between adjacent posts
    const aNext = ((i + 1) / postCount) * Math.PI * 2;
    const rRail = deckOuterR - 0.08;
    const r1 = new THREE.Vector3(Math.cos(a) * rRail, 0, Math.sin(a) * rRail);
    const r2 = new THREE.Vector3(Math.cos(aNext) * rRail, 0, Math.sin(aNext) * rRail);
    const segLen = r1.distanceTo(r2);
    const mid = r1.clone().add(r2).multiplyScalar(0.5);
    const yaw = Math.atan2(r2.x - r1.x, r2.z - r1.z);

    for (const ry of [deckY + 0.52, deckY + 1.00]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.085, segLen + 0.04), woodMat);
      rail.position.set(mid.x, ry, mid.z);
      rail.rotation.y = yaw;
      rail.castShadow = true;
      root.add(rail);
    }
  }

  // =========================================================================
  // 4. RECESSED MULLIONED WINDOWS WITH STONE SILLS & SAGE SHUTTERS
  // =========================================================================
  const addWindow = (angle, y, radiusAtY, withShutters = true) => {
    const wg = new THREE.Group();
    wg.position.set(Math.sin(angle) * radiusAtY, y, Math.cos(angle) * radiusAtY);
    wg.rotation.y = angle;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.18, 0.24), darkWoodMat);
    frame.castShadow = true;
    wg.add(frame);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.98, 0.26), windowGlassMat);
    wg.add(glass);

    // Cross muntin bars
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.98, 0.28), darkWoodMat);
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.055, 0.28), darkWoodMat);
    wg.add(vBar, hBar);

    // Carved stone sill
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.08, 0.12, 0.36), cutStoneMat);
    sill.position.set(0, -0.62, 0.05);
    sill.castShadow = true;
    wg.add(sill);

    // Open wooden shutters flanking the window
    if (withShutters) {
      for (const s of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.06, 0.06), shutterMat);
        sh.position.set(s * 0.64, 0, 0.14);
        sh.rotation.y = -s * 0.26;
        sh.castShadow = true;
        wg.add(sh);
      }
    }
    root.add(wg);
  };

  // Lower tier windows (above plinth) & upper tier windows (above gallery)
  addWindow(Math.PI * 0.5, 2.75, 2.38, true);
  addWindow(-Math.PI * 0.5, 2.75, 2.38, true);
  addWindow(Math.PI, 2.75, 2.38, false);
  addWindow(0.0, 5.55, 2.02, true);
  addWindow(Math.PI * 0.65, 5.65, 2.01, true);
  addWindow(-Math.PI * 0.65, 5.65, 2.01, true);

  // =========================================================================
  // 5. SCULPTED RED TERRACOTTA SHINGLED OGIVE CAP + WEATHERVANE + TAILPOLE
  // =========================================================================
  // Graceful curved European windmill dome profile via LatheGeometry
  const capProfile = [
    new THREE.Vector2(2.14, 0.0),
    new THREE.Vector2(2.18, 0.12),
    new THREE.Vector2(2.04, 0.55),
    new THREE.Vector2(1.78, 1.12),
    new THREE.Vector2(1.38, 1.68),
    new THREE.Vector2(0.86, 2.15),
    new THREE.Vector2(0.36, 2.52),
    new THREE.Vector2(0.0, 2.72)
  ];
  const capGeo = new THREE.LatheGeometry(capProfile, 28);
  const capMesh = new THREE.Mesh(capGeo, roofMat);
  capMesh.position.y = 7.66;
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  root.add(capMesh);

  // Decorative cast-iron spire finial & weathervane arrow at peak
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.055, 0.85, 10), ironMat);
  spire.position.y = 10.68;
  root.add(spire);
  const spireBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), ironMat);
  spireBall.position.y = 10.42;
  root.add(spireBall);
  const vaneBar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.055, 0.025), ironMat);
  vaneBar.position.set(0, 10.95, 0);
  vaneBar.rotation.y = 0.5;
  root.add(vaneBar);

  // Rear Timber Tailpole anchored cleanly from cap curb down to gallery deck
  const addBeam = (p1, p2, r1, r2) => {
    const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, len, 10), darkWoodMat);
    m.position.copy(v1).add(v2).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    m.castShadow = true;
    root.add(m);
  };
  addBeam([0, 8.15, -1.65], [0, 3.88, -3.12], 0.11, 0.09);
  for (const s of [-1, 1]) {
    addBeam([s * 1.48, 7.68, -1.18], [0, 5.15, -2.68], 0.075, 0.065);
    addBeam([s * 1.15, 7.68, -1.45], [0, 4.15, -3.02], 0.065, 0.055);
  }

  // =========================================================================
  // 6. HERO 4-BLADE LATTICE & CANVAS WINDMILL SAILS (ANIMATED ROTOR PIVOT!)
  // =========================================================================
  // Front wooden dormer housing for windshaft protruding from terracotta cap
  const hubDormer = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.05, 1.35), darkWoodMat);
  hubDormer.position.set(0, 8.28, 1.48);
  hubDormer.castShadow = true;
  root.add(hubDormer);
  const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.88, 0.58, 4).rotateY(Math.PI / 4), roofMat);
  dormerRoof.position.set(0, 9.04, 1.50);
  dormerRoof.scale.set(0.95, 1.0, 1.25);
  root.add(dormerRoof);

  const rotorPivot = new THREE.Group();
  rotorPivot.name = 'WindmillRotorPivot';
  rotorPivot.position.set(0, 8.32, 2.38);
  // Classic slight 7-degree upward tilt of windmill shaft
  rotorPivot.rotation.x = -0.10;
  // Attractive resting diagonal angle (X-pose)
  rotorPivot.rotation.z = Math.PI / 4;
  root.add(rotorPivot);

  // Heavy cast-iron windshaft nose & canister hub
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 1.05, 16).rotateX(Math.PI / 2), ironMat);
  shaft.position.z = -0.25;
  shaft.castShadow = true;
  rotorPivot.add(shaft);
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), ironMat);
  hubCap.position.z = 0.26;
  rotorPivot.add(hubCap);

  // 4 Hero Sculpted Lattice & Canvas Sails (5.25m blade length)
  const bladeLen = 5.25;
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Group();
    blade.rotation.z = (b * Math.PI) / 2;

    // Main tapered oak stock spar
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.15, bladeLen, 0.16), darkWoodMat);
    spar.position.set(0, bladeLen * 0.5, 0.02);
    spar.castShadow = true;
    blade.add(spar);

    // Sail frame & canvas tilted slightly into the wind (aerodynamic pitch = 14 deg)
    const sailFrame = new THREE.Group();
    sailFrame.position.set(0, 0, 0.02);
    sailFrame.rotation.y = 0.24;
    blade.add(sailFrame);

    // Longitudinal wooden sail battens (outer leading & trailing edge bars)
    const startY = 1.05;
    const endY = bladeLen - 0.12;
    const sailH = endY - startY;
    const sailW = 1.18;

    for (const lx of [0.22, 0.62, 1.02, 1.24]) {
      const batten = new THREE.Mesh(new THREE.BoxGeometry(0.042, sailH, 0.042), woodMat);
      batten.position.set(lx, startY + sailH * 0.5, 0.03);
      batten.castShadow = true;
      sailFrame.add(batten);
    }

    // 11 horizontal wooden lattice cross-bars
    const barCount = 11;
    for (let k = 0; k <= barCount; k++) {
      const by = startY + (k / barCount) * sailH;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(sailW + 0.12, 0.048, 0.048), woodMat);
      bar.position.set(0.64, by, 0.02);
      bar.castShadow = true;
      sailFrame.add(bar);
    }

    // Taut cream linen canvas sail with subtle wind camber
    const canvasGeo = new THREE.PlaneGeometry(sailW - 0.06, sailH - 0.10, 4, 8);
    const cPos = canvasGeo.attributes.position;
    for (let vi = 0; vi < cPos.count; vi++) {
      const ux = cPos.getX(vi) / (sailW * 0.5); // -1..1
      // Gentle wind billow curve
      const billow = (1 - ux * ux) * 0.065;
      cPos.setZ(vi, billow);
    }
    canvasGeo.computeVertexNormals();
    const canvasMesh = new THREE.Mesh(canvasGeo, sailMat);
    canvasMesh.position.set(0.68, startY + sailH * 0.5, 0.055);
    canvasMesh.castShadow = true;
    canvasMesh.receiveShadow = true;
    sailFrame.add(canvasMesh);

    rotorPivot.add(blade);
  }

  // =========================================================================
  // 7. STORYTELLING PROPS AT BASE (FLOUR SACKS, MILLSTONE, OAK BARREL)
  // =========================================================================
  // Leaning carved stone millstone beside entrance
  const millstone = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 20).rotateZ(Math.PI / 2), cutStoneMat);
  millstone.position.set(-1.68, 0.58, 2.38);
  millstone.rotation.set(0.12, 0.55, 0.22);
  millstone.castShadow = true;
  millstone.receiveShadow = true;
  root.add(millstone);
  const millHole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 12).rotateZ(Math.PI / 2), ironMat);
  millHole.position.copy(millstone.position);
  millHole.rotation.copy(millstone.rotation);
  root.add(millHole);

  // Stacked burlap flour sacks on right side of doorway
  const sackCoords = [
    { x: 1.48, y: 0.24, z: 2.48, ry: 0.3, s: [0.44, 0.26, 0.62] },
    { x: 1.84, y: 0.24, z: 2.26, ry: -0.2, s: [0.44, 0.26, 0.60] },
    { x: 1.64, y: 0.48, z: 2.36, ry: 0.75, s: [0.42, 0.25, 0.58] }
  ];
  const sackGeo = new THREE.SphereGeometry(0.5, 14, 10);
  for (const sc of sackCoords) {
    const sack = new THREE.Mesh(sackGeo, burlapMat);
    sack.position.set(sc.x, sc.y, sc.z);
    sack.rotation.y = sc.ry;
    sack.scale.set(...sc.s);
    sack.castShadow = true;
    sack.receiveShadow = true;
    root.add(sack);
  }

  // Oak wine/grain barrel with iron hoops
  const barrel = new THREE.Group();
  barrel.position.set(2.38, 0.46, 1.65);
  const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.30, 0.92, 16), woodMat);
  bBody.castShadow = true;
  barrel.add(bBody);
  for (const hy of [-0.30, 0.30]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.016, 8, 18).rotateX(Math.PI / 2), ironMat);
    hoop.position.y = hy;
    barrel.add(hoop);
  }
  root.add(barrel);

  root.scale.setScalar(scale);

  let triCount = 0;
  root.traverse(o => {
    if (o.isMesh && o.geometry) {
      triCount += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
    }
  });

  return {
    root,
    rotorPivot,
    triCount: Math.round(triCount),
    update(dt) {
      rotorPivot.rotation.z -= dt * 0.42;
    }
  };
}
