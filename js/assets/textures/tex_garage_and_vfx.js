/**
 * tex_garage_and_vfx.js — 6th & Final Procedural Texture Generator
 * Shared PBR textures for the Garage Showroom (#29–#33) and in-game VFX particles:
 *   - createGarageFloorTextures()   — Dark polished epoxy concrete showroom floor (albedo + roughness)
 *   - createDiamondPlateTexture()   — Brushed aluminum tread/diamond-plate metal (albedo + roughness)
 *   - createCorrugatedWallTexture() — Industrial ribbed garage wall panels + hazard baseboard
 *   - createSoftParticleTexture()   — Soft radial smoke / dust / nitro-glow sprite for VFX
 */

import * as THREE from 'three';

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
 * Polished dark epoxy / showroom concrete floor with expansion joint grid & subtle sheen variation.
 */
export function createGarageFloorTextures(seed = 6001) {
  const s = 512;
  const rng = mulberry32(seed);

  // Albedo
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#242933';
  ctx.fillRect(0, 0, s, s);

  // Subtle concrete mottling
  for (let i = 0; i < 650; i++) {
    const x = rng() * s;
    const y = rng() * s;
    const r = 6 + rng() * 28;
    const v = 30 + Math.floor(rng() * 22);
    ctx.fillStyle = `rgba(${v},${v + 4},${v + 10},0.14)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expansion joint tile grid (2x2 tiles per texture repeat)
  ctx.strokeStyle = 'rgba(12, 15, 22, 0.72)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, s - 4, s - 4);
  ctx.beginPath();
  ctx.moveTo(s * 0.5, 0);
  ctx.lineTo(s * 0.5, s);
  ctx.moveTo(0, s * 0.5);
  ctx.lineTo(s, s * 0.5);
  ctx.stroke();

  // Subtle bevel highlight next to seams
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s * 0.5 + 3, 0);
  ctx.lineTo(s * 0.5 + 3, s);
  ctx.moveTo(0, s * 0.5 + 3);
  ctx.lineTo(s, s * 0.5 + 3);
  ctx.stroke();

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  // Roughness map (glossy epoxy center, rougher joints & tire scuffs)
  const rc = document.createElement('canvas');
  rc.width = s;
  rc.height = s;
  const rctx = rc.getContext('2d');
  rctx.fillStyle = '#4c4c4c'; // ~0.30 base roughness
  rctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 400; i++) {
    const v = 55 + Math.floor(rng() * 65);
    rctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    rctx.beginPath();
    rctx.arc(rng() * s, rng() * s, 8 + rng() * 34, 0, Math.PI * 2);
    rctx.fill();
  }
  rctx.strokeStyle = '#c8c8c8';
  rctx.lineWidth = 6;
  rctx.strokeRect(2, 2, s - 4, s - 4);
  rctx.beginPath();
  rctx.moveTo(s * 0.5, 0);
  rctx.lineTo(s * 0.5, s);
  rctx.moveTo(0, s * 0.5);
  rctx.lineTo(s, s * 0.5);
  rctx.stroke();

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

  return { map, roughnessMap };
}

/**
 * Brushed aluminum diamond/checker plate metal texture for ramps & turntable decks.
 */
export function createDiamondPlateTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#8b95a5';
  ctx.fillRect(0, 0, s, s);

  const step = 32;
  for (let y = 0; y < s; y += step) {
    for (let x = 0; x < s; x += step) {
      const alt = ((x / step) + (y / step)) % 2 === 0;
      ctx.save();
      ctx.translate(x + step * 0.5, y + step * 0.5);
      ctx.rotate(alt ? Math.PI * 0.25 : -Math.PI * 0.25);

      // Raised diamond lug highlight & shadow
      ctx.fillStyle = '#c4cdd9';
      ctx.fillRect(-9, -3, 18, 5);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-8, 2, 17, 2.5);
      ctx.restore();
    }
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

/**
 * Industrial corrugated metal garage wall panel texture.
 */
export function createCorrugatedWallTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#27303f';
  ctx.fillRect(0, 0, w, h);

  // Vertical ribbed metal flutes
  const ribW = 24;
  for (let x = 0; x < w; x += ribW) {
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0.0, '#1c2330');
    g.addColorStop(0.25, '#334155');
    g.addColorStop(0.55, '#3d4d63');
    g.addColorStop(0.85, '#252f3f');
    g.addColorStop(1.0, '#1c2330');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, ribW, h);
  }

  // Horizontal panel seam
  ctx.fillStyle = 'rgba(10, 14, 22, 0.65)';
  ctx.fillRect(0, h * 0.5 - 2, w, 4);

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/**
 * Soft radial particle sprite texture for tire smoke, gravel dust, and nitro glow.
 */
export function createSoftParticleTexture() {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(s * 0.5, s * 0.5, 4, s * 0.5, s * 0.5, s * 0.5);
  g.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.68)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.18)');
  g.addColorStop(1.0, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
