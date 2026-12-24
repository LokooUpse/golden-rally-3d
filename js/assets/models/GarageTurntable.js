/**
 * GarageTurntable.js — Model #29 (Garage Showroom #1 of 5)
 * Hero car showroom rotating display turntable with 3 modular themes:
 *   1. 'neonShowroom'  — Sleek dark carbon/brushed deck, 360° LED halo, 4 studio uplights & drive-on ramp
 *   2. 'proMotorsport' — Heavy-duty FIA pit-box diamond-plate turntable with hazard rim & wheel scales
 *   3. 'cyberCarbon'   — Octagonal-bevel dark showroom plinth with glowing radial light spokes & floating halo
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, turntable outer radius ~3.2m,
 * car mounting deck surface at y = 0.24m (`userData.deckHeight = 0.24`).
 */

import * as THREE from 'three';
import { createDiamondPlateTexture } from '../textures/tex_garage_and_vfx.js';

export const GARAGE_TURNTABLE_VARIANTS = [
  'neonShowroom',
  'proMotorsport',
  'cyberCarbon',
];

export const TURNTABLE_ACCENTS = [
  { id: 'cyan', label: 'Циан', hex: 0x00e5ff },
  { id: 'magenta', label: 'Маджента', hex: 0xff2e88 },
  { id: 'amber', label: 'Янтарь', hex: 0xf59e0b },
  { id: 'emerald', label: 'Неон-грин', hex: 0x10b981 },
];

/**
 * Procedural top-deck showroom texture with radial brushed metal rings,
 * degree ticks, and subtle tire-placement guide chevrons.
 */
export function createTurntableDeckTexture(style = 'neonShowroom', accentHex = '#00e5ff') {
  const s = 1024;
  const cx = s * 0.5;
  const cy = s * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d');

  // Radial brushed metallic base
  const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, s * 0.5);
  if (style === 'proMotorsport') {
    bg.addColorStop(0.0, '#3a4250');
    bg.addColorStop(0.75, '#2b323e');
    bg.addColorStop(1.0, '#1e242e');
  } else {
    bg.addColorStop(0.0, '#222a38');
    bg.addColorStop(0.68, '#171d28');
    bg.addColorStop(1.0, '#0f141d');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, s, s);

  // Subtle concentric lathe-turned metal circles
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let r = 60; r < s * 0.48; r += 18) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree tick marks around outer perimeter
  const outerR = s * 0.455;
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const major = deg % 30 === 0;
    const len = major ? 26 : 12;
    ctx.strokeStyle = major ? accentHex : 'rgba(203,213,225,0.35)';
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (outerR - len), cy + Math.sin(rad) * (outerR - len));
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.stroke();
  }

  // Wheel track guide lanes (2 parallel strips for car alignment)
  ctx.strokeStyle = style === 'proMotorsport' ? '#facc15' : accentHex;
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.72;
  for (const dx of [-165, 165]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx, cy - 260);
    ctx.lineTo(cx + dx, cy + 260);
    ctx.stroke();
  }

  // Center cross-hair ring
  ctx.beginPath();
  ctx.arc(cx, cy, 84, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  // Outer hazard ring for proMotorsport
  if (style === 'proMotorsport') {
    ctx.save();
    ctx.lineWidth = 26;
    for (let i = 0; i < 36; i++) {
      const a0 = (i / 36) * Math.PI * 2;
      const a1 = ((i + 1) / 36) * Math.PI * 2;
      ctx.strokeStyle = i % 2 === 0 ? '#facc15' : '#111827';
      ctx.beginPath();
      ctx.arc(cx, cy, s * 0.482, a0, a1);
      ctx.stroke();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates a GarageTurntable THREE.Group.
 * @param {Object} options
 * @param {'neonShowroom'|'proMotorsport'|'cyberCarbon'} [options.variant='neonShowroom']
 * @param {number} [options.accentHex=0x00e5ff]
 */
export function createGarageTurntable(options = {}) {
  const {
    variant = 'neonShowroom',
    accentHex = 0x00e5ff,
  } = options;

  const group = new THREE.Group();
  group.name = `GarageTurntable_${variant}`;

  const deckHeight = 0.24;
  const deckRadius = 2.95;
  const outerRadius = 3.35;
  const accentCss = '#' + new THREE.Color(accentHex).getHexString();

  const darkFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e2532,
    metalness: 0.72,
    roughness: 0.36,
  });
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.82,
    roughness: 0.28,
  });
  const diamondMat = new THREE.MeshStandardMaterial({
    map: createDiamondPlateTexture(),
    metalness: 0.75,
    roughness: 0.38,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.2,
    roughness: 0.18,
  });
  const uplightLensMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.9,
    roughness: 0.15,
  });

  // 1. Stationary outer beveled plinth / skirt
  const skirtSegs = variant === 'cyberCarbon' ? 8 : 48;
  const outerSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(outerRadius - 0.14, outerRadius + 0.08, deckHeight - 0.02, skirtSegs),
    darkFrameMat
  );
  outerSkirt.position.y = (deckHeight - 0.02) * 0.5;
  outerSkirt.castShadow = true;
  outerSkirt.receiveShadow = true;
  group.add(outerSkirt);

  // Recessed glowing LED perimeter halo between outer skirt and rotating deck
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(deckRadius + 0.06, 0.036, 10, skirtSegs),
    ledMat
  );
  haloRing.rotation.x = Math.PI * 0.5;
  haloRing.position.y = deckHeight - 0.01;
  group.add(haloRing);

  // Secondary subtle underglow ring near floor
  const floorHalo = new THREE.Mesh(
    new THREE.TorusGeometry(outerRadius + 0.02, 0.024, 8, skirtSegs),
    ledMat
  );
  floorHalo.rotation.x = Math.PI * 0.5;
  floorHalo.position.y = 0.025;
  group.add(floorHalo);

  // 2. Rotatable inner deck assembly (cars attach cleanly to this group!)
  const rotatableDeck = new THREE.Group();
  rotatableDeck.name = 'TurntableDeck';
  group.add(rotatableDeck);

  const deckTex = createTurntableDeckTexture(variant, accentCss);
  const deckTopMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    metalness: variant === 'proMotorsport' ? 0.55 : 0.42,
    roughness: variant === 'proMotorsport' ? 0.42 : 0.28,
  });

  const deckDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(deckRadius, deckRadius, deckHeight, 48),
    [brushedSteelMat, deckTopMat, darkFrameMat]
  );
  deckDisc.position.y = deckHeight * 0.5;
  deckDisc.receiveShadow = true;
  rotatableDeck.add(deckDisc);

  // Variant-specific architectural details
  if (variant === 'neonShowroom') {
    // 4 low-profile studio floor uplight housings around stationary perimeter
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
      const ux = Math.cos(ang) * (outerRadius + 0.22);
      const uz = Math.sin(ang) * (outerRadius + 0.22);

      const pod = new THREE.Group();
      pod.position.set(ux, 0, uz);
      pod.lookAt(0, 0.5, 0);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.28), darkFrameMat);
      base.position.set(0, 0.06, 0);
      base.castShadow = true;
      pod.add(base);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.04, 0.14), uplightLensMat);
      lens.position.set(0, 0.125, 0.04);
      lens.rotation.x = -0.35;
      pod.add(lens);

      group.add(pod);
    }

    // Low-profile aluminum drive-on ramp at +Z
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.95), diamondMat);
    ramp.position.set(0, 0.08, outerRadius + 0.36);
    ramp.rotation.x = 0.22;
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    group.add(ramp);
  } else if (variant === 'proMotorsport') {
    // 4 recessed aluminum wheel-alignment weigh scales on rotating deck
    const scaleGeo = new THREE.BoxGeometry(0.56, 0.032, 0.78);
    for (const sx of [-0.92, 0.92]) {
      for (const sz of [-1.32, 1.32]) {
        const plate = new THREE.Mesh(scaleGeo, diamondMat);
        plate.position.set(sx, deckHeight + 0.016, sz);
        plate.receiveShadow = true;
        rotatableDeck.add(plate);
      }
    }

    // Dual diamond-plate drive-on ramps (+Z and -Z)
    for (const side of [-1, 1]) {
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.15, 1.05), diamondMat);
      ramp.position.set(0, 0.08, side * (outerRadius + 0.42));
      ramp.rotation.x = side * 0.21;
      ramp.castShadow = true;
      ramp.receiveShadow = true;
      group.add(ramp);
    }

    // 4 yellow hydraulic lock clamps around stationary rim
    const clampMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) * 0.5 + Math.PI * 0.25;
      const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.24), clampMat);
      clamp.position.set(Math.cos(ang) * (outerRadius + 0.04), 0.12, Math.sin(ang) * (outerRadius + 0.04));
      clamp.rotation.y = -ang;
      group.add(clamp);
    }
  } else if (variant === 'cyberCarbon') {
    // 8 radial glowing LED spokes inset into the rotating deck
    const spokeGeo = new THREE.BoxGeometry(0.055, 0.012, deckRadius - 0.85);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, ledMat);
      const midR = 0.65 + (deckRadius - 0.85) * 0.5;
      spoke.position.set(Math.sin(ang) * midR, deckHeight + 0.006, Math.cos(ang) * midR);
      spoke.rotation.y = ang;
      rotatableDeck.add(spoke);
    }

    // 8 metallic corner stanchion fins around octagonal perimeter
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.30, 0.34), brushedSteelMat);
      fin.position.set(Math.sin(ang) * (outerRadius + 0.02), 0.15, Math.cos(ang) * (outerRadius + 0.02));
      fin.rotation.y = ang;
      fin.castShadow = true;
      group.add(fin);
    }
  }

  group.userData = {
    modelId: 'GarageTurntable',
    variant,
    deckHeight,
    rotatableDeck,
    ledMat,
    setAccentColor(hex) {
      ledMat.color.setHex(hex);
      ledMat.emissive.setHex(hex);
    },
    update(dt, spinSpeed = 0.32, elapsedTime = 0) {
      rotatableDeck.rotation.y += dt * spinSpeed;
      // Subtle breathing pulse on LED halo
      ledMat.emissiveIntensity = 1.9 + Math.sin(elapsedTime * 2.2) * 0.35;
    },
  };

  return group;
}
