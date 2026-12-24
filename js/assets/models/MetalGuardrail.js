/**
 * MetalGuardrail.js — Model #24 (Track Props & Spectators #1 of 5)
 * FIA / WRC-style galvanized steel Armco rally guardrails with 4 modular variants:
 *   1. 'armcoSingle'   — Standard single W-beam Armco rail on galvanized H-posts + reflectors
 *   2. 'armcoDouble'   — Heavy-duty stacked double W-beam Armco for high-speed corners + hazard chevrons
 *   3. 'armcoSponsor'  — Rally stage Armco with steel banner frame, procedural sponsor vinyl & night neon accent
 *   4. 'armcoTerminal' — Turned-down sloped end terminal + FIA directional chevron arrow board
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, span along Z (-length/2 .. +length/2),
 * road-facing rail front toward +X, structural posts behind toward -X.
 */

import * as THREE from 'three';

export const METAL_GUARDRAIL_VARIANTS = [
  'armcoSingle',
  'armcoDouble',
  'armcoSponsor',
  'armcoTerminal',
];

export const SPONSOR_THEMES = [
  {
    id: 'neonRally',
    label: 'NEON RALLY',
    bgTop: '#0d1326',
    bgBot: '#15203d',
    accent: '#00e5ff',
    accent2: '#ff2e88',
    text: '#f5f9ff',
    title: 'NEON RALLY',
    sub: 'WORLD STAGE SERIES',
    glowColor: 0x00e5ff,
  },
  {
    id: 'apexTurbo',
    label: 'APEX TURBO',
    bgTop: '#1b1116',
    bgBot: '#2c151c',
    accent: '#ff3b30',
    accent2: '#ffcc00',
    text: '#ffffff',
    title: 'APEX TURBO',
    sub: 'RACING LUBRICANTS',
    glowColor: 0xff453a,
  },
  {
    id: 'solarisGrip',
    label: 'SOLARIS GRIP',
    bgTop: '#101c1a',
    bgBot: '#162b26',
    accent: '#34d399',
    accent2: '#fbbf24',
    text: '#f0fdf4',
    title: 'SOLARIS GRIP',
    sub: 'PRO TARMAC & GRAVEL',
    glowColor: 0x34d399,
  },
];

// Deterministic PRNG (Mulberry32)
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

/**
 * Procedural galvanized zinc-steel texture with brushed grain, subtle spangle,
 * horizontal rolling marks, and light racing tire scuffs.
 */
export function createGalvanizedSteelTexture(seed = 2401) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(seed);

  // Base bright galvanized steel
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#c8d0d8');
  grad.addColorStop(0.35, '#aeb8c2');
  grad.addColorStop(0.55, '#c2cad3');
  grad.addColorStop(1.0, '#96a1ad');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Zinc spangle crystals
  for (let i = 0; i < 420; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rw = 6 + rng() * 20;
    const rh = 4 + rng() * 14;
    const v = 165 + Math.floor(rng() * 55);
    ctx.fillStyle = `rgba(${v},${v + 3},${v + 7},0.16)`;
    ctx.fillRect(x, y, rw, rh);
  }

  // Horizontal brushed roll streaks
  for (let i = 0; i < 140; i++) {
    const y = rng() * h;
    const alpha = 0.04 + rng() * 0.08;
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(40,50,62,${alpha})`;
    ctx.fillRect(0, y, w, 1 + rng() * 2);
  }

  // Subtle dark rubber racing scuffs
  for (let i = 0; i < 5; i++) {
    const sx = rng() * (w - 90);
    const sy = 55 + rng() * (h - 110);
    const len = 45 + rng() * 90;
    ctx.strokeStyle = `rgba(38,42,48,${0.14 + rng() * 0.14})`;
    ctx.lineWidth = 4 + rng() * 7;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + len * 0.5, sy + (rng() - 0.5) * 14, sx + len, sy + (rng() - 0.5) * 8);
    ctx.stroke();
  }

  // Subtle weld / splice seam near center
  ctx.fillStyle = 'rgba(70,78,88,0.28)';
  ctx.fillRect(w * 0.5 - 2, 0, 4, h);

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  // Matching bump/roughness canvas
  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d');
  rCtx.fillStyle = '#707070';
  rCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) {
    const v = 88 + Math.floor(rng() * 72);
    rCtx.fillStyle = `rgb(${v},${v},${v})`;
    rCtx.fillRect(rng() * w, rng() * h, 14 + rng() * 28, 3 + rng() * 10);
  }
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  return { map, roughnessMap };
}

/**
 * Procedural vinyl rally sponsor banner texture.
 */
export function createSponsorBannerTexture(themeIndex = 0) {
  const theme = SPONSOR_THEMES[Math.abs(themeIndex) % SPONSOR_THEMES.length];
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(1, theme.bgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal motorsport racing stripes on left & right
  ctx.save();
  ctx.fillStyle = theme.accent;
  for (let i = 0; i < 2; i++) {
    const ox = 28 + i * 38;
    ctx.beginPath();
    ctx.moveTo(ox, h);
    ctx.lineTo(ox + 26, h);
    ctx.lineTo(ox + 86, 0);
    ctx.lineTo(ox + 60, 0);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = theme.accent2;
  ctx.beginPath();
  ctx.moveTo(w - 92, h);
  ctx.lineTo(w - 54, h);
  ctx.lineTo(w - 10, 0);
  ctx.lineTo(w - 48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Top & bottom thin accent rules
  ctx.fillStyle = theme.accent;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillStyle = theme.accent2;
  ctx.fillRect(0, h - 12, w, 12);

  // Main brand typography
  ctx.fillStyle = theme.text;
  ctx.font = '900 italic 108px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(theme.title, w * 0.5, h * 0.45);

  // Subtitle
  ctx.fillStyle = theme.accent;
  ctx.font = '700 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText(theme.sub, w * 0.5, h * 0.78);

  // Metallic grommet rings along top & bottom edges
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 4;
  for (let i = 1; i <= 7; i++) {
    const gx = (w / 8) * i;
    ctx.beginPath();
    ctx.arc(gx, 24, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, h - 24, 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural high-visibility FIA corner chevron sign texture.
 */
export function createChevronSignTexture(style = 'yellowBlack') {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const bg = style === 'redWhite' ? '#f8fafc' : '#facc15';
  const fg = style === 'redWhite' ? '#dc2626' : '#111827';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Crisp chevron arrows pointing right (>>>)
  ctx.fillStyle = fg;
  const count = 3;
  const step = w / count;
  for (let i = 0; i < count; i++) {
    const x0 = i * step + 18;
    const midY = h * 0.5;
    const thick = 54;
    const tip = 82;
    ctx.beginPath();
    ctx.moveTo(x0, 22);
    ctx.lineTo(x0 + thick, 22);
    ctx.lineTo(x0 + thick + tip, midY);
    ctx.lineTo(x0 + thick, h - 22);
    ctx.lineTo(x0, h - 22);
    ctx.lineTo(x0 + tip, midY);
    ctx.closePath();
    ctx.fill();
  }

  // Outer border frame
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an extruded 3D W-beam (corrugated Armco) rail geometry spanning along Z.
 * Profile lies in XY, extruded along Z and centered at z = 0.
 */
function buildWBeamGeometry(length = 4.0, height = 0.32, depth = 0.085, slopeEnd = false) {
  // W-beam cross-section points (x = protrusion toward +X, y = vertical around 0)
  const h2 = height * 0.5;
  const profile = [
    [-depth * 0.45, -h2],
    [depth * 0.55, -h2 * 0.62],
    [depth * 0.55, -h2 * 0.28],
    [-depth * 0.25, 0.0],
    [depth * 0.55, h2 * 0.28],
    [depth * 0.55, h2 * 0.62],
    [-depth * 0.45, h2],
  ];

  const thickness = 0.014;
  const zSegs = slopeEnd ? 12 : 4;
  const ringPts = [];
  // Front face (top to bottom) + back face (bottom to top) for closed loop
  for (let i = 0; i < profile.length; i++) {
    ringPts.push([profile[i][0], profile[i][1]]);
  }
  for (let i = profile.length - 1; i >= 0; i--) {
    ringPts.push([profile[i][0] - thickness, profile[i][1]]);
  }

  const ringCount = ringPts.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let s = 0; s <= zSegs; s++) {
    const t = s / zSegs;
    const z = -length * 0.5 + t * length;
    // If slopeEnd: rail dips smoothly toward ground on the +Z half
    let yDrop = 0;
    let xFlare = 0;
    if (slopeEnd && t > 0.3) {
      const k = (t - 0.3) / 0.7;
      yDrop = -k * k * 0.52;
      xFlare = -k * 0.24;
    }

    for (let r = 0; r < ringCount; r++) {
      const [px, py] = ringPts[r];
      positions.push(px + xFlare, py + yDrop, z);
      uvs.push(t * (length * 0.5), r / ringCount);
    }
  }

  // Outward CCW winding
  for (let s = 0; s < zSegs; s++) {
    for (let r = 0; r < ringCount; r++) {
      const rNext = (r + 1) % ringCount;
      const a = s * ringCount + r;
      const b = s * ringCount + rNext;
      const c = (s + 1) * ringCount + r;
      const d = (s + 1) * ringCount + rNext;
      indices.push(a, c, b, b, c, d);
    }
  }

  // End caps at s=0 and s=zSegs
  const startBase = 0;
  const endBase = zSegs * ringCount;
  const halfN = profile.length;
  for (let i = 0; i < halfN - 1; i++) {
    const f0 = i;
    const f1 = i + 1;
    const b1 = ringCount - 1 - (i + 1);
    const b0 = ringCount - 1 - i;
    // Start cap (-Z)
    indices.push(startBase + f0, startBase + f1, startBase + b1);
    indices.push(startBase + f0, startBase + b1, startBase + b0);
    // End cap (+Z)
    indices.push(endBase + f0, endBase + b1, endBase + f1);
    indices.push(endBase + f0, endBase + b0, endBase + b1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a galvanized steel H-beam post assembly with base plate & offset spacer block.
 */
function buildSteelHPost(height, postMat, darkSteelMat, boltMat, railHeights) {
  const g = new THREE.Group();
  const flangeW = 0.11;
  const flangeT = 0.016;
  const depth = 0.11;
  const webT = 0.014;

  // Front & back flanges
  const flangeGeo = new THREE.BoxGeometry(flangeT, height, flangeW);
  const fFront = new THREE.Mesh(flangeGeo, postMat);
  fFront.position.set(depth * 0.5 - flangeT * 0.5, height * 0.5, 0);
  fFront.castShadow = true;
  fFront.receiveShadow = true;
  g.add(fFront);

  const fBack = new THREE.Mesh(flangeGeo, postMat);
  fBack.position.set(-depth * 0.5 + flangeT * 0.5, height * 0.5, 0);
  fBack.castShadow = true;
  fBack.receiveShadow = true;
  g.add(fBack);

  // Center web
  const webGeo = new THREE.BoxGeometry(depth - flangeT * 1.5, height, webT);
  const web = new THREE.Mesh(webGeo, darkSteelMat);
  web.position.set(0, height * 0.5, 0);
  web.castShadow = true;
  g.add(web);

  // Base anchor plate + 4 anchor bolts
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.22), darkSteelMat);
  basePlate.position.set(0, 0.011, 0);
  basePlate.receiveShadow = true;
  g.add(basePlate);

  const boltGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.024, 6);
  for (const bx of [-0.075, 0.075]) {
    for (const bz of [-0.075, 0.075]) {
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.position.set(bx, 0.024, bz);
      g.add(bolt);
    }
  }

  // Offset C-spacer block(s) & carriage bolts at each rail height
  const spacerGeo = new THREE.BoxGeometry(0.11, 0.26, 0.09);
  const railBoltGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.028, 6);
  railBoltGeo.rotateZ(Math.PI * 0.5);

  for (const ry of railHeights) {
    const spacer = new THREE.Mesh(spacerGeo, darkSteelMat);
    spacer.position.set(depth * 0.5 + 0.055, ry, 0);
    spacer.castShadow = true;
    g.add(spacer);

    for (const dy of [-0.065, 0.065]) {
      const rb = new THREE.Mesh(railBoltGeo, boltMat);
      rb.position.set(depth * 0.5 + 0.165, ry + dy, 0);
      g.add(rb);
    }
  }

  return g;
}

/**
 * Creates a modular FIA / Rally MetalGuardrail THREE.Group.
 * @param {Object} options
 * @param {'armcoSingle'|'armcoDouble'|'armcoSponsor'|'armcoTerminal'} [options.variant='armcoSingle']
 * @param {number} [options.length=4.0]
 * @param {number} [options.sponsorTheme=0]
 * @param {boolean} [options.nightGlow=false]
 * @param {number} [options.seed=2401]
 */
export function createMetalGuardrail(options = {}) {
  const {
    variant = 'armcoSingle',
    length = 4.0,
    sponsorTheme = 0,
    nightGlow = false,
    seed = 2401,
  } = options;

  const group = new THREE.Group();
  group.name = `MetalGuardrail_${variant}`;

  const steelTex = createGalvanizedSteelTexture(seed);

  const railMat = new THREE.MeshStandardMaterial({
    map: steelTex.map,
    roughnessMap: steelTex.roughnessMap,
    color: 0xdce3eb,
    metalness: 0.72,
    roughness: 0.36,
  });

  const postMat = new THREE.MeshStandardMaterial({
    map: steelTex.map,
    color: 0xb4bec8,
    metalness: 0.68,
    roughness: 0.45,
  });

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x4b5563,
    metalness: 0.62,
    roughness: 0.52,
  });

  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.85,
    roughness: 0.25,
  });

  const whiteReflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe2f4ff,
    emissiveIntensity: nightGlow ? 1.35 : 0.15,
    roughness: 0.22,
    metalness: 0.1,
  });

  const redReflectorMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2d2d,
    emissiveIntensity: nightGlow ? 1.55 : 0.22,
    roughness: 0.22,
    metalness: 0.1,
  });

  const reflectorMaterials = [whiteReflectorMat, redReflectorMat];
  const neonMaterials = [];

  const postX = -0.14;
  const railX = 0.04;

  // Determine post spacing
  const postCount = Math.max(2, Math.round(length / 1.8) + 1);
  const postZs = [];
  for (let i = 0; i < postCount; i++) {
    const t = postCount === 1 ? 0.5 : i / (postCount - 1);
    postZs.push(-length * 0.5 + 0.35 + t * (length - 0.7));
  }

  if (variant === 'armcoSingle') {
    const railY = 0.58;
    const postH = 0.82;

    const wBeam = new THREE.Mesh(buildWBeamGeometry(length, 0.31, 0.085, false), railMat);
    wBeam.position.set(railX, railY, 0);
    wBeam.castShadow = true;
    wBeam.receiveShadow = true;
    group.add(wBeam);

    // Center splice plate with 4 bolts
    const splicePlate = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.29, 0.24), postMat);
    splicePlate.position.set(railX + 0.052, railY, 0);
    group.add(splicePlate);

    for (const pz of postZs) {
      const post = buildSteelHPost(postH, postMat, darkSteelMat, boltMat, [railY]);
      post.position.set(postX, 0, pz);
      group.add(post);

      // FIA bi-directional reflector tab mounted on top of post
      const tabBody = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.065), darkSteelMat);
      tabBody.position.set(postX + 0.02, postH + 0.055, pz);
      group.add(tabBody);

      const frontLens = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.075, 0.045), redReflectorMat);
      frontLens.position.set(postX + 0.045, postH + 0.058, pz);
      group.add(frontLens);

      const sideLens = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.075, 0.012), whiteReflectorMat);
      sideLens.position.set(postX + 0.02, postH + 0.058, pz + 0.034);
      group.add(sideLens);
    }
  } else if (variant === 'armcoDouble') {
    const railLowY = 0.42;
    const railHighY = 0.80;
    const postH = 1.06;

    const lowerBeam = new THREE.Mesh(buildWBeamGeometry(length, 0.30, 0.085, false), railMat);
    lowerBeam.position.set(railX, railLowY, 0);
    lowerBeam.castShadow = true;
    lowerBeam.receiveShadow = true;
    group.add(lowerBeam);

    const upperBeam = new THREE.Mesh(buildWBeamGeometry(length, 0.30, 0.085, false), railMat);
    upperBeam.position.set(railX, railHighY, 0);
    upperBeam.castShadow = true;
    upperBeam.receiveShadow = true;
    group.add(upperBeam);

    // Top horizontal FIA red/white hazard chevron strip above upper rail
    const chevTex = createChevronSignTexture('redWhite');
    const chevMat = new THREE.MeshStandardMaterial({
      map: chevTex,
      roughness: 0.42,
      metalness: 0.15,
    });
    const hazardStrip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.14, length - 0.16), chevMat);
    hazardStrip.position.set(railX - 0.02, 1.04, 0);
    hazardStrip.castShadow = true;
    group.add(hazardStrip);

    // Steel backing rail for hazard strip
    const backingBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, length - 0.12), darkSteelMat);
    backingBar.position.set(postX + 0.05, 1.04, 0);
    group.add(backingBar);

    for (const pz of postZs) {
      const post = buildSteelHPost(postH, postMat, darkSteelMat, boltMat, [railLowY, railHighY]);
      post.position.set(postX, 0, pz);
      group.add(post);

      // Reflector beacon on post cap
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.07, 0.05), redReflectorMat);
      lens.position.set(railX + 0.015, 1.04, pz);
      group.add(lens);
    }
  } else if (variant === 'armcoSponsor') {
    const railY = 0.54;
    const postH = 1.48;
    const theme = SPONSOR_THEMES[Math.abs(sponsorTheme) % SPONSOR_THEMES.length];

    // Base W-beam steel rail
    const wBeam = new THREE.Mesh(buildWBeamGeometry(length, 0.31, 0.085, false), railMat);
    wBeam.position.set(railX, railY, 0);
    wBeam.castShadow = true;
    wBeam.receiveShadow = true;
    group.add(wBeam);

    // Extended posts supporting the sponsor banner frame
    for (const pz of postZs) {
      const post = buildSteelHPost(postH, postMat, darkSteelMat, boltMat, [railY]);
      post.position.set(postX, 0, pz);
      group.add(post);

      // Top & mid horizontal clamp brackets to banner frame
      for (const by of [0.84, 1.44]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.042), darkSteelMat);
        bracket.position.set(postX + 0.08, by, pz);
        group.add(bracket);
      }
    }

    // Steel tubular banner frame (top + bottom + left + right)
    const bannerW = length - 0.14;
    const bannerH = 0.62;
    const bannerY = 1.14;
    const bannerX = railX - 0.03;

    const hBarGeo = new THREE.BoxGeometry(0.036, 0.036, bannerW + 0.04);
    const topBar = new THREE.Mesh(hBarGeo, darkSteelMat);
    topBar.position.set(bannerX - 0.02, bannerY + bannerH * 0.5 + 0.018, 0);
    group.add(topBar);

    const botBar = new THREE.Mesh(hBarGeo, darkSteelMat);
    botBar.position.set(bannerX - 0.02, bannerY - bannerH * 0.5 - 0.018, 0);
    group.add(botBar);

    const vBarGeo = new THREE.BoxGeometry(0.036, bannerH + 0.07, 0.036);
    for (const ez of [-bannerW * 0.5 - 0.01, bannerW * 0.5 + 0.01]) {
      const vBar = new THREE.Mesh(vBarGeo, darkSteelMat);
      vBar.position.set(bannerX - 0.02, bannerY, ez);
      group.add(vBar);
    }

    // Double-sided vinyl sponsor banner board
    const bannerTex = createSponsorBannerTexture(sponsorTheme);
    const bannerFrontMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.42,
      metalness: 0.08,
    });
    const bannerBackMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.1,
    });
    const bannerGeo = new THREE.BoxGeometry(0.016, bannerH, bannerW);
    const bannerMesh = new THREE.Mesh(bannerGeo, [
      bannerFrontMat, // +X road-facing front
      bannerBackMat,  // -X back
      bannerBackMat,
      bannerBackMat,
      bannerBackMat,
      bannerBackMat,
    ]);
    bannerMesh.position.set(bannerX, bannerY, 0);
    bannerMesh.castShadow = true;
    bannerMesh.receiveShadow = true;
    group.add(bannerMesh);

    // Optional night-stage neon LED accent strip along top & bottom of sponsor frame
    const neonMat = new THREE.MeshStandardMaterial({
      color: theme.glowColor,
      emissive: theme.glowColor,
      emissiveIntensity: nightGlow ? 2.1 : 0.25,
      roughness: 0.2,
      metalness: 0.1,
    });
    neonMaterials.push(neonMat);

    const ledGeo = new THREE.BoxGeometry(0.022, 0.024, bannerW);
    const topLed = new THREE.Mesh(ledGeo, neonMat);
    topLed.position.set(bannerX + 0.014, bannerY + bannerH * 0.5 + 0.018, 0);
    group.add(topLed);

    const botLed = new THREE.Mesh(ledGeo, neonMat);
    botLed.position.set(bannerX + 0.014, bannerY - bannerH * 0.5 - 0.018, 0);
    group.add(botLed);
  } else if (variant === 'armcoTerminal') {
    const railY = 0.58;
    // Sloped turned-down Armco terminal beam
    const slopedBeam = new THREE.Mesh(buildWBeamGeometry(length, 0.31, 0.085, true), railMat);
    slopedBeam.position.set(railX, railY, 0);
    slopedBeam.castShadow = true;
    slopedBeam.receiveShadow = true;
    group.add(slopedBeam);

    // Concrete ground anchor shoe at the buried +Z tip
    const shoeMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      roughness: 0.88,
      metalness: 0.05,
    });
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.52), shoeMat);
    shoe.position.set(railX - 0.24, 0.08, length * 0.5 - 0.12);
    shoe.castShadow = true;
    shoe.receiveShadow = true;
    group.add(shoe);

    // Graduated posts matching the rail slope
    const termPosts = [
      { z: -length * 0.5 + 0.35, h: 0.82, ry: 0.58, dx: 0 },
      { z: -length * 0.12, h: 0.78, ry: 0.55, dx: -0.02 },
      { z: length * 0.24, h: 0.54, ry: 0.36, dx: -0.10 },
    ];
    for (const tp of termPosts) {
      const p = buildSteelHPost(tp.h, postMat, darkSteelMat, boltMat, [tp.ry]);
      p.position.set(postX + tp.dx, 0, tp.z);
      group.add(p);
    }

    // High-visibility FIA directional chevron sign board mounted behind the sloped tip
    const signPostH = 1.42;
    const signZ = length * 0.26;
    const signPostGeo = new THREE.CylinderGeometry(0.032, 0.032, signPostH, 10);
    for (const dz of [-0.36, 0.36]) {
      const sp = new THREE.Mesh(signPostGeo, postMat);
      sp.position.set(postX - 0.28, signPostH * 0.5, signZ + dz);
      sp.castShadow = true;
      group.add(sp);
    }

    const chevTex = createChevronSignTexture('yellowBlack');
    const chevFrontMat = new THREE.MeshStandardMaterial({
      map: chevTex,
      roughness: 0.35,
      metalness: 0.12,
      emissive: 0x423500,
      emissiveIntensity: nightGlow ? 0.55 : 0.04,
    });
    reflectorMaterials.push(chevFrontMat);

    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.56, 1.12),
      [chevFrontMat, darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat]
    );
    signBoard.position.set(postX - 0.24, 1.18, signZ);
    signBoard.castShadow = true;
    group.add(signBoard);
  }

  group.userData = {
    modelId: 'MetalGuardrail',
    variant,
    length,
    sponsorTheme,
    setNightGlow(enabled) {
      whiteReflectorMat.emissiveIntensity = enabled ? 1.35 : 0.15;
      redReflectorMat.emissiveIntensity = enabled ? 1.55 : 0.22;
      for (const nm of neonMaterials) {
        nm.emissiveIntensity = enabled ? 2.1 : 0.25;
      }
      for (const rm of reflectorMaterials) {
        if (rm !== whiteReflectorMat && rm !== redReflectorMat) {
          rm.emissiveIntensity = enabled ? 0.55 : 0.04;
        }
      }
    },
  };

  return group;
}
