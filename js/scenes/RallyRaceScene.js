/**
 * NEON RALLY 3D — RallyRaceScene.js (v18 — Stylized Cartoon Red Canyon + Day/Sunset Lighting)
 * Playable 3D Special Stage driving scene combining TrackBuilder (Red Canyon cartoon stage),
 * RallyCarPhysics v2 (120 Hz simcade 4-wheel rally dynamics), RallyVFX,
 * dynamic follow sun shadows, and 4 camera modes:
 *   - Chase: Velocity-blended drift cam + lateral apex look-at + accel/brake spring lag + FOV kick + gravel micro-shake
 *   - Cockpit: Driver eye-point inside the Group B 3D cockpit
 *   - Hood: Low rally bonnet cam with dynamic boost FOV & surface vibration
 *   - Helicopter: High tracking rally TV cam
 */
import * as THREE from 'three';
import { RallyDamageState, resolveObstacleCollisions } from '../physics/RallyCollisionDamage.js';
import { CameraShake } from '../game/RaceTelemetry.js';
import { CockpitMirror } from '../vfx/CockpitMirror.js';
import { RallySkidmarks, ImpactSparks } from '../vfx/SkidmarksSparks.js';
import { SunsetAtmosphere } from '../vfx/SunsetAtmosphere.js';
import { mergeStaticMeshesByMaterial } from '../render/StaticBatcher.js';
import { optimizeCarMesh } from '../render/CarMeshOptimizer.js';
import { getVehicleById } from '../game/VehicleCatalog.js';
import { getStageById } from '../game/StageCatalog.js';
import { buildRallyTrack, buildRallyTrackAsync } from '../world/TrackBuilder.js';
import { RallyCarPhysics } from '../physics/RallyCarPhysics.js';
import { RallyVFX } from '../vfx/RallyVFX.js';

export const RACE_CAMERA_MODES = [
  { id: 'chase', label: 'Погоня' },
  { id: 'cockpit', label: 'Салон' },
  { id: 'hood', label: 'Капот' },
  { id: 'heli', label: 'Вертолёт' },
];

const _desiredCamPos = new THREE.Vector3();
const _desiredLookAt = new THREE.Vector3();
const _carFwd = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _sunTmpFwd = new THREE.Vector3();

function createSunFlareBillboard() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uSunColor: { value: new THREE.Color(0xfff1c4) },
      uHaloColor: { value: new THREE.Color(0xff9c42) },
      uViewAlign: { value: 0.4 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision mediump float;
      varying vec2 vUv;
      uniform vec3 uSunColor;
      uniform vec3 uHaloColor;
      uniform float uViewAlign;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float angle = atan(p.y, p.x);
        float core = 1.0 - smoothstep(0.09, 0.14, r);
        float halo = exp(-r * 3.6) * 0.52;
        float rays = pow(max(0.0, sin(angle * 7.0) * 0.5 + 0.5), 4.0);
        float shafts = rays * exp(-r * 2.5) * 0.24 * smoothstep(0.28, 0.88, uViewAlign);
        float streak = exp(-abs(p.y) * 24.0) * exp(-abs(p.x) * 2.1) * 0.30 * smoothstep(0.45, 0.94, uViewAlign);
        vec3 col = uSunColor * (core + streak) + uHaloColor * (halo + shafts);
        float alpha = clamp(core + halo * 0.8 + shafts + streak, 0.0, 0.95);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(135, 135), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  mesh.userData.sunDir = new THREE.Vector3(0.48, 0.62, -0.52).normalize();
  mesh.userData.update = (camera) => {
    _sunTmpFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    mat.uniforms.uViewAlign.value = Math.max(0, _sunTmpFwd.dot(mesh.userData.sunDir));
    mesh.position.copy(camera.position).addScaledVector(mesh.userData.sunDir, 440);
    mesh.quaternion.copy(camera.quaternion);
  };
  return mesh;
}

function createCarContactShadow(width = 2.35, length = 4.65) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    uniforms: {
      uOpacity: { value: 0.54 },
      uColor: { value: new THREE.Color(0x28160c) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      precision mediump float;
      varying vec2 vUv;
      uniform float uOpacity;
      uniform vec3 uColor;
      void main() {
        vec2 p = (vUv * 2.0 - 1.0) * vec2(1.06, 1.0);
        float d = length(p);
        float a = (1.0 - smoothstep(0.32, 1.0, d)) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(width, length), mat);
  quad.rotation.x = -Math.PI / 2;
  quad.position.y = 0.035;
  quad.renderOrder = 3;
  return quad;
}
const _camRight = new THREE.Vector3();

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function lerpAngle(a, b, t) {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

let _contactAoTex = null;
function createContactShadowMesh() {
  if (!_contactAoTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 14, 64, 64, 60);
    rg.addColorStop(0.0, 'rgba(26, 12, 6, 0.72)');
    rg.addColorStop(0.55, 'rgba(34, 15, 8, 0.42)');
    rg.addColorStop(1.0, 'rgba(34, 15, 8, 0.0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    _contactAoTex = new THREE.CanvasTexture(c);
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.35, 4.45),
    new THREE.MeshBasicMaterial({
      map: _contactAoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.055;
  mesh.renderOrder = 1;
  return mesh;
}

function injectCarDirtShader(mat, dirtUniforms, isGlass) {
  if (!mat || mat.userData._hasCarDirtShader) return mat;
  mat.userData._hasCarDirtShader = true;
  mat.customProgramCacheKey = () => (isGlass ? 'rally-car-dirt-glass-v2' : 'rally-car-dirt-paint-v3');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDirtAmount = dirtUniforms.uDirtAmount;
    shader.uniforms.uMudAmount = dirtUniforms.uMudAmount;
    shader.uniforms.uCarInvMatrix = dirtUniforms.uCarInvMatrix;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform mat4 uCarInvMatrix;\nvarying vec3 vCarDirtPos;\nvarying vec3 vCarDirtNorm;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvCarDirtPos = (uCarInvMatrix * modelMatrix * vec4(position, 1.0)).xyz;\nvCarDirtNorm = normalize(normal);'
      );

    const fragDecl = `
      uniform float uDirtAmount;
      uniform float uMudAmount;
      varying vec3 vCarDirtPos;
      varying vec3 vCarDirtNorm;
      float carDirtHash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float carDirtNoise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(carDirtHash(i + vec3(0,0,0)), carDirtHash(i + vec3(1,0,0)), f.x),
              mix(carDirtHash(i + vec3(0,1,0)), carDirtHash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(carDirtHash(i + vec3(0,0,1)), carDirtHash(i + vec3(1,0,1)), f.x),
              mix(carDirtHash(i + vec3(0,1,1)), carDirtHash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }
      float carDirtFbm(vec3 p) {
        return carDirtNoise(p) * 0.58 + carDirtNoise(p * 2.35 + 1.7) * 0.28 + carDirtNoise(p * 5.2 - 0.9) * 0.14;
      }
    `;

    const dirtBlend = isGlass
      ? `
        if (uDirtAmount > 0.005 || uMudAmount > 0.005) {
          float nG = carDirtFbm(vCarDirtPos * 4.5);
          // Front windshield twin wiper-blade clean arcs (model +Z is nose)
          float wiperMask = 1.0;
          if (vCarDirtPos.z > 0.25 && vCarDirtPos.y > 0.80) {
            float dL = length((vCarDirtPos.xy - vec2(-0.34, 0.88)) * vec2(1.0, 1.35));
            float dR = length((vCarDirtPos.xy - vec2(0.24, 0.88)) * vec2(1.0, 1.35));
            float arcL = smoothstep(0.50, 0.58, dL);
            float arcR = smoothstep(0.50, 0.58, dR);
            wiperMask = min(arcL, arcR);
          }
          float rearBoost = smoothstep(-0.2, -1.35, vCarDirtPos.z) * 0.45;
          float glassDust = clamp((uDirtAmount * 0.62 + rearBoost * uDirtAmount) * (0.55 + 0.75 * nG) * wiperMask, 0.0, 0.78);
          vec3 dustCol = vec3(0.76, 0.61, 0.39);
          diffuseColor.rgb = mix(diffuseColor.rgb, dustCol, glassDust);
          diffuseColor.a = clamp(diffuseColor.a + glassDust * 0.48, 0.0, 0.94);
        }
      `
      : `
        float _carDirtMask = 0.0;
        float _carMudMask = 0.0;
        if (uDirtAmount > 0.005 || uMudAmount > 0.005) {
          // 3-Layer Rally Weathering Shader:
          // 1) Diagonal aerodynamic wheel-arch mud-spray fans behind front (+1.24m) & rear (-1.22m) wheels
          // 2) Two-tone dried-ochre halo + dark wet-espresso caked mud crust along rockers, sills & lower rear
          // 3) Strict upper-body clean guard (y > 0.84m stays 100% gleaming crimson!) + clearcoat suppression
          float nMacro = carDirtFbm(vec3(vCarDirtPos.x * 3.4, vCarDirtPos.y * 4.4, vCarDirtPos.z * 2.8));
          // Swept diagonal airflow coordinates for realistic tire-fling streaks
          vec3 streakP = vec3(vCarDirtPos.x * 16.0, (vCarDirtPos.y - vCarDirtPos.z * 0.22) * 32.0, vCarDirtPos.z * 4.8);
          float nStreak = carDirtNoise(streakP);
          float nDrops = carDirtNoise(vCarDirtPos * 52.0);
          float nFine = carDirtNoise(vCarDirtPos * 88.0);

          float upperClean = smoothstep(0.86, 0.64, vCarDirtPos.y);
          float sideEdge = smoothstep(0.58, 0.92, abs(vCarDirtPos.x));

          // Diagonal upward-sweeping spray fans behind front & rear tires
          float backF = clamp(1.18 - vCarDirtPos.z, 0.0, 1.85);
          float fanF = smoothstep(1.24, 0.96, vCarDirtPos.z) * smoothstep(-0.55, 0.25, vCarDirtPos.z)
                     * smoothstep(0.48 + backF * 0.28, 0.22, vCarDirtPos.y) * sideEdge;
          float backR = clamp(-1.24 - vCarDirtPos.z, 0.0, 1.10);
          float fanR = smoothstep(-1.18, -1.42, vCarDirtPos.z)
                     * smoothstep(0.54 + backR * 0.34, 0.22, vCarDirtPos.y) * sideEdge;

          float lowSill = smoothstep(0.54, 0.20, vCarDirtPos.y);
          float rearLower = smoothstep(-1.44, -1.96, vCarDirtPos.z) * smoothstep(0.76, 0.26, vCarDirtPos.y);

          // Layer 1: Warm dry terracotta-ochre gravel dust rim + dried-mud edge halo
          float dustPattern = smoothstep(0.28, 0.74, nMacro * 0.72 + nStreak * 0.28);
          float dustZone = clamp((lowSill * 0.90 + rearLower * 0.85 + (fanF + fanR) * 0.95) * upperClean, 0.0, 1.0);
          _carDirtMask = clamp(uDirtAmount * dustZone * (0.24 + 0.86 * dustPattern), 0.0, 0.72);

          // Layer 2: Crisp dark espresso wet-mud chunks + flicked droplets + swept tire streaks
          float flickDrops = smoothstep(0.48, 0.72, nStreak * 0.48 + nDrops * 0.36 + nFine * 0.16);
          float cakedRim = smoothstep(0.42, 0.18, vCarDirtPos.y) * smoothstep(0.30, 0.68, nMacro);
          float mudZone = clamp((cakedRim * 1.05 + (fanF + fanR) * 1.25 + rearLower * 0.95) * upperClean, 0.0, 1.0);
          _carMudMask = clamp(uMudAmount * mudZone * (0.25 + 1.15 * flickDrops), 0.0, 0.92);

          // Two-tone dried edge halo around wet mud cores!
          float driedHalo = clamp(smoothstep(0.18, 0.42, _carMudMask) * (1.0 - smoothstep(0.42, 0.72, _carMudMask)), 0.0, 1.0);
          vec3 dryOchreDust = vec3(0.62, 0.42, 0.21);
          vec3 driedRimCol = vec3(0.42, 0.27, 0.14);
          vec3 wetEspressoMud = vec3(0.11, 0.06, 0.03);

          diffuseColor.rgb = mix(diffuseColor.rgb, dryOchreDust, _carDirtMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, driedRimCol, driedHalo * 0.68);
          diffuseColor.rgb = mix(diffuseColor.rgb, wetEspressoMud, _carMudMask);
        }
      `;

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + fragDecl)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + dirtBlend);

    if (!isGlass) {
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, clamp(_carDirtMask * 0.9 + _carMudMask, 0.0, 1.0));'
        )
        .replace(
          '#include <lights_physical_fragment>',
          '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= (1.0 - clamp(_carDirtMask * 0.92 + _carMudMask, 0.0, 1.0));\n#endif'
        );
    }
  };
  return mat;
}

function upgradeMatToClearcoat(m, dirtUniforms) {
  if (!m || !m.isMeshStandardMaterial || m.isMeshPhysicalMaterial) return m;
  if (m.map && m.map.colorSpace !== THREE.SRGBColorSpace) {
    m.map.colorSpace = THREE.SRGBColorSpace;
    m.map.anisotropy = Math.max(m.map.anisotropy || 1, 8);
    m.map.needsUpdate = true;
  }
  const isGlass = m.transparent && m.opacity < 0.78;
  const isEmissive = (m.emissiveIntensity || 0) > 0.12 && m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.15;
  if (isEmissive) {
    m.emissiveIntensity = Math.max(m.emissiveIntensity, 1.35);
    return m;
  }
  const isGlossyPaint = !m.transparent && m.roughness <= 0.55;
  if (!isGlass && !isGlossyPaint) {
    m.envMapIntensity = 0.42;
    if (dirtUniforms && !m.transparent) injectCarDirtShader(m, dirtUniforms, false);
    return m;
  }
  // Keep red/crimson rally paint punchy & vibrant (prevent blue sky IBL from dulling it to maroon!)
  const paintColor = m.color ? m.color.clone() : new THREE.Color(0xffffff);
  let subtleEmissive = m.emissive ? m.emissive.clone() : new THREE.Color(0x000000);
  let subtleEmissiveInt = m.emissiveIntensity || 0;
  if (!isGlass && paintColor.r > paintColor.g * 1.45 && paintColor.r > paintColor.b * 1.45) {
    paintColor.setRGB(Math.min(1, paintColor.r * 1.18), paintColor.g * 0.92, paintColor.b * 0.85);
    subtleEmissive = new THREE.Color(0xd91c1c);
    subtleEmissiveInt = 0.16;
  }
  const phys = new THREE.MeshPhysicalMaterial({
    color: paintColor,
    map: m.map,
    normalMap: m.normalMap,
    bumpMap: m.bumpMap,
    bumpScale: m.bumpScale,
    roughnessMap: m.roughnessMap,
    metalnessMap: m.metalnessMap,
    emissive: subtleEmissive,
    emissiveMap: m.emissiveMap,
    emissiveIntensity: subtleEmissiveInt,
    transparent: m.transparent,
    opacity: m.opacity,
    side: m.side,
    alphaTest: m.alphaTest,
    depthWrite: m.depthWrite,
    polygonOffset: m.polygonOffset,
    polygonOffsetFactor: m.polygonOffsetFactor,
    polygonOffsetUnits: m.polygonOffsetUnits,
    roughness: isGlass ? 0.05 : 0.30,
    metalness: isGlass ? 0.12 : 0.06,
    clearcoat: isGlass ? 1.0 : 0.55,
    clearcoatRoughness: isGlass ? 0.04 : 0.14,
    reflectivity: isGlass ? 0.95 : 0.65,
    envMapIntensity: isGlass ? 1.35 : 0.42,
  });
  if (dirtUniforms) injectCarDirtShader(phys, dirtUniforms, isGlass);
  return phys;
}

let _carInkMat = null;
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();
function enhanceCarGloss(carGroup) {
  if (!_carInkMat) {
    // True vertex-normal extrusion cartoon ink outline: crisp outer silhouette, ZERO bleeding over taillights/plates/roof!
    _carInkMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uColor: { value: new THREE.Color(0x1b120c) },
        uThickness: { value: 0.016 },
      },
      vertexShader: `
        uniform float uThickness;
        void main() {
          vec3 displaced = position + normalize(normal) * uThickness;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        void main() {
          gl_FragColor = vec4(uColor, 1.0);
        }
      `,
    });
  }
  const dirtUniforms = {
    uDirtAmount: { value: 0.0 },
    uMudAmount: { value: 0.0 },
    uCarInvMatrix: { value: new THREE.Matrix4() },
  };
  carGroup.userData.dirtUniforms = dirtUniforms;
  carGroup.userData.setDirtLevels = (dust, mud) => {
    dirtUniforms.uDirtAmount.value = THREE.MathUtils.clamp(dust, 0, 1);
    dirtUniforms.uMudAmount.value = THREE.MathUtils.clamp(mud, 0, 1);
  };
  carGroup.userData.updateDirtTransform = () => {
    carGroup.updateMatrixWorld(true);
    dirtUniforms.uCarInvMatrix.value.copy(carGroup.matrixWorld).invert();
  };
  const matCache = new Map();
  const toOutline = [];
  carGroup.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) {
      obj.material = obj.material.map((m) => {
        if (!matCache.has(m)) matCache.set(m, upgradeMatToClearcoat(m, dirtUniforms));
        return matCache.get(m);
      });
    } else {
      const m = obj.material;
      if (!matCache.has(m)) matCache.set(m, upgradeMatToClearcoat(m, dirtUniforms));
      const upMat = matCache.get(m);
      obj.material = upMat;
      const isEmissive = (upMat.emissiveIntensity || 0) > 0.3;
      if (!upMat.transparent && !isEmissive && obj.geometry) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        _tmpBox.copy(obj.geometry.boundingBox);
        _tmpBox.getSize(_tmpSize);
        // Only outline solid 3D structural car parts (skip thin plates, decals, roof skin & flat lamps!)
        const minDim = Math.min(_tmpSize.x, _tmpSize.y, _tmpSize.z);
        const maxDim = Math.max(_tmpSize.x, _tmpSize.y, _tmpSize.z);
        if (minDim >= 0.14 && maxDim >= 0.55 && maxDim <= 4.6) {
          toOutline.push(obj);
        }
      }
    }
  });
  for (const mesh of toOutline) {
    const out = new THREE.Mesh(mesh.geometry, _carInkMat);
    out.raycast = () => {};
    mesh.add(out);
  }
  carGroup.add(createContactShadowMesh());
}

let _headlightBeamTex = null;
function getHeadlightBeamTex() {
  if (_headlightBeamTex) return _headlightBeamTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  // Smooth volumetric longitudinal falloff with subtle atmospheric light-ray striations
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.00, 'rgba(255, 252, 232, 0.85)');
  gr.addColorStop(0.14, 'rgba(255, 244, 200, 0.52)');
  gr.addColorStop(0.45, 'rgba(255, 232, 168, 0.22)');
  gr.addColorStop(0.78, 'rgba(255, 222, 142, 0.06)');
  gr.addColorStop(1.00, 'rgba(255, 218, 130, 0.00)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 256);

  // Faint longitudinal dust-ray streaks inside the volumetric cone
  for (let i = 0; i < 6; i++) {
    const sx = (i + 0.5) * (128 / 6);
    const rg = g.createLinearGradient(sx, 0, sx, 220);
    rg.addColorStop(0.0, 'rgba(255, 255, 245, 0.22)');
    rg.addColorStop(0.55, 'rgba(255, 244, 205, 0.07)');
    rg.addColorStop(1.0, 'rgba(255, 240, 190, 0.0)');
    g.fillStyle = rg;
    g.fillRect(sx - 5, 0, 10, 220);
  }
  _headlightBeamTex = new THREE.CanvasTexture(c);
  _headlightBeamTex.colorSpace = THREE.SRGBColorSpace;
  return _headlightBeamTex;
}

let _headlightFlareTex = null;
function getHeadlightFlareTex() {
  if (_headlightFlareTex) return _headlightFlareTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  // Warm radial starburst + horizontal anamorphic lens streak
  const rg = g.createRadialGradient(64, 64, 2, 64, 64, 58);
  rg.addColorStop(0.00, 'rgba(255, 255, 248, 1.00)');
  rg.addColorStop(0.22, 'rgba(255, 244, 202, 0.72)');
  rg.addColorStop(0.55, 'rgba(255, 220, 145, 0.22)');
  rg.addColorStop(1.00, 'rgba(255, 210, 120, 0.00)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);

  // Horizontal anamorphic flare bar
  const hg = g.createLinearGradient(6, 64, 122, 64);
  hg.addColorStop(0.0, 'rgba(255, 240, 190, 0.0)');
  hg.addColorStop(0.35, 'rgba(255, 248, 220, 0.42)');
  hg.addColorStop(0.50, 'rgba(255, 255, 248, 0.88)');
  hg.addColorStop(0.65, 'rgba(255, 248, 220, 0.42)');
  hg.addColorStop(1.0, 'rgba(255, 240, 190, 0.0)');
  g.fillStyle = hg;
  g.fillRect(6, 59, 116, 10);

  _headlightFlareTex = new THREE.CanvasTexture(c);
  _headlightFlareTex.colorSpace = THREE.SRGBColorSpace;
  return _headlightFlareTex;
}

let _headlightPoolTex = null;
function getHeadlightPoolTex() {
  if (_headlightPoolTex) return _headlightPoolTex;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 72, 6, 64, 64, 60);
  rg.addColorStop(0.00, 'rgba(255, 246, 208, 0.78)');
  rg.addColorStop(0.42, 'rgba(255, 230, 162, 0.36)');
  rg.addColorStop(0.78, 'rgba(255, 212, 130, 0.10)');
  rg.addColorStop(1.00, 'rgba(255, 204, 115, 0.00)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  _headlightPoolTex = new THREE.CanvasTexture(c);
  _headlightPoolTex.colorSpace = THREE.SRGBColorSpace;
  return _headlightPoolTex;
}

function attachRallyHeadlightBeams(carGroup) {
  const beamTex = getHeadlightBeamTex();
  const flareTex = getHeadlightFlareTex();
  const poolTex = getHeadlightPoolTex();

  // Outer wide volumetric low-beam cone
  const outerGeo = new THREE.ConeGeometry(1.38, 12.2, 18, 1, true);
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, -6.1);

  // Intense narrow inner core beam
  const coreGeo = new THREE.ConeGeometry(0.58, 9.6, 14, 1, true);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, -4.8);

  // Hood rally light-pod long-range pencil beam
  const podGeo = new THREE.ConeGeometry(0.46, 13.5, 12, 1, true);
  podGeo.rotateX(Math.PI / 2);
  podGeo.translate(0, 0, -6.75);

  const beamMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: 0xfff0c8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const coreMat = new THREE.MeshBasicMaterial({
    map: beamTex,
    color: 0xfffbe6,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flareMat = new THREE.SpriteMaterial({
    map: flareTex,
    color: 0xfff6dc,
    transparent: true,
    opacity: 0.16, // Crisp subtle glint in daylight, bright starburst at Sunset
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const poolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    color: 0xffe6a8,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Main twin headlights (outer + inner core + starburst flare)
  for (const sx of [-0.62, 0.62]) {
    const bOut = new THREE.Mesh(outerGeo, beamMat);
    bOut.position.set(sx, 0.56, -2.05);
    bOut.rotation.x = -0.075;
    const bCore = new THREE.Mesh(coreGeo, coreMat);
    bCore.position.set(sx, 0.56, -2.05);
    bCore.rotation.x = -0.068;
    const fl = new THREE.Sprite(flareMat);
    fl.position.set(sx, 0.56, -2.08);
    fl.scale.set(0.92, 0.58, 1);
    carGroup.add(bOut, bCore, fl);
  }

  // Twin rally hood light-pod pencil beams + mini flares
  for (const sx of [-0.26, 0.26]) {
    const pBeam = new THREE.Mesh(podGeo, coreMat);
    pBeam.position.set(sx, 0.80, -1.78);
    pBeam.rotation.x = -0.055;
    const pFl = new THREE.Sprite(flareMat);
    pFl.position.set(sx, 0.80, -1.82);
    pFl.scale.set(0.56, 0.36, 1);
    carGroup.add(pBeam, pFl);
  }

  // Ground light pool projected onto dirt road ahead of the car
  const poolGeo = new THREE.PlaneGeometry(5.6, 11.4);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMesh = new THREE.Mesh(poolGeo, poolMat);
  poolMesh.position.set(0, 0.08, -7.4);
  carGroup.add(poolMesh);

  carGroup.userData.headlightBeamMat = beamMat;
  carGroup.userData.setHeadlightMode = (isSunset) => {
    beamMat.opacity = isSunset ? 0.28 : 0.0;
    beamMat.color.setHex(isSunset ? 0xffe4a8 : 0xfff6dc);
    coreMat.opacity = isSunset ? 0.22 : 0.0;
    coreMat.color.setHex(isSunset ? 0xfff6dc : 0xffffff);
    flareMat.opacity = isSunset ? 0.78 : 0.16;
    poolMat.opacity = isSunset ? 0.34 : 0.0;
  };
}

export class RallyRaceScene {
  constructor(options = {}) {
    this.isLegacyGL = !!options.isLegacyGL;
    this.scene = new THREE.Scene();

    this.stageId = options.stageId || 'canyon';
    this.carId = options.carId || 'strada';
    this.cameraModeIdx = 0;
    this.elapsedTime = 0;
    this.raceTime = 0;
    this.raceStarted = false;
    this.bestLapTime = null;
    this.trackSeed = 'HARVEST-84';
    this.trackMode = 'circuit';
    this.stageFinished = false;
    this.stageFinishTime = null;
    this.currentLapStart = 0;

    // Velocity-blended chase camera state
    this.camYaw = 0;
    this.camDistOffset = 0;
    this.camDriftLookOffset = 0;
    this.camSideOrbit = 0;
    this.camFovSmooth = 56;
    this.camLandingOffset = 0;
    this.camLandingVel = 0;
    this.prevAirborne = false;
    this.prevVelY = 0;
    this.camImpactShake = 0;
    this.camLookAtCurrent = new THREE.Vector3();
    this.camInitialized = false;
    this._physAccum = 0;

    this.track = null;
    this.carMesh = null;
    this.rivalMesh = null;
    this.damageState = new RallyDamageState(true);
    this.cameraShake = new CameraShake();
    this.rivalSampleF = 6.5;
    this.rivalPos = new THREE.Vector3();
    this.rivalVel = new THREE.Vector3();
    this.rivalLatOffset = 1.1;
    this.rivalLatVel = 0;
    this.rivalBumpRoll = 0;
    this.rivalBumpRollVel = 0;
    this.rivalCollisionCd = 0;
    this.rivalYaw = 0;
    this.rivalDustAccum = 0;
    this.carDust = 0;
    this.dirtEnabled = true;
    this.carMud = 0;
    this.rivalDirt = 0.18;
    this.rivalGapSec = 1.2;
    this.playerPositionRank = 2;
    this.physics = new RallyCarPhysics(getVehicleById(this.carId), getStageById(this.stageId));
    this.vfx = new RallyVFX(this.scene, this.stageId);
    this.skidmarks = new RallySkidmarks(this.scene, 480);
    this.impactSparks = new ImpactSparks(this.scene, 84);
    this.cockpitMirror = null;
    this._skidWheelPts = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this._sparkPosTmp = new THREE.Vector3();
    this._sparkNormTmp = new THREE.Vector3();

    this._setupLights();
    this.loadStage(this.stageId);
    this.loadCar(this.carId);
  }

  _setupLights() {
    this.isSunset = false;
    this.hemiLight = new THREE.HemisphereLight(0xffe9c2, 0x8f3b1e, 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffebbf, 1.35);
    this.sunLight.castShadow = true;
    const shRes = ('ontouchstart' in window) ? 1536 : 2048;
    this.sunLight.shadow.mapSize.set(shRes, shRes);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 185;
    this.sunLight.shadow.camera.left = -54;
    this.sunLight.shadow.camera.right = 54;
    this.sunLight.shadow.camera.top = 54;
    this.sunLight.shadow.camera.bottom = -54;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffcba4, 0.34);
    this.rimLight.position.set(-28, 16, -22);
    this.scene.add(this.rimLight);

    this.sunFlare = createSunFlareBillboard();
    this.scene.add(this.sunFlare);
    this.sunsetAtmosphere = new SunsetAtmosphere(this.scene, { pixelRatio: (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) });
    this._cockpitHead = { lat: 0, latV: 0, fwd: 0, fwdV: 0, vibPhase: 0, lastMode: '' };
  }

  setSunsetMode(isSunset) {
    this.isSunset = !!isSunset;
    const stage = getStageById(this.stageId);
    if (this.isSunset) {
      this.scene.background = new THREE.Color(0xd9734e);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(0xf2aa74);
        this.scene.fog.density = 0.00115;
      }
      this.sunLight.color.setHex(0xffb866);
      this.sunLight.intensity = 2.35;
      this.hemiLight.color.setHex(0xffcca0);
      this.hemiLight.groundColor.setHex(0x6b7d3c);
      this.hemiLight.intensity = 0.82;
      if (this.rimLight) {
        this.rimLight.color.setHex(0xff9a52);
        this.rimLight.intensity = 0.36;
      }
    } else {
      this.scene.background = new THREE.Color(stage.skyTop || 0x1d86ec);
      if (this.scene.fog) {
        this.scene.fog.color.setHex(stage.fogColor || 0xdfefd8);
        this.scene.fog.density = stage.fogDensity || 0.00105;
      }
      this.sunLight.color.setHex(stage.sunColor || 0xfff5d6);
      this.sunLight.intensity = 2.25;
      this.hemiLight.color.setHex(0xbbe6ff);
      this.hemiLight.groundColor.setHex(0x5c7a3b);
      this.hemiLight.intensity = 0.85;
      if (this.rimLight) {
        this.rimLight.color.setHex(0xfff0c2);
        this.rimLight.intensity = 0.28;
      }
    }
    if (this.track && this.track.setSunsetMode) {
      this.track.setSunsetMode(this.isSunset);
    }
    if (this.sunFlare) {
      if (this.isSunset) {
        this.sunFlare.userData.sunDir.set(0.55, 0.24, 0.45).normalize();
        this.sunFlare.material.uniforms.uSunColor.value.setHex(0xffd27a);
        this.sunFlare.material.uniforms.uHaloColor.value.setHex(0xff7733);
      if (this.sunsetAtmosphere) this.sunsetAtmosphere.enhanceLighting(this.scene, { sunLight: this.sunLight, hemiLight: this.hemiLight });
      } else {
        this.sunFlare.userData.sunDir.set(0.48, 0.62, -0.52).normalize();
        this.sunFlare.material.uniforms.uSunColor.value.setHex(0xfff4d0);
        this.sunFlare.material.uniforms.uHaloColor.value.setHex(0xffb85c);
      }
    }
    if (this.carMesh?.userData?.setHeadlightMode) {
      this.carMesh.userData.setHeadlightMode(this.isSunset);
    }
    return this.isSunset;
  }

  _prepareStageScene(stageId) {
    if (this.track) {
      if (this.track.root) this.scene.remove(this.track.root);
      if (typeof this.track.dispose === 'function') this.track.dispose();
      this.track = null;
    }
    const stage = getStageById(stageId);
    this.stageId = stage.id;
    this.physics.setSpecs(getVehicleById(this.carId), stage);

    this.scene.background = new THREE.Color(stage.skyTop);
    this.scene.fog = new THREE.FogExp2(stage.fogColor, stage.fogDensity || 0.0020);
    this.sunLight.color.setHex(stage.sunColor);

    if (stage.id === 'canyon') {
      this.setSunsetMode(this.isSunset);
    } else if (stage.id === 'alpine') {
      this.hemiLight.color.setHex(0xcde3f5);
      this.hemiLight.groundColor.setHex(0x2d4232);
      this.hemiLight.intensity = 0.85;
    } else {
      this.hemiLight.color.setHex(0xd8f3ff);
      this.hemiLight.groundColor.setHex(0x1f6e8c);
      this.hemiLight.intensity = 0.95;
    }
    return stage;
  }

  _finalizeStageTrack(stage, track) {
    this.track = track;
    this.trackSeed = track.seed || this.trackSeed;
    this.trackMode = track.mode || this.trackMode;
    this.scene.add(this.track.root);
    if (this.track.setSunsetMode) this.track.setSunsetMode(this.isSunset);
    this.vfx.setBiome(stage.id);

    const spawn = this.track.getSpawnTransform();
    this.physics.reset(spawn.position, spawn.yaw);
    if (this.damageState) this.damageState.reset();
    if (this.cameraShake) this.cameraShake.reset();
    if (this.skidmarks) this.skidmarks.clear();
    this.physics.damageEngineMul = 1.0;
    this.physics.damageSteerBias = 0.0;
    this.physics.lastSampleIdx = this.track.startIdx || 0;
    this.physics.stageFinished = false;
    this.carDust = 0;
    this.carMud = 0;
    this.rivalDirt = 0;
    this.rivalSampleF = (this.track.startIdx || 0) + 3.0;
    this.rivalLatOffset = 2.0;
    this.rivalLatVel = 0;
    if (this.carMesh?.userData?.setDirtLevels) this.carMesh.userData.setDirtLevels(0, 0);
    this.camYaw = spawn.yaw;
    this.camDistOffset = 0;
    this.camDriftLookOffset = 0;
    this.camInitialized = false;
    this.raceTime = 0;
    this.raceStarted = false;
    this.stageFinished = false;
    this.stageFinishTime = null;
    this.physics.stageFinished = false;
    this.physics.lastSampleIdx = this.track?.startIdx || 0;
    this.rivalSampleF = (this.track?.startIdx || 0) + 3.0;
    this.stageFinished = false;
    this.stageFinishTime = null;
    this.currentLapStart = 0;
    this.bestLapTime = null;
    this.physics.lap = 1;
    if (this.carMesh) {
      this.physics.applyToCarMesh(this.carMesh, 0.016);
    }
    return stage;
  }

  loadStage(stageId, options = {}) {
    const stage = this._prepareStageScene(stageId);
    const track = buildRallyTrack(stage.id, {
      isLegacyGL: this.isLegacyGL,
      seed: options.seed || this.trackSeed,
      mode: options.mode || this.trackMode,
      layout: options.layout || null,
    });
    return this._finalizeStageTrack(stage, track);
  }

  async loadStageAsync(stageId, options = {}, onProgress = null) {
    const stage = this._prepareStageScene(stageId);
    const track = await buildRallyTrackAsync(stage.id, {
      isLegacyGL: this.isLegacyGL,
      seed: options.seed || this.trackSeed,
      mode: options.mode || this.trackMode,
      layout: options.layout || null,
    }, onProgress);
    return this._finalizeStageTrack(stage, track);
  }

  loadCar(carId, liveryOverride = null) {
    const spec = getVehicleById(carId);
    this.carId = spec.id;
    this.livery = liveryOverride || spec.defaultLivery;
    this.physics.setSpecs(spec, getStageById(this.stageId));

    if (this.cockpitMirror) {
      this.cockpitMirror.dispose();
      this.cockpitMirror = null;
    }
    if (this.carMesh) {
      if (this.carMesh.userData?.dispose) this.carMesh.userData.dispose();
      this.scene.remove(this.carMesh);
    }
    this.carMesh = spec.createMesh({
      livery: this.livery,
      includeLightPod: spec.supportsLightPod,
      headlightsOn: true,
      brakeLightsOn: false,
      underglowOn: true,
      isLegacyGL: this.isLegacyGL,
    });
    enhanceCarGloss(this.carMesh);
    attachRallyHeadlightBeams(this.carMesh);
    if (this.carMesh.userData.setHeadlightMode) {
      this.carMesh.userData.setHeadlightMode(this.isSunset);
    }
    this.carContactShadow = createCarContactShadow(2.35, 4.65);
    this.carMesh.add(this.carContactShadow);
    optimizeCarMesh(this.carMesh, mergeStaticMeshesByMaterial);
    this.scene.add(this.carMesh);
    this.cockpitMirror = new CockpitMirror(this.scene, this.carMesh);
    this.physics.applyToCarMesh(this.carMesh, 0.016);

    // Spawn Blue #7 Rival Rally Car (reference-matched!)
    if (this.rivalMesh) {
      if (this.rivalMesh.userData?.dispose) this.rivalMesh.userData.dispose();
      this.scene.remove(this.rivalMesh);
    }
    const rivalLivery = this.livery === 'blue' ? 'red' : 'blue';
    this.rivalMesh = spec.createMesh({
      livery: rivalLivery,
      isRival: true,
      includeLightPod: true,
      headlightsOn: true,
      brakeLightsOn: false,
      underglowOn: false,
      isLegacyGL: this.isLegacyGL,
    });
    enhanceCarGloss(this.rivalMesh);
    this.rivalContactShadow = createCarContactShadow(2.30, 4.55);
    this.rivalMesh.add(this.rivalContactShadow);
    this.scene.add(this.rivalMesh);
    this.rivalSampleF = 6.0;
    return spec;
  }

  resetRace() {
    if (!this.track) return;
    const spawn = this.track.getSpawnTransform();
    this.physics.reset(spawn.position, spawn.yaw);
    this.physics.lastSampleIdx = this.track.startIdx || 0;
    this.physics.stageFinished = false;
    this.physics.passedHalfway = false;
    this.physics.lap = 1;
    this.raceTime = 0;
    this.raceStarted = false;
    this.stageFinished = false;
    this.stageFinishTime = null;
    this.currentLapStart = 0;
    this.carDust = 0;
    this.carMud = 0;
    this.rivalDirt = 0;
    this.rivalSampleF = (this.track.startIdx || 0) + 3.0;
    this.rivalLatOffset = 2.0;
    this.rivalLatVel = 0;
    if (this.carMesh?.userData?.setDirtLevels) this.carMesh.userData.setDirtLevels(0, 0);
    if (this.vfx?.setBiome) this.vfx.setBiome(this.stageId);
    this.camYaw = spawn.yaw;
    this.camDistOffset = 0;
    this.camDriftLookOffset = 0;
    this.camInitialized = false;
    if (this.carMesh) this.physics.applyToCarMesh(this.carMesh, 0.016);
  }

  respawnCar() {
    if (this.track) {
      this.physics.respawnOnTrack(this.track);
      if (this.damageState) this.damageState.reset();
      this.physics.damageEngineMul = 1.0;
      this.physics.damageSteerBias = 0.0;
      this.camYaw = this.physics.yaw;
      this.camInitialized = false;
      this.physics.applyToCarMesh(this.carMesh, 0.016);
    }
  }

  cycleCameraMode() {
    this.cameraModeIdx = (this.cameraModeIdx + 1) % RACE_CAMERA_MODES.length;
    return RACE_CAMERA_MODES[this.cameraModeIdx];
  }

  isCockpitCamera() {
    return RACE_CAMERA_MODES[this.cameraModeIdx]?.id === 'cockpit';
  }

  setDamageEnabled(enabled) {
    if (this.damageState) {
      this.damageState.enabled = !!enabled;
      if (!enabled) {
        this.damageState.reset();
        this.physics.damageEngineMul = 1.0;
        this.physics.damageSteerBias = 0.0;
      }
    }
  }

  getIntegrityPercent() {
    return this.damageState ? this.damageState.getHudPercent() : 100;
  }

  update(dt, input, camera, startState = null, renderer = null) {
    const clampedDt = Math.min(0.05, dt);
    this.elapsedTime += clampedDt;
    const locked = !!startState?.isLocked;
    if (!locked && !this.raceStarted && (startState?.justLaunched || input.throttle > 0.05 || this.physics.speedMs > 1.5)) {
      this.raceStarted = true;
    }
    if (this.raceStarted && !this.stageFinished) this.raceTime += clampedDt;
    const physInput = locked
      ? { ...input, throttle: startState?.revAllowed ? (input.throttle || 0) : 0, brake: 1, handbrake: true, nitro: false }
      : (startState?.launchBoostActive
          ? { ...input, throttle: Math.min(1.2, (input.throttle || 0) * 1.2) }
          : input);

    // Fixed 60Hz physics outer step (240Hz internal substeps) + render interpolation!
    const FIXED_DT = 1 / 60;
    this._physAccum = Math.min(0.06, this._physAccum + clampedDt);
    let lapCompleted = false;
    let stageCompleted = false;
    while (this._physAccum >= FIXED_DT) {
      if (this.damageState) {
        this.physics.damageEngineMul = this.damageState.getEngineMultiplier();
        this.physics.damageSteerBias = this.damageState.getSteerBias();
      }
      const res = this.physics.step(FIXED_DT, physInput, this.track);
      if (locked) { this.physics.velocity.set(0, 0, 0); this.physics.speedMs = 0; this.physics.speedKmh = 0; }
      if (this.track?.obstacleGrid) {
        const obsHit = resolveObstacleCollisions(this.physics, this.track.obstacleGrid, this.damageState, FIXED_DT);
        if (obsHit && obsHit.hit && this.physics._prevPos) {
          this.physics._prevPos.lerp(this.physics.position, 0.5);
        }
        if (obsHit && obsHit.hit && obsHit.severity > 0.12 && this.cameraShake) this.cameraShake.addTrauma(Math.min(0.85, obsHit.severity * 0.72));
        if (obsHit && obsHit.hit && obsHit.severity > 0.12 && this.impactSparks) {
          this._sparkPosTmp.set(obsHit.cx, this.physics.position.y + 0.55, obsHit.cz);
          this._sparkNormTmp.set(this.physics.position.x - obsHit.cx, 0.45, this.physics.position.z - obsHit.cz).normalize();
          this.impactSparks.emit(this._sparkPosTmp, this._sparkNormTmp, Math.min(1.6, obsHit.severity * 1.35));
        }
        if (obsHit && obsHit.hit && obsHit.severity > 0.18 && this.vfx?.spawnSpark) {
          for (let si = 0; si < 5; si++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 2.5 + Math.random() * 5.0;
            this.vfx.spawnSpark(obsHit.cx, this.physics.position.y + 0.55, obsHit.cz, Math.cos(ang) * spd, 1.8 + Math.random() * 2.5, Math.sin(ang) * spd, ang, false, this.physics.position.y + 0.04);
          }
        }
      }
      if (res.lapCompleted) lapCompleted = true;
      if (res.stageCompleted) stageCompleted = true;
      this._physAccum -= FIXED_DT;
    }
    if (stageCompleted && !this.stageFinished) {
      this.stageFinished = true;
      this.stageFinishTime = this.raceTime;
      if (this.vfx && this.vfx.triggerLapFinishBurst) {
        this.vfx.triggerLapFinishBurst(this.physics.position);
      }
    }
    if (lapCompleted) {
      if (this.vfx && this.vfx.triggerLapFinishBurst) {
        this.vfx.triggerLapFinishBurst(this.physics.position);
      }
      const lapDuration = this.raceTime - this.currentLapStart;
      this.currentLapStart = this.raceTime;
      if (this.bestLapTime === null || lapDuration < this.bestLapTime) {
        this.bestLapTime = lapDuration;
      }
    }
    if (this.physics.justAutoRespawned) {
      this.physics.justAutoRespawned = false;
      this.camYaw = this.physics.yaw;
      this.camDriftLookOffset = 0;
      this.camInitialized = false;
    }
    const interpAlpha = this._physAccum / FIXED_DT;
    this.physics.applyToCarMesh(this.carMesh, clampedDt, interpAlpha);
    if (this.carMesh?.userData?.setLights) {
      const hlOn = !(this.damageState?.headlightBroken && Math.sin(this.elapsedTime * 23) > 0.35);
      this.carMesh.userData.setLights(hlOn, input.brake > 0.1 || input.handbrake);
    }
    if (this.carMesh?.userData?.updateDynamicBody) {
      const prevSpd = this._prevDynSpeedMs || 0;
      const accelEst = (this.physics.speedMs - prevSpd) / Math.max(0.008, clampedDt);
      this._prevDynSpeedMs = this.physics.speedMs;
      const latGEst = (this.physics.angularVel || 0) * (this.physics.speedMs || 0);
      const bumpEst = Math.max(-1, Math.min(1, (this.physics.velocity?.y || 0) * 0.18));
      this.carMesh.userData.updateDynamicBody(clampedDt, {
        speedMs: this.physics.speedMs,
        accel: accelEst,
        latG: latGEst,
        slipRad: THREE.MathUtils.degToRad(this.physics.signedSlipDeg || 0),
        dust: this.carDust || 0,
        rpmN: THREE.MathUtils.clamp(((this.physics.rpm || 1200) - 900) / 7200, 0, 1),
        bump: bumpEst,
        brake: this.physics.brakePressure || (input.brake > 0.05 ? input.brake : 0),
        handbrake: this.physics.handbrakePressure || (input.handbrake ? 1 : 0),
        weightShiftFront: this.physics.weightShiftFront || 0,
      });
    }
    if (this.carMesh?.userData?.updateCockpit) {
      const rpmNorm = THREE.MathUtils.clamp(((this.physics.rpm || 1200) - 1200) / 6300, 0, 1);
      this.carMesh.userData.updateCockpit(clampedDt, {
        steerNorm: this.physics.steerInputSmoothed || 0,
        handbrake: this.physics.handbrakePressure || 0,
        gear: this.physics.gear || 1,
        rpmNorm,
        speedKmh: this.physics.speedKmh || 0,
        turboBoost: this.physics.turboBoost || 0,
      });
    }
    if (this.carContactShadow) {
      const airFade = this.physics.isAirborne ? 0.14 : 0.54;
      this.carContactShadow.material.uniforms.uOpacity.value += (airFade - this.carContactShadow.material.uniforms.uOpacity.value) * (1 - Math.exp(-10 * clampedDt));
    }

    // Move sun shadow frustum with player car
    const px = this.physics.position.x;
    const py = this.physics.position.y;
    const pz = this.physics.position.z;
    const shFwdX = -Math.sin(this.physics.yaw) * 24;
    const shFwdZ = -Math.cos(this.physics.yaw) * 24;
    const tx = px + shFwdX;
    const tz = pz + shFwdZ;
    if (this.isSunset) {
      this.sunLight.position.set(tx + 52, py + 24, tz + 34);
    } else {
      this.sunLight.position.set(tx + 46, py + 54, tz - 50);
    }
    this.sunLight.target.position.set(tx, py, tz);

    this.track.update(this.elapsedTime, this.physics.position, this.physics.velocity, (this.physics.backfireTimer || 0) > 0.01);
      // Slipstream petal & golden straw burst when blasting close to roadside edges/sunflowers!
      if (this.physics.speedMs > 18 && this.vfx?.spawnWakePetals) {
        const edgeProx = Math.max(this.physics.wheelEdgeFactor?.[0] || 0, this.physics.wheelEdgeFactor?.[1] || 0, this.physics.offRoad ? 1 : 0);
        if (edgeProx > 0.35 && Math.random() < clampedDt * 12.0 * edgeProx) {
          this.vfx.spawnWakePetals(this.physics.position, this.physics.velocity, edgeProx > 0.75 ? 4 : 2, this.physics.offRoad, this.physics.yaw);
        }
      }
    this.vfx.update(clampedDt, this.physics, camera?.position);

    // Dynamic rally dust & mud accumulation on chassis, rockers, rear hatch & windshield!
    if (this.carMesh?.userData?.setDirtLevels) {
      const spdN = THREE.MathUtils.clamp(Math.abs(this.physics.speedMs) / 28.0, 0, 1.4);
      const slipN = THREE.MathUtils.clamp((Math.abs(THREE.MathUtils.degToRad(this.physics.signedSlipDeg || 0)) * 1.8) + (this.physics.isDrifting ? 0.55 : 0), 0, 1.5);
      const offRoadBoost = this.physics.offRoad ? 2.6 : 1.0;
      if (spdN > 0.06) {
        this.carDust = Math.min(1.0, this.carDust + clampedDt * (0.014 * spdN + 0.026 * slipN * spdN) * offRoadBoost);
        this.carMud = Math.min(1.0, this.carMud + clampedDt * (0.006 * spdN + 0.028 * slipN * spdN) * (this.physics.offRoad ? 3.2 : 1.0));
      }
      this.carMesh.userData.setDirtLevels(this.dirtEnabled ? this.carDust : 0, this.dirtEnabled ? this.carMud : 0);
      if (this.carMesh.userData.updateDirtTransform) this.carMesh.userData.updateDirtTransform();
    }
    if (this.rivalMesh?.userData?.setDirtLevels) {
      this.rivalDirt = Math.min(0.88, this.rivalDirt + clampedDt * 0.012);
      this.rivalMesh.userData.setDirtLevels(this.dirtEnabled ? this.rivalDirt : 0, this.dirtEnabled ? this.rivalDirt * 0.72 : 0);
      if (this.rivalMesh.userData.updateDirtTransform) this.rivalMesh.userData.updateDirtTransform();
    }

    // Update Blue #7 Rival Rally Car cruising & drifting ahead on the canyon track!
    if (this.rivalMesh && this.track && this.track.samples && this.track.samples.length > 10) {
      const samps = this.track.samples;
      const N = samps.length;
      const stepM = this.track.totalLength / N;
      const pIdx = this.physics.lastSampleIdx || 0;
      const isClosed = this.track.closed !== false;
      let diffSamples = this.rivalSampleF - pIdx;
      if (isClosed) {
        if (diffSamples < -N * 0.5) diffSamples += N;
        if (diffSamples > N * 0.5) diffSamples -= N;
      }
      const diffM = diffSamples * stepM;

      const baseSpeedMs = 24.5;
      let targetSpeedMs = baseSpeedMs;
      if (diffM > 52) targetSpeedMs = Math.max(15.5, this.physics.speedMs * 0.86);
      else if (diffM < -12) targetSpeedMs = Math.min(34.0, Math.max(24.0, this.physics.speedMs * 1.10));
      else if (diffM < 18) targetSpeedMs = Math.min(31.0, Math.max(21.5, this.physics.speedMs * 1.04));

      if (!isClosed) {
        const finIdx = this.track.finishIdx || (N - 36);
        if (this.rivalSampleF >= finIdx) {
          const stopDistLeft = Math.max(0, (N - 6) - this.rivalSampleF);
          targetSpeedMs = Math.min(targetSpeedMs, stopDistLeft * 1.1);
        }
        this.rivalSampleF = Math.min(N - 6, this.rivalSampleF + (targetSpeedMs * clampedDt) / Math.max(0.5, stepM));
      } else {
        this.rivalSampleF = (this.rivalSampleF + (targetSpeedMs * clampedDt) / Math.max(0.5, stepM)) % N;
      }
      const i0 = isClosed ? (Math.floor(this.rivalSampleF) % N) : Math.min(N - 2, Math.floor(this.rivalSampleF));
      const i1 = isClosed ? ((i0 + 1) % N) : Math.min(N - 1, i0 + 1);
      const frac = this.rivalSampleF - Math.floor(this.rivalSampleF);
      const s0 = samps[i0];
      const s1 = samps[i1];

      // Smart lateral racing line + active side-by-side overtaking avoidance on 13m track
      const pDx = this.physics.position.x - s0.point.x;
      const pDz = this.physics.position.z - s0.point.z;
      const playerLat = pDx * s0.right.x + pDz * s0.right.z;
      let targetLat = Math.sin(this.elapsedTime * 0.62) * 1.35;
      if (Math.abs(diffM) < 16.5) {
        // Actively steer to opposite lane so rival passes cleanly instead of ghosting into player's rear!
        const passSide = playerLat >= 0 ? -1 : 1;
        targetLat = THREE.MathUtils.clamp(playerLat + passSide * 3.15, -4.6, 4.6);
      }
      // Spring-damped lateral dynamics so bumps visibly push rival sideways!
      const latForce = (targetLat - this.rivalLatOffset) * 7.5 - this.rivalLatVel * 4.4;
      this.rivalLatVel += latForce * clampedDt;
      this.rivalLatOffset = THREE.MathUtils.clamp(this.rivalLatOffset + this.rivalLatVel * clampedDt, -5.2, 5.2);

      const prevRx = this.rivalPos.x, prevRz = this.rivalPos.z;
      this.rivalPos.lerpVectors(s0.point, s1.point, frac);
      this.rivalPos.addScaledVector(s0.right, this.rivalLatOffset);
      const sinBankR = Math.sin(s0.camberAngle || 0);
      this.rivalPos.y += this.rivalLatOffset * sinBankR + 0.04;

      const tanX = THREE.MathUtils.lerp(s0.tangent.x, s1.tangent.x, frac);
      const tanZ = THREE.MathUtils.lerp(s0.tangent.z, s1.tangent.z, frac);
      const tanLen = Math.hypot(tanX, tanZ) || 1;
      const dirX = tanX / tanLen, dirZ = tanZ / tanLen;
      if (clampedDt > 0.001) {
        this.rivalVel.set(dirX * targetSpeedMs + s0.right.x * this.rivalLatVel, 0, dirZ * targetSpeedMs + s0.right.z * this.rivalLatVel);
      }
      const driftSlip = THREE.MathUtils.clamp((s0.curvature || 0) * 0.42 + this.rivalLatVel * 0.035, -0.32, 0.32);
      this.rivalYaw = Math.atan2(dirX, dirZ) + Math.PI + driftSlip;

      // Real Dual-Sphere Capsule Car-to-Car Physics Collision (door-to-door rubbing, bumper hits, sparks & body jolt!)
      this.rivalCollisionCd = Math.max(0, (this.rivalCollisionCd || 0) - clampedDt);
      const pSin = Math.sin(this.physics.yaw), pCos = Math.cos(this.physics.yaw);
      const pFwdX = -pSin, pFwdZ = -pCos;
      const rSin = Math.sin(this.rivalYaw), rCos = Math.cos(this.rivalYaw);
      const rFwdX = -rSin, rFwdZ = -rCos;
      const AXLE_HALF = 1.18;
      const CAR_RAD = 0.96;
      const MIN_DIST = CAR_RAD * 2.0;

      // Quick broadphase check (< 5.2m center-to-center)
      const cDx = this.physics.position.x - this.rivalPos.x;
      const cDz = this.physics.position.z - this.rivalPos.z;
      if (cDx * cDx + cDz * cDz < 27.0) {
        let deepestPen = 0;
        let hitNx = 0, hitNz = 0, hitCx = 0, hitCz = 0, hitLeverP = 0;
        for (const pSign of [-1, 1]) {
          const pxS = this.physics.position.x + pFwdX * (pSign * AXLE_HALF);
          const pzS = this.physics.position.z + pFwdZ * (pSign * AXLE_HALF);
          for (const rSign of [-1, 1]) {
            const rxS = this.rivalPos.x + rFwdX * (rSign * AXLE_HALF);
            const rzS = this.rivalPos.z + rFwdZ * (rSign * AXLE_HALF);
            const dx = pxS - rxS;
            const dz = pzS - rzS;
            const d2 = dx * dx + dz * dz;
            if (d2 < MIN_DIST * MIN_DIST && d2 > 1e-6) {
              const d = Math.sqrt(d2);
              const pen = MIN_DIST - d;
              if (pen > deepestPen) {
                deepestPen = pen;
                hitNx = dx / d;
                hitNz = dz / d;
                hitCx = (pxS + rxS) * 0.5;
                hitCz = (pzS + rzS) * 0.5;
                // Torque arm along player forward axis (front/rear quarter-panel hits spin realistically!)
                hitLeverP = pSign * AXLE_HALF * (pFwdX * hitNz - pFwdZ * hitNx);
              }
            }
          }
        }

        if (deepestPen > 0.001) {
          // 1. Positional separation (60% player, 40% rival) — ZERO ghosting or clipping!
          const pPush = deepestPen * 0.62;
          const rPush = deepestPen * 0.38;
          this.physics.position.x += hitNx * pPush;
          this.physics.position.z += hitNz * pPush;

          const rPushLat = -(hitNx * s0.right.x + hitNz * s0.right.z) * rPush;
          const rPushFwd = -(hitNx * dirX + hitNz * dirZ) * rPush;
          this.rivalLatOffset = THREE.MathUtils.clamp(this.rivalLatOffset + rPushLat, -5.4, 5.4);
          const dR = rPushFwd / Math.max(0.5, stepM);
          this.rivalSampleF = isClosed ? ((this.rivalSampleF + dR + N) % N) : THREE.MathUtils.clamp(this.rivalSampleF + dR, 0, N - 6);
          this.rivalPos.x -= hitNx * rPush;
          this.rivalPos.z -= hitNz * rPush;

          // 2. Elastic + friction velocity impulse
          const relVx = this.physics.velocity.x - this.rivalVel.x;
          const relVz = this.physics.velocity.z - this.rivalVel.z;
          const vRelN = relVx * hitNx + relVz * hitNz;
          if (vRelN < 0) {
            const impactSpd = -vRelN;
            const restitution = 0.36;
            const jImp = (1 + restitution) * impactSpd;
            this.physics.velocity.x += hitNx * (jImp * 0.62);
            this.physics.velocity.z += hitNz * (jImp * 0.62);
            this.physics.angularVel = THREE.MathUtils.clamp(
              (this.physics.angularVel || 0) + hitLeverP * impactSpd * 0.14,
              -3.4, 3.4
            );
            // Push rival sideways & rock its suspension body!
            const rImpLat = -(hitNx * s0.right.x + hitNz * s0.right.z) * (jImp * 0.45);
            this.rivalLatVel += rImpLat;
            this.rivalBumpRollVel += Math.sign(rImpLat || 1) * Math.min(2.6, 0.7 + impactSpd * 0.25);

            // 3. Bright metal contact sparks + camera thud + audio crunch!
            if (this.rivalCollisionCd <= 0 && impactSpd > 0.6) {
              if (this.impactSparks) { // rivalSparkEmit
                this._sparkPosTmp.set((this.physics.position.x + this.rivalPos.x) * 0.5, this.physics.position.y + 0.55, (this.physics.position.z + this.rivalPos.z) * 0.5);
                this._sparkNormTmp.set(hitNx, 0.45, hitNz).normalize();
                this.impactSparks.emit(this._sparkPosTmp, this._sparkNormTmp, Math.min(1.5, impactSpd * 0.18));
              }
              this.rivalCollisionCd = 0.08;
              this.physics.impactEvent = Math.max(this.physics.impactEvent || 0, Math.min(1.0, impactSpd / 14.0));
              this.camLandingVel -= Math.min(1.6, impactSpd * 0.16);
              if (this.vfx && this.vfx._spawnSpark) {
                const sparkCount = Math.min(18, Math.max(6, Math.round(impactSpd * 1.8)));
                for (let sk = 0; sk < sparkCount; sk++) {
                  const sAng = Math.random() * Math.PI * 2;
                  const sSpd = 2.5 + Math.random() * (4.5 + impactSpd * 0.6);
                  this.vfx._spawnSpark(
                    hitCx + (Math.random() - 0.5) * 0.25,
                    this.rivalPos.y + 0.52 + Math.random() * 0.35,
                    hitCz + (Math.random() - 0.5) * 0.25,
                    Math.cos(sAng) * sSpd + this.rivalVel.x * 0.35,
                    1.6 + Math.random() * 3.4,
                    Math.sin(sAng) * sSpd + this.rivalVel.z * 0.35,
                    sAng,
                    false,
                    this.rivalPos.y + 0.04
                  );
                }
              }
            }
          }
          // Re-sync player mesh using current frame interpolation alpha (prevents mid-frame jump!)
          this.physics.applyToCarMesh(this.carMesh, 0.001, interpAlpha);
        }
      }

      // Damped suspension rock on rival after door-to-door hit
      this.rivalBumpRollVel += (-this.rivalBumpRoll * 28.0 - this.rivalBumpRollVel * 5.2) * clampedDt;
      this.rivalBumpRoll = THREE.MathUtils.clamp(this.rivalBumpRoll + this.rivalBumpRollVel * clampedDt, -0.24, 0.24);

      this.rivalMesh.position.copy(this.rivalPos);
      this.rivalMesh.rotation.order = 'YXZ';
      this.rivalMesh.rotation.set(0, this.rivalYaw, -driftSlip * 0.14 + this.rivalBumpRoll);
      if (this.rivalMesh.userData?.updateDirtTransform) this.rivalMesh.userData.updateDirtTransform();
      if (this.rivalMesh.userData?.applyPhysicsWheels) {
        const rOmega = targetSpeedMs / 0.34;
        this.rivalMesh.userData.applyPhysicsWheels([0, 0, 0, 0], [rOmega, rOmega, rOmega, rOmega], clampedDt);
      }
      if (this.rivalMesh.userData?.setSteerAngle) {
        this.rivalMesh.userData.setSteerAngle(THREE.MathUtils.clamp(-driftSlip * 1.4, -0.45, 0.45));
      }
      if (this.rivalMesh.userData?.setLights) {
        this.rivalMesh.userData.setLights(true, Math.abs(s0.curvature || 0) > 0.24);
      }

      this.playerPositionRank = diffM > 2.5 ? 2 : 1;
      const refSpd = Math.max(12, this.physics.speedMs, targetSpeedMs);
      this.rivalGapSec = diffM / refSpd;

      // Kick up sunlit gravel dust behind rival rear tires!
      this.rivalDustAccum += clampedDt * 18 * (this.vfx?.densityScale ?? 1.0);
      if (this.rivalDustAccum >= 1 && this.vfx && this.vfx._spawn) {
        this.rivalDustAccum -= 1;
        const rSin = Math.sin(this.rivalYaw);
        const rCos = Math.cos(this.rivalYaw);
        for (const sideX of [-0.75, 0.75]) {
          const wx = this.rivalPos.x + rCos * sideX + rSin * 1.25;
          const wz = this.rivalPos.z - rSin * sideX + rCos * 1.25;
          this.vfx._spawn(
            wx + (Math.random() - 0.5) * 0.25,
            this.rivalPos.y + 0.22,
            wz + (Math.random() - 0.5) * 0.25,
            (Math.random() - 0.5) * 1.2,
            0.75 + Math.random() * 0.9,
            (Math.random() - 0.5) * 1.2,
            0.68,
            0.70,
            2.9,
            0.52
          );
          if (Math.random() < 0.35 && this.vfx._spawnRock) {
            this.vfx._spawnRock(
              wx, this.rivalPos.y + 0.16, wz,
              rSin * 5.2 + (Math.random() - 0.5) * 2.5,
              2.1 + Math.random() * 2.2,
              rCos * 5.2 + (Math.random() - 0.5) * 2.5,
              this.rivalPos.y + 0.05,
              0.85
            );
          }
        }
      }
    }

    // Velocity-Blended Drift Chase Cam + Cockpit + Hood + Helicopter
    if (camera) {
      const sinY = Math.sin(this.physics.yaw);
      const cosY = Math.cos(this.physics.yaw);
      _carFwd.set(-sinY, 0, -cosY);

      // Subtle damped landing thud + radial dust/gravel shockwave on jump touchdowns
      if (this.prevAirborne && !this.physics.isAirborne && this.prevVelY < -1.4) {
        this.camLandingVel += Math.max(-2.6, this.prevVelY * 0.22);
        if (this.vfx && this.vfx.triggerLandingBurst) {
          this.vfx.triggerLandingBurst(this.physics.position, Math.abs(this.prevVelY));
        }
      }
      this.prevAirborne = this.physics.isAirborne;
      this.prevVelY = this.physics.velocity.y;
      this.camLandingVel += (-92 * this.camLandingOffset - 14.5 * this.camLandingVel) * clampedDt;
      this.camLandingOffset = THREE.MathUtils.clamp(this.camLandingOffset + this.camLandingVel * clampedDt, -0.26, 0.14);
      if (this.physics.impactEvent > 0.08) {
        this.camImpactShake = Math.min(0.28, this.camImpactShake + this.physics.impactEvent * 0.22);
      }
      this.camImpactShake *= Math.exp(-11.0 * clampedDt);

      const mode = RACE_CAMERA_MODES[this.cameraModeIdx].id;
      if (mode === 'chase') {
        // 1. Velocity-blended DiRT Rally camera yaw (swings smoothly with drift vector to reveal upcoming apex)
        const horizSpeed = this.physics.speedMs;
        const slipDeg = this.physics.signedSlipDeg || 0;
        const absSlip = Math.abs(slipDeg);
        const driftWeight = smoothstep(5.0, 26.0, absSlip) * smoothstep(5.0, 14.0, horizSpeed);
        let targetYaw = this.physics.yaw;
        if (this.physics.forwardSpeed > 1.5 && horizSpeed > 3.5) {
          const velYaw = Math.atan2(-this.physics.velocity.x, -this.physics.velocity.z);
          const blendW = (0.68 + 0.16 * driftWeight) * smoothstep(4.0, 14.0, horizSpeed);
          targetYaw = lerpAngle(this.physics.yaw, velYaw, blendW);
        }
        const yawK = 1 - Math.exp(-(9.5 + 3.0 * driftWeight) * clampedDt);
        this.camYaw = this.camInitialized ? lerpAngle(this.camYaw, targetYaw, yawK) : targetYaw;

        const cSin = Math.sin(this.camYaw);
        const cCos = Math.cos(this.camYaw);
        _camFwd.set(-cSin, 0, -cCos);
        _camRight.set(cCos, 0, -cSin);

        // 2. True camera-local horizon roll (+-3.2 deg) synced to lateral G, drift & road camber at ANY 360-deg heading
        const targetCamRoll = THREE.MathUtils.clamp(
          (this.physics.aLatSmooth || 0) * 0.0034 + (this.physics.roadCamber || 0) * 0.42,
          -0.056,
          0.056
        );
        this.camRollSmooth = (this.camRollSmooth || 0) + (targetCamRoll - (this.camRollSmooth || 0)) * (1 - Math.exp(-8.5 * clampedDt));
        const sinRoll = Math.sin(this.camRollSmooth);
        const cosRoll = Math.cos(this.camRollSmooth);
        camera.up.set(_camRight.x * sinRoll, cosRoll, _camRight.z * sinRoll);

        // 3. Longitudinal accel/brake spring lag (pulls back on launch/nitro, leans in under braking)
        const targetDistOffset = THREE.MathUtils.clamp(this.physics.aLongSmooth * 0.052, -0.42, 0.84)
          + (this.physics.isBoosting ? 0.62 : 0)
          + driftWeight * 0.34;
        this.camDistOffset += (targetDistOffset - this.camDistOffset) * (1 - Math.exp(-5.8 * clampedDt));

        // 4. Deep Look-Into-Drift + Corner Apex Lead (lateral eye-lead + subtle outer orbit framing)
        const slipRatio = THREE.MathUtils.clamp(slipDeg / 28.0, -1.0, 1.0);
        const steerLead = THREE.MathUtils.clamp((this.physics.steerAngle || 0) * 2.2, -0.65, 0.65);
        const speedGate = smoothstep(5.0, 15.0, horizSpeed);
        const targetDriftLook = (slipRatio * 2.65 + steerLead * 0.75) * speedGate;
        this.camDriftLookOffset += (targetDriftLook - this.camDriftLookOffset) * (1 - Math.exp(-6.2 * clampedDt));

        // Subtle outer-side orbit so the drifting car stays framed off-center while the apex opens up ahead
        const targetSideOrbit = -slipRatio * 0.92 * speedGate;
        this.camSideOrbit += (targetSideOrbit - this.camSideOrbit) * (1 - Math.exp(-5.2 * clampedDt));

        // 5. Rut- & surface-aware gravel micro-shake (calmer in compacted ruts, grittier on loose outer berms)
        const speedShakeFactor = smoothstep(7, 42, horizSpeed);
        const avgRut = this.physics.wheelRutFactor
          ? (this.physics.wheelRutFactor[0] + this.physics.wheelRutFactor[1] + this.physics.wheelRutFactor[2] + this.physics.wheelRutFactor[3]) * 0.25
          : 0;
        const baseSurfShake = this.physics.offRoad ? 0.025 : (this.stageId === 'canyon' ? 0.011 : (this.stageId === 'alpine' ? 0.005 : 0.0025));
        const surfShakeMult = baseSurfShake * (1.0 - avgRut * 0.28 + driftWeight * 0.45);
        const boostShake = this.physics.isBoosting ? 0.016 : 0;
        const shakeAmp = (surfShakeMult + boostShake) * speedShakeFactor + this.camImpactShake;
        const shakeX = Math.sin(this.elapsedTime * 31.7) * shakeAmp + Math.sin(this.elapsedTime * 53.1) * shakeAmp * 0.35;
        const shakeY = Math.cos(this.elapsedTime * 47.3) * shakeAmp * 0.85;

        // Portrait-adaptive DiRT camera: pulls back/up & widens vFOV on vertical phones so you see the 13m road & apexes!
        const portraitT = THREE.MathUtils.clamp((1.0 - camera.aspect) / 0.55, 0, 1);
        const dist = 5.45 + portraitT * 2.25 + this.camDistOffset;
        const height = 2.22 + portraitT * 0.98 + shakeY + this.camLandingOffset;
        _desiredCamPos.set(
          px - _camFwd.x * dist + _camRight.x * (this.camSideOrbit + shakeX),
          py + height,
          pz - _camFwd.z * dist + _camRight.z * (this.camSideOrbit + shakeX)
        );
        _desiredLookAt.set(
          px + _camFwd.x * (8.2 + portraitT * 3.8) + _camRight.x * this.camDriftLookOffset,
          py + 1.08 + portraitT * 0.22,
          pz + _camFwd.z * (8.2 + portraitT * 3.8) + _camRight.z * this.camDriftLookOffset
        );

        if (!this.camInitialized) {
          camera.position.copy(_desiredCamPos);
          this.camLookAtCurrent.copy(_desiredLookAt);
          this.camInitialized = true;
        } else {
          const followK = 1 - Math.exp(-14.0 * clampedDt);
          camera.position.lerp(_desiredCamPos, followK);
          this.camLookAtCurrent.lerp(_desiredLookAt, 1 - Math.exp(-15.0 * clampedDt));
        }
        camera.lookAt(this.camLookAtCurrent);

        // 6. Non-linear Dynamic Speed + Drift + Nitro FOV (54 -> 76+ deg with asymmetric attack/release)
        const speedNorm = THREE.MathUtils.clamp(horizSpeed / 48.0, 0, 1.15);
        const speedFovGain = 20.0 * Math.pow(speedNorm, 1.25);
        const driftFovGain = 2.8 * driftWeight;
        const boostFovGain = this.physics.isBoosting ? 7.5 : 0.0;
        const targetFov = THREE.MathUtils.clamp((54.0 + portraitT * 14.0) + speedFovGain + driftFovGain + boostFovGain, 54, 92);
        const fovRate = targetFov > camera.fov ? 8.5 : 4.8; // snappy punch on accel/nitro, smooth settle on braking
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-fovRate * clampedDt));
        if (camera.near !== 0.2) camera.near = 0.2;
        camera.updateProjectionMatrix();
      } else if (mode === 'cockpit') {
        // Rock-steady interpolated cabin eye-point locked directly to carMesh.matrixWorld (ZERO frame-phase jitter!)
        const chHead = this._cockpitHead || (this._cockpitHead = {
          lat: 0, latV: 0, fwd: 0, fwdV: 0, pitchSmooth: 0, rollSmooth: 0, lastMode: '',
          eyeLocal: new THREE.Vector3(),
        });
        const latG = THREE.MathUtils.clamp((this.physics.aLatSmooth || 0) / 9.81, -1.8, 1.8);
        const longG = THREE.MathUtils.clamp((this.physics.aLongSmooth || 0) / 9.81, -1.8, 1.8);
        // Critically-damped G-force head inertia (k=38, c=12.4 -> zeta ~1.0, zero ringing/buzz!)
        chHead.latV += (38 * (-0.018 * latG - chHead.lat) - 12.4 * chHead.latV) * clampedDt;
        chHead.lat = THREE.MathUtils.clamp(chHead.lat + chHead.latV * clampedDt, -0.042, 0.048);
        chHead.fwdV += (34 * (-0.015 * longG - chHead.fwd) - 11.7 * chHead.fwdV) * clampedDt;
        chHead.fwd = THREE.MathUtils.clamp(chHead.fwd + chHead.fwdV * clampedDt, -0.028, 0.038);

        // Read interpolated carMesh transform & low-pass stabilize horizon (like a real driver's vestibular reflex)
        this.carMesh.updateMatrixWorld(true);
        const meshPitch = this.carMesh.rotation.x || 0;
        const meshYaw = this.carMesh.rotation.y || 0;
        const meshRoll = this.carMesh.rotation.z || 0;
        const horizK = 1 - Math.exp(-7.5 * clampedDt);
        chHead.pitchSmooth += (meshPitch - chHead.pitchSmooth) * horizK;
        chHead.rollSmooth += (meshRoll - chHead.rollSmooth) * horizK;

        const sh = this.cameraShake ? this.cameraShake.update(clampedDt, true) : null;
        const aspect = camera.aspect || 1.6;
        const isPortrait = aspect < 0.85;
        const eyeRight = (isPortrait ? -0.34 : -0.38) + chHead.lat + (sh ? sh.ox : 0);
        const eyeFwd = -0.22 + chHead.fwd + (sh ? sh.oz : 0);
        const eyeUp = 1.20 + this.camLandingOffset * 0.16 + (sh ? sh.oy : 0);

        // Local car frame has forward = -Z, right = +X, up = +Y
        chHead.eyeLocal.set(eyeRight, eyeUp, -eyeFwd).applyMatrix4(this.carMesh.matrixWorld);
        _desiredCamPos.copy(chHead.eyeLocal);

        const mSinY = Math.sin(meshYaw);
        const mCosY = Math.cos(meshYaw);
        const mFwdX = -mSinY;
        const mFwdZ = -mCosY;
        const mRightX = mCosY;
        const mRightZ = -mSinY;

        const driftPeek = THREE.MathUtils.clamp((this.physics.signedSlipDeg || 0) / 28, -1, 1) * 3.0 * smoothstep(5, 15, this.physics.speedMs)
          + (this.physics.steerInputSmoothed || 0) * 1.25 * smoothstep(4, 14, this.physics.speedMs);
        this.camDriftLookOffset += (driftPeek - this.camDriftLookOffset) * (1 - Math.exp(-7.5 * clampedDt));

        const lookPitch = chHead.pitchSmooth * 0.65 - longG * 0.015;
        _desiredLookAt.set(
          _desiredCamPos.x + mFwdX * 18 + mRightX * this.camDriftLookOffset,
          _desiredCamPos.y - 0.17 + Math.sin(lookPitch) * 18.0,
          _desiredCamPos.z + mFwdZ * 18 + mRightZ * this.camDriftLookOffset
        );

        const rollTilt = THREE.MathUtils.clamp(chHead.rollSmooth * 0.35 - latG * 0.012 + (sh ? sh.rollRad : 0), -0.10, 0.10);
        camera.up.set(mRightX * Math.sin(rollTilt), Math.cos(rollTilt), mRightZ * Math.sin(rollTilt));
        camera.position.copy(_desiredCamPos);
        camera.lookAt(_desiredLookAt);
        if (camera.near !== 0.08) camera.near = 0.08;
        const baseCockpitFov = aspect < 1.0
          ? THREE.MathUtils.clamp(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(58) / 2) / aspect) * (180 / Math.PI), 62, 88)
          : 62;
        const spdN = THREE.MathUtils.clamp(this.physics.speedMs / 48.0, 0, 1.1);
        const targetFov = baseCockpitFov + 9.0 * Math.pow(spdN, 1.2) + (this.physics.isBoosting ? 6.0 : 0);
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-7.5 * clampedDt));
        camera.updateProjectionMatrix();
      } else if (mode === 'hood') {
        const chHead = this._cockpitHead || (this._cockpitHead = {
          lat: 0, latV: 0, fwd: 0, fwdV: 0, pitchSmooth: 0, rollSmooth: 0, lastMode: '',
          eyeLocal: new THREE.Vector3(),
        });
        this.carMesh.updateMatrixWorld(true);
        const meshPitch = this.carMesh.rotation.x || 0;
        const meshYaw = this.carMesh.rotation.y || 0;
        const meshRoll = this.carMesh.rotation.z || 0;
        const horizK = 1 - Math.exp(-8.5 * clampedDt);
        chHead.pitchSmooth += (meshPitch - chHead.pitchSmooth) * horizK;
        chHead.rollSmooth += (meshRoll - chHead.rollSmooth) * horizK;

        const vibY = this.camLandingOffset * 0.25;
        chHead.eyeLocal.set(0, 1.45 + vibY, -0.62).applyMatrix4(this.carMesh.matrixWorld);
        _desiredCamPos.copy(chHead.eyeLocal);

        const mSinY = Math.sin(meshYaw);
        const mCosY = Math.cos(meshYaw);
        const mFwdX = -mSinY;
        const mFwdZ = -mCosY;
        const mRightX = mCosY;
        const mRightZ = -mSinY;

        const driftPeek = THREE.MathUtils.clamp((this.physics.signedSlipDeg || 0) / 30, -1, 1) * 3.4 * smoothstep(5, 15, this.physics.speedMs);
        this.camDriftLookOffset += (driftPeek - this.camDriftLookOffset) * (1 - Math.exp(-7.5 * clampedDt));
        _desiredLookAt.set(
          _desiredCamPos.x + mFwdX * 20 + mRightX * this.camDriftLookOffset,
          _desiredCamPos.y - 0.19 + Math.sin(chHead.pitchSmooth * 0.72) * 20.0,
          _desiredCamPos.z + mFwdZ * 20 + mRightZ * this.camDriftLookOffset
        );
        const rollTilt = THREE.MathUtils.clamp(chHead.rollSmooth * 0.35, -0.10, 0.10);
        camera.up.set(mRightX * Math.sin(rollTilt), Math.cos(rollTilt), mRightZ * Math.sin(rollTilt));
        camera.position.copy(_desiredCamPos);
        camera.lookAt(_desiredLookAt);
        const spdN = THREE.MathUtils.clamp(this.physics.speedMs / 48.0, 0, 1.1);
        const targetFov = 62 + 14.5 * Math.pow(spdN, 1.2) + (this.physics.isBoosting ? 8.0 : 0);
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-7.5 * clampedDt));
        camera.updateProjectionMatrix();
      } else {
        // Helicopter rally cam
        camera.up.set(0, 1, 0);
        _desiredCamPos.set(
          px - _carFwd.x * 11.5,
          py + 11.5,
          pz - _carFwd.z * 11.5
        );
        _desiredLookAt.set(px + _carFwd.x * 5, py + 0.5, pz + _carFwd.z * 5);
        camera.position.lerp(_desiredCamPos, 1 - Math.exp(-5.5 * clampedDt));
        camera.lookAt(_desiredLookAt);
        camera.fov += (52 - camera.fov) * (1 - Math.exp(-6 * clampedDt));
        camera.updateProjectionMatrix();
      }
      if (this._cockpitHead && this._cockpitHead.lastMode !== mode) {
        this._cockpitHead.lastMode = mode;
        if (this.carMesh?.userData?.setCockpitMode) {
          this.carMesh.userData.setCockpitMode(mode === 'cockpit');
        }
      }
      if (this.cameraShake && mode !== 'cockpit') {
        const sh = this.cameraShake.update(clampedDt, false);
        camera.position.x += sh.ox;
        camera.position.y += sh.oy;
        camera.position.z += sh.oz;
      }
    if (this.sunFlare?.userData?.update) {
        this.sunFlare.userData.update(camera);
      }
      if (this.skidmarks && this.physics) {
        const pyaw = this.physics.yaw || 0;
        const psin = Math.sin(pyaw), pcos = Math.cos(pyaw);
        const px0 = this.physics.position.x, py0 = this.physics.position.y, pz0 = this.physics.position.z;
        // 4 wheel world positions: FL, FR, RL, RR
        this._skidWheelPts[0].set(px0 + pcos * -0.78 + psin * 1.24, py0, pz0 - psin * -0.78 + pcos * 1.24);
        this._skidWheelPts[1].set(px0 + pcos * 0.78 + psin * 1.24, py0, pz0 - psin * 0.78 + pcos * 1.24);
        this._skidWheelPts[2].set(px0 + pcos * -0.80 + psin * -1.24, py0, pz0 - psin * -0.80 + pcos * -1.24);
        this._skidWheelPts[3].set(px0 + pcos * 0.80 + psin * -1.24, py0, pz0 - psin * 0.80 + pcos * -1.24);
        const slipDeg = Math.abs(this.physics.signedSlipDeg || 0);
        const slipInt = Math.min(1, Math.max(
          this.physics.isDrifting ? 0.55 : 0,
          slipDeg / 26,
          (input?.handbrake ? 0.85 : 0),
          (input?.brake > 0.45 && Math.abs(this.physics.speedMs || 0) > 8 ? 0.52 : 0)
        ));
        this.skidmarks.update(clampedDt, {
          wheelPositions: this._skidWheelPts,
          slipIntensity: Math.abs(this.physics.speedMs || 0) > 3.5 ? slipInt : 0,
          isGrounded: !this.physics.isAirborne,
          isWet: !!(this.physics.offRoad || this.physics.inPuddle),
        });
      }
      if (this.impactSparks) {
        this.impactSparks.update(clampedDt, (this.physics?.position?.y || 0) + 0.04);
      }
      if (this.sunsetAtmosphere) {
        this.sunsetAtmosphere.update(clampedDt, camera, Math.abs(this.physics?.speedMs || 0), this.sunFlare?.userData?.sunDir || null);
      }
      if (this.cockpitMirror && this.carMesh) {
        const rpmRatio = THREE.MathUtils.clamp(((this.physics?.rpm || 1200) - 1200) / 6300, 0, 1);
        const bumpVal = Math.min(2, Math.abs(this.physics?.velocity?.y || 0) * 0.25);
        this.cockpitMirror.update(clampedDt, {
          renderer,
          scene: this.scene,
          carMesh: this.carMesh,
          isCockpit: this.isCockpitCamera(),
          rpmRatio,
          speedKmh: this.physics?.speedKmh || 0,
          bump: bumpVal,
          forwardSign: 1,
        });
      }
    }
  }

  getSunScreenPos(camera) {
    if (!camera) return null;
    const px = this.physics.position.x;
    const py = this.physics.position.y;
    const pz = this.physics.position.z;
    const sunWorld = new THREE.Vector3(
      px + (this.isSunset ? 220 : 220),
      py + (this.isSunset ? 76 : 128),
      pz + (this.isSunset ? 140 : -150)
    );
    const toSun = sunWorld.clone().sub(camera.position).normalize();
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const dot = camDir.dot(toSun);
    if (dot <= 0.15) return { visible: false, x: 85, y: 12, intensity: 0 };
    sunWorld.project(camera);
    const sx = (sunWorld.x * 0.5 + 0.5) * 100;
    const sy = (-sunWorld.y * 0.5 + 0.5) * 100;
    const intensity = THREE.MathUtils.clamp((dot - 0.15) / 0.75, 0, 1);
    return { visible: true, x: sx, y: sy, intensity };
  }

  setShadowQuality(level, renderer) {
    const enabled = level !== 'off';
    const res = level === 'high' ? 2048 : (level === 'medium' ? 1024 : 512);
    if (renderer) {
      renderer.shadowMap.enabled = enabled;
    }
    if (this.sunLight) {
      this.sunLight.castShadow = enabled;
      if (enabled && (this.sunLight.shadow.mapSize.x !== res || this.sunLight.shadow.mapSize.y !== res)) {
        if (this.sunLight.shadow.map) {
          this.sunLight.shadow.map.dispose();
          this.sunLight.shadow.map = null;
        }
        this.sunLight.shadow.mapSize.set(res, res);
      }
      this.sunLight.shadow.needsUpdate = true;
    }
  }

  getPacenote() {
    if (!this.track?.getUpcomingPacenote) return null;
    return this.track.getUpcomingPacenote(this.physics.lastSampleIdx, this.physics.speedMs || 0);
  }

  drawMinimap(ctx, w, h) {
    if (!ctx || !this.track) return;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.54;
    const r = Math.min(w, h) * 0.49;

    ctx.save();
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, r, 0, Math.PI * 2);
    ctx.clip();

    // Warm dark desert radar background
    const bg = ctx.createRadialGradient(cx, cy, 4, w * 0.5, h * 0.5, r);
    bg.addColorStop(0, 'rgba(54, 46, 42, 0.82)');
    bg.addColorStop(1, 'rgba(28, 22, 20, 0.90)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle topographic contour rings
    ctx.strokeStyle = 'rgba(255, 240, 220, 0.09)';
    ctx.lineWidth = 1.2;
    for (const rr of [r * 0.36, r * 0.68, r * 0.92]) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, rr, 0, Math.PI * 2);
      ctx.stroke();
    }

    const px = this.physics.position.x;
    const pz = this.physics.position.z;
    // Rotate map so car heading always points straight UP (heading-up radar like reference!)
    const yaw = Number.isFinite(this.physics.yaw) ? this.physics.yaw : 0;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const zoom = (w / 185); // ~185m radar view diameter

    const samples = this.track.samples;
    const toRadar = (wx, wz) => {
      const dx = wx - px;
      const dz = wz - pz;
      // Forward vector of car is (-sinY, -cosY); Right vector is (cosY, -sinY)
      const rx = dx * cosY - dz * sinY;
      const ry = dx * sinY + dz * cosY; // negative = ahead of car -> up on screen
      return [cx + rx * zoom, cy + ry * zoom];
    };

    // Road outer black cartoon stroke
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const isClosed = this.track.closed !== false;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 2) {
      const [sx, sy] = toRadar(samples[i].point.x, samples[i].point.z);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    if (isClosed) ctx.closePath();
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 10.5;
    ctx.stroke();

    // Road inner light-sand ribbon
    ctx.strokeStyle = '#d6ccc2';
    ctx.lineWidth = 6.2;
    ctx.stroke();

    // Start marker dot (green)
    const stI = this.track.startIdx || 0;
    const [s0x, s0y] = toRadar(samples[stI].point.x, samples[stI].point.z);
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s0x, s0y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flying Finish marker dot on open A->B stage (gold/red)
    if (!isClosed) {
      const fnI = this.track.finishIdx || (samples.length - 36);
      const [fx, fy] = toRadar(samples[fnI].point.x, samples[fnI].point.z);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(fx, fy, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Live Blue #7 Rival Car dot on radar (matches reference!)
    const [ax, ay] = this.rivalMesh
      ? toRadar(this.rivalPos.x, this.rivalPos.z)
      : toRadar(samples[isClosed ? ((this.physics.lastSampleIdx + 12) % samples.length) : Math.min(samples.length - 1, this.physics.lastSampleIdx + 12)].point.x, samples[isClosed ? ((this.physics.lastSampleIdx + 12) % samples.length) : Math.min(samples.length - 1, this.physics.lastSampleIdx + 12)].point.z);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(ax, ay, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp white directional player arrow in center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(6.8, 6.5);
    ctx.lineTo(0, 3.0);
    ctx.lineTo(-6.8, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}
