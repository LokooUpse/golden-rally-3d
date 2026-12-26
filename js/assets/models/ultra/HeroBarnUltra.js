/**
 * Model #5: HeroBarnUltra.js (v2 — TRUE ULTRA ARCHITECTURAL & STORYTELLING CRAFT)
 * Ultra-Quality Countryside Timber & Stone Barn + Hay Bales & Farmyard Props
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
function getBarnWoodTextures(THREE) {
  if (_cache.barnWood) return _cache.barnWood;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#922c21';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(5101);
  const planks = 10;
  const pw = w / planks;
  for (let p = 0; p < planks; p++) {
    const d = (rnd() - 0.5) * 32;
    ctx.fillStyle = `rgb(${146 + d}, ${46 + d * 0.45}, ${36 + d * 0.35})`;
    ctx.fillRect(p * pw + 2, 0, pw - 4, h);
    // Plank vertical bevel shadow + subtle batten highlight
    ctx.fillStyle = 'rgba(28, 8, 6, 0.78)';
    ctx.fillRect(p * pw, 0, 3.5, h);
    ctx.fillStyle = 'rgba(235, 160, 130, 0.14)';
    ctx.fillRect(p * pw + 4, 0, 2, h);

    bctx.fillStyle = '#181818';
    bctx.fillRect(p * pw, 0, 3.5, h);
  }
  // Fine weathered grain, sun-bleach streaks & horizontal nail-head rows
  for (let i = 0; i < 320; i++) {
    const x = rnd() * w;
    ctx.strokeStyle = rnd() < 0.52 ? 'rgba(55, 14, 10, 0.25)' : 'rgba(225, 145, 118, 0.14)';
    ctx.lineWidth = 1 + rnd() * 2.5;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (rnd() - 0.5) * 5, h); ctx.stroke();
  }
  // Subtle dirt/grime weathering near bottom edge
  const g = ctx.createLinearGradient(0, h * 0.78, 0, h);
  g.addColorStop(0, 'rgba(42, 24, 16, 0)');
  g.addColorStop(1, 'rgba(42, 24, 16, 0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1.5);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1.5);

  _cache.barnWood = { map, bumpMap };
  return _cache.barnWood;
}

function getOakTimberTextures(THREE) {
  if (_cache.oak) return _cache.oak;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#7c5534';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(5199);
  for (let i = 0; i < 240; i++) {
    const x = rnd() * w;
    const dark = rnd() < 0.5;
    ctx.strokeStyle = dark ? 'rgba(44,24,10,0.28)' : 'rgba(182,140,95,0.22)';
    ctx.lineWidth = 1.5 + rnd() * 4;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (rnd() - 0.5) * 6, h); ctx.stroke();
    bctx.strokeStyle = dark ? 'rgba(30,30,30,0.5)' : 'rgba(215,215,215,0.45)';
    bctx.lineWidth = ctx.lineWidth;
    bctx.beginPath(); bctx.moveTo(x, 0); bctx.lineTo(x + (rnd() - 0.5) * 6, h); bctx.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  _cache.oak = { map, bumpMap };
  return _cache.oak;
}

function getStoneFoundationTextures(THREE) {
  if (_cache.stone) return _cache.stone;
  const w = 512, h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#7e7669';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(5102);
  const rows = 5;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    let x = (r % 2) * 32 - 18;
    while (x < w + 30) {
      const sw = 44 + rnd() * 54;
      const sh = rh - 6;
      const shade = 108 + Math.floor(rnd() * 58);
      const warm = Math.floor((rnd() - 0.3) * 24);
      for (const ox of [-w, 0, w]) {
        const px = x + ox;
        if (px + sw < -10 || px > w + 10) continue;
        ctx.fillStyle = `rgb(${shade + warm + 10}, ${shade + warm * 0.5 + 4}, ${shade - 8})`;
        ctx.beginPath(); ctx.roundRect(px + 3, r * rh + 3, sw - 6, sh, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(255,248,235,0.20)';
        ctx.lineWidth = 2;
        ctx.stroke();

        bctx.fillStyle = `rgb(${180 + Math.floor(rnd() * 60)},${180 + Math.floor(rnd() * 60)},${180 + Math.floor(rnd() * 60)})`;
        bctx.beginPath(); bctx.roundRect(px + 4, r * rh + 4, sw - 8, sh - 2, 5); bctx.fill();
      }
      x += sw;
    }
  }
  // Subtle green moss along bottom stones
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(74, 108, 42, ${0.15 + rnd() * 0.25})`;
    ctx.beginPath();
    ctx.ellipse(rnd() * w, h * (0.72 + rnd() * 0.28), 10 + rnd() * 20, 4 + rnd() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3, 1);
  _cache.stone = { map, bumpMap };
  return _cache.stone;
}

function getRoofTileTextures(THREE) {
  if (_cache.roof) return _cache.roof;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#5e2114';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#303030';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(5103);
  const rows = 14, cols = 12;
  const rw = w / cols, rh = h / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (rw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const x = col * rw + off, y = r * rh;
      const v = Math.floor((rnd() - 0.5) * 38);
      ctx.fillStyle = `rgb(${168 + v}, ${68 + Math.floor(v * 0.5)}, ${42 + Math.floor(v * 0.35)})`;
      ctx.beginPath();
      ctx.moveTo(x + 2, y);
      ctx.lineTo(x + rw - 2, y);
      ctx.lineTo(x + rw - 2, y + rh * 0.7);
      ctx.quadraticCurveTo(x + rw * 0.5, y + rh * 1.1, x + 2, y + rh * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(34, 10, 6, 0.55)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Occasional warm mossy/weathered clay tile accent
      if (rnd() < 0.08) {
        ctx.fillStyle = 'rgba(84, 112, 46, 0.28)';
        ctx.fill();
      }

      bctx.fillStyle = '#dcdcdc';
      bctx.beginPath();
      bctx.moveTo(x + 3, y + 2);
      bctx.lineTo(x + rw - 3, y + 2);
      bctx.lineTo(x + rw - 3, y + rh * 0.65);
      bctx.quadraticCurveTo(x + rw * 0.5, y + rh * 1.02, x + 3, y + rh * 0.65);
      bctx.closePath();
      bctx.fill();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 2.2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 2.2);
  _cache.roof = { map, bumpMap };
  return _cache.roof;
}

function getHayTextures(THREE) {
  if (_cache.hay) return _cache.hay;
  const w = 512, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = w; b.height = h;
  const bctx = b.getContext('2d');

  ctx.fillStyle = '#cfa03c';
  ctx.fillRect(0, 0, w, h);
  bctx.fillStyle = '#707070';
  bctx.fillRect(0, 0, w, h);

  const rnd = mulberry32(5104);
  for (let i = 0; i < 1800; i++) {
    const x = rnd() * w, y = rnd() * h;
    const len = 18 + rnd() * 44;
    const ang = (rnd() - 0.5) * 0.35;
    const bright = 0.72 + rnd() * 0.32;
    ctx.strokeStyle = `rgb(${Math.min(255, Math.floor(238 * bright))}, ${Math.min(255, Math.floor(192 * bright))}, ${Math.floor(72 * bright)})`;
    ctx.lineWidth = 1.6 + rnd() * 2.4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); ctx.stroke();

    const bv = Math.floor(80 + bright * 155);
    bctx.strokeStyle = `rgb(${bv},${bv},${bv})`;
    bctx.lineWidth = ctx.lineWidth;
    bctx.beginPath(); bctx.moveTo(x, y); bctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  _cache.hay = { map, bumpMap };
  return _cache.hay;
}

function getFarmSignTexture(THREE) {
  if (_cache.sign) return _cache.sign;
  const w = 512, h = 160;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Vintage weathered cream enamel plaque with dark green border
  ctx.fillStyle = '#f2ead6';
  ctx.beginPath(); ctx.roundRect(6, 6, w - 12, h - 12, 18); ctx.fill();
  ctx.strokeStyle = '#244530';
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#993226';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#1e3826';
  ctx.font = '900 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FERME DU SOLEIL', w / 2, 66);

  ctx.fillStyle = '#8c2e22';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('•  EST. 1924  •', w / 2, 114);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _cache.sign = tex;
  return tex;
}

// ===========================================================================
// 1. STANDALONE GOLDEN STRAW HAY BALE (WITH LOOSE STRAW TUFTS & TWINE)
// ===========================================================================
export function createHeroHayBaleUltra(THREE, options = {}) {
  const type = options.type || 'round';
  const scale = options.scale ?? 1.0;

  const root = new THREE.Group();
  const hayTex = getHayTextures(THREE);
  const hayMat = new THREE.MeshStandardMaterial({
    map: hayTex.map,
    bumpMap: hayTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.92
  });
  const twineMat = new THREE.MeshStandardMaterial({ color: 0x6b4b24, roughness: 0.94 });

  if (type === 'round') {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.25, 24).rotateZ(Math.PI / 2), hayMat);
    cyl.position.y = 0.74;
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    root.add(cyl);

    for (const tx of [-0.42, 0, 0.42]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.766, 0.015, 8, 24).rotateY(Math.PI / 2), twineMat);
      band.position.set(tx, 0.74, 0);
      root.add(band);
    }
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.54, 0.66), hayMat);
    box.position.y = 0.27;
    box.castShadow = true;
    box.receiveShadow = true;
    root.add(box);
    for (const tx of [-0.30, 0.30]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.558, 0.678), twineMat);
      strap.position.set(tx, 0.27, 0);
      root.add(strap);
    }
  }

  root.scale.setScalar(scale);
  return root;
}

// ===========================================================================
// 2. HERO ULTRA-DETAILED COUNTRYSIDE FARMHOUSE BARN LANDMARK
// ===========================================================================
export function createHeroBarnUltra(THREE, options = {}) {
  const scale = options.scale ?? 1.0;
  const root = new THREE.Group();
  root.name = 'HeroBarnUltra';

  const barnTex = getBarnWoodTextures(THREE);
  const oakTex = getOakTimberTextures(THREE);
  const stoneTex = getStoneFoundationTextures(THREE);
  const roofTex = getRoofTileTextures(THREE);
  const hayTex = getHayTextures(THREE);
  const signTex = getFarmSignTexture(THREE);

  const wallMat = new THREE.MeshStandardMaterial({
    map: barnTex.map, bumpMap: barnTex.bumpMap, bumpScale: 0.045, roughness: 0.84, metalness: 0.02
  });
  const oakMat = new THREE.MeshStandardMaterial({
    map: oakTex.map, bumpMap: oakTex.bumpMap, bumpScale: 0.04, roughness: 0.84
  });
  const darkOakMat = new THREE.MeshStandardMaterial({
    color: 0x5c3c22, map: oakTex.map, roughness: 0.86
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map, bumpMap: stoneTex.bumpMap, bumpScale: 0.065, roughness: 0.92
  });
  const cutStoneMat = new THREE.MeshStandardMaterial({ color: 0xb5ab9a, roughness: 0.90 });
  const roofMat = new THREE.MeshStandardMaterial({
    map: roofTex.map, bumpMap: roofTex.bumpMap, bumpScale: 0.06, roughness: 0.74
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf2ecdf, roughness: 0.76 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.82, roughness: 0.40 });
  const zincMat = new THREE.MeshStandardMaterial({ color: 0x8d959e, metalness: 0.76, roughness: 0.36 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2a26b, roughness: 0.94 });
  const hayMat = new THREE.MeshStandardMaterial({ map: hayTex.map, bumpMap: hayTex.bumpMap, bumpScale: 0.05, roughness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2f42, roughness: 0.12, clearcoat: 0.9, emissive: 0x593914, emissiveIntensity: 0.25
  });
  const lanternGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3, emissive: 0xffb838, emissiveIntensity: 1.6, roughness: 0.2
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x457c24, roughness: 0.78 });
  const geraniumMat = new THREE.MeshStandardMaterial({ color: 0xd92b27, roughness: 0.55 });
  const logBarkMat = new THREE.MeshStandardMaterial({ color: 0x5e422b, roughness: 0.92 });
  const logCutMat = new THREE.MeshStandardMaterial({ color: 0xd9bd8c, roughness: 0.85 });

  const W = 7.4, L = 9.4, eaveY = 4.2, ridgeY = 7.1;

  // 1. Stone Foundation Plinth + Carved Stone Corner Quoins + Water-Table Ledge
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.20, 0.96, L + 0.20), stoneMat);
  plinth.position.y = 0.48;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const stoneLedge = new THREE.Mesh(new THREE.BoxGeometry(W + 0.32, 0.10, L + 0.32), cutStoneMat);
  stoneLedge.position.y = 0.98;
  stoneLedge.castShadow = true;
  stoneLedge.receiveShadow = true;
  root.add(stoneLedge);

  // Carved alternating corner quoins on all 4 corners of stone foundation
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      for (let q = 0; q < 3; q++) {
        const longX = q % 2 === 0;
        const quoin = new THREE.Mesh(
          new THREE.BoxGeometry(longX ? 0.54 : 0.36, 0.26, longX ? 0.36 : 0.54),
          cutStoneMat
        );
        quoin.position.set(
          sx * (W / 2 + 0.08 - (longX ? 0.12 : 0.03)),
          0.18 + q * 0.30,
          sz * (L / 2 + 0.08 - (longX ? 0.03 : 0.12))
        );
        quoin.castShadow = true;
        quoin.receiveShadow = true;
        root.add(quoin);
      }
    }
  }

  // 2. Main Barn Body + Gable Ends
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-W / 2, 0.96);
  bodyShape.lineTo(W / 2, 0.96);
  bodyShape.lineTo(W / 2, eaveY);
  bodyShape.lineTo(0, ridgeY);
  bodyShape.lineTo(-W / 2, eaveY);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, { depth: L, bevelEnabled: false });
  bodyGeo.translate(0, 0, -L / 2);
  const bPos = bodyGeo.attributes.position;
  const bNorm = bodyGeo.attributes.normal;
  const bUv = bodyGeo.attributes.uv;
  for (let i = 0; i < bPos.count; i++) {
    const nx = Math.abs(bNorm.getX(i));
    if (nx > 0.5) bUv.setXY(i, bPos.getZ(i) * 0.22, bPos.getY(i) * 0.22);
    else bUv.setXY(i, bPos.getX(i) * 0.22, bPos.getY(i) * 0.22);
  }
  const barnBody = new THREE.Mesh(bodyGeo, wallMat);
  barnBody.castShadow = true;
  barnBody.receiveShadow = true;
  root.add(barnBody);

  // White Corner Pilasters + Horizontal Gable Tie-Beam Molding
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const corner = new THREE.Mesh(new THREE.BoxGeometry(0.26, eaveY - 0.96, 0.26), trimWhiteMat);
      corner.position.set(sx * (W / 2), 0.96 + (eaveY - 0.96) / 2, sz * (L / 2));
      corner.castShadow = true;
      root.add(corner);
    }
  }

  // 3. Overhanging Terracotta Roof + 3D Ridge Cap + Exposed Rafters + Gable Timber Truss + Rain Gutters & Downspouts!
  const slopeDx = W / 2 + 0.72;
  const slopeDy = (ridgeY - eaveY) * (slopeDx / (W / 2));
  const roofLen = Math.hypot(slopeDx, slopeDy);
  const roofAngle = Math.atan2(ridgeY - eaveY, W / 2);

  for (const s of [-1, 1]) {
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(roofLen, 0.22, L + 1.24), roofMat);
    roofSlab.position.set(s * (slopeDx * 0.5 - 0.04), ridgeY - slopeDy * 0.5 + 0.12, 0);
    roofSlab.rotation.z = -s * roofAngle;
    roofSlab.castShadow = true;
    roofSlab.receiveShadow = true;
    root.add(roofSlab);

    for (const fz of [-1, 1]) {
      const barge = new THREE.Mesh(new THREE.BoxGeometry(roofLen + 0.05, 0.30, 0.12), trimWhiteMat);
      barge.position.set(s * (slopeDx * 0.5 - 0.04), ridgeY - slopeDy * 0.5 + 0.08, fz * (L / 2 + 0.60));
      barge.rotation.z = -s * roofAngle;
      root.add(barge);
    }

    // Exposed wooden rafter tails along eaves
    for (let r = 0; r < 12; r++) {
      const rz = -L / 2 - 0.32 + (r / 11) * (L + 0.64);
      const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 0.11), darkOakMat);
      rafter.position.set(s * (W / 2 + 0.28), eaveY - 0.20, rz);
      rafter.rotation.z = -s * roofAngle;
      root.add(rafter);
    }

    // Half-round galvanized zinc rain gutter along both eaves!
    const eaveX = s * (W / 2 + 0.72);
    const eaveDropY = ridgeY - slopeDy + 0.06;
    const gutter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, L + 1.26, 12, 1, true, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI),
      zincMat
    );
    gutter.position.set(eaveX, eaveDropY, 0);
    root.add(gutter);
  }

  // Vertical zinc downspout on front-left corner draining into an oak rain barrel!
  const dsX = -(W / 2 + 0.18), dsZ = L / 2 - 0.18;
  const dsElbow = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.68, 10).rotateZ(Math.PI / 3), zincMat);
  dsElbow.position.set(-(W / 2 + 0.44), eaveY - 0.58, dsZ);
  root.add(dsElbow);
  const dsPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 2.75, 10), zincMat);
  dsPipe.position.set(dsX, 2.08, dsZ);
  dsPipe.castShadow = true;
  root.add(dsPipe);
  // Downspout wall clamp straps
  for (const cy of [1.4, 2.6]) {
    const cl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.14), ironMat);
    cl.position.set(dsX, cy, dsZ);
    root.add(cl);
  }
  // Oak Rain Barrel directly underneath downspout!
  const rBarrel = new THREE.Group();
  rBarrel.position.set(dsX - 0.06, 0.46, dsZ);
  const rbBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.30, 0.92, 16), oakMat);
  rbBody.castShadow = true;
  rbBody.receiveShadow = true;
  rBarrel.add(rbBody);
  const rbWater = new THREE.Mesh(new THREE.CircleGeometry(0.31, 16).rotateX(-Math.PI / 2), glassMat);
  rbWater.position.y = 0.44;
  rBarrel.add(rbWater);
  for (const hy of [-0.30, 0.0, 0.30]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.015, 8, 18).rotateX(Math.PI / 2), ironMat);
    hoop.position.y = hy;
    rBarrel.add(hoop);
  }
  root.add(rBarrel);

  // Sculpted terracotta ridge cap with individual overlapping ridge tiles!
  for (let i = 0; i < 20; i++) {
    const rz = -L / 2 - 0.55 + (i / 19) * (L + 1.1);
    const rt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.58, 10).rotateX(Math.PI / 2), roofMat);
    rt.position.set(0, ridgeY + 0.22, rz);
    rt.castShadow = true;
    root.add(rt);
  }

  // Decorative Front Gable King-Post Timber Truss under roof overhang
  const frontZ = L / 2;
  const gCollar = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.16), darkOakMat);
  gCollar.position.set(0, 5.95, frontZ + 0.34);
  root.add(gCollar);
  const gKing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.16), darkOakMat);
  gKing.position.set(0, 6.45, frontZ + 0.34);
  root.add(gKing);
  for (const s of [-1, 1]) {
    const gStrut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.92, 0.12), darkOakMat);
    gStrut.position.set(s * 0.42, 6.32, frontZ + 0.34);
    gStrut.rotation.z = s * 0.65;
    root.add(gStrut);
  }

  // 4. Wooden Roof Cupola / Louvered Vent Tower + Weathervane
  const cupola = new THREE.Group();
  cupola.position.set(0, ridgeY + 0.15, 0);
  root.add(cupola);
  const cupBase = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.28, 1.58), trimWhiteMat);
  cupBase.position.y = 0.56;
  cupBase.castShadow = true;
  cupola.add(cupBase);
  for (let i = 0; i < 4; i++) {
    const side = new THREE.Group();
    side.rotation.y = (i * Math.PI) / 2;
    const louverBack = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.74, 0.08), interiorMat);
    louverBack.position.set(0, 0.66, 0.77);
    side.add(louverBack);
    for (let k = 0; k < 5; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.045, 0.10), darkOakMat);
      slat.position.set(0, 0.39 + k * 0.135, 0.80);
      slat.rotation.x = 0.32;
      side.add(slat);
    }
    cupola.add(side);
  }
  const cupRoof = new THREE.Mesh(new THREE.ConeGeometry(1.42, 0.94, 4).rotateY(Math.PI / 4), roofMat);
  cupRoof.position.y = 1.64;
  cupRoof.castShadow = true;
  cupola.add(cupRoof);
  const vaneRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.86, 8), ironMat);
  vaneRod.position.y = 2.40;
  cupola.add(vaneRod);
  const vaneArrow = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 0.025), ironMat);
  vaneArrow.position.set(0, 2.68, 0);
  vaneArrow.rotation.y = 0.4;
  cupola.add(vaneArrow);

  // 5. HERO DOUBLE SLIDING BARN DOORS + STONE RAMP + INTERIOR HAY + LANTERN + ENAMEL SIGN
  const doorOpening = new THREE.Mesh(new THREE.BoxGeometry(3.25, 3.25, 0.18), interiorMat);
  doorOpening.position.set(0, 1.64, frontZ - 0.02);
  root.add(doorOpening);

  // Visible warm golden hay bale tucked right inside the ajar doorway!
  const insideHay = createHeroHayBaleUltra(THREE, { type: 'rect', scale: 1.05 });
  insideHay.position.set(0.28, 0.05, frontZ - 0.12);
  insideHay.rotation.y = 0.18;
  root.add(insideHay);

  // Stone/concrete entry threshold ramp
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.14, 0.65), cutStoneMat);
  ramp.position.set(0, 0.07, frontZ + 0.32);
  ramp.receiveShadow = true;
  root.add(ramp);

  // Forged iron sliding track + end stops + wall brackets
  const trackRail = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.10, 0.075), ironMat);
  trackRail.position.set(0, 3.46, frontZ + 0.16);
  root.add(trackRail);
  for (let bx = -2.6; bx <= 2.61; bx += 0.86) {
    const brk = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.16), ironMat);
    brk.position.set(bx, 3.46, frontZ + 0.09);
    root.add(brk);
  }

  const buildSlidingDoor = (xCenter) => {
    const dg = new THREE.Group();
    dg.position.set(xCenter, 1.72, frontZ + 0.10);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.66, 3.26, 0.10), wallMat);
    panel.castShadow = true;
    panel.receiveShadow = true;
    dg.add(panel);

    const frameH = new THREE.BoxGeometry(1.68, 0.14, 0.14);
    const frameV = new THREE.BoxGeometry(0.14, 3.26, 0.14);
    for (const fy of [-1.56, 0, 1.56]) {
      const hBar = new THREE.Mesh(frameH, trimWhiteMat);
      hBar.position.y = fy;
      dg.add(hBar);
    }
    for (const fx of [-0.77, 0.77]) {
      const vBar = new THREE.Mesh(frameV, trimWhiteMat);
      vBar.position.x = fx;
      dg.add(vBar);
    }
    for (const cy of [-0.78, 0.78]) {
      for (const s of [-1, 1]) {
        const diag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.02, 0.13), trimWhiteMat);
        diag.position.set(0, cy, 0.01);
        diag.rotation.z = s * 0.74;
        dg.add(diag);
      }
      // Forged iron X-center gusset plate + bolt
      const gus = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.15), ironMat);
      gus.position.set(0, cy, 0.01);
      dg.add(gus);
    }
    // Forged iron door pull handle
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 12, Math.PI).rotateY(Math.PI / 2), ironMat);
    handle.position.set(xCenter < 0 ? 0.62 : -0.62, -0.18, 0.09);
    dg.add(handle);

    // Roller wheel hangers
    for (const hx of [-0.52, 0.52]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.44, 0.05), ironMat);
      strap.position.set(hx, 1.58, 0.07);
      dg.add(strap);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 14).rotateX(Math.PI / 2), ironMat);
      wheel.position.set(hx, 1.74, 0.07);
      dg.add(wheel);
    }
    return dg;
  };
  root.add(buildSlidingDoor(-0.85));
  root.add(buildSlidingDoor(1.42));

  // Vintage Glowing Wrought-Iron Gooseneck Barn Lantern above main doors!
  const lantern = new THREE.Group();
  lantern.position.set(0, 3.82, frontZ + 0.02);
  const lArm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 8).rotateX(Math.PI / 2), ironMat);
  lArm.position.set(0, 0.12, 0.20);
  lantern.add(lArm);
  const lShade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.14, 14), ironMat);
  lShade.position.set(0, 0.06, 0.38);
  lantern.add(lShade);
  const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), lanternGlowMat);
  lBulb.position.set(0, -0.02, 0.38);
  lantern.add(lBulb);
  root.add(lantern);

  // Vintage Enamel Farm Plaque ("FERME DU SOLEIL · EST. 1924")
  const plaque = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.48, 0.04),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.32, metalness: 0.18 })
  );
  plaque.position.set(-2.35, 3.12, frontZ + 0.03);
  plaque.castShadow = true;
  root.add(plaque);

  // 6. OPEN DOUBLE HAYLOFT DOORS WITH SPILLING HAY + HOIST BEAM, PULLEY, ROPE & IRON HOOK!
  const loftRecess = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.46, 0.20), interiorMat);
  loftRecess.position.set(0, 4.92, frontZ - 0.02);
  root.add(loftRecess);
  const loftTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.24), trimWhiteMat);
  loftTrim.position.set(0, 4.18, frontZ + 0.08);
  root.add(loftTrim);

  // Golden hay bale peeking out of the open hayloft!
  const loftHay = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.56, 0.65), hayMat);
  loftHay.position.set(-0.08, 4.52, frontZ + 0.06);
  loftHay.rotation.y = 0.22;
  loftHay.castShadow = true;
  root.add(loftHay);

  // Double wooden hayloft shutter-doors swung open with iron strap hinges!
  for (const s of [-1, 1]) {
    const hDoor = new THREE.Group();
    hDoor.position.set(s * 0.72, 4.92, frontZ + 0.05);
    hDoor.rotation.y = s * -2.25; // swung wide open!
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.40, 0.07), oakMat);
    leaf.position.x = -s * 0.34;
    leaf.castShadow = true;
    hDoor.add(leaf);
    // Z-brace on inside of loft door
    const zb = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.09, 0.09), darkOakMat);
    zb.position.set(-s * 0.34, 0.48, 0.02);
    hDoor.add(zb);
    const zb2 = zb.clone(); zb2.position.y = -0.48; hDoor.add(zb2);
    // Iron strap hinges
    for (const hy of [-0.42, 0.42]) {
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.085), ironMat);
      hinge.position.set(-s * 0.24, hy, 0.01);
      hDoor.add(hinge);
    }
    root.add(hDoor);
  }

  // Timber Hoist Beam + Iron Pulley + Braided Hemp Rope + Forged Iron Hay Hook!
  const hoistBeam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.55), darkOakMat);
  hoistBeam.position.set(0, 6.26, frontZ + 0.58);
  hoistBeam.castShadow = true;
  root.add(hoistBeam);
  const pulley = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.036, 10, 18).rotateY(Math.PI / 2), ironMat);
  pulley.position.set(0, 5.96, frontZ + 1.12);
  root.add(pulley);
  const hoistRope = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 1.75, 8), ropeMat);
  hoistRope.position.set(0, 5.08, frontZ + 1.12);
  root.add(hoistRope);
  const hayHook = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.018, 8, 14, Math.PI * 1.45), ironMat);
  hayHook.position.set(0, 4.14, frontZ + 1.12);
  hayHook.rotation.z = Math.PI * 0.75;
  root.add(hayHook);

  // 7. SIDE MULLIONED WINDOWS WITH WOODEN FLOWER BOXES & RED GERANIUMS!
  const addSideWindow = (xPos, zPos, facingSign) => {
    const wg = new THREE.Group();
    wg.position.set(xPos, 2.58, zPos);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.24, 1.08), trimWhiteMat);
    frame.castShadow = true;
    wg.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.02, 0.88), glassMat);
    wg.add(glass);
    wg.add(
      new THREE.Mesh(new THREE.BoxGeometry(0.20, 1.02, 0.055), trimWhiteMat),
      new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.88), trimWhiteMat)
    );
    // Wooden window flower box + lush green foliage + vibrant red geranium blooms!
    const fBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.16), darkOakMat);
    fBox.position.set(facingSign * 0.16, -0.72, 0);
    fBox.castShadow = true;
    wg.add(fBox);
    for (let k = -2; k <= 2; k++) {
      const bush = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), leafMat);
      bush.position.set(facingSign * 0.18, -0.56, k * 0.21);
      wg.add(bush);
      const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.068, 7, 5), geraniumMat);
      bloom.position.set(facingSign * 0.22, -0.47, k * 0.21 + 0.04);
      wg.add(bloom);
    }
    root.add(wg);
  };
  for (const wz of [-2.4, 0, 2.4]) {
    addSideWindow(-W / 2, wz, -1);
    addSideWindow(W / 2, wz, 1);
  }

  // 8. ATTACHED TIMBER LEAN-TO HAY SHED (RIGHT SIDE +X)
  const leanW = 2.75, leanL = 6.2;
  const leanRoof = new THREE.Mesh(new THREE.BoxGeometry(leanW + 0.55, 0.18, leanL + 0.5), roofMat);
  leanRoof.position.set(W / 2 + leanW * 0.5, 3.04, -0.4);
  leanRoof.rotation.z = -0.34;
  leanRoof.castShadow = true;
  leanRoof.receiveShadow = true;
  root.add(leanRoof);

  for (const pz of [-3.2, -0.4, 2.4]) {
    const postFoot = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.24, 0.30), cutStoneMat);
    postFoot.position.set(W / 2 + leanW - 0.15, 0.12, pz);
    root.add(postFoot);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.52, 0.18), oakMat);
    post.position.set(W / 2 + leanW - 0.15, 1.40, pz);
    post.castShadow = true;
    root.add(post);
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.78, 0.11), oakMat);
    br.position.set(W / 2 + leanW - 0.38, 2.38, pz);
    br.rotation.z = 0.78;
    root.add(br);
  }
  const leanBeam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, leanL + 0.15), oakMat);
  leanBeam.position.set(W / 2 + leanW - 0.15, 2.58, -0.4);
  root.add(leanBeam);

  // 9. RICH FARMYARD STORYTELLING PROPS (WAGON WHEEL, CHOPPING BLOCK + AXE, FIREWOOD, HAY BALES, LADDER)
  // Round hay bales under lean-to (2 base + 1 stacked on top!)
  const rb1 = createHeroHayBaleUltra(THREE, { type: 'round', scale: 1.0 });
  rb1.position.set(W / 2 + 1.25, 0, -1.65); rb1.rotation.y = 0.18; root.add(rb1);
  const rb2 = createHeroHayBaleUltra(THREE, { type: 'round', scale: 0.98 });
  rb2.position.set(W / 2 + 1.32, 0, 0.12); rb2.rotation.y = -0.14; root.add(rb2);
  const rb3 = createHeroHayBaleUltra(THREE, { type: 'round', scale: 0.90 });
  rb3.position.set(W / 2 + 1.28, 1.26, -0.78); rb3.rotation.y = 0.08; root.add(rb3);

  // Rectangular straw bales near front-left corner
  for (const sc of [
    { x: -W / 2 - 0.95, y: 0, z: 2.8, ry: 0.15 },
    { x: -W / 2 - 0.95, y: 0, z: 1.85, ry: -0.1 },
    { x: -W / 2 - 0.92, y: 0.54, z: 2.32, ry: 0.25 }
  ]) {
    const sb = createHeroHayBaleUltra(THREE, { type: 'rect', scale: 1.0 });
    sb.position.set(sc.x, sc.y, sc.z); sb.rotation.y = sc.ry; root.add(sb);
  }

  // Sculpted 10-Spoke Wooden Wagon Wheel leaning against front-right stone foundation!
  const wheel = new THREE.Group();
  wheel.position.set(3.05, 0.62, frontZ + 0.34);
  wheel.rotation.set(-0.22, -0.18, 0);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.055, 10, 24), oakMat);
  rim.castShadow = true;
  wheel.add(rim);
  const ironTire = new THREE.Mesh(new THREE.TorusGeometry(0.655, 0.018, 8, 24), ironMat);
  wheel.add(ironTire);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.22, 14).rotateX(Math.PI / 2), darkOakMat);
  wheel.add(hub);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.16, 8), oakMat);
    sp.rotation.z = a;
    wheel.add(sp);
  }
  root.add(wheel);

  // Wood Chopping Block with Forged Iron Axe + Stacked Firewood Logs on Left Side!
  const chopBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.62, 14), [logBarkMat, logCutMat, logBarkMat]);
  chopBlock.position.set(-W / 2 - 1.15, 0.31, -0.45);
  chopBlock.castShadow = true;
  chopBlock.receiveShadow = true;
  root.add(chopBlock);

  const axeGroup = new THREE.Group();
  axeGroup.position.set(-W / 2 - 1.15, 0.64, -0.45);
  axeGroup.rotation.set(0.15, 0.65, -0.42);
  const axeHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.036), ironMat);
  axeHead.position.set(0.04, 0.04, 0);
  axeGroup.add(axeHead);
  const axeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.68, 8), oakMat);
  axeHandle.position.set(-0.02, 0.36, 0);
  axeGroup.add(axeHandle);
  root.add(axeGroup);

  // Stacked firewood log pile beside left stone plinth
  const logGeo = new THREE.CylinderGeometry(0.085, 0.088, 0.68, 9).rotateZ(Math.PI / 2);
  for (let row = 0; row < 3; row++) {
    const n = 5 - row;
    for (let k = 0; k < n; k++) {
      const lg = new THREE.Mesh(logGeo, [logBarkMat, logCutMat, logCutMat]);
      lg.position.set(-W / 2 - 0.56, 0.09 + row * 0.155, -2.0 + k * 0.18 + row * 0.09);
      lg.castShadow = true;
      root.add(lg);
    }
  }

  // Rustic wooden ladder leaning against front wall
  const ladder = new THREE.Group();
  ladder.position.set(-2.65, 0, frontZ + 0.65);
  ladder.rotation.x = -0.26;
  for (const lx of [-0.24, 0.24]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 4.1, 8), oakMat);
    rail.position.set(lx, 2.05, 0);
    rail.castShadow = true;
    ladder.add(rail);
  }
  for (let r = 0; r < 10; r++) {
    const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.50, 8).rotateZ(Math.PI / 2), oakMat);
    rung.position.set(0, 0.38 + r * 0.38, 0);
    ladder.add(rung);
  }
  root.add(ladder);

  root.scale.setScalar(scale);

  let triCount = 0;
  root.traverse(o => {
    if (o.isMesh && o.geometry) {
      triCount += o.geometry.index ? o.geometry.index.count / 3 : o.geometry.attributes.position.count / 3;
    }
  });

  return { root, triCount: Math.round(triCount) };
}
