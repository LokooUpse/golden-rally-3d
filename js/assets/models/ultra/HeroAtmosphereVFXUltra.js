/**
 * HeroAtmosphereVFXUltra.js — v9.1 Upgraded VFX 2.0 (Volumetric Turbulent Anti-Lag Flame,
 * Rim-Lit FBM Gravel Dust, Frothy Puddle Spray, Subtle Sun Shafts) & Ultra Tire Barriers / FIA Stage Fencing.
 * Zero blocky spectators, zero floating pollen dots.
 * Standalone Three.js ES module (compatible with Three r170+).
 *
 * Exports:
 *   - createSunlitDustPlumeShaderMat(THREE)        // Soft multi-layered FBM rim-lit gravel dust shader
 *   - createWaterSplashShaderMat(THREE)            // Crisp frothy puddle water splash spray shader
 *   - createDualCoreExhaustFlame(THREE)            // Volumetric turbulent plasma anti-lag jet + shock diamond + PointLight
 *   - createSunShaftsUltra(THREE, options)         // Subtle diagonal sunlit god-rays (NO floating dots)
 *   - createFIASpectatorTape(THREE, points)        // Upgraded double-tier FIA rally tape on weathered timber stakes + danger signs
 *   - createRallyTireBarrier(THREE, count)         // Upgraded 3-tier treaded motorsport tire wall with lashing straps & scuffing
 *   - createRoadsideReflectorPost(THREE)           // European white/red roadside delineator bollard
 *   - createLayeredCountrysideHorizon(THREE, opts) // Multi-layered sunlit rolling hills + warm aerial haze
 */

// ===========================================================================
// 1. VFX 2.0 — VOLUMETRIC SUNLIT FBM GRAVEL DUST SHADER (Rim-Lit Mie Scattering!)
// ===========================================================================
export function createSunlitDustPlumeShaderMat(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uSunColor: { value: new THREE.Color(0xfff1c8) },
      uDustBase: { value: new THREE.Color(0x9a7a52) },
      uDustCore: { value: new THREE.Color(0xc4a274) },
      uDustRim:  { value: new THREE.Color(0xf8e4bc) }
    },
    vertexShader: `
      attribute vec4 aPosScale;   // xyz = world pos, w = scale
      attribute vec4 aLifeRotOp;  // x = life (0..1), y = rot, z = opacity, w = seed
      varying vec2 vUv;
      varying float vLife;
      varying float vOpacity;
      varying float vSeed;
      void main() {
        vUv = uv;
        vLife = aLifeRotOp.x;
        vOpacity = aLifeRotOp.z;
        vSeed = aLifeRotOp.w;
        float c = cos(aLifeRotOp.y), s = sin(aLifeRotOp.y);
        vec2 rPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aPosScale.w;
        vec4 mvPos = modelViewMatrix * vec4(aPosScale.xyz, 1.0);
        mvPos.xy += rPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunColor;
      uniform vec3 uDustBase;
      uniform vec3 uDustCore;
      uniform vec3 uDustRim;
      varying vec2 vUv;
      varying float vLife;
      varying float vOpacity;
      varying float vSeed;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0;
        v += 0.50 * noise(p);
        v += 0.30 * noise(p * 2.15 + vec2(3.7, 1.9));
        v += 0.20 * noise(p * 4.4 + vec2(8.1, 5.2));
        return v;
      }

      void main() {
        vec2 d = vUv - 0.5;
        float dist = length(d) * 2.0;
        if (dist > 1.0) discard;

        float n = fbm(vUv * 4.0 + vec2(vSeed * 7.3, vLife * 1.6));
        float radial = smoothstep(1.0, 0.08, dist);
        float cloud = smoothstep(0.20 + vLife * 0.26, 0.76, radial * (0.60 + n * 0.68));

        // Ground-shadowed darker base -> sunlit ochre core -> golden rim-lit crest
        float topSun = smoothstep(-0.42, 0.42, d.y + 0.08);
        float edgeGlow = smoothstep(0.28, 0.88, dist) * (0.35 + 0.65 * topSun);
        vec3 col = mix(uDustBase, uDustCore, smoothstep(-0.4, 0.15, d.y) * 0.8 + n * 0.2);
        col = mix(col, uDustRim, topSun * 0.58 + n * 0.20);
        col = mix(col, uSunColor, edgeGlow * 0.45);

        float alpha = cloud * vOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

// ===========================================================================
// 2. VFX 2.0 — REALISTIC PUDDLE WATER SPLASH SPRAY SHADER
// ===========================================================================
export function createWaterSplashShaderMat(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uFoamColor: { value: new THREE.Color(0xf4f8fc) },
      uWaterTint: { value: new THREE.Color(0xadc4d8) }
    },
    vertexShader: `
      attribute vec4 aPosScale;
      attribute vec4 aLifeRotOp;
      varying vec2 vUv;
      varying float vOpacity;
      varying float vSeed;
      void main() {
        vUv = uv;
        vOpacity = aLifeRotOp.z;
        vSeed = aLifeRotOp.w;
        float c = cos(aLifeRotOp.y), s = sin(aLifeRotOp.y);
        vec2 rPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * aPosScale.w;
        vec4 mvPos = modelViewMatrix * vec4(aPosScale.xyz, 1.0);
        mvPos.xy += rPos;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uFoamColor;
      uniform vec3 uWaterTint;
      varying vec2 vUv;
      varying float vOpacity;
      varying float vSeed;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      void main() {
        vec2 d = vUv - 0.5;
        float dist = length(d) * 2.0;
        if (dist > 1.0) discard;
        float n1 = noise(vUv * 9.0 + vec2(vSeed * 11.1, vSeed * 5.7));
        float n2 = noise(vUv * 20.0 + vec2(vSeed * 3.3, 2.1));
        float spray = smoothstep(0.30, 0.78, (1.0 - dist) * (0.52 + n1 * 0.56 + n2 * 0.36));
        vec3 col = mix(uWaterTint, uFoamColor, smoothstep(0.22, 0.80, n2 + (1.0 - dist) * 0.42));
        float alpha = spray * vOpacity;
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
}

// ===========================================================================
// 3. VFX 2.0 — TURBULENT VOLUMETRIC ANTI-LAG EXHAUST JET FLAME (Custom GLSL Shader!)
//    Replaces rigid geometric cones with crossed volumetric shader cards:
//    Electric-blue Mach shock diamond at nozzle -> incandescent white-gold core ->
//    turbulent feathered fiery orange-red plasma tail + real ground PointLight!
// ===========================================================================
export function createDualCoreExhaustFlame(THREE) {
  const g = new THREE.Group();
  g.name = 'DualCoreExhaustFlameUltra';

  const flameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 2.4 },
      uIntensity: { value: 1.0 }
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      // 100% mobile mediump (fp16) safe hash — never overflows to NaN on Android GPUs!
      float hash21(vec2 p) {
        p = fract(mod(p, 289.0) * vec2(0.1031, 0.1030));
        p += dot(p, p.yx + 1.97);
        return fract((p.x + p.y) * p.x);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        // vUv.x = 0 at pipe exit -> 1 at flame tip; vUv.y = 0..1 across width (0.5 center)
        float along = vUv.x;
        float across = abs(vUv.y - 0.5) * 2.0;

        // Turbulent licking plasma distortion growing toward the tail
        float tWrap = mod(uTime, 12.0);
        float n1 = noise(vec2(along * 7.5 - tWrap * 16.0, vUv.y * 5.0 + 1.3));
        float n2 = noise(vec2(along * 14.0 - tWrap * 26.0, vUv.y * 10.0 + 4.7));
        float turb = (n1 * 0.65 + n2 * 0.35 - 0.5) * (0.28 + along * 0.72);

        // Teardrop jet envelope: tight at pipe mouth, swells slightly, then tapers into wispy flames
        float widthEnv = mix(0.42, 0.82, smoothstep(0.0, 0.22, along)) * (1.0 - smoothstep(0.28, 1.0, along));
        float radial = 1.0 - smoothstep(widthEnv * 0.22, max(0.04, widthEnv + turb * 0.45), across);

        // Smooth fade at very mouth & wispy eroded tip
        float mouthFade = smoothstep(0.0, 0.06, along);
        float tipErode = smoothstep(1.0, 0.25 + n1 * 0.38, along);
        float mask = radial * mouthFade * tipErode;
        if (mask < 0.01) discard;

        // Mach shock diamond pulses near the pipe exit (authentic WRC Group B anti-lag pop!)
        float diamond = exp(-pow((along - 0.14) / 0.08, 2.0)) * exp(-pow(across / 0.28, 2.0));
        float diamond2 = exp(-pow((along - 0.32) / 0.07, 2.0)) * exp(-pow(across / 0.22, 2.0)) * 0.55;

        // Color ramp: deep crimson-orange edge -> bright amber -> incandescent white-gold -> electric blue plasma root
        vec3 colOrange = vec3(1.0, 0.26, 0.03);
        vec3 colGold   = vec3(1.0, 0.72, 0.16);
        vec3 colWhite  = vec3(1.0, 0.96, 0.84);
        vec3 colBlue   = vec3(0.42, 0.74, 1.0);

        float coreHot = smoothstep(0.32, 0.92, mask * (1.0 - along * 0.55));
        vec3 col = mix(colOrange, colGold, smoothstep(0.10, 0.65, mask));
        col = mix(col, colWhite, coreHot * 0.85);
        // Blue-white plasma at nozzle exit & Mach shock diamond!
        float blueZone = smoothstep(0.28, 0.0, along) * smoothstep(0.55, 0.05, across);
        col = mix(col, colBlue, blueZone * 0.75);
        col += vec3(0.85, 0.92, 1.0) * (diamond + diamond2) * 0.7;

        float alpha = clamp(mask * 1.15 * uIntensity, 0.0, 1.0);
        gl_FragColor = vec4(col * (1.25 * uIntensity), alpha);
      }
    `
  });

  // Twin pipes (matching HeroRallyCarUltra exhaust spacing ±0.062)
  // 3 crossed radial shader planes per pipe (0°, 60°, 120°) -> looks 100% volumetric from ANY camera angle!
  const planeGeo = new THREE.PlaneGeometry(0.95, 0.34);
  // Orient so local +X (along = 0..1) maps to +Z (shooting straight out the rear exhaust!)
  planeGeo.translate(0.475, 0, 0);
  planeGeo.rotateY(-Math.PI / 2);

  for (const ox of [-0.062, 0.062]) {
    const pipeGroup = new THREE.Group();
    pipeGroup.position.set(ox, 0, 0.09);
    for (let k = 0; k < 3; k++) {
      const card = new THREE.Mesh(planeGeo, flameMat);
      card.rotation.z = (k * Math.PI) / 3;
      pipeGroup.add(card);
    }
    // Bright glowing nozzle halo right inside pipe mouth
    const mouthGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.052, 14),
      new THREE.MeshBasicMaterial({
        color: 0xaad8ff,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    mouthGlow.position.z = 0.025;
    pipeGroup.add(mouthGlow);
    g.add(pipeGroup);
  }

  // Real-time warm orange backfire light casting glow on the wet gravel road & rear bumper!
  const glowLight = new THREE.PointLight(0xff7218, 4.2, 5.2, 2.0);
  glowLight.position.set(0, 0.08, 0.42);
  g.add(glowLight);

  g.userData.flameMat = flameMat;
  g.userData.glowLight = glowLight;
  return g;
}

// ===========================================================================
// 4. SUBTLE VOLUMETRIC SUN SHAFTS (GOD-RAYS ONLY — ZERO FLOATING DOTS!)
// ===========================================================================
export function createSunShaftsUltra(THREE, options = {}) {
  const g = new THREE.Group();
  g.name = 'SunShaftsUltra';

  const rayCanvas = document.createElement('canvas');
  rayCanvas.width = 128; rayCanvas.height = 256;
  const ctx = rayCanvas.getContext('2d');
  const gx = ctx.createLinearGradient(0, 0, 128, 0);
  gx.addColorStop(0.0, 'rgba(255, 240, 195, 0.0)');
  gx.addColorStop(0.35, 'rgba(255, 240, 195, 0.18)');
  gx.addColorStop(0.5, 'rgba(255, 246, 210, 0.28)');
  gx.addColorStop(0.65, 'rgba(255, 240, 195, 0.18)');
  gx.addColorStop(1.0, 'rgba(255, 240, 195, 0.0)');
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, 128, 256);

  ctx.globalCompositeOperation = 'destination-in';
  const gy = ctx.createLinearGradient(0, 0, 0, 256);
  gy.addColorStop(0.0, 'rgba(0,0,0,0)');
  gy.addColorStop(0.25, 'rgba(0,0,0,1)');
  gy.addColorStop(0.75, 'rgba(0,0,0,0.85)');
  gy.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, 128, 256);

  const rayTex = new THREE.CanvasTexture(rayCanvas);
  rayTex.colorSpace = THREE.SRGBColorSpace;
  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    transparent: true,
    opacity: options.rayOpacity ?? 0.30,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide
  });

  const positions = options.rayPositions || [
    [-6, 7.5, -6, 6.5, 18],
    [3, 8.2, -16, 7.5, 20],
    [-4, 8.0, -26, 8.0, 22]
  ];
  for (const [rx, ry, rz, rw, rh] of positions) {
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(rw, rh), rayMat);
    shaft.position.set(rx, ry, rz);
    shaft.rotation.set(0.18, 0.32, -0.44);
    g.add(shaft);
  }
  return g;
}

// ===========================================================================
// 5. UPGRADED FIA STAGE FENCING (WEATHERED TIMBER STAKES + DOUBLE-TIER TAPE + RALLY DANGER BOARDS!)
// ===========================================================================
function getFIATapeTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 48;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f3ec';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#d92018';
  for (let x = -48; x < 304; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 30, 0);
    ctx.lineTo(x + 16, 48); ctx.lineTo(x - 14, 48);
    ctx.closePath();
    ctx.fill();
  }
  // Subtle glossy plastic crease highlight
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(0, 6, 256, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getDangerBoardTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f4c21c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#181a1e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 118);
  ctx.fillStyle = '#d41e18';
  ctx.fillRect(14, 14, 228, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FIA · RALLYE', 128, 33);
  ctx.fillStyle = '#16181c';
  ctx.font = '900 30px "Arial Black", sans-serif';
  ctx.fillText('NO ENTRY', 128, 86);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


let _sharedStageMats = null;
function getSharedStageMats(THREE) {
  if (_sharedStageMats) return _sharedStageMats;
  _sharedStageMats = {
    fiaTimber: new THREE.MeshStandardMaterial({ color: 0x7a5c3e, roughness: 0.88 }),
    fiaStakeTop: new THREE.MeshStandardMaterial({ color: 0xd9221a, roughness: 0.58 }),
    fiaIron: new THREE.MeshStandardMaterial({ color: 0x2c3038, metalness: 0.75, roughness: 0.42 }),
    fiaBoard: new THREE.MeshStandardMaterial({ map: getDangerBoardTexture(THREE), roughness: 0.42 }),
    tireBlack: new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.90 }),
    tireRed: new THREE.MeshStandardMaterial({ color: 0xcc241d, roughness: 0.74 }),
    tireWhite: new THREE.MeshStandardMaterial({ color: 0xeae6dc, roughness: 0.78 }),
    tireStrap: new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.84 }),
    tireSteel: new THREE.MeshStandardMaterial({ color: 0x8e96a0, metalness: 0.78, roughness: 0.38 }),
    tireTimber: new THREE.MeshStandardMaterial({ color: 0x6b5036, roughness: 0.90 }),
    reflWhite: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.55 }),
    reflBlack: new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.75 }),
    reflRed: new THREE.MeshStandardMaterial({ color: 0xee241c, emissive: 0x99120c, emissiveIntensity: 0.45, roughness: 0.22 }),
  };
  return _sharedStageMats;
}

export function createFIASpectatorTape(THREE, points) {
  const g = new THREE.Group();
  g.name = 'FIAStageFenceUltra';
  if (!points || points.length < 2) return g;

  const _SM = getSharedStageMats(THREE); const timberMat = _SM.fiaTimber;
  const stakeTopMat = _SM.fiaStakeTop;
  const ironMat = _SM.fiaIron;
  const tapeTex = getFIATapeTexture(THREE);
  const tapeMat = new THREE.MeshStandardMaterial({
    map: tapeTex,
    roughness: 0.42,
    side: THREE.DoubleSide
  });
  const boardMat = _SM.fiaBoard;

  const stakeGeo = new THREE.CylinderGeometry(0.036, 0.044, 1.22, 8);
  const capGeo = new THREE.CylinderGeometry(0.039, 0.039, 0.14, 8);
  const collarGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.04, 8);

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const stake = new THREE.Mesh(stakeGeo, timberMat);
    stake.position.set(p.x, p.y + 0.60, p.z);
    stake.rotation.set(Math.sin(i * 2.1) * 0.03, i * 0.7, Math.cos(i * 1.7) * 0.03);
    stake.castShadow = false;
    stake.receiveShadow = true;
    g.add(stake);

    // Painted red top marker band + iron staple ring
    const tip = new THREE.Mesh(capGeo, stakeTopMat);
    tip.position.set(p.x, p.y + 1.12, p.z);
    g.add(tip);
    const ring = new THREE.Mesh(collarGeo, ironMat);
    ring.position.set(p.x, p.y + 0.96, p.z);
    g.add(ring);

    if (i < points.length - 1) {
      const p2 = points[i + 1];
      const dx = p2.x - p.x, dy = p2.y - p.y, dz = p2.z - p.z;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.2) continue;

      const yaw = Math.atan2(-dz, dx);
      // Double-tier FIA safety tape (upper y = 0.98 + lower y = 0.56) with realistic wind sag!
      for (const [ty, sagAmp, ribbonH] of [[0.98, 0.085, 0.105], [0.56, 0.065, 0.085]]) {
        const segs = 6;
        const tapeGeo = new THREE.PlaneGeometry(len, ribbonH, segs, 1);
        const pos = tapeGeo.attributes.position;
        for (let k = 0; k < pos.count; k++) {
          const u = (pos.getX(k) / len) + 0.5;
          const sag = -Math.sin(u * Math.PI) * sagAmp;
          const flutter = Math.sin(u * Math.PI * 2.5 + i * 1.3 + ty * 4.0) * 0.022;
          pos.setY(k, pos.getY(k) + sag);
          pos.setZ(k, flutter);
        }
        tapeGeo.computeVertexNormals();
        const tMat = tapeMat.clone();
        tMat.map = tapeTex.clone();
        tMat.map.repeat.set(Math.max(1, len / 1.05), 1);
        tMat.map.needsUpdate = true;

        const ribbon = new THREE.Mesh(tapeGeo, tMat);
        ribbon.position.set((p.x + p2.x) * 0.5, (p.y + p2.y) * 0.5 + ty, (p.z + p2.z) * 0.5);
        ribbon.rotation.y = yaw;
        g.add(ribbon);
      }

      // Mount a crisp yellow FIA · RALLYE warning board every 4th bay
      if (i % 4 === 2) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.03), boardMat);
        board.position.set((p.x + p2.x) * 0.5, (p.y + p2.y) * 0.5 + 0.78, (p.z + p2.z) * 0.5);
        board.rotation.y = yaw;
        board.castShadow = false;
        g.add(board);
      }
    }
  }
  return g;
}

// ===========================================================================
// 6. UPGRADED 3-TIER TREADED MOTORSPORT TIRE BARRIER (With Tread Lugs, Rubber Belting & Bolts!)
// ===========================================================================
function buildTreadedTireGeo(THREE) {
  // Sculpted tire profile via LatheGeometry (wider flat tread, curved sidewalls, inner rim lip)
  const pts = [
    new THREE.Vector2(0.18, -0.115),
    new THREE.Vector2(0.24, -0.130),
    new THREE.Vector2(0.32, -0.125),
    new THREE.Vector2(0.35, -0.095),
    new THREE.Vector2(0.355, -0.04),
    new THREE.Vector2(0.355,  0.04),
    new THREE.Vector2(0.35,   0.095),
    new THREE.Vector2(0.32,   0.125),
    new THREE.Vector2(0.24,   0.130),
    new THREE.Vector2(0.18,   0.115),
    new THREE.Vector2(0.175,  0.0),
    new THREE.Vector2(0.18,  -0.115)
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  // Add subtle 3D tread block ribs around outer perimeter
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r > 0.335) {
      const ang = Math.atan2(z, x);
      const tread = Math.sin(ang * 22.0) * 0.008;
      const scale = (r + tread) / r;
      pos.setX(i, x * scale);
      pos.setZ(i, z * scale);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function createRallyTireBarrier(THREE, count = 5) {
  const g = new THREE.Group();
  g.name = 'RallyTireBarrierUltra';

  const _SM = getSharedStageMats(THREE); const dirtyBlackMat = _SM.tireBlack;
  const redPaintMat = _SM.tireRed;
  const whitePaintMat = _SM.tireWhite;
  const strapMat = _SM.tireStrap;
  const steelMat = _SM.tireSteel;
  const timberMat = _SM.tireTimber;

  const tireGeo = buildTreadedTireGeo(THREE);
  const spacing = 0.70;
  const totalW = (count - 1) * spacing;

  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) * 0.5) * spacing;
    const isRed = i % 2 === 0;
    // 3 stacked treaded tires per column (bottom weathered black, upper two alternating red/white!)
    for (let h = 0; h < 3; h++) {
      const mat = (h === 0) ? dirtyBlackMat : (isRed ? redPaintMat : whitePaintMat);
      const tire = new THREE.Mesh(tireGeo, mat);
      tire.position.set(x + Math.sin(i * 3.1 + h) * 0.015, 0.125 + h * 0.245, Math.cos(i * 2.3 + h) * 0.015);
      tire.rotation.y = (i * 0.8 + h * 1.1);
      tire.castShadow = false;
      tire.receiveShadow = true;
      g.add(tire);
    }

    // Vertical steel tie-rod / bolt cap anchoring stack together
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.78, 8), steelMat);
    rod.position.set(x, 0.40, 0);
    g.add(rod);
  }

  // Heavy rubber FIA conveyor-belt impact apron strapped across the front face!
  const apron = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.52, 0.44, 0.04), strapMat);
  apron.position.set(0, 0.44, 0.36);
  apron.castShadow = false;
  g.add(apron);

  // Horizontal red/white reflective hazard stripe along apron center + steel carriage bolts
  for (let s = 0; s < count * 2; s++) {
    const sw = (totalW + 0.44) / (count * 2);
    const sx = -(totalW + 0.44) * 0.5 + sw * (s + 0.5);
    const seg = new THREE.Mesh(new THREE.BoxGeometry(sw - 0.01, 0.09, 0.048), s % 2 === 0 ? whitePaintMat : redPaintMat);
    seg.position.set(sx, 0.44, 0.365);
    g.add(seg);
  }
  for (let i = 0; i < count; i++) {
    const bx = (i - (count - 1) * 0.5) * spacing;
    for (const by of [0.28, 0.60]) {
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 6).rotateX(Math.PI / 2), steelMat);
      bolt.position.set(bx, by, 0.365);
      g.add(bolt);
    }
  }

  // Weathered timber backing sleeper beam behind the tire barrier
  const beam = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.64, 0.16, 0.14), timberMat);
  beam.position.set(0, 0.42, -0.36);
  beam.castShadow = false;
  g.add(beam);

  return g;
}

export function createRoadsideReflectorPost(THREE) {
  const g = new THREE.Group();
  g.name = 'RoadsideReflectorPost';
  const _SM = getSharedStageMats(THREE); const whiteMat = _SM.reflWhite;
  const blackMat = _SM.reflBlack;
  const redRefMat = _SM.reflRed;

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.88, 0.055), whiteMat);
  post.position.y = 0.44;
  post.castShadow = false;
  g.add(post);

  const band = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.22, 0.06), blackMat);
  band.position.y = 0.68;
  g.add(band);

  const reflector = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.066), redRefMat);
  reflector.position.y = 0.68;
  g.add(reflector);

  return g;
}

// ===========================================================================
// 7. MULTI-LAYERED ROLLING COUNTRYSIDE HORIZON (Warm Aerial Perspective Hills!)
// ===========================================================================
export function createLayeredCountrysideHorizon(THREE, options = {}) {
  const g = new THREE.Group();
  g.name = 'LayeredCountrysideHorizonUltra';

  const layers = [
    { radius: 86,  baseH: 6.2,  amp: 4.8,  freq: 4, col: 0x73924c, phase: 0.2 },
    { radius: 124, baseH: 12.0, amp: 8.5,  freq: 5, col: 0x8ea886, phase: 1.7 },
    { radius: 168, baseH: 20.0, amp: 13.0, freq: 6, col: 0xb0c4d4, phase: 3.1 }
  ];

  for (const ly of layers) {
    const segs = 72;
    const geo = new THREE.CylinderGeometry(ly.radius, ly.radius + 8, 1.0, segs, 4, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      const ridge =
        ly.baseH +
        Math.sin(ang * ly.freq + ly.phase) * ly.amp * 0.55 +
        Math.sin(ang * (ly.freq * 2 + 1) + ly.phase * 2.1) * ly.amp * 0.30 +
        Math.cos(ang * (ly.freq * 3 - 1) - ly.phase) * ly.amp * 0.15;
      const t = y + 0.5;
      pos.setY(i, -2.0 + t * (ridge + 2.0));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: ly.col,
      roughness: 0.98,
      metalness: 0.0,
      emissive: ly.col,
      emissiveIntensity: 0.24,
      side: THREE.BackSide,
      fog: true
    });
    const ring = new THREE.Mesh(geo, mat);
    g.add(ring);
  }
  return g;
}
