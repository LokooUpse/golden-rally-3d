/**
 * GOLDEN HARVEST RALLY 3D — Hero Stylized Farm Windmill
 * Self-contained ES module exporting `buildFarmWindmillHero(THREE, helpers, scale = 1.0)`.
 *
 * Compatible with GoldenHarvestWorldPack.js shared toon materials & `addOutlined`.
 * Does NOT include people, birds, or hands.
 */

const _extraMatCache = new WeakMap();

function getExtraMats(THREE, helpers) {
  const key = helpers.gradMap || helpers.M;
  if (key && _extraMatCache.has(key)) {
    return _extraMatCache.get(key);
  }
  const gradMap = helpers.gradMap || null;
  const mats = {
    windowGlow: new THREE.MeshToonMaterial({
      color: 0xffcf6e,
      emissive: 0xffa838,
      emissiveIntensity: 0.42,
      gradientMap: gradMap,
    }),
    capShingle: new THREE.MeshToonMaterial({
      color: 0xa82720,
      gradientMap: gradMap,
    }),
    stoneDark: new THREE.MeshToonMaterial({
      color: 0x9b8f7a,
      gradientMap: gradMap,
    }),
  };
  Object.values(mats).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  if (key) _extraMatCache.set(key, mats);
  return mats;
}

/**
 * Helper to place an outlined mesh inside its own centered pivot group so
 * outlines stay perfectly aligned whether `helpers.addOutlined` attaches the
 * ink mesh as a sibling (GoldenHarvestWorldPack.js) or as a child of the mesh.
 */
function addOutlinedAt(THREE, addOutlined, parent, geo, mat, opts = {}) {
  const {
    x = 0, y = 0, z = 0,
    rx = 0, ry = 0, rz = 0,
    scaleOut = 1.04,
    castShadow = false,
  } = opts;
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.set(rx, ry, rz);
  parent.add(holder);
  const mesh = addOutlined(holder, geo, mat, scaleOut, castShadow);
  return { holder, mesh };
}

function addPlain(THREE, parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, castShadow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Creates a hollow octagonal ring deck (for the wrap-around gallery walkway)
 * rotated so its 8 flat edges face +Z, +X, -Z, -X, and diagonals.
 */
function createOctagonRingGeo(THREE, outerR, innerR, height) {
  const shape = new THREE.Shape();
  const sides = 8;
  const offset = Math.PI / 8;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + offset;
    const x = Math.cos(a) * outerR;
    const y = Math.sin(a) * outerR;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const hole = new THREE.Path();
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + offset;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 1,
  });
  // Extrude is along +Z; rotate so the ring lies flat in XZ centered vertically on Y
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a traditional Dutch/Nordic bell/ogive windmill cap using LatheGeometry.
 */
function createOgiveCapGeo(THREE, radiusBase = 2.66, height = 2.85) {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radiusBase, 0.0),
    new THREE.Vector2(radiusBase * 0.99, height * 0.08),
    new THREE.Vector2(radiusBase * 0.91, height * 0.24),
    new THREE.Vector2(radiusBase * 0.78, height * 0.44),
    new THREE.Vector2(radiusBase * 0.58, height * 0.64),
    new THREE.Vector2(radiusBase * 0.34, height * 0.82),
    new THREE.Vector2(radiusBase * 0.14, height * 0.94),
    new THREE.Vector2(0.0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.rotateY(Math.PI / 8); // Align flat facets with +Z, +X, -Z, -X
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tapered wooden spar (4-sided prism slightly narrower at the tip).
 */
function createTaperedSparGeo(THREE, baseW, tipW, length, depth) {
  const geo = new THREE.BoxGeometry(1, length, depth, 1, 1, 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = (y + length * 0.5) / length; // 0 = base, 1 = tip
    const w = baseW + (tipW - baseW) * t;
    pos.setX(i, pos.getX(i) * w);
    pos.setZ(i, pos.getZ(i) * (1 - t * 0.28));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a recessed arched doorway with stone surround, lintel, and oak door leaf.
 */
function addArchedDoorway(THREE, parent, M, E, faceZ, baseY) {
  const doorG = new THREE.Group();
  doorG.position.set(0, baseY, faceZ);
  parent.add(doorG);

  const innerW = 1.18;
  const jambH = 1.56;
  const archR = innerW * 0.5;

  // Stone threshold sill
  addPlain(THREE, doorG, new THREE.BoxGeometry(1.76, 0.16, 0.50), E.stoneDark, 0, 0.08, 0.08);

  // Left & right stone surround jambs
  for (const sx of [-1, 1]) {
    addPlain(THREE, doorG, new THREE.BoxGeometry(0.28, jambH, 0.34), E.stoneDark, sx * (innerW * 0.5 + 0.14), jambH * 0.5 + 0.14, 0.08);
    // Quoined accent blocks on outer jamb edges
    addPlain(THREE, doorG, new THREE.BoxGeometry(0.36, 0.28, 0.38), M.postFooting, sx * (innerW * 0.5 + 0.18), 0.52, 0.08);
    addPlain(THREE, doorG, new THREE.BoxGeometry(0.36, 0.28, 0.38), M.postFooting, sx * (innerW * 0.5 + 0.18), 1.24, 0.08);
  }

  // Arched stone voussoir ring above the door
  const archCenterY = jambH + 0.14;
  const archGeo = new THREE.TorusGeometry(archR + 0.14, 0.14, 6, 10, Math.PI);
  addPlain(THREE, doorG, archGeo, E.stoneDark, 0, archCenterY, 0.08);

  // Keystone block at top of arch
  addPlain(THREE, doorG, new THREE.BoxGeometry(0.28, 0.34, 0.40), M.postFooting, 0, archCenterY + archR + 0.15, 0.10);

  // Projecting heavy oak lintel beam above the arch
  addPlain(THREE, doorG, new THREE.BoxGeometry(1.92, 0.20, 0.40), M.woodDark, 0, archCenterY + archR + 0.40, 0.14);

  // Recessed dark timber door frame & planked leaf
  addPlain(THREE, doorG, new THREE.BoxGeometry(innerW + 0.04, jambH, 0.16), M.woodDark, 0, jambH * 0.5 + 0.14, -0.06);
  const archLeaf = new THREE.CylinderGeometry(archR, archR, 0.16, 10, 1, false, 0, Math.PI);
  archLeaf.rotateZ(Math.PI / 2);
  archLeaf.rotateY(Math.PI / 2);
  addPlain(THREE, doorG, archLeaf, M.woodDark, 0, archCenterY, -0.06);

  // Vertical plank battens (subtle depth)
  for (const px of [-0.36, 0, 0.36]) {
    addPlain(THREE, doorG, new THREE.BoxGeometry(0.05, jambH + 0.18, 0.04), M.ironBolt, px, jambH * 0.5 + 0.22, 0.02);
  }

  // Forged iron strap hinges (left side)
  for (const hy of [0.56, 1.34]) {
    addPlain(THREE, doorG, new THREE.BoxGeometry(0.76, 0.09, 0.05), M.ironBolt, -0.22, hy, 0.04);
    addPlain(THREE, doorG, new THREE.BoxGeometry(0.11, 0.13, 0.07), M.ironBolt, -0.52, hy, 0.04);
  }

  // Iron latch bar & handle ring (right side)
  addPlain(THREE, doorG, new THREE.BoxGeometry(0.18, 0.10, 0.06), M.ironBolt, 0.38, 0.98, 0.04);
  addPlain(THREE, doorG, new THREE.TorusGeometry(0.075, 0.02, 5, 8), M.ironBolt, 0.38, 0.90, 0.07);
}

/**
 * Builds a recessed multi-pane window with stone sill, cream mullions & warm glow.
 */
function addRecessedWindow(THREE, parent, M, E, angle, y, towerApothem, towerSlope) {
  const winG = new THREE.Group();
  winG.rotation.y = angle;
  const inner = new THREE.Group();
  inner.position.set(0, y, towerApothem);
  inner.rotation.x = -towerSlope; // Match tower wall batter
  winG.add(inner);
  parent.add(winG);

  const w = 0.86;
  const h = 1.04;

  // Stone surround frame (top & sides)
  addPlain(THREE, inner, new THREE.BoxGeometry(w + 0.24, 0.16, 0.22), E.stoneDark, 0, h * 0.5 + 0.06, 0.05);
  for (const sx of [-1, 1]) {
    addPlain(THREE, inner, new THREE.BoxGeometry(0.14, h + 0.04, 0.18), E.stoneDark, sx * (w * 0.5 + 0.06), 0, 0.03);
  }
  // Projecting stone sill
  addPlain(THREE, inner, new THREE.BoxGeometry(w + 0.34, 0.15, 0.32), M.postFooting, 0, -h * 0.5 - 0.06, 0.09);

  // Outer cream trim frame
  addPlain(THREE, inner, new THREE.BoxGeometry(w, 0.08, 0.10), M.creamTrim, 0, h * 0.5 - 0.03, 0.0);
  addPlain(THREE, inner, new THREE.BoxGeometry(w, 0.08, 0.10), M.creamTrim, 0, -h * 0.5 + 0.03, 0.0);
  addPlain(THREE, inner, new THREE.BoxGeometry(0.08, h, 0.10), M.creamTrim, -w * 0.5 + 0.03, 0, 0.0);
  addPlain(THREE, inner, new THREE.BoxGeometry(0.08, h, 0.10), M.creamTrim, w * 0.5 - 0.03, 0, 0.0);

  // Recessed warm amber glowing glass pane
  addPlain(THREE, inner, new THREE.BoxGeometry(w - 0.10, h - 0.10, 0.06), E.windowGlow, 0, 0, -0.03);

  // Cream cross-mullions (2 vertical? crisp 4-pane cross reads best from rally speed)
  addPlain(THREE, inner, new THREE.BoxGeometry(0.065, h - 0.08, 0.08), M.creamTrim, 0, 0, 0.01);
  addPlain(THREE, inner, new THREE.BoxGeometry(w - 0.08, 0.065, 0.08), M.creamTrim, 0, 0.04, 0.01);
}

/**
 * Builds the Hero 4-Sail Stylized Nordic/Dutch Farm Windmill.
 *
 * @param {typeof import('three')} THREE
 * @param {{
 *   M: Record<string, any>,
 *   gradMap?: any,
 *   addOutlined: (parent: any, geo: any, mat: any, scaleOut?: number, castShadow?: boolean) => any,
 *   registerWindmillRotor?: (rotor: any) => void,
 * }} helpers
 * @param {number} scale
 */
export function buildFarmWindmillHero(THREE, helpers, scale = 1.0) {
  const { M, addOutlined } = helpers;
  const E = getExtraMats(THREE, helpers);
  const g = new THREE.Group();
  const OCT = Math.PI / 8;
  const COS_OCT = Math.cos(OCT);

  // --- Shared tower profile constants ---
  const towerBotY = 1.25;
  const towerTopY = 9.35;
  const towerH = towerTopY - towerBotY; // 8.10m
  const towerBotR = 3.04;
  const towerTopR = 2.18;
  const towerSlope = Math.atan2((towerBotR - towerTopR) * COS_OCT, towerH);
  const rAtY = (y) => towerBotR + (towerTopR - towerBotR) * ((y - towerBotY) / towerH);
  const apothemAtY = (y) => rAtY(y) * COS_OCT;

  // =========================================================================
  // 1. HEAVY OCTAGONAL STEPPED STONE FOUNDATION PLINTH (y = 0 .. 1.38)
  // =========================================================================
  addOutlinedAt(
    THREE, addOutlined, g,
    new THREE.CylinderGeometry(3.42, 3.54, 0.48, 8),
    E.stoneDark,
    { y: 0.24, ry: OCT, scaleOut: 1.032, castShadow: true }
  );

  addOutlinedAt(
    THREE, addOutlined, g,
    new THREE.CylinderGeometry(3.16, 3.34, 0.84, 8),
    M.postFooting,
    { y: 0.88, ry: OCT, scaleOut: 1.030, castShadow: true }
  );

  // Plinth top cornice lip
  addPlain(
    THREE, g,
    new THREE.CylinderGeometry(3.12, 3.28, 0.16, 8),
    E.stoneDark,
    0, 1.34, 0, 0, OCT, 0, false
  );

  // 8 angled corner stone buttresses (at octagon vertices)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + OCT;
    const buttress = new THREE.BoxGeometry(0.46, 1.10, 0.44);
    addPlain(
      THREE, g, buttress, E.stoneDark,
      Math.sin(a) * 3.16, 0.60, Math.cos(a) * 3.16,
      0.14, a, 0, false
    );
  }

  // 2 stone entrance steps at the front (+Z)
  addPlain(THREE, g, new THREE.BoxGeometry(2.04, 0.22, 0.52), E.stoneDark, 0, 0.11, 3.52, 0, 0, 0, false);
  addPlain(THREE, g, new THREE.BoxGeometry(1.76, 0.24, 0.44), M.postFooting, 0, 0.34, 3.28, 0, 0, 0, false);

  // =========================================================================
  // 2. TAPERED OCTAGONAL STUCCO/STONE TOWER (y = 1.25 .. 9.35)
  // =========================================================================
  addOutlinedAt(
    THREE, addOutlined, g,
    new THREE.CylinderGeometry(towerTopR, towerBotR, towerH, 8),
    M.stoneWall,
    { y: (towerBotY + towerTopY) * 0.5, ry: OCT, scaleOut: 1.032, castShadow: true }
  );

  // Decorative dark timber collar rings hugging the tower
  const collarHeights = [
    { y: 1.48, h: 0.20, pad: 0.08 },
    { y: 3.18, h: 0.20, pad: 0.09 },
    { y: 6.18, h: 0.20, pad: 0.08 },
    { y: 9.20, h: 0.28, pad: 0.14 },
  ];
  for (const c of collarHeights) {
    const r = rAtY(c.y) + c.pad;
    addPlain(
      THREE, g,
      new THREE.CylinderGeometry(r - 0.02, r + 0.02, c.h, 8),
      M.woodDark,
      0, c.y, 0, 0, OCT, 0, false
    );
  }

  // Corner stone quoins at the 8 edges of the lower & mid tower
  const quoinRows = [2.05, 4.45, 5.15, 7.15, 7.85];
  for (let rIdx = 0; rIdx < quoinRows.length; rIdx++) {
    const qy = quoinRows[rIdx];
    const qr = rAtY(qy) - 0.04;
    const qW = rIdx % 2 === 0 ? 0.38 : 0.28;
    const qD = rIdx % 2 === 0 ? 0.28 : 0.38;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + OCT;
      addPlain(
        THREE, g,
        new THREE.BoxGeometry(qW, 0.34, qD),
        E.stoneDark,
        Math.sin(a) * qr, qy, Math.cos(a) * qr,
        0, a, 0, false
      );
    }
  }

  // Recessed arched heavy oak doorway on the front (+Z) face
  const doorBaseY = 0.44;
  addArchedDoorway(THREE, g, M, E, apothemAtY(1.65) + 0.02, doorBaseY);

  // 3 staggered recessed multi-pane windows with stone sills & warm amber glow
  const windows = [
    { angle: Math.PI / 4, y: 5.25 },        // Front-right (above gallery)
    { angle: -Math.PI / 4, y: 6.75 },       // Front-left (higher, staggered)
    { angle: Math.PI, y: 5.35 },            // Rear face (visible from behind)
  ];
  for (const w of windows) {
    addRecessedWindow(THREE, g, M, E, w.angle, w.y, apothemAtY(w.y), towerSlope);
  }

  // =========================================================================
  // 3. WRAP-AROUND WOODEN TIMBER GALLERY / BALCONY DECK (y = 3.36)
  // =========================================================================
  const deckY = 3.36;
  const deckOuterR = 3.82;
  const deckInnerR = rAtY(deckY) - 0.14;
  const deckGeo = createOctagonRingGeo(THREE, deckOuterR, deckInnerR, 0.22);
  addOutlinedAt(
    THREE, addOutlined, g,
    deckGeo,
    M.woodWarm,
    { y: deckY, scaleOut: 1.022, castShadow: true }
  );

  // Outer fascia trim ring around deck edge
  const fasciaGeo = createOctagonRingGeo(THREE, deckOuterR + 0.06, deckOuterR - 0.05, 0.26);
  addPlain(THREE, g, fasciaGeo, M.woodDark, 0, deckY, 0, 0, 0, 0, false);

  // 8 angled diagonal knee-braces supporting the gallery deck from the tower wall
  const braceMat = M.woodBrace;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + OCT;
    const innerR = rAtY(2.28) - 0.06;
    const outerR = deckOuterR - 0.24;
    const p1 = new THREE.Vector3(Math.sin(a) * innerR, 2.28, Math.cos(a) * innerR);
    const p2 = new THREE.Vector3(Math.sin(a) * outerR, deckY - 0.08, Math.cos(a) * outerR);
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.18, len, 0.18), braceMat);
    brace.position.copy(mid);
    brace.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    brace.castShadow = false;
    brace.receiveShadow = true;
    g.add(brace);
  }

  // Perimeter railing: 8 corner posts, 8 mid-face posts, top & mid safety rails
  const railPostR = deckOuterR - 0.10;
  const railH = 0.94;
  const railTopY = deckY + 0.11 + railH;
  const railMidY = deckY + 0.11 + railH * 0.50;
  const postGeoCorner = new THREE.BoxGeometry(0.14, railH + 0.08, 0.14);
  const postGeoMid = new THREE.BoxGeometry(0.10, railH, 0.10);

  for (let i = 0; i < 8; i++) {
    const a1 = (i * Math.PI) / 4 + OCT;
    const a2 = ((i + 1) * Math.PI) / 4 + OCT;
    const x1 = Math.sin(a1) * railPostR;
    const z1 = Math.cos(a1) * railPostR;
    const x2 = Math.sin(a2) * railPostR;
    const z2 = Math.cos(a2) * railPostR;

    // Corner post
    addPlain(THREE, g, postGeoCorner, M.woodDark, x1, deckY + 0.11 + (railH + 0.08) * 0.5, z1, 0, a1, 0, false);

    // Mid-face post
    const mx = (x1 + x2) * 0.5;
    const mz = (z1 + z2) * 0.5;
    const faceAngle = Math.atan2(x2 - x1, z2 - z1);
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    addPlain(THREE, g, postGeoMid, M.woodWarm, mx, deckY + 0.11 + railH * 0.5, mz, 0, faceAngle, 0, false);

    // Top handrail
    addPlain(THREE, g, new THREE.BoxGeometry(0.12, 0.09, segLen + 0.06), M.woodDark, mx, railTopY, mz, 0, faceAngle, 0, false);
    // Mid safety rail
    addPlain(THREE, g, new THREE.BoxGeometry(0.08, 0.07, segLen + 0.02), M.woodBrace, mx, railMidY, mz, 0, faceAngle, 0, false);
  }

  // =========================================================================
  // 4. SCULPTED TRADITIONAL DUTCH/NORDIC CAP (y = 9.25 .. 13.20)
  // =========================================================================
  // Flared eaves/curb skirt
  addOutlinedAt(
    THREE, addOutlined, g,
    new THREE.CylinderGeometry(2.42, 2.66, 0.34, 8),
    M.woodDark,
    { y: 9.40, ry: OCT, scaleOut: 1.032, castShadow: true }
  );

  // Cream decorative eaves trim band
  addPlain(THREE, g, new THREE.CylinderGeometry(2.60, 2.68, 0.12, 8), M.creamTrim, 0, 9.54, 0, 0, OCT, 0, false);

  // Curved bell/ogive roof profile (8 radial segments for crisp stylized facets!)
  const capBaseY = 9.52;
  const capH = 2.86;
  const capGeo = createOgiveCapGeo(THREE, 2.66, capH);
  addOutlinedAt(
    THREE, addOutlined, g,
    capGeo,
    E.capShingle,
    { y: capBaseY, scaleOut: 1.038, castShadow: true }
  );

  // Finial spire on top of cap (total height ~13.2m)
  const capApexY = capBaseY + capH; // 12.38
  addPlain(THREE, g, new THREE.CylinderGeometry(0.24, 0.36, 0.18, 8), M.ironBolt, 0, capApexY - 0.02, 0, 0, OCT, 0, false);
  addPlain(THREE, g, new THREE.SphereGeometry(0.20, 8, 6), M.creamTrim, 0, capApexY + 0.18, 0, 0, 0, 0, false);
  addPlain(THREE, g, new THREE.ConeGeometry(0.11, 0.72, 6), M.ironBolt, 0, capApexY + 0.56, 0, 0, 0, 0, false);

  // Front gable dormer / windshaft bearing housing (+Z)
  const dormer = new THREE.Group();
  dormer.position.set(0, 9.25, 1.98);
  g.add(dormer);
  addPlain(THREE, dormer, new THREE.BoxGeometry(1.58, 1.48, 1.24), M.barnRed, 0, 0.06, 0, 0, 0, 0, true);
  // Gable pitched roof cheeks
  for (const sx of [-1, 1]) {
    addPlain(THREE, dormer, new THREE.BoxGeometry(1.12, 0.12, 1.48), M.woodDark, sx * 0.44, 0.98, 0.06, 0, 0, -sx * 0.58, false);
    addPlain(THREE, dormer, new THREE.BoxGeometry(1.16, 0.09, 0.10), M.creamTrim, sx * 0.44, 0.98, 0.78, 0, 0, -sx * 0.58, false);
  }
  // Triangular front gable board
  const gableTri = new THREE.ConeGeometry(0.84, 0.62, 3);
  gableTri.scale(1.1, 1, 0.14);
  gableTri.rotateY(Math.PI / 6);
  addPlain(THREE, dormer, gableTri, M.creamTrim, 0, 0.92, 0.60, 0, 0, 0, false);
  // Dark iron bearing collar housing the windshaft
  addPlain(THREE, dormer, new THREE.CylinderGeometry(0.46, 0.50, 0.28, 8), M.ironBolt, 0, -0.35, 0.62, Math.PI / 2 - 0.16, 0, 0, false);

  // Rear wooden tailpole + A-frame brace extending from the back (-Z) of the cap
  const tailGroup = new THREE.Group();
  g.add(tailGroup);
  // Projecting horizontal cap beams sticking out the back
  for (const sx of [-0.52, 0.52]) {
    addPlain(THREE, tailGroup, new THREE.BoxGeometry(0.18, 0.18, 1.45), M.woodDark, sx, 9.65, -2.55, 0, 0, 0, false);
  }
  // Crossbeam tying the projecting tail beams together
  addPlain(THREE, tailGroup, new THREE.BoxGeometry(1.38, 0.18, 0.18), M.woodDark, 0, 9.65, -3.12, 0, 0, 0, false);

  // Main angled tailpole sloping from rear cap beam down toward the gallery rear edge
  const tpTop = new THREE.Vector3(0, 9.68, -3.05);
  const tpBot = new THREE.Vector3(0, 3.85, -3.95);
  const tpDir = new THREE.Vector3().subVectors(tpBot, tpTop);
  const tpLen = tpDir.length();
  const tpMid = new THREE.Vector3().addVectors(tpTop, tpBot).multiplyScalar(0.5);
  const tailPole = new THREE.Mesh(new THREE.BoxGeometry(0.22, tpLen, 0.22), M.woodDark);
  tailPole.position.copy(tpMid);
  tailPole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tpDir.normalize());
  tailPole.castShadow = false;
  tailPole.receiveShadow = true;
  tailGroup.add(tailPole);

  // A-frame side struts bracing the tailpole to the cap eaves
  for (const sx of [-1, 1]) {
    const sTop = new THREE.Vector3(sx * 1.18, 9.48, -2.05);
    const sBot = new THREE.Vector3(0, 6.25, -3.58);
    const sDir = new THREE.Vector3().subVectors(sBot, sTop);
    const sLen = sDir.length();
    const sMid = new THREE.Vector3().addVectors(sTop, sBot).multiplyScalar(0.5);
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, sLen, 0.14), M.woodBrace);
    strut.position.copy(sMid);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), sDir.normalize());
    strut.castShadow = false;
    strut.receiveShadow = true;
    tailGroup.add(strut);
  }
  // Small cross-rung tie near the lower tailpole
  addPlain(THREE, tailGroup, new THREE.BoxGeometry(1.48, 0.14, 0.14), M.woodBrace, 0, 4.18, -3.86, 0, 0, 0, false);

  // =========================================================================
  // 5. HERO 4-SAIL ROTATING ROTOR (hub around (0, 8.8, 2.78) facing +Z)
  // =========================================================================
  // Slight authentic upward windshaft tilt (~10.9 deg) so lower sails clear the gallery deck!
  const rotorMount = new THREE.Group();
  rotorMount.position.set(0, 8.80, 2.78);
  rotorMount.rotation.x = -0.19;
  g.add(rotorMount);

  const rotor = new THREE.Group();
  rotor.userData.noMerge = true;
  rotorMount.add(rotor);

  // Chamfered iron-banded wooden hub
  addOutlinedAt(
    THREE, addOutlined, rotor,
    new THREE.CylinderGeometry(0.40, 0.48, 1.02, 8),
    M.woodDark,
    { z: 0.04, rx: Math.PI / 2, scaleOut: 1.06, castShadow: true }
  );
  // Two forged iron binding bands around the hub
  for (const bz of [-0.22, 0.24]) {
    addPlain(THREE, rotor, new THREE.CylinderGeometry(0.49, 0.49, 0.12, 8), M.ironBolt, 0, 0, bz, Math.PI / 2, 0, 0, false);
  }
  // Rounded iron nose cone cap on the front of the hub
  addPlain(THREE, rotor, new THREE.SphereGeometry(0.38, 8, 6), M.ironBolt, 0, 0, 0.52, 0, 0, 0, false);

  // Reusable geometries for the 4 hero blades
  const sparLen = 5.15; // Sweeps cleanly from ~3.75m to ~13.9m with tilt
  const sparGeo = createTaperedSparGeo(THREE, 0.26, 0.14, sparLen, 0.18);
  const latticeStart = 1.15;
  const latticeEnd = 5.02;
  const latticeLen = latticeEnd - latticeStart;
  const latticeMidY = (latticeStart + latticeEnd) * 0.5;
  const sailW = 1.16;
  const battenCount = 7;

  const hemLathGeo = new THREE.BoxGeometry(0.06, latticeLen, 0.06);
  const leadingBoardGeo = new THREE.BoxGeometry(0.18, latticeLen, 0.04);
  const battenGeo = new THREE.BoxGeometry(sailW + 0.12, 0.06, 0.05);
  const sailGeo = new THREE.PlaneGeometry(sailW - 0.10, latticeLen - 0.12, 1, 2);
  const tieRibGeo = new THREE.BoxGeometry(sailW - 0.06, 0.045, 0.03);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    rotor.add(arm);

    // Alternating front/back stock offset so the two main spars cross naturally at the hub
    const zOffset = i % 2 === 0 ? 0.10 : -0.10;

    // Tapered main wooden stock/spar
    const spar = new THREE.Mesh(sparGeo, M.woodDark);
    spar.position.set(0, sparLen * 0.5, zOffset);
    spar.castShadow = true;
    spar.receiveShadow = true;
    arm.add(spar);

    // Subtle crisp ink outline on the main spar
    const sparOut = new THREE.Mesh(sparGeo, M.ink);
    sparOut.position.copy(spar.position);
    sparOut.scale.set(1.16, 1.015, 1.20);
    sparOut.castShadow = false;
    sparOut.receiveShadow = false;
    arm.add(sparOut);

    // Pitched lattice & canvas sail frame
    const frame = new THREE.Group();
    frame.position.set(0, 0, zOffset);
    frame.rotation.y = 0.22; // Authentic aerodynamic blade pitch (~12.6 deg)
    arm.add(frame);

    // Narrow leading-edge windboard on -X side of spar
    addPlain(THREE, frame, leadingBoardGeo, M.woodBrace, -0.14, latticeMidY, 0.02, 0, 0, 0, false);

    // Outer hem-lath rail on +X side
    addPlain(THREE, frame, hemLathGeo, M.woodWarm, sailW, latticeMidY, 0.0, 0, 0, 0, false);

    // 7 cross-battens spanning from spar to outer hem-lath
    for (let b = 0; b < battenCount; b++) {
      const t = b / (battenCount - 1);
      const by = latticeStart + t * latticeLen;
      addPlain(THREE, frame, battenGeo, M.woodBrace, sailW * 0.5, by, 0.0, 0, 0, 0, false);
    }

    // Cream canvas sail panel (DoubleSide so it looks solid from both sides!)
    const sail = new THREE.Mesh(sailGeo, M.sailCream);
    sail.position.set(sailW * 0.52, latticeMidY, 0.045);
    sail.castShadow = true;
    sail.receiveShadow = true;
    frame.add(sail);

    // Thin stitched tie-rope / rib accents across the canvas face
    for (let r = 0; r < 3; r++) {
      const ry = latticeStart + 0.55 + r * ((latticeLen - 1.1) / 2);
      addPlain(THREE, frame, tieRibGeo, M.woodDark, sailW * 0.52, ry, 0.055, 0, 0, 0, false);
    }
  }

  g.userData.rotor = rotor;
  if (typeof helpers.registerWindmillRotor === 'function') {
    helpers.registerWindmillRotor(rotor);
  }

  g.scale.setScalar(scale);
  return g;
}
