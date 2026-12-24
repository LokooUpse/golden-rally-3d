/**
 * RallySpectator.js — Model #28 (Track Props & Spectators #5 of 5 — FINALE)
 * Stylized low-poly animated rally spectators, media photographer, FIA marshal,
 * and complete roadside spectator pen behind red/white rally safety tape:
 *   1. 'cheeringFan'        — Cheering rally fan waving a checkered/team hand-flag
 *   2. 'rallyPhotographer'  — Media photographer in hi-vis vest with telephoto DSLR & animated flash
 *   3. 'trackMarshal'       — FIA stage marshal in reflective hi-vis jacket waving a yellow caution flag
 *   4. 'spectatorGroupZone' — Ready-to-place roadside spectator zone (4 stakes + rally tape + 4 diverse fans)
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, average human height ~1.75m, facing +Z.
 */

import * as THREE from 'three';

export const RALLY_SPECTATOR_VARIANTS = [
  'cheeringFan',
  'rallyPhotographer',
  'trackMarshal',
  'spectatorGroupZone',
];

const JACKET_COLORS = [0xe11d48, 0x0284c7, 0x16a34a, 0xf97316, 0x7c3aed, 0x0f172a];
const PANTS_COLORS = [0x1e293b, 0x334155, 0x3f3f46, 0x1d4ed8];
const SKIN_TONES = [0xf1c29b, 0xe0ac82, 0xc68658, 0x8d5524];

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
 * Procedural red-and-white rally spectator boundary tape texture.
 */
export function createRallyTapeTexture() {
  const w = 512;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#dc2626';
  const stripeW = 48;
  for (let x = -64; x < w + 64; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + stripeW, h);
    ctx.lineTo(x + stripeW + 32, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Thin dark banner band in center with text
  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(0, 18, w, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEON RALLY  ·  NO ENTRY  ·  FIA SAFETY', w * 0.5, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural checkered mini-flag texture.
 */
function createMiniFlagTexture(mode = 'checkered') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 80;
  const ctx = c.getContext('2d');
  if (mode === 'yellow') {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 80);
    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 122, 74);
  } else {
    const sq = 16;
    for (let y = 0; y < 80; y += sq) {
      for (let x = 0; x < 128; x += sq) {
        ctx.fillStyle = ((x / sq) + (y / sq)) % 2 === 0 ? '#f8fafc' : '#111827';
        ctx.fillRect(x, y, sq, sq);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds one stylized low-poly human spectator figure (~1.75m tall).
 */
function buildPersonFigure(role, rng) {
  const root = new THREE.Group();
  const phase = rng() * Math.PI * 2;

  const skinColor = SKIN_TONES[Math.floor(rng() * SKIN_TONES.length)];
  const pantsColor = PANTS_COLORS[Math.floor(rng() * PANTS_COLORS.length)];
  let jacketColor = JACKET_COLORS[Math.floor(rng() * JACKET_COLORS.length)];
  if (role === 'trackMarshal') jacketColor = 0xd9f99d; // Hi-vis lime-yellow
  if (role === 'rallyPhotographer') jacketColor = 0xf97316; // Hi-vis media orange

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.72 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.75 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.82 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55 });
  const reflectiveMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: 0xcbd5e1,
    emissiveIntensity: 0.25,
    roughness: 0.28,
    metalness: 0.3,
  });

  // Body container for subtle cheer bounce
  const body = new THREE.Group();
  root.add(body);

  // Legs + Sneakers
  const legGeo = new THREE.CylinderGeometry(0.072, 0.062, 0.74, 8);
  const shoeGeo = new THREE.BoxGeometry(0.11, 0.08, 0.21);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.set(side * 0.105, 0.42, 0);
    leg.castShadow = true;
    body.add(leg);

    const shoe = new THREE.Mesh(shoeGeo, shoeMat);
    shoe.position.set(side * 0.105, 0.04, 0.04);
    shoe.castShadow = true;
    body.add(shoe);
  }

  // Torso (tapered athletic jacket)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.155, 0.58, 10), jacketMat);
  torso.scale.set(1.18, 1, 0.72);
  torso.position.set(0, 1.06, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Reflective hi-vis vest stripes for marshal & media photographer
  if (role === 'trackMarshal' || role === 'rallyPhotographer') {
    for (const sy of [0.92, 1.12]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.186, 0.18, 0.055, 10), reflectiveMat);
      band.scale.set(1.18, 1, 0.74);
      band.position.set(0, sy, 0);
      body.add(band);
    }
  }

  // Neck + Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.09, 8), skinMat);
  neck.position.set(0, 1.38, 0);
  body.add(neck);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.135, 1), skinMat);
  head.position.set(0, 1.52, 0.01);
  head.castShadow = true;
  body.add(head);

  // Cap / beanie
  const capColor = role === 'trackMarshal' ? 0x0f172a : role === 'rallyPhotographer' ? 0x334155 : jacketColor;
  const capMat = new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.75 });
  const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.142, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
  capDome.position.set(0, 1.54, 0.01);
  body.add(capDome);

  const brim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.13), capMat);
  brim.position.set(0, 1.55, 0.13);
  brim.rotation.x = 0.08;
  body.add(brim);

  // Articulated Left & Right Arm Pivots at shoulders
  const armGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.50, 8);
  const handGeo = new THREE.SphereGeometry(0.048, 8, 6);

  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.24, 1.28, 0);
  const leftArmMesh = new THREE.Mesh(armGeo, jacketMat);
  leftArmMesh.position.set(0, -0.22, 0);
  leftArmMesh.castShadow = true;
  leftArmPivot.add(leftArmMesh);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.48, 0);
  leftArmPivot.add(leftHand);
  body.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.24, 1.28, 0);
  const rightArmMesh = new THREE.Mesh(armGeo, jacketMat);
  rightArmMesh.position.set(0, -0.22, 0);
  rightArmMesh.castShadow = true;
  rightArmPivot.add(rightArmMesh);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.48, 0);
  rightArmPivot.add(rightHand);
  body.add(rightArmPivot);

  let flashMat = null;
  let flagMesh = null;

  if (role === 'cheeringFan') {
    // Both arms raised cheering, right hand holds a checkered rally hand-flag
    leftArmPivot.rotation.set(-2.35, 0, -0.25);
    rightArmPivot.rotation.set(-2.55, 0, 0.22);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.68, 6), darkMat);
    pole.position.set(0, -0.76, 0);
    rightArmPivot.add(pole);

    const fMat = new THREE.MeshStandardMaterial({
      map: createMiniFlagTexture('checkered'),
      side: THREE.DoubleSide,
      roughness: 0.65,
    });
    flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.24, 4, 2), fMat);
    flagMesh.position.set(0.19, -0.96, 0);
    rightArmPivot.add(flagMesh);
  } else if (role === 'rallyPhotographer') {
    // Kneeling/crouched slightly, arms raised holding DSLR + telephoto lens + flash!
    leftArmPivot.rotation.set(-1.18, 0, 0.35);
    rightArmPivot.rotation.set(-1.18, 0, -0.35);

    const camGroup = new THREE.Group();
    camGroup.position.set(0, 1.44, 0.24);

    const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.10), darkMat);
    camBody.castShadow = true;
    camGroup.add(camBody);

    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.22, 10), darkMat);
    lens.rotation.x = Math.PI * 0.5;
    lens.position.set(0, -0.005, 0.15);
    camGroup.add(lens);

    // White telephoto L-ring accent
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.025, 10), reflectiveMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.set(0, -0.005, 0.22);
    camGroup.add(ring);

    // Hot-shoe flash emitter
    flashMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f7ff,
      emissiveIntensity: 0.2,
      roughness: 0.15,
    });
    const flashBox = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.045, 0.04), flashMat);
    flashBox.position.set(0, 0.085, 0.02);
    camGroup.add(flashBox);

    body.add(camGroup);
  } else if (role === 'trackMarshal') {
    // Left arm down with radio, right arm waving large yellow FIA caution flag
    leftArmPivot.rotation.set(-0.35, 0, -0.1);
    rightArmPivot.rotation.set(-1.65, 0, 0.35);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.92, 6), darkMat);
    pole.position.set(0, -0.88, 0);
    rightArmPivot.add(pole);

    const fMat = new THREE.MeshStandardMaterial({
      map: createMiniFlagTexture('yellow'),
      side: THREE.DoubleSide,
      roughness: 0.62,
    });
    flagMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.36, 4, 2), fMat);
    flagMesh.position.set(0.27, -1.14, 0);
    rightArmPivot.add(flagMesh);
  }

  root.userData = {
    isSpectatorFigure: true,
    role,
    phase,
    body,
    leftArmPivot,
    rightArmPivot,
    flashMat,
    flagMesh,
    reflectiveMat,
  };

  return root;
}

/**
 * Creates a RallySpectator THREE.Group.
 * @param {Object} options
 * @param {'cheeringFan'|'rallyPhotographer'|'trackMarshal'|'spectatorGroupZone'} [options.variant='spectatorGroupZone']
 * @param {number} [options.seed=2801]
 */
export function createRallySpectator(options = {}) {
  const {
    variant = 'spectatorGroupZone',
    seed = 2801,
  } = options;

  const group = new THREE.Group();
  group.name = `RallySpectator_${variant}`;
  const rng = mulberry32(seed);

  if (variant === 'spectatorGroupZone') {
    // 4 stakes + 2 rows of iconic red/white FIA rally safety tape + 4 diverse animated spectators
    const stakeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const stakeBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    const stakeXs = [-2.25, -0.75, 0.75, 2.25];

    for (const sx of stakeXs) {
      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 1.05, 8), stakeMat);
      stake.position.set(sx, 0.525, 0.58);
      stake.castShadow = true;
      group.add(stake);

      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 0.06, 8), stakeBaseMat);
      foot.position.set(sx, 0.03, 0.58);
      group.add(foot);
    }

    const tapeMat = new THREE.MeshStandardMaterial({
      map: createRallyTapeTexture(),
      side: THREE.DoubleSide,
      roughness: 0.5,
    });
    for (const ty of [0.92, 0.52]) {
      const tape = new THREE.Mesh(new THREE.PlaneGeometry(4.56, 0.095), tapeMat);
      tape.position.set(0, ty, 0.61);
      group.add(tape);
    }

    // Populate 4 lively spectators behind the tape
    const roster = [
      { role: 'cheeringFan', x: -1.55, z: -0.12, rotY: 0.14 },
      { role: 'rallyPhotographer', x: -0.45, z: 0.02, rotY: -0.08 },
      { role: 'cheeringFan', x: 0.62, z: -0.18, rotY: -0.12 },
      { role: 'trackMarshal', x: 1.72, z: -0.05, rotY: -0.22 },
    ];
    for (const r of roster) {
      const fig = buildPersonFigure(r.role, rng);
      fig.position.set(r.x, 0, r.z);
      fig.rotation.y = r.rotY;
      group.add(fig);
    }
  } else {
    const fig = buildPersonFigure(variant, rng);
    group.add(fig);
  }

  group.userData = {
    modelId: 'RallySpectator',
    variant,
  };

  return group;
}

/**
 * Animates crowd cheering, flag waving, and periodic photographer camera flashes.
 */
export function updateRallySpectators(root, time) {
  if (!root) return;
  root.traverse((obj) => {
    const u = obj.userData;
    if (!u || !u.isSpectatorFigure) return;

    const t = time + u.phase;
    if (u.role === 'cheeringFan') {
      u.body.position.y = Math.abs(Math.sin(t * 4.4)) * 0.065;
      u.leftArmPivot.rotation.x = -2.35 + Math.sin(t * 5.2) * 0.28;
      u.rightArmPivot.rotation.x = -2.55 + Math.cos(t * 5.6) * 0.32;
      if (u.flagMesh) u.flagMesh.rotation.y = Math.sin(t * 8.5) * 0.35;
    } else if (u.role === 'trackMarshal') {
      u.rightArmPivot.rotation.z = 0.35 + Math.sin(t * 5.0) * 0.42;
      if (u.flagMesh) u.flagMesh.rotation.y = Math.sin(t * 9.0) * 0.4;
    } else if (u.role === 'rallyPhotographer') {
      // Subtle panning following rally cars + periodic bright flash strobe
      u.body.rotation.y = Math.sin(t * 1.4) * 0.24;
      if (u.flashMat) {
        const cycle = (t * 0.65) % 2.4;
        u.flashMat.emissiveIntensity = cycle < 0.08 ? 6.5 : 0.18;
      }
    }
  });
}
