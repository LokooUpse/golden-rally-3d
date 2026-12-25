// ============================================================================
// GOLDEN HARVEST RALLY 3D — LANCIA STRATOS HF GROUP 4 (1974–1978)
// ORGANIC LOFTED AERODYNAMIC SCULPT EDITION (Zero Boxy/Lego Primitives!)
//   - True multi-station lofted Bertone wedge monocoque (smooth curved nose,
//     coke-bottle waist, sweeping integrated Gr.4 widebody fender flares,
//     curved tumblehome doors, recessed engine bay, integral ducktail!)
//   - Seamless tri-planar UV painted Alitalia #1 Monte Carlo livery directly
//     on the sculpted organic hull (zero flat "pasted" panels!)
//   - True teardrop "helicopter" wrap-around 180° canopy & curved dome roof
//     flowing into sculpted aerodynamic flying buttresses
//   - Organic streamlined 4-lamp Carello hood pod flowing cleanly from nose
//   - Exposed Ferrari Dino V6 2.4L (twin red cam covers, 6 gold Weber trumpets,
//     yellow ignition wires) under curved dark louvers
//   - Staggered LatheGeometry Pirelli P7 gravel tires w/ smooth sculpted lugs,
//     deep-dish golden 5-spoke Campagnolo rims, Brembo red calipers & 3D coils
//   - Full white tubular FIA roll cage, Veglia 5-dial live cluster, Halda
//     Tripmaster, 3-spoke suede wheel, twin bucket seats (ZERO people/hands)
// ============================================================================

const _stratosSharedTextureCache = new Map();

export const STRATOS_LIVERIES = {
  alitalia: {
    name: 'Alitalia #1 (1977 Monte Carlo)',
    base: 0xf7f5ee,
    accent1: 0x008b47,
    accent2: 0xe61e26,
    accent1Hex: '#008b47',
    accent2Hex: '#e61e26',
    baseHex: '#f7f5ee',
    wheelColor: 0xf0b829,
    seatColor: 0xd62027,
    cageColor: 0xf4f6f8,
    number: '1',
    bannerText: 'LANCIA · STRATOS HF',
    plateText: 'TO M54000',
    crewText: 'S. MUNARI / S. MAIGA',
  },
  marlboro: {
    name: 'Corsa Red #4 (Sanremo)',
    base: 0xe52020,
    accent1: 0xf7f5ee,
    accent2: 0x16181e,
    accent1Hex: '#f7f5ee',
    accent2Hex: '#16181e',
    baseHex: '#e52020',
    wheelColor: 0xf0b829,
    seatColor: 0x1b1d24,
    cageColor: 0xf4f6f8,
    number: '4',
    bannerText: 'STRATOS HF · CORSA',
    plateText: 'TO K82114',
    crewText: 'B. DARNICHE / A. MAHE',
  },
  pirelli: {
    name: 'Pirelli Blu #7 (Corsica)',
    base: 0x12429c,
    accent1: 0xffd000,
    accent2: 0xf7f5ee,
    accent1Hex: '#ffd000',
    accent2Hex: '#f7f5ee',
    baseHex: '#12429c',
    wheelColor: 0xf2f4f8,
    seatColor: 0x182032,
    cageColor: 0xffd000,
    number: '7',
    bannerText: 'PIRELLI · STRATOS HF',
    plateText: 'TO N19044',
    crewText: 'M. ALEN / I. KIVIMAKI',
  },
  chardonnet: {
    name: 'Chardonnet Bleu #10 (Tour de Corse)',
    base: 0x0e62c7,
    accent1: 0xf7f5ee,
    accent2: 0xe61e26,
    accent1Hex: '#f7f5ee',
    accent2Hex: '#e61e26',
    baseHex: '#0e62c7',
    wheelColor: 0xf0b829,
    seatColor: 0xb91c1c,
    cageColor: 0xf4f6f8,
    number: '10',
    bannerText: 'CHARDONNET · STRATOS',
    plateText: '7542 CL 75',
    crewText: 'B. DARNICHE / A. MAHE',
  },
};

function resolveLiveryKey(livery) {
  if (!livery) return 'alitalia';
  if (STRATOS_LIVERIES[livery]) return livery;
  if (livery === 'classicRed' || livery === 'marlboro') return 'marlboro';
  if (livery === 'blue' || livery === 'pirelli') return 'pirelli';
  if (livery === 'yellow' || livery === 'chardonnet') return 'chardonnet';
  return 'alitalia';
}

function getOrCreateCanvasTex(THREE, key, w, h, drawFn, repeatX = 1, repeatY = 1) {
  if (_stratosSharedTextureCache.has(key)) return _stratosSharedTextureCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  _stratosSharedTextureCache.set(key, tex);
  return tex;
}

function drawBox(ctx, x, y, w, h, fill, stroke = '#14100c', lw = 4) {
  ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
  if (lw > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.strokeRect(x, y, w, h); }
}

function drawFlagIT(ctx, x, y, w, h) {
  const s = w / 3;
  ctx.fillStyle = '#009246'; ctx.fillRect(x, y, s, h);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x + s, y, s, h);
  ctx.fillStyle = '#ce2b37'; ctx.fillRect(x + s * 2, y, s, h);
  ctx.strokeStyle = '#14100c'; ctx.lineWidth = 2.5; ctx.strokeRect(x, y, w, h);
}

function drawSponsor(ctx, x, y, w, h, bg, fg, text, fontSize = 20) {
  drawBox(ctx, x, y, w, h, bg, '#14100c', 3);
  ctx.fillStyle = fg;
  ctx.font = `900 ${fontSize}px "Arial Black", Impact, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w * 0.5, y + h * 0.53);
}

// ============================================================================
// SEAMLESS BODY WRAP LIVERY TEXTURE (Mapped smoothly onto the Organic Lofted Hull!)
//   u in [0..1] = cross-section wrap (0 = bottom-left, 0.25 = left flank,
//                 0.50 = top centerline, 0.75 = right flank, 1.0 = bottom-right)
//   v in [0..1] = length (0 = rear Kamm tail z=-1.78, 1 = nose tip z=+2.02)
// ============================================================================
function createBodyWrapLiveryTex(THREE, livKey, quality) {
  const liv = STRATOS_LIVERIES[livKey];
  const sz = quality === 'ultra' ? 2048 : 1024;
  return getOrCreateCanvasTex(THREE, `stratos5-wrap-${livKey}-${sz}`, sz, sz, (ctx, w, h) => {
    ctx.scale(w / 2048, h / 2048);

    // Base rally paint across entire seamless shell
    ctx.fillStyle = liv.baseHex;
    ctx.fillRect(0, 0, 2048, 2048);

    // Coordinate helpers:
    // u (x): 0..2048 (0.5 = 1024 centerline; left side = 220..760; right side = 1288..1828)
    // v (y): Three.js CanvasTexture flipY=true -> y=0 is v=1 (FRONT NOSE z=+2.02),
    //        y=2048 is v=0 (REAR TAIL z=-1.78)!
    //        Hood zone: y = 60 .. 760 (z = +1.90 .. +0.62)
    //        Door/cockpit zone: y = 760 .. 1380 (z = +0.62 .. -0.54)
    //        Rear haunch zone: y = 1380 .. 2048 (z = -0.54 .. -1.78)

    // 1. BOLD ALITALIA V-CHEVRON SWEEPING FROM WINDSHIELD TO NOSE TIP!
    // Outer Emerald Green V-wedge
    ctx.fillStyle = liv.accent1Hex;
    ctx.beginPath();
    ctx.moveTo(640, 820);
    ctx.lineTo(1408, 820);
    ctx.lineTo(1180, 30);
    ctx.lineTo(868, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 8; ctx.stroke();

    // Inner White V-wedge
    ctx.fillStyle = liv.baseHex;
    ctx.beginPath();
    ctx.moveTo(810, 820);
    ctx.lineTo(1238, 820);
    ctx.lineTo(1095, 30);
    ctx.lineTo(953, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 6; ctx.stroke();

    // Center Corsa Red Wedge Stripe
    ctx.fillStyle = liv.accent2Hex;
    ctx.beginPath();
    ctx.moveTo(938, 820);
    ctx.lineTo(1110, 820);
    ctx.lineTo(1056, 30);
    ctx.lineTo(992, 30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 5; ctx.stroke();

    // Pop-up headlight clamshell comic ink outlines on nose flanks
    for (const px of [710, 1188]) {
      ctx.strokeStyle = '#14100c'; ctx.lineWidth = 7;
      ctx.strokeRect(px, 140, 150, 155);
    }

    // Monte Carlo Front Hood Number Plate & Sponsors (upright when viewed from front!)
    ctx.save();
    ctx.translate(1024, 380);
    ctx.scale(-1, -1);
    ctx.translate(-1024, -380);
    drawBox(ctx, 844, 250, 360, 260, '#fffdf7', '#14100c', 10);
    ctx.fillStyle = '#d91e26'; ctx.fillRect(849, 255, 350, 58);
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(849, 313); ctx.lineTo(1199, 313); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 24px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('RALLYE MONTE-CARLO', 1024, 284);
    ctx.fillStyle = '#14100c';
    ctx.font = '900 172px "Arial Black", Impact, sans-serif';
    ctx.fillText(liv.number, 1024, 424);
    drawSponsor(ctx, 868, 530, 312, 58, '#ffda00', '#d91e26', 'PIRELLI', 38);
    drawSponsor(ctx, 682, 350, 134, 44, '#111827', '#facc15', 'CARELLO', 20);
    drawSponsor(ctx, 1232, 350, 134, 44, '#111827', '#facc15', 'CARELLO', 20);
    ctx.restore();

    // 2. SEAMLESS SIDE FLANK ALITALIA STRIPES, DOOR PLATES & SPONSORS (Both Left & Right!)
    // Left flank sits at x = 180..620 (top of flank is near x=620, bottom rocker near x=180)
    // Right flank sits at x = 1428..1868 (top of flank is near x=1428, bottom rocker near x=1868)
    for (const isRight of [false, true]) {
      ctx.save();
      if (!isRight) {
        ctx.translate(620, 2048);
        ctx.rotate(-Math.PI * 0.5);
        ctx.scale(1, -1);
      } else {
        ctx.translate(1428, 0);
        ctx.rotate(Math.PI * 0.5);
        ctx.scale(1, -1);
      }
      // Now local X in [0..2048] runs along car length, local Y in [0..440] runs top-to-bottom of flank!
      // Sweeping Alitalia Emerald & Red side racing stripes along full body length!
      drawBox(ctx, 120, 82, 1820, 74, liv.accent1Hex, '#14100c', 7);
      drawBox(ctx, 120, 156, 1820, 32, liv.accent2Hex, '#14100c', 6);
      drawBox(ctx, 120, 336, 1820, 44, liv.accent1Hex, '#14100c', 6);
      drawBox(ctx, 120, 380, 1820, 20, liv.accent2Hex, '#14100c', 5);

      // Door shutlines (vertical comic panel seams)
      const dStart = isRight ? 710 : 720;
      const dEnd = isRight ? 1330 : 1340;
      ctx.strokeStyle = '#14100c'; ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(dStart, 18); ctx.lineTo(dStart, 410);
      ctx.moveTo(dEnd, 18); ctx.lineTo(dEnd, 410);
      ctx.moveTo(dStart, 410); ctx.lineTo(dEnd, 410);
      ctx.stroke();

      // Crew Nameplate + Italian Flag on upper door
      drawFlagIT(ctx, dStart + 26, 28, 48, 30);
      ctx.fillStyle = '#14100c';
      ctx.font = '900 22px "Arial Black", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(liv.crewText, dStart + 86, 44);

      // Monte Carlo Door Number Plate (bold framed)
      const pX = (dStart + dEnd) * 0.5 - 148;
      drawBox(ctx, pX, 102, 296, 214, '#fffdf7', '#14100c', 9);
      ctx.fillStyle = '#d91e26'; ctx.fillRect(pX + 5, 107, 286, 48);
      ctx.strokeStyle = '#14100c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(pX + 5, 155); ctx.lineTo(pX + 291, 155); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 21px "Arial Black", Impact, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('RALLYE MONTE-CARLO', pX + 148, 132);
      ctx.fillStyle = '#14100c';
      ctx.font = '900 142px "Arial Black", Impact, sans-serif';
      ctx.fillText(liv.number, pX + 148, 244);

      // Sponsor cluster flanking door plate
      drawSponsor(ctx, pX - 134, 198, 122, 38, '#ffda00', '#d91e26', 'PIRELLI', 20);
      drawSponsor(ctx, pX - 134, 244, 122, 36, '#0056b3', '#ffda00', 'OLIO FIAT', 16);
      drawSponsor(ctx, pX + 308, 198, 122, 38, '#111827', '#facc15', 'CARELLO', 19);
      drawSponsor(ctx, pX + 308, 244, 122, 36, '#ffffff', '#e61e26', 'CHAMPION', 15);

      // Subtle warm gravel dust along very bottom rocker edge
      ctx.fillStyle = 'rgba(138, 98, 56, 0.34)';
      ctx.fillRect(0, 404, 2048, 40);
      ctx.restore();
    }

    // 3. REAR HAUNCH SHOULDER ACCENTS (Green + Red tapering back toward ducktail)
    for (const sx of [660, 1296]) {
      drawBox(ctx, sx, 1380, 92, 620, liv.accent1Hex, '#14100c', 6);
      drawBox(ctx, sx + 26, 1380, 40, 620, liv.accent2Hex, '#14100c', 5);
    }
  });
}

function createCarbonTex(THREE, repeatX = 4, repeatY = 4) {
  return getOrCreateCanvasTex(THREE, `stratos5-carbon-${repeatX}x${repeatY}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#14161b'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      for (let x = 0; x < w; x += 8) {
        const alt = ((x + y) / 8) % 2 === 0;
        ctx.fillStyle = alt ? '#242934' : '#181c24'; ctx.fillRect(x, y, 7, 7);
        ctx.fillStyle = alt ? '#363d4d' : '#1e222b'; ctx.fillRect(x + 1, y + 1, 3, 2);
      }
    }
  }, repeatX, repeatY);
}

function createAlcantaraTex(THREE) {
  return getOrCreateCanvasTex(THREE, 'stratos5-alcantara-256', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1b1d22'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.22)';
      ctx.fillRect((i * 73) % w, (i * 53 + Math.floor(i / 64) * 19) % h, 2, 2);
    }
    ctx.strokeStyle = '#e62228'; ctx.lineWidth = 3.5; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(w, 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, h - 26); ctx.lineTo(w, h - 26); ctx.stroke();
  }, 2, 2);
}

function createHeadlightLensTex(THREE, quality) {
  const sz = quality === 'ultra' ? 256 : 128;
  return getOrCreateCanvasTex(THREE, `stratos5-hlens-${sz}`, sz, sz, (ctx, w, h) => {
    const cx = w * 0.5, cy = h * 0.5;
    const grad = ctx.createRadialGradient(cx, cy, w * 0.04, cx, cy, w * 0.5);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.50, '#fff5cc');
    grad.addColorStop(0.84, '#f8d778'); grad.addColorStop(1.0, '#786238');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(40,30,15,0.28)'; ctx.lineWidth = Math.max(1.5, w / 96);
    for (let x = w * 0.14; x < w * 0.88; x += w * 0.09) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.beginPath();
    ctx.moveTo(w * 0.16, h * 0.32); ctx.lineTo(w * 0.36, h * 0.12);
    ctx.lineTo(w * 0.48, h * 0.22); ctx.lineTo(w * 0.26, h * 0.44);
    ctx.closePath(); ctx.fill();
  });
}

function createRadiatorTex(THREE) {
  return getOrCreateCanvasTex(THREE, 'stratos5-rad-256', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#0e1015'; ctx.fillRect(0, 0, w, h);
    for (const fx of [72, 184]) {
      ctx.fillStyle = '#252a34'; ctx.beginPath(); ctx.arc(fx, 64, 46, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3d4554'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = '#14171e'; ctx.beginPath(); ctx.arc(fx, 64, 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#525b6c'; ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 7) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (let x = 0; x < w; x += 12) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  });
}

function createPlateTex(THREE, livKey) {
  const liv = STRATOS_LIVERIES[livKey];
  return getOrCreateCanvasTex(THREE, `stratos5-plate-${livKey}`, 256, 68, (ctx, w, h) => {
    drawBox(ctx, 2, 2, w - 4, h - 4, '#14161a', '#f5f5f5', 4);
    ctx.fillStyle = '#f97316'; ctx.font = '900 32px "Arial Black", monospace';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('TO', 16, h * 0.53);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 34px monospace';
    ctx.fillText(liv.plateText.replace(/^TO\s*/, ''), 74, h * 0.53);
  });
}

function createVisorBannerTex(THREE, livKey) {
  const liv = STRATOS_LIVERIES[livKey];
  return getOrCreateCanvasTex(THREE, `stratos5-visor-${livKey}`, 512, 72, (ctx, w, h) => {
    ctx.fillStyle = liv.accent1Hex; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = liv.accent2Hex; ctx.fillRect(0, h * 0.76, w, h * 0.24);
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, w - 6, h - 6);
    ctx.fillStyle = '#fffdf8'; ctx.strokeStyle = '#14100c'; ctx.lineWidth = 5;
    ctx.font = '900 34px "Arial Black", Impact, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeText(liv.bannerText, w * 0.5, h * 0.43);
    ctx.fillText(liv.bannerText, w * 0.5, h * 0.43);
  });
}

function createTireSidewallTex(THREE) {
  return getOrCreateCanvasTex(THREE, 'stratos5-sidewall-256', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#16171b'; ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    ctx.strokeStyle = '#2a2d35'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(cx, cy, w * 0.43, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, w * 0.34, 0, Math.PI * 2); ctx.stroke();
    ctx.font = '900 19px "Arial Black", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [ang, txt, col] of [[0, 'PIRELLI P7', '#fff8d6'], [Math.PI, 'CORSA GR.4', '#ffd84d']]) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang);
      ctx.fillStyle = col; ctx.fillText(txt, 0, -w * 0.388);
      ctx.restore();
    }
  });
}

function createHaldaTex(THREE) {
  return getOrCreateCanvasTex(THREE, 'stratos5-halda-256', 256, 128, (ctx, w, h) => {
    drawBox(ctx, 2, 2, w - 4, h - 4, '#14171d', '#090a0d', 5);
    ctx.fillStyle = '#facc15'; ctx.font = '900 16px sans-serif';
    ctx.fillText('HALDA TRIPMASTER', 14, 22);
    drawBox(ctx, 14, 34, 148, 34, '#090a0e', '#525b6c', 2);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 22px monospace';
    ctx.fillText('0 1 4 . 8 2', 22, 58);
    drawBox(ctx, 14, 78, 148, 34, '#090a0e', '#525b6c', 2);
    ctx.fillStyle = '#ef4444'; ctx.fillText('1 2 : 4 5 : 0 9', 20, 102);
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(210, 68, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#14100c'; ctx.lineWidth = 4; ctx.stroke();
    ctx.strokeStyle = '#e61e26'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(210, 68); ctx.lineTo(226, 46); ctx.stroke();
  });
}

// ============================================================================
// ORGANIC BERTONE STRATOS LOFTING ENGINE
// ============================================================================
function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function bell(x, center, radius) {
  const d = (x - center) / radius;
  if (Math.abs(d) >= 1) return 0;
  const c = Math.cos(d * Math.PI * 0.5);
  return c * c;
}

// Evaluates the true sculpted organic cross-section of a Lancia Stratos HF Gr.4 at any z!
function evalStratosHullPoint(z, s) {
  // s in [-1..+1]: -1 = bottom-left sill, -0.5 = left shoulder, 0 = top centerline, +0.5 = right shoulder, +1 = bottom-right sill
  const side = s < 0 ? -1 : 1;
  const a = Math.abs(s); // 0 (center top) -> 0.5 (shoulder) -> 1.0 (bottom sill)

  // 1. Plan-view half-width profile: pointed aerodynamic nose, wide front Gr.4 fenders,
  //    coke-bottle door waist, super-wide sculpted rear haunches tapering slightly to Kamm tail!
  let baseW = 0.86;
  if (z > 1.35) {
    // Smooth aerodynamic nose taper
    const nt = (z - 1.35) / (2.02 - 1.35);
    baseW = 0.86 - 0.24 * Math.pow(Math.max(0, nt), 1.85);
  } else if (z < -1.35) {
    const rt = (-1.35 - z) / (1.78 - 1.35);
    baseW = 0.88 - 0.08 * Math.pow(Math.max(0, rt), 1.6);
  }

  // Sweeping organic Gr.4 fender flare bulges (blended seamlessly into the body!)
  const frontFlare = 0.16 * bell(z, 1.09, 0.56);
  const rearFlare = 0.21 * bell(z, -1.09, 0.64);
  const maxW = baseW + frontFlare + rearFlare;

  // 2. Top-deck centerline height profile (Bertone iconic razor wedge + ducktail kick!)
  let topY;
  if (z >= 0.72) {
    // Low sleek wedge nose sloping smoothly from cowl (y=0.80) down to razor nose tip (y=0.36)!
    const t = (z - 0.72) / (2.02 - 0.72);
    topY = 0.80 - 0.36 * Math.pow(t, 1.15) - 0.08 * Math.pow(t, 4.0);
  } else if (z >= -0.45) {
    // Beltline rising subtly from cowl (0.80) toward rear haunches (0.88)
    const t = (0.72 - z) / (0.72 + 0.45);
    topY = 0.80 + 0.08 * smoothstep(0, 1, t);
  } else {
    // Rear engine deck + rising integral ducktail spoiler at z = -1.78!
    const t = (-0.45 - z) / (1.78 - 0.45);
    topY = 0.88 + 0.06 * smoothstep(0, 0.7, t) + 0.08 * Math.pow(Math.max(0, (t - 0.65) / 0.35), 2.0);
  }

  // Slight organic dome crown across hood & rear haunches, with subtle concave cockpit/engine bay
  let crown = 0.045 * Math.cos(Math.min(1, a / 0.52) * Math.PI * 0.5);
  if (z > -0.35 && z < 0.65 && a < 0.42) {
    // Cockpit tub dip so cabin interior sits deep inside the wedge!
    const dip = (1 - Math.pow(a / 0.42, 2)) * bell(z, 0.12, 0.56);
    crown -= 0.14 * dip;
  }
  if (z < -0.55 && z > -1.58 && a < 0.36) {
    // Recessed Dino V6 engine bay trough between the wide rear haunches!
    const eDip = (1 - Math.pow(a / 0.36, 2)) * bell(z, -1.06, 0.52);
    crown -= 0.08 * eDip;
  }

  // Fender arch crest lifts shoulder slightly right over front & rear wheels
  const archCrest = (0.085 * bell(z, 1.09, 0.46) + 0.075 * bell(z, -1.09, 0.50)) * Math.sin(Math.min(1, a / 0.55) * Math.PI);

  // 3. Bottom sill height with smooth semicircular wheel arch cutouts at z = +1.09 and z = -1.09!
  let botY = 0.25;
  if (z > 1.65) {
    // Nose chin sweeps smoothly up toward tip
    const nt = (z - 1.65) / (2.02 - 1.65);
    botY = 0.25 + 0.11 * Math.pow(nt, 1.8);
  } else if (z < -1.52) {
    // Rear diffuser taper
    const rt = (-1.52 - z) / (1.78 - 1.52);
    botY = 0.25 + 0.09 * Math.pow(rt, 1.5);
  }

  // Semicircular wheel-arch cutout lifting the lower edge cleanly over the tires!
  let archCut = 0;
  for (const [wz, ar] of [[1.09, 0.435], [-1.09, 0.455]]) {
    const dz = Math.abs(z - wz);
    if (dz < ar) {
      const h = Math.sqrt(Math.max(0, ar * ar - dz * dz));
      archCut = Math.max(archCut, (0.38 + h * 0.92) - botY);
    }
  }
  const lowerEdgeY = botY + archCut * smoothstep(0.62, 0.95, a);

  // 4. Cross-section curve (smooth rounded shoulder + subtle tumblehome + tucked lower sill)
  let x, y;
  if (a <= 0.48) {
    // Upper deck from centerline (a=0) to rounded shoulder (a=0.48)
    const u = a / 0.48;
    const shoulderW = maxW * 0.93;
    x = side * shoulderW * Math.sin(u * Math.PI * 0.5);
    y = topY + crown + archCrest - 0.055 * Math.pow(u, 2.4);
  } else {
    // Curved body flank from shoulder (a=0.48) around bulging mid-flank to tucked lower sill (a=1.0)
    const v = (a - 0.48) / 0.52; // 0 = shoulder, 0.5 = widest flank belly, 1 = bottom sill
    const belly = Math.sin(v * Math.PI);
    const tuck = Math.pow(v, 2.2) * 0.09;
    x = side * (maxW * (0.93 + 0.09 * belly) - tuck);
    const shY = topY + archCrest - 0.055;
    y = shY * (1 - v) + lowerEdgeY * v + 0.03 * belly;
  }

  return [x, y, z];
}

export function createStratosRallyCar(THREE, options = {}) {
  const quality = options.quality || 'mobile';
  const isLod1 = quality === 'lod1';
  const isUltra = quality === 'ultra';
  const livKey = resolveLiveryKey(options.livery);
  const liv = STRATOS_LIVERIES[livKey];

  const root = new THREE.Group();
  root.name = 'StratosHF_Gr4_Root';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body_dyn';
  bodyGroup.userData.noMerge = true;
  bodyGroup.userData.animated = true;
  root.add(bodyGroup);

  const dynamicDisposables = { texs: [], mats: [] };

  function makeTube(pts, radius, mat, tSegs = 18, rSegs = 8) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal', 0.25);
    const ts = isUltra ? tSegs : Math.max(6, Math.round(tSegs * (isLod1 ? 0.35 : 0.55)));
    const rs = isUltra ? rSegs : Math.max(5, Math.round(rSegs * 0.65));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, ts, radius, rs, false), mat);
    m.castShadow = false;
    return m;
  }

  // ==================== MATERIALS ====================
  const matStd = (opts) => new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.14, ...opts });

  const bodyWrapTex = createBodyWrapLiveryTex(THREE, livKey, quality);
  const carbonTex = createCarbonTex(THREE, 4, 4);
  const hlensTex = createHeadlightLensTex(THREE, quality);
  const radTex = createRadiatorTex(THREE);
  const alcTex = createAlcantaraTex(THREE);
  const plateTex = createPlateTex(THREE, livKey);
  const visorTex = createVisorBannerTex(THREE, livKey);
  const sidewallTex = createTireSidewallTex(THREE);
  const haldaTex = createHaldaTex(THREE);

  const bodyWrapMat = matStd({ color: 0xffffff, map: bodyWrapTex, roughness: 0.20, metalness: 0.16 });
  const paintBaseMat = matStd({ color: liv.base, roughness: 0.20, metalness: 0.16 });
  const accent1Mat = matStd({ color: liv.accent1, roughness: 0.22, metalness: 0.14 });
  const accent2Mat = matStd({ color: liv.accent2, roughness: 0.22, metalness: 0.14 });
  const carbonMat = matStd({ color: 0xffffff, map: carbonTex, roughness: 0.34, metalness: 0.36 });
  const darkTrimMat = matStd({ color: 0x16181e, roughness: 0.50, metalness: 0.22 });
  const louverMat = matStd({ color: 0x111318, roughness: 0.45, metalness: 0.28 });
  const rubberMat = matStd({ color: 0x14151a, roughness: 0.88, metalness: 0.04 });
  const tireMat = matStd({ color: 0x18191e, roughness: 0.86, metalness: 0.04 });
  const sidewallMat = matStd({ color: 0xffffff, map: sidewallTex, roughness: 0.84, metalness: 0.04 });
  const wheelGoldMat = matStd({ color: liv.wheelColor, roughness: 0.20, metalness: 0.78 });
  const chromeMat = matStd({ color: 0xecf2f8, roughness: 0.10, metalness: 0.95 });
  const steelMat = matStd({ color: 0x8b95a5, roughness: 0.36, metalness: 0.82 });
  const exhaustTipMat = matStd({ color: 0xcbd5e1, roughness: 0.16, metalness: 0.90 });
  const exhaustBlueMat = matStd({ color: 0x4b6bfb, roughness: 0.20, metalness: 0.92 });
  const alcantaraMat = matStd({ color: 0xffffff, map: alcTex, roughness: 0.86, metalness: 0.04 });
  const haldaMat = matStd({ color: 0xffffff, map: haldaTex, roughness: 0.38, metalness: 0.20 });
  const seatMat = matStd({ color: liv.seatColor, roughness: 0.72, metalness: 0.06 });
  const cageMat = matStd({ color: liv.cageColor, roughness: 0.26, metalness: 0.35 });
  const dinoRedMat = matStd({ color: 0xe11d26, roughness: 0.26, metalness: 0.32 });
  const wireYellowMat = matStd({ color: 0xfacc15, roughness: 0.40, metalness: 0.12 });
  const radMat = matStd({ color: 0xffffff, map: radTex, roughness: 0.40, metalness: 0.65 });
  const plateMat = matStd({ color: 0xffffff, map: plateTex, roughness: 0.36, metalness: 0.18 });
  const visorMat = matStd({ color: 0xffffff, map: visorTex, roughness: 0.30, metalness: 0.08, side: THREE.DoubleSide });
  const springMat = matStd({ color: 0xffd000, roughness: 0.26, metalness: 0.45 });
  const yellowAccentMat = matStd({ color: 0xffd000, roughness: 0.28, metalness: 0.25 });
  const caliperMat = matStd({ color: 0xe61e26, roughness: 0.24, metalness: 0.42 });
  caliperMat.userData.preserveRef = true;

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x142b42, roughness: 0.05, metalness: 0.32,
    transparent: true, opacity: 0.32, side: THREE.DoubleSide,
  });
  glassMat.userData.preserveRef = true;

  const headLampMatL = matStd({
    color: 0xffffff, map: hlensTex,
    emissive: new THREE.Color(0xfff1c4), emissiveIntensity: 1.5,
    roughness: 0.08, metalness: 0.12,
  });
  headLampMatL.userData.preserveRef = true;
  const headLampMatR = matStd({
    color: 0xffffff, map: hlensTex,
    emissive: new THREE.Color(0xfff1c4), emissiveIntensity: 1.5,
    roughness: 0.08, metalness: 0.12,
  });
  headLampMatR.userData.preserveRef = true;
  const brakeLensMat = matStd({
    color: 0xd91818, emissive: new THREE.Color(0xff2218), emissiveIntensity: 0.55,
    roughness: 0.14, metalness: 0.12,
  });
  brakeLensMat.userData.preserveRef = true;
  const amberLensMat = matStd({
    color: 0xf59e0b, emissive: new THREE.Color(0xff9900), emissiveIntensity: 0.48,
    roughness: 0.16, metalness: 0.12,
  });
  amberLensMat.userData.preserveRef = true;
  const frontRotorMat = matStd({ color: 0xa2aab6, emissive: new THREE.Color(0xff3b08), emissiveIntensity: 0.0, roughness: 0.28, metalness: 0.86 });
  frontRotorMat.userData.preserveRef = true;
  const rearRotorMat = matStd({ color: 0xa2aab6, emissive: new THREE.Color(0xff3b08), emissiveIntensity: 0.0, roughness: 0.28, metalness: 0.86 });
  rearRotorMat.userData.preserveRef = true;

  const addMesh = (geo, mat, parent = bodyGroup, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // =========================================================================
  // 1. TRUE ORGANIC LOFTED BERTONE WEDGE MONOCOQUE (ZERO BOXY PRIMITIVES!)
  // =========================================================================
  const zMin = -1.78, zMax = 2.02;
  const nZ = isUltra ? 64 : (isLod1 ? 24 : 40);
  const nS = isUltra ? 40 : (isLod1 ? 16 : 26);

  const pos = [], uvs = [], idx = [];
  for (let iz = 0; iz <= nZ; iz++) {
    const v = iz / nZ; // 0 = rear (-1.78), 1 = nose (+2.02)
    const z = zMin + (zMax - zMin) * v;
    for (let is = 0; is <= nS; is++) {
      const u = is / nS; // 0 = left sill, 0.5 = top center, 1 = right sill
      const s = u * 2 - 1;
      const p = evalStratosHullPoint(z, s);
      pos.push(p[0], p[1], p[2]);
      uvs.push(u, v);
    }
  }
  for (let iz = 0; iz < nZ; iz++) {
    for (let is = 0; is < nS; is++) {
      const a = iz * (nS + 1) + is;
      const b = a + 1;
      const c = (iz + 1) * (nS + 1) + is;
      const d = c + 1;
      // Outward normals!
      idx.push(a, c, d, a, d, b);
    }
  }
  // Close front nose cap & rear Kamm tail cap smoothly
  const frontCenterIdx = pos.length / 3;
  pos.push(0, 0.37, zMax + 0.02); uvs.push(0.5, 1.0);
  for (let is = 0; is < nS; is++) {
    const a = nZ * (nS + 1) + is;
    idx.push(a, frontCenterIdx, a + 1);
  }
  const rearCenterIdx = pos.length / 3;
  pos.push(0, 0.64, zMin); uvs.push(0.5, 0.0);
  for (let is = 0; is < nS; is++) {
    const a = is;
    idx.push(a, a + 1, rearCenterIdx);
  }

  const hullGeo = new THREE.BufferGeometry();
  hullGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hullGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  hullGeo.setIndex(idx);
  hullGeo.computeVertexNormals();
  addMesh(hullGeo, bodyWrapMat, bodyGroup, true);

  // Dark inner chassis floor + wheel-well tubs (so arches look deep & solid!)
  const underPan = addMesh(new THREE.BoxGeometry(1.54, 0.07, 3.26), darkTrimMat, bodyGroup, false);
  underPan.position.set(0, 0.25, 0.04);

  // Smooth Curved Bolted Rubber Fender Flare Trim Lips hugging each organic arch!
  for (const [wz, ar, xBase] of [[1.09, 0.445, 0.99], [-1.09, 0.465, 1.06]]) {
    for (const side of [-1, 1]) {
      const archPts = [];
      const steps = isUltra ? 20 : 12;
      for (let k = 0; k <= steps; k++) {
        const ang = -0.06 + (k / steps) * (Math.PI + 0.12);
        archPts.push([
          side * (xBase - 0.04 * Math.pow(Math.cos(ang), 2)),
          0.37 + Math.sin(ang) * ar,
          wz + Math.cos(ang) * ar,
        ]);
      }
      bodyGroup.add(makeTube(archPts, 0.024, rubberMat, steps, 8));

      // Dark wheel well liner drum inside the arch
      const linerGeo = new THREE.CylinderGeometry(ar - 0.055, ar - 0.055, 0.28, isUltra ? 20 : 10, 1, true, 0, Math.PI);
      linerGeo.rotateZ(Math.PI * 0.5);
      const liner = addMesh(linerGeo, rubberMat, bodyGroup, false);
      liner.position.set(side * (xBase - 0.24), 0.37, wz);

      // 8 Sleek Chrome Rivets tracing the organic arch lip!
      if (!isLod1) {
        for (let r = 0; r < 8; r++) {
          const ang = 0.20 + (r / 7) * (Math.PI - 0.40);
          const riv = addMesh(new THREE.SphereGeometry(0.010, 6, 6), chromeMat, bodyGroup, false);
          riv.position.set(
            side * (xBase + 0.012 - 0.03 * Math.pow(Math.cos(ang), 2)),
            0.37 + Math.sin(ang) * (ar + 0.012),
            wz + Math.cos(ang) * (ar + 0.012)
          );
        }
      }
    }
  }

  // =========================================================================
  // 2. TRUE TEARDROP "HELICOPTER" CANOPY, CURVED DOME ROOF & FLYING BUTTRESSES!
  //    (Low, sleek 1.28m rally coupe stance — ZERO boxy cabin!)
  // =========================================================================
  // Curved Dome Roof (smoothly crowned oval roof panel tapering toward the rear!)
  {
    const rU = isUltra ? 18 : 10, rV = isUltra ? 14 : 8;
    const rPos = [], rUv = [], rIdx = [];
    for (let j = 0; j <= rV; j++) {
      const vt = j / rV; // 0 = rear roof edge (z=-0.52), 1 = front header (z=+0.34)
      const z = -0.52 + (0.34 + 0.52) * vt;
      const halfW = 0.58 - 0.06 * Math.pow(vt, 1.5);
      const archY = 1.265 + 0.035 * Math.sin(vt * Math.PI);
      for (let i = 0; i <= rU; i++) {
        const ut = i / rU;
        const s = ut * 2 - 1;
        const x = s * halfW;
        const y = archY - 0.042 * (s * s);
        rPos.push(x, y, z);
        rUv.push(ut, vt);
      }
    }
    for (let j = 0; j < rV; j++) {
      for (let i = 0; i < rU; i++) {
        const a = j * (rU + 1) + i;
        const b = a + 1;
        const c = (j + 1) * (rU + 1) + i;
        const d = c + 1;
        rIdx.push(a, c, d, a, d, b);
      }
    }
    const roofGeo = new THREE.BufferGeometry();
    roofGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    roofGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
    roofGeo.setIndex(rIdx);
    roofGeo.computeVertexNormals();
    addMesh(roofGeo, paintBaseMat, bodyGroup, true);

    // Subtle Alitalia roof center stripes following the dome curve
    const stripePtsG = [[-0.08, 1.275, -0.48], [-0.08, 1.304, -0.09], [-0.08, 1.272, 0.30]];
    const stripePtsG2 = [[0.08, 1.275, -0.48], [0.08, 1.304, -0.09], [0.08, 1.272, 0.30]];
    const stripePtsR = [[0.0, 1.278, -0.48], [0.0, 1.308, -0.09], [0.0, 1.275, 0.30]];
    bodyGroup.add(makeTube(stripePtsG, 0.028, accent1Mat, 12, 6));
    bodyGroup.add(makeTube(stripePtsG2, 0.028, accent1Mat, 12, 6));
    bodyGroup.add(makeTube(stripePtsR, 0.024, accent2Mat, 12, 6));
  }

  // Smooth Curved Teardrop Roof Air Scoop (Lathe/Capsule organic dome, not a box!)
  const roofScoop = addMesh(new THREE.CapsuleGeometry(0.055, 0.18, 6, 14), paintBaseMat, bodyGroup, true);
  roofScoop.rotation.x = Math.PI * 0.5;
  roofScoop.scale.set(2.2, 1.0, 0.78);
  roofScoop.position.set(0, 1.315, 0.04);
  const scoopMouth = addMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 14), darkTrimMat, bodyGroup, false);
  scoopMouth.rotation.x = Math.PI * 0.5;
  scoopMouth.scale.set(2.6, 1.0, 0.85);
  scoopMouth.position.set(0, 1.318, 0.18);

  // Sweeping Curved Stratos Roof-Edge Aero Wing (follows roof contour!)
  const wingCurve = [[-0.60, 1.25, -0.52], [-0.30, 1.31, -0.55], [0, 1.325, -0.56], [0.30, 1.31, -0.55], [0.60, 1.25, -0.52]];
  bodyGroup.add(makeTube(wingCurve, 0.038, carbonMat, 16, 8));

  // TRUE 180-DEGREE WRAP-AROUND "HELICOPTER" CANOPY WINDSHIELD!
  function createHelicopterCanopyGeo(vMin, vMax, angSpan, outOffset = 0.0, segU = 32, segV = 8) {
    const uN = isUltra ? segU : Math.max(10, Math.round(segU * (isLod1 ? 0.4 : 0.65)));
    const vN = isUltra ? segV : Math.max(2, Math.round(segV * 0.5));
    const cPos = [], cUv = [], cIdx = [];
    for (let j = 0; j <= vN; j++) {
      const vt = j / vN;
      const v = vMin + (vMax - vMin) * vt;
      // Smooth curved raked windshield from cowl (y=0.79) up to curved roof dome (y=1.265)!
      const y = 0.79 + (1.265 - 0.79) * v + 0.025 * Math.sin(v * Math.PI);
      const rx = 0.76 + (0.55 - 0.76) * Math.pow(v, 0.9) + outOffset;
      const zBase = 0.34 + (0.14 - 0.34) * v;
      const rz = 0.52 + (0.21 - 0.52) * Math.pow(v, 0.95) + outOffset;
      for (let i = 0; i <= uN; i++) {
        const ut = i / uN;
        const ang = (ut - 0.5) * angSpan;
        cPos.push(Math.sin(ang) * rx, y, zBase + Math.cos(ang) * rz);
        cUv.push(ut, vt);
      }
    }
    for (let j = 0; j < vN; j++) {
      for (let i = 0; i < uN; i++) {
        const a = j * (uN + 1) + i;
        const b = a + 1;
        const c = (j + 1) * (uN + 1) + i;
        const d = c + 1;
        cIdx.push(a, b, d, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
    g.setIndex(cIdx);
    g.computeVertexNormals();
    return g;
  }

  addMesh(createHelicopterCanopyGeo(0.0, 1.0, Math.PI * 0.96, 0.0, 34, 8), glassMat, bodyGroup, false);
  const visorArc = addMesh(createHelicopterCanopyGeo(0.81, 1.0, Math.PI * 0.78, 0.008, 26, 2), visorMat, bodyGroup, false);

  // Curved rubber cowl gasket & slender raked A-pillars hugging the helicopter glass
  bodyGroup.add(makeTube(
    [[-0.75, 0.79, 0.38], [-0.48, 0.80, 0.72], [0, 0.80, 0.86], [0.48, 0.80, 0.72], [0.75, 0.79, 0.38]],
    0.024, rubberMat, 20, 8
  ));

  // SCULPTED AERODYNAMIC FLYING BUTTRESSES (C-pillars sweeping seamlessly from dome roof to rear haunches!)
  for (const side of [-1, 1]) {
    // Slender curved A-pillar
    bodyGroup.add(makeTube(
      [[side * 0.75, 0.79, 0.36], [side * 0.67, 1.04, 0.24], [side * 0.56, 1.255, 0.16]],
      0.026, darkTrimMat, 14, 8
    ));

    // Curved side door window glass
    const sideGlass = addMesh(new THREE.PlaneGeometry(0.66, 0.38), glassMat, bodyGroup, false);
    sideGlass.position.set(side * 0.66, 1.05, -0.08);
    sideGlass.rotation.y = side * Math.PI * 0.5;
    sideGlass.rotation.x = side * 0.18;

    // Lofted Aerodynamic Flying Buttress (smooth curved sail tapering from roof down to tail!)
    const bSeg = isUltra ? 16 : 8;
    const bPos = [], bIdx = [];
    for (let j = 0; j <= bSeg; j++) {
      const t = j / bSeg; // 0 = roof edge (z=-0.42), 1 = rear ducktail (z=-1.68)
      const z = -0.42 - t * 1.26;
      const topY = 1.255 - 0.31 * Math.pow(t, 0.88);
      const botY = 0.87 + 0.06 * t;
      const xIn = side * (0.50 + 0.08 * t);
      const xOutTop = side * (0.60 + 0.16 * t);
      const xOutBot = side * (0.80 + 0.08 * Math.sin(t * Math.PI));
      const ring = [
        [xIn, botY, z],
        [xIn, topY, z],
        [xOutTop, topY - 0.015, z],
        [xOutBot, botY, z],
      ];
      for (const p of ring) bPos.push(p[0], p[1], p[2]);
    }
    for (let j = 0; j < bSeg; j++) {
      for (let k = 0; k < 4; k++) {
        const kn = (k + 1) % 4;
        const a = j * 4 + k, b = j * 4 + kn;
        const c = (j + 1) * 4 + k, d = (j + 1) * 4 + kn;
        if (side > 0) bIdx.push(a, b, d, a, d, c);
        else bIdx.push(a, d, b, a, c, d);
      }
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    bGeo.setIndex(bIdx);
    bGeo.computeVertexNormals();
    addMesh(bGeo, paintBaseMat, bodyGroup, true);

    // Sweeping Alitalia racing stripe flowing down the curved buttress!
    bodyGroup.add(makeTube(
      [[side * 0.65, 1.18, -0.52], [side * 0.72, 1.07, -1.02], [side * 0.79, 0.96, -1.56]],
      0.024, accent1Mat, 12, 6
    ));
    bodyGroup.add(makeTube(
      [[side * 0.68, 1.13, -0.52], [side * 0.75, 1.02, -1.02], [side * 0.81, 0.92, -1.56]],
      0.014, accent2Mat, 12, 6
    ));

    // Aerodynamic Bullet Vitaloni Door Mirror (smooth Lathe teardrop shell!)
    const mirProf = [
      new THREE.Vector2(0.0, 0.08),
      new THREE.Vector2(0.036, 0.04),
      new THREE.Vector2(0.048, -0.02),
      new THREE.Vector2(0.046, -0.06),
    ];
    const mirGeo = new THREE.LatheGeometry(mirProf, 14);
    mirGeo.rotateX(Math.PI * 0.5);
    const mir = addMesh(mirGeo, accent2Mat, bodyGroup, true);
    mir.position.set(side * 0.84, 0.89, 0.36);
    const mirStem = addMesh(new THREE.CylinderGeometry(0.012, 0.018, 0.07, 8), darkTrimMat, bodyGroup, false);
    mirStem.position.set(side * 0.79, 0.84, 0.36);
    mirStem.rotation.z = -side * 0.55;

    // Sculpted Side Dino V6 Air Intake Duct (tapered teardrop vent!)
    const duct = addMesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 12), carbonMat, bodyGroup, true);
    duct.rotation.x = Math.PI * 0.5;
    duct.scale.set(0.85, 1.4, 1.6);
    duct.position.set(side * 0.91, 0.66, -0.52);
  }

  // =========================================================================
  // 3. STREAMLINED 4-LAMP CARELLO NOSE POD, RAZOR SPLITTER & RADIATOR INTAKE
  // =========================================================================
  // Sculpted Low-Profile Carbon Front Lip Splitter following the curved nose!
  bodyGroup.add(makeTube(
    [[-0.86, 0.25, 1.56], [-0.66, 0.24, 1.92], [0, 0.235, 2.08], [0.66, 0.24, 1.92], [0.86, 0.25, 1.56]],
    0.032, carbonMat, 22, 8
  ));
  bodyGroup.add(makeTube(
    [[-0.86, 0.24, 1.57], [-0.66, 0.23, 1.94], [0, 0.225, 2.10], [0.66, 0.23, 1.94], [0.86, 0.24, 1.57]],
    0.012, yellowAccentMat, 22, 6
  ));

  // Recessed Front Radiator Grille opening nestled cleanly under the razor nose!
  const radCore = addMesh(new THREE.PlaneGeometry(0.86, 0.095), radMat, bodyGroup, false);
  radCore.position.set(0, 0.295, 2.02);
  radCore.rotation.x = 0.18;
  const towHook = addMesh(new THREE.TorusGeometry(0.054, 0.015, 8, 16), accent2Mat, bodyGroup, false);
  towHook.position.set(0.42, 0.25, 2.08);
  towHook.rotation.x = Math.PI * 0.5;

  // Sleek Streamlined 4-Lamp Carello Rally Pod (Teardrop Lathe shells flowing out of the wedge nose!)
  const podProfile = [
    new THREE.Vector2(0.00, -0.22),
    new THREE.Vector2(0.068, -0.14),
    new THREE.Vector2(0.118, -0.02),
    new THREE.Vector2(0.130, 0.08),
    new THREE.Vector2(0.125, 0.12),
  ];
  const podShellGeo = new THREE.LatheGeometry(podProfile, isUltra ? 24 : 12);
  podShellGeo.rotateX(Math.PI * 0.5);

  // Curved carbon eyebrow cowl uniting the 4 teardrop lamp pods!
  bodyGroup.add(makeTube(
    [[-0.46, 0.58, 1.68], [-0.22, 0.61, 1.76], [0, 0.62, 1.78], [0.22, 0.61, 1.76], [0.46, 0.58, 1.68]],
    0.068, carbonMat, 16, 10
  ));

  const lampXPositions = [-0.39, -0.132, 0.132, 0.39];
  for (let i = 0; i < 4; i++) {
    const lx = lampXPositions[i];
    const lz = 1.76 - Math.abs(lx) * 0.16; // Curved arc following the aerodynamic nose!
    const ly = 0.635 - Math.abs(lx) * 0.05;
    const matL = i < 2 ? headLampMatL : headLampMatR;

    const shell = addMesh(podShellGeo, darkTrimMat, bodyGroup, true);
    shell.position.set(lx, ly, lz);
    const rim = addMesh(new THREE.TorusGeometry(0.124, 0.015, 10, isUltra ? 24 : 14), chromeMat, bodyGroup, false);
    rim.position.set(lx, ly, lz + 0.118);
    const lens = addMesh(new THREE.CircleGeometry(0.116, isUltra ? 24 : 12), matL, bodyGroup, false);
    lens.position.set(lx, ly, lz + 0.122);
  }

  // Sport Hood Pins near front clamshell corners
  const hoodPinRings = [];
  if (!isLod1) {
    for (const sx of [-0.54, 0.54]) {
      const pinBase = addMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.008, 10), chromeMat, bodyGroup, false);
      pinBase.position.set(sx, 0.555, 1.62); pinBase.rotation.x = 0.28;
      const ring = addMesh(new THREE.TorusGeometry(0.018, 0.004, 6, 12), chromeMat, bodyGroup, false);
      ring.position.set(sx, 0.566, 1.62); ring.rotation.x = 0.45;
      hoodPinRings.push(ring);
    }
  }

  // =========================================================================
  // 4. EXPOSED FERRARI DINO V6, CURVED LOUVERS, KAMM TAIL & FERRARI TAILLIGHTS
  // =========================================================================
  if (!isLod1) {
    const block = addMesh(new THREE.BoxGeometry(0.68, 0.14, 0.48), steelMat, bodyGroup, false);
    block.position.set(0, 0.82, -1.02);
    for (const zOff of [-0.88, -1.16]) {
      const camCover = addMesh(new THREE.CapsuleGeometry(0.055, 0.56, 6, 10), dinoRedMat, bodyGroup, false);
      camCover.rotation.z = Math.PI * 0.5;
      camCover.position.set(0, 0.90, zOff);
    }
    for (let i = 0; i < 3; i++) {
      const tx = -0.17 + i * 0.17;
      for (const dz of [-0.048, 0.048]) {
        const stack = addMesh(new THREE.CylinderGeometry(0.032, 0.022, 0.10, 12), wheelGoldMat, bodyGroup, false);
        stack.position.set(tx, 0.93, -1.02 + dz);
      }
      bodyGroup.add(makeTube([[-0.34, 0.88, -1.02], [tx * 0.5, 0.95, -0.94], [tx, 0.92, -0.88]], 0.005, wireYellowMat, 8, 5));
    }
  }

  // 7 Sleek Engine Deck Louvers nestled cleanly between the flying buttresses
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const louver = addMesh(new THREE.BoxGeometry(0.96, 0.020, 0.115), carbonMat, bodyGroup, true);
    louver.position.set(0, 1.18 - t * 0.25, -0.56 - t * 0.96);
    louver.rotation.x = 0.36;
  }

  // Curved Red Ducktail Lip along the integral sculpted rear spoiler edge!
  bodyGroup.add(makeTube(
    [[-0.78, 0.99, -1.75], [-0.40, 1.03, -1.79], [0, 1.04, -1.80], [0.40, 1.03, -1.79], [0.78, 0.99, -1.75]],
    0.020, accent2Mat, 16, 8
  ));

  // Recessed Kamm Tail Black Fascia + Cooling Mesh + Twin Round Ferrari Taillights + TO M54000 Plate!
  const rearFascia = addMesh(new THREE.BoxGeometry(1.52, 0.32, 0.06), carbonMat, bodyGroup, true);
  rearFascia.position.set(0, 0.68, -1.79);
  const rearMesh = addMesh(new THREE.PlaneGeometry(0.76, 0.18), radMat, bodyGroup, false);
  rearMesh.position.set(0, 0.69, -1.825); rearMesh.rotation.y = Math.PI;

  for (const side of [-1, 1]) {
    const bezel = addMesh(new THREE.TorusGeometry(0.115, 0.018, 10, 24), chromeMat, bodyGroup, false);
    bezel.position.set(side * 0.56, 0.69, -1.828);
    const outerRing = addMesh(new THREE.CylinderGeometry(0.108, 0.108, 0.034, 22), brakeLensMat, bodyGroup, false);
    outerRing.rotation.x = Math.PI * 0.5; outerRing.position.set(side * 0.56, 0.69, -1.818);
    const innerAmber = addMesh(new THREE.CylinderGeometry(0.054, 0.054, 0.044, 18), amberLensMat, bodyGroup, false);
    innerAmber.rotation.x = Math.PI * 0.5; innerAmber.position.set(side * 0.56, 0.69, -1.824);
  }

  const rearPlate = addMesh(new THREE.PlaneGeometry(0.42, 0.115), plateMat, bodyGroup, false);
  rearPlate.position.set(0, 0.45, -1.805); rearPlate.rotation.y = Math.PI;

  // Sleek Carbon Rear Diffuser + Twin Heat-Blued Titanium Exhaust Tips!
  const diffPlate = addMesh(new THREE.BoxGeometry(1.36, 0.04, 0.24), carbonMat, bodyGroup, false);
  diffPlate.position.set(0, 0.27, -1.75); diffPlate.rotation.x = 0.22;
  for (const fx of [-0.54, -0.32, 0.32, 0.54]) {
    const fin = addMesh(new THREE.BoxGeometry(0.020, 0.11, 0.18), carbonMat, bodyGroup, false);
    fin.position.set(fx, 0.27, -1.79);
  }

  const exhaustTips = [];
  for (const sx of [-0.105, 0.105]) {
    const tip = addMesh(new THREE.CylinderGeometry(0.048, 0.044, 0.26, 16), exhaustTipMat, bodyGroup, false);
    tip.rotation.x = Math.PI * 0.5; tip.position.set(sx, 0.25, -1.86);
    const blueRing = addMesh(new THREE.CylinderGeometry(0.050, 0.050, 0.070, 16), exhaustBlueMat, bodyGroup, false);
    blueRing.rotation.x = Math.PI * 0.5; blueRing.position.set(sx, 0.25, -1.955);
    const bore = addMesh(new THREE.CylinderGeometry(0.036, 0.036, 0.030, 14), louverMat, bodyGroup, false);
    bore.rotation.x = Math.PI * 0.5; bore.position.set(sx, 0.25, -1.985);
    exhaustTips.push(tip);
  }

  // Red Rally Mudflaps tucked behind rear & front arches
  for (const [zFlap, xFlap, wFlap] of [[-1.56, 0.90, 0.34], [0.60, 0.84, 0.24]]) {
    for (const side of [-1, 1]) {
      const flap = addMesh(new THREE.BoxGeometry(wFlap, 0.24, 0.016), accent2Mat, bodyGroup, false);
      flap.position.set(side * xFlap, 0.21, zFlap); flap.rotation.x = -0.14;
      const stripe = addMesh(new THREE.BoxGeometry(wFlap * 0.92, 0.032, 0.020), paintBaseMat, bodyGroup, false);
      stripe.position.set(side * xFlap, 0.17, zFlap); stripe.rotation.x = -0.14;
    }
  }

  // Roof Whip Antenna w/ Spring Base & Red Tip Ball
  const antennaPivot = new THREE.Group();
  antennaPivot.position.set(0.30, 1.28, -0.10);
  bodyGroup.add(antennaPivot);
  const antSpring = addMesh(new THREE.CylinderGeometry(0.018, 0.024, 0.07, 10), chromeMat, antennaPivot, false);
  antSpring.position.y = 0.035;
  const antRod = addMesh(new THREE.CylinderGeometry(0.0045, 0.010, 0.78, 8), darkTrimMat, antennaPivot, false);
  antRod.position.y = 0.43;
  const antBall = addMesh(new THREE.SphereGeometry(0.020, 10, 8), accent2Mat, antennaPivot, false);
  antBall.position.y = 0.82;

  // Single-Arm Center-Mount Stratos Windshield Wiper
  const wiperPivot = new THREE.Group();
  wiperPivot.position.set(0.0, 0.80, 0.85);
  bodyGroup.add(wiperPivot);
  const wiperArm = addMesh(new THREE.BoxGeometry(0.020, 0.52, 0.014), darkTrimMat, wiperPivot, false);
  wiperArm.position.set(-0.07, 0.21, -0.14);
  wiperArm.rotation.x = -0.62; wiperArm.rotation.z = -0.26;

  // =========================================================================
  // 5. SPORTY COCKPIT + WHITE 14-TUBE ROLL CAGE + LIVE VEGLIA 5-DIAL CLUSTER
  //    (STRICTLY ZERO PEOPLE / ZERO DRIVER HANDS / NO DUPLICATE MIRROR!)
  // =========================================================================
  const cockpitGroup = new THREE.Group();
  cockpitGroup.name = 'stratos_cockpit';
  bodyGroup.add(cockpitGroup);

  const dashBase = addMesh(new THREE.CapsuleGeometry(0.11, 1.12, 6, 12), alcantaraMat, cockpitGroup, false);
  dashBase.rotation.z = Math.PI * 0.5;
  dashBase.scale.set(1.0, 1.0, 1.5);
  dashBase.position.set(0, 0.79, 0.44);

  const binnacle = addMesh(new THREE.CapsuleGeometry(0.075, 0.36, 6, 12), alcantaraMat, cockpitGroup, false);
  binnacle.rotation.z = Math.PI * 0.5;
  binnacle.position.set(0.32, 0.90, 0.42);

  // Live 5-Dial Veglia Borletti Instrument Cluster
  const dashCanvas = document.createElement('canvas');
  dashCanvas.width = 512; dashCanvas.height = 128;
  const dashCtx = dashCanvas.getContext('2d');
  const dashTex = new THREE.CanvasTexture(dashCanvas);
  dashTex.colorSpace = THREE.SRGBColorSpace;
  dynamicDisposables.texs.push(dashTex);
  const dashMat = new THREE.MeshBasicMaterial({ map: dashTex });
  dashMat.userData.preserveRef = true;
  dynamicDisposables.mats.push(dashMat);

  const dashScreen = addMesh(new THREE.PlaneGeometry(0.44, 0.11), dashMat, cockpitGroup, false);
  dashScreen.position.set(0.32, 0.895, 0.34);
  dashScreen.rotation.y = Math.PI; dashScreen.rotation.x = 0.14;

  // Halda Tripmaster on co-driver dash
  const halda = addMesh(new THREE.BoxGeometry(0.28, 0.11, 0.14), carbonMat, cockpitGroup, false);
  halda.position.set(-0.32, 0.88, 0.44);
  const haldaFace = addMesh(new THREE.PlaneGeometry(0.24, 0.095), haldaMat, cockpitGroup, false);
  haldaFace.position.set(-0.32, 0.88, 0.368); haldaFace.rotation.y = Math.PI;

  // Deep-Dish 3-Spoke Suede Steering Wheel
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(0.32, 0.84, 0.14);
  wheelPivot.rotation.x = -0.34;
  cockpitGroup.add(wheelPivot);
  addMesh(new THREE.TorusGeometry(0.155, 0.022, 12, isUltra ? 28 : 16), rubberMat, wheelPivot, false);
  const swMarker = addMesh(new THREE.TorusGeometry(0.155, 0.025, 8, 10, 0.28), yellowAccentMat, wheelPivot, false);
  swMarker.rotation.z = Math.PI * 0.5 - 0.14;
  const swHub = addMesh(new THREE.CylinderGeometry(0.042, 0.046, 0.048, 14), darkTrimMat, wheelPivot, false);
  swHub.rotation.x = Math.PI * 0.5;
  const swHorn = addMesh(new THREE.CylinderGeometry(0.026, 0.026, 0.054, 12), accent2Mat, wheelPivot, false);
  swHorn.rotation.x = Math.PI * 0.5;
  for (const ang of [Math.PI, -Math.PI * 0.18, -Math.PI * 0.82]) {
    const sp = addMesh(new THREE.BoxGeometry(0.028, 0.125, 0.010), chromeMat, wheelPivot, false);
    sp.position.set(Math.cos(ang) * 0.075, Math.sin(ang) * 0.075, 0.014);
    sp.rotation.z = ang - Math.PI * 0.5;
  }

  // Hydraulic Handbrake & Dog-Leg Shifter
  const shifterRod = addMesh(new THREE.CylinderGeometry(0.009, 0.012, 0.24, 8), chromeMat, cockpitGroup, false);
  shifterRod.position.set(0.05, 0.60, 0.16); shifterRod.rotation.x = 0.15;
  const shiftKnob = addMesh(new THREE.SphereGeometry(0.026, 12, 10), chromeMat, cockpitGroup, false);
  shiftKnob.position.set(0.05, 0.72, 0.18);
  const hbLever = addMesh(new THREE.CylinderGeometry(0.011, 0.013, 0.28, 8), accent2Mat, cockpitGroup, false);
  hbLever.position.set(-0.05, 0.62, 0.05); hbLever.rotation.x = -0.40;

  // Sculpted Curved Racing Bucket Seats w/ 4-Point Sabelt Harnesses (ZERO people!)
  for (const sx of [-0.32, 0.32]) {
    const seatBack = addMesh(new THREE.CapsuleGeometry(0.17, 0.34, 6, 12), seatMat, cockpitGroup, false);
    seatBack.scale.set(1.2, 1.0, 0.42);
    seatBack.position.set(sx, 0.75, -0.26); seatBack.rotation.x = -0.22;
    for (const hx of [-0.09, 0.09]) {
      const strap = addMesh(new THREE.BoxGeometry(0.045, 0.42, 0.018), accent1Mat, cockpitGroup, false);
      strap.position.set(sx + hx, 0.75, -0.20); strap.rotation.x = -0.22;
    }
  }

  // Full White Tubular FIA Roll Cage (fitted cleanly inside the sleek 1.26m dome!)
  const cageTubes = [
    [[-0.54, 0.38, -0.36], [-0.54, 1.21, -0.36], [0.54, 1.21, -0.36], [0.54, 0.38, -0.36]],
    [[-0.50, 1.21, 0.16], [0.50, 1.21, 0.16]],
    [[-0.54, 1.21, -0.36], [-0.50, 1.21, 0.16]],
    [[0.54, 1.21, -0.36], [0.50, 1.21, 0.16]],
    [[-0.50, 1.21, 0.16], [-0.66, 0.80, 0.38], [-0.66, 0.38, 0.38]],
    [[0.50, 1.21, 0.16], [0.66, 0.80, 0.38], [0.66, 0.38, 0.38]],
    [[-0.50, 1.18, -0.36], [0.50, 0.42, -0.36]],
    [[0.50, 1.18, -0.36], [-0.50, 0.42, -0.36]],
    [[-0.52, 0.80, -0.36], [0.52, 0.80, -0.36]],
    [[-0.50, 1.16, -0.36], [-0.50, 0.86, -1.04]],
    [[0.50, 1.16, -0.36], [0.50, 0.86, -1.04]],
  ];
  for (const pts of cageTubes) cockpitGroup.add(makeTube(pts, 0.024, cageMat, 12, 8));

  // =========================================================================
  // 6. STAGGERED PIRELLI P7 GRAVEL TIRES + GOLDEN 5-SPOKE CAMPAGNOLO RIMS
  //    + BREMBO RED CALIPERS + 3D HELICAL YELLOW COILOVERS!
  // =========================================================================
  const wheels = [];
  const wheelMeshes = [];
  const frontPivots = [];
  const suspAssemblies = [];
  const wheelSpec = [
    { x: -0.92, z: +1.09, isFront: true,  side: -1, rad: 0.365, width: 0.26 },
    { x: +0.92, z: +1.09, isFront: true,  side: +1, rad: 0.365, width: 0.26 },
    { x: -0.98, z: -1.09, isFront: false, side: -1, rad: 0.385, width: 0.34 },
    { x: +0.98, z: -1.09, isFront: false, side: +1, rad: 0.385, width: 0.34 },
  ];

  function createCoilSpringGeo(radius, height, turns) {
    const pts = [];
    const steps = isUltra ? 48 : 24;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = t * turns * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * radius, t * height, Math.sin(a) * radius));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps, 0.013, 6, false);
  }
  const sharedSpringGeo = !isLod1 ? createCoilSpringGeo(0.044, 0.26, 6) : null;

  for (const ws of wheelSpec) {
    const suspPivot = new THREE.Group();
    suspPivot.position.set(ws.x, ws.rad, ws.z);
    suspPivot.userData.noMerge = true;
    suspPivot.userData.animated = true;
    root.add(suspPivot);

    if (!isLod1) {
      const strutGroup = new THREE.Group();
      strutGroup.position.set(-ws.side * (ws.width * 0.55 + 0.06), 0.04, 0);
      strutGroup.rotation.z = ws.side * 0.18;
      suspPivot.add(strutGroup);
      addMesh(sharedSpringGeo, springMat, strutGroup, false);
      const damper = addMesh(new THREE.CylinderGeometry(0.017, 0.017, 0.30, 8), chromeMat, strutGroup, false);
      damper.position.y = 0.13;
    }

    const steerPivot = new THREE.Group();
    suspPivot.add(steerPivot);
    if (ws.isFront) frontPivots.push(steerPivot);

    const rotorMat = ws.isFront ? frontRotorMat : rearRotorMat;
    const rotor = addMesh(new THREE.CylinderGeometry(ws.rad * 0.56, ws.rad * 0.56, 0.032, 22), rotorMat, steerPivot, false);
    rotor.rotation.z = Math.PI * 0.5; rotor.position.x = -ws.side * 0.02;
    const caliper = addMesh(new THREE.CapsuleGeometry(0.038, 0.075, 6, 10), caliperMat, steerPivot, false);
    caliper.position.set(-ws.side * 0.025, 0.04, ws.isFront ? -ws.rad * 0.44 : ws.rad * 0.44);

    const spinGroup = new THREE.Group();
    steerPivot.add(spinGroup);

    const hw = ws.width * 0.5;
    const rRim = ws.rad * 0.63;
    const tireProf = [
      new THREE.Vector2(rRim, -hw * 0.90),
      new THREE.Vector2(ws.rad * 0.85, -hw),
      new THREE.Vector2(ws.rad * 0.97, -hw * 0.88),
      new THREE.Vector2(ws.rad, -hw * 0.52),
      new THREE.Vector2(ws.rad, +hw * 0.52),
      new THREE.Vector2(ws.rad * 0.97, +hw * 0.88),
      new THREE.Vector2(ws.rad * 0.85, +hw),
      new THREE.Vector2(rRim, +hw * 0.90),
    ];
    const tireGeo = new THREE.LatheGeometry(tireProf, isUltra ? 48 : (isLod1 ? 16 : 28));
    tireGeo.rotateZ(Math.PI * 0.5);
    addMesh(tireGeo, tireMat, spinGroup, true);

    const swRing = addMesh(new THREE.RingGeometry(rRim * 0.98, ws.rad * 0.95, isUltra ? 40 : 20), sidewallMat, spinGroup, false);
    swRing.rotation.y = ws.side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    swRing.position.x = ws.side * (hw * 0.99);

    if (!isLod1) {
      const lugCount = isUltra ? 28 : 16;
      const lugGeo = new THREE.BoxGeometry(ws.width * 0.40, 0.020, 0.032);
      for (let t = 0; t < lugCount; t++) {
        const a = (t / lugCount) * Math.PI * 2;
        for (const sideL of [-1, 1]) {
          const lug = new THREE.Mesh(lugGeo, tireMat);
          lug.position.set(sideL * ws.width * 0.22, Math.cos(a) * (ws.rad + 0.004), Math.sin(a) * (ws.rad + 0.004));
          lug.rotation.x = a; lug.rotation.y = sideL * 0.24;
          spinGroup.add(lug);
        }
      }
    }

    const rimProf = [
      new THREE.Vector2(rRim * 0.96, hw * 0.92),
      new THREE.Vector2(rRim * 1.02, hw * 0.92),
      new THREE.Vector2(rRim * 1.02, -hw * 0.72),
      new THREE.Vector2(rRim * 0.88, -hw * 0.72),
      new THREE.Vector2(rRim * 0.88, hw * 0.35),
      new THREE.Vector2(rRim * 0.96, hw * 0.92),
    ];
    const rimGeo = new THREE.LatheGeometry(rimProf, isUltra ? 40 : 18);
    rimGeo.rotateZ(ws.side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5);
    addMesh(rimGeo, wheelGoldMat, spinGroup, false);

    const hub = addMesh(new THREE.CylinderGeometry(rRim * 0.30, rRim * 0.34, 0.075, 18), wheelGoldMat, spinGroup, false);
    hub.rotation.z = Math.PI * 0.5; hub.position.x = ws.side * (hw * 0.44);
    const centerCap = addMesh(new THREE.CylinderGeometry(rRim * 0.16, rRim * 0.16, 0.090, 14), chromeMat, spinGroup, false);
    centerCap.rotation.z = Math.PI * 0.5; centerCap.position.x = ws.side * (hw * 0.48);
    const capDot = addMesh(new THREE.CylinderGeometry(rRim * 0.08, rRim * 0.08, 0.096, 12), accent2Mat, spinGroup, false);
    capDot.rotation.z = Math.PI * 0.5; capDot.position.x = ws.side * (hw * 0.49);

    const spokeGeo = new THREE.CapsuleGeometry(0.044, rRim * 0.64, 4, 10);
    spokeGeo.scale(0.60, 1.0, 1.28);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      const spoke = addMesh(spokeGeo, wheelGoldMat, spinGroup, false);
      spoke.position.set(ws.side * (hw * 0.44), Math.cos(ang) * rRim * 0.48, Math.sin(ang) * rRim * 0.48);
      spoke.rotation.x = ang;
      if (!isLod1) {
        const lugNut = addMesh(new THREE.CylinderGeometry(0.011, 0.011, 0.036, 6), chromeMat, spinGroup, false);
        lugNut.rotation.z = Math.PI * 0.5;
        lugNut.position.set(ws.side * (hw * 0.54), Math.cos(ang + 0.31) * rRim * 0.22, Math.sin(ang + 0.31) * rRim * 0.22);
      }
    }

    wheels.push(spinGroup);
    wheelMeshes.push(spinGroup);
    suspAssemblies.push({ pivot: suspPivot, baseY: ws.rad, isFront: ws.isFront, side: ws.side });
  }

  // =========================================================================
  // 7. DYNAMIC ANIMATION & LIVE VEGLIA 5-DIAL INSTRUMENT API
  // =========================================================================
  let lastDashUpdate = -1, lastGear = -99, lastRpmBucket = -1, lastSpdBucket = -1, wiperTimer = 0;

  function drawVegliaCluster(rpmNorm, speedKmh, gear) {
    const w = 512, h = 128;
    dashCtx.fillStyle = '#0d0f13'; dashCtx.fillRect(0, 0, w, h);
    const tx = 86, ty = 66, tr = 52;
    dashCtx.fillStyle = '#15181f'; dashCtx.beginPath(); dashCtx.arc(tx, ty, tr, 0, Math.PI * 2); dashCtx.fill();
    dashCtx.strokeStyle = '#d4dae4'; dashCtx.lineWidth = 4; dashCtx.stroke();
    dashCtx.strokeStyle = '#ef4444'; dashCtx.lineWidth = 6; dashCtx.beginPath(); dashCtx.arc(tx, ty, tr - 7, -0.35, 0.55); dashCtx.stroke();
    const tAng = Math.PI * 0.78 + Math.min(1, Math.max(0, rpmNorm)) * Math.PI * 1.44;
    dashCtx.strokeStyle = '#ff5722'; dashCtx.lineWidth = 4; dashCtx.beginPath(); dashCtx.moveTo(tx, ty);
    dashCtx.lineTo(tx + Math.cos(tAng) * (tr - 10), ty + Math.sin(tAng) * (tr - 10)); dashCtx.stroke();
    dashCtx.fillStyle = '#e5e7eb'; dashCtx.font = 'bold 11px sans-serif'; dashCtx.textAlign = 'center';
    dashCtx.fillText('VEGLIA RPM', tx, ty + 28);

    const sx = 204, sy = 66, sr = 52;
    dashCtx.fillStyle = '#15181f'; dashCtx.beginPath(); dashCtx.arc(sx, sy, sr, 0, Math.PI * 2); dashCtx.fill();
    dashCtx.strokeStyle = '#d4dae4'; dashCtx.lineWidth = 4; dashCtx.stroke();
    const sAng = Math.PI * 0.78 + Math.min(1, Math.max(0, speedKmh / 240)) * Math.PI * 1.44;
    dashCtx.strokeStyle = '#ffffff'; dashCtx.lineWidth = 3.5; dashCtx.beginPath(); dashCtx.moveTo(sx, sy);
    dashCtx.lineTo(sx + Math.cos(sAng) * (sr - 10), sy + Math.sin(sAng) * (sr - 10)); dashCtx.stroke();
    dashCtx.fillStyle = '#facc15'; dashCtx.font = 'bold 16px monospace'; dashCtx.fillText(`${Math.round(speedKmh)}`, sx, sy + 24);
    dashCtx.fillStyle = '#9ca3af'; dashCtx.font = 'bold 10px sans-serif'; dashCtx.fillText('KM/H', sx, sy + 36);

    dashCtx.fillStyle = '#141a14'; dashCtx.fillRect(272, 22, 62, 68);
    dashCtx.strokeStyle = rpmNorm > 0.88 ? '#ef4444' : '#22c55e'; dashCtx.lineWidth = 3.5; dashCtx.strokeRect(272, 22, 62, 68);
    dashCtx.fillStyle = rpmNorm > 0.88 ? '#ff4444' : '#fde047'; dashCtx.font = '900 44px monospace';
    dashCtx.fillText(gear < 0 ? 'R' : (gear === 0 ? 'N' : String(gear)), 303, 70);

    for (const [ax, label, val] of [[384, 'OIL', 0.68], [462, 'H2O', 0.52]]) {
      dashCtx.fillStyle = '#15181f'; dashCtx.beginPath(); dashCtx.arc(ax, 66, 30, 0, Math.PI * 2); dashCtx.fill();
      dashCtx.strokeStyle = '#94a3b8'; dashCtx.lineWidth = 3; dashCtx.stroke();
      const aA = Math.PI * 0.85 + val * Math.PI * 1.3;
      dashCtx.strokeStyle = '#22c55e'; dashCtx.lineWidth = 3; dashCtx.beginPath(); dashCtx.moveTo(ax, 66);
      dashCtx.lineTo(ax + Math.cos(aA) * 20, 66 + Math.sin(aA) * 20); dashCtx.stroke();
      dashCtx.fillStyle = '#cbd5e1'; dashCtx.font = 'bold 11px sans-serif'; dashCtx.fillText(label, ax, 86);
    }
    dashTex.needsUpdate = true;
  }

  drawVegliaCluster(0.18, 0, 1);

  return {
    root,
    bodyGroup,
    wheels,
    wheelMeshes,
    exhaustTips,
    modelType: 'stratos',
    setLights(on, _highBeam = false, isNight = false) {
      const intensity = on ? (isNight ? 2.4 : 1.5) : 0.15;
      headLampMatL.emissiveIntensity = intensity;
      headLampMatR.emissiveIntensity = intensity;
    },
    setBrakes(braking) {
      brakeLensMat.emissiveIntensity = braking ? 2.6 : 0.55;
    },
    setSteer(angleRad) {
      const clamped = Math.max(-0.55, Math.min(0.55, angleRad));
      for (const fp of frontPivots) fp.rotation.y = clamped;
    },
    spinWheels(deltaRad) {
      for (const w of wheels) w.rotation.x += deltaRad;
    },
    setSuspension(pitchRad, rollRad, heaveM = 0) {
      bodyGroup.rotation.x = pitchRad;
      bodyGroup.rotation.z = rollRad;
      bodyGroup.position.y = heaveM;
      for (const s of suspAssemblies) {
        const pitchOff = (s.isFront ? -1 : 1) * pitchRad * 0.65;
        const rollOff = s.side * rollRad * 0.45;
        s.pivot.position.y = Math.max(s.baseY - 0.10, s.baseY - heaveM * 0.45 + pitchOff + rollOff);
      }
      antennaPivot.rotation.x = -pitchRad * 1.9;
      antennaPivot.rotation.z = -rollRad * 1.9;
    },
    setBrakeGlow(frontHeat, rearHeat) {
      frontRotorMat.emissiveIntensity = Math.max(0, Math.min(2.2, frontHeat * 2.2));
      rearRotorMat.emissiveIntensity = Math.max(0, Math.min(2.2, rearHeat * 2.2));
    },
    setCockpitMode(inCockpit) {
      glassMat.opacity = inCockpit ? 0.12 : 0.32;
      visorArc.visible = !inCockpit;
    },
    updateCockpit(dt, state = {}) {
      const steerNorm = state.steerNorm || 0;
      wheelPivot.rotation.z = -steerNorm * 1.65;
      const rpmNorm = state.rpmNorm ?? 0.15;
      const speedKmh = state.speedKmh ?? 0;
      const gear = state.gear ?? 1;
      const rpmBucket = Math.round(rpmNorm * 32);
      const spdBucket = Math.round(speedKmh / 2);
      lastDashUpdate += dt;
      if (lastDashUpdate > 0.08 || gear !== lastGear || rpmBucket !== lastRpmBucket || spdBucket !== lastSpdBucket) {
        lastDashUpdate = 0; lastGear = gear; lastRpmBucket = rpmBucket; lastSpdBucket = spdBucket;
        drawVegliaCluster(rpmNorm, speedKmh, gear);
      }
      if (state.isRaining) {
        wiperTimer += dt * 4.5;
        wiperPivot.rotation.z = Math.sin(wiperTimer) * 0.55;
      } else {
        wiperPivot.rotation.z *= Math.max(0, 1 - dt * 6);
      }
      for (let i = 0; i < hoodPinRings.length; i++) {
        hoodPinRings[i].rotation.x = 0.45 + Math.sin(performance.now() * 0.012 + i) * Math.min(0.35, speedKmh * 0.002);
      }
    },
    dispose() {
      root.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && !obj.material.userData?.preserveRef) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) m.dispose();
        }
      });
      for (const t of dynamicDisposables.texs) if (t && t.dispose) t.dispose();
      for (const m of dynamicDisposables.mats) if (m && m.dispose) m.dispose();
    },
  };
}
