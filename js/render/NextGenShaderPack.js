import * as THREE from 'three';

/**
 * NextGenShaderPack.js (v9.2 Ultra — Mobile-Safe Next-Gen Graphics Suite)
 *
 * 1. Procedural HDRI / PMREM Image-Based Lighting (IBL) per time-of-day mood
 *    (sunlit sky + horizon glow + olive meadow ground bounce -> glossy clearcoat & puddle reflections)
 * 2. Physical Rayleigh + Mie Atmospheric Scattering Sky Dome (fp16-safe GLSL + wispy cirrus clouds)
 * 3. Automotive MeshPhysicalMaterial clearcoat / reflective glass / chrome upgrade
 * 4. Zero-CPU GPU Vertex Wind shader patch for instanced wheat, sunflowers, bushes & tree canopies
 */

export const SHARED_WIND_UNIFORMS = {
  uWindTime: { value: 0 },
  uWindStrength: { value: 1.0 },
};

const MOOD_SKY_PRESETS = {
  noon: {
    zenith: 0x1565d8,
    midSky: 0x4aa3f0,
    horizon: 0xdceeff,
    ground: 0x4b5c2c,
    sunColor: 0xfff8dc,
    haloColor: 0xffd28a,
    sunDir: new THREE.Vector3(0.58, 0.44, -0.52).normalize(),
    cloudTint: 0xffffff,
    cloudShadow: 0x9bb8d8,
    envIntensity: 1.18,
  },
  golden: {
    zenith: 0x26417c,
    midSky: 0xc26e4b,
    horizon: 0xffc680,
    ground: 0x4b4222,
    sunColor: 0xffe49e,
    haloColor: 0xff7b2e,
    sunDir: new THREE.Vector3(0.55, 0.22, 0.45).normalize(),
    cloudTint: 0xffdeb0,
    cloudShadow: 0x8b4c48,
    envIntensity: 1.25,
  },
  twilight: {
    zenith: 0x0e1836,
    midSky: 0x3f2d5e,
    horizon: 0xd96b5c,
    ground: 0x1d2326,
    sunColor: 0xffa878,
    haloColor: 0xc44888,
    sunDir: new THREE.Vector3(0.58, 0.09, 0.42).normalize(),
    cloudTint: 0xf09c8c,
    cloudShadow: 0x2e2348,
    envIntensity: 0.95,
  },
};

const _iblCache = new WeakMap();

/**
 * Bakes a fast, zero-download procedural HDRI environment map using PMREMGenerator.
 * Gives car clearcoat paint, tinted windows, chrome & wet road puddles real sky/sun reflections.
 */
export function buildProceduralRallyIBL(renderer, mood = 'noon') {
  if (!renderer) return null;
  const key = MOOD_SKY_PRESETS[mood] ? mood : 'noon';

  let cache = _iblCache.get(renderer);
  if (!cache) {
    cache = new Map();
    _iblCache.set(renderer, cache);
  }
  if (cache.has(key)) return cache.get(key);

  const p = MOOD_SKY_PRESETS[key];
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  // Gradient sky + ground hemisphere sphere for smooth IBL bounce
  const domeGeo = new THREE.SphereGeometry(40, 24, 16);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(p.zenith) },
      uMidSky: { value: new THREE.Color(p.midSky) },
      uHorizon: { value: new THREE.Color(p.horizon) },
      uGround: { value: new THREE.Color(p.ground) },
      uSunDir: { value: p.sunDir.clone() },
      uSunCol: { value: new THREE.Color(p.sunColor) },
      uHaloCol: { value: new THREE.Color(p.haloColor) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision mediump float;
      varying vec3 vDir;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uHaloCol;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.24, h);
          float t2 = smoothstep(0.18, 0.82, h);
          col = mix(uHorizon, uMidSky, t1);
          col = mix(col, uZenith, t2);
        } else {
          col = mix(uHorizon * 0.65, uGround, smoothstep(0.0, -0.35, h));
        }
        // Bright HDR solar specular hotspot & Mie corona for crisp clearcoat glints
        float sDot = max(dot(d, normalize(uSunDir)), 0.0);
        float mie = pow(sDot, 8.0) * 0.75 + pow(sDot, 42.0) * 1.6;
        float disc = smoothstep(0.992, 0.9985, sDot) * 5.5;
        col += uHaloCol * mie + uSunCol * disc;

        // Soft studio-style bright horizon cloud band so car flanks catch sleek reflections
        float band = exp(-pow((h - 0.14) * 5.5, 2.0)) * 0.35;
        col += uHorizon * band;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(domeGeo, domeMat);
  envScene.add(dome);

  // Two subtle overhead sunlit cloud cards for crisp moving specular streaks across the hood & roof
  const cardGeo = new THREE.PlaneGeometry(24, 7);
  const cardMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(p.cloudTint).multiplyScalar(1.65),
    side: THREE.DoubleSide,
  });
  const c1 = new THREE.Mesh(cardGeo, cardMat);
  c1.position.set(12, 22, -10);
  c1.lookAt(0, 0, 0);
  envScene.add(c1);

  const c2 = new THREE.Mesh(cardGeo, cardMat);
  c2.position.set(-14, 18, 12);
  c2.lookAt(0, 0, 0);
  envScene.add(c2);

  const rt = pmrem.fromScene(envScene, 0.035);
  domeGeo.dispose();
  domeMat.dispose();
  cardGeo.dispose();
  cardMat.dispose();
  pmrem.dispose();

  const result = { texture: rt.texture, renderTarget: rt, intensity: p.envIntensity };
  cache.set(key, result);
  return result;
}

/**
 * Physical Rayleigh + Mie Atmospheric Scattering Sky Dome (fp16-safe for mobile GPUs).
 * Drop-in replacement for flat cartoon sky dome, supports live mood switching & drifting cirrus clouds.
 */
export function createPhysicalRayleighSkyDome(mood = 'noon') {
  const p = MOOD_SKY_PRESETS[mood] || MOOD_SKY_PRESETS.noon;
  const geo = new THREE.SphereGeometry(220, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    fog: false,
    uniforms: {
      uZenith: { value: new THREE.Color(p.zenith) },
      uMidSky: { value: new THREE.Color(p.midSky) },
      uHorizon: { value: new THREE.Color(p.horizon) },
      uGround: { value: new THREE.Color(p.ground) },
      uSunDir: { value: p.sunDir.clone() },
      uSunCol: { value: new THREE.Color(p.sunColor) },
      uHaloCol: { value: new THREE.Color(p.haloColor) },
      uCloudTint: { value: new THREE.Color(p.cloudTint) },
      uCloudShadow: { value: new THREE.Color(p.cloudShadow) },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision mediump float;
      varying vec3 vWorldDir;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      uniform vec3 uHaloCol;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudShadow;
      uniform float uTime;

      float skyHash(vec2 p) {
        p = fract(mod(p, 289.0) * vec2(0.1031, 0.1030));
        p += vec2(dot(p, p.yx + vec2(1.97)));
        return fract((p.x + p.y) * p.x);
      }
      float skyNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x),
          mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;
        vec3 sDir = normalize(uSunDir);
        float sDot = max(dot(dir, sDir), 0.0);

        // Rayleigh vertical gradient + warm horizon scattering band
        vec3 col;
        if (h >= 0.0) {
          float lowH = smoothstep(0.0, 0.22, h);
          float highH = smoothstep(0.15, 0.78, h);
          col = mix(uHorizon, uMidSky, lowH);
          col = mix(col, uZenith, highH);
          // Horizon aerial glow toward sun azimuth
          float azGlow = pow(sDot, 3.0) * exp(-h * 5.2);
          col = mix(col, uHaloCol, clamp(azGlow * 0.45, 0.0, 0.55));
        } else {
          col = mix(uHorizon * 0.75, uGround, smoothstep(0.0, -0.25, h));
        }

        // Mie forward scattering corona + crisp solar disc
        float mieWide = pow(sDot, 6.0) * 0.32;
        float mieTight = pow(sDot, 36.0) * 0.65;
        float sunDisc = smoothstep(0.9972, 0.9992, sDot) * 1.45;
        col += uHaloCol * (mieWide + mieTight) + uSunCol * sunDisc;

        // Lightweight procedural sunlit cirrus clouds (2 octaves, zero raymarch cost!)
        if (h > 0.03) {
          vec2 cUv = dir.xz / (h + 0.18) * 1.35 + vec2(mod(uTime * 0.008, 60.0), mod(uTime * 0.004, 60.0));
          float n1 = skyNoise(cUv * 1.6);
          float n2 = skyNoise(cUv * 3.5 + vec2(n1 * 0.9, -n1 * 0.6));
          float cloud = smoothstep(0.56, 0.84, n1 * 0.65 + n2 * 0.35);
          float fadeHor = smoothstep(0.03, 0.24, h) * (1.0 - smoothstep(0.75, 0.98, h));
          float lit = 0.45 + 0.55 * pow(sDot, 2.0);
          vec3 cCol = mix(uCloudShadow, uCloudTint, lit) + uSunCol * pow(sDot, 12.0) * 0.35;
          col = mix(col, cCol, cloud * fadeHor * 0.48);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'PhysicalRayleighSkyDome';
  mesh.renderOrder = -1000;
  mesh.frustumCulled = false;
  mesh.userData.noMerge = true;

  mesh.userData.setMood = (nextMood) => {
    const np = MOOD_SKY_PRESETS[nextMood] || MOOD_SKY_PRESETS.noon;
    mat.uniforms.uZenith.value.setHex(np.zenith);
    mat.uniforms.uMidSky.value.setHex(np.midSky);
    mat.uniforms.uHorizon.value.setHex(np.horizon);
    mat.uniforms.uGround.value.setHex(np.ground);
    mat.uniforms.uSunDir.value.copy(np.sunDir);
    mat.uniforms.uSunCol.value.setHex(np.sunColor);
    mat.uniforms.uHaloCol.value.setHex(np.haloColor);
    mat.uniforms.uCloudTint.value.setHex(np.cloudTint);
    mat.uniforms.uCloudShadow.value.setHex(np.cloudShadow);
  };
  mesh.userData.update = (dt) => {
    mat.uniforms.uTime.value = (mat.uniforms.uTime.value + dt) % 600.0;
  };
  return mesh;
}

/**
 * Upgrades car body paint, windows & metallic trim to MeshPhysicalMaterial with clearcoat
 * so the procedural PMREM IBL produces razor-sharp automotive sky/sun reflections.
 */
export function upgradeCarMaterialsPhysical(carRoot) {
  if (!carRoot) return;
  const converted = new Map();

  carRoot.traverse((node) => {
    if (!node.isMesh || !node.material || Array.isArray(node.material)) return;
    const mat = node.material;
    if (!mat.isMeshStandardMaterial || mat.isMeshPhysicalMaterial) return;
    if (mat.transparent && mat.opacity < 0.85) return; // keep light beams / glass overlays intact

    // Reuse upgraded material for shared references so StaticBatcher merges cleanly
    if (converted.has(mat.uuid)) {
      node.material = converted.get(mat.uuid);
      return;
    }

    const r = mat.roughness ?? 0.5;
    const m = mat.metalness ?? 0.0;
    const col = mat.color;
    const lum = col ? (col.r * 0.299 + col.g * 0.587 + col.b * 0.114) : 0.5;

    // 1. Glossy painted body panels (roughness <= 0.42, non-dark-rubber)
    const isGlossPaint = r <= 0.44 && (m >= 0.12 || lum > 0.16);
    // 2. Dark tinted automotive glass (very low roughness + dark blue/charcoal tint)
    const isGlass = r <= 0.22 && lum <= 0.22 && m < 0.55;
    // 3. Bright chrome / exhaust / alloy rims
    const isChrome = m >= 0.65 && r <= 0.38;

    if (!isGlossPaint && !isGlass && !isChrome) return;

    const phys = new THREE.MeshPhysicalMaterial({
      color: mat.color ? mat.color.clone() : new THREE.Color(0xffffff),
      map: mat.map || null,
      normalMap: mat.normalMap || null,
      roughnessMap: mat.roughnessMap || null,
      emissive: mat.emissive ? mat.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: mat.emissiveIntensity ?? 1.0,
      vertexColors: !!mat.vertexColors,
      side: mat.side,
      roughness: isGlass ? 0.05 : (isChrome ? Math.min(r, 0.16) : Math.min(r, 0.26)),
      metalness: isGlass ? 0.14 : (isChrome ? Math.max(m, 0.88) : Math.max(m, 0.22)),
      clearcoat: isChrome ? 0.35 : 1.0,
      clearcoatRoughness: isGlass ? 0.04 : 0.07,
      ior: 1.52,
      envMapIntensity: isGlass ? 1.85 : (isChrome ? 1.65 : 1.42),
    });
    phys.name = mat.name || 'CarPhysicalMat';
    if (mat.onBeforeCompile && mat.customProgramCacheKey) {
      phys.onBeforeCompile = mat.onBeforeCompile;
      phys.customProgramCacheKey = mat.customProgramCacheKey;
    }
    converted.set(mat.uuid, phys);
    node.material = phys;
  });
}

/**
 * Patches an instanced foliage material with a lightweight GPU vertex wind sway shader.
 * Zero CPU overhead, fp16-safe for Android Mali/Adreno GPUs, leaves roots firmly planted.
 */
export function patchFoliageVertexWind(mat, { strength = 0.22, baseY = 0.25, speed = 1.85 } = {}) {
  if (!mat || mat.userData?._hasVertexWind) return;
  mat.userData = mat.userData || {};
  mat.userData._hasVertexWind = true;

  const prevCompile = mat.onBeforeCompile;
  const cacheTag = `ghr-vwind-${Math.round(strength * 100)}-${Math.round(baseY * 100)}`;
  mat.customProgramCacheKey = () => cacheTag;

  mat.onBeforeCompile = (shader) => {
    if (typeof prevCompile === 'function') prevCompile(shader);
    shader.uniforms.uWindTime = SHARED_WIND_UNIFORMS.uWindTime;
    shader.uniforms.uWindStrength = SHARED_WIND_UNIFORMS.uWindStrength;
    shader.uniforms.uWindAmp = { value: strength };
    shader.uniforms.uWindBaseY = { value: baseY };
    shader.uniforms.uWindSpeed = { value: speed };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;
        uniform float uWindStrength;
        uniform float uWindAmp;
        uniform float uWindBaseY;
        uniform float uWindSpeed;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float _wMask = smoothstep(uWindBaseY, uWindBaseY + 2.2, transformed.y);
        if (_wMask > 0.001) {
          vec3 _wOrigin = vec3(0.0);
          #ifdef USE_INSTANCING
            _wOrigin = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          #endif
          float _wPhase = mod(uWindTime * uWindSpeed, 62.8318) + _wOrigin.x * 0.11 + _wOrigin.z * 0.09;
          float _gust = sin(_wPhase) + 0.35 * sin(_wPhase * 2.1 + 1.3);
          float _disp = _gust * uWindAmp * uWindStrength * _wMask;
          transformed.x += _disp;
          transformed.z += _disp * 0.55;
        }`
      );
  };
  mat.needsUpdate = true;
}
