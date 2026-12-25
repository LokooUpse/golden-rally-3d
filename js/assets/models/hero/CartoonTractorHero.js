/**
 * GOLDEN HARVEST RALLY 3D — Hero Stylized Cartoon Tractor (1980s Nordic/European Farm Tractor)
 * Inspired by classic Valmet / John Deere 2040 / Zetor silhouettes with crisp cel-shaded outlines.
 *
 * Self-contained ES module: export function buildCartoonTractorHero(THREE, helpers, scale = 1.0)
 *
 * Orientation & footprint:
 *   - Front faces +Z
 *   - Centered on X = 0
 *   - Tires rest cleanly on Y = 0
 *   - Approx bounds at scale = 1.0: width ~2.42m, length ~4.08m, height ~3.15m
 *   - Strictly EMPTY cab interior (no driver/person/hands)
 */

let _cachedMats = null;
let _cachedGradRef = null;

function getHeroTractorMats(THREE, helpers) {
  const gradMap = helpers?.gradMap || null;
  if (_cachedMats && _cachedGradRef === gradMap) return _cachedMats;

  _cachedGradRef = gradMap;
  const toon = (color, extra = {}) =>
    new THREE.MeshToonMaterial({ color, gradientMap: gradMap, ...extra });

  _cachedMats = {
    tractorGreen: toon(0x2e9e36),
    tractorGreenDark: toon(0x1f7327),
    rimYellow: toon(0xffd22b),
    tireDark: toon(0x242426),
    chassisDark: toon(0x2e3136),
    chrome: toon(0xd9e1e8),
    glassBlue: toon(0x7ec8f2, {
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    headlightGlow: toon(0xfff3b0, {
      emissive: 0xffe484,
      emissiveIntensity: 0.45,
    }),
    tailRed: toon(0xe63946, {
      emissive: 0x991b1b,
      emissiveIntensity: 0.25,
    }),
    amberBeacon: toon(0xf59e0b, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.4,
    }),
    seatBlack: toon(0x1e1f22),
  };
  Object.values(_cachedMats).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  return _cachedMats;
}

export function buildCartoonTractorHero(THREE, helpers, scale = 1.0) {
  const g = new THREE.Group();
  g.name = 'CartoonTractorHero';

  const M = helpers.M;
  const addOutlined = helpers.addOutlined;
  const mats = getHeroTractorMats(THREE, helpers);
  const {
    tractorGreen,
    tractorGreenDark,
    rimYellow,
    tireDark,
    chassisDark,
    chrome,
    glassBlue,
    headlightGlow,
    tailRed,
    amberBeacon,
    seatBlack,
  } = mats;

  // Wrapper ensures outline always shares the same transform even when
  // helpers.addOutlined appends the outline mesh to `parent` instead of `mesh`.
  const addOut = (parent, geo, mat, scaleOut = 1.045, castShadow = false, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    if (rx || ry || rz) holder.rotation.set(rx, ry, rz);
    parent.add(holder);
    return addOutlined(holder, geo, mat, scaleOut, castShadow);
  };

  const addMesh = (parent, geo, mat, castShadow = false, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    m.position.set(x, y, z);
    if (rx || ry || rz) m.rotation.set(rx, ry, rz);
    parent.add(m);
    return m;
  };

  // =========================================================================
  // 1. CHASSIS FRAME RAILS, AXLES, ENGINE BLOCK & FRONT BALLAST WEIGHTS
  // =========================================================================
  const chassis = new THREE.Group();
  chassis.name = 'Chassis';
  g.add(chassis);

  // Longitudinal heavy cast-iron frame rails
  const railGeo = new THREE.BoxGeometry(0.16, 0.22, 2.72);
  addOut(chassis, railGeo, chassisDark, 1.045, true, -0.34, 0.92, 0.56);
  addOut(chassis, railGeo, chassisDark, 1.045, true, 0.34, 0.92, 0.56);

  // Front crossmember & central engine sump / transmission belly
  addOut(chassis, new THREE.BoxGeometry(0.76, 0.44, 1.48), chassisDark, 1.04, true, 0, 1.06, 1.08);
  // Lower engine oil pan detail
  addMesh(chassis, new THREE.BoxGeometry(0.56, 0.16, 0.88), seatBlack, false, 0, 0.78, 1.02);
  // Rear gearbox & differential housing
  addOut(chassis, new THREE.BoxGeometry(0.84, 0.56, 1.28), chassisDark, 1.038, true, 0, 0.94, -0.36);

  // Rear axle trumpet housings spanning to rear wheels
  const rearAxleGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.94, 8);
  rearAxleGeo.rotateZ(Math.PI / 2);
  addOut(chassis, rearAxleGeo, chassisDark, 1.045, true, 0, 0.94, -0.58);

  // Front axle beam, pivot bracket, tie-rod & steering knuckles
  addMesh(chassis, new THREE.BoxGeometry(1.56, 0.11, 0.13), chassisDark, false, 0, 0.56, 1.42);
  addMesh(chassis, new THREE.BoxGeometry(0.24, 0.22, 0.26), chassisDark, false, 0, 0.66, 1.42);
  // Tie-rod behind front axle
  const tieRodGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.38, 6);
  tieRodGeo.rotateZ(Math.PI / 2);
  addMesh(chassis, tieRodGeo, ironBoltMat(M, chassisDark), false, 0, 0.52, 1.24);
  for (const sx of [-1, 1]) {
    const knuckleGeo = new THREE.CylinderGeometry(0.065, 0.065, 0.24, 6);
    addMesh(chassis, knuckleGeo, chassisDark, false, sx * 0.74, 0.58, 1.42);
  }

  // Exposed side engine detail (cylinder head ribs & hydraulic lines)
  const hydCylGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.62, 6);
  hydCylGeo.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) {
    addMesh(chassis, new THREE.BoxGeometry(0.10, 0.24, 0.78), seatBlack, false, sx * 0.44, 1.12, 1.12);
    addMesh(chassis, hydCylGeo, chrome, false, sx * 0.49, 1.02, 1.06);
  }

  // Front cast-iron ballast weight stack + tow clevis bumper
  const ballast = new THREE.Group();
  ballast.name = 'FrontBallast';
  g.add(ballast);

  // Bracket plate
  addOut(ballast, new THREE.BoxGeometry(0.86, 0.16, 0.28), chassisDark, 1.045, true, 0, 0.86, 1.98);
  // 5 segmented cast-iron weight plates
  const plateGeo = new THREE.BoxGeometry(0.11, 0.34, 0.26);
  for (let i = 0; i < 5; i++) {
    const px = (i - 2) * 0.145;
    addMesh(ballast, plateGeo, i % 2 === 0 ? seatBlack : chassisDark, false, px, 0.90, 2.08);
  }
  // Retaining rod across weight plates
  const rodGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.84, 6);
  rodGeo.rotateZ(Math.PI / 2);
  addMesh(ballast, rodGeo, chrome, false, 0, 0.96, 2.18);
  // Front tow clevis pin
  addMesh(ballast, new THREE.BoxGeometry(0.18, 0.10, 0.14), M.ironBolt, false, 0, 0.74, 2.12);
  addMesh(ballast, new THREE.CylinderGeometry(0.026, 0.026, 0.16, 6), rimYellow, false, 0, 0.74, 2.17);

  // =========================================================================
  // 2. SCULPTED TAPERED GREEN ENGINE HOOD, GRILLE, LIVERY & LOUVERS
  // =========================================================================
  const hoodGroup = new THREE.Group();
  hoodGroup.name = 'EngineHood';
  g.add(hoodGroup);

  // Side silhouette extruded along X axis, then centered so front nose slopes subtly forward
  const hoodShape = new THREE.Shape();
  // Coordinates in (z, y) mapped to shape (x = z, y = y) then rotated -PI/2 around Y so +X_shape -> +Z_world
  hoodShape.moveTo(0.12, 1.24);
  hoodShape.lineTo(1.86, 1.24);
  hoodShape.lineTo(1.90, 1.32);
  hoodShape.lineTo(1.86, 1.72);
  hoodShape.lineTo(1.76, 1.79);
  hoodShape.lineTo(0.12, 1.88);
  hoodShape.closePath();

  const hoodWidth = 0.84;
  const hoodExtrude = new THREE.ExtrudeGeometry(hoodShape, {
    depth: hoodWidth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: 2,
    curveSegments: 1,
  });
  hoodExtrude.translate(0, 0, -hoodWidth / 2);
  hoodExtrude.rotateY(-Math.PI / 2);
  addOut(hoodGroup, hoodExtrude, tractorGreen, 1.035, true);

  // Lower dark-green hood skirt trim
  addMesh(hoodGroup, new THREE.BoxGeometry(0.92, 0.08, 1.66), tractorGreenDark, false, 0, 1.22, 1.00);

  // Crisp yellow horizontal livery stripe along both sides + cream top pinstripe
  const stripeGeo = new THREE.BoxGeometry(0.025, 0.11, 1.64);
  const pinGeo = new THREE.BoxGeometry(0.028, 0.025, 1.62);
  for (const sx of [-1, 1]) {
    addMesh(hoodGroup, stripeGeo, rimYellow, false, sx * 0.505, 1.56, 1.00);
    addMesh(hoodGroup, pinGeo, M.creamTrim, false, sx * 0.507, 1.63, 1.00);
  }

  // Side engine louver vents (4 crisp horizontal bars per side)
  const louverGeo = new THREE.BoxGeometry(0.03, 0.035, 0.54);
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      addMesh(hoodGroup, louverGeo, seatBlack, false, sx * 0.504, 1.32 + i * 0.058, 1.34);
    }
  }

  // Front radiator grille surround bezel (yellow/chrome) + recessed dark grille with slats
  addMesh(hoodGroup, new THREE.BoxGeometry(0.76, 0.44, 0.06), rimYellow, false, 0, 1.52, 1.935);
  addMesh(hoodGroup, new THREE.BoxGeometry(0.68, 0.36, 0.07), seatBlack, false, 0, 1.52, 1.945);
  const slatGeo = new THREE.BoxGeometry(0.64, 0.028, 0.025);
  for (let i = 0; i < 5; i++) {
    addMesh(hoodGroup, slatGeo, chrome, false, 0, 1.39 + i * 0.065, 1.98);
  }
  // Classic center emblem badge on front grille
  addMesh(hoodGroup, new THREE.CylinderGeometry(0.055, 0.055, 0.025, 6), rimYellow, false, 0, 1.70, 1.96, Math.PI / 2, 0, 0);

  // Radiator cap / hood latch detail on top cowl
  addMesh(hoodGroup, new THREE.CylinderGeometry(0.055, 0.06, 0.045, 8), chrome, false, 0, 1.855, 1.60);

  // =========================================================================
  // 3. TWIN STALK-MOUNTED ROUND HEADLIGHTS & FRONT AMBER INDICATORS
  // =========================================================================
  const stalkGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.18, 6);
  stalkGeo.rotateZ(Math.PI / 2);
  const hlBezelGeo = new THREE.CylinderGeometry(0.115, 0.095, 0.12, 10);
  hlBezelGeo.rotateX(Math.PI / 2);
  const hlLensGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.03, 10);
  hlLensGeo.rotateX(Math.PI / 2);

  for (const sx of [-1, 1]) {
    addMesh(hoodGroup, stalkGeo, chassisDark, false, sx * 0.56, 1.44, 1.76);
    addOut(hoodGroup, hlBezelGeo, chassisDark, 1.07, false, sx * 0.67, 1.44, 1.78);
    addMesh(hoodGroup, hlLensGeo, headlightGlow, false, sx * 0.67, 1.44, 1.84);
  }

  // Side amber indicator lights on front cab pillar mounts
  const indGeo = new THREE.BoxGeometry(0.08, 0.075, 0.065);
  for (const sx of [-1, 1]) {
    addMesh(g, indGeo, amberBeacon, false, sx * 0.78, 1.66, 0.24);
  }

  // =========================================================================
  // 4. TALL VERTICAL EXHAUST STACK (RIGHT) & AIR-CLEANER INTAKE (LEFT)
  // =========================================================================
  const exhaust = new THREE.Group();
  exhaust.name = 'ExhaustStack';
  g.add(exhaust);

  // Base flange + main pipe rising to y ~2.92
  addMesh(exhaust, new THREE.CylinderGeometry(0.075, 0.085, 0.10, 8), chassisDark, false, 0.44, 1.86, 1.24);
  addOut(exhaust, new THREE.CylinderGeometry(0.052, 0.055, 1.06, 8), seatBlack, 1.08, false, 0.44, 2.38, 1.24);
  // Perforated heat shield collar
  addMesh(exhaust, new THREE.CylinderGeometry(0.082, 0.082, 0.42, 8), chrome, false, 0.44, 2.18, 1.24);
  // Curved exhaust tip + rain flap cap
  addMesh(exhaust, new THREE.CylinderGeometry(0.048, 0.052, 0.16, 8), seatBlack, false, 0.44, 2.91, 1.28, 0.48, 0, 0);
  addMesh(exhaust, new THREE.CylinderGeometry(0.062, 0.062, 0.018, 8), chrome, false, 0.44, 2.98, 1.32, 0.18, 0, 0);

  // Mushroom air-cleaner intake stack on left side
  const intake = new THREE.Group();
  intake.name = 'AirIntake';
  g.add(intake);
  addMesh(intake, new THREE.CylinderGeometry(0.046, 0.046, 0.44, 8), seatBlack, false, -0.40, 2.02, 1.36);
  addOut(intake, new THREE.CylinderGeometry(0.115, 0.105, 0.095, 8), tractorGreenDark, 1.06, false, -0.40, 2.26, 1.36);
  addMesh(intake, new THREE.SphereGeometry(0.112, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.55), tractorGreen, false, -0.40, 2.28, 1.36);

  // =========================================================================
  // 5. OPEN-FRAMED 4-PILLAR SAFETY CAB (ROPS) + VISIBLE EMPTY INTERIOR
  // =========================================================================
  const cab = new THREE.Group();
  cab.name = 'SafetyCab';
  g.add(cab);

  // Cab floor platform
  addOut(cab, new THREE.BoxGeometry(1.32, 0.10, 1.28), chassisDark, 1.035, true, 0, 1.22, -0.52);

  // Lower cab kick panels / doors (green framed, leaving upper glass wide open)
  addOut(cab, new THREE.BoxGeometry(1.30, 0.34, 0.08), tractorGreenDark, 1.04, false, 0, 1.42, 0.10);
  for (const sx of [-1, 1]) {
    addOut(cab, new THREE.BoxGeometry(0.07, 0.42, 0.88), tractorGreenDark, 1.04, false, sx * 0.635, 1.44, -0.34);
    // Side door handle
    addMesh(cab, new THREE.BoxGeometry(0.04, 0.035, 0.16), chrome, false, sx * 0.69, 1.56, -0.56);
    // Lower window belt rail
    addMesh(cab, new THREE.BoxGeometry(0.065, 0.055, 1.18), tractorGreen, false, sx * 0.64, 1.66, -0.50);
  }

  // 4 slim ROPS corner pillars (front A-pillars slightly raked backward)
  const aPillarGeo = new THREE.BoxGeometry(0.075, 1.16, 0.075);
  const cPillarGeo = new THREE.BoxGeometry(0.085, 1.18, 0.085);
  for (const sx of [-1, 1]) {
    addOut(cab, aPillarGeo, tractorGreen, 1.06, false, sx * 0.62, 2.22, 0.04, -0.14, 0, sx * 0.04);
    addOut(cab, cPillarGeo, tractorGreen, 1.06, false, sx * 0.61, 2.22, -1.08, 0.03, 0, sx * 0.03);
  }
  // Upper window header frame rails
  addMesh(cab, new THREE.BoxGeometry(1.26, 0.06, 0.06), tractorGreenDark, false, 0, 2.75, -0.04);
  addMesh(cab, new THREE.BoxGeometry(1.26, 0.06, 0.06), tractorGreenDark, false, 0, 2.75, -1.06);

  // Translucent blue toon windows (windshield, side windows, rear window)
  // Front angled windshield
  addMesh(cab, new THREE.PlaneGeometry(1.16, 1.06), glassBlue, false, 0, 2.20, 0.04, -0.14, 0, 0);
  // Side windows
  for (const sx of [-1, 1]) {
    addMesh(cab, new THREE.PlaneGeometry(1.06, 1.06), glassBlue, false, sx * 0.625, 2.20, -0.52, 0, Math.PI / 2, 0);
  }
  // Rear window
  addMesh(cab, new THREE.PlaneGeometry(1.16, 1.04), glassBlue, false, 0, 2.20, -1.07, 0.03, Math.PI, 0);

  // Overhanging sculpted green cab roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.74, -0.66);
  roofShape.lineTo(0.74, -0.66);
  roofShape.lineTo(0.70, 0.68);
  roofShape.lineTo(-0.70, 0.68);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 1,
  });
  roofGeo.rotateX(Math.PI / 2);
  addOut(cab, roofGeo, tractorGreen, 1.032, true, 0, 2.91, -0.52);
  // Cream roof hatch / cap panel for extra Nordic cartoon pop
  addMesh(cab, new THREE.BoxGeometry(0.78, 0.04, 0.72), M.creamTrim, false, 0, 2.97, -0.54);

  // Twin front roof work lights
  const workLightGeo = new THREE.BoxGeometry(0.13, 0.085, 0.08);
  for (const sx of [-1, 1]) {
    addMesh(cab, workLightGeo, chassisDark, false, sx * 0.44, 2.86, 0.22);
    addMesh(cab, new THREE.PlaneGeometry(0.10, 0.06), headlightGlow, false, sx * 0.44, 2.86, 0.262);
  }

  // Flashing orange roof beacon on short stalk (brings total height to ~3.15m)
  addMesh(cab, new THREE.CylinderGeometry(0.032, 0.042, 0.065, 6), chassisDark, false, 0, 2.97, -0.44);
  addOut(cab, new THREE.CylinderGeometry(0.068, 0.075, 0.11, 8), amberBeacon, 1.07, false, 0, 3.03, -0.44);
  addMesh(cab, new THREE.SphereGeometry(0.068, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.5), amberBeacon, false, 0, 3.065, -0.44);

  // Twin side-view mirrors on stalk arms
  for (const sx of [-1, 1]) {
    addMesh(cab, new THREE.CylinderGeometry(0.015, 0.015, 0.28, 6), chassisDark, false, sx * 0.77, 2.38, 0.08, 0, 0, Math.PI / 2);
    addMesh(cab, new THREE.BoxGeometry(0.04, 0.22, 0.13), seatBlack, false, sx * 0.90, 2.36, 0.08, 0, -sx * 0.25, 0);
    addMesh(cab, new THREE.PlaneGeometry(0.10, 0.18), chrome, false, sx * 0.90, 2.36, 0.012, 0, Math.PI - sx * 0.25, 0);
  }

  // --- VISIBLE EMPTY CAB INTERIOR (STRICTLY ZERO DRIVER/PERSON/HANDS) ---
  const interior = new THREE.Group();
  interior.name = 'EmptyCabInterior';
  cab.add(interior);

  // Contoured black seat
  addMesh(interior, new THREE.BoxGeometry(0.26, 0.22, 0.26), chassisDark, false, 0, 1.38, -0.66);
  addMesh(interior, new THREE.BoxGeometry(0.46, 0.11, 0.44), seatBlack, false, 0, 1.52, -0.62);
  addMesh(interior, new THREE.BoxGeometry(0.44, 0.46, 0.10), seatBlack, false, 0, 1.76, -0.82, -0.16, 0, 0);
  for (const sx of [-1, 1]) {
    addMesh(interior, new THREE.BoxGeometry(0.06, 0.055, 0.30), seatBlack, false, sx * 0.24, 1.66, -0.64);
  }

  // Dashboard instrument pod + tiny dial faces
  addMesh(interior, new THREE.BoxGeometry(0.86, 0.34, 0.28), chassisDark, false, 0, 1.64, -0.02);
  const dialGeo = new THREE.CircleGeometry(0.048, 6);
  for (const dx of [-0.18, 0, 0.18]) {
    addMesh(interior, dialGeo, M.creamTrim, false, dx, 1.72, -0.165, 0, Math.PI, 0);
  }

  // Angled steering column & steering wheel
  addMesh(interior, new THREE.CylinderGeometry(0.032, 0.038, 0.38, 6), chassisDark, false, 0, 1.82, -0.18, -0.58, 0, 0);
  const swGeo = new THREE.TorusGeometry(0.16, 0.022, 5, 10);
  addMesh(interior, swGeo, seatBlack, false, 0, 1.98, -0.29, 0.96, 0, 0);
  // Steering wheel spokes
  const spokeGeo = new THREE.BoxGeometry(0.30, 0.018, 0.018);
  addMesh(interior, spokeGeo, seatBlack, false, 0, 1.98, -0.29, 0.96, 0, 0);

  // Two floor gear / hydraulic shift levers with ball knobs
  addMesh(interior, new THREE.CylinderGeometry(0.014, 0.014, 0.44, 5), chrome, false, 0.24, 1.48, -0.24, 0.14, 0, -0.12);
  addMesh(interior, new THREE.SphereGeometry(0.032, 5, 4), rimYellow, false, 0.27, 1.70, -0.21);
  addMesh(interior, new THREE.CylinderGeometry(0.014, 0.014, 0.38, 5), chrome, false, 0.36, 1.45, -0.34, 0.08, 0, -0.2);
  addMesh(interior, new THREE.SphereGeometry(0.028, 5, 4), tailRed, false, 0.40, 1.64, -0.32);

  // =========================================================================
  // 6. CURVED REAR MUDGUARD FENDERS, BOARDING STEPS & FUEL TANK
  // =========================================================================
  const fenders = new THREE.Group();
  fenders.name = 'MudguardFenders';
  g.add(fenders);

  const fInner = 1.00;
  const fOuter = 1.11;
  const fWidth = 0.50;
  const fStart = -Math.PI * 0.18; // rear edge
  const fEnd = Math.PI * 0.80;    // front edge over tire
  const fSteps = 8;

  const fenderShape = new THREE.Shape();
  for (let i = 0; i <= fSteps; i++) {
    const a = fStart + (fEnd - fStart) * (i / fSteps);
    const px = Math.cos(a) * fOuter;
    const py = Math.sin(a) * fOuter;
    if (i === 0) fenderShape.moveTo(px, py);
    else fenderShape.lineTo(px, py);
  }
  for (let i = fSteps; i >= 0; i--) {
    const a = fStart + (fEnd - fStart) * (i / fSteps);
    fenderShape.lineTo(Math.cos(a) * fInner, Math.sin(a) * fInner);
  }
  fenderShape.closePath();

  const fenderGeo = new THREE.ExtrudeGeometry(fenderShape, {
    depth: fWidth,
    bevelEnabled: false,
    steps: 1,
  });
  fenderGeo.translate(0, 0, -fWidth / 2);
  fenderGeo.rotateY(-Math.PI / 2);

  for (const sx of [-1, 1]) {
    addOut(fenders, fenderGeo, tractorGreen, 1.032, true, sx * 0.96, 0.94, -0.58);
    // Yellow mudguard outer edge stripe
    const fStripeGeo = new THREE.BoxGeometry(0.03, 0.05, 0.92);
    addMesh(fenders, fStripeGeo, rimYellow, false, sx * 1.21, 1.98, -0.56);
    // Rear mudflap at bottom of rear edge
    addMesh(fenders, new THREE.BoxGeometry(0.46, 0.24, 0.03), seatBlack, false, sx * 0.96, 0.62, -1.58, 0.16, 0, 0);
  }

  // Side boarding steps (2 steel rungs on each side)
  for (const sx of [-1, 1]) {
    addMesh(g, new THREE.BoxGeometry(0.03, 0.44, 0.04), chassisDark, false, sx * 0.68, 0.98, 0.24);
    addMesh(g, new THREE.BoxGeometry(0.03, 0.44, 0.04), chassisDark, false, sx * 0.68, 0.98, -0.04);
    addMesh(g, new THREE.BoxGeometry(0.18, 0.035, 0.34), M.ironBolt, false, sx * 0.75, 0.78, 0.10);
    addMesh(g, new THREE.BoxGeometry(0.18, 0.035, 0.34), M.ironBolt, false, sx * 0.75, 1.02, 0.10);
  }

  // Side fuel tank / toolbox on left side
  addOut(g, new THREE.BoxGeometry(0.32, 0.30, 0.56), tractorGreenDark, 1.045, false, -0.58, 1.04, 0.56);
  addMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.04, 6), chrome, false, -0.64, 1.21, 0.56);

  // =========================================================================
  // 7. REAR 3-POINT HYDRAULIC HITCH, PTO, TAILLIGHTS & WARNING TRIANGLE
  // =========================================================================
  const rear = new THREE.Group();
  rear.name = 'RearHitchAndLights';
  g.add(rear);

  // Lower draft arms
  const armGeo = new THREE.BoxGeometry(0.065, 0.10, 0.86);
  for (const sx of [-1, 1]) {
    addMesh(rear, armGeo, chassisDark, false, sx * 0.42, 0.72, -1.42, 0.06, sx * 0.08, 0);
    // Lift rod connecting up to hydraulic rockshaft
    addMesh(rear, new THREE.CylinderGeometry(0.025, 0.025, 0.58, 6), chrome, false, sx * 0.40, 1.02, -1.26, -0.18, 0, 0);
    // Rear ball-end eyelet
    addMesh(rear, new THREE.CylinderGeometry(0.055, 0.055, 0.065, 8), M.ironBolt, false, sx * 0.45, 0.70, -1.84, 0, 0, Math.PI / 2);
  }
  // Upper center top link
  addMesh(rear, new THREE.CylinderGeometry(0.032, 0.032, 0.74, 6), M.ironBolt, false, 0, 1.14, -1.40, Math.PI / 2 - 0.12, 0, 0);
  // PTO housing & stub shaft
  addMesh(rear, new THREE.CylinderGeometry(0.095, 0.105, 0.18, 8), chassisDark, false, 0, 0.84, -1.06, Math.PI / 2, 0, 0);
  addMesh(rear, new THREE.CylinderGeometry(0.04, 0.04, 0.14, 6), chrome, false, 0, 0.84, -1.18, Math.PI / 2, 0, 0);

  // Rear taillights on fender brackets
  for (const sx of [-1, 1]) {
    addMesh(rear, new THREE.BoxGeometry(0.20, 0.095, 0.08), chassisDark, false, sx * 0.96, 1.48, -1.52);
    addMesh(rear, new THREE.BoxGeometry(0.11, 0.065, 0.025), tailRed, false, sx * 0.99, 1.48, -1.565);
    addMesh(rear, new THREE.BoxGeometry(0.06, 0.065, 0.025), amberBeacon, false, sx * 0.895, 1.48, -1.565);
  }

  // Classic slow-moving vehicle warning triangle sign on rear cab frame
  const triShape = new THREE.Shape();
  triShape.moveTo(0, 0.18);
  triShape.lineTo(-0.17, -0.12);
  triShape.lineTo(0.17, -0.12);
  triShape.closePath();
  const triGeo = new THREE.ShapeGeometry(triShape);
  addMesh(rear, triGeo, tailRed, false, 0, 1.54, -1.13, 0, Math.PI, 0);
  const innerTri = new THREE.ShapeGeometry(triShape);
  innerTri.scale(0.62, 0.62, 1);
  addMesh(rear, innerTri, M.creamTrim, false, 0, 1.535, -1.135, 0, Math.PI, 0);

  // =========================================================================
  // 8. HERO DEEP-LUGGED TRACTOR WHEELS (DEEP-DISHED RIMS + 6 LUG BOLTS)
  // =========================================================================
  const buildHeroWheel = (radius, carcassR, width, rimR, lugCount, tireSegs, lugW, lugH, lugD, outerSign) => {
    const wg = new THREE.Group();

    // Main tire carcass
    const tireGeo = new THREE.CylinderGeometry(carcassR, carcassR, width, tireSegs);
    tireGeo.rotateZ(Math.PI / 2);
    addOut(wg, tireGeo, tireDark, 1.032, true);

    // Outer tread lug blocks arrayed around circumference (alternating angled chevron pairs)
    const lugGeo = new THREE.BoxGeometry(lugW, lugH, lugD);
    const lr = carcassR + lugH * 0.22;
    for (let i = 0; i < lugCount; i++) {
      const angle = (i / lugCount) * Math.PI * 2;
      const side = i % 2 === 0 ? -1 : 1;
      const ly = Math.cos(angle) * lr;
      const lz = Math.sin(angle) * lr;
      const lug = new THREE.Mesh(lugGeo, tireDark);
      lug.castShadow = false;
      lug.receiveShadow = true;
      lug.position.set(side * (width * 0.21), ly, lz);
      lug.rotation.set(angle, side * 0.32, 0);
      wg.add(lug);
    }

    // Deep-dished yellow wheel rim (inner disc + outer rim lip + center hubcap)
    const rimGeo = new THREE.CylinderGeometry(rimR, rimR, width * 1.03, 10);
    rimGeo.rotateZ(Math.PI / 2);
    addMesh(wg, rimGeo, rimYellow, false);

    // Outer rim lip ring (gives authentic deep-dish feel on the visible face)
    const lipGeo = new THREE.TorusGeometry(rimR, width * 0.065, 4, 10);
    lipGeo.rotateY(Math.PI / 2);
    addMesh(wg, lipGeo, rimYellow, false, outerSign * (width * 0.525), 0, 0);

    // Recessed inner dish face
    const dishGeo = new THREE.CylinderGeometry(rimR * 0.72, rimR * 0.72, width * 1.08, 10);
    dishGeo.rotateZ(Math.PI / 2);
    addMesh(wg, dishGeo, rimYellow, false);

    // Protruding hubcap
    const hubGeo = new THREE.CylinderGeometry(rimR * 0.28, rimR * 0.33, width * 1.06, 6);
    hubGeo.rotateZ(Math.PI / 2);
    addMesh(wg, hubGeo, chassisDark, false);

    // 6 lug bolts per wheel on the outer face
    const boltGeo = new THREE.CylinderGeometry(rimR * 0.068, rimR * 0.068, 0.04, 4);
    boltGeo.rotateZ(Math.PI / 2);
    const boltRingR = rimR * 0.56;
    for (let b = 0; b < 6; b++) {
      const ba = (b / 6) * Math.PI * 2;
      addMesh(
        wg,
        boltGeo,
        M.ironBolt,
        false,
        outerSign * (width * 0.56),
        Math.cos(ba) * boltRingR,
        Math.sin(ba) * boltRingR
      );
    }

    // Exact outer radius metadata for clean ground placement
    wg.userData.outerRadius = radius;
    return wg;
  };

  // Large rear wheels: outer R = 0.94 (carcass 0.895 + lug), x = ±0.98, z = -0.58
  for (const sx of [-0.98, 0.98]) {
    const rw = buildHeroWheel(0.94, 0.895, 0.44, 0.49, 14, 16, 0.24, 0.085, 0.14, Math.sign(sx));
    rw.position.set(sx, 0.94, -0.58);
    rw.name = sx < 0 ? 'RearWheelLeft' : 'RearWheelRight';
    g.add(rw);
  }

  // Smaller front wheels: outer R = 0.56 (carcass 0.525 + lug), x = ±0.84, z = +1.42
  for (const sx of [-0.84, 0.84]) {
    const fw = buildHeroWheel(0.56, 0.525, 0.32, 0.29, 10, 12, 0.18, 0.068, 0.11, Math.sign(sx));
    fw.position.set(sx, 0.56, 1.42);
    fw.name = sx < 0 ? 'FrontWheelLeft' : 'FrontWheelRight';
    g.add(fw);
  }

  // Ground cleanly on y = 0 regardless of angled lug corners
  g.updateMatrixWorld(true);
  const wheelBox = new THREE.Box3();
  for (const child of g.children) {
    if (child.name.includes('Wheel')) {
      child.traverse((o) => {
        if (o.isMesh && o.material !== M.ink) wheelBox.expandByObject(o);
      });
    }
  }
  if (Number.isFinite(wheelBox.min.y)) {
    const liftY = -wheelBox.min.y;
    for (const child of g.children) {
      child.position.y += liftY;
    }
  }

  g.scale.setScalar(scale);
  return g;
}

function ironBoltMat(M, fallback) {
  return M && M.ironBolt ? M.ironBolt : fallback;
}
