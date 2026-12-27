/**
 * HeroRoadSurfaceUltra.js — v9.1 Ultra PBR Gravel Rally Road, Realistic Fresnel Puddles,
 * Natural Countryside Meadow & 3D Instanced Roadside Verge Stones/Grass Clumps.
 * Standalone Three.js ES module (compatible with Three r170+).
 *
 * Exports:
 *   - createUltraRallyRoadTextures(THREE, size)
 *   - createUltraMeadowTextures(THREE, size)
 *   - patchUltraRoadPuddleShader(mat, uniforms)
 *   - buildUltraRoadsideVergeProps(THREE, samples, roadHalfW, options)
 */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Fast tileable 2D value noise for seamless road & meadow textures
function makeTileNoise(seed, gridN) {
  const rnd = mulberry32(seed);
  const g = new Float32Array(gridN * gridN);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return function sample(u, v) {
    const x = ((u % 1) + 1) % 1 * gridN;
    const y = ((v % 1) + 1) % 1 * gridN;
    const ix = Math.floor(x) % gridN;
    const iy = Math.floor(y) % gridN;
    const nx = (ix + 1) % gridN;
    const ny = (iy + 1) % gridN;
    let fx = x - Math.floor(x);
    let fy = y - Math.floor(y);
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = g[iy * gridN + ix];
    const b = g[iy * gridN + nx];
    const c = g[ny * gridN + ix];
    const d = g[ny * gridN + nx];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

// Build tangent-space normal map from a Float32Array heightfield (tileable in Y, clamped/tileable in X)
function buildNormalMapFromHeight(THREE, height, size, strength = 2.6, tileX = false) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = tileX ? (x - 1 + size) % size : Math.max(0, x - 1);
      const xp = tileX ? (x + 1) % size : Math.min(size - 1, x + 1);

      const hL = height[y * size + xm];
      const hR = height[y * size + xp];
      const hD = height[ym * size + x];
      const hU = height[yp * size + x];

      const dx = (hL - hR) * strength;
      const dy = (hD - hU) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      d[idx]     = Math.max(0, Math.min(255, Math.round((dx * invLen * 0.5 + 0.5) * 255)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round((dy * invLen * 0.5 + 0.5) * 255)));
      d[idx + 2] = Math.max(0, Math.min(255, Math.round((dz * invLen * 0.5 + 0.5) * 255)));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tileX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// ===========================================================================
// 1. ULTRA 1024px PBR RALLY GRAVEL ROAD TEXTURES (ALBEDO + NORMAL + ROUGHNESS)
// ===========================================================================
export function createUltraRallyRoadTextures(THREE, size = 1024) {
  const albCanvas = document.createElement('canvas');
  albCanvas.width = albCanvas.height = size;
  const albCtx = albCanvas.getContext('2d');
  const albImg = albCtx.createImageData(size, size);
  const alb = albImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = roughCanvas.height = size;
  const roughCtx = roughCanvas.getContext('2d');
  const roughImg = roughCtx.createImageData(size, size);
  const rough = roughImg.data;

  const height = new Float32Array(size * size);

  const nCoarse = makeTileNoise(101, 12);
  const nMid = makeTileNoise(202, 32);
  const nFine = makeTileNoise(303, 96);
  const nGrain = makeTileNoise(404, 256);

  // Base soil/gravel pass per pixel: sculpted cross-section ruts, center crown, loose outer berms
  for (let y = 0; y < size; y++) {
    const v = y / size;
    // Slight organic edge meander along road length (perfectly periodic in v!)
    const edgeWobbleL = Math.sin(v * Math.PI * 2) * 0.014 + Math.sin(v * Math.PI * 6 + 1.1) * 0.008;
    const edgeWobbleR = Math.cos(v * Math.PI * 2 + 0.7) * 0.014 + Math.sin(v * Math.PI * 4 + 2.3) * 0.009;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const p4 = idx * 4;

      const fCoarse = nCoarse(u * 2.0, v * 2.0);
      const fMid = nMid(u * 3.0, v * 3.0);
      const fFine = nFine(u * 4.0, v * 4.0);
      const fGrain = nGrain(u * 2.0, v * 2.0);
      const fbm = fCoarse * 0.45 + fMid * 0.30 + fFine * 0.17 + fGrain * 0.08;

      // Dual compacted rally tire ruts at u = 0.30 and u = 0.70
      const dRutL = Math.abs(u - 0.30 + Math.sin(v * Math.PI * 2) * 0.012);
      const dRutR = Math.abs(u - 0.70 + Math.sin(v * Math.PI * 2) * 0.012);
      const rutFactor = Math.max(
        Math.exp(-(dRutL * dRutL) / 0.0072),
        Math.exp(-(dRutR * dRutR) / 0.0072)
      );

      // Center gravel crown (u near 0.5)
      const dCenter = Math.abs(u - 0.50);
      const centerCrown = Math.exp(-(dCenter * dCenter) / 0.009);

      // Loose outer limestone gravel berms (u ~ 0.14 and 0.86)
      const dBerm = Math.min(Math.abs(u - 0.14), Math.abs(u - 0.86));
      const bermFactor = Math.exp(-(dBerm * dBerm) / 0.0045);

      // Longitudinal tire tread & gravel washboard micro-striations
      const tireStriation = Math.sin(u * 260.0 + fMid * 4.0) * 0.5 + 0.5;
      const washboard = Math.sin(v * Math.PI * 36.0 + fCoarse * 3.0) * 0.5 + 0.5;

      // Natural warm Mediterranean compacted clay/gravel palette (not flat cartoon yellow!)
      let r = 178 + (fbm - 0.5) * 34;
      let g = 151 + (fbm - 0.5) * 30;
      let b = 112 + (fbm - 0.5) * 24;

      // Compacted tire ruts: richer darker clay-ochre with subtle longitudinal tracks
      const rutDark = rutFactor * (0.20 + tireStriation * 0.06);
      r *= (1.0 - rutDark * 0.88);
      g *= (1.0 - rutDark * 0.96);
      b *= (1.0 - rutDark * 1.05);

      // Loose outer gravel berms: slightly paler sun-bleached limestone dust
      r += bermFactor * 18;
      g += bermFactor * 16;
      b += bermFactor * 12;

      // Center crown: tiny hint of dusty olive grass/weeds creeping down the middle crest
      const centerMoss = centerCrown * Math.max(0, fMid - 0.52) * 1.45;
      r = r * (1 - centerMoss * 0.35) + 92 * centerMoss * 0.35;
      g = g * (1 - centerMoss * 0.20) + 114 * centerMoss * 0.20;
      b = b * (1 - centerMoss * 0.40) + 52 * centerMoss * 0.40;

      // Outer dirt verge darkening near grass seam
      const distEdgeL = u - (0.04 + edgeWobbleL);
      const distEdgeR = (0.96 + edgeWobbleR) - u;
      const distEdge = Math.min(distEdgeL, distEdgeR);
      const edgeDark = Math.max(0, 1.0 - distEdge / 0.085);
      r *= (1.0 - edgeDark * 0.24);
      g *= (1.0 - edgeDark * 0.20);
      b *= (1.0 - edgeDark * 0.28);

      // Organic feathered alpha at outer road boundary (driven by noise so it never looks like a straight ruler!)
      const alphaEdge = (distEdge + (fMid - 0.5) * 0.032 + (fFine - 0.5) * 0.014) / 0.042;
      const alpha = Math.max(0, Math.min(1, alphaEdge));

      alb[p4]     = Math.max(0, Math.min(255, Math.round(r)));
      alb[p4 + 1] = Math.max(0, Math.min(255, Math.round(g)));
      alb[p4 + 2] = Math.max(0, Math.min(255, Math.round(b)));
      alb[p4 + 3] = Math.round(alpha * 255);

      // Heightfield: concave ruts, raised center crown & outer berms, fine gravel grain + washboard
      const hVal =
        0.50
        - rutFactor * 0.16
        + centerCrown * 0.08
        + bermFactor * 0.12
        + (fFine - 0.5) * 0.14
        + (fGrain - 0.5) * 0.12
        + rutFactor * (washboard - 0.5) * 0.05;
      height[idx] = hVal;

      // Roughness: compacted ruts slightly smoother (0.78), loose dusty berms rougher (0.95)
      const roughVal = Math.max(0.68, Math.min(0.98, 0.90 - rutFactor * 0.12 + bermFactor * 0.05 + (fGrain - 0.5) * 0.08));
      const rv = Math.round(roughVal * 255);
      rough[p4] = rough[p4 + 1] = rough[p4 + 2] = rv;
      rough[p4 + 3] = 255;
    }
  }

  // Stamp 4,800 multi-scale individual gravel pebbles (concentrated on berms & center crown, fewer inside smooth ruts!)
  const rnd = mulberry32(9917);
  const pebbleCols = [
    [206, 194, 170], // pale limestone
    [164, 146, 122], // warm sandstone
    [124, 118, 110], // cool slate
    [98,  88,  76],  // dark gravel
    [188, 168, 138], // ochre grit
  ];

  for (let i = 0; i < 4800; i++) {
    const u = 0.04 + rnd() * 0.92;
    const v = rnd();
    const dRut = Math.min(Math.abs(u - 0.30), Math.abs(u - 0.70));
    const inRut = dRut < 0.08;
    // Larger stones accumulate on outer berms & center crest, smaller grit in ruts
    const rad = inRut ? (1.0 + rnd() * 1.6) : (1.5 + rnd() * 3.4);
    const cx = Math.floor(u * size);
    const cy = Math.floor(v * size);
    const col = pebbleCols[Math.floor(rnd() * pebbleCols.length)];
    const bright = 0.88 + rnd() * 0.24;
    const rMax = Math.ceil(rad);

    for (let dy = -rMax; dy <= rMax; dy++) {
      const py = (cy + dy + size) % size;
      for (let dx = -rMax; dx <= rMax; dx++) {
        const px = cx + dx;
        if (px < 0 || px >= size) continue;
        const dist = Math.hypot(dx, dy) / rad;
        if (dist > 1.15) continue;
        const idx = py * size + px;
        const p4 = idx * 4;
        if (alb[p4 + 3] < 20) continue;

        if (dist <= 1.0) {
          // Pebble top surface with dome profile
          const dome = Math.sqrt(Math.max(0, 1.0 - dist * dist));
          const blend = 0.62 + dome * 0.28;
          alb[p4]     = Math.round(alb[p4]     * (1 - blend) + col[0] * bright * blend);
          alb[p4 + 1] = Math.round(alb[p4 + 1] * (1 - blend) + col[1] * bright * blend);
          alb[p4 + 2] = Math.round(alb[p4 + 2] * (1 - blend) + col[2] * bright * blend);
          height[idx] = Math.min(1.0, height[idx] + dome * (0.14 + rad * 0.045));
          // Limestone pebbles have slightly lower roughness (catch subtle sun glints)
          const rPeb = Math.round((0.72 + (1 - dome) * 0.16) * 255);
          rough[p4] = rough[p4 + 1] = rough[p4 + 2] = Math.min(rough[p4], rPeb);
        } else {
          // Subtle micro ambient occlusion ring right around pebble base
          alb[p4]     = Math.round(alb[p4]     * 0.86);
          alb[p4 + 1] = Math.round(alb[p4 + 1] * 0.86);
          alb[p4 + 2] = Math.round(alb[p4 + 2] * 0.86);
          height[idx] = Math.max(0.0, height[idx] - 0.04);
        }
      }
    }
  }

  albCtx.putImageData(albImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const map = new THREE.CanvasTexture(albCanvas);
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.ClampToEdgeWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  const normalMap = buildNormalMapFromHeight(THREE, height, size, 3.4, false);

  return { map, normalMap, roughnessMap };
}

// ===========================================================================
// 2. ULTRA 1024px NATURAL EUROPEAN COUNTRYSIDE MEADOW TEXTURES (ALBEDO + NORMAL)
// ===========================================================================
export function createUltraMeadowTextures(THREE, size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const height = new Float32Array(size * size);

  const nMacro = makeTileNoise(511, 8);
  const nMid = makeTileNoise(612, 24);
  const nBlade = makeTileNoise(713, 128);
  const nMicro = makeTileNoise(814, 256);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = y * size + x;
      const p4 = idx * 4;

      const mac = nMacro(u, v);
      const mid = nMid(u * 2, v * 2);
      const bld = nBlade(u * 2, v * 2);
      const mic = nMicro(u, v);

      // Natural warm olive-emerald meadow with sun-warmed straw & soil patches (ZERO neon green!)
      // Deep clover green: (72, 102, 40), sunlit meadow olive: (116, 138, 56), dry straw/soil: (136, 124, 68)
      const warmPatch = Math.max(0, Math.min(1, (mac - 0.35) * 1.55));
      const soilHint = Math.max(0, (mid - 0.68) * 2.2);

      let r = 74 + warmPatch * 44 + (bld - 0.5) * 20 + soilHint * 32;
      let g = 102 + warmPatch * 32 + (bld - 0.5) * 24 + soilHint * 8;
      let b = 40 + warmPatch * 16 + (bld - 0.5) * 12 + soilHint * 14;

      // Micro shadow variation between grass tufts
      const shade = 0.88 + mic * 0.24;
      d[p4]     = Math.max(0, Math.min(255, Math.round(r * shade)));
      d[p4 + 1] = Math.max(0, Math.min(255, Math.round(g * shade)));
      d[p4 + 2] = Math.max(0, Math.min(255, Math.round(b * shade)));
      d[p4 + 3] = 255;

      height[idx] = 0.4 + mid * 0.25 + bld * 0.25 + mic * 0.10;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Subtle fine grass strokes & tiny wild meadow clover flecks
  const rnd = mulberry32(4421);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3200; i++) {
    const gx = rnd() * size, gy = rnd() * size;
    const len = 5 + rnd() * 9;
    const ang = -Math.PI * 0.5 + (rnd() - 0.5) * 1.4;
    ctx.strokeStyle = rnd() < 0.35 ? 'rgba(156, 164, 74, 0.32)' : 'rgba(56, 82, 30, 0.30)';
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(ang) * len, gy + Math.sin(ang) * len);
    ctx.stroke();
  }
  // Tiny subtle wildflower specks (buttercups & white daisies)
  for (let i = 0; i < 240; i++) {
    const fx = rnd() * size, fy = rnd() * size;
    ctx.fillStyle = rnd() < 0.55 ? 'rgba(244, 214, 92, 0.65)' : 'rgba(245, 242, 232, 0.60)';
    ctx.beginPath();
    ctx.arc(fx, fy, 1.4 + rnd() * 1.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = buildNormalMapFromHeight(THREE, height, size, 1.8, true);

  return { map, normalMap };
}

// ===========================================================================
// 3. REALISTIC WET MUDDY FRESNEL PUDDLE SHADER PATCH (Zero Cartoon Outlines!)
//    100% mathematical parity with RoadPuddleField.js PUDDLE_CONFIG!
// ===========================================================================
export function patchUltraRoadPuddleShader(mat, uniforms) {
  mat.userData.roadUniforms = uniforms;
  mat.customProgramCacheKey = () => 'ghr-pbr-road-puddle-v9-ultra';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aPuddleSeam;
        varying vec2 vGhrRoadUv;
        varying vec3 vGhrRoadWp;
        varying vec3 vGhrRoadWn;
        varying float vGhrPuddleSeam;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGhrRoadUv = uv;
        vGhrRoadWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vec3 _ghrRawN = mat3(modelMatrix) * objectNormal;
        float _ghrNLen = length(_ghrRawN);
        vGhrRoadWn = _ghrNLen > 0.0001 ? _ghrRawN / _ghrNLen : vec3(0.0, 1.0, 0.0);
        vGhrPuddleSeam = aPuddleSeam;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGhrRoadUv;
        varying vec3 vGhrRoadWp;
        varying vec3 vGhrRoadWn;
        varying float vGhrPuddleSeam;
        uniform vec3 uSunDir;
        uniform vec3 uSkyReflect;
        uniform vec3 uSunSpec;
        uniform float uPuddleEnable;
        uniform float uWeatherWetness;
        uniform float uRainIntensity;
        uniform float uRainTime;

        float ghrHash21(vec2 p) {
          p = fract(mod(p, 289.0) * vec2(0.1031, 0.1030));
          p += vec2(dot(p, p.yx + vec2(1.97)));
          return fract((p.x + p.y) * p.x);
        }
        float ghrNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(ghrHash21(i), ghrHash21(i + vec2(1.0, 0.0)), u.x),
            mix(ghrHash21(i + vec2(0.0, 1.0)), ghrHash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }
        float ghrFbm2(vec2 p) {
          return ghrNoise(p) * 0.65 + ghrNoise(p * 2.13 + vec2(7.3, 13.1)) * 0.35;
        }`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // Exact RoadPuddleField.js parity (freqU=1.6, freqV=0.085, ruts at 0.32 & 0.68)
        float _pU = vGhrRoadUv.x;
        float _pV = vGhrRoadUv.y;
        float _nBase = ghrFbm2(vec2(_pU * 1.6, _pV * 0.085));
        float _rutBias = max(
          exp(-pow((_pU - 0.32) / 0.14, 2.0)),
          exp(-pow((_pU - 0.68) / 0.14, 2.0))
        ) * 0.24;
        float _edgeFade = smoothstep(0.08, 0.22, _pU) * smoothstep(0.92, 0.78, _pU);
        float _rawPuddle = (_nBase + _rutBias) * _edgeFade * vGhrPuddleSeam;

        // Soft wide damp clay rim + standing water core (NO hard cartoon outline!)
        float _wetHalo = smoothstep(0.54 - uWeatherWetness * 0.12, 0.69 - uWeatherWetness * 0.08, _rawPuddle) * uPuddleEnable;
        float _waterCore = smoothstep(0.64 - uWeatherWetness * 0.10, 0.75 - uWeatherWetness * 0.06, _rawPuddle) * uPuddleEnable;

        // Global weather wetness dampens whole gravel road naturally
        float _dampAll = clamp(_wetHalo + uWeatherWetness * 0.55, 0.0, 1.0);

        // Darken wet gravel/mud physically (wet soil absorbs more light -> darker, richer brown!)
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.46, 0.41, 0.34), _dampAll);
        // Shallow muddy water tint in puddle interior
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.14, 0.12, 0.09), _waterCore * 0.68);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Damp mud glistens (0.34), standing water is mirror-smooth (0.04)
        roughnessFactor = mix(roughnessFactor, 0.34, clamp(_wetHalo + uWeatherWetness * 0.45, 0.0, 1.0));
        roughnessFactor = mix(roughnessFactor, 0.04, _waterCore);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // Flatten micro-gravel normal inside standing water so puddle reflects sky cleanly like liquid!
        if (_waterCore > 0.01) {
          vec3 _flatN = normalize(vec3(
            sin(vGhrRoadWp.x * 9.0 + uRainTime * 2.2) * 0.012,
            1.0,
            cos(vGhrRoadWp.z * 9.0 - uRainTime * 1.8) * 0.012
          ));
          normal = normalize(mix(normal, _flatN, _waterCore * 0.92));
        }`
      )
      .replace(
        '#include <dithering_fragment>',
        `// Physical Schlick Fresnel sky & sun reflection on standing puddles
        if (_waterCore > 0.01) {
          vec3 _V = normalize(cameraPosition - vGhrRoadWp);
          vec3 _N = normalize(vGhrRoadWn);
          float _ndv = clamp(dot(_N, _V), 0.0, 1.0);
          float _fresnel = 0.22 + 0.78 * pow(1.0 - _ndv, 2.5);

          // Realistic sky gradient reflection (warm sunlit horizon -> crisp blue sky)
          vec3 _R = reflect(-_V, _N);
          float _skyElev = clamp(_R.y, 0.0, 1.0);
          vec3 _skyGrad = mix(vec3(0.88, 0.85, 0.76), uSkyReflect * vec3(0.72, 0.88, 1.05), pow(_skyElev, 0.55));

          // Crisp sunlit specular sparkle on water ripples
          vec3 _H = normalize(uSunDir + _V);
          float _spec = pow(max(dot(_N, _H), 0.0), 96.0) * 1.65;

          gl_FragColor.rgb = mix(gl_FragColor.rgb, _skyGrad, _waterCore * _fresnel * 0.86);
          gl_FragColor.rgb += uSunSpec * _spec * _waterCore;
        }
        #include <dithering_fragment>`
      );
  };
}

// ===========================================================================
// 4. 3D INSTANCED ROADSIDE VERGE PROPS (SCATTERED GRAVEL ROCKS + VERGE GRASS CLUMPS)
//    Runs in just 2 InstancedMesh draw calls for the entire 3.2 km rally stage!
// ===========================================================================
function buildVergeGrassClumpGeo(THREE) {
  // 7 graceful arched 3D grass blades radiating from a compact root tuft (curved outward, zero flat billboards!)
  const positions = [];
  const normals = [];
  const colors = [];
  const indices = [];
  const rnd = mulberry32(7731);

  const bladeCount = 7;
  let vBase = 0;

  const colRoot = new THREE.Color(0x526e2a);
  const colTipA = new THREE.Color(0x7d993e);
  const colTipB = new THREE.Color(0xa6a84c);

  for (let b = 0; b < bladeCount; b++) {
    const ang = (b / bladeCount) * Math.PI * 2 + (rnd() - 0.5) * 0.45;
    const h = 0.24 + rnd() * 0.22;
    const lean = 0.12 + rnd() * 0.16;
    const w0 = 0.036 + rnd() * 0.014;
    const ox = Math.cos(ang) * (0.03 + rnd() * 0.07);
    const oz = Math.sin(ang) * (0.03 + rnd() * 0.07);
    const tx = -Math.sin(ang);
    const tz = Math.cos(ang);
    const tipCol = rnd() < 0.35 ? colTipB : colTipA;

    const segs = 3;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const arch = t * t * lean;
      const py = t * h;
      const px = ox + Math.cos(ang) * arch;
      const pz = oz + Math.sin(ang) * arch;
      const hw = w0 * (1.0 - t * 0.88);
      const c = colRoot.clone().lerp(tipCol, t);

      // Soft upward-biased normal so blades look lush & sunlit from every angle (no harsh black backs!)
      const nx = Math.cos(ang) * 0.32;
      const ny = 0.92;
      const nz = Math.sin(ang) * 0.32;

      positions.push(px - tx * hw, py, pz - tz * hw);
      normals.push(nx, ny, nz);
      colors.push(c.r, c.g, c.b);

      positions.push(px + tx * hw, py, pz + tz * hw);
      normals.push(nx, ny, nz);
      colors.push(c.r, c.g, c.b);
    }

    for (let s = 0; s < segs; s++) {
      const a = vBase + s * 2;
      const b0 = a + 1;
      const c0 = a + 2;
      const d0 = a + 3;
      indices.push(a, b0, c0, b0, d0, c0);
    }
    vBase += (segs + 1) * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

export function buildUltraRoadsideVergeProps(THREE, samples, roadHalfW, options = {}) {
  const group = new THREE.Group();
  group.name = 'UltraRoadsideVergeProps';
  if (!samples || samples.length < 2) return group;

  const rnd = mulberry32(options.seed ?? 2026);
  const step = options.sampleStep ?? 1;
  const maxRocks = options.maxRocks ?? 1400;
  const maxClumps = options.maxClumps ?? 1800;

  const rockTransforms = [];
  const clumpTransforms = [];

  for (let i = 0; i < samples.length; i += step) {
    const s = samples[i];
    if (!s || !s.point || !s.right) continue;

    for (const side of [-1, 1]) {
      // 1. Scattered limestone/gravel verge cobbles hugging outer gravel berm
      if (rockTransforms.length < maxRocks && rnd() < 0.72) {
        const count = 1 + (rnd() < 0.45 ? 1 : 0);
        for (let k = 0; k < count && rockTransforms.length < maxRocks; k++) {
          const lat = side * (roadHalfW + 0.15 + rnd() * 1.15);
          const along = (rnd() - 0.5) * 2.2;
          const rx = s.point.x + s.right.x * lat + (s.tangent ? s.tangent.x * along : 0);
          const rz = s.point.z + s.right.z * lat + (s.tangent ? s.tangent.z * along : 0);
          const ry = s.point.y - 0.02;
          const sc = 0.09 + rnd() * 0.16;
          rockTransforms.push({ x: rx, y: ry, z: rz, sx: sc * (1.1 + rnd() * 0.5), sy: sc * (0.45 + rnd() * 0.35), sz: sc * (0.9 + rnd() * 0.5), rotY: rnd() * Math.PI * 2, tint: rnd() });
        }
      }

      // 2. 3D Grass/clover tufts hugging the exact gravel-to-meadow seam
      if (clumpTransforms.length < maxClumps && rnd() < 0.88) {
        const count = 1 + (rnd() < 0.60 ? 1 : 0);
        for (let k = 0; k < count && clumpTransforms.length < maxClumps; k++) {
          const lat = side * (roadHalfW + 0.38 + rnd() * 1.55);
          const along = (rnd() - 0.5) * 2.4;
          const gx = s.point.x + s.right.x * lat + (s.tangent ? s.tangent.x * along : 0);
          const gz = s.point.z + s.right.z * lat + (s.tangent ? s.tangent.z * along : 0);
          const gy = s.point.y - 0.04;
          const sc = 0.85 + rnd() * 0.65;
          clumpTransforms.push({ x: gx, y: gy, z: gz, s: sc, rotY: rnd() * Math.PI * 2 });
        }
      }
    }
  }

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // InstancedMesh #1: 3D Faceted Roadside Limestone/Gravel Stones
  if (rockTransforms.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const pos = rockGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = 0.84 + 0.28 * Math.sin(vx * 5.1 + vy * 3.7 + vz * 4.3);
      pos.setXYZ(i, vx * n, vy * n, vz * n);
    }
    rockGeo.computeVertexNormals();

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.90,
      metalness: 0.03
    });
    const stonePalette = [0xc2b69e, 0xa89b84, 0x8f887d, 0xb8aa90, 0x7c7468];
    const rockCells = new Map();
    for (let i = 0; i < rockTransforms.length; i++) {
      const t = rockTransforms[i];
      const key = `${Math.floor(t.x / 360)},${Math.floor(t.z / 360)}`;
      let arr = rockCells.get(key);
      if (!arr) { arr = []; rockCells.set(key, arr); }
      arr.push({ t, idx: i });
    }
    for (const items of rockCells.values()) {
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, items.length);
      rockInst.castShadow = false;
      rockInst.receiveShadow = true;
      rockInst.frustumCulled = true;
      for (let i = 0; i < items.length; i++) {
        const { t, idx } = items[i];
        if (t.x < minX) minX = t.x; if (t.y < minY) minY = t.y; if (t.z < minZ) minZ = t.z;
        if (t.x > maxX) maxX = t.x; if (t.y > maxY) maxY = t.y; if (t.z > maxZ) maxZ = t.z;
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.sx, t.sy, t.sz);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
        col.setHex(stonePalette[idx % stonePalette.length]);
        rockInst.setColorAt(i, col);
      }
      rockInst.boundingSphere = new THREE.Sphere(
        new THREE.Vector3((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5),
        Math.hypot((maxX - minX) * 0.5, (maxY - minY) * 0.5 + 1, (maxZ - minZ) * 0.5) + 3.0
      );
      rockInst.instanceMatrix.needsUpdate = true;
      if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
      group.add(rockInst);
    }
  }

  // InstancedMesh #2: 3D Arched Verge Grass Clumps (spatially chunked for frustum culling)
  if (clumpTransforms.length > 0) {
    const grassGeo = buildVergeGrassClumpGeo(THREE);
    const grassMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.84,
      metalness: 0.01,
      emissive: 0x2b3b12,
      emissiveIntensity: 0.45,
      side: THREE.DoubleSide
    });
    const grassCells = new Map();
    for (let i = 0; i < clumpTransforms.length; i++) {
      const t = clumpTransforms[i];
      const key = `${Math.floor(t.x / 360)},${Math.floor(t.z / 360)}`;
      let arr = grassCells.get(key);
      if (!arr) { arr = []; grassCells.set(key, arr); }
      arr.push({ t, idx: i });
    }
    for (const items of grassCells.values()) {
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
      const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, items.length);
      grassInst.castShadow = false;
      grassInst.receiveShadow = true;
      grassInst.frustumCulled = true;
      for (let i = 0; i < items.length; i++) {
        const { t, idx } = items[i];
        if (t.x < minX) minX = t.x; if (t.y < minY) minY = t.y; if (t.z < minZ) minZ = t.z;
        if (t.x > maxX) maxX = t.x; if (t.y > maxY) maxY = t.y; if (t.z > maxZ) maxZ = t.z;
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, t.rotY, 0);
        dummy.scale.set(t.s, t.s * (0.85 + (idx % 4) * 0.1), t.s);
        dummy.updateMatrix();
        grassInst.setMatrixAt(i, dummy.matrix);
      }
      grassInst.boundingSphere = new THREE.Sphere(
        new THREE.Vector3((minX + maxX) * 0.5, (minY + maxY) * 0.5 + 0.5, (minZ + maxZ) * 0.5),
        Math.hypot((maxX - minX) * 0.5, (maxY - minY) * 0.5 + 1.5, (maxZ - minZ) * 0.5) + 3.5
      );
      grassInst.instanceMatrix.needsUpdate = true;
      group.add(grassInst);
    }
  }

  return group;
}
