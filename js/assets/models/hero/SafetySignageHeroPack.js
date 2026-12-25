/**
 * GOLDEN HARVEST RALLY 3D — SafetySignageHeroPack.js
 * High-detail stylized Group B rally trackside safety & signage prop pack.
 * Cel-shaded MeshToonMaterial + crisp dark ink BackSide outlines via helpers.addOutlined.
 *
 * Exports:
 *   - buildTireWallHero(THREE, helpers)
 *   - buildTurnChevronHero(THREE, helpers, dir = 'right')
 *   - buildDist100SignHero(THREE, helpers)
 *
 * Contract:
 *   helpers.MAT: { concrete, hazard, steelDark, steelLight, redRally, whiteRally,
 *                  rubber, orangeCone, chevronLeft, chevronRight, dist100, warnTri, lampGlow }
 *   helpers.addOutlined(parent, geo, mat, scaleOut = 1.04, castShadow = false)
 */

const _extraMatCache = new WeakMap();

function getExtraMats(THREE, MAT) {
  const key = MAT || {};
  let cached = _extraMatCache.get(key);
  if (cached) return cached;
  cached = {
    amberLamp: new THREE.MeshToonMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.72,
    }),
    sandbagTan: new THREE.MeshToonMaterial({
      color: 0xc9b38c,
    }),
  };
  Object.values(cached).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  _extraMatCache.set(key, cached);
  return cached;
}

/**
 * Wraps each outlined volume in its own positioned/rotated/scaled THREE.Group
 * so BackSide ink sibling meshes align cleanly with the source mesh.
 */
function addPart(THREE, helpers, parent, geo, mat, opts = {}) {
  const {
    pos = [0, 0, 0],
    rot = [0, 0, 0],
    scale = [1, 1, 1],
    outline = 1.04,
    castShadow = false,
  } = opts;
  const grp = new THREE.Group();
  grp.position.set(pos[0], pos[1], pos[2]);
  if (rot[0] || rot[1] || rot[2]) grp.rotation.set(rot[0], rot[1], rot[2]);
  if (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1) grp.scale.set(scale[0], scale[1], scale[2]);
  helpers.addOutlined(grp, geo, mat, outline, castShadow);
  parent.add(grp);
  return grp;
}

/**
 * Adds a non-outlined detail mesh (e.g. decal face plane, emissive lens core, internal core).
 */
function addMesh(THREE, parent, geo, mat, opts = {}) {
  const {
    pos = [0, 0, 0],
    rot = [0, 0, 0],
    scale = [1, 1, 1],
    castShadow = false,
    receiveShadow = true,
  } = opts;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot[0] || rot[1] || rot[2]) mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (scale[0] !== 1 || scale[1] !== 1 || scale[2] !== 1) mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a cylinder strut oriented cleanly from point A to point B.
 */
function addStrut(THREE, helpers, parent, a, b, radius, mat, radialSegs = 6, outline = 1.06) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegs);
  const grp = new THREE.Group();
  grp.position.copy(mid);
  grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  helpers.addOutlined(grp, geo, mat, outline, false);
  parent.add(grp);
  return grp;
}

/**
 * Adds a crisp beveled rectangular steel frame (4 perimeter border rails) around a board center.
 */
function addBevelFrame(THREE, helpers, parent, w, h, zCenter, frameT, frameD, mat) {
  const hRailGeo = new THREE.BoxGeometry(w + frameT * 0.2, frameT, frameD);
  const vRailGeo = new THREE.BoxGeometry(frameT, h - frameT * 1.4, frameD);
  addPart(THREE, helpers, parent, hRailGeo, mat, { pos: [0, h * 0.5 - frameT * 0.35, zCenter], outline: 1.035 });
  addPart(THREE, helpers, parent, hRailGeo, mat, { pos: [0, -h * 0.5 + frameT * 0.35, zCenter], outline: 1.035 });
  addPart(THREE, helpers, parent, vRailGeo, mat, { pos: [-w * 0.5 + frameT * 0.35, 0, zCenter], outline: 1.035 });
  addPart(THREE, helpers, parent, vRailGeo, mat, { pos: [w * 0.5 - frameT * 0.35, 0, zCenter], outline: 1.035 });
}

/**
 * Sculpted low-poly tan canvas sandbag resting flat on local y = 0.
 */
function createSandbagGeometry(THREE) {
  const geo = new THREE.SphereGeometry(0.18, 8, 5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Elongate & flatten into a heavy slumped sandbag pillow
    x *= 1.45;
    z *= 0.86;
    // Slight cinched waist in middle, plumper ends
    const waist = 1.0 - 0.14 * Math.exp(-x * x * 18.0);
    z *= waist;
    y *= y < 0 ? 0.28 : 0.62;
    // Subtle corner droop so it hugs the footplate
    y -= 0.012 * (x * x);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeBoundingBox();
  const minY = geo.boundingBox.min.y;
  geo.translate(0, -minY, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1. HERO RALLY TIRE WALL
 * Footprint: width ~3.74m (x: -1.87..1.87), depth ~1.16m, height ~1.22m, minY = 0, front +Z.
 * castShadow = true ONLY on front rubber apron & 4 main tire stacks.
 */
export function buildTireWallHero(THREE, helpers) {
  const MAT = helpers.MAT;
  const g = new THREE.Group();
  g.name = 'TireWallHero';

  // Stylized chunky rally tire geometry (6 tubular x 8 radial = 96 tris/tire)
  const tireGeo = new THREE.TorusGeometry(0.28, 0.165, 6, 8);
  tireGeo.rotateX(Math.PI / 2);

  // 4 staggered vertical stacks (3 + 3 + 3 + 2 = 11 tires)
  const stacks = [
    { x: -1.17, z: -0.04, count: 3, mats: [MAT.redRally, MAT.whiteRally, MAT.redRally] },
    { x: -0.39, z: 0.03,  count: 3, mats: [MAT.whiteRally, MAT.redRally, MAT.whiteRally] },
    { x: 0.39,  z: -0.04, count: 3, mats: [MAT.redRally, MAT.whiteRally, MAT.redRally] },
    { x: 1.17,  z: 0.03,  count: 2, mats: [MAT.whiteRally, MAT.redRally] },
  ];

  const tireStepY = 0.32;
  const baseCenterY = 0.165;

  stacks.forEach((st) => {
    const stackH = (st.count - 1) * tireStepY + 0.31;
    // Dark inner tire core cylinder (no outline, tucked inside tire bore)
    const coreGeo = new THREE.CylinderGeometry(0.20, 0.20, stackH, 6);
    addMesh(THREE, g, coreGeo, MAT.rubber, {
      pos: [st.x, stackH * 0.5, st.z],
      castShadow: false,
      receiveShadow: true,
    });

    for (let k = 0; k < st.count; k++) {
      const yaw = (k % 2 === 0 ? 0.12 : -0.14) + st.x * 0.05;
      addPart(THREE, helpers, g, tireGeo, st.mats[k], {
        pos: [st.x, baseCenterY + k * tireStepY, st.z],
        rot: [0, yaw, 0],
        outline: 1.045,
        castShadow: true,
      });
    }
  });

  // Bolted steel strapping bands tying the stacks together (front & back)
  const frontStrapGeo = new THREE.BoxGeometry(3.22, 0.055, 0.03);
  const backStrapGeo = new THREE.BoxGeometry(3.22, 0.055, 0.03);
  const backUpperStrapGeo = new THREE.BoxGeometry(2.42, 0.055, 0.03);
  const boltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.035, 6);
  boltGeo.rotateX(Math.PI / 2);

  addPart(THREE, helpers, g, frontStrapGeo, MAT.steelLight, { pos: [0, 0.28, 0.455], outline: 1.04 });
  addPart(THREE, helpers, g, frontStrapGeo, MAT.steelLight, { pos: [0, 0.61, 0.455], outline: 1.04 });
  addPart(THREE, helpers, g, backStrapGeo, MAT.steelLight, { pos: [0, 0.28, -0.455], outline: 1.04 });
  addPart(THREE, helpers, g, backUpperStrapGeo, MAT.steelLight, { pos: [-0.39, 0.66, -0.455], outline: 1.04 });

  // Vertical tie plates between stacks on rear straps
  const rearClampGeo = new THREE.BoxGeometry(0.09, 0.48, 0.045);
  [-0.78, 0.0, 0.78].forEach((cx) => {
    addPart(THREE, helpers, g, rearClampGeo, MAT.steelDark, { pos: [cx, 0.44, -0.47], outline: 1.05 });
    addMesh(THREE, g, boltGeo, MAT.steelLight, { pos: [cx, 0.28, -0.495] });
    addMesh(THREE, g, boltGeo, MAT.steelLight, { pos: [cx, 0.62, -0.495] });
  });

  // Heavy front rubber conveyor-belt impact apron (castShadow = true)
  const apronW = 3.16;
  const apronH = 0.84;
  const apronD = 0.09;
  const apronGeo = new THREE.BoxGeometry(apronW, apronH, apronD);
  addPart(THREE, helpers, g, apronGeo, MAT.rubber, {
    pos: [0, 0.46, 0.51],
    outline: 1.03,
    castShadow: true,
  });

  // Vertical steel clamping battens + hex bolt plates along the apron front
  const battenGeo = new THREE.BoxGeometry(0.075, apronH + 0.02, 0.042);
  const plateGeo = new THREE.BoxGeometry(0.11, 0.09, 0.024);
  [-1.38, -0.69, 0.0, 0.69, 1.38].forEach((bx) => {
    addPart(THREE, helpers, g, battenGeo, MAT.steelLight, { pos: [bx, 0.46, 0.566], outline: 1.04 });
    [0.18, 0.74].forEach((by) => {
      addMesh(THREE, g, plateGeo, MAT.steelDark, { pos: [bx, by, 0.585] });
      addMesh(THREE, g, boltGeo, MAT.steelLight, { pos: [bx, by, 0.602] });
    });
  });

  // Steel riser brackets supporting the top hazard rail
  const riserGeo = new THREE.BoxGeometry(0.07, 0.28, 0.06);
  [-1.22, 0.0, 1.22].forEach((rx) => {
    addPart(THREE, helpers, g, riserGeo, MAT.steelDark, { pos: [rx, 1.0, 0.50], outline: 1.05 });
  });

  // Red/white striped top hazard rail
  const hazardRailGeo = new THREE.BoxGeometry(3.26, 0.16, 0.11);
  addPart(THREE, helpers, g, hazardRailGeo, MAT.hazard, { pos: [0, 1.13, 0.51], outline: 1.03 });
  const endCapGeo = new THREE.BoxGeometry(0.05, 0.19, 0.13);
  addPart(THREE, helpers, g, endCapGeo, MAT.steelDark, { pos: [-1.64, 1.13, 0.51], outline: 1.05 });
  addPart(THREE, helpers, g, endCapGeo, MAT.steelDark, { pos: [1.64, 1.13, 0.51], outline: 1.05 });

  // 2 crisp striped orange/white rally safety cones flanking outer ends
  const coneBaseGeo = new THREE.BoxGeometry(0.32, 0.055, 0.32);
  const coneBodyGeo = new THREE.CylinderGeometry(0.032, 0.132, 0.62, 8);
  const coneBandLowGeo = new THREE.CylinderGeometry(0.088, 0.106, 0.105, 8);
  const coneBandHighGeo = new THREE.CylinderGeometry(0.054, 0.072, 0.105, 8);

  [-1.70, 1.70].forEach((cx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, 0.38);
    addPart(THREE, helpers, cg, coneBaseGeo, MAT.rubber, { pos: [0, 0.0275, 0], outline: 1.05 });
    addPart(THREE, helpers, cg, coneBodyGeo, MAT.orangeCone, { pos: [0, 0.055 + 0.31, 0], outline: 1.045 });
    addMesh(THREE, cg, coneBandLowGeo, MAT.whiteRally, { pos: [0, 0.255, 0] });
    addMesh(THREE, cg, coneBandHighGeo, MAT.whiteRally, { pos: [0, 0.465, 0] });
    g.add(cg);
  });

  return g;
}

/**
 * 2. HERO TURN CHEVRON SIGN
 * Footprint: width ~2.0m, height ~2.25m, minY = 0, chevron face points +Z.
 * castShadow = true ONLY on the main board.
 */
export function buildTurnChevronHero(THREE, helpers, dir = 'right') {
  const MAT = helpers.MAT;
  const { amberLamp, sandbagTan } = getExtraMats(THREE, MAT);
  const g = new THREE.Group();
  g.name = dir === 'left' ? 'TurnChevronHero_Left' : 'TurnChevronHero_Right';

  const legX = [-0.58, 0.58];
  const legGeo = new THREE.CylinderGeometry(0.052, 0.056, 1.94, 8);
  const footGeo = new THREE.BoxGeometry(0.24, 0.032, 0.26);
  const rearFootGeo = new THREE.BoxGeometry(0.22, 0.032, 0.22);
  const boltGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.03, 6);
  const sandbagGeo = createSandbagGeometry(THREE);
  const tieGeo = new THREE.BoxGeometry(0.05, 0.04, 0.14);

  legX.forEach((px) => {
    // Front galvanized steel leg
    addPart(THREE, helpers, g, legGeo, MAT.steelLight, { pos: [px, 0.99, 0], outline: 1.05 });

    // Bolted front ground footplate
    addPart(THREE, helpers, g, footGeo, MAT.steelDark, { pos: [px, 0.016, 0], outline: 1.05 });
    [[-0.08, -0.09], [0.08, -0.09], [-0.08, 0.09], [0.08, 0.09]].forEach(([bx, bz]) => {
      addMesh(THREE, g, boltGeo, MAT.steelLight, { pos: [px + bx, 0.036, bz] });
    });

    // Angled rear stabilizing strut + lower cross-brace (A-frame)
    addStrut(
      THREE, helpers, g,
      new THREE.Vector3(px, 1.62, -0.04),
      new THREE.Vector3(px, 0.055, -0.74),
      0.032, MAT.steelLight, 6, 1.06
    );
    addStrut(
      THREE, helpers, g,
      new THREE.Vector3(px, 0.42, -0.03),
      new THREE.Vector3(px, 0.42, -0.58),
      0.025, MAT.steelDark, 6, 1.06
    );

    // Rear ground footplate + sculpted tan canvas sandbag
    addPart(THREE, helpers, g, rearFootGeo, MAT.steelDark, { pos: [px, 0.016, -0.76], outline: 1.05 });
    addPart(THREE, helpers, g, sandbagGeo, sandbagTan, {
      pos: [px, 0.03, -0.74],
      rot: [0, px < 0 ? 0.14 : -0.14, 0],
      outline: 1.04,
    });
    // Cinch tie on sandbag end
    addMesh(THREE, g, tieGeo, MAT.steelDark, { pos: [px + (px < 0 ? 0.17 : -0.17), 0.065, -0.74] });
  });

  // Heavy beveled steel-framed chevron board (1.96 x 0.98m)
  const boardW = 1.96;
  const boardH = 0.98;
  const boardD = 0.09;
  const boardGrp = new THREE.Group();
  boardGrp.position.set(0, 1.48, 0.07);
  g.add(boardGrp);

  // Main solid backing board (ONLY castShadow = true mesh)
  const boardGeo = new THREE.BoxGeometry(boardW, boardH, boardD);
  addPart(THREE, helpers, boardGrp, boardGeo, MAT.steelDark, {
    pos: [0, 0, 0],
    outline: 1.028,
    castShadow: true,
  });

  // Raised beveled perimeter frame rails
  addBevelFrame(THREE, helpers, boardGrp, boardW, boardH, 0.028, 0.055, 0.062, MAT.steelLight);

  // Crisp +Z chevron decal face
  const matFace = dir === 'left' ? MAT.chevronLeft : MAT.chevronRight;
  const faceGeo = new THREE.PlaneGeometry(boardW - 0.12, boardH - 0.12);
  addMesh(THREE, boardGrp, faceGeo, matFace, {
    pos: [0, 0, boardD * 0.5 + 0.016],
    castShadow: false,
    receiveShadow: true,
  });

  // Rear horizontal steel mounting channels + clamp collars
  const chanGeo = new THREE.BoxGeometry(1.74, 0.07, 0.055);
  const collarGeo = new THREE.BoxGeometry(0.14, 0.10, 0.12);
  [-0.24, 0.24].forEach((ry) => {
    addPart(THREE, helpers, boardGrp, chanGeo, MAT.steelDark, { pos: [0, ry, -0.065], outline: 1.04 });
    legX.forEach((px) => {
      addMesh(THREE, boardGrp, collarGeo, MAT.steelLight, { pos: [px, ry, -0.075] });
    });
  });

  // Twin top-mounted amber rally warning flasher beacons
  const stalkGeo = new THREE.CylinderGeometry(0.032, 0.04, 0.07, 6);
  const housingGeo = new THREE.CylinderGeometry(0.095, 0.105, 0.09, 8);
  const bezelGeo = new THREE.CylinderGeometry(0.102, 0.102, 0.028, 8);
  const lensGeo = new THREE.CylinderGeometry(0.078, 0.088, 0.095, 8);
  const domeGeo = new THREE.SphereGeometry(0.078, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);

  [-0.68, 0.68].forEach((bx) => {
    const bg = new THREE.Group();
    bg.position.set(bx, boardH * 0.5 + 0.01, 0.0);
    addPart(THREE, helpers, bg, stalkGeo, MAT.steelDark, { pos: [0, 0.035, 0], outline: 1.06 });
    addPart(THREE, helpers, bg, housingGeo, MAT.steelDark, { pos: [0, 0.11, 0], outline: 1.05 });
    addMesh(THREE, bg, bezelGeo, MAT.steelLight, { pos: [0, 0.162, 0] });
    addMesh(THREE, bg, lensGeo, amberLamp, { pos: [0, 0.205, 0] });
    addMesh(THREE, bg, domeGeo, amberLamp, { pos: [0, 0.248, 0], scale: [1, 0.45, 1] });
    boardGrp.add(bg);
  });

  return g;
}

/**
 * 3. HERO 100m COUNTDOWN SIGN
 * Footprint: width ~0.95m, height ~3.10m, minY = 0, faces +Z.
 * castShadow = true ONLY on the 2 sign boards.
 */
export function buildDist100SignHero(THREE, helpers) {
  const MAT = helpers.MAT;
  const { amberLamp } = getExtraMats(THREE, MAT);
  const g = new THREE.Group();
  g.name = 'Dist100SignHero';

  // Chamfered concrete footing block (4-sided frustum rotated 45°)
  const plinthGeo = new THREE.CylinderGeometry(0.24, 0.31, 0.24, 4);
  addPart(THREE, helpers, g, plinthGeo, MAT.concrete, {
    pos: [0, 0.12, 0],
    rot: [0, Math.PI / 4, 0],
    outline: 1.04,
  });

  // Red/white hazard base collar above footing
  const collarGeo = new THREE.CylinderGeometry(0.098, 0.12, 0.16, 8);
  addPart(THREE, helpers, g, collarGeo, MAT.hazard, { pos: [0, 0.32, 0], outline: 1.05 });

  // Sturdy steel main post
  const postGeo = new THREE.CylinderGeometry(0.052, 0.058, 2.74, 8);
  addPart(THREE, helpers, g, postGeo, MAT.steelDark, { pos: [0, 1.59, 0], outline: 1.045 });

  // Mounting U-clamps behind both boards + hex clamp bolts
  const clampBandGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.065, 8);
  const clampBracketGeo = new THREE.BoxGeometry(0.26, 0.07, 0.05);
  const clampBoltGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.028, 6);
  clampBoltGeo.rotateX(Math.PI / 2);
  [1.06, 1.82, 2.58].forEach((cy) => {
    addPart(THREE, helpers, g, clampBandGeo, MAT.steelLight, { pos: [0, cy, 0], outline: 1.05 });
    addMesh(THREE, g, clampBracketGeo, MAT.steelLight, { pos: [0, cy, 0.025] });
    [-0.095, 0.095].forEach((bx) => {
      addMesh(THREE, g, clampBoltGeo, MAT.steelDark, { pos: [bx, cy, 0.01] });
    });
  });

  // Vertical 100m countdown board (width ~0.92m, height ~1.48m)
  const lowerW = 0.92;
  const lowerH = 1.48;
  const lowerD = 0.08;
  const lowerGrp = new THREE.Group();
  lowerGrp.position.set(0, 1.44, 0.07);
  g.add(lowerGrp);

  const lowerBoardGeo = new THREE.BoxGeometry(lowerW, lowerH, lowerD);
  addPart(THREE, helpers, lowerGrp, lowerBoardGeo, MAT.steelDark, {
    pos: [0, 0, 0],
    outline: 1.032,
    castShadow: true,
  });
  addBevelFrame(THREE, helpers, lowerGrp, lowerW, lowerH, 0.024, 0.048, 0.052, MAT.steelLight);
  [[-0.41, -0.69], [0.41, -0.69], [-0.41, 0.69], [0.41, 0.69]].forEach(([rx, ry]) => {
    addMesh(THREE, lowerGrp, clampBoltGeo, MAT.steelDark, { pos: [rx, ry, 0.054] });
  });
  const lowerFaceGeo = new THREE.PlaneGeometry(lowerW - 0.10, lowerH - 0.10);
  addMesh(THREE, lowerGrp, lowerFaceGeo, MAT.dist100, {
    pos: [0, 0, lowerD * 0.5 + 0.013],
    castShadow: false,
    receiveShadow: true,
  });

  // Top diamond warning sign (0.56 x 0.56m rotated 45° -> ~0.79m diagonal)
  const triSize = 0.56;
  const triD = 0.075;
  const triGrp = new THREE.Group();
  triGrp.position.set(0, 2.58, 0.07);
  triGrp.rotation.z = Math.PI / 4;
  g.add(triGrp);

  const triBoardGeo = new THREE.BoxGeometry(triSize, triSize, triD);
  addPart(THREE, helpers, triGrp, triBoardGeo, MAT.steelDark, {
    pos: [0, 0, 0],
    outline: 1.038,
    castShadow: true,
  });
  addBevelFrame(THREE, helpers, triGrp, triSize, triSize, 0.022, 0.042, 0.048, MAT.steelLight);
  const triFaceGeo = new THREE.PlaneGeometry(triSize - 0.09, triSize - 0.09);
  addMesh(THREE, triGrp, triFaceGeo, MAT.warnTri, {
    pos: [0, 0, triD * 0.5 + 0.012],
    castShadow: false,
    receiveShadow: true,
  });

  // Top reflective amber marker cap (reaches y ~3.10m)
  const capCollarGeo = new THREE.CylinderGeometry(0.064, 0.068, 0.05, 8);
  const capLensGeo = new THREE.CylinderGeometry(0.036, 0.056, 0.09, 6);
  const capTipGeo = new THREE.SphereGeometry(0.036, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.5);
  addPart(THREE, helpers, g, capCollarGeo, MAT.steelLight, { pos: [0, 2.96, 0], outline: 1.06 });
  addMesh(THREE, g, capLensGeo, amberLamp, { pos: [0, 3.03, 0] });
  addMesh(THREE, g, capTipGeo, amberLamp, { pos: [0, 3.072, 0], scale: [1, 0.78, 1] });

  return g;
}
