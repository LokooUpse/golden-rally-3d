/**
 * GOLDEN HARVEST RALLY 3D — Hero Farm Barn & Silo Module
 * Stylized cel-shaded procedural Three.js model with crisp dark-ink BackSide outlines.
 *
 * Exports:
 *   buildFarmBarnHero(THREE, helpers, scale = 1.0)
 *
 * Expected `helpers`:
 *   - helpers.M: shared material map (ink, barnRed, barnRoof, creamTrim, woodWarm,
 *                woodDark, woodBrace, ironBolt, postFooting, hayGold, hayBand, stoneWall)
 *   - helpers.addOutlined(parent, geo, mat, scaleOut = 1.035, castShadow = false)
 *   - helpers.gradMap (optional): toon gradient map for cached accent materials
 */

let _cachedAccentMats = null;
let _cachedAccentTHREE = null;

function getAccentMats(THREE, helpers) {
  if (_cachedAccentMats && _cachedAccentTHREE === THREE) return _cachedAccentMats;
  const gradMap = helpers.gradMap || null;

  const mkToon = (opts) => {
    const params = { ...opts };
    if (gradMap) params.gradientMap = gradMap;
    return new THREE.MeshToonMaterial(params);
  };

  _cachedAccentTHREE = THREE;
  _cachedAccentMats = {
    windowGlow: mkToon({
      color: 0xffcf6e,
      emissive: 0xffb347,
      emissiveIntensity: 0.42,
    }),
    siloMetal: mkToon({ color: 0x8f9aa3 }),
    shutterDark: mkToon({ color: 0x2d4a3e }),
  };
  Object.values(_cachedAccentMats).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  return _cachedAccentMats;
}

/**
 * Adds an outlined mesh inside its own positioned/rotated group so helpers.addOutlined
 * works identically whether it parents the ink mesh as a sibling or as a child.
 */
function placeOutlined(THREE, helpers, parent, geo, mat, scaleOut, castShadow, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0) {
  const holder = new THREE.Group();
  holder.position.set(px, py, pz);
  if (rx || ry || rz) holder.rotation.set(rx, ry, rz);
  helpers.addOutlined(holder, geo, mat, scaleOut, castShadow);
  parent.add(holder);
  return holder;
}

/**
 * Helper to create a clean non-outlined mesh (used for small trim, mullions, hinges, rungs).
 */
function placeMesh(THREE, parent, geo, mat, px = 0, py = 0, pz = 0, rx = 0, ry = 0, rz = 0, receiveShadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(px, py, pz);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = false;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

/**
 * Builds a multi-pane glowing window with cream frame, sill, lintel, mullions, and shutters.
 * Local space: faces +Z (depth centered near z = 0).
 */
function buildWindow(THREE, parent, M, AM, opts = {}) {
  const {
    width = 1.05,
    height = 1.18,
    shutters = true,
  } = opts;

  const wg = new THREE.Group();
  const ft = 0.095;

  // Solid cream outer frame backing plate (replaces 4 separate rail/stile boxes)
  placeMesh(THREE, wg, new THREE.BoxGeometry(width + ft * 2, height + ft * 2, 0.09), M.creamTrim, 0, 0, 0.035);

  // Warm sunset amber glass pane seated cleanly inside frame
  placeMesh(THREE, wg, new THREE.BoxGeometry(width, height, 0.05), AM.windowGlow, 0, 0, 0.068, 0, 0, 0, false);

  // Projecting sill
  placeMesh(THREE, wg, new THREE.BoxGeometry(width + ft * 2 + 0.14, 0.08, 0.18), M.creamTrim, 0, -height * 0.5 - ft - 0.02, 0.075);

  // Cross mullions (2x2 panes)
  placeMesh(THREE, wg, new THREE.BoxGeometry(0.05, height + 0.02, 0.04), M.creamTrim, 0, 0, 0.085);
  placeMesh(THREE, wg, new THREE.BoxGeometry(width + 0.02, 0.05, 0.04), M.creamTrim, 0, 0, 0.085);

  // Dark-green flanking shutters
  if (shutters) {
    const sw = width * 0.36;
    const sh = height + ft * 0.85;
    const sxOff = width * 0.5 + ft + sw * 0.5 + 0.03;
    for (const side of [-1, 1]) {
      placeMesh(THREE, wg, new THREE.BoxGeometry(sw, sh, 0.06), AM.shutterDark, side * sxOff, 0, 0.04);
    }
  }

  parent.add(wg);
  return wg;
}

/**
 * Builds a single X-braced barn door leaf centered around (0, 0, 0), facing +Z.
 */
function buildDoorLeaf(THREE, parent, M, w, h, d, options = {}) {
  const { includeStrapHinges = true, hingeSide = -1 } = options;
  const lg = new THREE.Group();
  const st = 0.14;

  // Cream perimeter frame backing + slightly inset proud red timber panel
  placeMesh(THREE, lg, new THREE.BoxGeometry(w, h, d), M.creamTrim, 0, 0, 0);
  placeMesh(THREE, lg, new THREE.BoxGeometry(w - st * 1.9, h - st * 1.9, d + 0.02), M.barnRed, 0, 0, 0.008);

  // Inner X-brace
  const innerW = w - st * 1.8;
  const innerH = h - st * 1.8;
  const diagLen = Math.hypot(innerW, innerH);
  const diagAng = Math.atan2(innerH, innerW);
  placeMesh(THREE, lg, new THREE.BoxGeometry(diagLen, 0.13, d + 0.05), M.creamTrim, 0, 0, 0.015, 0, 0, diagAng);
  placeMesh(THREE, lg, new THREE.BoxGeometry(diagLen, 0.13, d + 0.05), M.creamTrim, 0, 0, 0.015, 0, 0, -diagAng);

  // Iron strap hinges
  if (includeStrapHinges) {
    const strapLen = w * 0.42;
    for (const hy of [h * 0.34, -h * 0.34]) {
      const hx = hingeSide * (w * 0.5 - strapLen * 0.5 - 0.02);
      placeMesh(THREE, lg, new THREE.BoxGeometry(strapLen, 0.075, d + 0.075), M.ironBolt, hx, hy, 0.022);
    }
  }

  parent.add(lg);
  return lg;
}

/**
 * Builds the hero stylized Red Farm Barn & upgraded Farm Silo.
 * @param {typeof import('three')} THREE
 * @param {{ M: Record<string, any>, addOutlined: Function, gradMap?: any }} helpers
 * @param {number} [scale=1.0]
 */
export function buildFarmBarnHero(THREE, helpers, scale = 1.0) {
  const g = new THREE.Group();
  const M = helpers.M;
  const AM = getAccentMats(THREE, helpers);

  // Core dimensions (exact compatibility with original buildFarmBarn footprint)
  const halfW = 4.25;       // Total width = 8.5m
  const halfD = 5.75;       // Total depth = 11.5m
  const depth = halfD * 2;
  const plinthH = 0.65;     // Stone foundation height (y = 0..0.65)
  const wallTopY = 4.85;    // Eave height
  const knuckX = 2.65;      // Gambrel break X
  const knuckY = 7.65;      // Gambrel break Y
  const ridgeY = 9.05;      // Gambrel ridge apex Y

  // ---------------------------------------------------------------------------
  // 1. STEPPED STONE FOUNDATION PLINTH (y = 0..0.65) + CORNER QUOINS
  // ---------------------------------------------------------------------------
  const plinthGroup = new THREE.Group();
  placeOutlined(
    THREE, helpers, plinthGroup,
    new THREE.BoxGeometry(8.72, 0.56, 11.72),
    M.stoneWall, 1.018, false, 0, 0.28, 0
  );
  // Top projecting stone drip ledge
  placeMesh(THREE, plinthGroup, new THREE.BoxGeometry(8.84, 0.10, 11.84), M.postFooting, 0, 0.60, 0);

  // Corner stone quoins (alternating courses at all 4 corners)
  const quoinHeights = [0.16, 0.34, 0.52];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      quoinHeights.forEach((qy, idx) => {
        const longX = idx % 2 === 0;
        const qw = longX ? 0.52 : 0.34;
        const qd = longX ? 0.34 : 0.52;
        placeMesh(
          THREE, plinthGroup,
          new THREE.BoxGeometry(qw, 0.145, qd),
          M.postFooting,
          sx * (4.36 - qw * 0.5 + 0.06),
          qy,
          sz * (5.86 - qd * 0.5 + 0.06)
        );
      });
    }
  }

  // Front & rear concrete door threshold aprons
  for (const sz of [-1, 1]) {
    placeMesh(
      THREE, plinthGroup,
      new THREE.BoxGeometry(4.15, 0.14, 0.62),
      M.postFooting,
      0, 0.07, sz * (halfD + 0.26)
    );
  }
  g.add(plinthGroup);

  // ---------------------------------------------------------------------------
  // 2. WATERTIGHT GAMBREL BARN BODY (Walls + Gable End Fills via ExtrudeGeometry)
  // ---------------------------------------------------------------------------
  const barnShape = new THREE.Shape();
  barnShape.moveTo(-halfW, plinthH);
  barnShape.lineTo(halfW, plinthH);
  barnShape.lineTo(halfW, wallTopY);
  barnShape.lineTo(knuckX, knuckY);
  barnShape.lineTo(0, ridgeY);
  barnShape.lineTo(-knuckX, knuckY);
  barnShape.lineTo(-halfW, wallTopY);
  barnShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(barnShape, {
    depth: depth,
    bevelEnabled: false,
    steps: 1,
  });
  bodyGeo.translate(0, 0, -halfD);

  // Compute subtle non-uniform-aware outline by placing main body with crisp scaleOut
  // (using slightly conservative scaleOut so the 11.5m Z outline doesn't bloat)
  const bodyMesh = new THREE.Mesh(bodyGeo, M.barnRed);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  g.add(bodyMesh);
  const bodyOutline = new THREE.Mesh(bodyGeo, M.ink);
  bodyOutline.scale.set(1.024, 1.020, 1.018);
  bodyOutline.castShadow = false;
  bodyOutline.receiveShadow = false;
  g.add(bodyOutline);

  // Helper to evaluate gambrel roof height at any |x|
  const gambrelY = (absX) => {
    if (absX <= knuckX) {
      return ridgeY - ((ridgeY - knuckY) * absX) / knuckX;
    }
    return knuckY - ((knuckY - wallTopY) * (absX - knuckX)) / (halfW - knuckX);
  };

  // White corner pilasters
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeMesh(
        THREE, g,
        new THREE.BoxGeometry(0.24, wallTopY - plinthH + 0.04, 0.24),
        M.creamTrim,
        sx * (halfW + 0.01), (plinthH + wallTopY) * 0.5, sz * (halfD + 0.01)
      );
    }
  }

  // Horizontal cream belt course separating ground floor & gable loft
  for (const sz of [-1, 1]) {
    placeMesh(
      THREE, g,
      new THREE.BoxGeometry(halfW * 2 + 0.16, 0.13, 0.12),
      M.creamTrim,
      0, wallTopY - 0.04, sz * (halfD + 0.05)
    );
  }

  // Vertical board-and-batten timber siding strips along long side walls (skipping windows)
  const sideBattenZs = [-4.95, -2.25, -1.25, 1.25, 2.25, 4.95];
  for (const sx of [-1, 1]) {
    for (const bz of sideBattenZs) {
      placeMesh(
        THREE, g,
        new THREE.BoxGeometry(0.055, wallTopY - plinthH - 0.06, 0.08),
        M.woodDark,
        sx * (halfW + 0.025), (plinthH + wallTopY) * 0.5, bz
      );
    }
    // Horizontal side eave trim strip
    placeMesh(
      THREE, g,
      new THREE.BoxGeometry(0.10, 0.12, depth + 0.14),
      M.creamTrim,
      sx * (halfW + 0.03), wallTopY - 0.08, 0
    );
  }

  // Subtle vertical battens on front & rear gable upper triangles
  const gableBattenXs = [-2.95, -1.85, 1.85, 2.95];
  for (const sz of [-1, 1]) {
    for (const bx of gableBattenXs) {
      const topY = gambrelY(Math.abs(bx)) - 0.08;
      const h = topY - wallTopY;
      if (h > 0.35) {
        placeMesh(
          THREE, g,
          new THREE.BoxGeometry(0.07, h, 0.05),
          M.woodDark,
          bx, wallTopY + h * 0.5, sz * (halfD + 0.025)
        );
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3. GAMBREL ROOF SLOPES, EAVE OVERHANGS, FASCIA TRIM & RIDGE BEAM
  // ---------------------------------------------------------------------------
  const roofOverhangZ = 0.56;
  const roofLenZ = depth + roofOverhangZ * 2; // 12.62m
  const roofThick = 0.28;

  // Build one roof slope plane from high point (x1, y1) down to low point (x2, y2), mirrored for both sides.
  // With x2 > x1 and y2 < y1, local +Y = (-uy, ux) always points UP and OUTWARD away from the barn.
  const buildRoofSlope = (x1, y1, x2, y2, extendLow = 0.0, extendHigh = 0.0, addSeams = true) => {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const rawLen = Math.hypot(dx, dy);
    const ux = dx / rawLen;
    const uy = dy / rawLen;
    const nx = -uy; // Outward & upward normal (>0, >0)
    const ny = ux;

    const sx = x1 - ux * extendHigh;
    const sy = y1 - uy * extendHigh;
    const ex = x2 + ux * extendLow;
    const ey = y2 + uy * extendLow;
    const totalLen = rawLen + extendHigh + extendLow;

    const midX = (sx + ex) * 0.5 + nx * (roofThick * 0.5);
    const midY = (sy + ey) * 0.5 + ny * (roofThick * 0.5);
    const angle = Math.atan2(dy, dx);

    for (const side of [-1, 1]) {
      const slopeGroup = new THREE.Group();
      const sGeo = new THREE.BoxGeometry(totalLen, roofThick, roofLenZ);
      const sMesh = new THREE.Mesh(sGeo, M.barnRoof);
      sMesh.castShadow = true;
      sMesh.receiveShadow = true;
      slopeGroup.add(sMesh);

      const sOut = new THREE.Mesh(sGeo, M.ink);
      sOut.scale.set(1.018, 1.12, 1.012);
      sOut.castShadow = false;
      sOut.receiveShadow = false;
      slopeGroup.add(sOut);

      slopeGroup.position.set(side * midX, midY, 0);
      slopeGroup.rotation.z = side === 1 ? angle : -angle;
      g.add(slopeGroup);

      // Standing-seam roof ribs for crisp stylized cel-shading lines
      if (addSeams) {
        const seamZs = [-4.5, -1.5, 1.5, 4.5];
        for (const sz of seamZs) {
          placeMesh(
            THREE, slopeGroup,
            new THREE.BoxGeometry(totalLen - 0.14, 0.06, 0.08),
            M.ironBolt,
            0, roofThick * 0.5 + 0.025, sz
          );
        }
      }

      // Cream bargeboard fascia along front & rear gable overhang edges
      for (const fz of [-1, 1]) {
        placeMesh(
          THREE, slopeGroup,
          new THREE.BoxGeometry(totalLen + 0.06, roofThick + 0.08, 0.10),
          M.creamTrim,
          0, -0.02, fz * (roofLenZ * 0.5 - 0.03)
        );
      }
    }
    return { ex, ey, nx, ny };
  };

  // Lower steep slope: knuckle (2.65, 7.65) -> eave (4.25, 4.85), overhanging past eave
  const lowerEdge = buildRoofSlope(knuckX, knuckY, halfW, wallTopY, 0.62, 0.08, true);
  // Upper gentle slope: apex (0, 9.05) -> knuckle (2.65, 7.65)
  buildRoofSlope(0, ridgeY, knuckX, knuckY, 0.12, 0.04, true);

  // Cream horizontal eave fascia boards along the long sides
  for (const sx of [-1, 1]) {
    placeMesh(
      THREE, g,
      new THREE.BoxGeometry(0.11, 0.28, roofLenZ + 0.04),
      M.creamTrim,
      sx * (lowerEdge.ex + lowerEdge.nx * roofThick * 0.5 + 0.05),
      lowerEdge.ey + lowerEdge.ny * roofThick * 0.5,
      0
    );
  }

  // Ridge cap beam
  placeOutlined(
    THREE, helpers, g,
    new THREE.BoxGeometry(0.42, 0.24, roofLenZ + 0.10),
    M.creamTrim, 1.015, false, 0, ridgeY + 0.24, 0
  );

  // ---------------------------------------------------------------------------
  // 4. CENTRAL ROOF CUPOLA (VENT LANTERN) & IRON WEATHERVANE
  // ---------------------------------------------------------------------------
  const cupola = new THREE.Group();
  cupola.position.set(0, ridgeY, 0);

  // Square cream base straddling ridge (sunk slightly so zero gap)
  placeOutlined(
    THREE, helpers, cupola,
    new THREE.BoxGeometry(1.76, 1.15, 1.76),
    M.creamTrim, 1.03, true, 0, 0.38, 0
  );
  // Base molding skirt
  placeMesh(THREE, cupola, new THREE.BoxGeometry(1.94, 0.12, 1.94), M.creamTrim, 0, 0.96, 0);

  // Upper louvered lantern chamber
  placeOutlined(
    THREE, helpers, cupola,
    new THREE.BoxGeometry(1.48, 1.02, 1.48),
    M.woodDark, 1.03, true, 0, 1.50, 0
  );
  // White corner posts around lantern
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      placeMesh(THREE, cupola, new THREE.BoxGeometry(0.16, 1.08, 0.16), M.creamTrim, sx * 0.72, 1.50, sz * 0.72);
    }
  }
  // Louvered vent slats on all 4 sides
  const slatYs = [1.24, 1.50, 1.76];
  for (let sideIdx = 0; sideIdx < 4; sideIdx++) {
    const face = new THREE.Group();
    face.rotation.y = sideIdx * Math.PI * 0.5;
    for (const sy of slatYs) {
      placeMesh(THREE, face, new THREE.BoxGeometry(1.16, 0.055, 0.10), M.barnRoof, 0, sy, 0.75, 0.38, 0, 0);
    }
    cupola.add(face);
  }
  // Top lantern cornice
  placeMesh(THREE, cupola, new THREE.BoxGeometry(1.76, 0.12, 1.76), M.creamTrim, 0, 2.04, 0);

  // Pitched 4-sided pyramid mini-roof
  const cupRoof = new THREE.ConeGeometry(1.52, 1.08, 4);
  cupRoof.rotateY(Math.PI * 0.25);
  placeOutlined(THREE, helpers, cupola, cupRoof, M.barnRoof, 1.038, true, 0, 2.62, 0);

  // Iron weathervane (mast, sphere finial, N/S & E/W crossbars, arrow + tail fin)
  const vane = new THREE.Group();
  vane.position.set(0, 3.16, 0);
  placeMesh(THREE, vane, new THREE.CylinderGeometry(0.032, 0.04, 1.25, 6), M.ironBolt, 0, 0.55, 0);
  placeMesh(THREE, vane, new THREE.SphereGeometry(0.11, 8, 6), M.hayGold, 0, 0.18, 0);
  // N/S & E/W crossbars
  placeMesh(THREE, vane, new THREE.BoxGeometry(0.92, 0.035, 0.035), M.ironBolt, 0, 0.68, 0);
  placeMesh(THREE, vane, new THREE.BoxGeometry(0.035, 0.035, 0.92), M.ironBolt, 0, 0.68, 0);
  // Arrow shaft, arrowhead, and tail fin (angled slightly for dynamic silhouette)
  const arrow = new THREE.Group();
  arrow.position.y = 1.08;
  arrow.rotation.y = 0.55;
  placeMesh(THREE, arrow, new THREE.BoxGeometry(1.18, 0.04, 0.04), M.ironBolt, 0, 0, 0);
  const head = new THREE.ConeGeometry(0.10, 0.26, 4);
  head.rotateZ(-Math.PI * 0.5);
  placeMesh(THREE, arrow, head, M.ironBolt, 0.66, 0, 0);
  placeMesh(THREE, arrow, new THREE.BoxGeometry(0.28, 0.20, 0.03), M.ironBolt, -0.58, 0.02, 0);
  vane.add(arrow);
  cupola.add(vane);

  g.add(cupola);

  // ---------------------------------------------------------------------------
  // 5. FRONT & REAR RECESSED DOUBLE X-BRACED BARN DOORS + SLIDING RAIL
  // ---------------------------------------------------------------------------
  for (const sz of [-1, 1]) {
    const dg = new THREE.Group();
    dg.position.set(0, plinthH, sz * halfD);
    if (sz === -1) dg.rotation.y = Math.PI;

    const doorW = 3.68;
    const doorH = 3.62;
    const frameT = 0.16;

    // Cream outer doorway casing
    placeMesh(THREE, dg, new THREE.BoxGeometry(doorW + frameT * 2, frameT, 0.20), M.creamTrim, 0, doorH + frameT * 0.5, 0.06);
    placeMesh(THREE, dg, new THREE.BoxGeometry(frameT, doorH, 0.20), M.creamTrim, -(doorW * 0.5 + frameT * 0.5), doorH * 0.5, 0.06);
    placeMesh(THREE, dg, new THREE.BoxGeometry(frameT, doorH, 0.20), M.creamTrim, doorW * 0.5 + frameT * 0.5, doorH * 0.5, 0.06);

    // Dark recess backdrop
    placeMesh(THREE, dg, new THREE.BoxGeometry(doorW, doorH, 0.06), M.ironBolt, 0, doorH * 0.5, 0.015);

    // Left & right double X-braced door leaves
    const leafW = doorW * 0.5 - 0.04;
    const leftLeaf = buildDoorLeaf(THREE, dg, M, leafW, doorH - 0.06, 0.09, { hingeSide: -1 });
    leftLeaf.position.set(-leafW * 0.5 - 0.02, doorH * 0.5 - 0.01, 0.08);
    const rightLeaf = buildDoorLeaf(THREE, dg, M, leafW, doorH - 0.06, 0.09, { hingeSide: 1 });
    rightLeaf.position.set(leafW * 0.5 + 0.02, doorH * 0.5 - 0.01, 0.08);

    // Vertical iron pull handles near center seam
    for (const hs of [-1, 1]) {
      placeMesh(THREE, dg, new THREE.BoxGeometry(0.055, 0.42, 0.09), M.ironBolt, hs * 0.14, doorH * 0.40, 0.16);
    }

    // Overhead black iron sliding rail + mounting brackets + roller wheels
    const railY = doorH + frameT + 0.12;
    placeMesh(THREE, dg, new THREE.BoxGeometry(4.85, 0.11, 0.09), M.ironBolt, 0, railY, 0.15);
    for (const bx of [-2.1, -0.7, 0.7, 2.1]) {
      placeMesh(THREE, dg, new THREE.BoxGeometry(0.08, 0.22, 0.14), M.ironBolt, bx, railY, 0.08);
    }
    for (const rx of [-1.45, -0.40, 0.40, 1.45]) {
      // Roller wheel
      placeMesh(THREE, dg, new THREE.CylinderGeometry(0.095, 0.095, 0.06, 8), M.ironBolt, rx, railY + 0.02, 0.18, Math.PI * 0.5, 0, 0);
      // Hanger strap down to door top
      placeMesh(THREE, dg, new THREE.BoxGeometry(0.075, 0.36, 0.045), M.ironBolt, rx, railY - 0.18, 0.16);
    }

    g.add(dg);
  }

  // ---------------------------------------------------------------------------
  // 6. FRONT GABLE HAYLOFT DOOR (AJAR WITH HAY PEEKING) + HOIST BEAM & PULLEY
  // ---------------------------------------------------------------------------
  const loft = new THREE.Group();
  loft.position.set(0, 6.08, halfD);

  const loftW = 2.04;
  const loftH = 1.84;
  const loftFT = 0.14;

  // Cream frame
  placeMesh(THREE, loft, new THREE.BoxGeometry(loftW + loftFT * 2, loftFT, 0.18), M.creamTrim, 0, loftH * 0.5 + loftFT * 0.5, 0.05);
  placeMesh(THREE, loft, new THREE.BoxGeometry(loftW + loftFT * 2, loftFT, 0.18), M.creamTrim, 0, -loftH * 0.5 - loftFT * 0.5, 0.05);
  placeMesh(THREE, loft, new THREE.BoxGeometry(loftFT, loftH, 0.18), M.creamTrim, -loftW * 0.5 - loftFT * 0.5, 0, 0.05);
  placeMesh(THREE, loft, new THREE.BoxGeometry(loftFT, loftH, 0.18), M.creamTrim, loftW * 0.5 + loftFT * 0.5, 0, 0.05);

  // Dark loft recess
  placeMesh(THREE, loft, new THREE.BoxGeometry(loftW, loftH, 0.06), M.ironBolt, 0, 0, 0.01);

  // Golden hay bales peeking out of the hayloft opening
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.92, 0.56, 0.52), M.hayGold, -0.32, -0.58, 0.16, 0, 0.12, 0.02);
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.94, 0.06, 0.54), M.hayBand, -0.32, -0.58, 0.16, 0, 0.12, 0.02);
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.84, 0.50, 0.46), M.hayGold, 0.42, -0.60, 0.06, 0, -0.14, 0);
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.86, 0.055, 0.48), M.hayBand, 0.42, -0.60, 0.06, 0, -0.14, 0);
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.76, 0.46, 0.42), M.hayGold, -0.10, -0.08, -0.02, 0.04, 0.08, -0.05);

  // Double hayloft doors swung slightly open
  const llw = loftW * 0.5 - 0.03;
  const loftLeftPivot = new THREE.Group();
  loftLeftPivot.position.set(-loftW * 0.5, 0, 0.08);
  loftLeftPivot.rotation.y = -0.82;
  const loftLeftLeaf = buildDoorLeaf(THREE, loftLeftPivot, M, llw, loftH - 0.06, 0.08, { includeStrapHinges: true, hingeSide: -1 });
  loftLeftLeaf.position.set(llw * 0.5, 0, 0);
  loft.add(loftLeftPivot);

  const loftRightPivot = new THREE.Group();
  loftRightPivot.position.set(loftW * 0.5, 0, 0.08);
  loftRightPivot.rotation.y = 0.62;
  const loftRightLeaf = buildDoorLeaf(THREE, loftRightPivot, M, llw, loftH - 0.06, 0.08, { includeStrapHinges: true, hingeSide: 1 });
  loftRightLeaf.position.set(-llw * 0.5, 0, 0);
  loft.add(loftRightPivot);

  // Overhanging timber hay-hoist beam + knee brace + pulley wheel + rope & hook
  const hoistY = 1.98;
  placeOutlined(
    THREE, helpers, loft,
    new THREE.BoxGeometry(0.24, 0.28, 2.05),
    M.woodDark, 1.035, false, 0, hoistY, 0.72
  );
  // Diagonal knee brace
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.18, 0.92, 0.18), M.woodBrace, 0, hoistY - 0.36, 0.34, 0.78, 0, 0);
  // Pulley housing & wheel
  placeMesh(THREE, loft, new THREE.BoxGeometry(0.16, 0.28, 0.24), M.ironBolt, 0, hoistY - 0.22, 1.48);
  placeMesh(THREE, loft, new THREE.CylinderGeometry(0.16, 0.16, 0.07, 10), M.ironBolt, 0, hoistY - 0.36, 1.48, 0, 0, Math.PI * 0.5);
  // Hanging rope + stylized hook
  placeMesh(THREE, loft, new THREE.CylinderGeometry(0.025, 0.025, 1.35, 5), M.hayBand, 0, hoistY - 1.12, 1.48);
  placeMesh(THREE, loft, new THREE.TorusGeometry(0.095, 0.028, 6, 8, Math.PI * 1.4), M.ironBolt, 0, hoistY - 1.84, 1.48, 0, 0, Math.PI * 0.75);

  g.add(loft);

  // Rear gable closed hayloft door + small upper louver vent
  const rearLoft = new THREE.Group();
  rearLoft.position.set(0, 6.08, -halfD);
  rearLoft.rotation.y = Math.PI;
  placeMesh(THREE, rearLoft, new THREE.BoxGeometry(1.96, 1.72, 0.14), M.creamTrim, 0, 0, 0.04);
  buildDoorLeaf(THREE, rearLoft, M, 0.84, 1.48, 0.08, { hingeSide: -1 }).position.set(-0.44, 0, 0.08);
  buildDoorLeaf(THREE, rearLoft, M, 0.84, 1.48, 0.08, { hingeSide: 1 }).position.set(0.44, 0, 0.08);
  // Small gable peak vent
  placeMesh(THREE, rearLoft, new THREE.BoxGeometry(0.76, 0.76, 0.12), M.creamTrim, 0, 1.92, 0.04);
  placeMesh(THREE, rearLoft, new THREE.BoxGeometry(0.56, 0.56, 0.13), M.barnRoof, 0, 1.92, 0.05);
  g.add(rearLoft);

  // ---------------------------------------------------------------------------
  // 7. MULTI-PANE GLOWING WINDOWS WITH SHUTTERS
  // ---------------------------------------------------------------------------
  // Side long walls: 3 windows each side
  const sideWinZs = [-3.4, 0.0, 3.4];
  for (const sx of [-1, 1]) {
    for (const wz of sideWinZs) {
      const w = buildWindow(THREE, g, M, AM, { width: 1.05, height: 1.22, panesX: 2, panesY: 2, shutters: true });
      w.position.set(sx * halfW, 2.86, wz);
      w.rotation.y = sx === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    }
  }
  // Front & rear flanking windows (beside the wide doors)
  for (const sz of [-1, 1]) {
    for (const wx of [-3.06, 3.06]) {
      const w = buildWindow(THREE, g, M, AM, { width: 0.90, height: 1.02, panesX: 2, panesY: 2, shutters: true });
      w.position.set(wx, 2.86, sz * halfD);
      w.rotation.y = sz === 1 ? 0 : Math.PI;
    }
  }

  // ---------------------------------------------------------------------------
  // 8. UPGRADED FARM SILO AT (-5.8, 0, -1.8) + LADDER, CHUTE & METAL DOME
  // ---------------------------------------------------------------------------
  const silo = new THREE.Group();
  silo.position.set(-5.8, 0, -1.8);

  const sRTop = 1.76;
  const sRBot = 1.84;
  const sBaseH = 0.88;
  const sBodyH = 8.05;
  const sBodyCenterY = sBaseH + sBodyH * 0.5; // 4.905
  const sEaveY = sBaseH + sBodyH;             // 8.93

  // Stone base collar
  placeOutlined(
    THREE, helpers, silo,
    new THREE.CylinderGeometry(1.98, 2.08, sBaseH, 12),
    M.stoneWall, 1.03, false, 0, sBaseH * 0.5, 0
  );
  // Stepped stone cap ring
  placeMesh(THREE, silo, new THREE.CylinderGeometry(2.06, 2.06, 0.14, 12), M.postFooting, 0, sBaseH + 0.04, 0);

  // Main cylindrical silo body (barn red with crisp ink outline & shadow)
  placeOutlined(
    THREE, helpers, silo,
    new THREE.CylinderGeometry(sRTop, sRBot, sBodyH, 12),
    M.barnRed, 1.032, true, 0, sBodyCenterY, 0
  );

  // Vertical staves / ribs around perimeter
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const ribX = Math.cos(ang) * 1.805;
    const ribZ = Math.sin(ang) * 1.805;
    const rib = placeMesh(THREE, silo, new THREE.BoxGeometry(0.055, sBodyH - 0.12, 0.085), M.woodDark, ribX, sBodyCenterY, ribZ);
    rib.rotation.y = -ang;
  }

  // Tension hoops with bolted bracket lugs
  const hoopYs = [1.65, 3.05, 4.45, 5.85, 7.25, 8.58];
  for (const hy of hoopYs) {
    const t = (hy - sBaseH) / sBodyH;
    const rAtY = sRBot + (sRTop - sRBot) * t + 0.05;
    const hoop = placeMesh(THREE, silo, new THREE.CylinderGeometry(rAtY, rAtY, 0.095, 12), M.ironBolt, 0, hy, 0);
    hoop.receiveShadow = false;

    // Two bolted tension lugs per hoop
    for (const lugAng of [Math.PI * 0.5, -Math.PI * 0.5]) {
      const lx = Math.cos(lugAng) * (rAtY + 0.045);
      const lz = Math.sin(lugAng) * (rAtY + 0.045);
      const lug = placeMesh(THREE, silo, new THREE.BoxGeometry(0.14, 0.12, 0.12), M.ironBolt, lx, hy, lz);
      lug.rotation.y = -lugAng;
    }
  }

  // Galvanized ribbed metal dome roof
  placeMesh(THREE, silo, new THREE.CylinderGeometry(1.94, 1.94, 0.14, 12), M.creamTrim, 0, sEaveY + 0.03, 0);
  placeOutlined(
    THREE, helpers, silo,
    new THREE.SphereGeometry(1.88, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5),
    AM.siloMetal, 1.036, true, 0, sEaveY + 0.05, 0
  );
  // 6 standing-seam dome ribs radiating from apex
  for (let i = 0; i < 6; i++) {
    const rAng = (i / 6) * Math.PI * 2;
    const seamHolder = new THREE.Group();
    seamHolder.position.set(0, sEaveY + 0.05, 0);
    seamHolder.rotation.y = rAng;
    const ribArc = placeMesh(
      THREE, seamHolder,
      new THREE.TorusGeometry(1.90, 0.038, 3, 6, Math.PI * 0.48),
      M.ironBolt, 0, 0, 0, 0, 0, Math.PI * 0.02
    );
    ribArc.receiveShadow = false;
    silo.add(seamHolder);
  }
  // Ventilator cap on apex of dome
  placeMesh(THREE, silo, new THREE.CylinderGeometry(0.28, 0.32, 0.34, 8), AM.siloMetal, 0, sEaveY + 1.98, 0);
  placeMesh(THREE, silo, new THREE.ConeGeometry(0.46, 0.30, 8), M.ironBolt, 0, sEaveY + 2.26, 0);
  placeMesh(THREE, silo, new THREE.SphereGeometry(0.08, 6, 4), M.hayGold, 0, sEaveY + 2.46, 0);

  // Front-facing (+Z) vertical iron access ladder + protective chute enclosure
  const ladderGroup = new THREE.Group();
  ladderGroup.rotation.y = -Math.PI * 0.5; // local +X maps to world +Z
  const ladderX = 1.92;
  placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.055, sBodyH - 0.15, 0.055), M.ironBolt, ladderX, sBodyCenterY + 0.05, -0.34);
  placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.055, sBodyH - 0.15, 0.055), M.ironBolt, ladderX, sBodyCenterY + 0.05, 0.34);
  const rungCount = 10;
  for (let i = 0; i < rungCount; i++) {
    const ry = 1.35 + (i / (rungCount - 1)) * (sEaveY - 1.65);
    placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.04, 0.04, 0.68), M.ironBolt, ladderX, ry, 0);
  }
  // Protective chute enclosure framing the ladder
  placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.68, sBodyH - 0.5, 0.08), AM.siloMetal, 1.98, sBodyCenterY + 0.2, -0.52);
  placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.68, sBodyH - 0.5, 0.08), AM.siloMetal, 1.98, sBodyCenterY + 0.2, 0.52);
  placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.08, sBodyH - 0.5, 1.12), AM.siloMetal, 2.30, sBodyCenterY + 0.2, 0);
  // Chute top weather cap
  placeMesh(THREE, ladderGroup, new THREE.BoxGeometry(0.92, 0.12, 1.24), M.barnRoof, 2.02, sEaveY - 0.02, 0, 0, 0, -0.18);
  silo.add(ladderGroup);

  // Connecting covered feed chute / breezeway wrapping joint between silo & barn west wall
  // Distance from silo center (-5.8) to barn west wall (-4.25) is 1.55m
  placeMesh(THREE, silo, new THREE.BoxGeometry(1.10, 3.30, 1.56), M.barnRed, 1.48, 1.65, 0);
  placeMesh(THREE, silo, new THREE.BoxGeometry(1.18, 0.58, 1.64), M.stoneWall, 1.48, 0.29, 0);
  placeMesh(THREE, silo, new THREE.BoxGeometry(1.24, 0.16, 1.82), M.barnRoof, 1.48, 3.38, 0, 0.16, 0, 0);

  g.add(silo);

  g.scale.setScalar(scale);
  return g;
}
