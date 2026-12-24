/**
 * GarageToolboxBench.js — Model #31 (Garage Showroom #3 of 5)
 * Motorsport mechanic workshop furniture & ECU telemetry station with 3 modular variants:
 *   1. 'fullServiceStation' — 2.4m pit workbench with butcher-block top, 6-drawer cabinet, vise, pegboard, tools & LED bar
 *   2. 'rollingToolChest'   — Classic 7-drawer rolling mechanic's tool chest on swivel casters + chrome push handle
 *   3. 'telemetryCart'      — Rally ECU & dyno diagnostic rolling cart with glowing dual telemetry monitors
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, front facing +Z.
 */

import * as THREE from 'three';

export const GARAGE_BENCH_VARIANTS = [
  'fullServiceStation',
  'rollingToolChest',
  'telemetryCart',
];

export const BENCH_COLORS = {
  red: { label: 'Красный', hex: 0xc81e1e },
  cyan: { label: 'Циан', hex: 0x0284c7 },
  black: { label: 'Графит', hex: 0x272c35 },
};

/**
 * Procedural perforated pegboard texture with subtle tool outlines.
 */
function createPegboardTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#1e2633';
  ctx.fillRect(0, 0, w, h);

  // Regular perforation hole grid
  ctx.fillStyle = '#0b0f17';
  for (let y = 12; y < h; y += 16) {
    for (let x = 12; x < w; x += 16) {
      ctx.beginPath();
      ctx.arc(x, y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Subtle metallic tool silhouettes (wrench rack + screwdrivers)
  ctx.fillStyle = '#94a3b8';
  for (let i = 0; i < 6; i++) {
    const x = 44 + i * 28;
    const len = 120 - i * 11;
    ctx.fillRect(x, 42, 9, len);
    ctx.beginPath();
    ctx.arc(x + 4.5, 42, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  // Screwdriver handles on right
  for (let i = 0; i < 4; i++) {
    const x = 320 + i * 34;
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#0284c7';
    ctx.fillRect(x, 48, 16, 44);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(x + 6, 92, 4, 82);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural oiled butcher-block oak worktop texture.
 */
function createButcherBlockTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const tones = ['#a97448', '#b88354', '#98663d', '#c28f5e', '#8e5d35'];
  const stripH = 16;
  for (let y = 0; y < h; y += stripH) {
    ctx.fillStyle = tones[(y / stripH) % tones.length];
    ctx.fillRect(0, y, w, stripH);
    ctx.fillStyle = 'rgba(40, 24, 12, 0.22)';
    ctx.fillRect(0, y + stripH - 1.5, w, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Procedural glowing ECU / Dyno Telemetry monitor texture.
 */
export function createTelemetryScreenTexture() {
  const w = 512;
  const h = 320;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#071120';
  ctx.fillRect(0, 0, w, h);

  // Header bar
  ctx.fillStyle = '#0f223d';
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#00e5ff';
  ctx.font = '800 22px "Segoe UI", Arial, sans-serif';
  ctx.fillText('NEON RALLY // ECU DYNO TELEMETRY', 18, 30);

  // Grid lines
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
  ctx.lineWidth = 1.5;
  for (let x = 24; x < 330; x += 38) {
    ctx.beginPath(); ctx.moveTo(x, 66); ctx.lineTo(x, 245); ctx.stroke();
  }
  for (let y = 66; y <= 245; y += 36) {
    ctx.beginPath(); ctx.moveTo(24, y); ctx.lineTo(330, y); ctx.stroke();
  }

  // Cyan HP dyno curve
  ctx.strokeStyle = '#00e5ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(28, 232);
  ctx.bezierCurveTo(110, 210, 200, 125, 290, 82);
  ctx.lineTo(324, 96);
  ctx.stroke();

  // Magenta Torque curve
  ctx.strokeStyle = '#ff2e88';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(28, 195);
  ctx.bezierCurveTo(95, 130, 190, 118, 324, 152);
  ctx.stroke();

  // Right panel: Tire temp bars & Boost readout
  ctx.fillStyle = '#111d33';
  ctx.fillRect(348, 66, 146, 230);
  ctx.strokeStyle = '#1e3a5f';
  ctx.lineWidth = 2;
  ctx.strokeRect(348, 66, 146, 230);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('BOOST', 364, 94);
  ctx.fillStyle = '#34d399';
  ctx.font = '900 32px "Segoe UI", Arial, sans-serif';
  ctx.fillText('2.4 BAR', 362, 130);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('TIRE TEMPS', 364, 166);

  const barColors = ['#22c55e', '#facc15', '#22c55e', '#f97316'];
  const labels = ['FL', 'FR', 'RL', 'RR'];
  for (let i = 0; i < 4; i++) {
    const by = 182 + i * 26;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(labels[i], 362, by + 13);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(392, by, 88, 14);
    ctx.fillStyle = barColors[i];
    ctx.fillRect(392, by, 54 + (i % 3) * 12, 14);
  }

  // Bottom status bar
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText('MAP: GRAVEL-MAX   |   ALS: ARMED   |   485 HP', 24, 286);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: adds a row of metallic drawer fronts with aluminum pull handles.
 */
function addDrawerStack(parent, x, yStart, zFront, width, heights, paintMat, aluMat) {
  let y = yStart;
  for (const h of heights) {
    const face = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, h - 0.018, 0.025), paintMat);
    face.position.set(x, y + h * 0.5, zFront);
    face.castShadow = true;
    parent.add(face);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.022, 0.024), aluMat);
    handle.position.set(x, y + h - 0.036, zFront + 0.022);
    parent.add(handle);
    y += h;
  }
}

/**
 * Creates a GarageToolboxBench THREE.Group.
 * @param {Object} options
 * @param {'fullServiceStation'|'rollingToolChest'|'telemetryCart'} [options.variant='fullServiceStation']
 * @param {'red'|'cyan'|'black'} [options.colorTheme='red']
 */
export function createGarageToolboxBench(options = {}) {
  const {
    variant = 'fullServiceStation',
    colorTheme = 'red',
  } = options;

  const group = new THREE.Group();
  group.name = `GarageToolboxBench_${variant}`;

  const theme = BENCH_COLORS[colorTheme] || BENCH_COLORS.red;

  const paintMat = new THREE.MeshStandardMaterial({
    color: theme.hex,
    metalness: 0.42,
    roughness: 0.34,
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e2532,
    metalness: 0.62,
    roughness: 0.44,
  });
  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    metalness: 0.85,
    roughness: 0.24,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    roughness: 0.88,
  });
  const workLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });

  if (variant === 'fullServiceStation') {
    const benchW = 2.4;
    const benchD = 0.78;
    const benchH = 0.92;

    // Steel leg frame
    const legGeo = new THREE.BoxGeometry(0.06, benchH, 0.06);
    for (const lx of [-benchW * 0.5 + 0.05, benchW * 0.5 - 0.05]) {
      for (const lz of [-benchD * 0.5 + 0.05, benchD * 0.5 - 0.05]) {
        const leg = new THREE.Mesh(legGeo, darkSteelMat);
        leg.position.set(lx, benchH * 0.5, lz);
        leg.castShadow = true;
        group.add(leg);
      }
    }

    // Left 5-drawer tool cabinet module
    const cabW = 0.92;
    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(cabW, benchH - 0.12, benchD - 0.08), paintMat);
    cabBody.position.set(-benchW * 0.5 + cabW * 0.5 + 0.08, (benchH - 0.12) * 0.5 + 0.06, 0);
    cabBody.castShadow = true;
    cabBody.receiveShadow = true;
    group.add(cabBody);

    addDrawerStack(
      group,
      -benchW * 0.5 + cabW * 0.5 + 0.08,
      0.08,
      benchD * 0.5 - 0.03,
      cabW,
      [0.20, 0.16, 0.14, 0.12, 0.12],
      paintMat,
      aluMat
    );

    // Right lower steel storage shelf + motor oil jugs & spare brake disc
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.04, benchD - 0.12), darkSteelMat);
    shelf.position.set(0.50, 0.24, 0);
    shelf.receiveShadow = true;
    group.add(shelf);

    // 2 motor oil jugs on lower shelf
    const jugMat1 = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
    const jugMat2 = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.45 });
    for (let i = 0; i < 2; i++) {
      const jug = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.11), i === 0 ? jugMat1 : jugMat2);
      jug.position.set(0.16 + i * 0.24, 0.40, 0.05);
      jug.castShadow = true;
      group.add(jug);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 8), rubberMat);
      cap.position.set(0.16 + i * 0.24 + 0.04, 0.56, 0.05);
      group.add(cap);
    }

    // Spare ventilated brake rotor lying on shelf
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.032, 18), aluMat);
    rotor.position.set(0.84, 0.276, 0.04);
    rotor.castShadow = true;
    group.add(rotor);

    // Thick butcher-block oak worktop
    const topMat = new THREE.MeshStandardMaterial({
      map: createButcherBlockTexture(),
      roughness: 0.52,
      metalness: 0.04,
    });
    const worktop = new THREE.Mesh(new THREE.BoxGeometry(benchW + 0.06, 0.06, benchD + 0.04), topMat);
    worktop.position.set(0, benchH + 0.03, 0);
    worktop.castShadow = true;
    worktop.receiveShadow = true;
    group.add(worktop);

    // Cast-blue bench vise mounted on right front corner
    const viseMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.45, roughness: 0.42 });
    const viseBase = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.24), viseMat);
    viseBase.position.set(0.96, benchH + 0.13, 0.24);
    viseBase.castShadow = true;
    group.add(viseBase);
    const viseHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 8), aluMat);
    viseHandle.rotation.z = Math.PI * 0.5;
    viseHandle.position.set(0.96, benchH + 0.12, 0.38);
    group.add(viseHandle);

    // Rear perforated pegboard panel + side uprights
    const backH = 1.18;
    const pegMat = new THREE.MeshStandardMaterial({
      map: createPegboardTexture(),
      roughness: 0.58,
      metalness: 0.35,
    });
    const pegboard = new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.06, 0.78, 0.03), pegMat);
    pegboard.position.set(0, benchH + 0.46, -benchD * 0.5 + 0.04);
    pegboard.receiveShadow = true;
    group.add(pegboard);

    for (const ux of [-benchW * 0.5 + 0.04, benchW * 0.5 - 0.04]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.06, backH, 0.06), darkSteelMat);
      up.position.set(ux, benchH + backH * 0.5, -benchD * 0.5 + 0.04);
      up.castShadow = true;
      group.add(up);
    }

    // Overhead twin steel wall cabinets + LED under-cabinet work light bar
    const topCab = new THREE.Mesh(new THREE.BoxGeometry(benchW, 0.46, 0.34), darkSteelMat);
    topCab.position.set(0, benchH + 1.06, -benchD * 0.5 + 0.18);
    topCab.castShadow = true;
    group.add(topCab);

    for (const dx of [-0.58, 0.58]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.10, 0.40, 0.025), paintMat);
      door.position.set(dx, benchH + 1.06, -benchD * 0.5 + 0.36);
      group.add(door);
      const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.022), aluMat);
      hdl.position.set(dx, benchH + 0.92, -benchD * 0.5 + 0.38);
      group.add(hdl);
    }

    const workLight = new THREE.Mesh(new THREE.BoxGeometry(benchW - 0.3, 0.032, 0.06), workLightMat);
    workLight.position.set(0, benchH + 0.82, -benchD * 0.5 + 0.28);
    group.add(workLight);
  } else if (variant === 'rollingToolChest') {
    const chestW = 1.12;
    const chestH = 0.96;
    const chestD = 0.56;

    // 4 swivel caster wheels
    const wheelGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.04, 12);
    wheelGeo.rotateZ(Math.PI * 0.5);
    for (const wx of [-chestW * 0.5 + 0.10, chestW * 0.5 - 0.10]) {
      for (const wz of [-chestD * 0.5 + 0.09, chestD * 0.5 - 0.09]) {
        const wheel = new THREE.Mesh(wheelGeo, rubberMat);
        wheel.position.set(wx, 0.065, wz);
        wheel.castShadow = true;
        group.add(wheel);
      }
    }

    // Main steel cabinet body
    const body = new THREE.Mesh(new THREE.BoxGeometry(chestW, chestH, chestD), paintMat);
    body.position.set(0, 0.13 + chestH * 0.5, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // 6 graduated drawers with aluminum pull strips
    addDrawerStack(
      group,
      0,
      0.16,
      chestD * 0.5 + 0.008,
      chestW - 0.06,
      [0.24, 0.18, 0.15, 0.12, 0.11, 0.11],
      paintMat,
      aluMat
    );

    // Rubberized top tool mat + raised aluminum lip
    const matTop = new THREE.Mesh(new THREE.BoxGeometry(chestW + 0.02, 0.03, chestD + 0.02), rubberMat);
    matTop.position.set(0, 0.13 + chestH + 0.015, 0);
    group.add(matTop);

    // Chrome side push handle
    const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, chestD - 0.14, 10), aluMat);
    handleBar.rotation.x = Math.PI * 0.5;
    handleBar.position.set(chestW * 0.5 + 0.08, 0.13 + chestH - 0.08, 0);
    group.add(handleBar);
    for (const hz of [-0.18, 0.18]) {
      const stub = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.03), aluMat);
      stub.position.set(chestW * 0.5 + 0.04, 0.13 + chestH - 0.08, hz);
      group.add(stub);
    }
  } else if (variant === 'telemetryCart') {
    const cartW = 0.86;
    const cartD = 0.58;
    const deskH = 1.02;

    // 4 caster wheels
    const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.035, 12);
    wheelGeo.rotateZ(Math.PI * 0.5);
    for (const wx of [-0.34, 0.34]) {
      for (const wz of [-0.22, 0.22]) {
        const w = new THREE.Mesh(wheelGeo, rubberMat);
        w.position.set(wx, 0.055, wz);
        group.add(w);
      }
    }

    // Lower cart chassis + server/ECU tower box
    const baseTray = new THREE.Mesh(new THREE.BoxGeometry(cartW, 0.05, cartD), darkSteelMat);
    baseTray.position.set(0, 0.13, 0);
    baseTray.castShadow = true;
    group.add(baseTray);

    const ecuBox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.44), darkSteelMat);
    ecuBox.position.set(0, 0.36, -0.02);
    ecuBox.castShadow = true;
    group.add(ecuBox);

    // Accent cyan LED status strip on ECU unit
    const ledBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.025, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00e5ff, emissiveIntensity: 2.2 })
    );
    ledBar.position.set(0, 0.51, 0.205);
    group.add(ledBar);

    // Twin vertical frame uprights
    for (const ux of [-0.36, 0.36]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.48, 0.045), paintMat);
      post.position.set(ux, 0.87, -0.18);
      post.castShadow = true;
      group.add(post);
    }

    // Angled keyboard desk shelf
    const kbShelf = new THREE.Mesh(new THREE.BoxGeometry(cartW, 0.04, 0.42), darkSteelMat);
    kbShelf.position.set(0, deskH, 0.02);
    kbShelf.castShadow = true;
    group.add(kbShelf);

    const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.022, 0.16), rubberMat);
    keyboard.position.set(-0.08, deskH + 0.03, 0.06);
    group.add(keyboard);

    // Wide glowing ECU / Dyno Telemetry Monitor mounted at eye height
    const monFrame = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.05), darkSteelMat);
    monFrame.position.set(0, 1.46, -0.10);
    monFrame.rotation.x = -0.06;
    monFrame.castShadow = true;
    group.add(monFrame);

    const screenMat = new THREE.MeshStandardMaterial({
      map: createTelemetryScreenTexture(),
      emissive: 0x0e3a5c,
      emissiveMap: createTelemetryScreenTexture(),
      emissiveIntensity: 1.15,
      roughness: 0.2,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.52), screenMat);
    screen.position.set(0, 1.46, -0.072);
    screen.rotation.x = -0.06;
    group.add(screen);
  }

  group.userData = {
    modelId: 'GarageToolboxBench',
    variant,
    colorTheme,
  };

  return group;
}
