/**
 * RallySignSet.js — Model #26 (Track Props & Spectators #3 of 5)
 * Modular roadside rally signage & FIA braking/marshal markers:
 *   1. 'cornerChevron'   — High-visibility roadside FIA corner chevron board (>>> / <<<) on twin posts
 *   2. 'paceNoteSign'    — Triangular rally hazard warning sign (hairpin, chicane, jump/crest, caution) + SS tag
 *   3. 'distanceBoard'   — Breakaway FIA braking-zone distance board (300m / 200m / 100m / 50m) on A-frame
 *   4. 'stageMarkerPost' — Marshal / Radio point control post with blinking amber LED beacon & safety box
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, front sign face toward +Z (facing oncoming cars).
 */

import * as THREE from 'three';

export const RALLY_SIGN_VARIANTS = [
  'cornerChevron',
  'paceNoteSign',
  'distanceBoard',
  'stageMarkerPost',
];

export const PACE_NOTE_ICONS = ['hairpinRight', 'chicane', 'crestJump', 'hairpinLeft'];
export const DISTANCE_VALUES = [100, 200, 300];

/**
 * Procedural corner chevron texture (>>> or <<<).
 */
export function createCornerChevronTexture(direction = 'right', style = 'yellowBlack') {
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

  ctx.save();
  if (direction === 'left') {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.fillStyle = fg;
  const step = w / 3;
  for (let i = 0; i < 3; i++) {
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
  ctx.restore();

  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural triangular European/WRC rally hazard sign texture.
 */
export function createPaceNoteIconTexture(iconType = 'hairpinRight') {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  // Clear transparent background outside triangle (though mapped onto triangular prism)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, s, s);

  // Outer red warning triangle border
  const drawTri = (inset) => {
    ctx.beginPath();
    ctx.moveTo(s * 0.5, inset);
    ctx.lineTo(s - inset, s - inset);
    ctx.lineTo(inset, s - inset);
    ctx.closePath();
  };

  drawTri(12);
  ctx.fillStyle = '#dc2626';
  ctx.fill();

  drawTri(68);
  ctx.fillStyle = '#fefce8';
  ctx.fill();

  // Crisp black pictogram inside triangle
  ctx.strokeStyle = '#111827';
  ctx.fillStyle = '#111827';
  ctx.lineWidth = 28;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (iconType === 'hairpinRight' || iconType === 'hairpinLeft') {
    ctx.save();
    if (iconType === 'hairpinLeft') {
      ctx.translate(s, 0);
      ctx.scale(-1, 1);
    }
    ctx.beginPath();
    ctx.moveTo(215, 405);
    ctx.lineTo(215, 255);
    ctx.arc(262, 255, 47, Math.PI, 0, false);
    ctx.lineTo(309, 345);
    ctx.stroke();

    // Arrowhead
    ctx.beginPath();
    ctx.moveTo(309, 392);
    ctx.lineTo(272, 332);
    ctx.lineTo(346, 332);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (iconType === 'chicane') {
    ctx.beginPath();
    ctx.moveTo(222, 408);
    ctx.lineTo(222, 335);
    ctx.lineTo(294, 278);
    ctx.lineTo(294, 212);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(294, 168);
    ctx.lineTo(258, 226);
    ctx.lineTo(330, 226);
    ctx.closePath();
    ctx.fill();
  } else if (iconType === 'crestJump') {
    // Ground line + hump crest
    ctx.beginPath();
    ctx.moveTo(132, 385);
    ctx.lineTo(188, 385);
    ctx.quadraticCurveTo(256, 250, 324, 385);
    ctx.lineTo(380, 385);
    ctx.stroke();

    // Exclamation dot above crest
    ctx.beginPath();
    ctx.arc(256, 232, 16, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural FIA braking-zone distance board texture (300 / 200 / 100m).
 */
export function createDistanceBoardTexture(meters = 100) {
  const w = 384;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // High-contrast white reflective board
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // Dark header bar
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, 92);
  ctx.fillStyle = '#00e5ff';
  ctx.font = '800 italic 36px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NEON RALLY', w * 0.5, 48);

  // Diagonal countdown bars (3 for 300m, 2 for 200m, 1 for 100m)
  const bars = meters >= 300 ? 3 : meters >= 200 ? 2 : 1;
  ctx.fillStyle = '#dc2626';
  for (let i = 0; i < bars; i++) {
    const y0 = 128 + i * 74;
    ctx.beginPath();
    ctx.moveTo(36, y0 + 28);
    ctx.lineTo(w - 36, y0 - 10);
    ctx.lineTo(w - 36, y0 + 30);
    ctx.lineTo(36, y0 + 68);
    ctx.closePath();
    ctx.fill();
  }

  // Bold distance number
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 132px "Segoe UI", Arial, sans-serif';
  ctx.fillText(String(meters), w * 0.5, 412);

  // Subtle mud/dust wear at bottom edge
  const dust = ctx.createLinearGradient(0, h - 55, 0, h);
  dust.addColorStop(0, 'rgba(92, 74, 54, 0)');
  dust.addColorStop(1, 'rgba(92, 74, 54, 0.35)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, h - 55, w, 55);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Procedural FIA Marshal / Radio Point control plate texture.
 */
export function createMarshalSignTexture(stageCode = 'SS-04') {
  const w = 384;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Official FIA Radio Point yellow background
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, w, h);

  // Top blue FIA bar
  ctx.fillStyle = '#0369a1';
  ctx.fillRect(0, 0, w, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 42px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`RADIO · ${stageCode}`, w * 0.5, 45);

  // Bold lightning / radio bolt icon
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.moveTo(222, 114);
  ctx.lineTo(138, 224);
  ctx.lineTo(198, 224);
  ctx.lineTo(164, 336);
  ctx.lineTo(254, 206);
  ctx.lineTo(196, 206);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Builds an extruded equilateral triangular sign geometry with clean planar front UVs.
 */
function buildTriangleSignGeometry(size = 0.92, depth = 0.032) {
  const shape = new THREE.Shape();
  const hw = size * 0.5;
  const h = size * 0.866;
  shape.moveTo(0, h * 0.62);
  shape.lineTo(-hw, -h * 0.38);
  shape.lineTo(hw, -h * 0.38);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.center();

  // Remap planar XY UVs to [0..1] so the triangle texture aligns cleanly
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x + hw) / size;
    const v = (y + h * 0.5) / h;
    uv.setXY(i, THREE.MathUtils.clamp(u, 0, 1), THREE.MathUtils.clamp(v, 0, 1));
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Creates a RallySignSet prop THREE.Group.
 * @param {Object} options
 * @param {'cornerChevron'|'paceNoteSign'|'distanceBoard'|'stageMarkerPost'} [options.variant='cornerChevron']
 * @param {'right'|'left'} [options.direction='right']
 * @param {'yellowBlack'|'redWhite'} [options.chevronStyle='yellowBlack']
 * @param {'hairpinRight'|'chicane'|'crestJump'|'hairpinLeft'} [options.paceIcon='hairpinRight']
 * @param {number} [options.distance=100]
 * @param {boolean} [options.nightGlow=false]
 */
export function createRallySign(options = {}) {
  const {
    variant = 'cornerChevron',
    direction = 'right',
    chevronStyle = 'yellowBlack',
    paceIcon = 'hairpinRight',
    distance = 100,
    nightGlow = false,
  } = options;

  const group = new THREE.Group();
  group.name = `RallySign_${variant}`;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2cc,
    metalness: 0.72,
    roughness: 0.38,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.55,
    roughness: 0.52,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.9,
  });

  const reflectiveMaterials = [];
  let beaconMat = null;

  if (variant === 'cornerChevron') {
    // Twin steel posts + wide reflective chevron board (1.8m x 0.72m)
    const postH = 1.62;
    const postGeo = new THREE.BoxGeometry(0.055, postH, 0.055);
    const footGeo = new THREE.BoxGeometry(0.22, 0.03, 0.22);

    for (const px of [-0.58, 0.58]) {
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(px, postH * 0.5, -0.04);
      post.castShadow = true;
      group.add(post);

      const foot = new THREE.Mesh(footGeo, darkMetalMat);
      foot.position.set(px, 0.015, -0.04);
      group.add(foot);
    }

    // Horizontal rear stiffening rails
    for (const ry of [1.05, 1.48]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.03), darkMetalMat);
      rail.position.set(0, ry, -0.01);
      group.add(rail);
    }

    const chevTex = createCornerChevronTexture(direction, chevronStyle);
    const frontMat = new THREE.MeshStandardMaterial({
      map: chevTex,
      roughness: 0.32,
      metalness: 0.1,
      emissive: chevronStyle === 'redWhite' ? 0x3a1010 : 0x423600,
      emissiveIntensity: nightGlow ? 0.62 : 0.04,
    });
    reflectiveMaterials.push(frontMat);

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.72, 0.034),
      [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, frontMat, darkMetalMat]
    );
    board.position.set(0, 1.26, 0.018);
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);
  } else if (variant === 'paceNoteSign') {
    // Concrete collar + tubular galvanized pole + extruded triangular warning sign + orange SS tag
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.14, 10), concreteMat);
    collar.position.set(0, 0.07, 0);
    collar.receiveShadow = true;
    group.add(collar);

    const poleH = 2.08;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, poleH, 10), steelMat);
    pole.position.set(0, poleH * 0.5, -0.04);
    pole.castShadow = true;
    group.add(pole);

    // Clamp brackets
    for (const cy of [1.65, 1.98]) {
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.08), darkMetalMat);
      clamp.position.set(0, cy, -0.02);
      group.add(clamp);
    }

    const iconTex = createPaceNoteIconTexture(paceIcon);
    const triFrontMat = new THREE.MeshStandardMaterial({
      map: iconTex,
      roughness: 0.32,
      metalness: 0.08,
      emissive: 0x2a2418,
      emissiveIntensity: nightGlow ? 0.55 : 0.04,
    });
    reflectiveMaterials.push(triFrontMat);

    const triGeo = buildTriangleSignGeometry(0.96, 0.03);
    const triSign = new THREE.Mesh(triGeo, [triFrontMat, darkMetalMat]);
    triSign.position.set(0, 1.88, 0.015);
    triSign.castShadow = true;
    group.add(triSign);

    // Small orange rally stage plate below triangle
    const tagMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      roughness: 0.42,
      emissive: 0x451a03,
      emissiveIntensity: nightGlow ? 0.4 : 0.02,
    });
    reflectiveMaterials.push(tagMat);
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.024), tagMat);
    tag.position.set(0, 1.28, 0.012);
    tag.castShadow = true;
    group.add(tag);
  } else if (variant === 'distanceBoard') {
    // Breakaway FIA A-frame braking marker board (0.76m x 1.02m)
    const distTex = createDistanceBoardTexture(distance);
    const frontMat = new THREE.MeshStandardMaterial({
      map: distTex,
      roughness: 0.35,
      metalness: 0.05,
      emissive: 0x1e293b,
      emissiveIntensity: nightGlow ? 0.55 : 0.04,
    });
    reflectiveMaterials.push(frontMat);

    // Slightly tilted front board + rear hinged support legs
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.02, 0.05),
      [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, frontMat, darkMetalMat]
    );
    board.position.set(0, 0.56, 0.10);
    board.rotation.x = -0.10;
    board.castShadow = true;
    board.receiveShadow = true;
    group.add(board);

    // Rear A-frame aluminum struts
    const strutGeo = new THREE.BoxGeometry(0.04, 1.02, 0.04);
    for (const sx of [-0.30, 0.30]) {
      const strut = new THREE.Mesh(strutGeo, steelMat);
      strut.position.set(sx, 0.50, -0.14);
      strut.rotation.x = 0.24;
      strut.castShadow = true;
      group.add(strut);
    }

    // Crossbar & weighted sandbag at base
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.036, 0.036), darkMetalMat);
    crossbar.position.set(0, 0.28, -0.18);
    group.add(crossbar);

    const sandbag = new THREE.Mesh(
      new THREE.BoxGeometry(0.52, 0.11, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92 })
    );
    sandbag.position.set(0, 0.055, -0.12);
    sandbag.castShadow = true;
    group.add(sandbag);
  } else if (variant === 'stageMarkerPost') {
    // Official Marshal / Radio point post + amber strobe beacon + red fire-extinguisher safety box
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.44), concreteMat);
    base.position.set(0, 0.07, 0);
    base.receiveShadow = true;
    group.add(base);

    const poleH = 2.28;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, poleH, 10), steelMat);
    pole.position.set(0, poleH * 0.5, 0);
    pole.castShadow = true;
    group.add(pole);

    // Marshal Radio Point yellow plate
    const marshalTex = createMarshalSignTexture('SS-04');
    const plateFrontMat = new THREE.MeshStandardMaterial({
      map: marshalTex,
      roughness: 0.32,
      metalness: 0.1,
      emissive: 0x423500,
      emissiveIntensity: nightGlow ? 0.55 : 0.04,
    });
    reflectiveMaterials.push(plateFrontMat);

    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.74, 0.035),
      [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, plateFrontMat, darkMetalMat]
    );
    plate.position.set(0, 1.72, 0.048);
    plate.castShadow = true;
    group.add(plate);

    // Top amber LED safety strobe beacon
    const beaconBase = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.07, 12), darkMetalMat);
    beaconBase.position.set(0, poleH + 0.035, 0);
    group.add(beaconBase);

    beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xff9800,
      emissiveIntensity: nightGlow ? 2.4 : 0.85,
      roughness: 0.18,
    });
    const beaconDome = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.15, 12), beaconMat);
    beaconDome.position.set(0, poleH + 0.14, 0);
    group.add(beaconDome);

    // Red FIA fire-extinguisher / radio emergency box clipped to lower pole
    const fireBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.44, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.15 })
    );
    fireBox.position.set(0.18, 0.78, 0.02);
    fireBox.castShadow = true;
    group.add(fireBox);
  }

  group.userData = {
    modelId: 'RallySignSet',
    variant,
    beaconMat,
    setNightGlow(enabled) {
      for (const rm of reflectiveMaterials) {
        rm.emissiveIntensity = enabled ? 0.58 : 0.04;
      }
    },
  };

  return group;
}

/**
 * Animates blinking amber safety strobe on Marshal posts.
 */
export function updateRallySignBeacon(obj, time) {
  if (!obj) return;
  obj.traverse((child) => {
    if (child.userData && child.userData.beaconMat) {
      const pulse = Math.sin(time * 7.5) > 0.15 ? 2.8 : 0.22;
      child.userData.beaconMat.emissiveIntensity = pulse;
    }
  });
}
