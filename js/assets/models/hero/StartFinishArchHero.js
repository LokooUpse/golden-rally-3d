/**
 * GOLDEN HARVEST RALLY 3D — startFinishArchHero.js
 * High-detail stylized 80s Group B WRC Start/Finish Arch Hero module.
 *
 * Self-contained ES module adhering to the CanyonCartoonPack.js API contract:
 *   export function buildStartFinishArchHero(THREE, helpers, span = 11.8)
 *
 * Features:
 *   - Chamfered concrete plinths, bolted steel anchor plates, angled hazard bumpers,
 *     and paired red/white stacked rally crash tires on the road-facing sides.
 *   - 4-chord steel space-truss towers with horizontal tie-frames, 4-face X-bracing,
 *     red rally corner gusset brackets, and twin diagonal overhead knee-braces.
 *   - Horizontal gantry truss spine, beveled/framed start banner box, end-cap sponsor
 *     wing-shields with gold/red accent trim, 4-unit gooseneck stadium floodlight rack,
 *     and twin top amber safety beacons.
 *   - Deeply hooded 5-light FIA start box (4 red + 1 green, double-sided with sun visors)
 *     and framed digital timing clock with twin radio timing antennas.
 *   - Flanking curved teardrop rally feather flags registered for flutter animation.
 *
 * Zero people, marshals, or hands. Mobile-friendly triangle budget (~2,800–5,800 tris).
 */

/**
 * Resolve the shared ink outline material from helpers.
 */
function resolveInkMat(THREE, helpers) {
  const matMap = helpers?.MAT || helpers?.M || {};
  if (matMap.ink) return matMap.ink;
  return new THREE.MeshBasicMaterial({ color: 0x1e140c, side: THREE.BackSide });
}

/**
 * Helper to create a cached lightweight MeshToonMaterial on helpers (max 2 extras).
 */
function getOrCreateAccentMat(THREE, helpers, key, color, emissive = 0x000000, emissiveIntensity = 0) {
  const store = (helpers._heroArchCache ||= {});
  if (store[key]) return store[key];
  const mat = new THREE.MeshToonMaterial({
    color,
    emissive,
    emissiveIntensity,
  });
  mat.userData.shared = true;
  store[key] = mat;
  return mat;
}

/**
 * Add an outlined mesh wrapped in its own positioned/rotated THREE.Group so that
 * even if helpers.addOutlined inserts the BackSide ink clone as a sibling inside
 * parent, transforms remain perfectly coupled.
 */
function addOutlinedNode(THREE, helpers, parent, geo, mat, opts = {}) {
  const {
    scaleOut = 1.035,
    castShadow = false,
    pos = null,
    rot = null,
    scale = null,
    name = '',
  } = opts;

  const node = new THREE.Group();
  if (name) node.name = name;
  if (pos) node.position.set(pos[0], pos[1], pos[2]);
  if (rot) node.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) node.scale.set(scale[0], scale[1], scale[2]);

  let mesh = null;
  if (typeof helpers?.addOutlined === 'function') {
    const res = helpers.addOutlined(node, geo, mat, scaleOut, castShadow);
    // Locate primary mesh if addOutlined returns void
    mesh = res && res.isMesh ? res : node.children.find((c) => c.isMesh && c.material === mat) || node.children[0] || null;
  } else {
    mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    node.add(mesh);

    const outline = new THREE.Mesh(geo, resolveInkMat(THREE, helpers));
    outline.scale.setScalar(scaleOut);
    outline.castShadow = false;
    outline.receiveShadow = false;
    node.add(outline);
  }

  parent.add(node);
  return { node, mesh };
}

/**
 * Add a plain (non-outlined) mesh cleanly to parent.
 */
function addMesh(THREE, parent, geo, mat, opts = {}) {
  const {
    castShadow = false,
    receiveShadow = true,
    pos = null,
    rot = null,
    scale = null,
    name = '',
  } = opts;
  const mesh = new THREE.Mesh(geo, mat);
  if (name) mesh.name = name;
  if (pos) mesh.position.set(pos[0], pos[1], pos[2]);
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

/**
 * Build a low-poly cylinder strut between two 3D points (no shadow, lean segments).
 */
function makeStrut(THREE, a, b, radius, mat, radialSegments = 4, openEnded = true) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments, 1, openEnded);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/**
 * Create a chamfered octagonal-rectangle shape centered at (0, 0) for plinth/bumper extrusion.
 */
function makeChamferRectShape(THREE, w, d, c) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const ch = Math.min(c, hw * 0.45, hd * 0.45);
  const s = new THREE.Shape();
  s.moveTo(-hw + ch, -hd);
  s.lineTo(hw - ch, -hd);
  s.lineTo(hw, -hd + ch);
  s.lineTo(hw, hd - ch);
  s.lineTo(hw - ch, hd);
  s.lineTo(-hw + ch, hd);
  s.lineTo(-hw, hd - ch);
  s.lineTo(-hw, -hd + ch);
  s.closePath();
  return s;
}

/**
 * Build an extruded vertical chamfered prism sitting with bottom at y = 0.
 */
function makeChamferBlockGeo(THREE, w, d, h, chamfer = 0.16, bevel = 0) {
  const shape = makeChamferRectShape(THREE, w, d, chamfer);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 1,
  });
  // Rotate so extrusion axis +Z maps to +Y upward, and bottom rests exactly at y = 0
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build an extruded end-cap sponsor wing-shield geometry (trapezoidal rally fin).
 */
function makeWingShieldGeo(THREE) {
  const s = new THREE.Shape();
  s.moveTo(-0.56, -0.84);
  s.lineTo(0.56, -0.84);
  s.lineTo(0.68, 0.25);
  s.lineTo(0.42, 0.96);
  s.lineTo(-0.42, 0.96);
  s.lineTo(-0.68, 0.25);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.10,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geo.translate(0, 0, -0.05);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a red/white rally crash tire with tread and painted sidewall rings.
 */
function buildCrashTire(THREE, MAT, sideColorMat, pos) {
  const tireGroup = new THREE.Group();
  tireGroup.position.set(pos[0], pos[1], pos[2]);

  // Main rubber carcass (lying flat, stacked vertically)
  const tireGeo = new THREE.TorusGeometry(0.24, 0.095, 5, 10);
  tireGeo.rotateX(Math.PI / 2);
  addMesh(THREE, tireGroup, tireGeo, MAT.rubber, { castShadow: false, receiveShadow: true });

  // Painted rally stripe ring on outer visible wall
  const stripeGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.065, 8, 1, true);
  addMesh(THREE, tireGroup, stripeGeo, sideColorMat, { castShadow: false, receiveShadow: false });

  // Inner rim collar
  const rimGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.14, 6, 1, true);
  addMesh(THREE, tireGroup, rimGeo, sideColorMat, { castShadow: false, receiveShadow: false });

  return tireGroup;
}

/**
 * Build a sculpted curved teardrop/blade rally feather flag sail with clean [0..1] UVs.
 */
function buildFeatherFlagSailGeo(THREE, width = 1.05, height = 3.55) {
  const shape = new THREE.Shape();
  // Left edge hugs the arched pole (curved slightly right at top)
  shape.moveTo(0.0, 0.0);
  shape.quadraticCurveTo(0.02, height * 0.45, 0.18, height * 0.80);
  shape.quadraticCurveTo(0.36, height * 0.98, 0.62, height * 1.00);
  // Top rounded teardrop arc sweeping down outer edge
  shape.quadraticCurveTo(width * 1.02, height * 0.96, width * 0.98, height * 0.62);
  shape.quadraticCurveTo(width * 0.92, height * 0.25, width * 0.46, 0.04);
  shape.quadraticCurveTo(width * 0.22, -0.02, 0.0, 0.0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: false,
    curveSegments: 5,
  });
  geo.translate(0, 0, -0.018);

  // Normalize UVs cleanly to [0..1] across the blade bounds so featherFlag texture maps crisply
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const dx = Math.max(1e-4, bb.max.x - bb.min.x);
  const dy = Math.max(1e-4, bb.max.y - bb.min.y);
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const u = (posAttr.getX(i) - bb.min.x) / dx;
    const v = (posAttr.getY(i) - bb.min.y) / dy;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * Main exported builder: GOLDEN HARVEST RALLY 3D Start/Finish Arch Hero.
 *
 * @param {object} THREE - Three.js module namespace
 * @param {object} helpers - { MAT, addOutlined, registerFlutterFlag }
 * @param {number} [span=11.8] - Center-to-center tower span in meters
 * @returns {THREE.Group}
 */
export function buildStartFinishArchHero(THREE, helpers, span = 11.8) {
  const MAT = helpers?.MAT || {};
  const goldAccent = getOrCreateAccentMat(THREE, helpers, 'goldAccent', 0xf5b82e);
  const amberBeacon = getOrCreateAccentMat(THREE, helpers, 'amberBeacon', 0xf59e0b, 0xf59e0b, 0.45);

  const root = new THREE.Group();
  root.name = 'StartFinishArchHero';

  const halfSpan = span * 0.5;
  const gantryBottomY = 6.32;
  const bannerH = 1.56;
  const bannerD = 0.86;
  const bannerCenterY = gantryBottomY + bannerH * 0.5 + 0.02; // 7.12
  const towerOff = 0.40;
  const towerTopY = gantryBottomY + bannerH + 0.04; // 7.92
  const towerLegBaseY = 1.18;
  const towerLegH = towerTopY - towerLegBaseY;

  // Shared geometries for instancing/reuse
  const plinthGeo = makeChamferBlockGeo(THREE, 1.88, 1.88, 0.48, 0.22, 0);
  const anchorPlateGeo = new THREE.BoxGeometry(1.18, 0.08, 1.18);
  const boltGeo = new THREE.CylinderGeometry(0.042, 0.046, 0.065, 4);
  const hazardGeo = makeChamferBlockGeo(THREE, 1.32, 1.32, 0.68, 0.14, 0);
  const cheekGeo = new THREE.BoxGeometry(0.76, 0.34, 0.14);
  const chordGeo = new THREE.BoxGeometry(0.115, towerLegH, 0.115);
  const gussetGeo = new THREE.BoxGeometry(0.24, 0.24, 0.06);
  const tieHorizXGeo = new THREE.BoxGeometry(towerOff * 2, 0.075, 0.075);
  const tieHorizZGeo = new THREE.BoxGeometry(0.075, 0.075, towerOff * 2);
  const wingShieldGeo = makeWingShieldGeo(THREE);

  // ---------------------------------------------------------------------------
  // 1. CHECKERBOARD START/FINISH STRIP ON GROUND (top at y = 0.04)
  // ---------------------------------------------------------------------------
  const stripW = span * 0.86;
  const stripGeo = new THREE.BoxGeometry(stripW, 0.04, 1.24);
  addMesh(THREE, root, stripGeo, MAT.checker, {
    pos: [0, 0.02, 0],
    castShadow: false,
    receiveShadow: true,
    name: 'CheckerStrip',
  });
  // Crisp outer white rally border tape along front & rear edges
  const tapeGeo = new THREE.BoxGeometry(stripW, 0.022, 0.09);
  [-0.66, 0.66].forEach((tz) => {
    addMesh(THREE, root, tapeGeo, MAT.whiteRally, {
      pos: [0, 0.011, tz],
      castShadow: false,
      receiveShadow: true,
    });
  });

  // ---------------------------------------------------------------------------
  // 2. TOWERS, BALLAST BASES, CRASH TIRES & FLANKING FEATHER FLAGS
  // ---------------------------------------------------------------------------
  const flagSailGeo = buildFeatherFlagSailGeo(THREE, 1.05, 3.55);

  [-1, 1].forEach((side) => {
    const x = side * halfSpan;
    const towerGroup = new THREE.Group();
    towerGroup.name = side < 0 ? 'TowerLeft' : 'TowerRight';
    root.add(towerGroup);

    // --- Ballast & Crash Protection Base ---
    // Chamfered concrete plinth (sits cleanly on y = 0, casts shadow)
    addOutlinedNode(THREE, helpers, towerGroup, plinthGeo, MAT.concrete, {
      pos: [x, 0, 0],
      scaleOut: 1.028,
      castShadow: true,
      name: 'ConcretePlinth',
    });

    // Bolted steel base anchor plate
    addMesh(THREE, towerGroup, anchorPlateGeo, MAT.steelDark, {
      pos: [x, 0.52, 0],
      castShadow: false,
      receiveShadow: true,
    });
    // 8 hex anchor bolts around plate perimeter
    const boltPositions = [
      [-0.48, -0.48], [0, -0.48], [0.48, -0.48],
      [-0.48, 0],                  [0.48, 0],
      [-0.48, 0.48],  [0, 0.48],  [0.48, 0.48],
    ];
    boltPositions.forEach(([bx, bz]) => {
      addMesh(THREE, towerGroup, boltGeo, MAT.steelLight, {
        pos: [x + bx, 0.575, bz],
        castShadow: false,
        receiveShadow: false,
      });
    });

    // Angled yellow/black hazard bumper block
    addOutlinedNode(THREE, helpers, towerGroup, hazardGeo, MAT.hazard, {
      pos: [x, 0.56, 0],
      scaleOut: 1.032,
      castShadow: false,
      name: 'HazardBumper',
    });

    // Front/back angled rubber bumper cheek pads on hazard block
    [-0.68, 0.68].forEach((cz) => {
      addMesh(THREE, towerGroup, cheekGeo, MAT.rubber, {
        pos: [x, 0.88, cz],
        rot: [cz > 0 ? 0.14 : -0.14, 0, 0],
        castShadow: false,
        receiveShadow: true,
      });
    });

    // Pair of red/white stacked rally crash tires cushioning road-facing side
    const tireX = x - side * 1.12;
    [-0.36, 0.36].forEach((tz, stackIdx) => {
      // Lower tire (y center = 0.095 -> bottom sits on y = 0)
      towerGroup.add(buildCrashTire(THREE, MAT, stackIdx === 0 ? MAT.redRally : MAT.whiteRally, [tireX, 0.095, tz]));
      // Upper tire stacked cleanly on top
      towerGroup.add(buildCrashTire(THREE, MAT, stackIdx === 0 ? MAT.whiteRally : MAT.redRally, [tireX, 0.285, tz]));
      // Small safety cap plate on top of each tire stack
      const capGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.03, 8);
      addMesh(THREE, towerGroup, capGeo, MAT.orangeCone, {
        pos: [tireX, 0.39, tz],
        castShadow: false,
        receiveShadow: false,
      });
    });

    // --- 4-Chord Steel Space-Truss Tower ---
    const cornerOffsets = [
      [-towerOff, -towerOff],
      [towerOff, -towerOff],
      [-towerOff, towerOff],
      [towerOff, towerOff],
    ];
    cornerOffsets.forEach(([lx, lz]) => {
      addMesh(THREE, towerGroup, chordGeo, MAT.steelDark, {
        pos: [x + lx, towerLegBaseY + towerLegH * 0.5, lz],
        castShadow: false,
        receiveShadow: true,
      });
    });

    // 5 truss bays from y = 1.28 to y = 6.28
    const bayCount = 5;
    const bayStartY = 1.28;
    const bayH = (gantryBottomY - 0.04 - bayStartY) / bayCount; // 1.00m

    for (let b = 0; b <= bayCount; b++) {
      const y = bayStartY + b * bayH;
      // Horizontal tie-frames on all 4 faces
      [-towerOff, towerOff].forEach((zOff) => {
        addMesh(THREE, towerGroup, tieHorizXGeo, MAT.steelDark, {
          pos: [x, y, zOff],
          castShadow: false,
          receiveShadow: false,
        });
      });
      [-towerOff, towerOff].forEach((xOff) => {
        addMesh(THREE, towerGroup, tieHorizZGeo, MAT.steelDark, {
          pos: [x + xOff, y, 0],
          castShadow: false,
          receiveShadow: false,
        });
      });

      // Full 4-face X-bracing struts
      if (b < bayCount) {
        const y2 = y + bayH;
        const r = 0.028;
        // Front (+Z) & Back (-Z)
        [-towerOff, towerOff].forEach((zOff) => {
          towerGroup.add(makeStrut(THREE, new THREE.Vector3(x - towerOff, y, zOff), new THREE.Vector3(x + towerOff, y2, zOff), r, MAT.steelLight, 4));
          towerGroup.add(makeStrut(THREE, new THREE.Vector3(x + towerOff, y, zOff), new THREE.Vector3(x - towerOff, y2, zOff), r, MAT.steelLight, 4));
        });
        // Outer & Inner X faces (-X and +X)
        [-towerOff, towerOff].forEach((xOff) => {
          towerGroup.add(makeStrut(THREE, new THREE.Vector3(x + xOff, y, -towerOff), new THREE.Vector3(x + xOff, y2, towerOff), r, MAT.steelLight, 4));
          towerGroup.add(makeStrut(THREE, new THREE.Vector3(x + xOff, y, towerOff), new THREE.Vector3(x + xOff, y2, -towerOff), r, MAT.steelLight, 4));
        });
      }
    }

    // Red rally corner gusset brackets at base, mid-height, and top knee junction
    [bayStartY + 0.14, bayStartY + bayH * 2, gantryBottomY - 0.16].forEach((gy) => {
      [-towerOff - 0.015, towerOff + 0.015].forEach((gz) => {
        addMesh(THREE, towerGroup, gussetGeo, MAT.redRally, {
          pos: [x - side * (towerOff - 0.08), gy, gz],
          castShadow: false,
          receiveShadow: false,
        });
        addMesh(THREE, towerGroup, gussetGeo, MAT.redRally, {
          pos: [x + side * (towerOff - 0.08), gy, gz],
          castShadow: false,
          receiveShadow: false,
        });
      });
    });

    // Twin bold diagonal overhead knee-braces supporting the span
    const braceStartX = x - side * towerOff;
    const braceEndX = x - side * 1.88;
    [-0.30, 0.30].forEach((bz) => {
      towerGroup.add(
        makeStrut(
          THREE,
          new THREE.Vector3(braceStartX, gantryBottomY - 1.38, bz),
          new THREE.Vector3(braceEndX, gantryBottomY + 0.04, bz),
          0.072,
          MAT.redRally,
          6
        )
      );
    });
    // Cross-tie between twin knee-braces
    const midBraceX = (braceStartX + braceEndX) * 0.5;
    const midBraceY = (gantryBottomY - 1.38 + gantryBottomY + 0.04) * 0.5;
    towerGroup.add(
      makeStrut(
        THREE,
        new THREE.Vector3(midBraceX, midBraceY, -0.30),
        new THREE.Vector3(midBraceX, midBraceY, 0.30),
        0.042,
        MAT.steelDark,
        5
      )
    );

    // --- Curved Teardrop Rally Feather Flag (flanking outer side) ---
    const flagX = x + side * 1.35;
    const flagGroup = new THREE.Group();
    flagGroup.name = side < 0 ? 'FeatherFlagLeft' : 'FeatherFlagRight';
    flagGroup.position.set(flagX, 0, 0);
    towerGroup.add(flagGroup);

    // Weighted circular flag base sitting cleanly at y = 0
    const flagBaseGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.09, 10);
    addOutlinedNode(THREE, helpers, flagGroup, flagBaseGeo, MAT.steelDark, {
      pos: [0, 0.045, 0],
      scaleOut: 1.04,
      castShadow: false,
    });

    // Arched/curved whip pole built with CatmullRomCurve3 + TubeGeometry
    const poleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.06, 0),
      new THREE.Vector3(side * 0.04, 1.85, 0),
      new THREE.Vector3(side * 0.14, 3.65, 0),
      new THREE.Vector3(side * 0.38, 5.15, 0),
      new THREE.Vector3(side * 0.78, 5.98, 0),
    ]);
    const poleGeo = new THREE.TubeGeometry(poleCurve, 10, 0.042, 5, false);
    addMesh(THREE, flagGroup, poleGeo, MAT.steelLight, {
      castShadow: false,
      receiveShadow: false,
    });

    // Sculpted curved teardrop/blade flag sail (mirror geometry + flip winding for left side so BackSide outline stays behind)
    const sailPivot = new THREE.Group();
    sailPivot.position.set(side * 0.10, 2.38, 0);
    let sailGeoToUse = flagSailGeo;
    if (side < 0) {
      sailGeoToUse = flagSailGeo.clone();
      const pos = sailGeoToUse.attributes.position;
      for (let vi = 0; vi < pos.count; vi++) pos.setX(vi, -pos.getX(vi));
      const idxAttr = sailGeoToUse.index;
      if (idxAttr) {
        for (let ii = 0; ii + 2 < idxAttr.count; ii += 3) {
          const b = idxAttr.getX(ii + 1);
          idxAttr.setX(ii + 1, idxAttr.getX(ii + 2));
          idxAttr.setX(ii + 2, b);
        }
        idxAttr.needsUpdate = true;
      }
      pos.needsUpdate = true;
      sailGeoToUse.computeVertexNormals();
    }
    flagGroup.add(sailPivot);

    const { node: sailNode, mesh: sailMesh } = addOutlinedNode(THREE, helpers, sailPivot, sailGeoToUse, MAT.featherFlag, {
      scaleOut: 1.02,
      castShadow: false,
      name: 'FeatherFlagSail',
    });
    if (sailNode) {
      sailNode.userData.noMerge = true;
      sailNode.traverse((c) => { c.userData.noMerge = true; });
      if (typeof helpers?.registerFlutterFlag === 'function') {
        helpers.registerFlutterFlag(sailNode, side * 1.4);
      }
    } else if (sailMesh) {
      sailMesh.userData.noMerge = true;
      if (typeof helpers?.registerFlutterFlag === 'function') {
        helpers.registerFlutterFlag(sailMesh, side * 1.4);
      }
    }
  });

  // ---------------------------------------------------------------------------
  // 3. HERO OVERHEAD GANTRY, TRUSS SPINE, BANNER SHROUD & WING SHIELDS
  // ---------------------------------------------------------------------------
  const gantryGroup = new THREE.Group();
  gantryGroup.name = 'OverheadGantry';
  root.add(gantryGroup);

  const bannerW = span + 1.44;
  const spineLen = span + towerOff * 2;
  const spineChordGeo = new THREE.BoxGeometry(spineLen, 0.09, 0.09);

  // Horizontal steel truss spine chords (top/bottom, front/back behind banner)
  [gantryBottomY, gantryBottomY + bannerH + 0.04].forEach((sy) => {
    [-0.36, 0.36].forEach((sz) => {
      addMesh(THREE, gantryGroup, spineChordGeo, MAT.steelDark, {
        pos: [0, sy, sz],
        castShadow: false,
        receiveShadow: false,
      });
    });
  });

  // Lower truss vertical cross-ribs visible underneath & inside the gantry ends
  const ribCount = 8;
  for (let i = 0; i <= ribCount; i++) {
    const rx = -halfSpan + (span * i) / ribCount;
    gantryGroup.add(makeStrut(THREE, new THREE.Vector3(rx, gantryBottomY, -0.36), new THREE.Vector3(rx, gantryBottomY, 0.36), 0.032, MAT.steelLight, 4));
  }

  // Main Banner Box (castShadow = true, outlined)
  const bannerGeo = new THREE.BoxGeometry(bannerW, bannerH, bannerD);
  const bannerMats = [
    MAT.redRally,    // +X
    MAT.redRally,    // -X
    MAT.steelDark,   // +Y
    MAT.steelDark,   // -Y
    MAT.startBanner, // +Z
    MAT.startBanner, // -Z
  ];
  addOutlinedNode(THREE, helpers, gantryGroup, bannerGeo, bannerMats, {
    pos: [0, bannerCenterY, 0],
    scaleOut: 1.018,
    castShadow: true,
    name: 'BannerShroud',
  });

  // Crisp top & bottom protruding bezel trim rails on banner
  const railGeo = new THREE.BoxGeometry(bannerW + 0.16, 0.11, bannerD + 0.12);
  addMesh(THREE, gantryGroup, railGeo, MAT.steelDark, {
    pos: [0, bannerCenterY + bannerH * 0.5 + 0.03, 0],
    castShadow: false,
    receiveShadow: true,
  });
  addMesh(THREE, gantryGroup, railGeo, MAT.steelDark, {
    pos: [0, bannerCenterY - bannerH * 0.5 - 0.03, 0],
    castShadow: false,
    receiveShadow: true,
  });

  // Gold rally pinstripe accents across +Z and -Z top/bottom edges
  const pinGeo = new THREE.BoxGeometry(bannerW + 0.06, 0.045, 0.035);
  [-bannerD * 0.5 - 0.055, bannerD * 0.5 + 0.055].forEach((pz) => {
    addMesh(THREE, gantryGroup, pinGeo, goldAccent, {
      pos: [0, bannerCenterY + bannerH * 0.5 + 0.03, pz],
      castShadow: false,
      receiveShadow: false,
    });
    addMesh(THREE, gantryGroup, pinGeo, goldAccent, {
      pos: [0, bannerCenterY - bannerH * 0.5 - 0.03, pz],
      castShadow: false,
      receiveShadow: false,
    });
  });

  // End-cap sponsor wing-shields with gold accent trim
  [-1, 1].forEach((side) => {
    const wx = side * (bannerW * 0.5 + 0.10);
    addOutlinedNode(THREE, helpers, gantryGroup, wingShieldGeo, MAT.redRally, {
      pos: [wx, bannerCenterY + 0.04, 0],
      scaleOut: 1.032,
      castShadow: false,
      name: side < 0 ? 'WingShieldLeft' : 'WingShieldRight',
    });
    // Gold vertical fin accent stripe on outer shield face
    const accentStripeGeo = new THREE.BoxGeometry(0.035, 1.48, 0.14);
    addMesh(THREE, gantryGroup, accentStripeGeo, goldAccent, {
      pos: [wx + side * 0.065, bannerCenterY + 0.08, 0.18],
      castShadow: false,
      receiveShadow: false,
    });
    addMesh(THREE, gantryGroup, accentStripeGeo, goldAccent, {
      pos: [wx + side * 0.065, bannerCenterY + 0.08, -0.18],
      castShadow: false,
      receiveShadow: false,
    });

    // Top amber safety beacons perched on outer gantry corners
    const beaconX = side * (halfSpan + 0.05);
    const beaconBaseY = bannerCenterY + bannerH * 0.5 + 0.08;
    const pedGeo = new THREE.CylinderGeometry(0.09, 0.12, 0.16, 8);
    addMesh(THREE, gantryGroup, pedGeo, MAT.steelDark, {
      pos: [beaconX, beaconBaseY + 0.08, 0],
      castShadow: false,
      receiveShadow: false,
    });
    const domeGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.18, 10);
    addMesh(THREE, gantryGroup, domeGeo, amberBeacon, {
      pos: [beaconX, beaconBaseY + 0.25, 0],
      castShadow: false,
      receiveShadow: false,
    });
    const capRingGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.035, 10);
    addMesh(THREE, gantryGroup, capRingGeo, MAT.steelDark, {
      pos: [beaconX, beaconBaseY + 0.35, 0],
      castShadow: false,
      receiveShadow: false,
    });
  });

  // ---------------------------------------------------------------------------
  // 4. OVERHEAD 4-UNIT STADIUM FLOODLIGHT RACK (gooseneck brackets + glowing lenses)
  // ---------------------------------------------------------------------------
  const lightTopY = bannerCenterY + bannerH * 0.5 + 0.08; // 7.98
  const floodHeadGeo = new THREE.BoxGeometry(0.62, 0.30, 0.32);
  const floodLensGeo = new THREE.BoxGeometry(0.50, 0.20, 0.05);
  const floodVisorGeo = new THREE.BoxGeometry(0.64, 0.04, 0.18);

  [-4.2, -1.4, 1.4, 4.2].forEach((lx) => {
    const rackGroup = new THREE.Group();
    rackGroup.position.set(lx, lightTopY, 0);
    gantryGroup.add(rackGroup);

    // Angled gooseneck mounting bracket (riser + forward arm)
    rackGroup.add(makeStrut(THREE, new THREE.Vector3(0, 0.0, 0.18), new THREE.Vector3(0, 0.52, 0.34), 0.036, MAT.steelDark, 5));
    rackGroup.add(makeStrut(THREE, new THREE.Vector3(0, 0.52, 0.34), new THREE.Vector3(0, 0.50, 0.72), 0.032, MAT.steelDark, 5));

    // Angled floodlight head assembly
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.44, 0.76);
    headPivot.rotation.x = 0.42;
    rackGroup.add(headPivot);

    addOutlinedNode(THREE, helpers, headPivot, floodHeadGeo, MAT.steelDark, {
      scaleOut: 1.04,
      castShadow: false,
    });
    addMesh(THREE, headPivot, floodLensGeo, MAT.lampGlow, {
      pos: [0, -0.01, 0.155],
      castShadow: false,
      receiveShadow: false,
    });
    // Glare visor lip on top of floodlight
    addMesh(THREE, headPivot, floodVisorGeo, MAT.steelDark, {
      pos: [0, 0.15, 0.20],
      rot: [0.18, 0, 0],
      castShadow: false,
      receiveShadow: false,
    });
  });

  // ---------------------------------------------------------------------------
  // 5. DEEPLY HOODED 5-LIGHT FIA START BOX (clearance bottom >= 5.4m)
  // ---------------------------------------------------------------------------
  const fiaY = 5.90; // box height 0.70 -> bottom 5.55m, trim bottom 5.48m >= 5.4m!
  const fiaX = -1.15;
  const fiaW = 3.68;
  const fiaH = 0.70;
  const fiaD = 0.46;

  const startBoxGroup = new THREE.Group();
  startBoxGroup.name = 'FIAStartLightBox';
  startBoxGroup.position.set(fiaX, fiaY, 0);
  root.add(startBoxGroup);

  // Dual vertical hanger struts connecting cleanly up to gantryBottomY
  const hangerLen = (gantryBottomY + 0.08) - (fiaY + fiaH * 0.5);
  const hangerGeo = new THREE.BoxGeometry(0.10, hangerLen, 0.10);
  [-1.22, 1.22].forEach((hx) => {
    addMesh(THREE, startBoxGroup, hangerGeo, MAT.steelDark, {
      pos: [hx, fiaH * 0.5 + hangerLen * 0.5, 0],
      castShadow: false,
      receiveShadow: false,
    });
  });

  // Main light box housing (castShadow = true, outlined)
  addOutlinedNode(THREE, helpers, startBoxGroup, new THREE.BoxGeometry(fiaW, fiaH, fiaD), MAT.steelDark, {
    scaleOut: 1.03,
    castShadow: true,
    name: 'StartBoxHousing',
  });

  // Red rally brow trim on top & steel bottom rail
  const browGeo = new THREE.BoxGeometry(fiaW + 0.08, 0.08, fiaD + 0.06);
  addMesh(THREE, startBoxGroup, browGeo, MAT.redRally, {
    pos: [0, fiaH * 0.5 + 0.02, 0],
    castShadow: false,
    receiveShadow: false,
  });
  const bottomLipGeo = new THREE.BoxGeometry(fiaW + 0.08, 0.06, fiaD + 0.06);
  addMesh(THREE, startBoxGroup, bottomLipGeo, MAT.steelLight, {
    pos: [0, -fiaH * 0.5 - 0.02, 0],
    castShadow: false,
    receiveShadow: false,
  });

  // 5 deeply hooded FIA start lamps (4 × ledRed + 1 × ledGreen) on BOTH +Z and -Z faces
  const lampGeo = new THREE.CylinderGeometry(0.145, 0.145, 0.08, 8);
  lampGeo.rotateX(Math.PI / 2);
  // Individual cylindrical sun-visor/hood protruding forward around each lens
  const hoodGeo = new THREE.CylinderGeometry(0.185, 0.175, 0.20, 8, 1, true);
  hoodGeo.rotateX(Math.PI / 2);
  const hoodMat = MAT.steelDark;

  for (let i = 0; i < 5; i++) {
    const lx = -1.28 + i * 0.64;
    const lampMat = i === 4 ? MAT.ledGreen : MAT.ledRed;

    [-1, 1].forEach((faceZ) => {
      // Recessed glowing lens
      addMesh(THREE, startBoxGroup, lampGeo, lampMat, {
        pos: [lx, -0.02, faceZ * (fiaD * 0.5 + 0.015)],
        castShadow: false,
        receiveShadow: false,
      });
      // Sun-visor hood
      addMesh(THREE, startBoxGroup, hoodGeo, hoodMat, {
        pos: [lx, -0.02, faceZ * (fiaD * 0.5 + 0.10)],
        castShadow: false,
        receiveShadow: false,
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 6. FRAMED DIGITAL TIMING CLOCK + TWIN RADIO TIMING ANTENNAS
  // ---------------------------------------------------------------------------
  const clockX = 2.25;
  const clockY = 5.90;
  const clockW = 1.88;
  const clockH = 0.70;
  const clockD = 0.42;

  const clockGroup = new THREE.Group();
  clockGroup.name = 'TimingClock';
  clockGroup.position.set(clockX, clockY, 0);
  root.add(clockGroup);

  // Dual vertical hangers up to gantry
  [-0.58, 0.58].forEach((hx) => {
    addMesh(THREE, clockGroup, hangerGeo, MAT.steelDark, {
      pos: [hx, clockH * 0.5 + hangerLen * 0.5, 0],
      castShadow: false,
      receiveShadow: false,
    });
  });

  // Main clock housing (outlined)
  const clockMats = [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.ledClock, MAT.ledClock,
  ];
  addOutlinedNode(THREE, helpers, clockGroup, new THREE.BoxGeometry(clockW, clockH, clockD), clockMats, {
    scaleOut: 1.035,
    castShadow: false,
    name: 'ClockHousing',
  });

  // Gold rally bezel frame trim top & bottom
  const clockTrimGeo = new THREE.BoxGeometry(clockW + 0.08, 0.065, clockD + 0.06);
  addMesh(THREE, clockGroup, clockTrimGeo, goldAccent, {
    pos: [0, clockH * 0.5 + 0.015, 0],
    castShadow: false,
    receiveShadow: false,
  });
  addMesh(THREE, clockGroup, clockTrimGeo, MAT.steelLight, {
    pos: [0, -clockH * 0.5 - 0.015, 0],
    castShadow: false,
    receiveShadow: false,
  });

  // Twin radio timing antennas mounted atop rear edge of clock frame
  const antGeo = new THREE.CylinderGeometry(0.012, 0.024, 0.62, 4, 1, true);
  const antTipGeo = new THREE.OctahedronGeometry(0.032, 0);
  [-0.62, 0.62].forEach((ax) => {
    addMesh(THREE, clockGroup, antGeo, MAT.steelLight, {
      pos: [ax, clockH * 0.5 + 0.34, -0.14],
      rot: [0, 0, ax < 0 ? 0.08 : -0.08],
      castShadow: false,
      receiveShadow: false,
    });
    addMesh(THREE, clockGroup, antTipGeo, MAT.redRally, {
      pos: [ax + (ax < 0 ? -0.025 : 0.025), clockH * 0.5 + 0.65, -0.14],
      castShadow: false,
      receiveShadow: false,
    });
  });

  return root;
}
