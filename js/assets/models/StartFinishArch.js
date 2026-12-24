/**
 * StartFinishArch.js — Model #25 (Track Props & Spectators #2 of 5)
 * Rally Start / Finish / Checkpoint overhead arches spanning the track:
 *   1. 'trussStartGantry'      — Pro aluminum space-frame truss gantry, 5-pod FIA countdown lights, floodlights & START board
 *   2. 'finishCheckeredGantry' — Checkered FIA FINISH gantry with top flutter flags, neon edge strips & timing photo-cells
 *   3. 'inflatableRallyArch'   — Segmented motorsport inflatable vinyl arch with anchor ballast & guy-lines
 *   4. 'checkpointPortal'      — Sleek cantilevered carbon-steel SPLIT / CHECKPOINT timing portal with LED light bar
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, road runs along Z (-Z forward),
 * arch spans across X (-spanWidth/2 .. +spanWidth/2) with clear overhead height >= 4.6m.
 */

import * as THREE from 'three';

export const START_FINISH_ARCH_VARIANTS = [
  'trussStartGantry',
  'finishCheckeredGantry',
  'inflatableRallyArch',
  'checkpointPortal',
];

/**
 * Procedural header banner texture for START / FINISH / CHECKPOINT / INFLATABLE.
 */
export function createArchBannerTexture(mode = 'start') {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (mode === 'finish') {
    // Checkered dark motorsport header
    const sq = 32;
    for (let y = 0; y < h; y += sq) {
      for (let x = 0; x < w; x += sq) {
        const even = ((x / sq) + (y / sq)) % 2 === 0;
        ctx.fillStyle = even ? '#f8fafc' : '#0f172a';
        ctx.fillRect(x, y, sq, sq);
      }
    }
    // Center dark badge
    ctx.fillStyle = 'rgba(11, 18, 34, 0.94)';
    ctx.fillRect(150, 26, w - 300, h - 52);
    ctx.strokeStyle = '#ff2e88';
    ctx.lineWidth = 8;
    ctx.strokeRect(154, 30, w - 308, h - 60);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 italic 114px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('FINISH', w * 0.5, h * 0.46);

    ctx.fillStyle = '#00e5ff';
    ctx.font = '700 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText('NEON RALLY · STAGE COMPLETE', w * 0.5, h * 0.77);
  } else if (mode === 'checkpoint') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#071526');
    grad.addColorStop(1, '#0c243c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Side cyan chevrons
    ctx.fillStyle = '#00e5ff';
    for (let i = 0; i < 3; i++) {
      const ox = 24 + i * 34;
      ctx.beginPath();
      ctx.moveTo(ox, h); ctx.lineTo(ox + 20, h); ctx.lineTo(ox + 64, 0); ctx.lineTo(ox + 44, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillRect(0, 0, w, 12);
    ctx.fillRect(0, h - 12, w, 12);

    ctx.fillStyle = '#e0f2fe';
    ctx.font = '900 italic 92px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CHECKPOINT', w * 0.52, h * 0.46);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SECTOR SPLIT TIMING', w * 0.52, h * 0.78);
  } else if (mode === 'inflatable') {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.2, '#1e293b');
    grad.addColorStop(0.5, '#0c4a6e');
    grad.addColorStop(0.8, '#1e293b');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#ff2e88';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(0, h - 24, w, 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 italic 112px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEON RALLY', w * 0.5, h * 0.48);

    ctx.fillStyle = '#facc15';
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText('OFFICIAL STAGE GATE', w * 0.5, h * 0.79);
  } else {
    // 'start'
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0b1224');
    grad.addColorStop(0.5, '#172544');
    grad.addColorStop(1, '#0b1224');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Racing accent bars
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillStyle = '#ff2e88';
    ctx.fillRect(0, h - 14, w, 14);

    // Left & right slanted stripes
    ctx.fillStyle = '#ff2e88';
    for (let i = 0; i < 2; i++) {
      const ox = 26 + i * 38;
      ctx.beginPath();
      ctx.moveTo(ox, h); ctx.lineTo(ox + 24, h); ctx.lineTo(ox + 76, 0); ctx.lineTo(ox + 52, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#00e5ff';
    for (let i = 0; i < 2; i++) {
      const ox = w - 108 + i * 38;
      ctx.beginPath();
      ctx.moveTo(ox, h); ctx.lineTo(ox + 24, h); ctx.lineTo(ox + 76, 0); ctx.lineTo(ox + 52, 0);
      ctx.closePath(); ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 italic 108px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NEON RALLY', w * 0.5, h * 0.44);

    ctx.fillStyle = '#00e5ff';
    ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText('START · SPECIAL STAGE', w * 0.5, h * 0.78);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural checkered flag texture for finish arch roof pennants.
 */
function createCheckeredFlagTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 160; y += sq) {
    for (let x = 0; x < 256; x += sq) {
      ctx.fillStyle = ((x / sq) + (y / sq)) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x, y, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds an aluminum space-frame box truss column or beam.
 */
function buildTrussSection(length, width, depth, bays, axis, mat) {
  const g = new THREE.Group();
  const tubeR = 0.036;
  const braceR = 0.022;
  const hw = width * 0.5;
  const hd = depth * 0.5;

  // 4 main longitudinal chords
  const chordGeo = new THREE.CylinderGeometry(tubeR, tubeR, length, 8);
  const corners = [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ];

  for (const [c1, c2] of corners) {
    const chord = new THREE.Mesh(chordGeo, mat);
    if (axis === 'Y') {
      chord.position.set(c1, length * 0.5, c2);
    } else {
      chord.rotation.z = Math.PI * 0.5;
      chord.position.set(0, c1, c2);
    }
    chord.castShadow = true;
    g.add(chord);
  }

  // Bay rings + diagonal cross-braces
  const bayLen = length / bays;
  const ringBarW = new THREE.CylinderGeometry(braceR, braceR, width, 6);
  ringBarW.rotateZ(Math.PI * 0.5);
  const ringBarD = new THREE.CylinderGeometry(braceR, braceR, depth, 6);
  ringBarD.rotateX(Math.PI * 0.5);

  const diagLenW = Math.hypot(width, bayLen);
  const diagGeoW = new THREE.CylinderGeometry(braceR * 0.85, braceR * 0.85, diagLenW, 6);
  const diagAngleW = Math.atan2(width, bayLen);

  for (let i = 0; i <= bays; i++) {
    const pos = axis === 'Y' ? i * bayLen : -length * 0.5 + i * bayLen;
    if (axis === 'Y') {
      for (const z of [-hd, hd]) {
        const b = new THREE.Mesh(ringBarW, mat);
        b.position.set(0, pos, z);
        g.add(b);
      }
      for (const x of [-hw, hw]) {
        const b = new THREE.Mesh(ringBarD, mat);
        b.position.set(x, pos, 0);
        g.add(b);
      }
      if (i < bays) {
        const midY = pos + bayLen * 0.5;
        const sign = i % 2 === 0 ? 1 : -1;
        for (const z of [-hd, hd]) {
          const d = new THREE.Mesh(diagGeoW, mat);
          d.position.set(0, midY, z);
          d.rotation.z = sign * diagAngleW;
          g.add(d);
        }
      }
    } else {
      // Horizontal along X
      for (const z of [-hd, hd]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(braceR, braceR, width, 6), mat);
        b.position.set(pos, 0, z);
        g.add(b);
      }
      for (const y of [-hw, hw]) {
        const b = new THREE.Mesh(ringBarD, mat);
        b.position.set(pos, y, 0);
        g.add(b);
      }
      if (i < bays) {
        const midX = pos + bayLen * 0.5;
        const sign = i % 2 === 0 ? 1 : -1;
        for (const z of [-hd, hd]) {
          const d = new THREE.Mesh(diagGeoW, mat);
          d.position.set(midX, 0, z);
          d.rotation.z = Math.PI * 0.5 + sign * diagAngleW;
          g.add(d);
        }
      }
    }
  }
  return g;
}

/**
 * Builds the 5-pod FIA countdown starting light gantry.
 * Returns { group, pods: [{ redMat, greenMat }] }
 */
function buildStartLightsRack(darkMetalMat) {
  const g = new THREE.Group();
  const pods = [];

  // Horizontal carrier bar
  const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 0.12), darkMetalMat);
  bar.position.set(0, 0.24, 0);
  g.add(bar);

  const housingGeo = new THREE.BoxGeometry(0.46, 0.62, 0.22);
  const visorGeo = new THREE.BoxGeometry(0.44, 0.03, 0.14);
  const lensGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 16);
  lensGeo.rotateX(Math.PI * 0.5);

  for (let i = 0; i < 5; i++) {
    const px = -1.52 + i * 0.76;
    const pod = new THREE.Group();
    pod.position.set(px, 0, 0);

    const box = new THREE.Mesh(housingGeo, darkMetalMat);
    box.castShadow = true;
    pod.add(box);

    // Visor hoods above each lens
    for (const vy of [0.22, -0.02]) {
      const visor = new THREE.Mesh(visorGeo, darkMetalMat);
      visor.position.set(0, vy, 0.15);
      pod.add(visor);
    }

    const redMat = new THREE.MeshStandardMaterial({
      color: 0x3b0a0a,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.08,
      roughness: 0.22,
    });
    const greenMat = new THREE.MeshStandardMaterial({
      color: 0x072e18,
      emissive: 0x10ff6a,
      emissiveIntensity: 0.05,
      roughness: 0.22,
    });

    const topLens = new THREE.Mesh(lensGeo, redMat);
    topLens.position.set(0, 0.13, 0.115);
    pod.add(topLens);

    const botLens = new THREE.Mesh(lensGeo, greenMat);
    botLens.position.set(0, -0.13, 0.115);
    pod.add(botLens);

    g.add(pod);
    pods.push({ redMat, greenMat });
  }

  return { group: g, pods };
}

/**
 * Creates a StartFinishArch THREE.Group.
 * @param {Object} options
 * @param {'trussStartGantry'|'finishCheckeredGantry'|'inflatableRallyArch'|'checkpointPortal'} [options.variant='trussStartGantry']
 * @param {number} [options.spanWidth=10.6]
 * @param {number} [options.clearHeight=4.7]
 * @param {boolean} [options.nightGlow=false]
 */
export function createStartFinishArch(options = {}) {
  const {
    variant = 'trussStartGantry',
    spanWidth = 10.6,
    clearHeight = 4.7,
    nightGlow = false,
  } = options;

  const group = new THREE.Group();
  group.name = `StartFinishArch_${variant}`;

  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.78,
    roughness: 0.30,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.65,
    roughness: 0.42,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.90,
    metalness: 0.05,
  });
  const padRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.55,
  });
  const cyanNeonMat = new THREE.MeshStandardMaterial({
    color: 0x00e5ff,
    emissive: 0x00e5ff,
    emissiveIntensity: nightGlow ? 2.4 : 0.45,
    roughness: 0.2,
  });
  const magentaNeonMat = new THREE.MeshStandardMaterial({
    color: 0xff2e88,
    emissive: 0xff2e88,
    emissiveIntensity: nightGlow ? 2.2 : 0.4,
    roughness: 0.2,
  });
  const floodLensMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: nightGlow ? 2.6 : 0.35,
    roughness: 0.15,
  });

  const halfSpan = spanWidth * 0.5;
  const neonMaterials = [cyanNeonMat, magentaNeonMat, floodLensMat];
  let lightPods = [];
  const animatedFlags = [];

  if (variant === 'trussStartGantry' || variant === 'finishCheckeredGantry') {
    const isFinish = variant === 'finishCheckeredGantry';
    const towerH = clearHeight + 1.15;
    const trussW = 0.62;

    // Left & right truss towers + concrete ballast + safety foam pads
    for (const side of [-1, 1]) {
      const tx = side * halfSpan;

      const ballast = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.52, 1.15), concreteMat);
      ballast.position.set(tx, 0.26, 0);
      ballast.castShadow = true;
      ballast.receiveShadow = true;
      group.add(ballast);

      const foamPad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.35, 0.84), padRedMat);
      foamPad.position.set(tx, 1.18, 0);
      foamPad.castShadow = true;
      group.add(foamPad);

      const tower = buildTrussSection(towerH, trussW, trussW, 7, 'Y', aluMat);
      tower.position.set(tx, 0.5, 0);
      group.add(tower);

      // Vertical neon strip on inner road-facing side of each tower
      const vNeon = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, clearHeight - 0.8, 0.06),
        isFinish ? magentaNeonMat : cyanNeonMat
      );
      vNeon.position.set(tx - side * (trussW * 0.5 + 0.04), clearHeight * 0.5 + 0.4, 0.26);
      group.add(vNeon);
    }

    // Overhead bridge box truss
    const bridgeY = clearHeight + 0.65;
    const bridge = buildTrussSection(spanWidth + trussW, 0.68, trussW, 12, 'X', aluMat);
    bridge.position.set(0, bridgeY, 0);
    group.add(bridge);

    // Main double-sided overhead banner fascia
    const bannerTex = createArchBannerTexture(isFinish ? 'finish' : 'start');
    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.36,
      metalness: 0.1,
      emissive: 0x0b1a2e,
      emissiveIntensity: nightGlow ? 0.35 : 0.04,
    });
    const fasciaW = spanWidth - 0.5;
    const fasciaH = 1.48;
    const fasciaY = clearHeight + 0.72;

    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(fasciaW, fasciaH, 0.12),
      [darkMetalMat, darkMetalMat, darkMetalMat, darkMetalMat, bannerMat, bannerMat]
    );
    fascia.position.set(0, fasciaY, trussW * 0.5 + 0.08);
    fascia.castShadow = true;
    group.add(fascia);

    // Back fascia so it reads cleanly from behind too
    const backFascia = fascia.clone();
    backFascia.position.set(0, fasciaY, -(trussW * 0.5 + 0.08));
    group.add(backFascia);

    // Horizontal top & bottom neon trim bars
    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(fasciaW + 0.1, 0.06, 0.06), cyanNeonMat);
    topTrim.position.set(0, fasciaY + fasciaH * 0.5 + 0.04, trussW * 0.5 + 0.14);
    group.add(topTrim);
    const botTrim = new THREE.Mesh(new THREE.BoxGeometry(fasciaW + 0.1, 0.06, 0.06), magentaNeonMat);
    botTrim.position.set(0, fasciaY - fasciaH * 0.5 - 0.04, trussW * 0.5 + 0.14);
    group.add(botTrim);

    // Roof stadium floodlight pods
    for (const fx of [-3.2, 0, 3.2]) {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.32, 0.12), darkMetalMat);
      mount.position.set(fx, fasciaY + fasciaH * 0.5 + 0.18, 0.15);
      group.add(mount);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.24), darkMetalMat);
      housing.position.set(fx, fasciaY + fasciaH * 0.5 + 0.36, 0.22);
      housing.rotation.x = 0.35;
      group.add(housing);

      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.04), floodLensMat);
      lens.position.set(fx, fasciaY + fasciaH * 0.5 + 0.34, 0.34);
      lens.rotation.x = 0.35;
      group.add(lens);
    }

    if (!isFinish) {
      // 5-pod FIA countdown starting lights suspended cleanly below the header
      const { group: lightsRack, pods } = buildStartLightsRack(darkMetalMat);
      lightsRack.position.set(0, clearHeight - 0.26, trussW * 0.5 + 0.18);
      group.add(lightsRack);
      lightPods = pods;
    } else {
      // Finish variant: checkered roof pennants + roadside timing photocells
      const flagTex = createCheckeredFlagTexture();
      const flagMat = new THREE.MeshStandardMaterial({
        map: flagTex,
        side: THREE.DoubleSide,
        roughness: 0.6,
      });
      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.75, 8), aluMat);
        pole.position.set(side * (halfSpan - 0.1), fasciaY + fasciaH * 0.5 + 0.85, 0);
        group.add(pole);

        const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.72, 6, 2), flagMat);
        flag.position.set(side * (halfSpan - 0.1) + 0.58, fasciaY + fasciaH * 0.5 + 1.32, 0);
        group.add(flag);
        animatedFlags.push(flag);

        // Road-level laser timing photocell tripod
        const sensorBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.85, 8), darkMetalMat);
        sensorBase.position.set(side * (halfSpan - 0.78), 0.425, 0.35);
        group.add(sensorBase);
        const sensorEye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), cyanNeonMat);
        sensorEye.position.set(side * (halfSpan - 0.78), 0.92, 0.35);
        group.add(sensorEye);
      }
    }
  } else if (variant === 'inflatableRallyArch') {
    // Classic motorsport segmented inflatable vinyl arch
    const vinylDarkMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.38,
      metalness: 0.08,
    });
    const vinylCyanMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.35,
      metalness: 0.08,
    });
    const vinylPinkMat = new THREE.MeshStandardMaterial({
      color: 0xe11d48,
      roughness: 0.35,
      metalness: 0.08,
    });

    const tubeR = 0.68;
    const legH = clearHeight - 0.55;
    const kneeH = 1.15;

    // Left & right vertical inflatable legs + chamfered knees
    for (const side of [-1, 1]) {
      const lx = side * halfSpan;

      // Weighted anchor sandbag base
      const baseBag = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.96, 0.38, 12), darkMetalMat);
      baseBag.position.set(lx, 0.19, 0);
      baseBag.castShadow = true;
      baseBag.receiveShadow = true;
      group.add(baseBag);

      // Vertical segmented air column
      const segs = 4;
      const segH = legH / segs;
      for (let i = 0; i < segs; i++) {
        const mat = i % 2 === 0 ? vinylDarkMat : vinylCyanMat;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR * 1.03, segH * 0.94, 14), mat);
        seg.position.set(lx, 0.38 + (i + 0.5) * segH, 0);
        seg.castShadow = true;
        group.add(seg);

        // Seam ring
        const seam = new THREE.Mesh(new THREE.TorusGeometry(tubeR * 0.98, 0.035, 8, 16), vinylPinkMat);
        seam.rotation.x = Math.PI * 0.5;
        seam.position.set(lx, 0.38 + (i + 1) * segH, 0);
        group.add(seam);
      }

      // 45-degree chamfered corner elbow
      const elbow = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, 1.55, 14), vinylPinkMat);
      elbow.position.set(lx - side * 0.52, legH + 0.82, 0);
      elbow.rotation.z = side * Math.PI * 0.25;
      elbow.castShadow = true;
      group.add(elbow);

      // Guy-rope tether down to ground stake
      const ropeLen = Math.hypot(1.8, 3.1);
      const rope = new THREE.Mesh(
        new THREE.CylinderGeometry(0.014, 0.014, ropeLen, 6),
        aluMat
      );
      rope.position.set(lx + side * 0.95, 1.55, 0);
      rope.rotation.z = side * 0.52;
      group.add(rope);

      const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.32, 6), padRedMat);
      stake.position.set(lx + side * 1.85, 0.16, 0);
      group.add(stake);
    }

    // Top horizontal inflatable beam
    const topSpan = spanWidth - 1.5;
    const topY = legH + kneeH + 0.22;
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(tubeR * 1.04, tubeR * 1.04, topSpan, 16), vinylDarkMat);
    topTube.rotation.z = Math.PI * 0.5;
    topTube.position.set(0, topY, 0);
    topTube.castShadow = true;
    group.add(topTube);

    // Front & back curved-fit sponsor vinyl banner wraps on top beam
    const bannerTex = createArchBannerTexture('inflatable');
    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTex,
      roughness: 0.34,
      metalness: 0.05,
    });
    const wrapBanner = new THREE.Mesh(new THREE.BoxGeometry(topSpan - 0.4, 1.15, 0.06), bannerMat);
    wrapBanner.position.set(0, topY, tubeR * 1.02);
    group.add(wrapBanner);

    const wrapBack = wrapBanner.clone();
    wrapBack.position.set(0, topY, -tubeR * 1.02);
    group.add(wrapBack);

    // Subtle neon strip along lower lip of top tube
    const underNeon = new THREE.Mesh(new THREE.BoxGeometry(topSpan - 0.6, 0.06, 0.08), cyanNeonMat);
    underNeon.position.set(0, topY - tubeR - 0.02, 0);
    group.add(underNeon);
  } else if (variant === 'checkpointPortal') {
    // Sleek futuristic cantilevered carbon-steel SPLIT / CHECKPOINT portal
    const portalY = clearHeight + 0.45;

    for (const side of [-1, 1]) {
      const px = side * halfSpan;

      // Heavy beveled steel plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.55, 1.25), concreteMat);
      plinth.position.set(px, 0.275, 0);
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      group.add(plinth);

      // Angled twin carbon-steel mast
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.46, portalY, 0.62), darkMetalMat);
      mast.position.set(px, portalY * 0.5 + 0.2, 0);
      mast.rotation.z = side * 0.04;
      mast.castShadow = true;
      group.add(mast);

      // Glowing inner timing gate strip
      const innerGate = new THREE.Mesh(new THREE.BoxGeometry(0.06, portalY - 0.6, 0.14), cyanNeonMat);
      innerGate.position.set(px - side * 0.26, portalY * 0.5 + 0.15, 0);
      group.add(innerGate);

      // Accent fin on outer edge
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.2, 0.36), magentaNeonMat);
      fin.position.set(px + side * 0.26, portalY - 1.1, 0);
      group.add(fin);
    }

    // Sleek horizontal overhead portal beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(spanWidth + 0.9, 0.92, 0.68), darkMetalMat);
    beam.position.set(0, portalY + 0.35, 0);
    beam.castShadow = true;
    group.add(beam);

    // Front & back CHECKPOINT LED boards
    const cpTex = createArchBannerTexture('checkpoint');
    const cpMat = new THREE.MeshStandardMaterial({
      map: cpTex,
      roughness: 0.3,
      metalness: 0.15,
      emissive: 0x062036,
      emissiveIntensity: nightGlow ? 0.5 : 0.08,
    });
    const cpFront = new THREE.Mesh(new THREE.BoxGeometry(spanWidth - 0.6, 0.78, 0.05), cpMat);
    cpFront.position.set(0, portalY + 0.35, 0.36);
    group.add(cpFront);

    const cpBack = cpFront.clone();
    cpBack.position.set(0, portalY + 0.35, -0.36);
    group.add(cpBack);

    // Full-span overhead cyan LED light bar underneath
    const lightBar = new THREE.Mesh(new THREE.BoxGeometry(spanWidth - 0.8, 0.08, 0.22), cyanNeonMat);
    lightBar.position.set(0, portalY - 0.14, 0);
    group.add(lightBar);
  }

  group.userData = {
    modelId: 'StartFinishArch',
    variant,
    spanWidth,
    clearHeight,
    lightPods,
    animatedFlags,
    setNightGlow(enabled) {
      cyanNeonMat.emissiveIntensity = enabled ? 2.4 : 0.45;
      magentaNeonMat.emissiveIntensity = enabled ? 2.2 : 0.4;
      floodLensMat.emissiveIntensity = enabled ? 2.6 : 0.35;
    },
    /**
     * Sets FIA countdown light state:
     * stage 0 = all off, 1..5 = 1..5 red pods lit, 6 = GO! (all green).
     */
    setStartLights(stage) {
      for (let i = 0; i < lightPods.length; i++) {
        const pod = lightPods[i];
        if (stage === 6) {
          pod.redMat.emissiveIntensity = 0.05;
          pod.greenMat.emissiveIntensity = 2.8;
        } else if (stage >= 1 && i < stage) {
          pod.redMat.emissiveIntensity = 2.8;
          pod.greenMat.emissiveIntensity = 0.04;
        } else {
          pod.redMat.emissiveIntensity = 0.08;
          pod.greenMat.emissiveIntensity = 0.04;
        }
      }
    },
  };

  return group;
}

/**
 * Animates subtle flag flutter and optional looping countdown on StartFinishArch.
 */
export function updateStartFinishArch(arch, time, runCountdown = false) {
  if (!arch || !arch.userData) return;

  // Gentle flag wave on finish gantry
  const flags = arch.userData.animatedFlags || [];
  for (let f = 0; f < flags.length; f++) {
    flags[f].rotation.y = Math.sin(time * 4.2 + f * 1.3) * 0.22;
  }

  // Optional 7-second FIA 5-4-3-2-1-GO cycle
  if (runCountdown && arch.userData.lightPods && arch.userData.lightPods.length > 0) {
    const cycle = time % 7.2;
    let stage = 0;
    if (cycle < 0.8) stage = 0;
    else if (cycle < 1.6) stage = 1;
    else if (cycle < 2.4) stage = 2;
    else if (cycle < 3.2) stage = 3;
    else if (cycle < 4.0) stage = 4;
    else if (cycle < 5.0) stage = 5;
    else stage = 6; // GO!
    arch.userData.setStartLights(stage);
  }
}
