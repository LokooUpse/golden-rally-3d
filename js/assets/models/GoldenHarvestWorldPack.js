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

export function setWorldAtmoPreset(isSunset, sunDirVec = null) {
  if (isSunset) {
    _atmoUniforms.uAtmoNearColor.value.setHex(0xf2a25c);
    _atmoUniforms.uAtmoFarColor.value.setHex(0x88526e);
    _atmoUniforms.uAtmoSunColor.value.setHex(0xffc66e);
    _atmoUniforms.uAtmoDensity.value = 0.00195;
    _atmoUniforms.uAtmoHeightFalloff.value = 0.026;
  } else {
    _atmoUniforms.uAtmoNearColor.value.setHex(0xf3dfba);
    _atmoUniforms.uAtmoFarColor.value.setHex(0xbcdbf2);
    _atmoUniforms.uAtmoSunColor.value.setHex(0xffe4a8);
    _atmoUniforms.uAtmoDensity.value = 0.00145;
    _atmoUniforms.uAtmoHeightFalloff.value = 0.022;
  }
  if (sunDirVec) _atmoUniforms.uAtmoSunDir.value.copy(sunDirVec).normalize();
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
        float distFog = 1.0 - exp(-atmoDist * uAtmoDensity * mix(0.38, 1.18, heightFactor));
        float atmoFactor = clamp(distFog, 0.0, 0.92);
        vec3 atmoCol = mix(uAtmoNearColor, uAtmoFarColor, smoothstep(0.0, 1.0, atmoFactor));
        float sunScatter = pow(max(dot(atmoDir, uAtmoSunDir), 0.0), 5.0);
        atmoCol = mix(atmoCol, uAtmoSunColor, sunScatter * 0.55);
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
        vec2 pushDir = normalize(toPlant + vec2(0.001));
        vec2 vortex = pushDir * 0.72 + normalize(uCarWakeVel.xz + vec2(0.001)) * 0.55;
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
      fl.flightTime += 0.0165;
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
    78, 78, 78, 255,
    152, 152, 152, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _cachedToonGradientMap = tex;
  return tex;
}

/**
 * Exact GLSL Cartoon Sky Dome from Golden Harvest 3D (TSLShaders.js) with Day / Sunset support!
 */
export function createGoldenHarvestSkyDome() {
  const uniforms = {
    uZenith: { value: new THREE.Color('#1d86ec') },
    uMidSky: { value: new THREE.Color('#63c5ff') },
    uHorizon: { value: new THREE.Color('#fff2c9') },
    uSunDir: { value: new THREE.Vector3(0.48, 0.62, -0.52).normalize() },
    uSunColor: { value: new THREE.Color('#fff9d6') },
    uTime: { value: 0.0 },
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
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.24, h));
        col = mix(col, uZenith, smoothstep(0.20, 0.78, h));
        vec3 sDir = normalize(uSunDir);
        float cosT = max(dot(d, sDir), 0.0001);
        float sunUp = smoothstep(-0.08, 0.18, sDir.y);

        float horizonBand = 1.0 - smoothstep(0.0, 0.22, h);
        float sunHazeBias = 0.32 + cosT * cosT * 0.68;
        vec3 warmHaze = mix(uHorizon, vec3(1.0, 0.91, 0.68), 0.50);
        col = mix(col, warmHaze, horizonBand * sunHazeBias * 0.34 * sunUp);

        vec3 delta = d - sDir * cosT;
        vec3 dN = delta / max(length(delta), 0.001);
        float rA = sin(dN.x * 7.0 + dN.y * 5.0 + uTime * 0.18) * 0.5 + 0.5;
        float rB = cos(dN.y * 8.5 - dN.z * 6.0 - uTime * 0.12) * 0.5 + 0.5;
        float rayPat = smoothstep(0.42, 0.88, rA * 0.6 + rB * 0.4);
        float rayCone = smoothstep(0.68, 0.96, cosT) * (1.0 - smoothstep(0.986, 0.996, cosT));
        float beams = rayPat * rayCone * smoothstep(-0.02, 0.14, d.y) * 0.26;

        float halo = smoothstep(0.88, 0.992, cosT) * 0.30 + pow(cosT, 10.0) * 0.22;
        float disc = smoothstep(0.9958, 0.9978, cosT) * 1.45;
        col += uSunColor * (halo + disc + beams) * sunUp;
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

  const puffGeo = new THREE.SphereGeometry(1, 10, 7);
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
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const s = 4.6 + ((i + p) % 3) * 1.9;
      const px = (p - (puffs - 1) * 0.5) * 5.2;
      const py = (p % 2) * 1.25;
      const pz = (((p * 17) % 3) - 1) * 1.7;

      const m = new THREE.Mesh(puffGeo, cloudMat);
      m.scale.set(s * 1.32, s * 0.76, s);
      m.position.set(px, py, pz);
      cGrp.add(m);

      const out = new THREE.Mesh(puffGeo, inkMat);
      out.scale.set(s * 1.355, s * 0.805, s * 1.045);
      out.position.set(px, py, pz);
      out.renderOrder = -1;
      cGrp.add(out);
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

  group.userData.cloudMat = cloudMat;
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

  ctx.fillStyle = '#5bb342';
  ctx.fillRect(0, 0, size, size);

  // Organic painterly sunlit meadow patches (ZERO football-pitch stripes!)
  for (let i = 0; i < 85; i++) {
    const x = (i * 271 + 47) % size;
    const y = (i * 389 + 91) % size;
    const rad = 52 + (i % 5) * 26;
    const g = ctx.createRadialGradient(x, y, 6, x, y, rad);
    if (i % 3 === 0) {
      g.addColorStop(0, 'rgba(132, 214, 76, 0.28)');
      g.addColorStop(1, 'rgba(132, 214, 76, 0)');
    } else if (i % 3 === 1) {
      g.addColorStop(0, 'rgba(56, 134, 40, 0.22)');
      g.addColorStop(1, 'rgba(56, 134, 40, 0)');
    } else {
      g.addColorStop(0, 'rgba(162, 218, 88, 0.20)');
      g.addColorStop(1, 'rgba(162, 218, 88, 0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-painted organic grass tufts & clover clusters
  for (let i = 0; i < 2200; i++) {
    const x = (i * 197 + (i % 7) * 23) % size;
    const y = (i * 331 + (i % 5) * 41) % size;
    ctx.fillStyle = i % 3 === 0 ? '#76ce4e' : (i % 3 === 1 ? '#449432' : '#89d858');
    ctx.fillRect(x, y, 3 + (i % 2), 9 + (i % 9));
  }

  // Cheerful tiny white & yellow meadow wildflowers
  for (let i = 0; i < 120; i++) {
    const x = (i * 421 + 37) % size;
    const y = (i * 257 + 83) % size;
    ctx.fillStyle = i % 2 === 0 ? '#fff7d1' : '#ffe14d';
    ctx.beginPath();
    ctx.arc(x, y, 3.2 + (i % 3), 0, Math.PI * 2);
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

  // Layer 1: Soft alpha-feathered dusty earth halo blending smoothly over the emerald meadow grass!
  traceWavyRoad(22);
  ctx.fillStyle = 'rgba(156, 106, 52, 0.24)';
  ctx.fill();

  traceWavyRoad(12);
  ctx.fillStyle = 'rgba(154, 102, 48, 0.48)';
  ctx.fill();

  traceWavyRoad(5);
  ctx.fillStyle = 'rgba(148, 96, 44, 0.78)';
  ctx.fill();

  // Layer 2: Crisp hand-painted warm-umber cartoon dirt border
  traceWavyRoad(0);
  ctx.fillStyle = '#a86e37';
  ctx.fill();

  // Clip interior to clean sunlit golden-ochre dirt road
  ctx.save();
  traceWavyRoad(-12);
  ctx.fillStyle = '#e2ae62';
  ctx.fill();
  ctx.clip();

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

  // Natural small cartoon dirt pebbles & sunlit sand flecks
  for (let i = 0; i < 180; i++) {
    const x = size * 0.13 + ((i * 193 + (i % 7) * 29) % Math.round(size * 0.74));
    const y = (i * 269 + 41) % size;
    const rx = 2.0 + (i % 4) * 0.9;
    const ry = 1.5 + (i % 3) * 0.7;
    ctx.fillStyle = i % 3 === 0 ? '#f7e1b5' : (i % 3 === 1 ? '#b6783d' : '#965d2a');
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (i % 5) * 0.45, 0, Math.PI * 2);
    ctx.fill();
    if (i % 5 === 0) {
      ctx.strokeStyle = 'rgba(78, 48, 22, 0.36)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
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
  const g = ctx.createLinearGradient(0, size, 0, 0);
  g.addColorStop(0.00, '#2a7024');
  g.addColorStop(0.35, '#47a334');
  g.addColorStop(0.75, '#72ce46');
  g.addColorStop(1.00, '#b5ee62');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, size);

  ctx.fillStyle = 'rgba(218, 255, 138, 0.38)';
  ctx.fillRect(29, 0, 6, size);
  ctx.fillStyle = 'rgba(26, 66, 20, 0.42)';
  ctx.fillRect(0, 0, 4, size);
  ctx.fillRect(60, 0, 4, size);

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
    ink: new THREE.MeshBasicMaterial({ color: 0x1e140c, side: THREE.BackSide }),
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
  return _sharedMats;
}

function addOutlined(parent, geo, mat, scaleOut = 1.055, castShadow = false) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  const out = new THREE.Mesh(geo, getMats().ink);
  out.scale.setScalar(scaleOut);
  out.castShadow = false;
  out.receiveShadow = false;
  parent.add(out);
  return m;
}

/**
 * Classic Outlined Red Farm Barn (Golden Harvest style!)
 */
export function buildFarmBarn(scale = 1.0) {
  const g = new THREE.Group();
  const M = getMats();

  const body = addOutlined(g, new THREE.BoxGeometry(8.5, 5.2, 11.5), M.barnRed, 1.03, true);
  body.position.y = 2.6;

  // Sloped pitched roof
  const roofL = addOutlined(g, new THREE.BoxGeometry(5.6, 0.45, 12.4), M.barnRoof, 1.03, true);
  roofL.position.set(-2.25, 6.45, 0);
  roofL.rotation.z = 0.48;
  const roofR = addOutlined(g, new THREE.BoxGeometry(5.6, 0.45, 12.4), M.barnRoof, 1.03, true);
  roofR.position.set(2.25, 6.45, 0);
  roofR.rotation.z = -0.48;

  // White X-braced barn doors on front & back
  for (const sz of [-5.78, 5.78]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 0.16), M.creamTrim);
    frame.position.set(0, 1.85, sz);
    g.add(frame);
    const doorIn = new THREE.Mesh(new THREE.BoxGeometry(3.3, 3.2, 0.22), M.barnRed);
    doorIn.position.set(0, 1.85, sz);
    g.add(doorIn);
    const x1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 0.28), M.creamTrim);
    x1.position.set(0, 1.85, sz);
    x1.rotation.z = 0.72;
    g.add(x1);
    const x2 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 0.28), M.creamTrim);
    x2.position.set(0, 1.85, sz);
    x2.rotation.z = -0.72;
    g.add(x2);
  }

  // Classic Cylindrical Red Farm Silo with Domed Metal Roof right beside the Barn!
  const siloBody = addOutlined(g, new THREE.CylinderGeometry(1.75, 1.85, 8.6, 10), M.barnRed, 1.035, true);
  siloBody.position.set(-5.8, 4.3, -1.8);
  const siloDome = addOutlined(g, new THREE.SphereGeometry(1.82, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), M.barnRoof, 1.04, true);
  siloDome.position.set(-5.8, 8.5, -1.8);
  for (const ry of [2.2, 4.6, 7.0]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.06, 6, 14), M.creamTrim);
    band.rotation.x = Math.PI / 2;
    band.position.set(-5.8, ry, -1.8);
    g.add(band);
  }

  g.scale.setScalar(scale);
  return g;
}

/**
 * Iconic Golden Harvest Spinning Wooden Windmill!
 */
export function buildFarmWindmill(scale = 1.0) {
  const g = new THREE.Group();
  const M = getMats();

  const base = addOutlined(g, new THREE.CylinderGeometry(2.3, 3.3, 9.2, 8), M.stoneWall, 1.04, true);
  base.position.y = 4.6;

  const cap = addOutlined(g, new THREE.ConeGeometry(2.75, 2.8, 8), M.barnRed, 1.04, true);
  cap.position.y = 10.6;

  const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.35), M.woodDark);
  door.position.set(0, 1.1, 3.0);
  g.add(door);

  // Rotating 4-sail rotor (marked noMerge so it animates smoothly!)
  const rotor = new THREE.Group();
  rotor.userData.noMerge = true;
  rotor.position.set(0, 8.6, 2.55);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.9, 8), M.woodDark);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    const spar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 5.4, 0.20), M.woodDark);
    spar.position.y = 2.7;
    arm.add(spar);
    const sail = new THREE.Mesh(new THREE.BoxGeometry(1.35, 4.2, 0.08), M.sailCream);
    sail.position.set(0.68, 3.1, 0.04);
    arm.add(sail);
    rotor.add(arm);
  }
  g.add(rotor);
  _animatedWindmills.push(rotor);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Golden Rolled Hay Bale with Twine Bands & Ink Outline!
 */
export function buildHayBale(scale = 1.0) {
  const g = new THREE.Group();
  const M = getMats();
  const cylGeo = new THREE.CylinderGeometry(0.88, 0.88, 1.55, 10);
  cylGeo.rotateZ(Math.PI / 2);
  const bale = addOutlined(g, cylGeo, M.hayGold, 1.06, false);
  bale.position.y = 0.88;

  for (const sx of [-0.42, 0.42]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.89, 0.045, 6, 12), M.hayBand);
    band.rotation.y = Math.PI / 2;
    band.position.set(sx, 0.88, 0);
    band.castShadow = false;
    g.add(band);
  }
  g.scale.setScalar(scale);
  return g;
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
  const g = new THREE.Group();
  if (!points || points.length < 2) return g;
  const M = getMats();

  const postGeo = new THREE.BoxGeometry(0.24, 1.38, 0.24);
  const footGeo = new THREE.BoxGeometry(0.32, 0.16, 0.32);
  const collarGeo = new THREE.BoxGeometry(0.30, 0.06, 0.30);
  const capGeo = new THREE.BoxGeometry(0.23, 0.07, 0.23);
  const railGeo = new THREE.BoxGeometry(0.11, 0.17, 1.0);
  const braceGeo = new THREE.BoxGeometry(0.08, 0.11, 1.0);
  const boltGeo = new THREE.BoxGeometry(0.28, 0.055, 0.065);

  const railHeights = [0.44, 0.94];

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    // Compute local tangent yaw so posts & bolt heads align cleanly with the curve
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(points.length - 1, i + 1)];
    const postYaw = Math.atan2(pNext.x - pPrev.x, pNext.z - pPrev.z);

    // Subtle organic hand-built variation (±1.8 deg tilt, ±3 cm height)
    const tiltZ = Math.sin(i * 2.37 + p.x * 0.3) * 0.032;
    const tiltX = Math.cos(i * 1.91 + p.z * 0.3) * 0.022;
    const hVar = Math.sin(i * 3.13) * 0.03;

    const postGroup = new THREE.Group();
    postGroup.position.set(p.x, p.y, p.z);
    postGroup.rotation.order = 'YXZ';
    postGroup.rotation.y = postYaw;

    // Ground stone/earth footing block
    const foot = addOutlined(postGroup, footGeo, M.postFooting, 1.08);
    foot.position.set(0, 0.05, 0);

    // Tilted timber post + two-tier beveled cap + iron bolts
    const timber = new THREE.Group();
    timber.rotation.set(tiltX, 0, tiltZ);

    const post = addOutlined(timber, postGeo, M.woodWarm, 1.09);
    post.position.set(0, 0.56 + hVar * 0.5, 0);

    const collar = addOutlined(timber, collarGeo, M.woodDark, 1.08);
    collar.position.set(0, 1.25 + hVar, 0);

    const cap = addOutlined(timber, capGeo, M.woodDark, 1.09);
    cap.position.set(0, 1.31 + hVar, 0);

    // Wrought-iron rail-mounting bolts on both sides of the post
    for (const ry of railHeights) {
      const bolt = new THREE.Mesh(boltGeo, M.ironBolt);
      bolt.position.set(0, ry, 0);
      timber.add(bolt);
    }

    postGroup.add(timber);
    g.add(postGroup);

    if (i < points.length - 1) {
      const q = points[i + 1];
      const dx = q.x - p.x;
      const dy = q.y - p.y;
      const dz = q.z - p.z;
      const horizLen = Math.hypot(dx, dz);
      const segLen = Math.hypot(dx, dy, dz);
      if (segLen < 0.2) continue;

      const yaw = Math.atan2(dx, dz);
      const pitch = -Math.atan2(dy, Math.max(0.001, horizLen));
      const mx = (p.x + q.x) * 0.5;
      const my = (p.y + q.y) * 0.5;
      const mz = (p.z + q.z) * 0.5;

      // Two continuous outlined honey-oak horizontal rails
      for (const ry of railHeights) {
        const railHolder = new THREE.Group();
        railHolder.position.set(mx, my + ry, mz);
        railHolder.rotation.order = 'YXZ';
        railHolder.rotation.y = yaw;
        railHolder.rotation.x = pitch;

        const rMesh = new THREE.Mesh(railGeo, M.woodWarm);
        rMesh.scale.set(1, 1, segLen + 0.08);
        rMesh.castShadow = false;
        rMesh.receiveShadow = true;
        railHolder.add(rMesh);

        const rOut = new THREE.Mesh(railGeo, M.ink);
        rOut.scale.set(1.24, 1.22, segLen + 0.12);
        railHolder.add(rOut);

        g.add(railHolder);
      }

      // Diagonal ranch cross-brace on first, last, and every 3rd bay for authentic countryside craft!
      const isBracedBay = (i === 0) || (i === points.length - 2) || (i % 3 === 1);
      if (isBracedBay && segLen > 1.2) {
        const flipDir = (i % 2 === 0) ? 1 : -1;
        const y0 = (flipDir > 0 ? 0.36 : 0.96);
        const y1 = (flipDir > 0 ? 0.96 : 0.36);
        const bdy = (q.y + y1) - (p.y + y0);
        const bLen = Math.hypot(dx, bdy, dz);
        const bPitch = -Math.atan2(bdy, Math.max(0.001, horizLen));

        const braceHolder = new THREE.Group();
        braceHolder.position.set(mx, (p.y + y0 + q.y + y1) * 0.5, mz);
        braceHolder.rotation.order = 'YXZ';
        braceHolder.rotation.y = yaw;
        braceHolder.rotation.x = bPitch;

        const bMesh = new THREE.Mesh(braceGeo, M.woodBrace);
        bMesh.scale.set(1, 1, Math.max(0.4, bLen - 0.18));
        bMesh.castShadow = false;
        bMesh.receiveShadow = true;
        braceHolder.add(bMesh);

        const bOut = new THREE.Mesh(braceGeo, M.ink);
        bOut.scale.set(1.28, 1.26, Math.max(0.4, bLen - 0.14));
        braceHolder.add(bOut);

        g.add(braceHolder);
      }
    }
  }
  return g;
}
/**
 * Build Instanced Outlined Cartoon Trees, Bushes, Sunflowers & Swaying Golden Wheat Fields!
 * Ultra-fast: entire countryside foliage in just ~8 draw calls!
 */
export function buildCountrysideInstancedFoliage(treeSpots, bushSpots, sunflowerSpots, wheatSpots) {
  const root = new THREE.Group();
  root.name = 'CountrysideInstancedFoliage';
  const M = getMats();
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // 1. Puffy Outlined Cartoon Trees (exact FarmWorld.js multi-sphere crown!)
  if (treeSpots.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.38, 0.64, 4.0, 7);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, M.woodDark, treeSpots.length);
    const trunkOut = new THREE.InstancedMesh(trunkGeo, M.ink, treeSpots.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const puffGeo = new THREE.DodecahedronGeometry(2.25, 0);
    const leafInst = new THREE.InstancedMesh(puffGeo, M.leafBase, treeSpots.length * 3);
    const leafOut = new THREE.InstancedMesh(puffGeo, M.ink, treeSpots.length * 3);
    leafInst.castShadow = true;
    leafInst.receiveShadow = true;

    const leafPalette = [0x4ca63c, 0x5ab844, 0x3e9436, 0x6ec248];
    let li = 0;
    for (let i = 0; i < treeSpots.length; i++) {
      const t = treeSpots[i];
      dummy.position.set(t.x, t.y + 1.45 * t.s, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      dummy.scale.set(t.s * 1.12, t.s * 1.03, t.s * 1.12);
      dummy.updateMatrix();
      trunkOut.setMatrixAt(i, dummy.matrix);

      const offsets = [
        [0, 5.0, 0, 1.05],
        [-1.3, 4.15, 0.72, 0.80],
        [1.22, 4.25, -0.68, 0.84],
      ];
      col.setHex(leafPalette[i % leafPalette.length]);
      const cosR = Math.cos(t.rot);
      const sinR = Math.sin(t.rot);
      for (const [ox, oy, oz, os] of offsets) {
        dummy.position.set(t.x + (ox * cosR - oz * sinR) * t.s, t.y + oy * t.s, t.z + (ox * sinR + oz * cosR) * t.s);
        dummy.rotation.set(0, t.rot + li * 0.7, 0);
        dummy.scale.set(os * t.s, os * t.s * 0.88, os * t.s);
        dummy.updateMatrix();
        leafInst.setMatrixAt(li, dummy.matrix);
        leafInst.setColorAt(li, col);
        dummy.scale.set(os * t.s * 1.07, os * t.s * 0.94, os * t.s * 1.07);
        dummy.updateMatrix();
        leafOut.setMatrixAt(li, dummy.matrix);
        li++;
      }
    }
    trunkInst.instanceMatrix.needsUpdate = true;
    trunkOut.instanceMatrix.needsUpdate = true;
    leafInst.instanceMatrix.needsUpdate = true;
    if (leafInst.instanceColor) leafInst.instanceColor.needsUpdate = true;
    leafOut.instanceMatrix.needsUpdate = true;
    root.add(trunkInst, trunkOut, leafInst, leafOut);
  }

  // 2. Multi-Lobe Textured Cartoon Bushes with Cheerful Blossoms & Berries!
  if (bushSpots.length > 0) {
    const bushGeo = new THREE.DodecahedronGeometry(1.0, 0);
    const lobesPerBush = 4;
    const bushInst = new THREE.InstancedMesh(bushGeo, M.bushGreen, bushSpots.length * lobesPerBush);
    const bushOut = new THREE.InstancedMesh(bushGeo, M.ink, bushSpots.length * lobesPerBush);
    bushInst.castShadow = false;
    bushInst.receiveShadow = true;

    const berryGeo = new THREE.SphereGeometry(0.11, 6, 5);
    const berriesPerBush = 6;
    const berryInst = new THREE.InstancedMesh(berryGeo, M.bushBerry, bushSpots.length * berriesPerBush);
    const bushTints = [0xe8ffd8, 0xd4f7c4, 0xf2ffdc, 0xc9f0b8];
    const berryPalette = [0xff4d5a, 0xfff3b0, 0xff8c42, 0xfff8dc];

    const lobeDefs = [
      [ 0.00, 0.72,  0.00, 1.05, 0.86, 1.02],
      [-0.74, 0.48,  0.28, 0.76, 0.64, 0.74],
      [ 0.72, 0.50, -0.22, 0.78, 0.66, 0.76],
      [ 0.10, 0.46,  0.68, 0.68, 0.56, 0.66],
    ];
    const berryDefs = [
      [-0.56, 1.18,  0.64],
      [ 0.58, 1.14,  0.62],
      [ 0.04, 1.50,  0.38],
      [-0.98, 0.88,  0.68],
      [ 0.96, 0.90,  0.32],
      [ 0.14, 0.82,  1.26],
    ];

    let bi = 0;
    let bri = 0;
    for (let i = 0; i < bushSpots.length; i++) {
      const b = bushSpots[i];
      const rotY = i * 1.37;
      const cosR = Math.cos(rotY);
      const sinR = Math.sin(rotY);
      col.setHex(bushTints[i % bushTints.length]);

      for (const [lx, ly, lz, sx, sy, sz] of lobeDefs) {
        const wx = b.x + (lx * cosR - lz * sinR) * b.s;
        const wz = b.z + (lx * sinR + lz * cosR) * b.s;
        dummy.position.set(wx, b.y + ly * b.s, wz);
        dummy.rotation.set(0, rotY + bi * 0.5, 0);
        dummy.scale.set(b.s * sx, b.s * sy, b.s * sz);
        dummy.updateMatrix();
        bushInst.setMatrixAt(bi, dummy.matrix);
        bushInst.setColorAt(bi, col);

        dummy.scale.set(b.s * sx * 1.08, b.s * sy * 1.09, b.s * sz * 1.08);
        dummy.updateMatrix();
        bushOut.setMatrixAt(bi, dummy.matrix);
        bi++;
      }

      col.setHex(berryPalette[i % berryPalette.length]);
      for (const [bx, by, bz] of berryDefs) {
        const wx = b.x + (bx * cosR - bz * sinR) * b.s;
        const wz = b.z + (bx * sinR + bz * cosR) * b.s;
        dummy.position.set(wx, b.y + by * b.s, wz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(b.s * (0.85 + (bri % 3) * 0.18));
        dummy.updateMatrix();
        berryInst.setMatrixAt(bri, dummy.matrix);
        berryInst.setColorAt(bri, col);
        bri++;
      }
    }
    bushInst.instanceMatrix.needsUpdate = true;
    if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
    bushOut.instanceMatrix.needsUpdate = true;
    berryInst.instanceMatrix.needsUpdate = true;
    if (berryInst.instanceColor) berryInst.instanceColor.needsUpdate = true;
    root.add(bushInst, bushOut, berryInst);
  }

  // 3. Detailed Sculpted Golden Sunflowers (Curved Stem + 3 Broad Leaves + 18 Radial Petals + Seed Spiral Core!)
  if (sunflowerSpots.length > 0) {
    const stemLeavesGeo = buildSunflowerStemAndLeavesGeo();
    const petalsGeo = buildSunflowerPetalsGeo();
    const coreGeo = new THREE.SphereGeometry(0.25, 10, 8);
    coreGeo.scale(1.0, 1.0, 0.42);
    const calyxGeo = new THREE.CylinderGeometry(0.27, 0.12, 0.14, 9);
    calyxGeo.rotateX(Math.PI / 2);

    const stemInst = new THREE.InstancedMesh(stemLeavesGeo, M.stemGreen, sunflowerSpots.length);
    const petalsInst = new THREE.InstancedMesh(petalsGeo, M.sunflowerPetal, sunflowerSpots.length);
    const coreInst = new THREE.InstancedMesh(coreGeo, M.sunflowerCore, sunflowerSpots.length);
    const calyxInst = new THREE.InstancedMesh(calyxGeo, M.stemGreen, sunflowerSpots.length);
    const coreOut = new THREE.InstancedMesh(coreGeo, M.ink, sunflowerSpots.length);
    stemInst.castShadow = false;
    petalsInst.castShadow = false;

    for (let i = 0; i < sunflowerSpots.length; i++) {
      const sf = sunflowerSpots[i];
      const cosR = Math.cos(sf.rot);
      const sinR = Math.sin(sf.rot);

      dummy.position.set(sf.x, sf.y, sf.z);
      dummy.rotation.set(0, sf.rot, 0);
      dummy.scale.setScalar(sf.s);
      dummy.updateMatrix();
      stemInst.setMatrixAt(i, dummy.matrix);

      const hx = sf.x + sinR * 0.08 * sf.s;
      const hy = sf.y + 1.88 * sf.s;
      const hz = sf.z + cosR * 0.08 * sf.s;
      dummy.position.set(hx, hy, hz);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(-0.22, sf.rot, ((i % 3) - 1) * 0.08);
      dummy.scale.setScalar(sf.s);
      dummy.updateMatrix();
      petalsInst.setMatrixAt(i, dummy.matrix);
      coreInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(hx - sinR * 0.08 * sf.s, hy - 0.02 * sf.s, hz - cosR * 0.08 * sf.s);
      dummy.updateMatrix();
      calyxInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(hx, hy, hz);
      dummy.scale.setScalar(sf.s * 1.12);
      dummy.updateMatrix();
      coreOut.setMatrixAt(i, dummy.matrix);
    }
    stemInst.instanceMatrix.needsUpdate = true;
    petalsInst.instanceMatrix.needsUpdate = true;
    coreInst.instanceMatrix.needsUpdate = true;
    calyxInst.instanceMatrix.needsUpdate = true;
    coreOut.instanceMatrix.needsUpdate = true;
    root.add(stemInst, petalsInst, coreInst, calyxInst, coreOut);
  }

  // 4. Sculpted Golden Harvest Wheat Sheaves + Cheerful Wildflowers (ZERO CONES!)
  if (wheatSpots.length > 0) {
    const wheatGeo = buildSculptedWheatClusterGeometry();
    const wheatInst = new THREE.InstancedMesh(wheatGeo, M.wheatGold, wheatSpots.length);
    wheatInst.receiveShadow = true;
    const wheatPalette = [0xfff5d6, 0xffe9b0, 0xfff8e0, 0xf7df9a];
    for (let i = 0; i < wheatSpots.length; i++) {
      const w = wheatSpots[i];
      dummy.position.set(w.x, w.y, w.z);
      dummy.rotation.set((i % 3 - 1) * 0.06, w.rot, ((i * 7) % 3 - 1) * 0.06);
      dummy.scale.set(w.s * 1.25, w.s * (0.95 + (i % 3) * 0.14), w.s * 1.25);
      dummy.updateMatrix();
      wheatInst.setMatrixAt(i, dummy.matrix);
      col.setHex(wheatPalette[i % wheatPalette.length]);
      wheatInst.setColorAt(i, col);
    }
    wheatInst.instanceMatrix.needsUpdate = true;
    if (wheatInst.instanceColor) wheatInst.instanceColor.needsUpdate = true;
    root.add(wheatInst);
    root.userData.wheatInst = wheatInst;

    // Scatter cheerful cartoon meadow wildflowers (red poppies, blue cornflowers, white daisies)
    const flowerCount = Math.min(760, Math.floor(wheatSpots.length / 3));
    if (flowerCount > 0) {
      const flGeo = new THREE.DodecahedronGeometry(0.18, 0);
      const flMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: createToonGradientMap() });
      const flInst = new THREE.InstancedMesh(flGeo, flMat, flowerCount);
      const flColors = [0xff4d4f, 0x3b82f6, 0xfff7d6, 0xffd22b];
      for (let i = 0; i < flowerCount; i++) {
        const w = wheatSpots[(i * 4) % wheatSpots.length];
        dummy.position.set(w.x + ((i % 3) - 1) * 0.45, w.y + 0.55 * w.s, w.z + (((i * 5) % 3) - 1) * 0.45);
        dummy.rotation.set(0, i * 1.2, 0);
        dummy.scale.set(1.15, 0.55, 1.15);
        dummy.updateMatrix();
        flInst.setMatrixAt(i, dummy.matrix);
        col.setHex(flColors[i % flColors.length]);
        flInst.setColorAt(i, col);
      }
      flInst.instanceMatrix.needsUpdate = true;
      if (flInst.instanceColor) flInst.instanceColor.needsUpdate = true;
      root.add(flInst);
    }
  }

  return root;
}

/**
 * 3D Stylized Cartoon Grass Tufts hugging the road-to-meadow seam (1 InstancedMesh = 1 draw call!)
 */
export function buildRoadsideGrassTufts(tuftSpots) {
  if (!tuftSpots || tuftSpots.length === 0) return new THREE.Group();
  const root = new THREE.Group();
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vOff = 0;

  // 11 gracefully arching 3-segment cartoon grass blades per clump (lush, rounded, ZERO stiff spikes!)
  const blades = [
    { ang: 0.00, h: 0.64, lean: 0.34, w: 0.085, off: 0.05 },
    { ang: 0.58, h: 0.50, lean: 0.42, w: 0.075, off: 0.11 },
    { ang: 1.18, h: 0.60, lean: 0.36, w: 0.082, off: 0.06 },
    { ang: 1.76, h: 0.46, lean: 0.44, w: 0.072, off: 0.12 },
    { ang: 2.34, h: 0.58, lean: 0.35, w: 0.080, off: 0.07 },
    { ang: 2.94, h: 0.52, lean: 0.40, w: 0.078, off: 0.10 },
    { ang: 3.52, h: 0.62, lean: 0.33, w: 0.084, off: 0.05 },
    { ang: 4.10, h: 0.48, lean: 0.43, w: 0.074, off: 0.12 },
    { ang: 4.70, h: 0.56, lean: 0.37, w: 0.080, off: 0.08 },
    { ang: 5.28, h: 0.44, lean: 0.45, w: 0.070, off: 0.13 },
    { ang: 5.82, h: 0.68, lean: 0.22, w: 0.076, off: 0.02 },
  ];

  const rings = [
    { t: 0.00, yFrac: 0.00, bendFrac: 0.00, wFrac: 1.00 },
    { t: 0.42, yFrac: 0.48, bendFrac: 0.24, wFrac: 0.80 },
    { t: 0.78, yFrac: 0.84, bendFrac: 0.64, wFrac: 0.46 },
    { t: 1.00, yFrac: 1.00, bendFrac: 1.00, wFrac: 0.06 },
  ];

  for (const bl of blades) {
    const dx = Math.cos(bl.ang);
    const dz = Math.sin(bl.ang);
    const sx = -dz;
    const sz = dx;
    const b0 = vOff;
    for (const rg of rings) {
      const dist = bl.off + bl.lean * rg.bendFrac;
      const cx = dx * dist;
      const cz = dz * dist;
      const cy = bl.h * rg.yFrac;
      const hw = bl.w * rg.wFrac;
      positions.push(cx - sx * hw, cy, cz - sz * hw);
      normals.push(dx * 0.25, 0.94, dz * 0.25);
      uvs.push(0.05, rg.t);
      positions.push(cx + sx * hw, cy, cz + sz * hw);
      normals.push(dx * 0.25, 0.94, dz * 0.25);
      uvs.push(0.95, rg.t);
      vOff += 2;
    }
    for (let k = 0; k < rings.length - 1; k++) {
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

  const mat = new THREE.MeshToonMaterial({
    color: 0xffffff,
    map: createGrassBladeTexture(128),
    gradientMap: createToonGradientMap(),
    side: THREE.DoubleSide,
  });
  mat.customProgramCacheKey = () => 'gh-roadside-grass-v1';
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = _windUniform;
    shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float gPhase = uWindTime * 2.4 + position.x * 1.2;
      #ifdef USE_INSTANCING
        gPhase += instanceMatrix[3][0] * 0.22 + instanceMatrix[3][2] * 0.18;
      #endif
      float gFlex = max(0.0, position.y) * max(0.0, position.y);
      transformed.x += sin(gPhase) * 0.11 * gFlex;
      transformed.z += cos(gPhase * 0.85) * 0.08 * gFlex;`
    );
  };

  const isMob = typeof window !== 'undefined' && ('ontouchstart' in window);
  const stride = isMob ? 2 : 1;
  const activeSpots = stride > 1 ? tuftSpots.filter((_, idx) => (idx % stride) === 0) : tuftSpots;
  tuftSpots = activeSpots;
  const inst = new THREE.InstancedMesh(geo, mat, tuftSpots.length);
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const palette = [0xe6ffd4, 0xd8f8c4, 0xf2ffdc, 0xcff2b8];

  const budCount = Math.ceil(tuftSpots.length / 2);
  const budGeo = new THREE.SphereGeometry(0.065, 6, 5);
  const budMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: createToonGradientMap() });
  const budInst = new THREE.InstancedMesh(budGeo, budMat, budCount);
  const budPalette = [0xfff8d6, 0xffe042, 0xff6b6b, 0x8ec5ff];

  let bi = 0;
  for (let i = 0; i < tuftSpots.length; i++) {
    const t = tuftSpots[i];
    dummy.position.set(t.x, t.y - 0.03, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.set(t.s * 1.15, t.s * (0.88 + (i % 4) * 0.14), t.s * 1.15);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    col.setHex(palette[i % palette.length]);
    inst.setColorAt(i, col);

    if (i % 2 === 0 && bi < budCount) {
      dummy.position.set(t.x + Math.cos(t.rot) * 0.14 * t.s, t.y + 0.42 * t.s, t.z + Math.sin(t.rot) * 0.14 * t.s);
      dummy.scale.set(t.s * 1.1, t.s * 0.72, t.s * 1.1);
      dummy.updateMatrix();
      budInst.setMatrixAt(bi, dummy.matrix);
      col.setHex(budPalette[bi % budPalette.length]);
      budInst.setColorAt(bi, col);
      bi++;
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  budInst.instanceMatrix.needsUpdate = true;
  if (budInst.instanceColor) budInst.instanceColor.needsUpdate = true;
  root.add(inst, budInst);
  return root;
}
/**
 * Outlined Golden Harvest Conical Haystack (matches Preview #2!)
 */
export function buildHaystack(scale = 1.0) {
  const g = new THREE.Group();
  const M = getMats();
  const base = addOutlined(g, new THREE.CylinderGeometry(1.15, 1.45, 1.35, 9), M.hayGold, 1.05);
  base.position.y = 0.67;
  const top = addOutlined(g, new THREE.ConeGeometry(1.22, 1.45, 9), M.hayGold, 1.05);
  top.position.y = 2.05;
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.06, 6, 12), M.hayBand);
  band.rotation.x = Math.PI / 2;
  band.position.y = 1.15;
  g.add(band);
  g.scale.setScalar(scale);
  return g;
}

/**
 * Iconic Golden Harvest Green & Yellow Outlined Farm Tractor (parked beside barns & fields!)
 */
let _tractorMats = null;
function getTractorMats() {
  if (_tractorMats) return _tractorMats;
  const gradMap = createToonGradientMap();
  _tractorMats = {
    tractorGreen: new THREE.MeshToonMaterial({ color: 0x2e9e36, gradientMap: gradMap }),
    rimYellow: new THREE.MeshToonMaterial({ color: 0xffd22b, gradientMap: gradMap }),
    tireDark: new THREE.MeshToonMaterial({ color: 0x262626, gradientMap: gradMap }),
    glassBlue: new THREE.MeshToonMaterial({ color: 0x8fd4ff, gradientMap: gradMap }),
  };
  return _tractorMats;
}

export function buildCartoonTractor(scale = 1.0) {
  const g = new THREE.Group();
  const { tractorGreen, rimYellow, tireDark, glassBlue } = getTractorMats();

  // Hood & engine block
  const hood = addOutlined(g, new THREE.BoxGeometry(1.35, 1.1, 2.2), tractorGreen, 1.045, true);
  hood.position.set(0, 1.25, 0.85);
  // Cab
  const cab = addOutlined(g, new THREE.BoxGeometry(1.55, 1.45, 1.45), glassBlue, 1.04, true);
  cab.position.set(0, 2.15, -0.55);
  const roof = addOutlined(g, new THREE.BoxGeometry(1.75, 0.22, 1.65), tractorGreen, 1.04, true);
  roof.position.set(0, 2.95, -0.55);
  // Exhaust pipe
  const pipe = addOutlined(g, new THREE.CylinderGeometry(0.08, 0.09, 1.45, 7), tireDark, 1.08, false);
  pipe.position.set(0.55, 2.35, 1.45);
  // Big rear wheels + smaller front wheels
  const rearGeo = new THREE.CylinderGeometry(0.92, 0.92, 0.52, 12);
  rearGeo.rotateZ(Math.PI / 2);
  const rearRimGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.56, 10);
  rearRimGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.95, 0.95]) {
    const rw = addOutlined(g, rearGeo, tireDark, 1.05, false);
    rw.position.set(sx, 0.92, -0.55);
    const rr = new THREE.Mesh(rearRimGeo, rimYellow);
    rr.position.set(sx, 0.92, -0.55);
    rr.castShadow = false;
    g.add(rr);
  }
  const frontGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.36, 10);
  frontGeo.rotateZ(Math.PI / 2);
  const frontRimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.40, 8);
  frontRimGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.82, 0.82]) {
    const fw = addOutlined(g, frontGeo, tireDark, 1.06, false);
    fw.position.set(sx, 0.56, 1.42);
    const fr = new THREE.Mesh(frontRimGeo, rimYellow);
    fr.position.set(sx, 0.56, 1.42);
    fr.castShadow = false;
    g.add(fr);
  }
  g.scale.setScalar(scale);
  return g;
}

/**
 * Crisp Red-and-White Outlined Cartoon Rally Corner Bollard!
 */
export function buildRallyBollard() {
  const g = new THREE.Group();
  const M = getMats();
  const post = addOutlined(g, new THREE.CylinderGeometry(0.11, 0.13, 1.05, 7), M.creamTrim, 1.12, false);
  post.position.y = 0.52;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.28, 7), M.barnRed);
  stripe.position.y = 0.78;
  stripe.castShadow = false;
  g.add(stripe);
  return g;
}

/**
 * Cheerful Rally Festival Flag Pole (Start/Finish & Farmyard accents!)
 */
export function buildFestivalFlagPole(colorHex = 0xef4444, worldPos = null) {
  const g = new THREE.Group();
  const M = getMats();
  const gradMap = createToonGradientMap();
  const pole = addOutlined(g, new THREE.CylinderGeometry(0.06, 0.08, 4.4, 6), M.creamTrim, 1.10, false);
  pole.position.y = 2.2;
  // Gold finial cap on top of pole
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), M.hayGold);
  cap.position.y = 4.42;
  cap.castShadow = false;
  g.add(cap);

  const flagPivot = new THREE.Group();
  flagPivot.position.set(0.05, 3.88, 0);
  g.add(flagPivot);

  const flagMat = new THREE.MeshToonMaterial({ color: colorHex, gradientMap: gradMap, side: THREE.DoubleSide });
  // Tapered swallowtail rally pennant mesh
  const flagGeo = new THREE.PlaneGeometry(1.65, 0.76, 6, 2);
  flagGeo.translate(0.825, 0, 0);
  const posAttr = flagGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const t = x / 1.65;
    posAttr.setY(i, y * (1.0 - t * 0.28));
    posAttr.setZ(i, Math.sin(t * Math.PI * 1.8) * 0.09);
  }
  flagGeo.computeVertexNormals();
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.castShadow = false;
  flagPivot.add(flag);

  // Crisp white racing stripe on the pennant
  const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.68), M.creamTrim);
  stripe.position.set(0.42, 0, 0.045);
  stripe.castShadow = false;
  flagPivot.add(stripe);

  _animatedFlags.push({
    pivot: flagPivot,
    worldPos: worldPos ? worldPos.clone() : new THREE.Vector3(),
    phase: Math.random() * Math.PI * 2,
    whipSmooth: 0,
  });
  return g;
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
  return _birdMats;
}

export function buildPerchedBirdFlock(originPos, sideSign = 1, count = 4) {
  const grp = new THREE.Group();
  const { bodyMat, bellyMat, wingMat, beakMat } = getBirdMats();

  const birds = [];
  for (let i = 0; i < count; i++) {
    const bGrp = new THREE.Group();
    const ox = (i - (count - 1) * 0.5) * 0.65;
    const perchPos = new THREE.Vector3(originPos.x + ox * 0.6, originPos.y + 1.06 + (i % 2) * 0.05, originPos.z + ox * 0.8);
    bGrp.position.copy(perchPos);
    const perchYaw = Math.random() * Math.PI * 2;
    bGrp.rotation.y = perchYaw;

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bodyMat);
    body.scale.set(0.85, 0.85, 1.45);
    bGrp.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), bellyMat);
    belly.position.set(0, -0.04, 0.03);
    bGrp.add(belly);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 5), beakMat);
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.02, 0.22);
    bGrp.add(beak);

    const wingGeo = new THREE.BoxGeometry(0.36, 0.025, 0.16);
    const wingL = new THREE.Mesh(wingGeo, wingMat);
    wingL.position.set(-0.18, 0.03, 0);
    bGrp.add(wingL);
    const wingR = new THREE.Mesh(wingGeo, wingMat);
    wingR.position.set(0.18, 0.03, 0);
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
  const grp = new THREE.Group();
  grp.name = 'ScenicMountainBackdrop';
  const gradMap = createToonGradientMap();

  const hillGreenMat = _patchAerialHaze(new THREE.MeshToonMaterial({ color: 0x52ad3b, gradientMap: gradMap }));
  const hillGoldMat = _patchAerialHaze(new THREE.MeshToonMaterial({ color: 0xe6bc47, gradientMap: gradMap }));
  const mtnNearMat = _patchAerialHaze(new THREE.MeshToonMaterial({ color: 0x568fb0, gradientMap: gradMap }));
  const mtnFarMat = _patchAerialHaze(new THREE.MeshToonMaterial({ color: 0x76abc9, gradientMap: gradMap }));
  const snowCapMat = _patchAerialHaze(new THREE.MeshToonMaterial({ color: 0xf4f7fa, gradientMap: gradMap }));

  // Layer 1: 22 Rolling Midground Hills strictly OUTSIDE the entire track loop!
  const hillGeo = new THREE.SphereGeometry(66, 10, 7);
  for (let i = 0; i < 22; i++) {
    const ang = (i / 22) * Math.PI * 2 + 0.08;
    const rad = minSafeRadius + 95 + (i % 3) * 42;
    const m = new THREE.Mesh(hillGeo, i % 3 === 1 ? hillGoldMat : hillGreenMat);
    m.scale.set(1.65, 0.36 + (i % 3) * 0.14, 1.35);
    m.position.set(centerX + Math.cos(ang) * rad, -6 + (i % 2) * 3, centerZ + Math.sin(ang) * rad);
    m.rotation.y = ang;
    grp.add(m);
  }

  // Layer 2: 28 Sculpted Stylized Mountain Peaks Ring (epic alpine-countryside horizon!)
  const peakGeo = new THREE.ConeGeometry(78, 125, 6);
  const capGeo = new THREE.ConeGeometry(26, 42, 6);
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2 + (i % 2) * 0.05;
    const isFar = i % 2 === 0;
    const rad = isFar ? minSafeRadius + 245 + (i % 3) * 35 : minSafeRadius + 175 + (i % 3) * 28;
    const hScale = isFar ? (1.15 + (i % 4) * 0.28) : (0.78 + (i % 3) * 0.22);
    const wScale = 1.15 + (i % 3) * 0.32;
    const px = centerX + Math.cos(ang) * rad;
    const pz = centerZ + Math.sin(ang) * rad;

    const peak = new THREE.Mesh(peakGeo, isFar ? mtnFarMat : mtnNearMat);
    peak.scale.set(wScale, hScale, wScale * 0.85);
    peak.position.set(px, 42 * hScale - 18, pz);
    peak.rotation.y = ang + i * 0.7;
    grp.add(peak);

    // Sunlit alpine peak cap on the tallest far mountains!
    if (isFar && hScale > 1.32) {
      const cap = new THREE.Mesh(capGeo, snowCapMat);
      cap.scale.set(wScale * 0.98, hScale * 0.98, wScale * 0.83);
      cap.position.set(px, 42 * hScale - 18 + 41.5 * hScale, pz);
      cap.rotation.y = ang + i * 0.7;
      grp.add(cap);
    }
  }

  return grp;
}

/**
 * 9 Stylized Flocking Countryside Birds gliding & flapping lazily over the golden fields!
 */
export function buildCountrysideBirds(centerX = 160, centerZ = 40) {
  const root = new THREE.Group();
  root.name = 'CountrysideBirds';
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x263240, side: THREE.DoubleSide });
  const wingGeo = new THREE.PlaneGeometry(0.95, 0.34);
  wingGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    const wL = new THREE.Mesh(wingGeo, birdMat);
    wL.position.x = -0.45;
    const wR = new THREE.Mesh(wingGeo, birdMat);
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
