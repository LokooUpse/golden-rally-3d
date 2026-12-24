/**
 * GarageRoomShell.js — Model #30 (Garage Showroom #2 of 5) [v2 Cutaway-Clean Fix]
 * Full motorsport showroom & rally service hangar interior shell:
 *   - Glossy epoxy concrete floor with painted pit-bay safety zone markings
 *   - Corrugated steel walls, concrete wainscot, structural steel H-columns
 *   - Rear roll-up bay door with frosted transom window & overhead motor drum
 *   - Inward-facing (FrontSide) clerestory windows & LED accent wall strips so exterior
 *     orbit cameras never see floating dark window backs or foreground bars!
 *   - Overhead roof steel rafters + suspended automotive studio LED softbox light rig
 *
 * Canonical scale: 1 unit = 1 meter, interior 18m x 18m x 6.8m, floor at y = 0.
 */

import * as THREE from 'three';
import {
  createGarageFloorTextures,
  createCorrugatedWallTexture,
} from '../textures/tex_garage_and_vfx.js';

export const GARAGE_SHELL_VARIANTS = [
  'neonStudioHangar',
  'rallyServiceBay',
];

function createRollupDoorTexture() {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, w, h);

  const slatH = 24;
  for (let y = 0; y < h; y += slatH) {
    const g = ctx.createLinearGradient(0, y, 0, y + slatH);
    g.addColorStop(0.0, '#1e293b');
    g.addColorStop(0.25, '#475569');
    g.addColorStop(0.65, '#3b485b');
    g.addColorStop(1.0, '#172030');
    ctx.fillStyle = g;
    ctx.fillRect(0, y, w, slatH);
  }

  ctx.fillStyle = '#7dd3fc';
  for (let i = 0; i < 4; i++) {
    const wx = 38 + i * 116;
    ctx.fillRect(wx, 118, 92, 46);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 6;
    ctx.strokeRect(wx, 118, 92, 46);
  }

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, h - 28, w, 28);
  ctx.fillStyle = '#111827';
  for (let x = -28; x < w + 28; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 22, h);
    ctx.lineTo(x + 38, h - 28);
    ctx.lineTo(x + 16, h - 28);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBayFloorOverlayTexture(accentCss = '#00e5ff') {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, s, s);

  ctx.strokeStyle = accentCss;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 10;
  ctx.setLineDash([42, 24]);
  ctx.strokeRect(110, 110, s - 220, s - 220);
  ctx.setLineDash([]);

  ctx.lineWidth = 18;
  ctx.globalAlpha = 0.85;
  const corners = [
    [110, 110, 1, 1],
    [s - 110, 110, -1, 1],
    [110, s - 110, 1, -1],
    [s - 110, s - 110, -1, -1],
  ];
  for (const [x, y, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + dx * 85, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + dy * 85);
    ctx.stroke();
  }

  // Cleanly padded stenciled bay text so it never clips
  ctx.fillStyle = '#cbd5e1';
  ctx.globalAlpha = 0.48;
  ctx.font = '900 italic 44px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEON RALLY · SERVICE BAY 01', s * 0.5, s - 56);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural framed clerestory industrial window texture (used on inward-facing FrontSide planes
 * so they vanish seamlessly with their wall when viewed from outside!).
 */
function createClerestoryWindowTexture(isService = false) {
  const w = 512;
  const h = 160;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Dark steel perimeter frame
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, w, h);

  // 3 frosted glass panes
  const pad = 12;
  const paneW = (w - pad * 4) / 3;
  const paneH = h - pad * 2;
  const grad = ctx.createLinearGradient(0, pad, 0, h - pad);
  if (isService) {
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(1, '#bae6fd');
  } else {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#0c4a6e');
  }
  ctx.fillStyle = grad;
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(pad + i * (paneW + pad), pad, paneW, paneH);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGarageRoomShell(options = {}) {
  const {
    variant = 'neonStudioHangar',
    width = 18,
    depth = 18,
    height = 6.8,
    accentHex = 0x00e5ff,
  } = options;

  const group = new THREE.Group();
  group.name = `GarageRoomShell_${variant}`;

  const isService = variant === 'rallyServiceBay';
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const accentCss = '#' + new THREE.Color(accentHex).getHexString();

  const floorTex = createGarageFloorTextures(isService ? 6008 : 6001);
  floorTex.map.repeat.set(6, 6);
  floorTex.roughnessMap.repeat.set(6, 6);

  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTex.map,
    roughnessMap: floorTex.roughnessMap,
    color: isService ? 0xb4bec8 : 0xffffff,
    roughness: isService ? 0.48 : 0.32,
    metalness: isService ? 0.12 : 0.24,
  });

  const wallTex = createCorrugatedWallTexture();
  wallTex.repeat.set(5, 2);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    color: isService ? 0xcad2dc : 0x7b8799,
    roughness: 0.62,
    metalness: 0.35,
  });

  const wainscotMat = new THREE.MeshStandardMaterial({
    color: isService ? 0x9ca3af : 0x262f3e,
    roughness: 0.78,
    metalness: 0.12,
  });

  const steelColMat = new THREE.MeshStandardMaterial({
    color: isService ? 0xeab308 : 0x1e293b,
    metalness: 0.65,
    roughness: 0.38,
  });

  const ceilingMat = new THREE.MeshStandardMaterial({
    color: isService ? 0x334155 : 0x111827,
    roughness: 0.82,
    metalness: 0.25,
  });

  const ledAccentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 2.1,
    roughness: 0.18,
  });

  const softboxMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: isService ? 0xfff7ed : 0xe0f2fe,
    emissiveIntensity: 2.4,
    roughness: 0.15,
  });

  const winMat = new THREE.MeshStandardMaterial({
    map: createClerestoryWindowTexture(isService),
    emissive: isService ? 0xbae6fd : 0x0ea5e9,
    emissiveIntensity: isService ? 0.65 : 0.55,
    roughness: 0.25,
  });

  const doorFrameMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.45,
    metalness: 0.6,
  });

  // 1. Floor + Painted Pit-Bay Markings Overlay
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  group.add(floor);

  const bayOverlay = new THREE.Mesh(
    new THREE.PlaneGeometry(11.5, 11.5),
    new THREE.MeshBasicMaterial({
      map: createBayFloorOverlayTexture(isService ? '#facc15' : accentCss),
      transparent: true,
      depthWrite: false,
    })
  );
  bayOverlay.rotation.x = -Math.PI * 0.5;
  bayOverlay.position.y = 0.008;
  group.add(bayOverlay);

  // 2. Four Inward-Facing Walls (FrontSide) + Inward-Facing Wainscot, LED Trim & Clerestory Windows
  const wallSpecs = [
    { pos: [0, height * 0.5, -hd], rotY: 0, w: width, hasWindows: false },
    { pos: [0, height * 0.5, hd], rotY: Math.PI, w: width, hasWindows: false },
    { pos: [-hw, height * 0.5, 0], rotY: Math.PI * 0.5, w: depth, hasWindows: true },
    { pos: [hw, height * 0.5, 0], rotY: -Math.PI * 0.5, w: depth, hasWindows: true },
  ];

  for (const ws of wallSpecs) {
    const wMesh = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, height), wallMat);
    wMesh.position.set(...ws.pos);
    wMesh.rotation.y = ws.rotY;
    wMesh.receiveShadow = true;
    group.add(wMesh);

    const nx = Math.sin(ws.rotY);
    const nz = Math.cos(ws.rotY);

    // Lower concrete wainscot band (inward FrontSide plane)
    const wainscot = new THREE.Mesh(new THREE.PlaneGeometry(ws.w, 1.35), wainscotMat);
    wainscot.position.set(ws.pos[0] + nx * 0.03, 0.675, ws.pos[2] + nz * 0.03);
    wainscot.rotation.y = ws.rotY;
    wainscot.receiveShadow = true;
    group.add(wainscot);

    // Mid-wall LED trim strip (inward FrontSide plane — disappears cleanly with near wall!)
    const trim = new THREE.Mesh(new THREE.PlaneGeometry(ws.w - 0.5, 0.09), ledAccentMat);
    trim.position.set(ws.pos[0] + nx * 0.045, 1.39, ws.pos[2] + nz * 0.045);
    trim.rotation.y = ws.rotY;
    group.add(trim);

    // Clerestory windows on side walls (inward FrontSide planes — never block exterior cutaway view!)
    if (ws.hasWindows) {
      for (const offset of [-3.2, 3.2]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.32), winMat);
        win.position.set(
          ws.pos[0] + nx * 0.045,
          height - 1.55,
          ws.pos[2] + offset
        );
        win.rotation.y = ws.rotY;
        group.add(win);
      }
    }
  }

  // Ceiling plane (FrontSide facing downward)
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.y = height;
  group.add(ceiling);

  // 3. Structural Steel Columns along Left & Right Walls + Roof Rafters
  const colGeo = new THREE.BoxGeometry(0.36, height, 0.36);
  const rafterGeo = new THREE.BoxGeometry(width, 0.34, 0.24);
  for (const zp of [-hd + 0.3, -3.0, 3.0, hd - 0.3]) {
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(colGeo, steelColMat);
      col.position.set(side * (hw - 0.2), height * 0.5, zp);
      col.castShadow = true;
      col.receiveShadow = true;
      group.add(col);
    }
    const rafter = new THREE.Mesh(rafterGeo, steelColMat);
    rafter.position.set(0, height - 0.22, zp);
    group.add(rafter);
  }

  // 4. Rear Roll-Up Garage Bay Door on Back Wall (-Z)
  const doorW = 6.2;
  const doorH = 4.2;
  const doorMat = new THREE.MeshStandardMaterial({
    map: createRollupDoorTexture(),
    roughness: 0.46,
    metalness: 0.55,
  });

  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.14), doorMat);
  doorPanel.position.set(0, doorH * 0.5, -hd + 0.10);
  doorPanel.receiveShadow = true;
  group.add(doorPanel);

  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.26, doorH + 0.3, 0.28), doorFrameMat);
    jamb.position.set(side * (doorW * 0.5 + 0.13), (doorH + 0.3) * 0.5, -hd + 0.15);
    group.add(jamb);
  }
  const drum = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.6, 0.52, 0.46), doorFrameMat);
  drum.position.set(0, doorH + 0.28, -hd + 0.24);
  group.add(drum);

  // 5. Suspended Automotive Studio LED Softbox Light Rig above Center Turntable
  const rigY = height - 1.05;
  const rodGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.05, 6);
  for (const [sx, sz] of [[-2.4, -2.1], [2.4, -2.1], [-2.4, 2.1], [2.4, 2.1]]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.35), doorFrameMat);
    housing.position.set(sx, rigY, sz);
    group.add(housing);

    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(3.22, 0.04, 1.18), softboxMat);
    diffuser.position.set(sx, rigY - 0.08, sz);
    group.add(diffuser);

    for (const dx of [-1.4, 1.4]) {
      const rod = new THREE.Mesh(rodGeo, steelColMat);
      rod.position.set(sx + dx, rigY + 0.52, sz);
      group.add(rod);
    }
  }

  group.userData = {
    modelId: 'GarageRoomShell',
    variant,
    dimensions: { width, depth, height },
    ledAccentMat,
    setAccentColor(hex) {
      ledAccentMat.color.setHex(hex);
      ledAccentMat.emissive.setHex(hex);
    },
  };

  return group;
}
