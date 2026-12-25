/**
 * GOLDEN HARVEST RALLY 3D — HayPropsHero.js
 * High-detail stylized cel-shaded countryside hero props:
 *  - buildHaystackHero(THREE, helpers, scale = 1.0)
 *  - buildHayBaleHero(THREE, helpers, scale = 1.0)
 *
 * Compatible with GoldenHarvestWorldPack.js shared materials (`helpers.M`),
 * toon gradient map (`helpers.gradMap`), and `helpers.addOutlined`.
 */

const _extraMatCache = new WeakMap();

/**
 * Cache up to 2 lightweight MeshToonMaterials derived from `helpers.gradMap`
 * for rich multi-tone golden straw layering.
 */
function getHayExtras(THREE, helpers) {
  let cached = _extraMatCache.get(helpers);
  if (cached) return cached;
  const gradMap = helpers && helpers.gradMap ? helpers.gradMap : null;
  cached = {
    hayBright: new THREE.MeshToonMaterial({ color: 0xf7cf5c, gradientMap: gradMap }),
    hayShadow: new THREE.MeshToonMaterial({ color: 0xc9932c, gradientMap: gradMap }),
  };
  Object.values(cached).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  _extraMatCache.set(helpers, cached);
  return cached;
}

/**
 * Wrap an outlined volume in its own positioned/rotated THREE.Group so that
 * BackSide ink outlines stay centered even when `addOutlined` adds ink as a sibling.
 */
function makeOutlinedPart(THREE, helpers, geo, mat, scaleOut = 1.045, castShadow = false) {
  const wrap = new THREE.Group();
  helpers.addOutlined(wrap, geo, mat, scaleOut, castShadow);
  return wrap;
}

/**
 * Shared stylized 4-sided tapered straw tuft wedge (low-poly, organic flare).
 */
function createStrawTuftGeo(THREE, width = 0.24, height = 0.08, length = 0.34) {
  const geo = new THREE.ConeGeometry(width * 0.55, length, 4, 1);
  // Orient wedge pointing along +Z, base at z = 0, flattened vertically
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, length * 0.45);
  geo.scale(1.0, height / (width * 0.55), 1.0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a deterministic organically wobbled LatheGeometry from profile points
 * `[[r, y], ...]`, centered vertically around `centerY` for balanced ink outlines.
 */
function createOrganicLathe(THREE, profile, radialSegs, centerY, wobbleAmp = 0.04, wobbleSeed = 0.0) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y - centerY));
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.03) continue;
    const angle = Math.atan2(z, x);
    // Use integer harmonic multipliers so the seam at angle = ±PI matches cleanly
    const n1 = Math.sin(angle * 3 + y * 2.1 + wobbleSeed);
    const n2 = Math.cos(angle * 5 - y * 3.4 + wobbleSeed * 1.7);
    const factor = 1.0 + (n1 * 0.65 + n2 * 0.35) * wobbleAmp;
    pos.setX(i, x * factor);
    pos.setZ(i, z * factor);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * 1. Rustic Nordic/European Thatched Haystack Hero Prop
 *    - Footprint radius: ~1.55m
 *    - Height: ~3.2m (central stook pole peeks slightly above peak)
 *    - Sits cleanly on y = 0
 *    - Budget: ~900–1,800 tris (castShadow = true ONLY on main haystack body)
 */
export function buildHaystackHero(THREE, helpers, scale = 1.0) {
  const root = new THREE.Group();
  const M = helpers.M;
  const extra = getHayExtras(THREE, helpers);

  const mainCenterY = 1.42;

  // --- 1. Main sculpted organic thatched straw body (castShadow = true ONLY here) ---
  const mainProfile = [
    [1.36, 0.00], // grounded skirt edge
    [1.54, 0.34], // wide flared base
    [1.30, 0.84], // tapered lower wall
    [1.10, 1.18], // cinched waist
    [1.48, 1.38], // overhanging thatched eaves skirt
    [1.26, 1.78], // lower dome slope
    [0.86, 2.34], // upper dome shoulder
    [0.34, 2.74], // tapered peak neck
    [0.08, 2.88], // top collar
  ];
  const mainGeo = createOrganicLathe(THREE, mainProfile, 11, mainCenterY, 0.042, 0.6);
  const mainWrap = makeOutlinedPart(THREE, helpers, mainGeo, M.hayGold, 1.045, true);
  mainWrap.position.y = mainCenterY;
  root.add(mainWrap);

  // --- 2. Multi-tone golden straw layering (no extra outline, hugs main body) ---
  const shadowSkirtProfile = [
    [1.40, 0.00],
    [1.55, 0.30],
    [1.42, 0.56],
  ];
  const shadowSkirtGeo = createOrganicLathe(THREE, shadowSkirtProfile, 11, 0.28, 0.045, 1.4);
  const shadowSkirt = new THREE.Mesh(shadowSkirtGeo, extra.hayShadow);
  shadowSkirt.position.y = 0.28;
  shadowSkirt.receiveShadow = true;
  root.add(shadowSkirt);

  const brightEaveProfile = [
    [1.50, 1.39],
    [1.28, 1.80],
    [0.89, 2.32],
  ];
  const brightEaveGeo = createOrganicLathe(THREE, brightEaveProfile, 11, 1.85, 0.038, 2.1);
  const brightEave = new THREE.Mesh(brightEaveGeo, extra.hayBright);
  brightEave.position.y = 1.85;
  brightEave.receiveShadow = true;
  root.add(brightEave);

  // Woven straw crown cap at the peak
  const crownCapGeo = new THREE.CylinderGeometry(0.18, 0.44, 0.32, 8);
  const crownCap = makeOutlinedPart(THREE, helpers, crownCapGeo, extra.hayBright, 1.06, false);
  crownCap.position.y = 2.76;
  root.add(crownCap);

  // --- 3. Protruding stylized straw tuft wedges (base, eave overhang, crown) ---
  const tuftGeo = createStrawTuftGeo(THREE, 0.26, 0.085, 0.36);

  // Base tufts (6 around lower skirt)
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.18;
    const mat = i % 2 === 0 ? extra.hayBright : extra.hayShadow;
    const tuft = new THREE.Mesh(tuftGeo, mat);
    tuft.position.set(Math.cos(a) * 1.36, 0.20 + (i % 2) * 0.08, Math.sin(a) * 1.36);
    tuft.rotation.y = -a + Math.PI / 2;
    tuft.rotation.x = 0.18 + (i % 3) * 0.08;
    tuft.scale.setScalar(0.95 + (i % 2) * 0.22);
    root.add(tuft);
  }

  // Eave overhang tufts (7 tucked under/along thatched eaves)
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.42;
    const mat = i % 2 === 0 ? extra.hayBright : M.hayGold;
    const tuft = new THREE.Mesh(tuftGeo, mat);
    tuft.position.set(Math.cos(a) * 1.32, 1.36 + (i % 2) * 0.05, Math.sin(a) * 1.32);
    tuft.rotation.y = -a + Math.PI / 2;
    tuft.rotation.x = 0.34;
    tuft.scale.setScalar(1.0 + (i % 3) * 0.12);
    root.add(tuft);
  }

  // Crown tufts (4 framing the peak)
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const tuft = new THREE.Mesh(tuftGeo, extra.hayBright);
    tuft.position.set(Math.cos(a) * 0.30, 2.66, Math.sin(a) * 0.30);
    tuft.rotation.y = -a + Math.PI / 2;
    tuft.rotation.x = -0.35;
    tuft.scale.setScalar(0.76);
    root.add(tuft);
  }

  // --- 4. Rustic central wooden stook pole poking above the thatched peak ---
  // Starts slightly above y = 0 inside the haystack so the BackSide ink doesn't poke deep below ground
  const poleGeo = new THREE.CylinderGeometry(0.055, 0.085, 3.08, 6);
  const poleWrap = makeOutlinedPart(THREE, helpers, poleGeo, M.woodDark, 1.09, false);
  poleWrap.position.y = 1.68;
  root.add(poleWrap);

  // Small iron collar ring near peak
  const collarGeo = new THREE.TorusGeometry(0.095, 0.022, 4, 8);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, M.ironBolt);
  collar.position.y = 2.91;
  root.add(collar);

  // Crown twine tie
  const crownTieGeo = new THREE.TorusGeometry(0.32, 0.036, 4, 10);
  crownTieGeo.rotateX(Math.PI / 2);
  const crownTie = new THREE.Mesh(crownTieGeo, M.hayBand);
  crownTie.position.y = 2.62;
  root.add(crownTie);

  // --- 5. Criss-cross rope/twine net bands + 4 hanging stone counterweights ---
  const waistBandGeo = new THREE.TorusGeometry(1.13, 0.048, 5, 12);
  waistBandGeo.rotateX(Math.PI / 2);
  const waistBand = new THREE.Mesh(waistBandGeo, M.hayBand);
  waistBand.position.y = 1.18;
  root.add(waistBand);

  const stoneGeo = new THREE.BoxGeometry(0.16, 0.14, 0.14);
  const dropRopeGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.44, 4);

  // Two draped criss-cross arcs over the dome
  for (let i = 0; i < 2; i++) {
    const yaw = i * (Math.PI / 2) + 0.35;
    const arcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.46, 1.32, 0),
      new THREE.Vector3(-1.32, 1.76, 0),
      new THREE.Vector3(-0.88, 2.34, 0),
      new THREE.Vector3(0.0, 2.90, 0),
      new THREE.Vector3(0.88, 2.34, 0),
      new THREE.Vector3(1.32, 1.76, 0),
      new THREE.Vector3(1.46, 1.32, 0),
    ]);
    const arcGeo = new THREE.TubeGeometry(arcCurve, 12, 0.032, 4, false);
    const arcMesh = new THREE.Mesh(arcGeo, M.hayBand);
    arcMesh.rotation.y = yaw;
    root.add(arcMesh);

    // Dangling rope tails + stone counterweights at both ends of each arc
    for (const side of [-1, 1]) {
      const anchor = new THREE.Group();
      anchor.rotation.y = yaw;

      const tail = new THREE.Mesh(dropRopeGeo, M.hayBand);
      tail.position.set(side * 1.46, 1.11, 0);
      anchor.add(tail);

      const stoneWrap = makeOutlinedPart(THREE, helpers, stoneGeo, M.postFooting, 1.12, false);
      stoneWrap.position.set(side * 1.46, 0.87, 0);
      stoneWrap.rotation.set(0.18 * side, 0.45 * i, 0.22);
      anchor.add(stoneWrap);

      root.add(anchor);
    }
  }

  // --- 6. Leaning rustic wooden farm ladder (5 rungs) ---
  const ladderGroup = new THREE.Group();
  const railLen = 2.34;
  const railSpread = 0.24;
  const railGeo = new THREE.BoxGeometry(0.075, railLen, 0.085);
  const rungGeo = new THREE.BoxGeometry(railSpread * 2 + 0.06, 0.055, 0.065);

  for (const sx of [-railSpread, railSpread]) {
    const rail = makeOutlinedPart(THREE, helpers, railGeo, M.woodWarm, 1.08, false);
    rail.position.set(sx, railLen * 0.5, 0);
    ladderGroup.add(rail);
  }
  for (let r = 0; r < 5; r++) {
    const ry = 0.34 + r * 0.42;
    const rung = makeOutlinedPart(THREE, helpers, rungGeo, M.woodBrace, 1.08, false);
    rung.position.set(0, ry, 0);
    ladderGroup.add(rung);
  }

  // Lean naturally against the haystack eave with bottom feet resting on y = 0
  const ladderYaw = 0.78;
  ladderGroup.rotation.order = 'YXZ';
  ladderGroup.rotation.y = ladderYaw;
  ladderGroup.rotation.x = -0.34; // leans backward toward center (-Z local -> inward)
  ladderGroup.position.set(Math.sin(ladderYaw) * 1.88, 0.04, Math.cos(ladderYaw) * 1.88);
  root.add(ladderGroup);

  // --- 7. Companion loose hay bundle tucked beside the base ---
  const bundleGroup = new THREE.Group();
  const bundleGeo = new THREE.CylinderGeometry(0.26, 0.28, 0.54, 7);
  bundleGeo.rotateZ(Math.PI / 2);
  const bundleBody = makeOutlinedPart(THREE, helpers, bundleGeo, M.hayGold, 1.06, false);
  bundleGroup.add(bundleBody);

  const bundleBandGeo = new THREE.TorusGeometry(0.275, 0.026, 4, 8);
  bundleBandGeo.rotateY(Math.PI / 2);
  const bundleBand = new THREE.Mesh(bundleBandGeo, M.hayBand);
  bundleGroup.add(bundleBand);

  const miniTuftGeo = createStrawTuftGeo(THREE, 0.18, 0.06, 0.22);
  for (const sx of [-1, 1]) {
    const mt = new THREE.Mesh(miniTuftGeo, extra.hayBright);
    mt.position.set(sx * 0.24, 0.04, 0.02);
    mt.rotation.y = sx * (Math.PI / 2);
    mt.rotation.x = 0.15;
    bundleGroup.add(mt);
  }
  bundleGroup.position.set(-1.32, 0.30, 0.96);
  bundleGroup.rotation.y = -0.52;
  root.add(bundleGroup);

  root.scale.setScalar(scale);
  return root;
}

/**
 * 2. Rolled Cylindrical Hay Bale Hero Prop
 *    - Lies horizontally along X axis
 *    - Radius: ~0.89m, length: ~1.58m
 *    - Sits cleanly on y = 0
 *    - Budget: ~450–950 tris (castShadow = false for mobile performance)
 */
export function buildHayBaleHero(THREE, helpers, scale = 1.0) {
  const root = new THREE.Group();
  const M = helpers.M;
  const extra = getHayExtras(THREE, helpers);

  const centerY = 0.915;
  const halfLen = 0.79;

  // --- 1. Organically faceted rolled straw barrel (along X axis) ---
  // Lathe revolves around Y, so rotateZ(-PI/2) aligns it along X.
  const barrelProfile = [
    [0.84, -halfLen],
    [0.89, -0.56],
    [0.87, -0.28],
    [0.905, 0.00],
    [0.87, 0.28],
    [0.89, 0.56],
    [0.84, halfLen],
  ];
  const barrelGeo = createOrganicLathe(THREE, barrelProfile, 12, 0.0, 0.022, 0.9);
  barrelGeo.rotateZ(-Math.PI / 2);
  const barrelWrap = makeOutlinedPart(THREE, helpers, barrelGeo, M.hayGold, 1.045, false);
  barrelWrap.position.y = centerY;
  root.add(barrelWrap);

  // --- 2. Stepped concentric spiral end-faces on BOTH ±X ends ---
  const ringOuterGeo = new THREE.RingGeometry(0.58, 0.845, 12, 1);
  const ringMidGeo = new THREE.RingGeometry(0.35, 0.585, 12, 1);
  const ringInnerGeo = new THREE.RingGeometry(0.15, 0.355, 12, 1);
  const coreDiskGeo = new THREE.CircleGeometry(0.155, 10);
  const spiralTabGeo = new THREE.BoxGeometry(0.04, 0.055, 0.26);

  for (const sx of [-1, 1]) {
    const face = new THREE.Group();
    face.position.set(sx * halfLen, centerY, 0);
    face.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;

    const rOuter = new THREE.Mesh(ringOuterGeo, M.hayGold);
    rOuter.position.z = 0.006;
    face.add(rOuter);

    const rMid = new THREE.Mesh(ringMidGeo, extra.hayShadow);
    rMid.position.z = -0.012;
    face.add(rMid);

    const rInner = new THREE.Mesh(ringInnerGeo, extra.hayBright);
    rInner.position.z = 0.016;
    face.add(rInner);

    const core = new THREE.Mesh(coreDiskGeo, M.hayBand);
    core.position.z = -0.022;
    face.add(core);

    // Subtle stepped radial spiral seam tabs so the face reads as a rolled bale
    for (let t = 0; t < 2; t++) {
      const tab = new THREE.Mesh(spiralTabGeo, t === 0 ? extra.hayBright : extra.hayShadow);
      const a = t * Math.PI + (sx > 0 ? 0.5 : 1.1);
      const rad = t === 0 ? 0.48 : 0.68;
      tab.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.02);
      tab.rotation.y = Math.PI / 2;
      tab.rotation.x = a + 0.5;
      face.add(tab);
    }

    root.add(face);
  }

  // --- 3. 3 snug twine wrap bands around the barrel + knotted tie-tabs ---
  const bandGeo = new THREE.TorusGeometry(0.905, 0.036, 4, 10);
  bandGeo.rotateY(Math.PI / 2);
  const knotGeo = new THREE.BoxGeometry(0.085, 0.065, 0.075);

  const bandXs = [-0.48, 0.0, 0.48];
  for (let i = 0; i < bandXs.length; i++) {
    const bx = bandXs[i];
    const band = new THREE.Mesh(bandGeo, M.hayBand);
    band.position.set(bx, centerY, 0);
    root.add(band);

    // Knotted tie-tab offset slightly along top-front arc
    const ka = 0.65 + i * 0.35;
    const knot = new THREE.Mesh(knotGeo, M.hayBand);
    knot.position.set(bx, centerY + Math.sin(ka) * 0.915, Math.cos(ka) * 0.915);
    knot.rotation.x = -ka;
    root.add(knot);
  }

  // --- 4. 6 protruding golden straw tuft wedges around silhouette ---
  const tuftGeo = createStrawTuftGeo(THREE, 0.24, 0.075, 0.28);
  const tuftSpecs = [
    { x: -0.62, ang: 0.42, flip: 1 },
    { x: -0.22, ang: 1.48, flip: -1 },
    { x: 0.16, ang: 2.35, flip: 1 },
    { x: 0.56, ang: 0.92, flip: 1 },
    { x: -0.45, ang: 3.12, flip: -1 },
    { x: 0.34, ang: 2.86, flip: 1 },
  ];
  for (let i = 0; i < tuftSpecs.length; i++) {
    const spec = tuftSpecs[i];
    const mat = i % 2 === 0 ? extra.hayBright : extra.hayShadow;
    const tuft = new THREE.Mesh(tuftGeo, mat);
    const r = 0.86;
    tuft.position.set(spec.x, centerY + Math.sin(spec.ang) * r, Math.cos(spec.ang) * r);
    tuft.rotation.y = spec.flip > 0 ? 0.25 : Math.PI - 0.25;
    tuft.rotation.x = -spec.ang + 0.18;
    tuft.scale.setScalar(0.9 + (i % 2) * 0.22);
    root.add(tuft);
  }

  // --- 5. Tiny loose straw scatter pad underneath at y = 0.03 ---
  const padGeo = new THREE.CylinderGeometry(0.76, 0.86, 0.035, 9);
  const pad = new THREE.Mesh(padGeo, extra.hayShadow);
  pad.position.set(0, 0.0175, 0);
  pad.scale.set(1.16, 1.0, 0.88);
  pad.receiveShadow = true;
  root.add(pad);

  root.scale.setScalar(scale);
  return root;
}
