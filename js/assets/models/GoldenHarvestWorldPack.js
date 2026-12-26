/**
 * GOLDEN HARVEST RALLY 3D — GoldenHarvestWorldPack.js
 * Ported directly from Golden Harvest 3D's beloved stylized cartoon art engine:
 *  - Exact GLSL Cartoon Sky Shader (cerulean zenith #1d86ec -> #63c5ff -> #fff2c9 warm horizon + sun disc + animated radial sunbeams)
 *  - Exact 16 Fluffy Multi-Puff Cartoon Clouds with sky-blue shaded undersides & #2f3b4a BackSide ink outlines
 *  - 4-Step Cel-Shading Toon Gradient Map (createToonGradientMap)
 *  - 1024px Stylized Meadow Grass & Hand-Painted Country Dirt Rally Road PBR/Cartoon textures
 *  - Outlined Cartoon Trees, Bushes, Tall Sunflowers, Swaying Golden Wheat Fields, Red Barns, Spinning Windmills, Hay Bales & Wooden Fences
 */
import * as THREE from 'three';
import { buildFarmBarnHero } from './hero/FarmBarnHero.js';
import { buildFarmWindmillHero } from './hero/FarmWindmillHero.js';
import { buildCartoonTractorHero } from './hero/CartoonTractorHero.js';
import { buildHaystackHero, buildHayBaleHero } from './hero/HayPropsHero.js';
import {
  buildContinuousRanchFenceHero,
  buildRallyBollardHero,
  buildFestivalFlagPoleHero,
} from './hero/TracksideInfraHero.js';
import {
  buildCountrysideInstancedFoliageHero,
  buildRoadsideGrassTuftsHero,
  buildScenicMountainBackdropHero,
} from './hero/NatureFoliageHero.js';

const _animatedWindmills = [];
const _animatedBirds = [];
const _perchedBirdFlocks = [];
const _animatedFlags = [];
const _windUniform = { value: 0.0 };
const _carWakePos = { value: new THREE.Vector3(0, -100, 0) };
// .x = vx, .z = vz, .y = normalized speed (0..1.4)
const _carWakeVel = { value: new THREE.Vector3(0, 0, 0) };
const _atmoUniforms = {
  uAtmoNearColor: { value: new THREE.Color(0xf3dfba) },
  uAtmoFarColor: { value: new THREE.Color(0xbcdbf2) },
  uAtmoSunColor: { value: new THREE.Color(0xffe4a8) },
  uAtmoSunDir: { value: new THREE.Vector3(0.42, 0.58, -0.70).normalize() },
  uAtmoDensity: { value: 0.00145 },
  uAtmoHeightFalloff: { value: 0.022 },
  uAtmoBaseHeight: { value: 4.0 },
};

export const ATMO_MOOD_IDS = ['golden', 'noon', 'twilight'];

export function normalizeAtmoMood(moodOrBool) {
  if (typeof moodOrBool === 'boolean') return moodOrBool ? 'golden' : 'noon';
  if (typeof moodOrBool === 'string' && ATMO_MOOD_IDS.includes(moodOrBool)) return moodOrBool;
  return 'golden';
}

export const WORLD_ATMO_PRESETS = {
  golden: {
    zenith: '#2a184b',
    midSky: '#b84b5c',
    horizon: '#ff9e4a',
    sunColor: '#ffd982',
    sunDir: [0.55, 0.24, 0.45],
    starAmount: 0.14,
    celBandMix: 0.34,
    cloudTop: 0xffe6bd,
    cloudBottom: 0xd9806b,
    cloudInk: 0x3b223d,
    roadSkyReflect: 0xffb470,
    roadSunSpec: 0xffd27a,
    atmoNear: 0xf2a25c,
    atmoFar: 0x88526e,
    atmoSun: 0xffc66e,
    atmoDensity: 0.00195,
    atmoHeightFalloff: 0.026,
  },
  noon: {
    zenith: '#1a84ed',
    midSky: '#5cc4ff',
    horizon: '#fff3cc',
    sunColor: '#fff9d6',
    sunDir: [0.58, 0.44, -0.52],
    starAmount: 0.0,
    celBandMix: 0.14,
    cloudTop: 0xffffff,
    cloudBottom: 0xa6d2f5,
    cloudInk: 0x334d69,
    roadSkyReflect: 0x6ec6ff,
    roadSunSpec: 0xfff5cc,
    atmoNear: 0xcce3f5,
    atmoFar: 0x9ec6e8,
    atmoSun: 0xfff0c8,
    atmoDensity: 0.00072,
    atmoHeightFalloff: 0.028,
  },
  twilight: {
    zenith: '#0f1035',
    midSky: '#3b2466',
    horizon: '#e86872',
    sunColor: '#ff966b',
    sunDir: [0.58, 0.10, 0.42],
    starAmount: 1.0,
    celBandMix: 0.38,
    cloudTop: 0xc287ba,
    cloudBottom: 0x3f295c,
    cloudInk: 0x161129,
    roadSkyReflect: 0x7c54a8,
    roadSunSpec: 0xff9e75,
    atmoNear: 0x6a437a,
    atmoFar: 0x261d4a,
    atmoSun: 0xff8a6b,
    atmoDensity: 0.00225,
    atmoHeightFalloff: 0.024,
  },
};

export function setWorldAtmoPreset(moodOrBool, sunDirVec = null) {
  const mood = normalizeAtmoMood(moodOrBool);
  const p = WORLD_ATMO_PRESETS[mood];
  _atmoUniforms.uAtmoNearColor.value.setHex(p.atmoNear);
  _atmoUniforms.uAtmoFarColor.value.setHex(p.atmoFar);
  _atmoUniforms.uAtmoSunColor.value.setHex(p.atmoSun);
  _atmoUniforms.uAtmoDensity.value = p.atmoDensity;
  _atmoUniforms.uAtmoHeightFalloff.value = p.atmoHeightFalloff;
  if (sunDirVec) _atmoUniforms.uAtmoSunDir.value.copy(sunDirVec).normalize();
  return mood;
}

function _patchAerialHaze(mat) {
  const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.customProgramCacheKey = () => prevKey + '|ghr-atmo-haze-v1';
  const prevCompile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    Object.assign(shader.uniforms, _atmoUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\nvarying vec3 vAtmoWorldPos;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 atmoWp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          atmoWp = instanceMatrix * atmoWp;
        #endif
        vAtmoWorldPos = (modelMatrix * atmoWp).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', `#include <fog_pars_fragment>
        varying vec3 vAtmoWorldPos;
        uniform vec3 uAtmoNearColor;
        uniform vec3 uAtmoFarColor;
        uniform vec3 uAtmoSunColor;
        uniform vec3 uAtmoSunDir;
        uniform float uAtmoDensity;
        uniform float uAtmoHeightFalloff;
        uniform float uAtmoBaseHeight;`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        vec3 atmoToFrag = vAtmoWorldPos - cameraPosition;
        float atmoDist = length(atmoToFrag);
        vec3 atmoDir = atmoToFrag / max(atmoDist, 0.0001);
        float heightFactor = exp(-max(0.0, vAtmoWorldPos.y - uAtmoBaseHeight) * uAtmoHeightFalloff);
        float distFog = 1.0 - exp(-atmoDist * uAtmoDensity * mix(0.24, 1.15, heightFactor));
        float atmoFactor = clamp(distFog, 0.0, 0.62);
        vec3 atmoCol = mix(uAtmoNearColor, uAtmoFarColor, smoothstep(0.0, 1.0, atmoFactor));
        float sunScatter = pow(max(dot(atmoDir, uAtmoSunDir), 0.0001), 6.0);
        atmoCol = mix(atmoCol, uAtmoSunColor, sunScatter * 0.35);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, atmoCol, atmoFactor);
      #endif`);
  };
  return mat;
}

function _injectSlipstreamWake(mat, bendStrength = 0.42, baseSway = 0.14) {
  mat.customProgramCacheKey = () => `gh-slipstream-${bendStrength.toFixed(3)}-${baseSway.toFixed(3)}`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = _windUniform;
    shader.uniforms.uCarWakePos = _carWakePos;
    shader.uniforms.uCarWakeVel = _carWakeVel;
    shader.vertexShader =
      'uniform float uWindTime;\nuniform vec3 uCarWakePos;\nuniform vec3 uCarWakeVel;\n' +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float hFactor = max(0.0, transformed.y);
      float windPhase = uWindTime * 2.2 + position.x * 0.8;
      vec3 worldInst = vec3(0.0);
      #ifdef USE_INSTANCING
        worldInst = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        windPhase += worldInst.x * 0.14 + worldInst.z * 0.12;
      #else
        worldInst = (modelMatrix * vec4(transformed, 1.0)).xyz;
      #endif
      float sway = sin(windPhase) * hFactor * ${baseSway.toFixed(3)};
      transformed.x += sway;
      transformed.z += cos(windPhase * 0.85) * hFactor * ${(baseSway * 0.55).toFixed(3)};
      // Real-time car slipstream vortex bend (pushes sunflowers, wheat & grass away + trails behind car!)
      vec2 toPlant = worldInst.xz - uCarWakePos.xz;
      float d2 = dot(toPlant, toPlant);
      float wakeSpd = uCarWakeVel.y;
      if (d2 < 105.0 && wakeSpd > 0.08) {
        float dist = sqrt(max(0.25, d2));
        float falloff = smoothstep(10.2, 1.6, dist) * wakeSpd;
        float _tpLen = length(toPlant);
        vec2 pushDir = _tpLen > 0.001 ? toPlant / _tpLen : vec2(1.0, 0.0);
        float _vLen = length(uCarWakeVel.xz);
        vec2 _velDir = _vLen > 0.001 ? uCarWakeVel.xz / _vLen : vec2(0.0, 0.0);
        vec2 vortex = pushDir * 0.72 + _velDir * 0.55;
        float flutter = 0.82 + 0.28 * sin(uWindTime * 19.0 + dist * 2.4);
        float bend = falloff * hFactor * ${bendStrength.toFixed(3)} * flutter;
        vec2 localVortex = vortex;
        #ifdef USE_INSTANCING
          vec2 c0 = vec2(instanceMatrix[0][0], instanceMatrix[0][2]);
          vec2 c2 = vec2(instanceMatrix[2][0], instanceMatrix[2][2]);
          localVortex = vec2(dot(vortex, c0) / max(0.01, dot(c0, c0)), dot(vortex, c2) / max(0.01, dot(c2, c2)));
        #else
          vec2 m0 = vec2(modelMatrix[0][0], modelMatrix[0][2]);
          vec2 m2 = vec2(modelMatrix[2][0], modelMatrix[2][2]);
          localVortex = vec2(dot(vortex, m0) / max(0.01, dot(m0, m0)), dot(vortex, m2) / max(0.01, dot(m2, m2)));
        #endif
        transformed.x += localVortex.x * bend;
        transformed.z += localVortex.y * bend;
        transformed.y -= abs(bend) * 0.22;
      }`
    );
  };
  return mat;
}

export function resetGoldenHarvestAnimations() {
  _animatedWindmills.length = 0;
  _animatedBirds.length = 0;
  _perchedBirdFlocks.length = 0;
  _animatedFlags.length = 0;
}

export function resetPerchedBirdFlocks() {
  for (let i = 0; i < _perchedBirdFlocks.length; i++) {
    const fl = _perchedBirdFlocks[i];
    fl.startled = false;
    fl.flightTime = 0;
    fl._lastTimeSec = undefined;
    for (let j = 0; j < fl.birds.length; j++) {
      const b = fl.birds[j];
      b.group.position.copy(b.perchPos);
      b.group.rotation.set(0, b.perchYaw, 0);
      b.wingL.rotation.z = 0.08;
      b.wingR.rotation.z = -0.08;
    }
  }
}

export function updateGoldenHarvestAnimations(timeSec, playerPos = null, playerVel = null, backfirePop = false) {
  _windUniform.value = timeSec;
  let spdNorm = 0;
  if (playerPos) {
    _carWakePos.value.copy(playerPos);
  }
  if (playerVel) {
    const spd = Math.hypot(playerVel.x || 0, playerVel.z || 0);
    spdNorm = Math.min(1.45, spd / 32.0);
    _carWakeVel.value.set(playerVel.x || 0, spdNorm, playerVel.z || 0);
  } else {
    _carWakeVel.value.set(0, 0, 0);
  }

  for (let i = 0; i < _animatedWindmills.length; i++) {
    _animatedWindmills[i].rotation.z = -timeSec * 0.85 - i * 0.7;
  }
  for (let i = 0; i < _animatedBirds.length; i++) {
    const b = _animatedBirds[i];
    const ang = b.baseAng + timeSec * b.speed;
    b.group.position.set(
      b.cx + Math.cos(ang) * b.rad,
      b.cy + Math.sin(timeSec * 1.4 + i) * 1.6,
      b.cz + Math.sin(ang) * b.rad
    );
    b.group.rotation.y = -ang;
    const flap = Math.sin(timeSec * b.flapSpeed + i * 1.7) * 0.52;
    b.wingL.rotation.z = flap;
    b.wingR.rotation.z = -flap;
  }

  // Update fluttering rally flags (ambient breeze + sharp slipstream whip when car blasts past!)
  for (let i = 0; i < _animatedFlags.length; i++) {
    const fl = _animatedFlags[i];
    let whip = 0;
    if (playerPos && spdNorm > 0.12) {
      const dx = fl.worldPos.x - playerPos.x;
      const dz = fl.worldPos.z - playerPos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 196) {
        whip = (1.0 - Math.sqrt(d2) / 14.0) * spdNorm;
      }
    }
    fl.whipSmooth += (whip - fl.whipSmooth) * 0.18;
    const freq = 5.4 + fl.whipSmooth * 18.0;
    const amp = 0.16 + fl.whipSmooth * 0.52;
    fl.pivot.rotation.y = Math.sin(timeSec * freq + fl.phase) * amp;
    fl.pivot.rotation.z = Math.cos(timeSec * freq * 0.72 + fl.phase) * (0.04 + fl.whipSmooth * 0.16);
  }

  // Update startled fence-perched bird flocks!
  for (let i = 0; i < _perchedBirdFlocks.length; i++) {
    const fl = _perchedBirdFlocks[i];
    if (!fl.startled && playerPos) {
      const dx = fl.origin.x - playerPos.x;
      const dz = fl.origin.z - playerPos.z;
      const triggerR = backfirePop ? 42.0 : 29.0;
      if (dx * dx + dz * dz < triggerR * triggerR && spdNorm > 0.15) {
        fl.startled = true;
        fl.flightTime = 0.001;
      }
    }
    if (fl.startled) {
      const birdDt = (fl._lastTimeSec !== undefined)
        ? Math.min(0.05, Math.max(0.001, timeSec - fl._lastTimeSec))
        : 0.0165;
      fl._lastTimeSec = timeSec;
      fl.flightTime += birdDt;
      const t = fl.flightTime;
      for (let j = 0; j < fl.birds.length; j++) {
        const b = fl.birds[j];
        const bt = Math.max(0, t - b.delay);
        if (bt <= 0) continue;
        const climb = bt * (4.6 + b.climbRate) + Math.sin(bt * 3.2 + j) * 0.45;
        b.group.position.set(
          b.perchPos.x + b.dirX * bt * b.flySpeed,
          b.perchPos.y + climb,
          b.perchPos.z + b.dirZ * bt * b.flySpeed
        );
        b.group.rotation.y = Math.atan2(b.dirX, b.dirZ);
        b.group.rotation.x = -0.32 * Math.exp(-bt * 0.6);
        const flap = Math.sin(timeSec * 22.0 + j * 1.9) * 0.82;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      }
      // Reset flock quietly once player is far away (> 95m) so it can trigger again next lap!
      if (t > 6.5 && playerPos) {
        const dx = fl.origin.x - playerPos.x;
        const dz = fl.origin.z - playerPos.z;
        if (dx * dx + dz * dz > 9000) {
          fl.startled = false;
          fl.flightTime = 0;
          fl._lastTimeSec = undefined;
          for (let j = 0; j < fl.birds.length; j++) {
            const b = fl.birds[j];
            b.group.position.copy(b.perchPos);
            b.group.rotation.set(0, b.perchYaw, 0);
          }
        }
      }
    } else {
      // Subtle idle head-bob while perched on the honey-oak fence!
      for (let j = 0; j < fl.birds.length; j++) {
        const b = fl.birds[j];
        b.group.position.y = b.perchPos.y + Math.abs(Math.sin(timeSec * 2.4 + j * 2.1 + i)) * 0.04;
      }
    }
  }
}

let _cachedToonGradientMap = null;
export function createToonGradientMap() {
  if (_cachedToonGradientMap) return _cachedToonGradientMap;
  const data = new Uint8Array([
     74,  84, 104, 255,
    118, 126, 140, 255,
    168, 170, 172, 255,
    212, 210, 202, 255,
    240, 238, 226, 255,
    255, 254, 246, 255,
  ]);
  const tex = new THREE.DataTexture(data, 6, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  tex.userData.shared = true;
  _cachedToonGradientMap = tex;
  return tex;
}

/**
 * Exact GLSL Cartoon Sky Dome from Golden Harvest 3D (TSLShaders.js) with Day / Sunset support!
 */
export function createGoldenHarvestSkyDome() {
  const uniforms = {
    uZenith: { value: new THREE.Color('#2a184b') },
    uMidSky: { value: new THREE.Color('#b84b5c') },
    uHorizon: { value: new THREE.Color('#ff9e4a') },
    uSunDir: { value: new THREE.Vector3(0.55, 0.24, 0.45).normalize() },
    uSunColor: { value: new THREE.Color('#ffd982') },
    uTime: { value: 0.0 },
    uStarAmount: { value: 0.14 },
    uCelBandMix: { value: 0.34 },
  };

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uStarAmount;
      uniform float uCelBandMix;
      varying vec3 vDir;

      float skyHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        // Cartoon cel-banded sky gradient blended smoothly with painter ramp
        float hCel = floor(h * 7.0 + 0.5) / 7.0;
        float hBlend = mix(h, hCel, uCelBandMix);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.26, hBlend));
        col = mix(col, uZenith, smoothstep(0.22, 0.78, hBlend));
        vec3 sDir = normalize(uSunDir);
        float cosT = max(dot(d, sDir), 0.0001);
        float sunUp = smoothstep(-0.08, 0.18, sDir.y);

        float horizonBand = 1.0 - smoothstep(0.0, 0.24, h);
        float sunHazeBias = 0.32 + cosT * cosT * 0.68;
        vec3 warmHaze = mix(uHorizon, vec3(1.0, 0.91, 0.68), 0.50);
        col = mix(col, warmHaze, horizonBand * sunHazeBias * 0.36 * sunUp);

        vec3 delta = d - sDir * cosT;
        vec3 dN = delta / max(length(delta), 0.001);
        float rA = sin(dN.x * 7.0 + dN.y * 5.0 + uTime * 0.18) * 0.5 + 0.5;
        float rB = cos(dN.y * 8.5 - dN.z * 6.0 - uTime * 0.12) * 0.5 + 0.5;
        float rayPat = smoothstep(0.42, 0.88, rA * 0.6 + rB * 0.4);
        float rayCone = smoothstep(0.68, 0.96, cosT) * (1.0 - smoothstep(0.986, 0.996, cosT));
        float beams = rayPat * rayCone * smoothstep(-0.02, 0.14, d.y) * 0.30;

        // Soft painterly high-altitude cirrus wisps painted seamlessly across the sky dome
        if (h > 0.06) {
          vec2 cUv = d.xz / (h + 0.28);
          float w1 = sin(cUv.x * 1.4 + uTime * 0.015 + sin(cUv.y * 1.9) * 0.7) * 0.5 + 0.5;
          float w2 = cos(cUv.y * 2.6 - uTime * 0.01 + cos(cUv.x * 2.2) * 0.6) * 0.5 + 0.5;
          float cirrus = smoothstep(0.56, 0.92, w1 * 0.58 + w2 * 0.42) * smoothstep(0.06, 0.26, h) * (1.0 - smoothstep(0.55, 0.92, h));
          vec3 cirrusCol = mix(vec3(1.0, 0.98, 0.94), uSunColor, 0.30 + 0.35 * cosT);
          col = mix(col, cirrusCol, cirrus * 0.24);
        }
        float halo = smoothstep(0.86, 0.992, cosT) * 0.40 + pow(cosT, 8.0) * 0.28;
        float disc = smoothstep(0.9935, 0.9968, cosT) * 1.65;
        col += uSunColor * (halo + disc + beams) * sunUp;

        // Crisp stylized twinkling twilight stars in upper sky dome
        if (uStarAmount > 0.01 && h > 0.16) {
          vec2 sUv = d.xz / (h + 0.35);
          vec2 cell = floor(sUv * 26.0);
          vec2 f = fract(sUv * 26.0) - 0.5;
          float rnd = skyHash(cell);
          if (rnd > 0.91) {
            float tw = 0.55 + 0.45 * sin(uTime * (2.6 + rnd * 4.5) + rnd * 40.0);
            float starDot = smoothstep(0.16, 0.02, length(f)) * tw;
            float elevMask = smoothstep(0.16, 0.42, h);
            vec3 starCol = mix(vec3(1.0, 0.95, 0.82), vec3(0.76, 0.92, 1.0), fract(rnd * 13.7));
            col += starCol * starDot * elevMask * uStarAmount * 1.15;
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(520, 28, 18), material);
  mesh.name = 'GoldenHarvestSkyDome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.userData.uniforms = uniforms;
  return mesh;
}

/**
 * Exact 16 Fluffy Multi-Puff Cartoon Clouds with Sky-Blue Undersides & #2f3b4a Ink Outlines!
 */
export function createGoldenHarvestClouds() {
  const group = new THREE.Group();
  group.name = 'GoldenHarvestClouds';

  const puffGeo = new THREE.SphereGeometry(1, 14, 10);
  const posAttr = puffGeo.attributes.position;
  const cols = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const t = Math.max(0, Math.min(1, (y + 0.85) / 1.5));
    cols[i * 3] = 0.78 + 0.22 * t;
    cols[i * 3 + 1] = 0.87 + 0.13 * t;
    cols[i * 3 + 2] = 0.97 + 0.03 * t;
  }
  puffGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  const cloudMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const inkMat = new THREE.MeshBasicMaterial({ color: 0x3a5169, side: THREE.BackSide, fog: false });

  const clouds = [];
  for (let i = 0; i < 18; i++) {
    const cGrp = new THREE.Group();
    const puffs = 5 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const tSpan = (p / Math.max(1, puffs - 1)) * 2.0 - 1.0; // -1..+1
      const arch = 1.0 - tSpan * tSpan * 0.65; // taller cumulus dome in center, tapered wings
      const s = (4.2 + ((i + p * 2) % 3) * 1.6) * (0.72 + 0.42 * arch);
      const px = tSpan * (puffs * 2.8);
      const py = arch * 2.4 + ((p % 2) * 0.55);
      const pz = (((p * 13 + i) % 5) - 2) * 1.4;

      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.scale.set(s * 1.55, s * (0.58 + 0.24 * arch), s * 1.15);
      m.position.set(px, py, pz);
      cGrp.add(m);
    }
    const ang = (i / 18) * Math.PI * 2 + 0.15;
    const rad = 110 + (i % 4) * 78;
    const cx = Math.cos(ang) * rad;
    const cy = 62 + (i % 3) * 16;
    const cz = Math.sin(ang) * rad;
    cGrp.position.set(cx, cy, cz);
    cGrp.rotation.y = ang + 0.4;
    group.add(cGrp);
    clouds.push({ grp: cGrp, ox: cx, oy: cy, oz: cz, speed: 1.4 + (i % 4) * 0.55 });
  }

  const _cTop = new THREE.Color();
  const _cBot = new THREE.Color();
  const _cMix = new THREE.Color();
  group.userData.cloudMat = cloudMat;
  group.userData.inkMat = inkMat;
  group.userData.setMoodColors = (topHex, botHex, inkHex) => {
    _cTop.setHex(topHex);
    _cBot.setHex(botHex);
    const colAttr = puffGeo.attributes.color;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const t = Math.max(0, Math.min(1, (y + 0.85) / 1.5));
      _cMix.copy(_cBot).lerp(_cTop, t);
      colAttr.setXYZ(i, _cMix.r, _cMix.g, _cMix.b);
    }
    colAttr.needsUpdate = true;
    cloudMat.color.setHex(0xffffff);
    if (inkHex !== undefined) inkMat.color.setHex(inkHex);
  };
  group.userData.update = (timeSec, playerPos) => {
    const px = playerPos ? playerPos.x : 0;
    const pz = playerPos ? playerPos.z : 0;
    for (let i = 0; i < clouds.length; i++) {
      const cl = clouds[i];
      const driftX = ((cl.ox + timeSec * cl.speed + 360) % 720) - 360;
      cl.grp.position.set(px + driftX, cl.oy, pz + cl.oz);
    }
  };
  return group;
}

/**
 * 1024px Lush Stylized Meadow Grass Texture (sunlit emerald bands + tiny wildflowers!)
 */
export function createMeadowGrassTexture(size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) {
    const fb = new THREE.DataTexture(new Uint8Array([0x5b, 0xb3, 0x42, 0xff]), 1, 1, THREE.RGBAFormat);
    fb.colorSpace = THREE.SRGBColorSpace;
    fb.wrapS = fb.wrapT = THREE.RepeatWrapping;
    fb.needsUpdate = true;
    return fb;
  }

  // Warm sunlit olive-sage meadow base (rich painterly tone, zero flat neon green)
  ctx.fillStyle = '#759f48';
  ctx.fillRect(0, 0, size, size);

  // Soft wind-swept sunlit meadow, clover-sage & warm golden-hay mottling (periodic wrap)
  for (let i = 0; i < 130; i++) {
    const x = (i * 271 + 47) % size;
    const y = (i * 389 + 91) % size;
    const rad = 52 + (i % 6) * 26;
    const drawPatch = (px, py) => {
      const g = ctx.createRadialGradient(px, py, 6, px, py, rad);
      if (i % 4 === 0) {
        g.addColorStop(0, 'rgba(174, 194, 92, 0.30)');
        g.addColorStop(1, 'rgba(174, 194, 92, 0)');
      } else if (i % 4 === 1) {
        g.addColorStop(0, 'rgba(84, 122, 54, 0.26)');
        g.addColorStop(1, 'rgba(84, 122, 54, 0)');
      } else if (i % 4 === 2) {
        g.addColorStop(0, 'rgba(208, 194, 108, 0.24)');
        g.addColorStop(1, 'rgba(208, 194, 108, 0)');
      } else {
        g.addColorStop(0, 'rgba(108, 148, 66, 0.25)');
        g.addColorStop(1, 'rgba(108, 148, 66, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    };
    drawPatch(x, y);
    if (x < rad) drawPatch(x + size, y);
    if (x > size - rad) drawPatch(x - size, y);
    if (y < rad) drawPatch(x, y + size);
    if (y > size - rad) drawPatch(x, y - size);
  }

  // Painterly curved grass blade strokes (organic tilted wisps instead of blocky rectangles)
  ctx.lineCap = 'round';
  for (let i = 0; i < 3200; i++) {
    const x = (i * 197 + (i % 11) * 29) % size;
    const y = (i * 331 + (i % 7) * 43) % size;
    const len = 8 + (i % 10);
    const tilt = ((i % 9) - 4) * 1.4;
    ctx.strokeStyle = i % 4 === 0
      ? 'rgba(164, 192, 92, 0.58)'
      : (i % 4 === 1 ? 'rgba(88, 126, 54, 0.52)' : (i % 4 === 2 ? 'rgba(198, 188, 102, 0.48)' : 'rgba(128, 166, 74, 0.50)'));
    ctx.lineWidth = 1.6 + (i % 3) * 0.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + tilt * 0.5, y - len * 0.55, x + tilt, y - len);
    ctx.stroke();
  }

  // Subtle sunlit meadow wildflower clusters (chamomile white & warm buttercup gold)
  for (let i = 0; i < 150; i++) {
    const x = (i * 421 + 37) % size;
    const y = (i * 257 + 83) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 249, 224, 0.82)' : (i % 3 === 1 ? 'rgba(252, 222, 96, 0.78)' : 'rgba(235, 212, 134, 0.65)');
    ctx.beginPath();
    ctx.arc(x, y, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(64, 64);
  tex.anisotropy = 8;
  return tex;
}

/**
 * 1024px Hand-Painted Country Dirt & Gravel Rally Road Texture (Golden Harvest Soil + Crisp Tire Ruts!)
 */
export function createCountryRallyRoadTextures(size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) {
    const fb = new THREE.DataTexture(new Uint8Array([0xc8, 0x9b, 0x62, 0xff]), 1, 1, THREE.RGBAFormat);
    fb.colorSpace = THREE.SRGBColorSpace;
    fb.wrapS = fb.wrapT = THREE.RepeatWrapping;
    fb.needsUpdate = true;
    return { map: fb };
  }
  ctx.clearRect(0, 0, size, size);

  // Seamless periodic organic wavy road edges (zero straight knife-edge cut!)
  const STEPS = 128;
  const leftEdgeX = (y) => {
    const t = (y / size) * Math.PI * 2;
    return size * (
      0.095
      + 0.022 * Math.sin(t * 2.0 + 0.3)
      + 0.013 * Math.sin(t * 5.0 + 1.2)
      + 0.007 * Math.cos(t * 9.0 + 0.5)
    );
  };
  const rightEdgeX = (y) => {
    const t = (y / size) * Math.PI * 2;
    return size * (
      0.905
      - 0.022 * Math.sin(t * 2.0 + 1.9)
      - 0.013 * Math.sin(t * 5.0 + 2.8)
      - 0.007 * Math.cos(t * 9.0 + 2.1)
    );
  };

  const traceWavyRoad = (padPx) => {
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const y = (i / STEPS) * size;
      const x = leftEdgeX(y) - padPx;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = STEPS; i >= 0; i--) {
      const y = (i / STEPS) * size;
      const x = rightEdgeX(y) + padPx;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  // Layer 1: Wide multi-pass feathered dusty earth & olive-soil verge (zero hard cutout border!)
  traceWavyRoad(34);
  ctx.fillStyle = 'rgba(148, 118, 66, 0.14)';
  ctx.fill();

  traceWavyRoad(24);
  ctx.fillStyle = 'rgba(154, 112, 58, 0.28)';
  ctx.fill();

  traceWavyRoad(14);
  ctx.fillStyle = 'rgba(158, 108, 54, 0.52)';
  ctx.fill();

  traceWavyRoad(6);
  ctx.fillStyle = 'rgba(166, 114, 58, 0.78)';
  ctx.fill();

  // Layer 2: Natural compacted earthy shoulder
  traceWavyRoad(0);
  ctx.fillStyle = '#ba8347';
  ctx.fill();

  // Clip interior to rich tactile sunlit gravel & compacted harvest clay
  ctx.save();
  traceWavyRoad(-6);
  ctx.fillStyle = '#dca964';
  ctx.fill();
  ctx.clip();

  // Organic mottled earth & dry gravel patches (breaks up flat stripe look!)
  for (let i = 0; i < 85; i++) {
    const px = size * 0.10 + ((i * 211 + (i % 7) * 37) % Math.round(size * 0.80));
    const py = (i * 317 + 29) % size;
    const pr = 34 + (i % 5) * 18;
    const drawSoil = (sx, sy) => {
      const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, pr);
      if (i % 3 === 0) {
        sg.addColorStop(0, 'rgba(244, 214, 158, 0.28)');
        sg.addColorStop(1, 'rgba(244, 214, 158, 0)');
      } else if (i % 3 === 1) {
        sg.addColorStop(0, 'rgba(164, 108, 52, 0.24)');
        sg.addColorStop(1, 'rgba(164, 108, 52, 0)');
      } else {
        sg.addColorStop(0, 'rgba(196, 146, 84, 0.22)');
        sg.addColorStop(1, 'rgba(196, 146, 84, 0)');
      }
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, pr, 0, Math.PI * 2);
      ctx.fill();
    };
    drawSoil(px, py);
    if (py < pr) drawSoil(px, py + size);
    if (py > size - pr) drawSoil(px, py - size);
  }

  // Subtle sunlit sandy shoulder warmth inside the border
  const shoulderGradL = ctx.createLinearGradient(size * 0.08, 0, size * 0.24, 0);
  shoulderGradL.addColorStop(0, 'rgba(184, 122, 58, 0.42)');
  shoulderGradL.addColorStop(1, 'rgba(226, 174, 98, 0)');
  ctx.fillStyle = shoulderGradL;
  ctx.fillRect(0, 0, size * 0.26, size);

  const shoulderGradR = ctx.createLinearGradient(size * 0.92, 0, size * 0.76, 0);
  shoulderGradR.addColorStop(0, 'rgba(184, 122, 58, 0.42)');
  shoulderGradR.addColorStop(1, 'rgba(226, 174, 98, 0)');
  ctx.fillStyle = shoulderGradR;
  ctx.fillRect(size * 0.74, 0, size * 0.26, size);

  // Clean sunlit sandy-cream center crown gently weaving along the road
  const drawWavyBand = (centerFrac, widthFrac, ampFrac, phase, fillStyle) => {
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const y = (i / STEPS) * size;
      const t = (y / size) * Math.PI * 2;
      const cx = size * (centerFrac + ampFrac * Math.sin(t * 2.0 + phase));
      const x = cx - size * widthFrac * 0.5;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    for (let i = STEPS; i >= 0; i--) {
      const y = (i / STEPS) * size;
      const t = (y / size) * Math.PI * 2;
      const cx = size * (centerFrac + ampFrac * Math.sin(t * 2.0 + phase));
      const x = cx + size * widthFrac * 0.5;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = fillStyle;
    ctx.fill();
  };

  drawWavyBand(0.50, 0.24, 0.010, 0.4, 'rgba(244, 211, 148, 0.72)');
  drawWavyBand(0.50, 0.14, 0.010, 0.4, 'rgba(250, 224, 170, 0.55)');

  // Organic compacted wheel-rut channels (smooth longitudinal ribbons, ZERO horizontal bars!)
  for (const [rutFrac, ph] of [[0.30, 0.2], [0.70, 1.4]]) {
    drawWavyBand(rutFrac, 0.145, 0.008, ph, 'rgba(196, 134, 66, 0.58)');
    drawWavyBand(rutFrac, 0.088, 0.008, ph, 'rgba(176, 114, 52, 0.62)');
    drawWavyBand(rutFrac, 0.042, 0.008, ph, 'rgba(156, 96, 40, 0.45)');
  }

  // Subtle longitudinal hand-painted soil brush streaks (vertical, periodic wrap)
  for (let i = 0; i < 110; i++) {
    const x = size * 0.14 + ((i * 173 + (i % 5) * 31) % Math.round(size * 0.72));
    const y = (i * 229 + 19) % size;
    const len = 70 + (i % 6) * 28;
    const w = 3 + (i % 4) * 1.5;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(252, 232, 186, 0.14)' : 'rgba(154, 96, 42, 0.12)';
    ctx.fillRect(x, y, w, len);
    if (y + len > size) {
      ctx.fillRect(x, 0, w, (y + len) - size);
    }
  }

  // Fine tactile gravel grain, sunlit quartz flecks & compacted dirt pebbles (1600 micro-stones!)
  for (let i = 0; i < 1600; i++) {
    const x = size * 0.10 + ((i * 193 + (i % 13) * 29) % Math.round(size * 0.80));
    const y = (i * 269 + (i % 17) * 19) % size;
    const isBig = (i % 9) === 0;
    const rx = isBig ? (2.4 + (i % 4) * 0.85) : (1.0 + (i % 3) * 0.55);
    const ry = isBig ? (1.7 + (i % 3) * 0.65) : (0.85 + (i % 2) * 0.5);
    ctx.fillStyle = i % 4 === 0
      ? 'rgba(248, 230, 192, 0.72)'
      : (i % 4 === 1 ? 'rgba(166, 112, 58, 0.62)' : (i % 4 === 2 ? 'rgba(128, 82, 42, 0.55)' : 'rgba(218, 178, 120, 0.58)'));
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (i % 7) * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle diagonal gravel-tire scrub ripples inside the ruts
  for (let i = 0; i < 90; i++) {
    const sideRut = (i % 2 === 0 ? 0.30 : 0.70) * size + ((i % 7) - 3) * 9;
    const y = (i * 137 + 11) % size;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(138, 86, 38, 0.16)' : 'rgba(246, 222, 176, 0.14)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(sideRut - 14, y);
    ctx.lineTo(sideRut + 14, y + 6);
    ctx.stroke();
  }

  ctx.restore();

  // Scattered loose dusty pebbles right along the wavy dirt verge for organic realism!
  for (let i = 0; i < 56; i++) {
    const y = (i / 56) * size + (i % 3) * 5;
    const side = i % 2 === 0 ? -1 : 1;
    const base = side < 0 ? leftEdgeX(y % size) : rightEdgeX(y % size);
    const px = base + side * (4 + (i % 5) * 3.5);
    const rad = 2.2 + (i % 3) * 1.3;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(168, 114, 56, 0.75)' : 'rgba(218, 166, 98, 0.72)';
    ctx.beginPath();
    ctx.arc(px, y % size, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.ClampToEdgeWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  return { map };
}

/**
 * Hand-painted Golden Harvest Cartoon Wheat Stalk & Plump Ear Texture!
 */
function createWheatStalkTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');

  // Vertical gradient: fresh olive-green stem -> golden straw -> bright honey-gold wheat ear
  const g = ctx.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0.00, '#6a9432');
  g.addColorStop(0.38, '#bfa83b');
  g.addColorStop(0.54, '#e8b632');
  g.addColorStop(0.84, '#ffd74f');
  g.addColorStop(1.00, '#fff099');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);

  // Crisp comic grain-kernel chevron lines on the upper ear (y: 6..62)
  ctx.strokeStyle = '#9c6314';
  ctx.lineWidth = 3;
  for (let y = 12; y <= 58; y += 9) {
    ctx.beginPath();
    ctx.moveTo(8, y + 4);
    ctx.lineTo(32, y - 3);
    ctx.lineTo(56, y + 4);
    ctx.stroke();
  }
  // Subtle dark border along left/right edges for crisp cartoon readability
  ctx.fillStyle = 'rgba(66, 40, 10, 0.45)';
  ctx.fillRect(0, 0, 4, 128);
  ctx.fillRect(60, 0, 4, 128);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Sculpted Golden Harvest Multi-Stalk Wheat Cluster Geometry (ported from WheatField.js — ZERO CONES!)
 */
function buildSculptedWheatClusterGeometry() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOff = 0;

  const addCurvedEar = ({ ox, oz, rotY, h, lean, earBulge }) => {
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const rings = [
      { y: 0.00, w: 0.042, bend: 0.00, v: 0.00 },
      { y: 0.44, w: 0.034, bend: 0.07, v: 0.44 },
      { y: 0.60, w: 0.095 * earBulge, bend: 0.16, v: 0.58 },
      { y: 0.84, w: 0.112 * earBulge, bend: 0.34, v: 0.84 },
      { y: 1.04, w: 0.014, bend: 0.50, v: 1.00 },
    ];
    for (let plane = 0; plane < 2; plane++) {
      const pAngle = rotY + plane * (Math.PI * 0.5);
      const px = Math.cos(pAngle);
      const pz = Math.sin(pAngle);
      const nx = -pz;
      const nz = px;
      const baseIdx = vOff;
      for (let r = 0; r < rings.length; r++) {
        const rg = rings[r];
        const cy = rg.y * h;
        const bx = ox + cosR * rg.bend * lean;
        const bz = oz + sinR * rg.bend * lean;
        const hw = rg.w;
        positions.push(bx - px * hw, cy, bz - pz * hw);
        normals.push(nx, 0.48, nz);
        uvs.push(0.0, rg.v);
        positions.push(bx + px * hw, cy, bz + pz * hw);
        normals.push(nx, 0.48, nz);
        uvs.push(1.0, rg.v);
        vOff += 2;
      }
      for (let r = 0; r < rings.length - 1; r++) {
        const a = baseIdx + r * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };

  const addLeaf = ({ ox, oz, rotY, len, hStart }) => {
    const dirX = Math.cos(rotY);
    const dirZ = Math.sin(rotY);
    const sideX = -dirZ;
    const sideZ = dirX;
    const baseIdx = vOff;
    const pts = [
      { t: 0.0, y: hStart, w: 0.06, v: 0.05 },
      { t: 0.5, y: hStart + 0.24, w: 0.048, v: 0.22 },
      { t: 1.0, y: hStart + 0.12, w: 0.008, v: 0.35 },
    ];
    for (const p of pts) {
      const cx = ox + dirX * p.t * len;
      const cz = oz + dirZ * p.t * len;
      positions.push(cx - sideX * p.w, p.y, cz - sideZ * p.w);
      normals.push(0, 0.9, 0.2);
      uvs.push(0.05, p.v);
      positions.push(cx + sideX * p.w, p.y, cz + sideZ * p.w);
      normals.push(0, 0.9, 0.2);
      uvs.push(0.95, p.v);
      vOff += 2;
    }
    for (let i = 0; i < 2; i++) {
      const a = baseIdx + i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };

  // 5 graceful arching stalks per tuft so fields look lush, feathery & unmistakably wheat!
  const ears = [
    { ox: 0.00, oz: 0.00, rotY: 0.2, h: 1.38, lean: 0.72, earBulge: 1.08 },
    { ox: 0.22, oz: 0.14, rotY: 1.4, h: 1.26, lean: 0.88, earBulge: 1.00 },
    { ox: -0.20, oz: 0.16, rotY: 2.6, h: 1.32, lean: 0.82, earBulge: 1.04 },
    { ox: 0.16, oz: -0.22, rotY: 4.0, h: 1.20, lean: 0.90, earBulge: 0.96 },
    { ox: -0.18, oz: -0.18, rotY: 5.2, h: 1.28, lean: 0.78, earBulge: 1.02 },
  ];
  const leaves = [
    { ox: 0.0, oz: 0.0, rotY: 0.7, len: 0.62, hStart: 0.22 },
    { ox: 0.0, oz: 0.0, rotY: 2.8, len: 0.58, hStart: 0.26 },
    { ox: 0.0, oz: 0.0, rotY: 4.9, len: 0.60, hStart: 0.20 },
  ];
  for (const e of ears) addCurvedEar(e);
  for (const l of leaves) addLeaf(l);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 512px Hand-Painted Stylized Cartoon Honey-Oak Wood Grain Texture (for detailed ranch fences & timber!)
 */
function createRanchWoodTexture(size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');

  // Warm sunlit honey-oak base
  ctx.fillStyle = '#d99a50';
  ctx.fillRect(0, 0, size, size);

  // Top sunlit edge bevel & bottom warm shadow bevel for crisp 3D plank depth
  const gBevel = ctx.createLinearGradient(0, 0, 0, size);
  gBevel.addColorStop(0.00, 'rgba(255, 232, 182, 0.34)');
  gBevel.addColorStop(0.14, 'rgba(255, 232, 182, 0.04)');
  gBevel.addColorStop(0.84, 'rgba(116, 66, 24, 0.06)');
  gBevel.addColorStop(1.00, 'rgba(102, 54, 18, 0.34)');
  ctx.fillStyle = gBevel;
  ctx.fillRect(0, 0, size, size);

  // Flowing horizontal hand-painted wood grain fibers
  for (let i = 0; i < 42; i++) {
    const baseY = (i / 42) * size;
    const amp = 4 + (i % 4) * 2.5;
    const freq = 1 + (i % 3);
    const phase = i * 0.9;
    ctx.beginPath();
    for (let x = 0; x <= size; x += 16) {
      const y = baseY + Math.sin((x / size) * Math.PI * 2 * freq + phase) * amp;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(248, 212, 146, 0.32)' : 'rgba(136, 78, 30, 0.26)';
    ctx.lineWidth = 2.0 + (i % 3) * 1.4;
    ctx.stroke();
  }

  // Stylized cartoon oak wood knots
  const knots = [
    { x: 118, y: 146, rx: 32, ry: 12 },
    { x: 356, y: 342, rx: 28, ry: 10 },
    { x: 248, y: 446, rx: 22, ry: 8 },
  ];
  for (const k of knots) {
    for (let r = 3; r >= 1; r--) {
      ctx.beginPath();
      ctx.ellipse(k.x, k.y, k.rx * (r / 3), k.ry * (r / 3), 0.06, 0, Math.PI * 2);
      ctx.strokeStyle = r === 1 ? 'rgba(92, 48, 16, 0.58)' : 'rgba(128, 72, 28, 0.36)';
      ctx.lineWidth = r === 1 ? 2.4 : 1.8;
      ctx.stroke();
    }
  }

  // Crisp subtle wood-crack grooves
  ctx.strokeStyle = 'rgba(98, 52, 18, 0.32)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 14; i++) {
    const x = (i * 137 + 29) % size;
    const y = (i * 89 + 41) % size;
    const len = 48 + (i % 4) * 28;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + ((i % 3) - 1) * 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 256px Hand-Painted Leafy Cartoon Bush Canopy Texture (layered leaf tufts & sunlit flecks!)
 */
function createBushFoliageTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3f9632';
  ctx.fillRect(0, 0, size, size);

  // Soft painterly sunlit & shaded foliage clouds (seamless tile)
  for (let i = 0; i < 65; i++) {
    const x = (i * 173 + 29) % size;
    const y = (i * 227 + 43) % size;
    const rad = 22 + (i % 4) * 10;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
    if (i % 3 === 0) {
      g.addColorStop(0, 'rgba(126, 214, 82, 0.42)');
      g.addColorStop(1, 'rgba(126, 214, 82, 0)');
    } else if (i % 3 === 1) {
      g.addColorStop(0, 'rgba(38, 104, 30, 0.36)');
      g.addColorStop(1, 'rgba(38, 104, 30, 0)');
    } else {
      g.addColorStop(0, 'rgba(92, 186, 62, 0.34)');
      g.addColorStop(1, 'rgba(92, 186, 62, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp stylized cartoon leaf-petal dabs (small teardrop clusters)
  for (let i = 0; i < 220; i++) {
    const x = (i * 139 + (i % 7) * 17) % size;
    const y = (i * 199 + (i % 5) * 21) % size;
    const r = 5 + (i % 4) * 2.2;
    const ang = (i * 1.1) % (Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(138, 222, 86, 0.72)' : (i % 3 === 1 ? 'rgba(42, 114, 34, 0.65)' : 'rgba(94, 190, 62, 0.70)');
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.15, r * 0.78, ang, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

/**
 * 256px Hand-Painted Sunflower Seed Core Texture (Fibonacci spiral seeds + warm golden-brown rim!)
 */
function createSunflowerSeedTexture(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  const g = ctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.5);
  g.addColorStop(0.00, '#3a1d0b');
  g.addColorStop(0.62, '#582d12');
  g.addColorStop(0.86, '#874819');
  g.addColorStop(1.00, '#b86c22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const goldenAngle = 2.3999632297;
  for (let i = 1; i < 160; i++) {
    const r = Math.sqrt(i / 160) * size * 0.44;
    const th = i * goldenAngle;
    const x = cx + Math.cos(th) * r;
    const y = cy + Math.sin(th) * r;
    ctx.fillStyle = i % 3 === 0 ? '#9c5c26' : (i % 2 === 0 ? '#2c1406' : '#733d16');
    ctx.beginPath();
    ctx.arc(x, y, 2.4 + (r / size) * 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 128px Stylized Cartoon Sunflower Petal Texture (warm orange-gold base -> bright sunlit yellow tip!)
 */
function createSunflowerPetalTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, size, 0, 0);
  g.addColorStop(0.00, '#e07a12');
  g.addColorStop(0.32, '#ffb61d');
  g.addColorStop(0.76, '#ffe038');
  g.addColorStop(1.00, '#fff49c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(184, 96, 12, 0.36)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size);
  ctx.lineTo(size * 0.5, size * 0.14);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 128px Lush Arching Grass Blade Texture (shaded emerald root -> vibrant green -> sunlit lime tip!)
 */
function createGrassBladeTexture(size = 128) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = size;
  const ctx = c.getContext('2d');
  // Bright luminance-neutral warm gradient (prevents double-darkening when multiplied with vertex colors!)
  const g = ctx.createLinearGradient(0, size, 0, 0);
  g.addColorStop(0.00, '#9cb076');
  g.addColorStop(0.38, '#cddc98');
  g.addColorStop(0.76, '#ebf2b8');
  g.addColorStop(1.00, '#fff9d6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, size);

  // Soft sunlit center vein (removed dark edge borders)
  ctx.fillStyle = 'rgba(255, 255, 224, 0.34)';
  ctx.fillRect(28, 0, 8, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Sculpted Sunflower Stem + 3 Broad Arching Leaves!
 */
function buildSunflowerStemAndLeavesGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOff = 0;

  const segs = 6;
  const rings = [
    { y: 0.00, r: 0.075, bendZ: 0.00 },
    { y: 0.65, r: 0.065, bendZ: -0.04 },
    { y: 1.32, r: 0.056, bendZ: -0.02 },
    { y: 1.88, r: 0.052, bendZ: 0.06 },
  ];
  const baseStart = vOff;
  for (let ri = 0; ri < rings.length; ri++) {
    const rg = rings[ri];
    for (let si = 0; si <= segs; si++) {
      const a = (si / segs) * Math.PI * 2;
      const nx = Math.cos(a);
      const nz = Math.sin(a);
      positions.push(nx * rg.r, rg.y, rg.bendZ + nz * rg.r);
      normals.push(nx, 0.12, nz);
      uvs.push(si / segs, ri / (rings.length - 1));
      vOff++;
    }
  }
  const stride = segs + 1;
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let si = 0; si < segs; si++) {
      const a = baseStart + ri * stride + si;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const leafSpecs = [
    { y: 0.56, rotY: 0.5,  len: 0.66, w: 0.28, droop: 0.14 },
    { y: 1.02, rotY: 2.65, len: 0.60, w: 0.26, droop: 0.12 },
    { y: 1.42, rotY: 4.75, len: 0.50, w: 0.22, droop: 0.10 },
  ];
  for (const lf of leafSpecs) {
    const dx = Math.cos(lf.rotY);
    const dz = Math.sin(lf.rotY);
    const sx = -dz;
    const sz = dx;
    const b0 = vOff;
    const prof = [
      { t: 0.00, y: 0.00, hw: 0.04, v: 0.05 },
      { t: 0.35, y: 0.14, hw: lf.w, v: 0.42 },
      { t: 0.72, y: 0.10, hw: lf.w * 0.68, v: 0.75 },
      { t: 1.00, y: -lf.droop, hw: 0.012, v: 1.00 },
    ];
    for (const p of prof) {
      const cx = dx * p.t * lf.len;
      const cz = dz * p.t * lf.len;
      const cy = lf.y + p.y;
      positions.push(cx - sx * p.hw, cy, cz - sz * p.hw);
      normals.push(0, 0.92, 0.22);
      uvs.push(0.05, p.v);
      positions.push(cx + sx * p.hw, cy, cz + sz * p.hw);
      normals.push(0, 0.92, 0.22);
      uvs.push(0.95, p.v);
      vOff += 2;
    }
    for (let k = 0; k < prof.length - 1; k++) {
      const a = b0 + k * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted 18-Petal Double-Ring Radial Sunflower Crown Geometry (facing +Z, sunny cupped petals!)
 */
function buildSunflowerPetalsGeo() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOff = 0;

  const addPetalRing = (count, phase, innerR, outerR, maxW, zOff, cupZ) => {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + phase;
      const rx = Math.cos(ang);
      const ry = Math.sin(ang);
      const tx = -ry;
      const ty = rx;
      const b0 = vOff;
      const prof = [
        { r: innerR,                  w: maxW * 0.42, z: zOff,          v: 0.00 },
        { r: innerR + (outerR - innerR) * 0.45, w: maxW,        z: zOff + cupZ,   v: 0.48 },
        { r: innerR + (outerR - innerR) * 0.80, w: maxW * 0.62, z: zOff + cupZ * 0.6, v: 0.82 },
        { r: outerR,                  w: 0.008,       z: zOff - 0.02,   v: 1.00 },
      ];
      for (const p of prof) {
        const cx = rx * p.r;
        const cy = ry * p.r;
        positions.push(cx - tx * p.w, cy - ty * p.w, p.z);
        normals.push(0, 0, 1);
        uvs.push(0.1, p.v);
        positions.push(cx + tx * p.w, cy + ty * p.w, p.z);
        normals.push(0, 0, 1);
        uvs.push(0.9, p.v);
        vOff += 2;
      }
      for (let k = 0; k < prof.length - 1; k++) {
        const a = b0 + k * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
  };

  addPetalRing(9, 0.0,            0.22, 0.64, 0.115, -0.025, 0.03);
  addPetalRing(9, Math.PI / 9.0,  0.21, 0.58, 0.105,  0.020, 0.05);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Shared Toon/Cartoon Materials with Crisp Ink Outlines!
let _sharedMats = null;
function getMats() {
  if (_sharedMats) return _sharedMats;
  const gradMap = createToonGradientMap();
  _sharedMats = {
    ink: new THREE.MeshBasicMaterial({ color: 0x1e140c, side: THREE.BackSide, visible: false }),
    barnRed: new THREE.MeshToonMaterial({ color: 0xc93028, gradientMap: gradMap }),
    barnRoof: new THREE.MeshToonMaterial({ color: 0x3b3332, gradientMap: gradMap }),
    creamTrim: new THREE.MeshToonMaterial({ color: 0xf7f0dc, gradientMap: gradMap }),
    woodWarm: new THREE.MeshToonMaterial({ color: 0xffffff, map: createRanchWoodTexture(512), gradientMap: gradMap }),
    woodDark: new THREE.MeshToonMaterial({ color: 0xc28a56, map: createRanchWoodTexture(512), gradientMap: gradMap }),
    woodBrace: new THREE.MeshToonMaterial({ color: 0xe2b278, map: createRanchWoodTexture(512), gradientMap: gradMap }),
    ironBolt: new THREE.MeshToonMaterial({ color: 0x3a322d, gradientMap: gradMap }),
    postFooting: new THREE.MeshToonMaterial({ color: 0x7b7568, gradientMap: gradMap }),
    hayGold: new THREE.MeshToonMaterial({ color: 0xebba46, gradientMap: gradMap }),
    hayBand: new THREE.MeshToonMaterial({ color: 0x7c4a21, gradientMap: gradMap }),
    stoneWall: new THREE.MeshToonMaterial({ color: 0xd8cdb8, gradientMap: gradMap }),
    sailCream: new THREE.MeshToonMaterial({ color: 0xfff6dc, gradientMap: gradMap, side: THREE.DoubleSide }),
    leafBase: new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradMap }),
    bushGreen: new THREE.MeshToonMaterial({ color: 0xffffff, map: createBushFoliageTexture(256), gradientMap: gradMap }),
    stemGreen: _injectSlipstreamWake(new THREE.MeshToonMaterial({ color: 0x479e34, gradientMap: gradMap, side: THREE.DoubleSide }), 0.46, 0.08),
    bushBerry: new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: gradMap }),
    sunflowerPetal: _injectSlipstreamWake(new THREE.MeshToonMaterial({ color: 0xffffff, map: createSunflowerPetalTexture(128), gradientMap: gradMap, side: THREE.DoubleSide }), 0.46, 0.08),
    sunflowerCore: _injectSlipstreamWake(new THREE.MeshToonMaterial({ color: 0xffffff, map: createSunflowerSeedTexture(256), gradientMap: gradMap }), 0.46, 0.08),
    wheatGold: _injectSlipstreamWake(new THREE.MeshToonMaterial({ color: 0xffffff, map: createWheatStalkTexture(), gradientMap: gradMap, side: THREE.DoubleSide }), 0.56, 0.15),
  };
  Object.values(_sharedMats).forEach((m) => {
    if (!m) return;
    if (m.userData) m.userData.shared = true;
    if (m.map && m.map.userData) m.map.userData.shared = true;
  });
  return _sharedMats;
}

function addOutlined(parent, geo, mat, _scaleOut = 1.055, castShadow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/**
 * Classic Outlined Red Farm Barn (Golden Harvest style!)
 */
export function buildFarmBarn(scale = 1.0) {
  return buildFarmBarnHero(THREE, { M: getMats(), gradMap: createToonGradientMap(), addOutlined }, scale);
}

/**
 * Iconic Golden Harvest Spinning Wooden Windmill!
 */
export function buildFarmWindmill(scale = 1.0) {
  return buildFarmWindmillHero(THREE, {
    M: getMats(),
    gradMap: createToonGradientMap(),
    addOutlined,
    registerWindmillRotor: (rotor) => _animatedWindmills.push(rotor),
  }, scale);
}

/**
 * Golden Rolled Hay Bale with Twine Bands & Ink Outline!
 */
export function buildHayBale(scale = 1.0) {
  return buildHayBaleHero(THREE, { M: getMats(), gradMap: createToonGradientMap(), addOutlined }, scale);
}

/**
 * Rustic Wooden Farm Fence Section (3m wide)!
 */
export function buildWoodFenceSection(length = 4.5) {
  const g = new THREE.Group();
  const M = getMats();
  for (const sx of [-length * 0.46, 0, length * 0.46]) {
    const post = addOutlined(g, new THREE.BoxGeometry(0.18, 1.25, 0.18), M.woodDark, 1.08, false);
    post.position.set(sx, 0.62, 0);
  }
  for (const ry of [0.45, 0.96]) {
    const rail = addOutlined(g, new THREE.BoxGeometry(length, 0.14, 0.09), M.woodWarm, 1.05, false);
    rail.position.set(0, ry, 0.05);
  }
  return g;
}

/**
 * Detailed Continuous Curved Honey-Oak Cartoon Ranch Fence following a 3D spline polyline!
 * Features:
 *  - Hand-painted wood-grain textured posts & rails with crisp BackSide ink outlines
 *  - Ground stone/timber footing blocks so posts sit solidly in the meadow
 *  - Two-tier beveled post caps (trim collar + top cap)
 *  - Dark wrought-iron bolt/bracket heads where rails join each post
 *  - Periodic diagonal ranch cross-bracing (first/last bay + every 3rd bay) & subtle organic hand-built tilt
 */
export function buildContinuousRanchFence(points) {
  return buildContinuousRanchFenceHero(points, {
    M: getMats(),
    gradMap: createToonGradientMap(),
    addOutlined,
  });
}

/**
 * Build Instanced Outlined Cartoon Trees, Bushes, Sunflowers & Swaying Golden Wheat Fields!
 * Ultra-fast: entire countryside foliage in just ~8 draw calls!
 */
export function buildCountrysideInstancedFoliage(treeSpots, bushSpots, sunflowerSpots, wheatSpots) {
  return buildCountrysideInstancedFoliageHero(treeSpots, bushSpots, sunflowerSpots, wheatSpots, {
    M: getMats(),
    gradMap: createToonGradientMap(),
    windUniform: _windUniform,
  });
}

/**
 * 3D Stylized Cartoon Grass Tufts hugging the road-to-meadow seam (1 InstancedMesh = 1 draw call!)
 */
export function buildRoadsideGrassTufts(tuftSpots) {
  return buildRoadsideGrassTuftsHero(tuftSpots, {
    gradMap: createToonGradientMap(),
    windUniform: _windUniform,
    grassBladeTex: createGrassBladeTexture(128),
  });
}

export function buildHaystack(scale = 1.0) {
  const M = getMats();
  return buildHaystackHero(THREE, { M, addOutlined }, scale);
}

export function buildCartoonTractor(scale = 1.0) {
  const M = getMats();
  return buildCartoonTractorHero(THREE, { M, addOutlined }, scale);
}

/**
 * Crisp Red-and-White Outlined Cartoon Rally Corner Bollard!
 */
export function buildRallyBollard() {
  return buildRallyBollardHero({
    M: getMats(),
    gradMap: createToonGradientMap(),
    addOutlined,
  });
}

/**
 * Cheerful Rally Festival Flag Pole (Start/Finish & Farmyard accents!)
 */
export function buildFestivalFlagPole(colorHex = 0xef4444, worldPos = null) {
  return buildFestivalFlagPoleHero(colorHex, worldPos, {
    M: getMats(),
    gradMap: createToonGradientMap(),
    addOutlined,
    registerFlag: (flagPivot, wp) => {
      _animatedFlags.push({
        pivot: flagPivot,
        worldPos: wp ? wp.clone() : new THREE.Vector3(),
        phase: Math.random() * Math.PI * 2,
        whipSmooth: 0,
      });
    },
  });
}

/**
 * Stylized Countryside Bird Flock perched on honey-oak fence rails — bursts skyward when car roars past!
 */
let _birdMats = null;
function getBirdMats() {
  if (_birdMats) return _birdMats;
  const gradMap = createToonGradientMap();
  _birdMats = {
    bodyMat: new THREE.MeshToonMaterial({ color: 0x3b4859, gradientMap: gradMap }),
    bellyMat: new THREE.MeshToonMaterial({ color: 0xf7efe0, gradientMap: gradMap }),
    wingMat: new THREE.MeshToonMaterial({ color: 0x263242, gradientMap: gradMap, side: THREE.DoubleSide }),
    beakMat: new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap: gradMap }),
  };
  Object.values(_birdMats).forEach((m) => { if (m && m.userData) m.userData.shared = true; });
  return _birdMats;
}

export function buildPerchedBirdFlock(originPos, sideSign = 1, count = 4) {
  const grp = new THREE.Group();
  grp.name = 'PerchedBirdFlock';
  grp.userData.noMerge = true;
  grp.userData.isBird = true;
  const { bodyMat, bellyMat, wingMat, beakMat } = getBirdMats();

  const birds = [];
  for (let i = 0; i < count; i++) {
    const bGrp = new THREE.Group();
    bGrp.userData.isBird = true;
    const ox = (i - (count - 1) * 0.5) * 0.65;
    const perchPos = new THREE.Vector3(originPos.x + ox * 0.6, originPos.y + 1.06 + (i % 2) * 0.05, originPos.z + ox * 0.8);
    bGrp.position.copy(perchPos);
    const perchYaw = Math.random() * Math.PI * 2;
    bGrp.rotation.y = perchYaw;

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bodyMat);
    body.scale.set(0.85, 0.85, 1.45);
    body.userData.isBird = true;
    bGrp.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), bellyMat);
    belly.position.set(0, -0.04, 0.03);
    belly.userData.isBird = true;
    bGrp.add(belly);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 5), beakMat);
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.02, 0.22);
    beak.userData.isBird = true;
    bGrp.add(beak);

    const wingGeo = new THREE.BoxGeometry(0.36, 0.025, 0.16);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.18, 0.03, 0);
    wingL.userData.isBird = true;
    bGrp.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(0.18, 0.03, 0);
    wingR.userData.isBird = true;
    bGrp.add(wingR);

    grp.add(bGrp);
    const scatterAng = Math.atan2(sideSign, 0.4) + (Math.random() - 0.5) * 1.1;
    birds.push({
      group: bGrp, wingL, wingR, perchPos, perchYaw,
      delay: i * 0.06,
      dirX: Math.cos(scatterAng),
      dirZ: Math.sin(scatterAng),
      flySpeed: 9.5 + Math.random() * 4.5,
      climbRate: 1.4 + Math.random() * 1.8,
    });
  }
  _perchedBirdFlocks.push({
    origin: originPos.clone(),
    birds,
    startled: false,
    flightTime: 0,
  });
  return grp;
}

/**
 * Multi-Layered Scenic Countryside Backdrop:
 *   - Layer 1: Rolling Emerald & Golden Harvest Midground Hills
 *   - Layer 2: Majestic Stylized Blue-Green Mountain Range with Sunlit Peaks (visible 360 deg!)
 */
export function buildScenicMountainBackdrop(centerX = 160, centerZ = 40, minSafeRadius = 380) {
  return buildScenicMountainBackdropHero(centerX, centerZ, minSafeRadius, {
    gradMap: createToonGradientMap(),
    patchAerialHaze: _patchAerialHaze,
  });
}

/**
 * 9 Stylized Flocking Countryside Birds gliding & flapping lazily over the golden fields!
 */
export function buildCountrysideBirds(centerX = 160, centerZ = 40) {
  const root = new THREE.Group();
  root.name = 'CountrysideBirds';
  root.userData.noMerge = true;
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x263240, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.95, 0.34);
  wingGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    g.userData.noMerge = true;
    const wL = new THREE.Mesh(wingGeo, birdMat);
    wL.userData.noMerge = true;
    wL.position.x = -0.45;
    const wR = new THREE.Mesh(wingGeo, birdMat);
    wR.userData.noMerge = true;
    wR.position.x = 0.45;
    g.add(wL, wR);
    g.scale.setScalar(0.85 + (i % 3) * 0.22);
    root.add(g);
    _animatedBirds.push({
      group: g,
      wingL: wL,
      wingR: wR,
      cx: centerX + ((i % 3) - 1) * 75,
      cz: centerZ + (Math.floor(i / 3) - 1) * 65,
      cy: 24 + (i % 4) * 6.5,
      rad: 26 + (i % 4) * 14,
      baseAng: i * 0.9,
      speed: 0.22 + (i % 3) * 0.06,
      flapSpeed: 5.5 + (i % 3) * 1.4,
    });
  }
  return root;
}
