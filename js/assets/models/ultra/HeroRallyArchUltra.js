/**
 * Model #6: HeroRallyArchUltra.js
 * Ultra-Quality Group B Rally Start/Finish Steel Truss Gantry Arch + Motorsport Service Paddock Tent
 * Standalone Three.js ES module (compatible with Three r170+).
 *
 * Exports:
 *   - createHeroRallyArchUltra(THREE, options)   // Full road-spanning steel truss start/finish gantry
 *   - createHeroServiceTentUltra(THREE, options) // Trackside rally service paddock canopy + workbench/tools/tires/jack/cans
 */

const _cache = {};

// ---------------------------------------------------------------------------
// High-Res Procedural Motorsport Textures
// ---------------------------------------------------------------------------
function getMainBannerTexture(THREE) {
  if (_cache.mainBanner) return _cache.mainBanner;
  const w = 1024, h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Deep motorsport navy background with subtle top-to-bottom sheen
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#182844');
  bg.addColorStop(0.5, '#111d33');
  bg.addColorStop(1, '#0c1526');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Iconic Group B diagonal tricolor speed stripes tucked cleanly at outer ends (0..108px)
  const drawStripes = (xStart, dir) => {
    const cols = ['#e6251f', '#f4c025', '#2c88d9'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = cols[i];
      ctx.beginPath();
      const x = xStart + i * 24 * dir;
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 17 * dir, 0);
      ctx.lineTo(x + (17 + 30) * dir, h);
      ctx.lineTo(x + 30 * dir, h);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawStripes(12, 1);
  drawStripes(w - 12, -1);

  // Subtle horizontal metallic divider rule
  ctx.fillStyle = 'rgba(246, 195, 40, 0.35)';
  ctx.fillRect(138, 138, w - 276, 3);

  // Checkered flag top & bottom trim strips
  const sq = 16;
  for (let x = 0; x < w; x += sq) {
    ctx.fillStyle = ((x / sq) % 2 === 0) ? '#f5f4f0' : '#14161a';
    ctx.fillRect(x, 0, sq, sq);
    ctx.fillStyle = ((x / sq) % 2 === 1) ? '#f5f4f0' : '#14161a';
    ctx.fillRect(x, h - sq, sq, sq);
  }

  // Crisp bold rally championship title — generous horizontal padding from stripes
  ctx.fillStyle = '#f8f6f0';
  ctx.font = 'italic 900 66px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOLDEN HARVEST', w / 2, 92);

  ctx.fillStyle = '#f6c328';
  ctx.font = '900 31px "Arial Black", sans-serif';
  ctx.fillText('GROUP B RALLY  •  STAGE 01  •  START / FINISH', w / 2, 182);

  // Subtle metallic panel seam lines & rivets
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (const sx of [256, 512, 768]) {
    ctx.beginPath(); ctx.moveTo(sx, 16); ctx.lineTo(sx, h - 16); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _cache.mainBanner = tex;
  return tex;
}

function getSideBannerTexture(THREE, label = 'TURBO 4WD') {
  const key = 'side_' + label;
  if (_cache[key]) return _cache[key];
  const w = 256, h = 512;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#c81d18';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f4f2ec';
  ctx.fillRect(14, 14, w - 28, h - 28);
  ctx.fillStyle = '#132038';
  ctx.fillRect(22, 22, w - 44, 120);

  // Checkered bar
  for (let x = 22; x < w - 22; x += 22) {
    ctx.fillStyle = (Math.floor(x / 22) % 2 === 0) ? '#14161a' : '#f4f2ec';
    ctx.fillRect(x, 148, 22, 22);
    ctx.fillStyle = (Math.floor(x / 22) % 2 === 1) ? '#14161a' : '#f4f2ec';
    ctx.fillRect(x, 170, 22, 22);
  }

  ctx.fillStyle = '#f6c328';
  ctx.font = '900 44px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FIA', w / 2, 82);

  ctx.save();
  ctx.translate(w / 2, 348);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#14161a';
  ctx.font = 'italic 900 42px "Arial Black", sans-serif';
  ctx.fillText(label, 0, 0);
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _cache[key] = tex;
  return tex;
}

function getTimerDisplayTexture(THREE) {
  if (_cache.timer) return _cache.timer;
  const w = 512, h = 128;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#090b0f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#363d48';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Subtle LED matrix grid
  ctx.fillStyle = 'rgba(255,140,20,0.08)';
  for (let y = 12; y < h - 12; y += 6) ctx.fillRect(12, y, w - 24, 2);

  ctx.fillStyle = '#ffa21f';
  ctx.shadowColor = '#ff7b00';
  ctx.shadowBlur = 14;
  ctx.font = '900 72px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('00:00.00', w / 2, h / 2 + 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cache.timer = tex;
  return tex;
}

function getHazardConcreteTexture(THREE) {
  if (_cache.hazard) return _cache.hazard;
  const w = 256, h = 128;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c4c0b8';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete grain speckles
  for (let i = 0; i < 600; i++) {
    const px = (i * 73) % w, py = 54 + ((i * 37) % (h - 54));
    ctx.fillStyle = (i % 2 === 0) ? 'rgba(60,56,50,0.12)' : 'rgba(255,255,255,0.10)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Red/white diagonal safety chevron band across top half
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, 52); ctx.clip();
  ctx.fillStyle = '#f2f0ea';
  ctx.fillRect(0, 0, w, 52);
  ctx.fillStyle = '#d4221c';
  for (let x = -64; x < w + 64; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 24, 0);
    ctx.lineTo(x - 10, 52); ctx.lineTo(x - 34, 52);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();

  // Weathered mud/concrete stain at base
  ctx.fillStyle = 'rgba(72,64,52,0.24)';
  ctx.fillRect(0, 96, w, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  _cache.hazard = tex;
  return tex;
}

function getTentValanceTexture(THREE) {
  if (_cache.tentValance) return _cache.tentValance;
  const w = 512, h = 128;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c41d18';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f6f5f0';
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = '#132038';
  ctx.fillRect(0, 0, w, 16);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic 900 46px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RALLY SERVICE', w / 2, 62);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _cache.tentValance = tex;
  return tex;
}

function getTentBackWallTexture(THREE) {
  if (_cache.tentBack) return _cache.tentBack;
  const w = 512, h = 256;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Crisp off-white motorsport paddock backdrop
  ctx.fillStyle = '#eceae3';
  ctx.fillRect(0, 0, w, h);

  // Navy header band
  ctx.fillStyle = '#132038';
  ctx.fillRect(0, 0, w, 86);

  // Group B tricolor accent stripes
  ctx.fillStyle = '#e6251f'; ctx.fillRect(0, 86, w, 10);
  ctx.fillStyle = '#f4c025'; ctx.fillRect(0, 96, w, 8);
  ctx.fillStyle = '#2c88d9'; ctx.fillRect(0, 104, w, 8);

  // Checkered bottom hem
  const sq = 16;
  for (let x = 0; x < w; x += sq) {
    ctx.fillStyle = ((x / sq) % 2 === 0) ? '#181a1e' : '#f4f2ec';
    ctx.fillRect(x, h - 28, sq, 14);
    ctx.fillStyle = ((x / sq) % 2 === 1) ? '#181a1e' : '#f4f2ec';
    ctx.fillRect(x, h - 14, sq, 14);
  }

  ctx.fillStyle = '#f8f6f0';
  ctx.font = 'italic 900 38px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SERVICE PARK · TEAM #04', w / 2, 44);

  // Sponsor badge boxes in lower section
  const sponsors = ['TURBO 4WD', 'SPEEDLINE', 'GROUP B'];
  sponsors.forEach((txt, idx) => {
    const bx = 28 + idx * 158;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx, 134, 140, 62);
    ctx.strokeStyle = '#132038';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, 134, 140, 62);
    ctx.fillStyle = idx === 1 ? '#c81d18' : '#132038';
    ctx.font = '900 18px "Arial Black", sans-serif';
    ctx.fillText(txt, bx + 70, 166);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  _cache.tentBack = tex;
  return tex;
}

function getCheckerFlagTexture(THREE) {
  if (_cache.checkerFlag) return _cache.checkerFlag;
  const w = 128, h = 64;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const sq = 16;
  for (let y = 0; y < h; y += sq) {
    for (let x = 0; x < w; x += sq) {
      ctx.fillStyle = (((x + y) / sq) % 2 === 0) ? '#f6f5f0' : '#14161a';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  // Red hoist border
  ctx.fillStyle = '#d4221c';
  ctx.fillRect(0, 0, 12, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _cache.checkerFlag = tex;
  return tex;
}

// ---------------------------------------------------------------------------
// 3D Steel Box-Truss Segment Builder (4 Main Chords + Diagonal Zig-Zag Bracing)
// ---------------------------------------------------------------------------
function addTubeBetween(THREE, parent, p1, p2, radius, mat) {
  const v1 = new THREE.Vector3(...p1), v2 = new THREE.Vector3(...p2);
  const len = v1.distanceTo(v2);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 8), mat);
  m.position.copy(v1).add(v2).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
  m.castShadow = true;
  parent.add(m);
}

function buildVerticalTrussTower(THREE, height, size, segments, mat) {
  const g = new THREE.Group();
  const hs = size * 0.5;
  const corners = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]];
  for (const [cx, cz] of corners) {
    addTubeBetween(THREE, g, [cx, 0, cz], [cx, height, cz], 0.036, mat);
  }
  const step = height / segments;
  for (let i = 0; i < segments; i++) {
    const y0 = i * step, y1 = (i + 1) * step;
    for (let f = 0; f < 4; f++) {
      const [x0, z0] = corners[f];
      const [x1, z1] = corners[(f + 1) % 4];
      addTubeBetween(THREE, g, [x0, y1, z0], [x1, y1, z1], 0.020, mat);
      if (i % 2 === 0) addTubeBetween(THREE, g, [x0, y0, z0], [x1, y1, z1], 0.018, mat);
      else addTubeBetween(THREE, g, [x1, y0, z1], [x0, y1, z0], 0.018, mat);
    }
  }
  return g;
}

function buildHorizontalTrussBridge(THREE, span, size, segments, mat) {
  const g = new THREE.Group();
  const hs = size * 0.5;
  const corners = [[-hs, -hs], [hs, -hs], [hs, hs], [-hs, hs]];
  const xStart = -span * 0.5;
  for (const [cy, cz] of corners) {
    addTubeBetween(THREE, g, [xStart, cy, cz], [span * 0.5, cy, cz], 0.036, mat);
  }
  const step = span / segments;
  for (let i = 0; i < segments; i++) {
    const x0 = xStart + i * step, x1 = x0 + step;
    for (let f = 0; f < 4; f++) {
      const [y0, z0] = corners[f];
      const [y1, z1] = corners[(f + 1) % 4];
      addTubeBetween(THREE, g, [x1, y0, z0], [x1, y1, z1], 0.020, mat);
      if (i % 2 === 0) addTubeBetween(THREE, g, [x0, y0, z0], [x1, y1, z1], 0.018, mat);
      else addTubeBetween(THREE, g, [x0, y1, z1], [x1, y0, z0], 0.018, mat);
    }
  }
  return g;
}

function buildTrafficCone(THREE) {
  const g = new THREE.Group();
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf25516, roughness: 0.48 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f2, roughness: 0.32, emissive: 0x222222 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.85 });

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.04, 0.32), baseMat);
  base.position.y = 0.02;
  base.castShadow = true;
  g.add(base);

  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.13, 0.52, 14), orangeMat);
  cone.position.y = 0.28;
  cone.castShadow = true;
  g.add(cone);

  const stripe1 = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.088, 0.11, 14), whiteMat);
  stripe1.position.y = 0.33;
  g.add(stripe1);

  return g;
}

function buildDetailedRallyWheel(THREE, tireMat, rimMat, chromeMat) {
  const tg = new THREE.Group();
  // Outer gravel tire carcass
  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.115, 14, 28).rotateX(Math.PI / 2), tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  tg.add(tire);

  // Deep-dish Speedline rim barrel
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.19, 20, 1, true), rimMat);
  tg.add(barrel);

  // Inner recessed hub dish
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.04, 20), rimMat);
  dish.position.y = 0.02;
  tg.add(dish);

  // Outer lip ring
  const lip = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.015, 8, 24).rotateX(Math.PI / 2), rimMat);
  lip.position.y = 0.085;
  tg.add(lip);

  // 10 radial spokes on top face
  for (let s = 0; s < 10; s++) {
    const a = (s / 10) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.14), rimMat);
    spoke.position.set(Math.sin(a) * 0.105, 0.068, Math.cos(a) * 0.105);
    spoke.rotation.y = a;
    tg.add(spoke);
  }

  // Center hub & 4 lug nuts
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.045, 12), chromeMat);
  hub.position.y = 0.065;
  tg.add(hub);
  for (let l = 0; l < 4; l++) {
    const a = (l / 4) * Math.PI * 2 + 0.4;
    const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 6), chromeMat);
    lug.position.set(Math.sin(a) * 0.032, 0.088, Math.cos(a) * 0.032);
    tg.add(lug);
  }

  return tg;
}

// ===========================================================================
// 1. HERO GROUP B RALLY START/FINISH STEEL TRUSS GANTRY ARCH
// ===========================================================================
export function createHeroRallyArchUltra(THREE, options = {}) {
  const span = options.span ?? 11.4; // clear width across gravel rally road
  const height = options.height ?? 5.6;
  const root = new THREE.Group();
  root.name = 'HeroRallyArchUltra';

  const steelMat = new THREE.MeshStandardMaterial({ color: 0xbac2cc, metalness: 0.82, roughness: 0.30 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.72, roughness: 0.40 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x1a1d22, metalness: 0.65, roughness: 0.48, side: THREE.DoubleSide });
  const concreteMat = new THREE.MeshStandardMaterial({ map: getHazardConcreteTexture(THREE), roughness: 0.90 });
  const mainBannerMat = new THREE.MeshStandardMaterial({ map: getMainBannerTexture(THREE), roughness: 0.36, metalness: 0.08 });
  const flagMat = new THREE.MeshStandardMaterial({ map: getCheckerFlagTexture(THREE), roughness: 0.65, side: THREE.DoubleSide });
  const redFireMat = new THREE.MeshStandardMaterial({ color: 0xd81f1a, metalness: 0.35, roughness: 0.32 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe4eaf0, metalness: 0.90, roughness: 0.16 });
  const timerMat = new THREE.MeshStandardMaterial({
    map: getTimerDisplayTexture(THREE),
    emissive: 0xff8c1a,
    emissiveMap: getTimerDisplayTexture(THREE),
    emissiveIntensity: 0.85,
    roughness: 0.25
  });

  const halfSpan = span * 0.5;
  const trussSize = 0.62;

  // 1. Twin Galvanized Steel Box-Truss Towers + Concrete Hazard Ballast Blocks + Pennant Flags
  for (const s of [-1, 1]) {
    const tx = s * halfSpan;
    // Heavy concrete ballast base with red/white diagonal hazard stripe
    const ballast = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.92, 1.56), concreteMat);
    ballast.position.set(tx, 0.46, 0);
    ballast.castShadow = true;
    ballast.receiveShadow = true;
    root.add(ballast);

    // Chamfered concrete plinth lip at ground level
    const plinthLip = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 1.66), darkMetalMat);
    plinthLip.position.set(tx, 0.07, 0);
    root.add(plinthLip);

    // Steel baseplate + 4 hex anchor bolts
    const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.06, 0.88), darkMetalMat);
    basePlate.position.set(tx, 0.95, 0);
    root.add(basePlate);
    for (const bx of [-0.34, 0.34]) {
      for (const bz of [-0.34, 0.34]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.06, 6), chromeMat);
        bolt.position.set(tx + bx, 1.00, bz);
        root.add(bolt);
      }
    }

    // 3D Tubular Truss Tower
    const tower = buildVerticalTrussTower(THREE, height - 0.96, trussSize, 7, steelMat);
    tower.position.set(tx, 0.96, 0);
    root.add(tower);

    // Diagonal gusset knee-braces from tower up to overhead bridge
    addTubeBetween(THREE, root, [tx - s * 0.31, height - 1.55, 0.26], [tx - s * 1.45, height - 0.31, 0.26], 0.028, steelMat);
    addTubeBetween(THREE, root, [tx - s * 0.31, height - 1.55, -0.26], [tx - s * 1.45, height - 0.31, -0.26], 0.028, steelMat);

    // Vertical Sponsor Side Banner mounted on tower front face
    const sideMat = new THREE.MeshStandardMaterial({
      map: getSideBannerTexture(THREE, s < 0 ? 'TURBO 4WD' : 'GROUP B'),
      roughness: 0.48,
      side: THREE.DoubleSide
    });
    const sideFrame = new THREE.Mesh(new THREE.BoxGeometry(0.80, 2.40, 0.05), darkMetalMat);
    sideFrame.position.set(tx, 2.75, 0.35);
    sideFrame.castShadow = true;
    root.add(sideFrame);
    const sideBanner = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 2.34), sideMat);
    sideBanner.position.set(tx, 2.75, 0.382);
    root.add(sideBanner);

    // Top Tower Checkered Rally Flag on Mast
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 1.55, 8), steelMat);
    pole.position.set(tx, height + 1.02, 0);
    pole.castShadow = true;
    root.add(pole);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), chromeMat);
    finial.position.set(tx, height + 1.80, 0);
    root.add(finial);
    const flagGeo = new THREE.PlaneGeometry(0.95, 0.48, 8, 2);
    const fPos = flagGeo.attributes.position;
    for (let k = 0; k < fPos.count; k++) {
      const x = fPos.getX(k);
      fPos.setZ(k, Math.sin((x + 0.475) * 5.0) * 0.06);
    }
    flagGeo.computeVertexNormals();
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(tx + s * 0.48, height + 1.52, 0);
    if (s < 0) flag.rotation.y = Math.PI;
    flag.castShadow = true;
    root.add(flag);
  }

  // Trackside marshal safety cones + red fire extinguisher at base of left tower
  const cone1 = buildTrafficCone(THREE);
  cone1.position.set(-halfSpan + 0.92, 0, 0.95);
  root.add(cone1);
  const cone2 = buildTrafficCone(THREE);
  cone2.position.set(halfSpan - 0.92, 0, 0.95);
  root.add(cone2);

  // Marshal fire extinguisher beside left ballast
  const ext = new THREE.Group();
  ext.position.set(-halfSpan - 0.85, 0, 0.45);
  const extBody = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.48, 12), redFireMat);
  extBody.position.y = 0.24;
  extBody.castShadow = true;
  ext.add(extBody);
  const extTop = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), redFireMat);
  extTop.position.y = 0.48;
  ext.add(extTop);
  const extValve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.09, 8), darkMetalMat);
  extValve.position.y = 0.58;
  ext.add(extValve);
  const extNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.032, 0.14, 8).rotateZ(-0.65), darkMetalMat);
  extNozzle.position.set(0.07, 0.56, 0);
  ext.add(extNozzle);
  root.add(ext);

  // 2. Overhead Horizontal Steel Truss Bridge
  const bridge = buildHorizontalTrussBridge(THREE, span + trussSize, trussSize, 16, steelMat);
  bridge.position.set(0, height, 0);
  root.add(bridge);

  // 3. Double-Sided Main Overhead Championship Banner Board with Steel Structural Backing
  const bannerW = span - 1.1;
  const bannerH = 1.42;
  // Front banner board
  const bannerFrameF = new THREE.Mesh(new THREE.BoxGeometry(bannerW + 0.14, bannerH + 0.14, 0.10), darkMetalMat);
  bannerFrameF.position.set(0, height + 0.22, 0.39);
  bannerFrameF.castShadow = true;
  root.add(bannerFrameF);
  const bannerFront = new THREE.Mesh(new THREE.PlaneGeometry(bannerW, bannerH), mainBannerMat);
  bannerFront.position.set(0, height + 0.22, 0.448);
  root.add(bannerFront);

  // Rear banner board flush against rear truss face
  const bannerFrameB = new THREE.Mesh(new THREE.BoxGeometry(bannerW + 0.14, bannerH + 0.14, 0.10), darkMetalMat);
  bannerFrameB.position.set(0, height + 0.22, -0.39);
  bannerFrameB.castShadow = true;
  root.add(bannerFrameB);
  const bannerBack = new THREE.Mesh(new THREE.PlaneGeometry(bannerW, bannerH), mainBannerMat);
  bannerBack.position.set(0, height + 0.22, -0.448);
  bannerBack.rotation.y = Math.PI;
  root.add(bannerBack);

  // Steel top & bottom tie-bars clamping front & rear banner boards to bridge
  for (const bx of [-4.2, -1.8, 1.8, 4.2]) {
    const tieTop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.82), darkMetalMat);
    tieTop.position.set(bx, height + 0.92, 0);
    root.add(tieTop);
  }

  // 4. Horizontal Light/Timer Mounting Rail + Digital LED Split-Timer Clock
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.08, 0.12), darkMetalMat);
  railBar.position.set(0, height - 0.54, 0.39);
  root.add(railBar);
  for (const rx of [-2.4, -1.0, 1.0, 2.4]) {
    const hanger = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.06), darkMetalMat);
    hanger.position.set(rx, height - 0.42, 0.39);
    root.add(hanger);
  }

  const timerBox = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.56, 0.20), darkMetalMat);
  timerBox.position.set(0, height - 0.84, 0.40);
  timerBox.castShadow = true;
  root.add(timerBox);
  const timerFace = new THREE.Mesh(new THREE.PlaneGeometry(2.20, 0.44), timerMat);
  timerFace.position.set(0, height - 0.84, 0.506);
  root.add(timerFace);

  // 5. 4-Pod Motorsport Start Lights Flanking Timer (Proper Top-Arc Sun Hoods!)
  const podConfigs = [
    { x: -2.42, col: 0xe81e18 },
    { x: -1.78, col: 0xe81e18 },
    { x: 1.78, col: 0xe81e18 },
    { x: 2.42, col: 0x20d84b }
  ];
  const lightPods = [];
  for (const cfg of podConfigs) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.24), darkMetalMat);
    housing.position.set(cfg.x, height - 0.84, 0.39);
    housing.castShadow = true;
    root.add(housing);

    // Bezel ring around LED lens
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.016, 8, 20), chromeMat);
    bezel.position.set(cfg.x, height - 0.84, 0.515);
    root.add(bezel);

    // Top-arc cylindrical sun visor hood projecting cleanly forward (+Z) over upper half (+Y)
    const visorGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.13, 16, 1, true, Math.PI * 0.62, Math.PI * 0.76);
    visorGeo.rotateX(Math.PI / 2);
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(cfg.x, height - 0.84, 0.575);
    root.add(visor);

    // Glowing LED lens
    const lensMat = new THREE.MeshStandardMaterial({
      color: cfg.col,
      emissive: cfg.col,
      emissiveIntensity: 1.55,
      roughness: 0.15
    });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.118, 18), lensMat);
    lens.position.set(cfg.x, height - 0.84, 0.518);
    root.add(lens);
    lightPods.push(lensMat);
  }

  // 6. 4 Stadium Halogen Stage Floodlights on Yoke Brackets along Top of Banner
  const floodLensMat = new THREE.MeshStandardMaterial({
    color: 0xfff6e0, emissive: 0xffe4a8, emissiveIntensity: 1.85, roughness: 0.12
  });
  for (const fx of [-3.6, -1.2, 1.2, 3.6]) {
    const fg = new THREE.Group();
    fg.position.set(fx, height + 0.94, 0.39);

    // Vertical riser post + angled forward arm
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.26, 8), darkMetalMat);
    stem.position.set(0, 0.13, 0);
    fg.add(stem);
    addTubeBetween(THREE, fg, [0, 0.24, 0], [0, 0.38, 0.38], 0.020, darkMetalMat);

    // Floodlight head assembly tilted down toward road
    const head = new THREE.Group();
    head.position.set(0, 0.38, 0.42);
    head.rotation.x = 0.52;

    // U-yoke bracket
    const yokeL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.03), steelMat);
    yokeL.position.set(-0.21, 0.04, -0.02);
    head.add(yokeL);
    const yokeR = yokeL.clone();
    yokeR.position.x = 0.21;
    head.add(yokeR);

    // Die-cast ribbed housing
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.16), darkMetalMat);
    body.castShadow = true;
    head.add(body);
    for (let r = -2; r <= 2; r++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.19, 0.05), darkMetalMat);
      fin.position.set(r * 0.075, 0, -0.09);
      head.add(fin);
    }

    // Glowing glass face + chrome reflector frame
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.19, 0.02), chromeMat);
    bezel.position.z = 0.082;
    head.add(bezel);
    const lFace = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.15), floodLensMat);
    lFace.position.z = 0.094;
    head.add(lFace);

    fg.add(head);
    root.add(fg);
  }

  return { root, lightPods };
}

// ===========================================================================
// 2. TRACKSIDE MOTORSPORT RALLY SERVICE PADDOCK TENT + FULL MECHANIC GEAR
// ===========================================================================
export function createHeroServiceTentUltra(THREE, options = {}) {
  const root = new THREE.Group();
  root.name = 'HeroServiceTentUltra';

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xc8cfd8, metalness: 0.80, roughness: 0.26 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.72, roughness: 0.42 });
  const redClothMat = new THREE.MeshStandardMaterial({ color: 0xc61e18, roughness: 0.76, side: THREE.DoubleSide });
  const whiteClothMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.78, side: THREE.DoubleSide });
  const valanceMat = new THREE.MeshStandardMaterial({ map: getTentValanceTexture(THREE), roughness: 0.66, side: THREE.DoubleSide });
  const backWallMat = new THREE.MeshStandardMaterial({ map: getTentBackWallTexture(THREE), roughness: 0.70 });
  const sandbagMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.88 });
  const toolRedMat = new THREE.MeshStandardMaterial({ color: 0xd4221c, metalness: 0.44, roughness: 0.30 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ebf0, metalness: 0.92, roughness: 0.14 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.82, roughness: 0.28 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.86 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, metalness: 0.28, roughness: 0.26 });
  const woodTopMat = new THREE.MeshStandardMaterial({ color: 0x9c7b52, roughness: 0.76 });

  const W = 3.4, D = 3.4, eaveY = 2.38, peakY = 3.34;
  const hw = W * 0.48, hd = D * 0.48;

  // 1. 4 Anodized Aluminum Canopy Legs + Weighted Rubber Base Blocks + Scissor-Truss Eave Braces
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const lx = sx * hw, lz = sz * hd;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.065, eaveY, 0.065), frameMat);
      leg.position.set(lx, eaveY * 0.5, lz);
      leg.castShadow = true;
      root.add(leg);

      // Weighted cast-iron/rubber paddock foot weight
      const bag = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.26, 12), sandbagMat);
      bag.position.set(lx, 0.13, lz);
      bag.castShadow = true;
      root.add(bag);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 10), darkSteelMat);
      collar.position.set(lx, 0.28, lz);
      root.add(collar);
    }
  }

  // Visible aluminum scissor-truss struts along all 4 eaves (iconic pop-up paddock gazebo hardware)
  for (let side = 0; side < 4; side++) {
    const sg = new THREE.Group();
    sg.rotation.y = (side * Math.PI) / 2;
    const bays = 3;
    const spanLen = W * 0.96;
    const step = spanLen / bays;
    for (let b = 0; b < bays; b++) {
      const x0 = -spanLen * 0.5 + b * step;
      const x1 = x0 + step;
      addTubeBetween(THREE, sg, [x0, eaveY - 0.34, hd], [x1, eaveY - 0.04, hd], 0.014, frameMat);
      addTubeBetween(THREE, sg, [x0, eaveY - 0.04, hd], [x1, eaveY - 0.34, hd], 0.014, frameMat);
    }
    root.add(sg);
  }

  // 2. Peaked Pyramid Canopy Roof + White Peak Cap + Corner Ridge Seams + Branded Valance Skirt
  const roofCone = new THREE.Mesh(new THREE.ConeGeometry(W * 0.74, peakY - eaveY, 4).rotateY(Math.PI / 4), redClothMat);
  roofCone.position.y = eaveY + (peakY - eaveY) * 0.5;
  roofCone.castShadow = true;
  roofCone.receiveShadow = true;
  root.add(roofCone);

  const peakFinial = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.26, 4).rotateY(Math.PI / 4), whiteClothMat);
  peakFinial.position.y = peakY - 0.11;
  root.add(peakFinial);

  // 4-sided branded valance skirt ("RALLY SERVICE")
  for (let i = 0; i < 4; i++) {
    const vg = new THREE.Group();
    vg.rotation.y = (i * Math.PI) / 2;
    const val = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.08, 0.42), valanceMat);
    val.position.set(0, eaveY - 0.18, D * 0.5 + 0.04);
    vg.add(val);
    root.add(vg);
  }

  // Printed Rear Paddock Backdrop Wall (clean inner graphic + solid red/white outer canvas backing, no mirrored text)
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, 1.62), backWallMat);
  backWall.position.set(0, 1.18, -hd + 0.035);
  backWall.castShadow = true;
  root.add(backWall);
  const backWallOuter = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, 1.62), whiteClothMat);
  backWallOuter.position.set(0, 1.18, -hd + 0.02);
  backWallOuter.rotation.y = Math.PI;
  root.add(backWallOuter);
  const backWallStripe = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.12, 0.28), redClothMat);
  backWallStripe.position.set(0, 1.62, -hd + 0.015);
  backWallStripe.rotation.y = Math.PI;
  root.add(backWallStripe);

  // 3. Detailed Red Rolling Mechanic Tool Cabinet (Caster Wheels, Drawer Recessed Gaps, Chrome Handle & Top Toolbox!)
  const cab = new THREE.Group();
  cab.position.set(-0.98, 0, -0.78);
  cab.rotation.y = 0.24;

  // 4 swivel caster wheels
  for (const cx of [-0.34, 0.34]) {
    for (const cz of [-0.18, 0.18]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 12).rotateZ(Math.PI / 2), sandbagMat);
      wheel.position.set(cx, 0.055, cz);
      cab.add(wheel);
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.04), chromeMat);
      fork.position.set(cx, 0.09, cz);
      cab.add(fork);
    }
  }
  const cabBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.90, 0.50), toolRedMat);
  cabBody.position.y = 0.56;
  cabBody.castShadow = true;
  cab.add(cabBody);
  const cabTop = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.045, 0.53), sandbagMat);
  cabTop.position.y = 1.03;
  cab.add(cabTop);

  // Chrome side push-handle bar
  addTubeBetween(THREE, cab, [0.43, 0.92, -0.18], [0.52, 0.92, -0.18], 0.012, chromeMat);
  addTubeBetween(THREE, cab, [0.43, 0.92, 0.18], [0.52, 0.92, 0.18], 0.012, chromeMat);
  addTubeBetween(THREE, cab, [0.52, 0.92, -0.19], [0.52, 0.92, 0.19], 0.015, chromeMat);

  // 5 drawers with recessed dark gaps + brushed chrome pulls
  for (let d = 0; d < 5; d++) {
    const dy = 0.24 + d * 0.16;
    const gap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.015, 0.01), darkSteelMat);
    gap.position.set(0, dy - 0.06, 0.252);
    cab.add(gap);
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.024, 0.028), chromeMat);
    pull.position.set(0, dy + 0.01, 0.26);
    cab.add(pull);
  }

  // Portable red mechanic toolbox + chrome wrench resting on top of cabinet
  const tbox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.20), toolRedMat);
  tbox.position.set(-0.14, 1.14, -0.04);
  tbox.rotation.y = -0.15;
  tbox.castShadow = true;
  cab.add(tbox);
  const tHandle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.025), chromeMat);
  tHandle.position.set(-0.14, 1.26, -0.04);
  tHandle.rotation.y = -0.15;
  cab.add(tHandle);
  const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.012, 0.03), chromeMat);
  wrench.position.set(0.22, 1.06, 0.08);
  wrench.rotation.y = 0.65;
  cab.add(wrench);
  root.add(cab);

  // 4. Stack of 3 Detailed 10-Spoke Speedline Rally Wheels/Tires
  for (let t = 0; t < 3; t++) {
    const wheel = buildDetailedRallyWheel(THREE, tireMat, rimMat, chromeMat);
    wheel.position.set(0.95 + (t === 2 ? 0.04 : 0), 0.12 + t * 0.245, -0.62 + (t === 1 ? 0.03 : 0));
    wheel.rotation.y = t * 0.7;
    root.add(wheel);
  }

  // 5. Twin Detailed Motorsport Fuel Jerry Cans (Stamping Ribs, Carry Handles, Spouts & Brass Caps)
  for (const [jx, jz, ry] of [[0.14, -0.92, 0.22], [0.46, -0.84, -0.32]]) {
    const can = new THREE.Group();
    can.position.set(jx, 0.22, jz);
    can.rotation.y = ry;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.42, 0.30), toolRedMat);
    body.castShadow = true;
    can.add(body);
    // Side stamping recess panels
    for (const sx of [-0.088, 0.088]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.24, 0.18), darkSteelMat);
      rib.position.set(sx, -0.02, 0);
      can.add(rib);
    }
    // Top carry handle rail
    addTubeBetween(THREE, can, [0, 0.21, -0.10], [0, 0.27, -0.08], 0.014, toolRedMat);
    addTubeBetween(THREE, can, [0, 0.27, -0.08], [0, 0.27, 0.04], 0.014, toolRedMat);
    addTubeBetween(THREE, can, [0, 0.27, 0.04], [0, 0.21, 0.06], 0.014, toolRedMat);
    // Angled fuel spout + brass cap
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.026, 0.09, 8).rotateX(0.32), chromeMat);
    spout.position.set(0, 0.24, 0.105);
    can.add(spout);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 10).rotateX(0.32), brassMat);
    cap.position.set(0, 0.285, 0.12);
    can.add(cap);
    root.add(can);
  }

  // 6. Hydraulic 2T Rally Floor Jack (Low-Profile Racing Jack with Long Pump Handle!)
  const jack = new THREE.Group();
  jack.position.set(-0.08, 0, 0.42);
  jack.rotation.y = -0.55;
  // Side chassis plates
  for (const sx of [-0.11, 0.11]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.62), toolRedMat);
    plate.position.set(sx, 0.075, 0);
    plate.castShadow = true;
    jack.add(plate);
  }
  // Lifting arm + rubber saddle pad
  const liftArm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.05, 0.34), chromeMat);
  liftArm.position.set(0, 0.11, -0.06);
  liftArm.rotation.x = 0.12;
  jack.add(liftArm);
  const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.03, 12), sandbagMat);
  saddle.position.set(0, 0.15, -0.22);
  jack.add(saddle);
  // 4 steel wheels
  for (const [wx, wz, wr] of [[-0.135, -0.24, 0.042], [0.135, -0.24, 0.042], [-0.12, 0.24, 0.034], [0.12, 0.24, 0.034]]) {
    const jw = new THREE.Mesh(new THREE.CylinderGeometry(wr, wr, 0.026, 12).rotateZ(Math.PI / 2), darkSteelMat);
    jw.position.set(wx, wr, wz);
    jack.add(jw);
  }
  // Angled chrome pump handle with black grip
  addTubeBetween(THREE, jack, [0, 0.10, 0.26], [0, 0.92, 0.72], 0.014, chromeMat);
  addTubeBetween(THREE, jack, [0, 0.76, 0.63], [0, 0.94, 0.73], 0.019, sandbagMat);
  root.add(jack);

  // 7. Folding Mechanic's Service Table with Driver's Rally Helmet on Top
  const table = new THREE.Group();
  table.position.set(0.95, 0, 0.52);
  table.rotation.y = -0.22;
  const topBoard = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.54), woodTopMat);
  topBoard.position.y = 0.76;
  topBoard.castShadow = true;
  topBoard.receiveShadow = true;
  table.add(topBoard);
  // Folding X-legs
  for (const sx of [-0.38, 0.38]) {
    addTubeBetween(THREE, table, [sx, 0, -0.22], [sx, 0.75, 0.22], 0.014, frameMat);
    addTubeBetween(THREE, table, [sx, 0, 0.22], [sx, 0.75, -0.22], 0.014, frameMat);
  }
  // Open-face rally driver helmet on table
  const helmet = new THREE.Group();
  helmet.position.set(-0.18, 0.90, 0.02);
  helmet.rotation.y = -0.5;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 14), whiteClothMat);
  shell.castShadow = true;
  helmet.add(shell);
  const hVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.134, 0.134, 0.06, 16, 1, true, -0.9, 1.8), darkSteelMat);
  hVisor.position.y = 0.01;
  helmet.add(hVisor);
  const hStripe = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.012, 6, 18, Math.PI).rotateY(Math.PI / 2), toolRedMat);
  helmet.add(hStripe);
  table.add(helmet);

  // Small blue oil bottle on table
  const oilMat = new THREE.MeshStandardMaterial({ color: 0x1e64b8, roughness: 0.35 });
  const oilJug = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.20, 0.07), oilMat);
  oilJug.position.set(0.24, 0.88, -0.06);
  oilJug.rotation.y = 0.3;
  oilJug.castShadow = true;
  table.add(oilJug);
  root.add(table);

  return root;
}
