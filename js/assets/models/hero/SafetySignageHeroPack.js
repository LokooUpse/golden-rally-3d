import { createRallyTireBarrier } from '../ultra/HeroAtmosphereVFXUltra.js';
import { createHeroRallySignUltra } from '../ultra/HeroTracksideUltra.js';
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
export function buildTireWallHero(THREE, helpers, count = 5) {
  const wall = createRallyTireBarrier(THREE, count || 5);
  wall.name = 'TireWallHero';
  return wall;
}

/**
 * 2. HERO TURN CHEVRON SIGN
 * Footprint: width ~2.0m, height ~2.25m, minY = 0, chevron face points +Z.
 * castShadow = true ONLY on the main board.
 */
export function buildTurnChevronHero(THREE, helpers, dir = 'right') {
  const sign = createHeroRallySignUltra(THREE, { direction: dir === 'left' ? 'left' : 'right' });
  sign.name = dir === 'left' ? 'TurnChevronHeroUltra_Left' : 'TurnChevronHeroUltra_Right';
  return sign;
}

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
