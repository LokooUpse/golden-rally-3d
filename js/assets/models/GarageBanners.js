/**
 * NEON RALLY 3D — Model #33: GarageBanners (FINAL 3D MODEL 33/33)
 * Showroom wall signage, hanging team sponsor banners, special-stage telemetry board,
 * and illuminated glass trophy showcase cabinet with procedural LatheGeometry cups.
 *
 * Canonical units: 1 unit = 1 meter, -Z forward, +Y up, ground at y = 0.
 * Zero external assets — 100% procedural Three.js geometry + CanvasTexture.
 */
import * as THREE from 'three';

export const GARAGE_BANNERS_VARIANTS = [
  'neonHeroSign',
  'teamSponsorBanners',
  'stageTelemetryBoard',
  'trophyShowcase',
];

export const BANNER_ACCENTS = {
  cyan: { label: 'Циан', primary: '#00e5ff', secondary: '#ff2a85', hex: 0x00e5ff, secHex: 0xff2a85 },
  magenta: { label: 'Маджента', primary: '#ff2a85', secondary: '#00e5ff', hex: 0xff2a85, secHex: 0x00e5ff },
  amber: { label: 'Янтарь', primary: '#ffae00', secondary: '#ff4500', hex: 0xffae00, secHex: 0xff4500 },
};

// ---------------------------------------------------------------------------
// Procedural Canvas Textures
// ---------------------------------------------------------------------------

export function createNeonHeroSignTexture(accentKey = 'cyan') {
  const accent = BANNER_ACCENTS[accentKey] || BANNER_ACCENTS.cyan;
  const w = 1024;
  const h = 320;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep carbon background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#070b14');
  bg.addColorStop(0.5, '#0c1322');
  bg.addColorStop(1, '#070b14');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle diagonal carbon weave lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 2;
  for (let i = -h; i < w + h; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - h * 0.5, h);
    ctx.stroke();
  }

  // Side racing slashes
  ctx.fillStyle = accent.secondary;
  ctx.beginPath();
  ctx.moveTo(36, 36);
  ctx.lineTo(68, 36);
  ctx.lineTo(42, h - 36);
  ctx.lineTo(10, h - 36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent.primary;
  ctx.beginPath();
  ctx.moveTo(82, 36);
  ctx.lineTo(102, 36);
  ctx.lineTo(76, h - 36);
  ctx.lineTo(56, h - 36);
  ctx.closePath();
  ctx.fill();

  // Right racing slashes
  ctx.fillStyle = accent.primary;
  ctx.beginPath();
  ctx.moveTo(w - 102, 36);
  ctx.lineTo(w - 82, 36);
  ctx.lineTo(w - 56, h - 36);
  ctx.lineTo(w - 76, h - 36);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accent.secondary;
  ctx.beginPath();
  ctx.moveTo(w - 68, 36);
  ctx.lineTo(w - 36, 36);
  ctx.lineTo(w - 10, h - 36);
  ctx.lineTo(w - 42, h - 36);
  ctx.closePath();
  ctx.fill();

  // Glowing NEON RALLY title
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 112px "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = accent.primary;
  ctx.shadowBlur = 28;
  ctx.fillStyle = '#e8fbff';
  ctx.fillText('NEON RALLY', w / 2, h * 0.44);

  // Crisp bright core
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffffff';
  ctx.fillText('NEON RALLY', w / 2, h * 0.44);
  ctx.restore();

  // Divider accent bar
  const barGrad = ctx.createLinearGradient(180, 0, w - 180, 0);
  barGrad.addColorStop(0, 'rgba(0,0,0,0)');
  barGrad.addColorStop(0.2, accent.secondary);
  barGrad.addColorStop(0.5, accent.primary);
  barGrad.addColorStop(0.8, accent.secondary);
  barGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = barGrad;
  ctx.fillRect(160, h * 0.68, w - 320, 4);

  // Subtitle
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 28px "Segoe UI", Arial, sans-serif';
  ctx.letterSpacing = '6px';
  ctx.fillStyle = accent.primary;
  ctx.shadowColor = accent.primary;
  ctx.shadowBlur = 10;
  ctx.fillText('CHAMPIONSHIP SERIES  •  SERVICE PARK', w / 2, h * 0.81);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createTeamBannerTexture(teamIndex = 0) {
  const w = 384;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const configs = [
    {
      bg1: '#151922',
      bg2: '#0b0e14',
      accent: '#ff2b4a',
      accent2: '#ffffff',
      title: 'APEX',
      sub: 'MOTORSPORT',
      tag: 'OFFICIAL WORKS TEAM',
      number: '01',
    },
    {
      bg1: '#0a1929',
      bg2: '#060c16',
      accent: '#00e5ff',
      accent2: '#ff2a85',
      title: 'TURBO',
      sub: 'TECH ECU',
      tag: 'ANTI-LAG TELEMETRY',
      number: '88',
    },
    {
      bg1: '#1d160c',
      bg2: '#0e0b08',
      accent: '#ffb300',
      accent2: '#e53935',
      title: 'STRADA',
      sub: 'CORSE',
      tag: 'GRAVEL & TARMAC',
      number: '44',
    },
  ];
  const cfg = configs[teamIndex % configs.length];

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, cfg.bg1);
  grad.addColorStop(1, cfg.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle fabric mesh weave
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < h; y += 8) {
    ctx.fillRect(0, y, w, 2);
  }

  // Top & bottom bold color bands
  ctx.fillStyle = cfg.accent;
  ctx.fillRect(0, 0, w, 46);
  ctx.fillRect(0, h - 72, w, 72);

  // Diagonal racing chevrons
  ctx.fillStyle = cfg.accent;
  ctx.beginPath();
  ctx.moveTo(0, 120);
  ctx.lineTo(w, 60);
  ctx.lineTo(w, 118);
  ctx.lineTo(0, 178);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = cfg.accent2;
  ctx.beginPath();
  ctx.moveTo(0, 192);
  ctx.lineTo(w, 132);
  ctx.lineTo(w, 152);
  ctx.lineTo(0, 212);
  ctx.closePath();
  ctx.fill();

  // Checkered strip near bottom
  const sq = 24;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < Math.ceil(w / sq); col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#ffffff' : '#11151d';
      ctx.fillRect(col * sq, h - 120 + row * sq, sq, sq);
    }
  }

  // Emblem circle / number badge
  ctx.save();
  ctx.strokeStyle = cfg.accent;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(w / 2, 345, 76, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 72px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cfg.number, w / 2, 348);

  // Main brand text
  ctx.font = 'italic 900 74px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cfg.title, w / 2, 515);

  ctx.font = '800 38px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = cfg.accent;
  ctx.fillText(cfg.sub, w / 2, 578);

  // Horizontal rule
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(54, 628, w - 108, 3);

  // Tagline
  ctx.font = '700 22px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#cfd8e3';
  ctx.fillText(cfg.tag, w / 2, 675);

  // Stylized graphic accent bars
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? cfg.accent : 'rgba(255,255,255,0.18)';
    ctx.fillRect(56 + i * 72, 740, 56, 14);
  }

  // Footer text
  ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#090c12';
  ctx.fillText('NEON RALLY FIA-R', w / 2, h - 36);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createStageTelemetryBoardTexture(accentKey = 'cyan') {
  const accent = BANNER_ACCENTS[accentKey] || BANNER_ACCENTS.cyan;
  const w = 1024;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Dark UI display backdrop
  ctx.fillStyle = '#070c16';
  ctx.fillRect(0, 0, w, h);

  // Subtle grid
  ctx.strokeStyle = 'rgba(0, 229, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Header bar
  ctx.fillStyle = '#0e192c';
  ctx.fillRect(0, 0, w, 78);
  ctx.fillStyle = accent.primary;
  ctx.fillRect(0, 76, w, 4);

  ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('SPECIAL STAGE BRIEFING  //  TIMING', 34, 50);

  ctx.textAlign = 'right';
  ctx.font = '700 24px monospace';
  ctx.fillStyle = accent.primary;
  ctx.fillText('LIVE SYNC  •  OK', w - 34, 48);
  ctx.textAlign = 'left';

  // Left panel: Stage Spline Map
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 108, 430, 496);

  ctx.font = '700 20px monospace';
  ctx.fillStyle = '#8fa8c8';
  ctx.fillText('STAGE ROUTE TELEMETRY', 52, 144);

  // Stylized winding rally route
  ctx.save();
  ctx.strokeStyle = accent.primary;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = accent.primary;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.moveTo(90, 540);
  ctx.bezierCurveTo(100, 440, 240, 470, 230, 380);
  ctx.bezierCurveTo(220, 300, 110, 310, 145, 225);
  ctx.bezierCurveTo(180, 150, 340, 195, 390, 260);
  ctx.bezierCurveTo(430, 315, 310, 420, 395, 515);
  ctx.stroke();
  ctx.restore();

  // Start / Finish markers
  ctx.fillStyle = '#22c55e';
  ctx.beginPath();
  ctx.arc(90, 540, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent.secondary;
  ctx.beginPath();
  ctx.arc(395, 515, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 18px monospace';
  ctx.fillStyle = '#22c55e';
  ctx.fillText('START', 64, 575);
  ctx.fillStyle = accent.secondary;
  ctx.fillText('FINISH', 362, 550);

  // Right panel: 3 Biome Stages Table
  const stages = [
    { code: 'SS-01', name: 'RED ROCK CANYON', surface: 'GRAVEL / DIRT', gold: '01:42.50', color: '#ff6b35' },
    { code: 'SS-02', name: 'ALPINE FOREST PASS', surface: 'WET ASPHALT', gold: '01:58.20', color: '#38bdf8' },
    { code: 'SS-03', name: 'COASTAL HIGHWAY', surface: 'FAST TARMAC', gold: '01:36.80', color: '#2dd4bf' },
  ];

  stages.forEach((st, idx) => {
    const y = 108 + idx * 170;
    ctx.fillStyle = '#0d1626';
    ctx.fillRect(490, y, 502, 152);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeRect(490, y, 502, 152);

    ctx.fillStyle = st.color;
    ctx.fillRect(490, y, 10, 152);

    ctx.font = '800 22px monospace';
    ctx.fillStyle = st.color;
    ctx.fillText(st.code, 518, y + 40);

    ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(st.name, 518, y + 82);

    ctx.font = '600 20px monospace';
    ctx.fillStyle = '#8fa8c8';
    ctx.fillText(`SURFACE: ${st.surface}`, 518, y + 122);

    ctx.textAlign = 'right';
    ctx.font = '800 26px monospace';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`GOLD ${st.gold}`, 968, y + 42);
    ctx.textAlign = 'left';
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------------------
// Internal Trophy Sculptor (LatheGeometry)
// ---------------------------------------------------------------------------

function createTrophyCup(metalMat, baseMat, scale = 1.0, hasHandles = true) {
  const cup = new THREE.Group();

  // Pedestal base
  const baseGeo = new THREE.CylinderGeometry(0.068 * scale, 0.082 * scale, 0.075 * scale, 12);
  const base = new THREE.Mesh(baseGeo, baseMat);
  base.position.y = 0.0375 * scale;
  base.castShadow = true;
  cup.add(base);

  // Brass nameplate on pedestal
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.075 * scale, 0.032 * scale, 0.008 * scale),
    metalMat
  );
  plate.position.set(0, 0.038 * scale, 0.073 * scale);
  cup.add(plate);

  // Lathe cup body (stem + chalice bowl)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.048 * scale, 0.0),
    new THREE.Vector2(0.022 * scale, 0.025 * scale),
    new THREE.Vector2(0.015 * scale, 0.085 * scale),
    new THREE.Vector2(0.028 * scale, 0.115 * scale),
    new THREE.Vector2(0.068 * scale, 0.175 * scale),
    new THREE.Vector2(0.086 * scale, 0.255 * scale),
    new THREE.Vector2(0.095 * scale, 0.285 * scale),
    new THREE.Vector2(0.082 * scale, 0.285 * scale),
    new THREE.Vector2(0.068 * scale, 0.22 * scale),
    new THREE.Vector2(0.0, 0.17 * scale),
  ];
  const bowlGeo = new THREE.LatheGeometry(pts, 16);
  const bowl = new THREE.Mesh(bowlGeo, metalMat);
  bowl.position.y = 0.075 * scale;
  bowl.castShadow = true;
  cup.add(bowl);

  if (hasHandles) {
    const handleGeo = new THREE.TorusGeometry(0.042 * scale, 0.008 * scale, 6, 12, Math.PI * 1.15);
    [-1, 1].forEach((side) => {
      const handle = new THREE.Mesh(handleGeo, metalMat);
      handle.position.set(side * 0.086 * scale, 0.295 * scale, 0);
      handle.rotation.z = side === 1 ? -Math.PI * 0.55 : Math.PI * 0.4;
      cup.add(handle);
    });
  }

  return cup;
}

// ---------------------------------------------------------------------------
// Variant Builders
// ---------------------------------------------------------------------------

function buildNeonHeroSign(accentKey) {
  const accent = BANNER_ACCENTS[accentKey] || BANNER_ACCENTS.cyan;
  const group = new THREE.Group();
  group.name = 'GarageNeonHeroSign';

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x161b24,
    metalness: 0.75,
    roughness: 0.32,
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    metalness: 0.8,
    roughness: 0.35,
  });

  const signW = 3.8;
  const signH = 1.15;
  const depth = 0.09;

  // Main aluminum lightbox housing
  const body = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, depth), frameMat);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Glowing front face
  const faceTex = createNeonHeroSignTexture(accentKey);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: faceTex,
    emissiveIntensity: 0.95,
    roughness: 0.25,
    metalness: 0.1,
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(signW - 0.1, signH - 0.1), faceMat);
  face.position.z = depth / 2 + 0.003;
  group.add(face);

  // Neon perimeter tubes (top/bottom primary, left/right secondary)
  const primaryGlowMat = new THREE.MeshStandardMaterial({
    color: accent.hex,
    emissive: new THREE.Color(accent.hex),
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const secGlowMat = new THREE.MeshStandardMaterial({
    color: accent.secHex,
    emissive: new THREE.Color(accent.secHex),
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });

  const tubeRadius = 0.016;
  const topTube = new THREE.Mesh(
    new THREE.CylinderGeometry(tubeRadius, tubeRadius, signW - 0.08, 10),
    primaryGlowMat
  );
  topTube.rotation.z = Math.PI / 2;
  topTube.position.set(0, signH / 2 + 0.015, depth / 2 + 0.01);
  group.add(topTube);

  const botTube = topTube.clone();
  botTube.position.y = -signH / 2 - 0.015;
  group.add(botTube);

  const leftTube = new THREE.Mesh(
    new THREE.CylinderGeometry(tubeRadius, tubeRadius, signH - 0.06, 10),
    secGlowMat
  );
  leftTube.position.set(-signW / 2 - 0.015, 0, depth / 2 + 0.01);
  group.add(leftTube);

  const rightTube = leftTube.clone();
  rightTube.position.x = signW / 2 + 0.015;
  group.add(rightTube);

  // 4 rear wall standoff brackets
  const standoffGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8);
  standoffGeo.rotateX(Math.PI / 2);
  [
    [-1.55, 0.36],
    [1.55, 0.36],
    [-1.55, -0.36],
    [1.55, -0.36],
  ].forEach(([x, y]) => {
    const st = new THREE.Mesh(standoffGeo, bracketMat);
    st.position.set(x, y, -depth / 2 - 0.04);
    group.add(st);
  });

  group.userData.animatedMaterials = [primaryGlowMat, secGlowMat, faceMat];
  return group;
}

function buildTeamSponsorBanners() {
  const group = new THREE.Group();
  group.name = 'GarageTeamSponsorBanners';

  const rodMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.85,
    roughness: 0.25,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.6,
    roughness: 0.4,
  });

  const bannerW = 0.86;
  const bannerH = 2.35;
  const spacing = 1.15;

  for (let i = 0; i < 3; i++) {
    const bGroup = new THREE.Group();
    bGroup.position.x = (i - 1) * spacing;

    const tex = createTeamBannerTexture(i);
    const fabricMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });

    // Subtle tensioned fabric sheet
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(bannerW, bannerH, 1, 6), fabricMat);
    const pos = sheet.geometry.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      const normY = (py + bannerH / 2) / bannerH;
      const wave = Math.sin(normY * Math.PI) * 0.018;
      pos.setZ(v, wave);
    }
    sheet.geometry.computeVertexNormals();
    sheet.castShadow = true;
    bGroup.add(sheet);

    // Top & bottom aluminum weighted rods
    const rodGeo = new THREE.CylinderGeometry(0.016, 0.016, bannerW + 0.08, 10);
    rodGeo.rotateZ(Math.PI / 2);

    const topRod = new THREE.Mesh(rodGeo, rodMat);
    topRod.position.y = bannerH / 2 + 0.012;
    bGroup.add(topRod);

    const botRod = new THREE.Mesh(rodGeo, rodMat);
    botRod.position.y = -bannerH / 2 - 0.012;
    bGroup.add(botRod);

    // End caps & wall mount brackets
    [-1, 1].forEach((side) => {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.025, 8), capMat);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(side * (bannerW / 2 + 0.045), bannerH / 2 + 0.012, 0);
      bGroup.add(cap);

      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.09), capMat);
      mount.position.set(side * (bannerW * 0.36), bannerH / 2 + 0.012, -0.045);
      bGroup.add(mount);
    });

    group.add(bGroup);
  }

  return group;
}

function buildStageTelemetryBoard(accentKey) {
  const accent = BANNER_ACCENTS[accentKey] || BANNER_ACCENTS.cyan;
  const group = new THREE.Group();
  group.name = 'GarageStageTelemetryBoard';

  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x111620,
    metalness: 0.72,
    roughness: 0.35,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accent.hex,
    emissive: new THREE.Color(accent.hex),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const boardW = 2.25;
  const boardH = 1.4;
  const depth = 0.065;

  // Slim TV / telemetry display chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(boardW, boardH, depth), bezelMat);
  chassis.castShadow = true;
  group.add(chassis);

  // Screen surface
  const screenTex = createStageTelemetryBoardTexture(accentKey);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: screenTex,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.12,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(boardW - 0.08, boardH - 0.08), screenMat);
  screen.position.z = depth / 2 + 0.002;
  group.add(screen);

  // Bottom status LED strip
  const ledBar = new THREE.Mesh(new THREE.BoxGeometry(boardW * 0.55, 0.014, 0.012), accentMat);
  ledBar.position.set(0, -boardH / 2 - 0.01, depth / 2);
  group.add(ledBar);

  // Rear VESA wall mount
  const vesa = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.42, 0.05), bezelMat);
  vesa.position.z = -depth / 2 - 0.025;
  group.add(vesa);

  group.userData.animatedMaterials = [accentMat, screenMat];
  return group;
}

function buildTrophyShowcase(accentKey) {
  const accent = BANNER_ACCENTS[accentKey] || BANNER_ACCENTS.cyan;
  const group = new THREE.Group();
  group.name = 'GarageTrophyShowcase';

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x151a24,
    metalness: 0.72,
    roughness: 0.34,
  });
  const backMat = new THREE.MeshStandardMaterial({
    color: 0x0c111a,
    metalness: 0.35,
    roughness: 0.65,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xcbeeff,
    transparent: true,
    opacity: 0.18,
    roughness: 0.08,
    metalness: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ledMat = new THREE.MeshStandardMaterial({
    color: accent.hex,
    emissive: new THREE.Color(accent.hex),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b82e, metalness: 0.92, roughness: 0.2 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, metalness: 0.9, roughness: 0.22 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xcd7f32, metalness: 0.85, roughness: 0.28 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x101318, metalness: 0.2, roughness: 0.45 });

  const cabW = 1.56;
  const cabH = 2.08;
  const cabD = 0.48;
  const baseH = 0.42;

  // Lower solid cabinet plinth (grounded at y = 0)
  const base = new THREE.Mesh(new THREE.BoxGeometry(cabW, baseH, cabD), frameMat);
  base.position.y = baseH / 2;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Subtle accent trim stripe on plinth
  const plinthLed = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.12, 0.016, 0.01), ledMat);
  plinthLed.position.set(0, baseH - 0.05, cabD / 2 + 0.004);
  group.add(plinthLed);

  // Top canopy
  const topH = 0.12;
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(cabW, topH, cabD), frameMat);
  topCap.position.y = cabH - topH / 2;
  topCap.castShadow = true;
  group.add(topCap);

  // 4 vertical corner posts
  const postH = cabH - baseH - topH;
  const postGeo = new THREE.BoxGeometry(0.04, postH, 0.04);
  [
    [-cabW / 2 + 0.02, -cabD / 2 + 0.02],
    [cabW / 2 - 0.02, -cabD / 2 + 0.02],
    [-cabW / 2 + 0.02, cabD / 2 - 0.02],
    [cabW / 2 - 0.02, cabD / 2 - 0.02],
  ].forEach(([px, pz]) => {
    const post = new THREE.Mesh(postGeo, frameMat);
    post.position.set(px, baseH + postH / 2, pz);
    group.add(post);
  });

  // Back wall panel
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.04, postH, 0.025), backMat);
  backPanel.position.set(0, baseH + postH / 2, -cabD / 2 + 0.018);
  group.add(backPanel);

  // 2 glass interior shelves + LED strips
  const shelfYs = [baseH + 0.52, baseH + 1.04];
  shelfYs.forEach((sy) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.09, 0.016, cabD - 0.08), glassMat);
    shelf.position.set(0, sy, 0);
    group.add(shelf);

    const strip = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.14, 0.01, 0.012), ledMat);
    strip.position.set(0, sy - 0.012, -cabD / 2 + 0.05);
    group.add(strip);
  });

  // Top under-canopy LED bar
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(cabW - 0.14, 0.014, 0.02), ledMat);
  topLed.position.set(0, cabH - topH - 0.01, 0);
  group.add(topLed);

  // Sculpted 3D Trophies!
  // Top shelf: Grand Championship Gold Cup (center) + 2 crystal stage plaques
  const topShelfY = shelfYs[1] + 0.008;
  const goldCup = createTrophyCup(goldMat, plinthMat, 1.15, true);
  goldCup.position.set(0, topShelfY, 0.02);
  group.add(goldCup);

  [-0.48, 0.48].forEach((px) => {
    const plaque = new THREE.Group();
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.08), plinthMat);
    pBase.position.y = 0.0175;
    plaque.add(pBase);
    const crystal = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.24, 0.022),
      new THREE.MeshStandardMaterial({
        color: accent.hex,
        emissive: new THREE.Color(accent.hex),
        emissiveIntensity: 0.45,
        metalness: 0.4,
        roughness: 0.15,
      })
    );
    crystal.position.y = 0.155;
    plaque.add(crystal);
    plaque.position.set(px, topShelfY, 0.02);
    group.add(plaque);
  });

  // Middle shelf: Silver & Bronze Rally Cups
  const midShelfY = shelfYs[0] + 0.008;
  const silverCup = createTrophyCup(silverMat, plinthMat, 1.0, true);
  silverCup.position.set(-0.36, midShelfY, 0.02);
  group.add(silverCup);

  const bronzeCup = createTrophyCup(bronzeMat, plinthMat, 0.92, true);
  bronzeCup.position.set(0.36, midShelfY, 0.02);
  group.add(bronzeCup);

  // Bottom deck: Racing helmet display + mini cup
  const botY = baseH;
  const helmetGroup = new THREE.Group();
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.15, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.45, roughness: 0.22 })
  );
  helmetShell.scale.set(0.95, 0.92, 1.1);
  helmetShell.position.y = 0.16;
  helmetGroup.add(helmetShell);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.152, 0.085, 14, 1, true, -Math.PI * 0.38, Math.PI * 0.76),
    new THREE.MeshStandardMaterial({ color: 0x0b1220, metalness: 0.95, roughness: 0.08 })
  );
  visor.position.set(0, 0.17, 0.025);
  helmetGroup.add(visor);

  const helmetStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.04, 12), plinthMat);
  helmetStand.position.y = 0.02;
  helmetGroup.add(helmetStand);
  helmetGroup.position.set(-0.34, botY, 0.02);
  group.add(helmetGroup);

  const miniCup = createTrophyCup(goldMat, plinthMat, 0.78, false);
  miniCup.position.set(0.34, botY, 0.02);
  group.add(miniCup);

  // Front & side glass enclosure panes
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(cabW - 0.08, postH), glassMat);
  frontGlass.position.set(0, baseH + postH / 2, cabD / 2 - 0.005);
  group.add(frontGlass);

  [-1, 1].forEach((side) => {
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(cabD - 0.08, postH), glassMat);
    sideGlass.rotation.y = Math.PI / 2;
    sideGlass.position.set(side * (cabW / 2 - 0.005), baseH + postH / 2, 0);
    group.add(sideGlass);
  });

  group.userData.animatedMaterials = [ledMat];
  return group;
}

// ---------------------------------------------------------------------------
// Public Factory & Animation Update
// ---------------------------------------------------------------------------

/**
 * Creates a GarageBanners showroom asset.
 * @param {object} [options]
 * @param {'neonHeroSign'|'teamSponsorBanners'|'stageTelemetryBoard'|'trophyShowcase'} [options.variant='neonHeroSign']
 * @param {'cyan'|'magenta'|'amber'} [options.accent='cyan']
 * @returns {THREE.Group}
 */
export function createGarageBanners(options = {}) {
  const { variant = 'neonHeroSign', accent = 'cyan' } = options;

  let root;
  switch (variant) {
    case 'teamSponsorBanners':
      root = buildTeamSponsorBanners();
      break;
    case 'stageTelemetryBoard':
      root = buildStageTelemetryBoard(accent);
      break;
    case 'trophyShowcase':
      root = buildTrophyShowcase(accent);
      break;
    case 'neonHeroSign':
    default:
      root = buildNeonHeroSign(accent);
      break;
  }

  root.userData.assetType = 'GarageBanners';
  root.userData.variant = variant;
  root.userData.accent = accent;
  return root;
}

/**
 * Subtle neon breathing pulse for illuminated showroom signage.
 * @param {THREE.Object3D} root
 * @param {number} timeSec
 */
export function updateGarageBanners(root, timeSec) {
  const mats = root?.userData?.animatedMaterials;
  if (!mats || !mats.length) return;
  const pulse = 0.92 + 0.14 * Math.sin(timeSec * 2.6);
  mats.forEach((m, idx) => {
    if (m.emissiveIntensity !== undefined) {
      const base = idx === mats.length - 1 && m.emissiveMap ? 0.9 : 2.0;
      m.emissiveIntensity = base * pulse;
    }
  });
}
