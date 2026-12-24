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
import { getVehicleById } from '../game/VehicleCatalog.js';
import { getStageById } from '../game/StageCatalog.js';
import { buildRallyTrack } from '../world/TrackBuilder.js';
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
  mat.customProgramCacheKey = () => (isGlass ? 'rally-car-dirt-glass-v1' : 'rally-car-dirt-paint-v1');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uDirtAmount = dirtUniforms.uDirtAmount;
    shader.uniforms.uMudAmount = dirtUniforms.uMudAmount;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vCarDirtPos;\nvarying vec3 vCarDirtNorm;'
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvCarDirtPos = position;\nvCarDirtNorm = normalize(normal);'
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
          // Smooth multi-scale dry dust + fine directional airflow mud spray streaks (no chunky cow-spots!)
          float n1 = carDirtFbm(vec3(vCarDirtPos.x * 2.8, vCarDirtPos.y * 3.4, vCarDirtPos.z * 2.4));
          float nStreak = carDirtNoise(vec3(vCarDirtPos.x * 24.0, vCarDirtPos.y * 30.0, vCarDirtPos.z * 6.5));
          float nSpeck = carDirtNoise(vCarDirtPos * 42.0);
          // Lower body height gradient (heaviest on rockers, sills, lower doors, bumpers)
          float lowGrad = smoothstep(1.02, 0.24, vCarDirtPos.y);
          // Rear aerodynamic wake veil (model -Z is rear hatch & rear bumper, tapers before top wing)
          float rearWake = smoothstep(-0.75, -1.85, vCarDirtPos.z) * smoothstep(1.24, 0.32, vCarDirtPos.y);
          // Wheel-arch side spray cones swept backward behind front (+1.24) and rear (-1.22) wheels
          float sideEdge = smoothstep(0.55, 0.90, abs(vCarDirtPos.x));
          float archF = exp(-pow((vCarDirtPos.z - 0.65) * 1.35, 2.0)) * sideEdge * smoothstep(0.92, 0.28, vCarDirtPos.y);
          float archR = exp(-pow((vCarDirtPos.z + 1.58) * 1.55, 2.0)) * sideEdge * smoothstep(0.92, 0.28, vCarDirtPos.y);
          float sprayZone = clamp(lowGrad * 0.88 + rearWake * 0.84 + (archF + archR) * 0.65, 0.0, 1.0);

          _carDirtMask = clamp(uDirtAmount * sprayZone * (0.58 + 0.55 * n1), 0.0, 0.78);
          // Fine crusty mud droplets & swept streaks concentrated on lower 40cm & behind wheel arches
          float fineSplatter = smoothstep(0.56, 0.82, nStreak * 0.52 + nSpeck * 0.48);
          float lowCrust = smoothstep(0.54, 0.20, vCarDirtPos.y) * (0.45 + 0.65 * n1);
          float mudZone = clamp(lowCrust + (archF + archR) * 0.82 + rearWake * smoothstep(0.68, 0.24, vCarDirtPos.y) * 0.75, 0.0, 1.0);
          _carMudMask = clamp(uMudAmount * mudZone * (0.35 + 0.95 * fineSplatter), 0.0, 0.82);

          vec3 goldenDust = vec3(0.78, 0.61, 0.38);
          vec3 darkMud = vec3(0.32, 0.21, 0.12);
          diffuseColor.rgb = mix(diffuseColor.rgb, goldenDust, _carDirtMask);
          diffuseColor.rgb = mix(diffuseColor.rgb, darkMud, _carMudMask);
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
          '#include <clearcoat_normal_fragment_begin>',
          '#include <clearcoat_normal_fragment_begin>'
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
  };
  carGroup.userData.dirtUniforms = dirtUniforms;
  carGroup.userData.setDirtLevels = (dust, mud) => {
    dirtUniforms.uDirtAmount.value = THREE.MathUtils.clamp(dust, 0, 1);
    dirtUniforms.uMudAmount.value = THREE.MathUtils.clamp(mud, 0, 1);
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
    this.rivalSampleF = 6.5;
    this.rivalPos = new THREE.Vector3();
    this.rivalYaw = 0;
    this.rivalDustAccum = 0;
    this.carDust = 0;
    this.carMud = 0;
    this.rivalDirt = 0.18;
    this.rivalGapSec = 1.2;
    this.playerPositionRank = 2;
    this.physics = new RallyCarPhysics(getVehicleById(this.carId), getStageById(this.stageId));
    this.vfx = new RallyVFX(this.scene, this.stageId);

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
    if (this.carMesh?.userData?.setHeadlightMode) {
      this.carMesh.userData.setHeadlightMode(this.isSunset);
    }
    return this.isSunset;
  }

  loadStage(stageId) {
    if (this.track && this.track.root) {
      this.scene.remove(this.track.root);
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

    this.track = buildRallyTrack(stage.id, { isLegacyGL: this.isLegacyGL });
    this.scene.add(this.track.root);
    this.vfx.setBiome(stage.id);

    const spawn = this.track.getSpawnTransform();
    this.physics.reset(spawn.position, spawn.yaw);
    this.carDust = 0;
    this.carMud = 0;
    if (this.carMesh?.userData?.setDirtLevels) this.carMesh.userData.setDirtLevels(0, 0);
    this.camYaw = spawn.yaw;
    this.camDistOffset = 0;
    this.camDriftLookOffset = 0;
    this.camInitialized = false;
    this.raceTime = 0;
    this.raceStarted = false;
    this.currentLapStart = 0;
    this.physics.lap = 1;
    if (this.carMesh) {
      this.physics.applyToCarMesh(this.carMesh, 0.016);
    }
    return stage;
  }

  loadCar(carId, liveryOverride = null) {
    const spec = getVehicleById(carId);
    this.carId = spec.id;
    this.livery = liveryOverride || spec.defaultLivery;
    this.physics.setSpecs(spec, getStageById(this.stageId));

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
    this.scene.add(this.carMesh);
    this.physics.applyToCarMesh(this.carMesh, 0.016);

    // Spawn Blue #7 Rival Rally Car (reference-matched!)
    if (this.rivalMesh) {
      if (this.rivalMesh.userData?.dispose) this.rivalMesh.userData.dispose();
      this.scene.remove(this.rivalMesh);
    }
    const rivalLivery = this.livery === 'blue' ? 'red' : 'blue';
    this.rivalMesh = spec.createMesh({
      livery: rivalLivery,
      includeLightPod: true,
      headlightsOn: true,
      brakeLightsOn: false,
      underglowOn: false,
      isLegacyGL: this.isLegacyGL,
    });
    enhanceCarGloss(this.rivalMesh);
    this.scene.add(this.rivalMesh);
    this.rivalSampleF = 6.0;
    return spec;
  }

  respawnCar() {
    if (this.track) {
      this.physics.respawnOnTrack(this.track);
      this.camYaw = this.physics.yaw;
      this.camInitialized = false;
      this.physics.applyToCarMesh(this.carMesh, 0.016);
    }
  }

  cycleCameraMode() {
    this.cameraModeIdx = (this.cameraModeIdx + 1) % RACE_CAMERA_MODES.length;
    return RACE_CAMERA_MODES[this.cameraModeIdx];
  }

  update(dt, input, camera) {
    const clampedDt = Math.min(0.05, dt);
    this.elapsedTime += clampedDt;
    if (!this.raceStarted && (input.throttle > 0.05 || this.physics.speedMs > 1.5)) this.raceStarted = true;
    if (this.raceStarted) this.raceTime += clampedDt;

    // Fixed 60Hz physics outer step (240Hz internal substeps) + render interpolation!
    const FIXED_DT = 1 / 60;
    this._physAccum = Math.min(0.06, this._physAccum + clampedDt);
    let lapCompleted = false;
    while (this._physAccum >= FIXED_DT) {
      const res = this.physics.step(FIXED_DT, input, this.track);
      if (res.lapCompleted) lapCompleted = true;
      this._physAccum -= FIXED_DT;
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
    const interpAlpha = this._physAccum / FIXED_DT;
    this.physics.applyToCarMesh(this.carMesh, clampedDt, interpAlpha);
    if (this.carMesh?.userData?.setLights) {
      this.carMesh.userData.setLights(true, input.brake > 0.1 || input.handbrake);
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
          this.vfx.spawnWakePetals(this.physics.position, this.physics.velocity, edgeProx > 0.75 ? 5 : 2, this.physics.offRoad);
        }
      }
    this.vfx.update(clampedDt, this.physics);

    // Dynamic rally dust & mud accumulation on chassis, rockers, rear hatch & windshield!
    if (this.carMesh?.userData?.setDirtLevels) {
      const spdN = THREE.MathUtils.clamp(Math.abs(this.physics.speedMs) / 28.0, 0, 1.4);
      const slipN = THREE.MathUtils.clamp((Math.abs(THREE.MathUtils.degToRad(this.physics.signedSlipDeg || 0)) * 1.8) + (this.physics.isDrifting ? 0.55 : 0), 0, 1.5);
      const offRoadBoost = this.physics.offRoad ? 2.6 : 1.0;
      if (spdN > 0.06) {
        this.carDust = Math.min(1.0, this.carDust + clampedDt * (0.014 * spdN + 0.026 * slipN * spdN) * offRoadBoost);
        this.carMud = Math.min(1.0, this.carMud + clampedDt * (0.006 * spdN + 0.028 * slipN * spdN) * (this.physics.offRoad ? 3.2 : 1.0));
      }
      this.carMesh.userData.setDirtLevels(this.carDust, this.carMud);
    }
    if (this.rivalMesh?.userData?.setDirtLevels) {
      this.rivalDirt = Math.min(0.88, this.rivalDirt + clampedDt * 0.012);
      this.rivalMesh.userData.setDirtLevels(this.rivalDirt, this.rivalDirt * 0.72);
    }

    // Update Blue #7 Rival Rally Car cruising & drifting ahead on the canyon track!
    if (this.rivalMesh && this.track && this.track.samples && this.track.samples.length > 10) {
      const samps = this.track.samples;
      const N = samps.length;
      const stepM = this.track.totalLength / N;
      const pIdx = this.physics.lastSampleIdx || 0;
      let diffSamples = this.rivalSampleF - pIdx;
      if (diffSamples < -N * 0.5) diffSamples += N;
      if (diffSamples > N * 0.5) diffSamples -= N;
      const diffM = diffSamples * stepM;

      // Smart rally pace with gentle rubber-banding so rival stays an exciting chase target
      const baseSpeedMs = 24.5;
      let targetSpeedMs = baseSpeedMs;
      if (diffM > 52) targetSpeedMs = Math.max(15.5, this.physics.speedMs * 0.86);
      else if (diffM < -12) targetSpeedMs = Math.min(34.0, Math.max(24.0, this.physics.speedMs * 1.10));
      else if (diffM < 18) targetSpeedMs = Math.min(31.0, Math.max(21.5, this.physics.speedMs * 1.04));

      this.rivalSampleF = (this.rivalSampleF + (targetSpeedMs * clampedDt) / Math.max(0.5, stepM)) % N;
      const i0 = Math.floor(this.rivalSampleF) % N;
      const i1 = (i0 + 1) % N;
      const frac = this.rivalSampleF - Math.floor(this.rivalSampleF);
      const s0 = samps[i0];
      const s1 = samps[i1];

      // Subtle racing line offset across gravel road
      const lineOff = Math.sin(this.elapsedTime * 0.65) * 1.15;
      this.rivalPos.lerpVectors(s0.point, s1.point, frac);
      this.rivalPos.addScaledVector(s0.right, lineOff);
      this.rivalPos.y += 0.04;

      const tanX = THREE.MathUtils.lerp(s0.tangent.x, s1.tangent.x, frac);
      const tanZ = THREE.MathUtils.lerp(s0.tangent.z, s1.tangent.z, frac);
      const driftSlip = THREE.MathUtils.clamp((s0.curvature || 0) * 0.42, -0.26, 0.26);
      this.rivalYaw = Math.atan2(tanX, tanZ) + Math.PI + driftSlip;

      this.rivalMesh.position.copy(this.rivalPos);
      this.rivalMesh.rotation.order = 'YXZ';
      this.rivalMesh.rotation.set(0, this.rivalYaw, -driftSlip * 0.14);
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
      this.rivalDustAccum += clampedDt * 18;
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
        camera.updateProjectionMatrix();
      } else if (mode === 'cockpit') {
        // Driver eye-point inside the Group B 3D cockpit with active head-turn into drift apex!
        const pitch = this.physics.chassisPitch || 0;
        const roll = this.physics.chassisRoll || 0;
        const vibY = this.camLandingOffset * 0.35;
        const eyeRight = -0.34;
        const eyeFwd = -0.44;
        const eyeUp = 1.32 + vibY * 0.4;
        const cRightX = cosY;
        const cRightZ = -sinY;
        _desiredCamPos.set(
          px + _carFwd.x * eyeFwd + cRightX * eyeRight,
          py + eyeUp,
          pz + _carFwd.z * eyeFwd + cRightZ * eyeRight
        );
        const driftPeek = THREE.MathUtils.clamp((this.physics.signedSlipDeg || 0) / 30, -1, 1) * 4.4 * smoothstep(5, 15, this.physics.speedMs);
        this.camDriftLookOffset += (driftPeek - this.camDriftLookOffset) * (1 - Math.exp(-7.5 * clampedDt));
        _desiredLookAt.set(
          _desiredCamPos.x + _carFwd.x * 18 + cRightX * this.camDriftLookOffset,
          py + 1.24 + Math.sin(pitch) * 6.0,
          _desiredCamPos.z + _carFwd.z * 18 + cRightZ * this.camDriftLookOffset
        );
        const rollTilt = THREE.MathUtils.clamp(roll * 0.55, -0.16, 0.16);
        camera.up.set(cRightX * Math.sin(rollTilt), Math.cos(rollTilt), cRightZ * Math.sin(rollTilt));
        camera.position.copy(_desiredCamPos);
        camera.lookAt(_desiredLookAt);
        const spdN = THREE.MathUtils.clamp(this.physics.speedMs / 48.0, 0, 1.1);
        const targetFov = 64 + 13.0 * Math.pow(spdN, 1.2) + (this.physics.isBoosting ? 7.5 : 0);
        camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-7.5 * clampedDt));
        camera.updateProjectionMatrix();
      } else if (mode === 'hood') {
        const pitch = this.physics.chassisPitch || 0;
        const roll = this.physics.chassisRoll || 0;
        const vibY = this.camLandingOffset * 0.45;
        const cRightX = cosY;
        const cRightZ = -sinY;
        _desiredCamPos.set(
          px + _carFwd.x * 0.62,
          py + 1.45 + vibY * 0.5,
          pz + _carFwd.z * 0.62
        );
        const driftPeek = THREE.MathUtils.clamp((this.physics.signedSlipDeg || 0) / 30, -1, 1) * 3.8 * smoothstep(5, 15, this.physics.speedMs);
        this.camDriftLookOffset += (driftPeek - this.camDriftLookOffset) * (1 - Math.exp(-7.5 * clampedDt));
        _desiredLookAt.set(
          px + _carFwd.x * 20 + cRightX * this.camDriftLookOffset,
          py + 1.26 + Math.sin(pitch) * 8.0,
          pz + _carFwd.z * 20 + cRightZ * this.camDriftLookOffset
        );
        const rollTilt = THREE.MathUtils.clamp(roll * 0.42, -0.14, 0.14);
        camera.up.set(cRightX * Math.sin(rollTilt), Math.cos(rollTilt), cRightZ * Math.sin(rollTilt));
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

  getPacenote() {
    if (!this.track?.getUpcomingPacenote) return null;
    return this.track.getUpcomingPacenote(this.physics.lastSampleIdx);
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
    ctx.beginPath();
    for (let i = 0; i < samples.length; i += 2) {
      const [sx, sy] = toRadar(samples[i].point.x, samples[i].point.z);
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 10.5;
    ctx.stroke();

    // Road inner light-sand ribbon
    ctx.strokeStyle = '#d6ccc2';
    ctx.lineWidth = 6.2;
    ctx.stroke();

    // Start/Finish marker dot
    const [s0x, s0y] = toRadar(samples[0].point.x, samples[0].point.z);
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#181210';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s0x, s0y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Live Blue #7 Rival Car dot on radar (matches reference!)
    const [ax, ay] = this.rivalMesh
      ? toRadar(this.rivalPos.x, this.rivalPos.z)
      : toRadar(samples[(this.physics.lastSampleIdx + 12) % samples.length].point.x, samples[(this.physics.lastSampleIdx + 12) % samples.length].point.z);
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
