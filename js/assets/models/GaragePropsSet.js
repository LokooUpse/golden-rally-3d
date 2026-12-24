/**
 * GaragePropsSet.js — Model #32 (Garage Showroom #4 of 5)
 * Essential motorsport service-bay & showroom props with 4 modular variants:
 *   1. 'tireRack'           — 2-tier steel tire rack holding 8 mounted rally wheels (gold & bronze rims)
 *   2. 'racingFuelDrums'    — Pair of ribbed 200L racing fuel/oil drums + red jerry can & funnel
 *   3. 'floorJackAndStands' — Low-profile aluminum/red hydraulic racing floor jack + 2 jack stands
 *   4. 'airCompressorRig'   — Wheeled twin-cylinder pit air compressor with pressure gauge & coiled hose
 *
 * Canonical scale: 1 unit = 1 meter, ground at y = 0, front facing +Z.
 */

import * as THREE from 'three';

export const GARAGE_PROPS_VARIANTS = [
  'tireRack',
  'racingFuelDrums',
  'floorJackAndStands',
  'airCompressorRig',
];

/**
 * Procedural 200L racing fuel / oil drum wrap texture.
 */
function createFuelDrumTexture(theme = 'fuel') {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  if (theme === 'oil') {
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 175, w, 162);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 170, w, 10);
    ctx.fillRect(0, 332, w, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 italic 54px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('APEX OIL', w * 0.5, 248);
    ctx.fillStyle = '#facc15';
    ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SYNTHETIC 10W-60', w * 0.5, 298);
  } else {
    ctx.fillStyle = '#0c4a6e';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 175, w, 162);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(0, 170, w, 10);
    ctx.fillRect(0, 332, w, 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 italic 52px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NEON FUEL', w * 0.5, 248);
    ctx.fillStyle = '#00e5ff';
    ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('102 OCTANE · FIA', w * 0.5, 298);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: builds a compact upright mounted rally wheel (tire + metallic rim + hub).
 */
function buildMountedWheel(tireMat, rimMat, hubMat) {
  const w = new THREE.Group();
  // Tire casing (axis along X so wheel stands upright rolling in Z)
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.23, 18), tireMat);
  tire.rotation.z = Math.PI * 0.5;
  tire.castShadow = true;
  w.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.24, 14), rimMat);
  rim.rotation.z = Math.PI * 0.5;
  w.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 10), hubMat);
  hub.rotation.z = Math.PI * 0.5;
  w.add(hub);

  return w;
}

/**
 * Helper: builds a ribbed 200L steel barrel drum.
 */
function buildFuelDrum(theme, darkSteelMat) {
  const g = new THREE.Group();
  const h = 0.88;
  const r = 0.29;

  const sideMat = new THREE.MeshStandardMaterial({
    map: createFuelDrumTexture(theme),
    metalness: 0.45,
    roughness: 0.36,
  });
  const topMat = new THREE.MeshStandardMaterial({
    color: theme === 'oil' ? 0x991b1b : 0x0c4a6e,
    metalness: 0.5,
    roughness: 0.38,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 20), [sideMat, topMat, topMat]);
  body.position.y = h * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // 2 rolling hoops + top/bottom chimes
  const hoopGeo = new THREE.TorusGeometry(r + 0.008, 0.012, 8, 22);
  for (const hy of [0.02, 0.30, 0.58, h - 0.02]) {
    const hoop = new THREE.Mesh(hoopGeo, topMat);
    hoop.rotation.x = Math.PI * 0.5;
    hoop.position.y = hy;
    g.add(hoop);
  }

  // Dual steel bung caps on top lid
  for (const [bx, bz, br] of [[0.10, 0.06, 0.028], [-0.11, -0.05, 0.018]]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(br, br, 0.025, 10), darkSteelMat);
    cap.position.set(bx, h + 0.012, bz);
    g.add(cap);
  }

  return g;
}

/**
 * Creates a GaragePropsSet prop THREE.Group.
 * @param {Object} options
 * @param {'tireRack'|'racingFuelDrums'|'floorJackAndStands'|'airCompressorRig'} [options.variant='tireRack']
 */
export function createGarageProp(options = {}) {
  const { variant = 'tireRack' } = options;
  const group = new THREE.Group();
  group.name = `GarageProp_${variant}`;

  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e2532, metalness: 0.65, roughness: 0.42 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.42, roughness: 0.34 });
  const aluMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, metalness: 0.84, roughness: 0.26 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x1e2126, roughness: 0.88, metalness: 0.04 });
  const goldRimMat = new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.78, roughness: 0.28 });
  const bronzeRimMat = new THREE.MeshStandardMaterial({ color: 0x926239, metalness: 0.75, roughness: 0.32 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.45, roughness: 0.34 });

  if (variant === 'tireRack') {
    const rackW = 1.65;
    const rackH = 1.72;
    const rackD = 0.52;

    // 4 upright square steel posts
    const postGeo = new THREE.BoxGeometry(0.05, rackH, 0.05);
    for (const px of [-rackW * 0.5, rackW * 0.5]) {
      for (const pz of [-rackD * 0.5, rackD * 0.5]) {
        const post = new THREE.Mesh(postGeo, darkSteelMat);
        post.position.set(px, rackH * 0.5, pz);
        post.castShadow = true;
        group.add(post);
      }
    }

    // 2 horizontal tire-cradle rail pairs (lower & upper tier)
    const railGeo = new THREE.BoxGeometry(rackW + 0.04, 0.05, 0.045);
    const tierYs = [0.22, 1.02];
    for (const ty of tierYs) {
      for (const rz of [-0.18, 0.18]) {
        const rail = new THREE.Mesh(railGeo, redMat);
        rail.position.set(0, ty, rz);
        rail.castShadow = true;
        group.add(rail);
      }
    }

    // Side end braces
    const braceGeo = new THREE.BoxGeometry(0.04, 0.04, rackD);
    for (const px of [-rackW * 0.5, rackW * 0.5]) {
      for (const ty of [0.22, 1.02, rackH - 0.04]) {
        const br = new THREE.Mesh(braceGeo, darkSteelMat);
        br.position.set(px, ty, 0);
        group.add(br);
      }
    }

    // 4 mounted wheels on lower tier (bronze) + 4 on upper tier (gold rally rims)
    for (let t = 0; t < 2; t++) {
      const yWheel = tierYs[t] + 0.28;
      const rMat = t === 0 ? bronzeRimMat : goldRimMat;
      for (let i = 0; i < 4; i++) {
        const wx = -0.54 + i * 0.36;
        const wheel = buildMountedWheel(rubberMat, rMat, darkSteelMat);
        wheel.position.set(wx, yWheel, 0);
        group.add(wheel);
      }
    }
  } else if (variant === 'racingFuelDrums') {
    const drum1 = buildFuelDrum('fuel', darkSteelMat);
    drum1.position.set(-0.36, 0, -0.08);
    drum1.rotation.y = 0.25;
    group.add(drum1);

    const drum2 = buildFuelDrum('oil', darkSteelMat);
    drum2.position.set(0.32, 0, -0.14);
    drum2.rotation.y = -0.35;
    group.add(drum2);

    // Classic 20L red metal jerry can in front
    const can = new THREE.Group();
    can.position.set(0.02, 0, 0.34);
    can.rotation.y = 0.22;

    const canBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.17), redMat);
    canBody.position.y = 0.22;
    canBody.castShadow = true;
    can.add(canBody);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), redMat);
    handle.position.set(-0.02, 0.48, 0);
    can.add(handle);

    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.09, 8), aluMat);
    spout.position.set(0.11, 0.47, 0);
    spout.rotation.z = -0.35;
    can.add(spout);
    group.add(can);

    // Yellow racing fuel funnel resting on top of cyan drum
    const funnel = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 12, 1, true), yellowMat);
    funnel.rotation.x = Math.PI;
    funnel.position.set(-0.36, 0.96, -0.08);
    group.add(funnel);
  } else if (variant === 'floorJackAndStands') {
    // Low-profile aluminum/red hydraulic racing floor jack
    const jack = new THREE.Group();
    jack.position.set(-0.22, 0, 0);

    // Twin side aluminum chassis rails
    for (const sx of [-0.14, 0.14]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.12, 0.68), redMat);
      rail.position.set(sx, 0.08, 0);
      rail.castShadow = true;
      jack.add(rail);
    }
    // Front wide steel roller + rear swivel casters
    const frontRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.28, 12), aluMat);
    frontRoller.rotation.z = Math.PI * 0.5;
    frontRoller.position.set(0, 0.048, 0.30);
    jack.add(frontRoller);

    for (const sx of [-0.13, 0.13]) {
      const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 10), rubberMat);
      cw.rotation.z = Math.PI * 0.5;
      cw.position.set(sx, 0.036, -0.28);
      jack.add(cw);
    }

    // Lifting arm + rubber saddle pad
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.46), aluMat);
    arm.position.set(0, 0.14, 0.05);
    arm.rotation.x = -0.18;
    arm.castShadow = true;
    jack.add(arm);

    const saddle = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.032, 12), rubberMat);
    saddle.position.set(0, 0.19, 0.24);
    jack.add(saddle);

    // Tall angled pump handle with foam grip
    const handlePole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.12, 10), aluMat);
    handlePole.position.set(0, 0.56, -0.56);
    handlePole.rotation.x = -0.58;
    handlePole.castShadow = true;
    jack.add(handlePole);

    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.24, 10), rubberMat);
    grip.position.set(0, 0.96, -0.82);
    grip.rotation.x = -0.58;
    jack.add(grip);

    group.add(jack);

    // Pair of heavy-duty steel pyramid jack stands beside the jack
    for (let i = 0; i < 2; i++) {
      const stand = new THREE.Group();
      stand.position.set(0.32 + i * 0.30, 0, -0.10 + i * 0.22);
      stand.rotation.y = i * 0.4;

      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.30, 4), redMat);
      base.position.y = 0.15;
      base.rotation.y = Math.PI * 0.25;
      base.castShadow = true;
      stand.add(base);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.045), darkSteelMat);
      post.position.y = 0.34;
      stand.add(post);

      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.06), aluMat);
      cradle.position.y = 0.46;
      stand.add(cradle);

      group.add(stand);
    }
  } else if (variant === 'airCompressorRig') {
    // Horizontal cylindrical pressure tank (blue) on twin wheels + rubber foot
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.78, 18), blueMat);
    tank.rotation.z = Math.PI * 0.5;
    tank.position.set(0, 0.28, 0);
    tank.castShadow = true;
    group.add(tank);

    // Hemispherical end caps
    for (const sx of [-0.39, 0.39]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10), blueMat);
      cap.position.set(sx, 0.28, 0);
      group.add(cap);
    }

    // Twin wheels at left end + rubber support foot at right end
    const wGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.045, 14);
    wGeo.rotateX(Math.PI * 0.5);
    for (const wz of [-0.21, 0.21]) {
      const wh = new THREE.Mesh(wGeo, rubberMat);
      wh.position.set(-0.32, 0.11, wz);
      wh.castShadow = true;
      group.add(wh);
    }
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.12, 8), rubberMat);
    foot.position.set(0.32, 0.06, 0);
    group.add(foot);

    // Motor housing + twin V-cylinder pump heads on top of tank
    const motor = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.20, 0.22), darkSteelMat);
    motor.position.set(-0.14, 0.55, 0);
    motor.castShadow = true;
    group.add(motor);

    for (const ang of [-0.32, 0.32]) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.072, 0.22, 10), darkSteelMat);
      cyl.position.set(0.18, 0.58, Math.sin(ang) * 0.08);
      cyl.rotation.x = ang;
      cyl.castShadow = true;
      group.add(cyl);
    }

    // Pressure gauge dial
    const gauge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.028, 12), aluMat);
    gauge.rotation.x = Math.PI * 0.5;
    gauge.position.set(0.04, 0.58, 0.15);
    group.add(gauge);

    // Push handle bar
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), darkSteelMat);
    handle.rotation.x = Math.PI * 0.5;
    handle.position.set(0.56, 0.44, 0);
    group.add(handle);

    // Coiled yellow pneumatic air hose hanging cleanly on front
    const hose = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.016, 8, 18), yellowMat);
    hose.position.set(0.24, 0.32, 0.22);
    hose.rotation.y = 0.2;
    group.add(hose);
  }

  group.userData = {
    modelId: 'GaragePropsSet',
    variant,
  };

  return group;
}
