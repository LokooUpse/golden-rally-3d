/**
 * Model #1: HeroRallyCarUltra.js (v2 — Sculpted Monocoque, Flush Greenhouse, True Radial Speedline Rims)
 * Ultra-Quality Sculpted Group B Rally Car #4 (Lancia Delta Integrale / S4 Inspired)
 * Standalone Three.js ES module (compatible with Three r170+).
 *
 * Coordinate convention:
 *   -Z = Forward (nose ~ -2.02, tail ~ +1.98)
 *   +Y = Up      (ground = 0, roof ~ 1.39)
 *   +X = Right   (widebody width ~ 1.94m)
 */

export const LIVERIES = {
  red: {
    name: 'Corsa Red #4',
    primaryHex: 0xc81d18,
    accentDarkHex: 0x7a100d,
    roofHex: 0xf4f1ea,
    bumperHex: 0xefece4,
    stripe1: '#142654',
    stripe2: '#2d8bd6',
    stripe3: '#e52521',
    number: '4',
    plate: 'GR-B 44',
    badgeLeft: 'RALLY',
    badgeRight: 'TURBO 4WD',
    mudflapHex: 0xc41e18,
    spoilerHex: 0xc81d18,
    caliperHex: 0xe62017,
    rimHex: 0xf4f3ef
  },
  blue: {
    name: 'Azzurro #7',
    primaryHex: 0x1b56b8,
    accentDarkHex: 0x0f326e,
    roofHex: 0xf4f1ea,
    bumperHex: 0x1f5ec4,
    stripe1: '#f5f5f2',
    stripe2: '#f4c430',
    stripe3: '#e52521',
    number: '7',
    plate: 'GR-B 07',
    badgeLeft: 'RALLY',
    badgeRight: '4WD EVO',
    mudflapHex: 0x16418a,
    spoilerHex: 0x1b56b8,
    caliperHex: 0xf2b705,
    rimHex: 0xf4f1e6
  },
  classic: {
    name: 'Martini White #12',
    primaryHex: 0xf4f1ea,
    accentDarkHex: 0x1a2d54,
    roofHex: 0xf4f1ea,
    bumperHex: 0xf4f1ea,
    stripe1: '#162c5b',
    stripe2: '#3598db',
    stripe3: '#d92121',
    number: '12',
    plate: 'TO 88412',
    badgeLeft: 'DELTA',
    badgeRight: 'HF 4WD',
    mudflapHex: 0xd92121,
    spoilerHex: 0xf4f1ea,
    caliperHex: 0xd92121,
    rimHex: 0xf3f2ee
  }
};

// ---------------------------------------------------------------------------
// Procedural High-Res Canvas Textures
// ---------------------------------------------------------------------------
function makeFlutedLensTexture(THREE, baseColor, hotColor) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 128);
  // Bright inner optical bulb hotspot
  const g = ctx.createRadialGradient(128, 64, 8, 128, 64, 110);
  g.addColorStop(0, hotColor);
  g.addColorStop(0.55, baseColor);
  g.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // Horizontal fluted Fresnel optical ribs
  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, y, 256, 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(0, y + 4, 256, 2);
  }
  // Vertical micro-flutes
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, 0, 2, 128);
  }
  ctx.strokeStyle = 'rgba(10,10,12,0.75)';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 120);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlateTexture(THREE, text) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f2f3f0';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.03)';
  for (let y = 0; y < 128; y += 3) ctx.fillRect(0, y, 512, 1);

  ctx.strokeStyle = '#1b1d20';
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, 500, 116);

  ctx.fillStyle = '#164296';
  ctx.fillRect(10, 10, 56, 108);
  ctx.beginPath();
  ctx.arc(38, 44, 13, 0, Math.PI * 2);
  ctx.strokeStyle = '#f6c828';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('I', 38, 102);

  ctx.fillStyle = '#14161a';
  ctx.font = '900 72px "Arial Black", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 286, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeDoorNumberTexture(THREE, cfg) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);

  ctx.fillStyle = '#f6f5f0';
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 484, 24);
  ctx.fill();
  ctx.strokeStyle = '#181a1e';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.fillStyle = cfg.stripe1;
  ctx.fillRect(19, 19, 474, 96);
  ctx.fillStyle = cfg.stripe3;
  ctx.fillRect(19, 115, 474, 18);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('RALLYE', 256, 68);

  ctx.fillStyle = '#141619';
  ctx.font = '900 280px "Arial Black", Impact, sans-serif';
  ctx.fillText(cfg.number, 256, 322);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBadgeTexture(THREE, text, color = '#f4f2ec') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 96);
  ctx.font = 'italic 900 58px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillText(text, 259, 52);
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeStripeDecalTexture(THREE, cfg) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);

  ctx.fillStyle = '#f6f5f0';
  ctx.fillRect(0, 8, 512, 112);
  ctx.fillStyle = cfg.stripe1;
  ctx.fillRect(0, 16, 512, 34);
  ctx.fillStyle = cfg.stripe2;
  ctx.fillRect(0, 54, 512, 22);
  ctx.fillStyle = cfg.stripe3;
  ctx.fillRect(0, 80, 512, 32);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeBrakeDiscTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256, cy = 256;
  ctx.fillStyle = '#8b9099';
  ctx.fillRect(0, 0, 512, 512);

  for (let r = 90; r < 245; r += 2.5) {
    const shade = 142 + Math.sin(r * 0.7) * 18;
    ctx.strokeStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#2d3036';
  ctx.beginPath();
  ctx.arc(cx, cy, 98, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 16; i++) {
    const baseA = (i / 16) * Math.PI * 2;
    for (let j = 0; j < 4; j++) {
      const a = baseA + j * 0.055;
      const rad = 128 + j * 30;
      ctx.fillStyle = '#181a1e';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeGrilleTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0d0f12';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 8; y < 128; y += 14) {
    ctx.fillStyle = '#20242a';
    ctx.fillRect(0, y, 256, 5);
    ctx.fillStyle = '#363b44';
    ctx.fillRect(0, y, 256, 1.5);
  }
  for (let x = 0; x < 256; x += 24) {
    ctx.fillStyle = '#1b1e23';
    ctx.fillRect(x, 0, 3, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeIntercoolerTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8f969e';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = '#bfc6ce';
    ctx.fillRect(0, y, 256, 4);
    ctx.fillStyle = '#4c525a';
    ctx.fillRect(0, y + 4, 256, 4);
  }
  for (let x = 0; x < 256; x += 6) {
    ctx.fillStyle = 'rgba(30,34,40,0.22)';
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTireSidewallTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const cx = 256, cy = 256;
  ctx.fillStyle = '#1d1f23';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = '#292c32';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, 224, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, 178, 0, Math.PI * 2); ctx.stroke();

  const drawArcText = (str, radius, startAngle, step) => {
    ctx.save();
    ctx.fillStyle = '#e5e3dc';
    ctx.font = '900 22px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < str.length; i++) {
      const a = startAngle + i * step;
      ctx.save();
      ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(str[i], 0, 0);
      ctx.restore();
    }
    ctx.restore();
  };
  drawArcText('GRAVEL RALLY', 202, -Math.PI * 0.68, 0.11);
  drawArcText('GROUP B SPEC', 202, Math.PI * 0.32, 0.11);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeCarbonTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181a1e';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const odd = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = odd ? '#272a30' : '#14161a';
      ctx.fillRect(x, y, 7, 7);
      ctx.fillStyle = odd ? '#343840' : '#1d2026';
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Sculpted Lofted Geometry Helper — OUTWARD-FACING WINDING VERIFIED!
// ---------------------------------------------------------------------------
function buildLoftedMesh(THREE, stations, material, closedCaps = true) {
  // Ring goes: bottom-center (0, yMin) -> +X side -> top-center (0, yMax) -> -X side
  // As s increases, z increases (-Z nose -> +Z tail).
  // Vector along ring (p -> pNext) on +X side is +Y. Vector along station (s -> s+1) is +Z.
  // Cross(+Y, +Z) = +X (OUTWARD!).
  // So triangle (i00, i01, i11) and (i00, i11, i10) has outward normal!
  const fullStations = stations.map(st => {
    const right = st.pts;
    const left = [];
    for (let i = right.length - 2; i >= 1; i--) {
      left.push([-right[i][0], right[i][1]]);
    }
    return { z: st.z, ring: [...right, ...left] };
  });

  const ringLen = fullStations[0].ring.length;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let s = 0; s < fullStations.length; s++) {
    const st = fullStations[s];
    const v = s / (fullStations.length - 1);
    for (let p = 0; p < ringLen; p++) {
      const [x, y] = st.ring[p];
      positions.push(x, y, st.z);
      uvs.push(p / ringLen, v);
    }
  }

  for (let s = 0; s < fullStations.length - 1; s++) {
    const a0 = s * ringLen;
    const b0 = (s + 1) * ringLen;
    for (let p = 0; p < ringLen; p++) {
      const pNext = (p + 1) % ringLen;
      const i00 = a0 + p;
      const i01 = a0 + pNext;
      const i10 = b0 + p;
      const i11 = b0 + pNext;
      // Verified outward-facing CCW winding
      indices.push(i00, i01, i11);
      indices.push(i00, i11, i10);
    }
  }

  if (closedCaps) {
    // Front cap (facing -Z): center -> pNext -> p
    const fCenterIdx = positions.length / 3;
    const fRing = fullStations[0].ring;
    let fy = 0;
    for (const pt of fRing) fy += pt[1];
    fy /= fRing.length;
    positions.push(0, fy, fullStations[0].z);
    uvs.push(0.5, 0);
    for (let p = 0; p < ringLen; p++) {
      const pNext = (p + 1) % ringLen;
      indices.push(fCenterIdx, pNext, p);
    }

    // Rear cap (facing +Z): center -> p -> pNext
    const rCenterIdx = positions.length / 3;
    const lastS = fullStations.length - 1;
    const rBase = lastS * ringLen;
    const rRing = fullStations[lastS].ring;
    let ry = 0;
    for (const pt of rRing) ry += pt[1];
    ry /= rRing.length;
    positions.push(0, ry, fullStations[lastS].z);
    uvs.push(0.5, 1);
    for (let p = 0; p < ringLen; p++) {
      const pNext = (p + 1) % ringLen;
      indices.push(rCenterIdx, rBase + p, rBase + pNext);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Extruded Beveled Widebody Fender Arch Helper
// ---------------------------------------------------------------------------
function createWidebodyArch(THREE, opts) {
  const {
    innerR = 0.395,
    lengthFront = 0.54,
    lengthRear = 0.54,
    heightTop = 0.44,
    depth = 0.135,
    bevel = 0.032,
    material
  } = opts;

  const shape = new THREE.Shape();
  const segs = 22;
  shape.moveTo(-lengthFront, -0.06);
  shape.lineTo(-lengthFront, heightTop * 0.44);
  shape.quadraticCurveTo(-lengthFront * 0.85, heightTop, -lengthFront * 0.35, heightTop);
  shape.lineTo(lengthRear * 0.35, heightTop);
  shape.quadraticCurveTo(lengthRear * 0.85, heightTop, lengthRear, heightTop * 0.44);
  shape.lineTo(lengthRear, -0.06);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI;
    const x = Math.cos(a) * innerR;
    const y = Math.sin(a) * innerR - 0.02;
    shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.82,
    bevelSegments: 4,
    curveSegments: 16
  });
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Ultra-Detail Rally Wheel + True Radial 12-Spoke Speedline Rim
// ---------------------------------------------------------------------------
function createUltraWheel(THREE, mats, isLeft) {
  const wheelGroup = new THREE.Group(); // rotates around X
  const radius = 0.35;
  const width = 0.27;
  const sideSign = isLeft ? -1 : 1;

  // 1. Sculpted Tire Profile via LatheGeometry
  const hw = width * 0.5;
  const rimR = 0.224;
  const profile = [
    new THREE.Vector2(rimR, -hw * 0.86),
    new THREE.Vector2(rimR + 0.015, -hw * 0.96),
    new THREE.Vector2(0.285, -hw * 1.03),
    new THREE.Vector2(0.332, -hw * 0.96),
    new THREE.Vector2(radius, -hw * 0.80),
    new THREE.Vector2(radius + 0.004, 0),
    new THREE.Vector2(radius, hw * 0.80),
    new THREE.Vector2(0.332, hw * 0.96),
    new THREE.Vector2(0.285, hw * 1.03),
    new THREE.Vector2(rimR + 0.015, hw * 0.96),
    new THREE.Vector2(rimR, hw * 0.86)
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 36);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMesh = new THREE.Mesh(tireGeo, mats.tire);
  tireMesh.castShadow = true;
  tireMesh.receiveShadow = true;
  wheelGroup.add(tireMesh);

  // 2. 3D Gravel Tread Shoulder Blocks
  const lugCount = 24;
  const lugGeo = new THREE.BoxGeometry(0.052, 0.014, 0.040);
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const lug = new THREE.Mesh(lugGeo, mats.tireTread);
      const rLug = radius - 0.002;
      lug.position.set(s * (hw * 0.66), Math.cos(a) * rLug, Math.sin(a) * rLug);
      lug.rotation.x = a; // tangential to circle in YZ plane!
      wheelGroup.add(lug);
    }
  }

  // 3. Outer Sidewall Decal Ring (GRAVEL RALLY lettering)
  const swGeo = new THREE.RingGeometry(rimR + 0.006, radius - 0.014, 36);
  const swMesh = new THREE.Mesh(swGeo, mats.tireSidewall);
  swMesh.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  swMesh.position.x = sideSign * (hw * 1.028);
  wheelGroup.add(swMesh);

  // 4. Deep-Dish Speedline Rally Alloy Rim Barrel
  const barrelProfile = [
    new THREE.Vector2(rimR - 0.005, -hw * 0.84),
    new THREE.Vector2(rimR + 0.010, -hw * 0.88),
    new THREE.Vector2(rimR + 0.010, -hw * 0.78),
    new THREE.Vector2(rimR - 0.018, -hw * 0.72),
    new THREE.Vector2(rimR - 0.018, hw * 0.66),
    new THREE.Vector2(rimR - 0.006, hw * 0.80),
    new THREE.Vector2(rimR + 0.012, hw * 0.88),
    new THREE.Vector2(rimR + 0.006, hw * 0.94),
    new THREE.Vector2(rimR - 0.022, hw * 0.88)
  ];
  const barrelGeo = new THREE.LatheGeometry(barrelProfile, 32);
  barrelGeo.rotateZ(sideSign > 0 ? -Math.PI / 2 : Math.PI / 2);
  const barrelMesh = new THREE.Mesh(barrelGeo, mats.rim);
  barrelMesh.castShadow = true;
  barrelMesh.receiveShadow = true;
  wheelGroup.add(barrelMesh);

  // 5. Recessed Center Hub + 12 TRUE RADIAL Speedline Spokes
  const hubX = sideSign * (hw * 0.48);
  const centerHub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.074, 0.052, 24).rotateZ(Math.PI / 2),
    mats.rim
  );
  centerHub.position.x = hubX;
  wheelGroup.add(centerHub);

  // Red anodized center-lock cap
  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.030, 0.034, 0.024, 18).rotateZ(Math.PI / 2),
    mats.caliper
  );
  centerCap.position.x = hubX + sideSign * 0.024;
  wheelGroup.add(centerCap);

  // 12 crisp radial spokes (rotated cleanly around X axis in YZ plane)
  const spokeLen = rimR - 0.064;
  const spokeGeo = new THREE.BoxGeometry(0.022, spokeLen, 0.019);
  const spokeMidR = 0.062 + spokeLen * 0.5;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.rotation.x = a;
    const sp = new THREE.Mesh(spokeGeo, mats.rim);
    sp.position.set(hubX + sideSign * 0.018, spokeMidR, 0);
    sp.rotation.z = sideSign * -0.10; // subtle dish taper toward outer rim
    sp.castShadow = true;
    pivot.add(sp);
    wheelGroup.add(pivot);
  }

  // 5 metallic lug bolts around center cap
  const lugBoltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.022, 8).rotateZ(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bolt = new THREE.Mesh(lugBoltGeo, mats.chrome);
    bolt.position.set(hubX + sideSign * 0.024, Math.cos(a) * 0.048, Math.sin(a) * 0.048);
    wheelGroup.add(bolt);
  }

  // 6. Cross-Drilled Ventilated Brake Rotor
  const rotorGeo = new THREE.CylinderGeometry(0.168, 0.168, 0.022, 28).rotateZ(Math.PI / 2);
  const rotorMesh = new THREE.Mesh(rotorGeo, mats.brakeDisc);
  rotorMesh.position.x = sideSign * 0.005;
  wheelGroup.add(rotorMesh);

  return wheelGroup;
}

// ---------------------------------------------------------------------------
// Main Factory: createHeroRallyCarUltra
// ---------------------------------------------------------------------------
export function createHeroRallyCarUltra(THREE, options = {}) {
  const liveryId = options.livery || 'red';
  const cfg = LIVERIES[liveryId] || LIVERIES.red;

  const root = new THREE.Group();
  root.name = 'HeroRallyCarUltra';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'BodyGroup';
  root.add(bodyGroup);

  // --- Textures ---
  const plateTex = makePlateTexture(THREE, cfg.plate);
  const doorNumTex = makeDoorNumberTexture(THREE, cfg);
  const stripeTex = makeStripeDecalTexture(THREE, cfg);
  const badgeLeftTex = makeBadgeTexture(THREE, cfg.badgeLeft);
  const badgeRightTex = makeBadgeTexture(THREE, cfg.badgeRight);
  const brakeDiscTex = makeBrakeDiscTexture(THREE);
  const grilleTex = makeGrilleTexture(THREE);
  const intercoolerTex = makeIntercoolerTexture(THREE);
  const tireSidewallTex = makeTireSidewallTexture(THREE);
  const carbonTex = makeCarbonTexture(THREE);

  // --- PBR Materials ---
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: cfg.primaryHex,
    metalness: 0.14,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06
  });

  const roofPaintMat = new THREE.MeshPhysicalMaterial({
    color: cfg.roofHex,
    metalness: 0.05,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.08
  });

  const bumperPaintMat = new THREE.MeshPhysicalMaterial({
    color: cfg.bumperHex,
    metalness: 0.06,
    roughness: 0.30,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    metalness: 0.15,
    roughness: 0.66
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    map: carbonTex,
    metalness: 0.24,
    roughness: 0.34
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xeaeef4,
    metalness: 0.95,
    roughness: 0.12
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0xb8c0cc,
    metalness: 0.92,
    roughness: 0.20
  });

  const exhaustBlueTipMat = new THREE.MeshStandardMaterial({
    color: 0x4b74c9,
    metalness: 0.94,
    roughness: 0.16
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x111a24,
    metalness: 0.12,
    roughness: 0.05,
    transparent: true,
    opacity: 0.68,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04
  });

  const headLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xfff8e6,
    emissive: 0xffe4a8,
    emissiveIntensity: 0.95,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0
  });

  const fogLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xffdf78,
    emissive: 0xffc83d,
    emissiveIntensity: 0.85,
    roughness: 0.1,
    clearcoat: 1.0
  });

  const tailRedTex = makeFlutedLensTexture(THREE, '#b80e0e', '#ff4b3a');
  const tailAmberTex = makeFlutedLensTexture(THREE, '#d97a08', '#ffd04d');
  const tailWhiteTex = makeFlutedLensTexture(THREE, '#dce4ec', '#ffffff');

  const tailRedMat = new THREE.MeshPhysicalMaterial({
    map: tailRedTex,
    emissive: 0xd91410,
    emissiveMap: tailRedTex,
    emissiveIntensity: 0.95,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06
  });

  const tailAmberMat = new THREE.MeshPhysicalMaterial({
    map: tailAmberTex,
    emissive: 0xe68400,
    emissiveMap: tailAmberTex,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    clearcoat: 0.95
  });

  const tailWhiteMat = new THREE.MeshPhysicalMaterial({
    map: tailWhiteTex,
    emissive: 0xdbe6f0,
    emissiveMap: tailWhiteTex,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    clearcoat: 0.95
  });

  const rollcageMat = new THREE.MeshStandardMaterial({
    color: 0xedeae2,
    metalness: 0.35,
    roughness: 0.32
  });

  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x202226,
    roughness: 0.85,
    metalness: 0.05
  });

  const seatBolsterMat = new THREE.MeshStandardMaterial({
    color: cfg.primaryHex,
    roughness: 0.78,
    metalness: 0.05
  });

  const mudflapMat = new THREE.MeshStandardMaterial({
    color: cfg.mudflapHex,
    roughness: 0.62,
    metalness: 0.05,
    side: THREE.DoubleSide
  });

  const caliperMat = new THREE.MeshStandardMaterial({
    color: cfg.caliperHex,
    metalness: 0.35,
    roughness: 0.28
  });

  const wheelMats = {
    tire: new THREE.MeshStandardMaterial({ color: 0x1d1f23, roughness: 0.86, metalness: 0.04 }),
    tireTread: new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9, metalness: 0.02 }),
    tireSidewall: new THREE.MeshStandardMaterial({
      map: tireSidewallTex,
      roughness: 0.82,
      metalness: 0.04,
      transparent: true
    }),
    rim: new THREE.MeshPhysicalMaterial({
      color: cfg.rimHex,
      metalness: 0.28,
      roughness: 0.22,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12
    }),
    chrome: chromeMat,
    caliper: caliperMat,
    brakeDisc: new THREE.MeshStandardMaterial({
      map: brakeDiscTex,
      metalness: 0.82,
      roughness: 0.34
    })
  };

  // =========================================================================
  // 1. SCULPTED LOWER MONOCOQUE BODY SHELL (SOLID OUTWARD-FACING LOFT!)
  // =========================================================================
  const hullStations = [
    { // Nose tip (front grille plane)
      z: -1.94,
      pts: [[0, 0.35], [0.68, 0.35], [0.76, 0.42], [0.79, 0.57], [0.76, 0.69], [0.62, 0.73], [0, 0.75]]
    },
    { // Front hood leading edge
      z: -1.76,
      pts: [[0, 0.31], [0.72, 0.31], [0.80, 0.40], [0.83, 0.59], [0.80, 0.74], [0.66, 0.79], [0, 0.815]]
    },
    { // Front axle station (tucked slightly inside widebody blister fenders)
      z: -1.25,
      pts: [[0, 0.26], [0.64, 0.26], [0.68, 0.40], [0.72, 0.64], [0.80, 0.81], [0.68, 0.85], [0, 0.875]]
    },
    { // A-pillar cowl / base of windshield
      z: -0.82,
      pts: [[0, 0.25], [0.75, 0.25], [0.84, 0.36], [0.86, 0.64], [0.82, 0.85], [0.71, 0.89], [0, 0.905]]
    },
    { // Mid cabin / door waist (tumblehome curvature)
      z: 0.05,
      pts: [[0, 0.25], [0.75, 0.25], [0.85, 0.36], [0.87, 0.65], [0.82, 0.86], [0.72, 0.89], [0, 0.905]]
    },
    { // Rear door / ahead of rear widebody blister
      z: 0.72,
      pts: [[0, 0.25], [0.75, 0.25], [0.85, 0.37], [0.86, 0.66], [0.82, 0.87], [0.72, 0.90], [0, 0.915]]
    },
    { // Rear axle station (tucked cleanly inside rear widebody wheel wells)
      z: 1.23,
      pts: [[0, 0.27], [0.64, 0.27], [0.68, 0.42], [0.72, 0.68], [0.81, 0.88], [0.70, 0.91], [0, 0.92]]
    },
    { // Rear quarter taper
      z: 1.76,
      pts: [[0, 0.32], [0.73, 0.32], [0.82, 0.42], [0.83, 0.68], [0.79, 0.88], [0.68, 0.90], [0, 0.91]]
    },
    { // Tail hatch panel
      z: 1.92,
      pts: [[0, 0.36], [0.70, 0.36], [0.78, 0.44], [0.80, 0.68], [0.76, 0.86], [0.64, 0.88], [0, 0.89]]
    }
  ];
  const mainBody = buildLoftedMesh(THREE, hullStations, paintMat, true);
  bodyGroup.add(mainBody);

  // Dark matte underbody floor pan
  const underbody = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 3.60), darkTrimMat);
  underbody.position.set(0, 0.24, 0.0);
  bodyGroup.add(underbody);

  // Aluminum front rally sump guard / skid plate
  const skidPlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.03, 0.56),
    new THREE.MeshStandardMaterial({ color: 0xb2b9c2, metalness: 0.78, roughness: 0.35 })
  );
  skidPlate.position.set(0, 0.24, -1.68);
  skidPlate.rotation.x = 0.24;
  bodyGroup.add(skidPlate);

  // Sculpted side rocker skirts + door seam accents
  for (const s of [-1, 1]) {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 1.54), darkTrimMat);
    skirt.position.set(s * 0.84, 0.28, -0.01);
    skirt.castShadow = true;
    skirt.receiveShadow = true;
    bodyGroup.add(skirt);

    // Subtle crisp vertical door shut-lines (front & rear door seams)
    for (const sz of [-0.66, 0.56]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.48, 0.010), darkTrimMat);
      seam.position.set(s * 0.866, 0.61, sz);
      bodyGroup.add(seam);
    }
  }

  // =========================================================================
  // 2. ICONIC INTEGRALE / GROUP B WIDEBODY BLISTER FENDERS
  // =========================================================================
  const archPositions = [
    { z: -1.25, front: true },
    { z: 1.23, front: false }
  ];
  for (const ap of archPositions) {
    for (const s of [-1, 1]) {
      const arch = createWidebodyArch(THREE, {
        innerR: 0.395,
        lengthFront: ap.front ? 0.52 : 0.56,
        lengthRear: ap.front ? 0.54 : 0.54,
        heightTop: ap.front ? 0.43 : 0.46,
        depth: 0.145,
        bevel: 0.032,
        material: paintMat
      });
      arch.position.set(s > 0 ? 0.79 : -0.79 - 0.145, 0.37, ap.z);
      bodyGroup.add(arch);

      // Inner dark wheel-well arch liner
      const linerGeo = new THREE.CylinderGeometry(0.395, 0.395, 0.38, 20, 1, true, 0, Math.PI);
      linerGeo.rotateZ(Math.PI / 2);
      const liner = new THREE.Mesh(linerGeo, darkTrimMat);
      liner.position.set(s * 0.78, 0.35, ap.z);
      bodyGroup.add(liner);

      // Rear fender brake-cooling air intake duct
      if (!ap.front) {
        const intakeHousing = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.12), darkTrimMat);
        intakeHousing.position.set(s * 0.885, 0.48, ap.z - 0.52);
        intakeHousing.rotation.y = s * 0.14;
        bodyGroup.add(intakeHousing);
      }
    }
  }

  // =========================================================================
  // 3. SCULPTED HOOD POWER DOME, LOUVER VENTS & HOOD PINS
  // =========================================================================
  const domeShape = new THREE.Shape();
  domeShape.moveTo(-0.33, 0);
  domeShape.lineTo(0.33, 0);
  domeShape.quadraticCurveTo(0.31, 0.048, 0.21, 0.054);
  domeShape.lineTo(-0.21, 0.054);
  domeShape.quadraticCurveTo(-0.31, 0.048, -0.33, 0);
  const domeGeo = new THREE.ExtrudeGeometry(domeShape, {
    depth: 0.86,
    bevelEnabled: true,
    bevelThickness: 0.036,
    bevelSize: 0.022,
    bevelSegments: 3
  });
  const hoodDome = new THREE.Mesh(domeGeo, paintMat);
  hoodDome.position.set(0, 0.795, -1.70);
  hoodDome.rotation.x = 0.095;
  hoodDome.castShadow = true;
  hoodDome.receiveShadow = true;
  bodyGroup.add(hoodDome);

  // Twin recessed black hood louver vents + chrome hood pins
  for (const s of [-1, 1]) {
    const ventGroup = new THREE.Group();
    ventGroup.position.set(s * 0.44, 0.84, -1.30);
    ventGroup.rotation.x = 0.095;
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.30), darkTrimMat);
    ventGroup.add(recess);
    for (let k = 0; k < 5; k++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.012, 0.026), carbonMat);
      slat.position.set(0, 0.012, -0.10 + k * 0.05);
      slat.rotation.x = -0.36;
      ventGroup.add(slat);
    }
    bodyGroup.add(ventGroup);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 12), chromeMat);
    pin.position.set(s * 0.56, 0.785, -1.76);
    pin.rotation.x = 0.11;
    bodyGroup.add(pin);
  }

  // =========================================================================
  // 4. SCULPTED GREENHOUSE (CAMBERED WHITE ROOF, FLUSH EXTRUDED PILLARS)
  // =========================================================================
  const roofStations = [
    { z: -0.38, pts: [[0, 1.325], [0.56, 1.325], [0.62, 1.345], [0.54, 1.368], [0, 1.385]] },
    { z: 0.30,  pts: [[0, 1.340], [0.59, 1.340], [0.64, 1.360], [0.56, 1.384], [0, 1.402]] },
    { z: 1.08,  pts: [[0, 1.325], [0.58, 1.325], [0.63, 1.345], [0.55, 1.368], [0, 1.384]] }
  ];
  const roofPanel = buildLoftedMesh(THREE, roofStations, roofPaintMat, true);
  bodyGroup.add(roofPanel);

  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.022, 1.46), darkTrimMat);
    rail.position.set(s * 0.625, 1.355, 0.35);
    bodyGroup.add(rail);
  }

  // Dual Group B Roof Air Scoop
  const scoopBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.072, 0.36), roofPaintMat);
  scoopBase.position.set(0, 1.418, -0.02);
  scoopBase.castShadow = true;
  bodyGroup.add(scoopBase);
  const scoopSlope = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.064, 0.24), roofPaintMat);
  scoopSlope.position.set(0, 1.402, 0.22);
  scoopSlope.rotation.x = -0.26;
  bodyGroup.add(scoopSlope);
  for (const s of [-1, 1]) {
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.044, 0.03), darkTrimMat);
    mouth.position.set(s * 0.105, 1.416, -0.195);
    bodyGroup.add(mouth);
  }

  // Whip rally antenna
  const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.026, 10), darkTrimMat);
  antBase.position.set(-0.22, 1.39, 0.86);
  bodyGroup.add(antBase);
  const antRod = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.007, 0.44, 8), darkTrimMat);
  antRod.position.set(-0.22, 1.59, 0.95);
  antRod.rotation.x = 0.38;
  bodyGroup.add(antRod);
  const antTip = new THREE.Mesh(new THREE.SphereGeometry(0.011, 8, 8), caliperMat);
  antTip.position.set(-0.22, 1.79, 1.03);
  bodyGroup.add(antTip);

  // FLUSH SCULPTED SIDE GREENHOUSE ARCHES (A-Pillar + Roof Cantrail + Iconic Wide Delta C-Pillar)
  // Built as clean tilted ExtrudeGeometry side-profile panels so there are ZERO twisted boxes!
  const buildSidePillarFrame = (isRight) => {
    const g = new THREE.Group();
    const s = isRight ? 1 : -1;

    // A-pillar profile in ZY plane (shape X = Z, shape Y = Y)
    const aShape = new THREE.Shape();
    aShape.moveTo(-0.88, 0.86);
    aShape.lineTo(-0.77, 0.86);
    aShape.lineTo(-0.28, 1.375);
    aShape.lineTo(-0.41, 1.375);
    aShape.closePath();
    const aGeo = new THREE.ExtrudeGeometry(aShape, {
      depth: 0.055, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.010, bevelSegments: 3
    });
    aGeo.rotateY(-Math.PI / 2); // shape +X -> world +Z, depth -> -X
    const aMesh = new THREE.Mesh(aGeo, paintMat);
    aMesh.position.set(s * 0.70, 0, 0);
    // Tilt inward to follow tumblehome around beltline y=0.86
    const aPivot = new THREE.Group();
    aPivot.position.set(s * 0.74, 0.86, 0);
    aMesh.position.set(s > 0 ? 0.02 : 0.035, -0.86, 0);
    aPivot.rotation.z = s * 0.25;
    aPivot.add(aMesh);
    aMesh.castShadow = true;
    g.add(aPivot);

    // Iconic wide Lancia Delta C-pillar profile (flows flush from roof to rear hatch deck!)
    const cShape = new THREE.Shape();
    cShape.moveTo(1.26, 0.87);
    cShape.lineTo(1.66, 0.87);
    cShape.lineTo(1.14, 1.36);
    cShape.lineTo(0.86, 1.36);
    cShape.closePath();
    const cGeo = new THREE.ExtrudeGeometry(cShape, {
      depth: 0.065, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 3
    });
    cGeo.rotateY(-Math.PI / 2);
    const cPivot = new THREE.Group();
    cPivot.position.set(s * 0.74, 0.87, 0);
    const cMesh = new THREE.Mesh(cGeo, paintMat);
    cMesh.position.set(s > 0 ? 0.025 : 0.04, -0.87, 0);
    cMesh.castShadow = true;
    cMesh.receiveShadow = true;
    cPivot.rotation.z = s * 0.25;
    cPivot.add(cMesh);
    g.add(cPivot);

    // C-pillar triple cooling louver slits (flush on C-pillar)
    for (let k = 0; k < 3; k++) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.024, 0.16), darkTrimMat);
      slit.position.set(s > 0 ? 0.04 : -0.04, 0.18 + k * 0.055, 1.28 - k * 0.045);
      cPivot.add(slit);
    }

    // Sleek black B-pillar
    const bPivot = new THREE.Group();
    bPivot.position.set(s * 0.74, 0.87, 0);
    bPivot.rotation.z = s * 0.25;
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.50, 0.085), darkTrimMat);
    bMesh.position.set(0, 0.25, 0.22);
    bPivot.add(bMesh);
    g.add(bPivot);

    return g;
  };
  bodyGroup.add(buildSidePillarFrame(false));
  bodyGroup.add(buildSidePillarFrame(true));

  // Windshield + Rear Hatch Glass + Side Windows
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.022, 0.70), glassMat);
  windshield.position.set(0, 1.11, -0.60);
  windshield.rotation.x = -0.82;
  bodyGroup.add(windshield);

  const wsTopTrim = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.030, 0.05), darkTrimMat);
  wsTopTrim.position.set(0, 1.345, -0.37);
  bodyGroup.add(wsTopTrim);

  // Twin front wipers
  for (const ox of [-0.26, 0.18]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.014, 0.016), darkTrimMat);
    arm.position.set(ox, 0.91, -0.81);
    arm.rotation.set(-0.82, 0.05, 0.16);
    bodyGroup.add(arm);
  }

  // Rear hatch glass (raked Group B angle)
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.022, 0.68), glassMat);
  rearGlass.position.set(0, 1.11, 1.34);
  rearGlass.rotation.x = 0.80;
  bodyGroup.add(rearGlass);

  // Rear hatch wiper
  const rwArm = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.014, 0.016), darkTrimMat);
  rwArm.position.set(-0.08, 0.98, 1.48);
  rwArm.rotation.set(0.80, 0, -0.25);
  bodyGroup.add(rwArm);

  // Side windows + mirrors + flush door handles
  for (const s of [-1, 1]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.45, 1.56), glassMat);
    sideGlass.position.set(s * 0.68, 1.11, 0.25);
    sideGlass.rotation.z = s * 0.25;
    bodyGroup.add(sideGlass);

    // Window bottom beltline black rubber trim
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.024, 1.72), darkTrimMat);
    beltTrim.position.set(s * 0.77, 0.885, 0.20);
    bodyGroup.add(beltTrim);

    // Aerodynamic Group B side mirrors
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.055), darkTrimMat);
    stalk.position.set(s * 0.80, 0.92, -0.58);
    stalk.rotation.z = s * 0.22;
    bodyGroup.add(stalk);
    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.082, 0.092), paintMat);
    mirrorHousing.position.set(s * 0.89, 0.95, -0.59);
    mirrorHousing.castShadow = true;
    bodyGroup.add(mirrorHousing);
    const mirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.062), chromeMat);
    mirrorFace.position.set(s * 0.89, 0.95, -0.543);
    bodyGroup.add(mirrorFace);

    // Flush door handles
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.030, 0.13), darkTrimMat);
    handle.position.set(s * 0.858, 0.78, 0.18);
    bodyGroup.add(handle);
  }

  // =========================================================================
  // 5. FULL 3D RALLY INTERIOR (ROLLCAGE, BUCKET SEATS, DASH, STEERING WHEEL)
  // =========================================================================
  const interior = new THREE.Group();
  bodyGroup.add(interior);

  const addTube = (p1, p2, r = 0.021, mat = rollcageMat) => {
    const v1 = new THREE.Vector3(...p1);
    const v2 = new THREE.Vector3(...p2);
    const len = v1.distanceTo(v2);
    const mid = v1.clone().add(v2).multiplyScalar(0.5);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    m.position.copy(mid);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
    interior.add(m);
  };

  addTube([-0.55, 0.36, 0.42], [-0.54, 1.30, 0.42]);
  addTube([0.55, 0.36, 0.42], [0.54, 1.30, 0.42]);
  addTube([-0.54, 1.30, 0.42], [0.54, 1.30, 0.42]);
  addTube([-0.52, 1.28, 0.44], [0.48, 0.80, 1.36], 0.020);
  addTube([0.52, 1.28, 0.44], [-0.48, 0.80, 1.36], 0.020);
  addTube([-0.52, 1.28, 0.44], [-0.50, 0.80, 1.36], 0.020);
  addTube([0.52, 1.28, 0.44], [0.50, 0.80, 1.36], 0.020);
  addTube([-0.54, 0.88, 0.45], [0.54, 0.88, 0.45], 0.019);
  addTube([-0.54, 1.30, 0.42], [-0.54, 1.28, -0.32], 0.019);
  addTube([0.54, 1.30, 0.42], [0.54, 1.28, -0.32], 0.019);

  for (const sx of [-0.31, 0.31]) {
    const seat = new THREE.Group();
    seat.position.set(sx, 0.44, 0.10);
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.11, 0.44), seatMat);
    seat.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.66, 0.11), seatMat);
    back.position.set(0, 0.35, 0.19);
    back.rotation.x = -0.18;
    seat.add(back);
    for (const bs of [-1, 1]) {
      const bol = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.56, 0.16), seatBolsterMat);
      bol.position.set(bs * 0.20, 0.31, 0.15);
      bol.rotation.x = -0.18;
      seat.add(bol);
    }
    interior.add(seat);
  }

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.22, 0.38), darkTrimMat);
  dash.position.set(0, 0.78, -0.58);
  interior.add(dash);
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.017, 10, 24), darkTrimMat);
  wheelRim.position.set(-0.31, 0.88, -0.34);
  wheelRim.rotation.x = 0.26;
  interior.add(wheelRim);

  // =========================================================================
  // 6. FRONT FASCIA: QUAD HEADLIGHTS, GRILLE, SLEEK BUMPER, SCULPTED 4-LAMP POD
  // =========================================================================
  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.65,
    metalness: 0.25
  });
  const grillePanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.22, 0.06), grilleMat);
  grillePanel.position.set(0, 0.615, -1.945);
  bodyGroup.add(grillePanel);

  const grilleTopBar = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.020, 0.04), chromeMat);
  grilleTopBar.position.set(0, 0.725, -1.965);
  bodyGroup.add(grilleTopBar);
  const grilleBotBar = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.020, 0.04), chromeMat);
  grilleBotBar.position.set(0, 0.505, -1.965);
  bodyGroup.add(grilleBotBar);

  // Quad Round Recessed Rally Headlights
  const headlightSpecs = [
    { x: -0.59, r: 0.084 },
    { x: -0.40, r: 0.068 },
    { x: 0.40, r: 0.068 },
    { x: 0.59, r: 0.084 }
  ];
  const headlightLenses = [];
  for (const hl of headlightSpecs) {
    const g = new THREE.Group();
    g.position.set(hl.x, 0.615, -1.968);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(hl.r, 0.010, 10, 24), chromeMat);
    g.add(bezel);
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(hl.r * 0.92, hl.r * 0.55, 0.04, 20).rotateX(Math.PI / 2),
      chromeMat
    );
    bowl.position.z = 0.016;
    g.add(bowl);
    const lens = new THREE.Mesh(
      new THREE.SphereGeometry(hl.r * 0.92, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(-Math.PI / 2),
      headLensMat
    );
    lens.position.z = -0.004;
    g.add(lens);
    headlightLenses.push(lens);
    bodyGroup.add(g);
  }

  // Sleek Contoured Front Rally Bumper (tighter fit, beveled corners)
  const bumperShape = new THREE.Shape();
  bumperShape.moveTo(-0.80, -0.115);
  bumperShape.lineTo(0.80, -0.115);
  bumperShape.quadraticCurveTo(0.86, -0.115, 0.86, -0.04);
  bumperShape.lineTo(0.86, 0.06);
  bumperShape.quadraticCurveTo(0.86, 0.115, 0.79, 0.115);
  bumperShape.lineTo(-0.79, 0.115);
  bumperShape.quadraticCurveTo(-0.86, 0.115, -0.86, 0.06);
  bumperShape.lineTo(-0.86, -0.04);
  bumperShape.quadraticCurveTo(-0.86, -0.115, -0.80, -0.115);
  const fBumpGeo = new THREE.ExtrudeGeometry(bumperShape, {
    depth: 0.15,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    bevelSegments: 4
  });
  const frontBumper = new THREE.Mesh(fBumpGeo, bumperPaintMat);
  frontBumper.position.set(0, 0.375, -2.02);
  frontBumper.castShadow = true;
  frontBumper.receiveShadow = true;
  bodyGroup.add(frontBumper);

  // Lower dark air dam + visible finned aluminum intercooler
  const airDam = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.135, 0.06), darkTrimMat);
  airDam.position.set(0, 0.335, -2.025);
  bodyGroup.add(airDam);
  const intercooler = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.11),
    new THREE.MeshStandardMaterial({ map: intercoolerTex, metalness: 0.68, roughness: 0.32 })
  );
  intercooler.position.set(0, 0.335, -2.058);
  intercooler.rotation.y = Math.PI;
  bodyGroup.add(intercooler);

  for (const s of [-1, 1]) {
    const cLamp = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.055, 0.030), tailAmberMat);
    cLamp.position.set(s * 0.65, 0.405, -2.042);
    bodyGroup.add(cLamp);
  }

  // Front carbon chin splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.024, 0.22), carbonMat);
  splitter.position.set(0, 0.235, -1.99);
  splitter.castShadow = true;
  bodyGroup.add(splitter);

  // Red front tow hook
  const frontTow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.010, 8, 16), caliperMat);
  frontTow.position.set(0.46, 0.265, -2.08);
  frontTow.rotation.x = Math.PI / 2;
  bodyGroup.add(frontTow);

  // Front license plate
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.32, metalness: 0.22 });
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.098, 0.016), plateMat);
  frontPlate.position.set(0, 0.44, -2.056);
  bodyGroup.add(frontPlate);

  // Sculpted Aerodynamic Wedge 4-Lamp Rally Hood Light Pod
  const podGroup = new THREE.Group();
  podGroup.position.set(0, 0.775, -1.78);
  const podProfile = new THREE.Shape();
  podProfile.moveTo(0, 0);
  podProfile.lineTo(0.28, 0);
  podProfile.quadraticCurveTo(0.18, 0.115, 0.01, 0.135);
  podProfile.lineTo(0, 0.135);
  podProfile.closePath();
  const podGeo = new THREE.ExtrudeGeometry(podProfile, {
    depth: 0.90,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3
  });
  podGeo.rotateY(-Math.PI / 2);
  podGeo.translate(0.45, -0.02, -0.08);
  const podShell = new THREE.Mesh(podGeo, roofPaintMat);
  podShell.castShadow = true;
  podShell.receiveShadow = true;
  podGroup.add(podShell);

  const podXs = [-0.33, -0.11, 0.11, 0.33];
  for (let i = 0; i < 4; i++) {
    const px = podXs[i];
    const outerRim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.010, 10, 22), darkTrimMat);
    outerRim.position.set(px, 0.052, -0.095);
    podGroup.add(outerRim);
    const podLens = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.45).rotateX(-Math.PI / 2),
      (i === 0 || i === 3) ? fogLensMat : headLensMat
    );
    podLens.position.set(px, 0.052, -0.098);
    podGroup.add(podLens);
    headlightLenses.push(podLens);
  }
  bodyGroup.add(podGroup);

  // =========================================================================
  // 7. REAR FASCIA (THE #1 GAMEPLAY CHASE VIEW — FLUSH, MUSCULAR, CRISP!)
  // =========================================================================
  const wingGroup = new THREE.Group();
  bodyGroup.add(wingGroup);

  // Upper sculpted airfoil wing blade
  const foil = new THREE.Shape();
  foil.moveTo(0, 0);
  foil.quadraticCurveTo(0.14, 0.042, 0.28, 0.024);
  foil.lineTo(0.28, 0.005);
  foil.quadraticCurveTo(0.14, 0.008, 0, -0.012);
  foil.closePath();
  const foilGeo = new THREE.ExtrudeGeometry(foil, {
    depth: 1.44,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.009,
    bevelSegments: 3
  });
  foilGeo.rotateY(-Math.PI / 2);
  foilGeo.translate(0.72, 0, 0);
  const upperWing = new THREE.Mesh(foilGeo, paintMat);
  upperWing.position.set(0, 1.32, 1.50);
  upperWing.rotation.x = 0.16;
  upperWing.castShadow = true;
  upperWing.receiveShadow = true;
  wingGroup.add(upperWing);

  // Lower deck-lid lip spoiler (cleanly seated on rear hatch)
  const lowerLip = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.042, 0.14), paintMat);
  lowerLip.position.set(0, 0.905, 1.86);
  lowerLip.rotation.x = 0.18;
  lowerLip.castShadow = true;
  wingGroup.add(lowerLip);

  // Sleek sculpted Group B side endplates (flush with rear hatch & C-pillar)
  const epShape = new THREE.Shape();
  epShape.moveTo(-0.04, -0.02);
  epShape.lineTo(0.44, -0.02);
  epShape.lineTo(0.36, 0.46);
  epShape.quadraticCurveTo(0.18, 0.47, 0.06, 0.44);
  epShape.closePath();
  const epGeo = new THREE.ExtrudeGeometry(epShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.009,
    bevelSize: 0.009,
    bevelSegments: 3
  });
  epGeo.rotateY(-Math.PI / 2);
  for (const s of [-1, 1]) {
    const ep = new THREE.Mesh(epGeo, paintMat);
    ep.position.set(s > 0 ? 0.745 : -0.717, 0.89, 1.44);
    ep.castShadow = true;
    ep.receiveShadow = true;
    wingGroup.add(ep);
  }

  // Twin central carbon wing support struts
  for (const sx of [-0.34, 0.34]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.39, 0.11), carbonMat);
    strut.position.set(sx, 1.11, 1.56);
    strut.rotation.x = -0.18;
    strut.castShadow = true;
    wingGroup.add(strut);
  }

  // Recessed Rear Tail Light & License Plate Panel (flush on solid rear hatch!)
  const tailPanelBack = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.21, 0.045), darkTrimMat);
  tailPanelBack.position.set(0, 0.655, 1.922);
  bodyGroup.add(tailPanelBack);

  const brakeLightMeshes = [];
  for (const s of [-1, 1]) {
    const cluster = new THREE.Group();
    cluster.position.set(s * 0.53, 0.655, 1.946);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.168, 0.022), darkTrimMat);
    cluster.add(frame);

    const redLens = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.024), tailRedMat);
    redLens.position.set(s * 0.105, 0, 0.008);
    cluster.add(redLens);
    brakeLightMeshes.push(redLens);

    const amberLens = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.024), tailAmberMat);
    amberLens.position.set(-s * 0.045, 0, 0.008);
    cluster.add(amberLens);

    const whiteLens = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.024), tailWhiteMat);
    whiteLens.position.set(-s * 0.15, 0, 0.008);
    cluster.add(whiteLens);

    bodyGroup.add(cluster);
  }

  // Rear license plate
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.108, 0.018), plateMat);
  rearPlate.position.set(0, 0.65, 1.950);
  bodyGroup.add(rearPlate);

  // Rear hatch badges ("RALLY" left, "TURBO 4WD" right)
  const leftBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.30, 0.058),
    new THREE.MeshBasicMaterial({ map: badgeLeftTex, transparent: true })
  );
  leftBadge.position.set(-0.54, 0.815, 1.930);
  bodyGroup.add(leftBadge);

  const rightBadge = new THREE.Mesh(
    new THREE.PlaneGeometry(0.36, 0.058),
    new THREE.MeshBasicMaterial({ map: badgeRightTex, transparent: true })
  );
  rightBadge.position.set(0.52, 0.815, 1.930);
  bodyGroup.add(rightBadge);

  // Sleek Contoured Rear Rally Bumper
  const rearBumper = new THREE.Mesh(fBumpGeo, bumperPaintMat);
  rearBumper.position.set(0, 0.415, 1.84);
  rearBumper.castShadow = true;
  rearBumper.receiveShadow = true;
  bodyGroup.add(rearBumper);

  const scuffGuard = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.020, 0.11), darkTrimMat);
  scuffGuard.position.set(0, 0.54, 1.93);
  bodyGroup.add(scuffGuard);

  // Sculpted Rear Aero Diffuser with 4 Vertical Fins
  const diffBase = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.095, 0.15), carbonMat);
  diffBase.position.set(0, 0.29, 1.93);
  diffBase.castShadow = true;
  bodyGroup.add(diffBase);
  for (const fx of [-0.40, -0.135, 0.135, 0.40]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.105, 0.18), carbonMat);
    fin.position.set(fx, 0.28, 1.945);
    bodyGroup.add(fin);
  }

  // Twin Heat-Blued Titanium Exhaust Tips
  const exhaustPivot = new THREE.Group();
  exhaustPivot.position.set(-0.46, 0.26, 1.95);
  bodyGroup.add(exhaustPivot);
  for (const ox of [-0.062, 0.062]) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, 0.20, 18, 1, true).rotateX(Math.PI / 2),
      exhaustMat
    );
    pipe.position.set(ox, 0, 0.02);
    exhaustPivot.add(pipe);
    const tipRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.041, 0.007, 10, 20),
      exhaustBlueTipMat
    );
    tipRing.position.set(ox, 0, 0.115);
    exhaustPivot.add(tipRing);
    const bore = new THREE.Mesh(
      new THREE.CircleGeometry(0.036, 16),
      new THREE.MeshBasicMaterial({ color: 0x090a0c })
    );
    bore.position.set(ox, 0, 0.108);
    exhaustPivot.add(bore);
  }

  // Red Rear Tow Ring
  const rearTow = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.010, 8, 16), caliperMat);
  rearTow.position.set(0.54, 0.255, 2.01);
  rearTow.rotation.x = Math.PI / 2;
  bodyGroup.add(rearTow);

  // 4 Crisp Red Rally Mudflaps with Stainless Brackets
  const mudflapCoords = [
    { x: -0.84, z: -0.84 },
    { x: 0.84, z: -0.84 },
    { x: -0.84, z: 1.64 },
    { x: 0.84, z: 1.64 }
  ];
  for (const mf of mudflapCoords) {
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.21, 0.015), mudflapMat);
    flap.position.set(mf.x, 0.20, mf.z);
    flap.rotation.x = 0.14;
    flap.castShadow = true;
    bodyGroup.add(flap);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.022, 0.020), chromeMat);
    bracket.position.set(mf.x, 0.295, mf.z - 0.012);
    bodyGroup.add(bracket);
  }

  // =========================================================================
  // 8. LIVERY DECALS (CLEAN NON-OVERLAPPING SIDE STRIPES + DOOR #4 PLATE)
  // =========================================================================
  const stripeMat = new THREE.MeshStandardMaterial({
    map: stripeTex,
    roughness: 0.24,
    metalness: 0.08,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -2
  });

  const doorNumMat = new THREE.MeshStandardMaterial({
    map: doorNumTex,
    roughness: 0.26,
    metalness: 0.05,
    transparent: true,
    polygonOffset: true,
    polygonOffsetFactor: -4
  });

  for (const s of [-1, 1]) {
    // Lower door tricolor racing stripe
    const sideStripe = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.15), stripeMat);
    sideStripe.position.set(s * 0.869, 0.44, -0.01);
    sideStripe.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(sideStripe);

    // Clean door racing number plate (#4) sitting crisply above the stripe
    const doorNum = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.36), doorNumMat);
    doorNum.position.set(s * 0.871, 0.68, -0.04);
    doorNum.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyGroup.add(doorNum);
  }

  // Center hood racing stripe accent (cleanly atop hood power dome)
  const hoodStripe = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.84), stripeMat);
  hoodStripe.position.set(0, 0.872, -1.26);
  hoodStripe.rotation.set(-Math.PI / 2 + 0.095, 0, Math.PI / 2);
  bodyGroup.add(hoodStripe);

  // =========================================================================
  // 9. 4 ULTRA-DETAIL WHEELS + STEERING KNUCKLES + BREMBO CALIPERS
  // =========================================================================
  const wheelCoords = [
    { name: 'FL', x: -0.845, z: -1.25, left: true, front: true },
    { name: 'FR', x: 0.845, z: -1.25, left: false, front: true },
    { name: 'RL', x: -0.845, z: 1.23, left: true, front: false },
    { name: 'RR', x: 0.845, z: 1.23, left: false, front: false }
  ];

  const wheels = [];
  const steerPivots = [];
  const suspensionPivots = [];

  for (const wc of wheelCoords) {
    const suspPivot = new THREE.Group();
    suspPivot.position.set(wc.x, 0.35, wc.z);
    root.add(suspPivot);
    suspensionPivots.push(suspPivot);

    const steerPivot = new THREE.Group();
    suspPivot.add(steerPivot);
    if (wc.front) steerPivots.push(steerPivot);

    const cal = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.135, 0.075), caliperMat);
    cal.position.set(wc.left ? -0.01 : 0.01, 0.02, wc.front ? 0.115 : -0.115);
    steerPivot.add(cal);

    const wheel = createUltraWheel(THREE, wheelMats, wc.left);
    steerPivot.add(wheel);
    wheels.push(wheel);
  }

  // =========================================================================
  // 10. COMPATIBLE GAME ENGINE CONTROL API
  // =========================================================================
  let wheelSpin = 0;

  function setSteer(angle) {
    for (const sp of steerPivots) sp.rotation.y = angle;
  }

  function setBrakes(on) {
    tailRedMat.emissiveIntensity = on ? 2.4 : 0.85;
  }

  function setLights(on) {
    headLensMat.emissiveIntensity = on ? 1.8 : 0.35;
    fogLensMat.emissiveIntensity = on ? 1.6 : 0.3;
  }

  function setSuspensionOffsets(offsets) {
    if (!offsets) return;
    for (let i = 0; i < 4; i++) {
      if (typeof offsets[i] === 'number') {
        suspensionPivots[i].position.y = 0.35 + offsets[i];
      }
    }
  }

  let triCount = 0;
  let meshCount = 0;
  root.traverse(obj => {
    if (obj.isMesh && obj.geometry) {
      meshCount++;
      const idx = obj.geometry.index;
      triCount += idx ? idx.count / 3 : obj.geometry.attributes.position.count / 3;
    }
  });

  return {
    root,
    bodyGroup,
    wheels,
    steerPivots,
    brakeGlowMeshes: brakeLightMeshes,
    exhaustPivot,
    meshCount,
    triCount: Math.round(triCount),
    setSteer,
    setBrakes,
    setLights,
    setSuspensionOffsets,
    setBrakeHeat() {},
    setCockpitMode() {},
    updateCockpit() {},
    updateDynamicBody() {},
    setOutline() {},
    setDoorsOpen() {},
    dispose() {
      root.traverse(obj => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach(m => m.dispose());
          else obj.material?.dispose();
        }
      });
    },
    update(dt, state = {}) {
      const speed = state.speed || 0;
      wheelSpin -= speed * dt * 2.85;
      for (const w of wheels) w.rotation.x = wheelSpin;
      if (typeof state.steerAngle === 'number') setSteer(state.steerAngle);
      if (typeof state.brakes === 'boolean') setBrakes(state.brakes);
      if (typeof state.headlights === 'boolean') setLights(state.headlights);
    }
  };
}
