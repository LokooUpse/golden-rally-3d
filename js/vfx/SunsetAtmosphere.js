import * as THREE from 'three';

const HALO_VERTEX_SHADER = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}'
].join('\n');

const HALO_FRAGMENT_SHADER = [
  'precision mediump float;',
  'uniform float uTime;',
  'uniform float uIntensity;',
  'uniform vec3 uCoreColor;',
  'uniform vec3 uWarmColor;',
  'uniform vec3 uRimColor;',
  'varying vec2 vUv;',
  'void main() {',
  '  vec2 p = vUv - vec2(0.5, 0.5);',
  '  float dist = length(p) * 2.0;',
  '  float angle = (dist > 0.0001) ? atan(p.y, p.x) : 0.0;',
  '  float core = exp(-dist * dist * 16.0);',
  '  float halo = exp(-dist * 3.8) * 0.7;',
  '  float outer = max(0.0, 1.0 - dist);',
  '  outer = outer * outer * 0.35;',
  '  float r1 = 0.5 + 0.5 * sin(angle * 7.0 + uTime * 0.14);',
  '  float r2 = 0.5 + 0.5 * sin(angle * 5.0 - uTime * 0.09 + 1.3);',
  '  float rayBase = max(r1 * 0.65 + r2 * 0.35, 0.0001);',
  '  float rays = pow(rayBase, 2.2);',
  '  float rayMask = smoothstep(0.08, 0.28, dist) * (1.0 - smoothstep(0.28, 1.0, dist));',
  '  float rayTerm = rays * rayMask * 0.42;',
  '  float fade = 1.0 - smoothstep(0.75, 1.0, dist);',
  '  float alpha = (core * 0.85 + halo + outer + rayTerm) * fade * uIntensity;',
  '  vec3 col = mix(uCoreColor, uWarmColor, smoothstep(0.0, 0.45, dist));',
  '  col = mix(col, uRimColor, smoothstep(0.45, 1.0, dist));',
  '  gl_FragColor = vec4(col * alpha, alpha);',
  '}'
].join('\n');

const MOTES_VERTEX_SHADER = [
  'attribute float aSize;',
  'attribute float aPhase;',
  'attribute float aKind;',
  'uniform float uTime;',
  'uniform float uPixelRatio;',
  'uniform float uBacklight;',
  'uniform float uPulseSpeed;',
  'uniform float uBaseAlpha;',
  'varying float vAlpha;',
  'varying float vKind;',
  'varying float vPhase;',
  'void main() {',
  '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
  '  float dist = max(-mvPosition.z, 1.0);',
  '  float pulse = 0.55 + 0.45 * sin(uTime * uPulseSpeed + aPhase);',
  '  gl_PointSize = clamp((aSize * uPixelRatio * 22.0) / dist, 1.5, 8.5);',
  '  float distFade = smoothstep(24.0, 6.5, dist) * smoothstep(2.2, 5.2, dist);',
  '  vAlpha = pulse * distFade * (uBaseAlpha + 0.24 * uBacklight);',
  '  vKind = aKind;',
  '  vPhase = aPhase + uTime * 1.4;',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}'
].join('\n');

const MOTES_FRAGMENT_SHADER = [
  'precision mediump float;',
  'uniform vec3 uColor;',
  'uniform vec3 uAltColor;',
  'uniform float uShapeMode;',
  'varying float vAlpha;',
  'varying float vKind;',
  'varying float vPhase;',
  'void main() {',
  '  vec2 c = gl_PointCoord - vec2(0.5, 0.5);',
  '  float r = length(c) * 2.0;',
  '  float shape = 0.0;',
  '  if (uShapeMode < 0.5) {',
  '    // Golden autumn leaves & warm sun motes',
  '    float cs = cos(vPhase); float sn = sin(vPhase);',
  '    vec2 rc = vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs);',
  '    float leaf = 1.0 - smoothstep(0.28, 0.46, length(vec2(rc.x * 1.55, rc.y * 0.92)));',
  '    float mote = exp(-r * r * 5.0) * max(0.0, 1.0 - r);',
  '    shape = mix(mote, leaf, step(0.5, vKind));',
  '  } else if (uShapeMode < 1.5) {',
  '    // Noon subtle sunlit air motes (soft Gaussian dot only, zero hard rings/disks)',
  '    shape = exp(-r * r * 7.5) * max(0.0, 1.0 - r);',
  '  } else {',
  '    // Twilight glowing fireflies (bright core + soft magical halo)',
  '    float core = exp(-r * r * 14.0);',
  '    float glow = exp(-r * r * 2.6) * 0.65;',
  '    shape = (core + glow) * max(0.0, 1.0 - r);',
  '  }',
  '  float a = shape * vAlpha;',
  '  if (a < 0.004) discard;',
  '  vec3 col = mix(uColor, uAltColor, step(0.5, vKind));',
  '  gl_FragColor = vec4(col * a, a);',
  '}'
].join('\n');

const MOTE_COUNT = 128;
const VOLUME_X = 38.0;
const VOLUME_Y = 14.0;
const VOLUME_Z = 38.0;
const HALF_X = VOLUME_X * 0.5;
const HALF_Y = VOLUME_Y * 0.5;
const HALF_Z = VOLUME_Z * 0.5;
const HALO_DISTANCE = 240.0;
const MAX_HALO_INTENSITY = 0.58;


const GODRAY_VERT = [
  'varying vec2 vUv;',
  'varying float vSeed;',
  'attribute float aSeed;',
  'void main() {',
  '  vUv = uv;',
  '  vSeed = aSeed;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const GODRAY_FRAG = [
  'precision mediump float;',
  'uniform float uTime;',
  'uniform float uIntensity;',
  'uniform vec3 uColor;',
  'varying vec2 vUv;',
  'varying float vSeed;',
  'void main() {',
  '  float cx = abs(vUv.x - 0.5) * 2.0;',
  '  float widthFade = 1.0 - smoothstep(0.18, 1.0, cx);',
  '  float lengthFade = smoothstep(0.0, 0.22, vUv.y) * (1.0 - smoothstep(0.68, 1.0, vUv.y));',
  '  float streak = 0.62 + 0.38 * sin(vUv.x * 18.0 + uTime * 0.55 + vSeed * 6.2831);',
  '  float celBand = floor(streak * 3.0 + 0.5) / 3.0;',
  '  float shimmer = 0.80 + 0.20 * sin(uTime * 1.1 + vSeed * 19.3);',
  '  float alpha = widthFade * lengthFade * celBand * shimmer * uIntensity;',
  '  if (alpha < 0.004) discard;',
  '  gl_FragColor = vec4(uColor * alpha, alpha);',
  '}',
].join('\n');

const WORLD_LEAF_COUNT = 24;
const SKIM_COUNT = 14;

const ATMO_MOOD_CONFIG = {
  golden: {
    sunLight: '#ffb463',
    hemiSky: '#ffd39b',
    hemiGround: '#52404f',
    fog: '#df9466',
    haloCore: '#fff0c2',
    haloWarm: '#ff9e3d',
    haloRim: '#eb6129',
    haloMax: 0.58,
    godRayAlpha: 0.22,
    godRayColor: '#ffcb7a',
    moteColor: '#ffd685',
    moteAltColor: '#ff8a3d',
    shapeMode: 0.0,
    pulseSpeed: 2.1,
    baseAlpha: 0.20,
    driftY: -0.22,
    swayAmp: 0.42,
  },
  noon: {
    sunLight: '#fff6d6',
    hemiSky: '#c4ecff',
    hemiGround: '#5c7a3b',
    fog: '#dfefd8',
    haloCore: '#ffffff',
    haloWarm: '#fff2bd',
    haloRim: '#8fd8ff',
    haloMax: 0.34,
    godRayAlpha: 0.14,
    godRayColor: '#fff7d4',
    moteColor: '#fffef2',
    moteAltColor: '#ffe98a',
    shapeMode: 1.0,
    pulseSpeed: 1.5,
    baseAlpha: 0.11,
    driftY: 0.24,
    swayAmp: 0.28,
  },
  twilight: {
    sunLight: '#ff8966',
    hemiSky: '#7d63b8',
    hemiGround: '#241b3a',
    fog: '#4b336b',
    haloCore: '#ffd4a3',
    haloWarm: '#ff6b7a',
    haloRim: '#7a3eb8',
    haloMax: 0.42,
    godRayAlpha: 0.00,
    godRayColor: '#ff966b',
    moteColor: '#ffe77a',
    moteAltColor: '#7cf7d4',
    shapeMode: 2.0,
    pulseSpeed: 4.4,
    baseAlpha: 0.72,
    driftY: 0.32,
    swayAmp: 0.65,
  },
};

function wrapCoord(val, center, halfSpan, span) {
  let d = val - center;
  if (d > halfSpan) d -= span * Math.floor((d + halfSpan) / span);
  else if (d < -halfSpan) d += span * Math.floor((-d + halfSpan) / span);
  return center + d;
}

export class SunsetAtmosphere {
  constructor(scene, options = {}) {
    this.scene = scene;
    this._enabled = true;
    this._time = 0.0;
    this._intensity = 0.0;
    this._mood = 'golden';
    this._moodCfg = ATMO_MOOD_CONFIG.golden;
    this._camForward = new THREE.Vector3(0, 0, -1);
    this._sunDir = new THREE.Vector3();

    this.sunDirection = (
      options.sunDirection instanceof THREE.Vector3
        ? options.sunDirection.clone()
        : new THREE.Vector3(0.55, 0.24, 0.45)
    ).normalize();

    const pixelRatio = typeof options.pixelRatio === 'number' ? options.pixelRatio : 1.0;

    const haloGeo = new THREE.PlaneGeometry(180, 180);
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX_SHADER,
      fragmentShader: HALO_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0.0 },
        uIntensity: { value: 0.0 },
        uCoreColor: { value: new THREE.Color(this._moodCfg.haloCore) },
        uWarmColor: { value: new THREE.Color(this._moodCfg.haloWarm) },
        uRimColor: { value: new THREE.Color(this._moodCfg.haloRim) },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending
    });

    this.sunHaloMesh = new THREE.Mesh(haloGeo, haloMat);
    this.sunHaloMesh.name = 'SunsetHalo';
    this.sunHaloMesh.frustumCulled = false;
    this.sunHaloMesh.renderOrder = 998;
    scene.add(this.sunHaloMesh);

    const positions = new Float32Array(MOTE_COUNT * 3);
    const sizes = new Float32Array(MOTE_COUNT);
    const phases = new Float32Array(MOTE_COUNT);
    const kinds = new Float32Array(MOTE_COUNT);
    this._moteVel = new Float32Array(MOTE_COUNT * 3);

    let seed = 1337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let i = 0; i < MOTE_COUNT; i++) {
      const i3 = i * 3;
      positions[i3] = (rand() - 0.5) * VOLUME_X;
      positions[i3 + 1] = (rand() - 0.5) * VOLUME_Y;
      positions[i3 + 2] = (rand() - 0.5) * VOLUME_Z;
      sizes[i] = 0.85 + rand() * 1.55;
      phases[i] = rand() * Math.PI * 2.0;
      kinds[i] = rand();
      this._moteVel[i3] = (rand() - 0.5) * 0.65;
      this._moteVel[i3 + 1] = 0.14 + rand() * 0.34;
      this._moteVel[i3 + 2] = (rand() - 0.5) * 0.65;
    }

    const motesGeo = new THREE.BufferGeometry();
    motesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    motesGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    motesGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    motesGeo.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

    const motesMat = new THREE.ShaderMaterial({
      vertexShader: MOTES_VERTEX_SHADER,
      fragmentShader: MOTES_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0.0 },
        uPixelRatio: { value: Math.min(pixelRatio, 2.0) },
        uBacklight: { value: 0.0 },
        uPulseSpeed: { value: this._moodCfg.pulseSpeed },
        uBaseAlpha: { value: this._moodCfg.baseAlpha },
        uShapeMode: { value: this._moodCfg.shapeMode },
        uColor: { value: new THREE.Color(this._moodCfg.moteColor) },
        uAltColor: { value: new THREE.Color(this._moodCfg.moteAltColor) },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.motesPoints = new THREE.Points(motesGeo, motesMat);
    this.motesPoints.name = 'SunsetMotes';
    this.motesPoints.frustumCulled = false;
    this.motesPoints.renderOrder = 999;
    scene.add(this.motesPoints);

    this._vfxScale = 1.0;
    this._rayAlpha = 0.0;
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3();
    this._tmpEuler = new THREE.Euler();
    this._tmpMat = new THREE.Matrix4();
    this._tmpCol = new THREE.Color();
    this._rayQuat = new THREE.Quaternion();
    this._rayUp = new THREE.Vector3(0, 1, 0);
    this._zeroScale = new THREE.Vector3(0.0001, 0.0001, 0.0001);

    // Volumetric cel-shaded god-ray shafts (6 planes)
    this._godRayCount = 6;
    this._godRayGroup = new THREE.Group();
    this._godRayGroup.name = 'CartoonGodRays';
    this._godRayMat = new THREE.ShaderMaterial({
      vertexShader: GODRAY_VERT,
      fragmentShader: GODRAY_FRAG,
      uniforms: {
        uTime: { value: 0.0 },
        uIntensity: { value: 0.0 },
        uColor: { value: new THREE.Color(this._moodCfg.godRayColor || '#ffcb7a') },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this._godRayOffsets = new Float32Array([
      -26, 20, -34,   -10, 24, -42,    8, 22, -36,
       24, 19, -28,   -18, 26, -16,   16, 23, -14,
    ]);
    const baseRayGeo = new THREE.PlaneGeometry(11.0, 56.0);
    this._godRayMeshes = [];
    for (let i = 0; i < this._godRayCount; i++) {
      const g = baseRayGeo.clone();
      const seedAttr = new Float32Array(g.attributes.position.count);
      seedAttr.fill((i * 0.37) % 1.0);
      g.setAttribute('aSeed', new THREE.BufferAttribute(seedAttr, 1));
      const m = new THREE.Mesh(g, this._godRayMat);
      m.frustumCulled = false;
      m.renderOrder = 997;
      this._godRayMeshes.push(m);
      this._godRayGroup.add(m);
    }
    baseRayGeo.dispose();
    scene.add(this._godRayGroup);

    // Floating organic leaves / twilight fireflies (tapered alpha silhouette — zero solid rectangles!)
    let leafTex = null;
    if (typeof document !== 'undefined') {
      const lc = document.createElement('canvas');
      lc.width = lc.height = 64;
      const lg = lc.getContext('2d');
      lg.clearRect(0, 0, 64, 64);
      lg.save();
      lg.translate(32, 32);
      lg.beginPath();
      lg.moveTo(0, -26);
      lg.bezierCurveTo(17, -12, 16, 12, 0, 26);
      lg.bezierCurveTo(-16, 12, -17, -12, 0, -26);
      lg.closePath();
      const lgr = lg.createLinearGradient(0, -26, 0, 26);
      lgr.addColorStop(0.0, 'rgba(255,255,255,1.0)');
      lgr.addColorStop(0.6, 'rgba(240,240,240,0.95)');
      lgr.addColorStop(1.0, 'rgba(195,195,195,0.88)');
      lg.fillStyle = lgr;
      lg.fill();
      lg.restore();
      leafTex = new THREE.CanvasTexture(lc);
      leafTex.colorSpace = THREE.SRGBColorSpace;
    }
    const leafGeo = new THREE.PlaneGeometry(0.16, 0.10);
    this._leafMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: leafTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this._leafMesh = new THREE.InstancedMesh(leafGeo, this._leafMat, WORLD_LEAF_COUNT);
    this._leafMesh.frustumCulled = false;
    this._leafMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._leafData = new Float32Array(WORLD_LEAF_COUNT * 6);
    this._tmpMat.compose(this._tmpPos.set(0, -500, 0), this._tmpQuat.identity(), this._zeroScale);
    for (let i = 0; i < WORLD_LEAF_COUNT; i++) {
      const b = i * 6;
      this._leafData[b] = (Math.random() - 0.5) * 32;
      this._leafData[b + 1] = 0.8 + Math.random() * 9.5;
      this._leafData[b + 2] = (Math.random() - 0.5) * 32;
      this._leafData[b + 3] = Math.random() * Math.PI * 2;
      this._leafData[b + 4] = 0.65 + Math.random() * 0.9;
      this._leafData[b + 5] = i % 3;
      this._leafMesh.setMatrixAt(i, this._tmpMat);
    }
    this._leafMesh.instanceMatrix.needsUpdate = true;
    scene.add(this._leafMesh);

    // Road-skimming dry grass / wind-blown leaf tufts ahead of car
    const skimGeo = new THREE.PlaneGeometry(0.42, 0.22);
    this._skimMat = new THREE.MeshBasicMaterial({
      color: 0xe6b65c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this._skimMesh = new THREE.InstancedMesh(skimGeo, this._skimMat, SKIM_COUNT);
    this._skimMesh.frustumCulled = false;
    this._skimMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._skimData = new Float32Array(SKIM_COUNT * 5);
    for (let i = 0; i < SKIM_COUNT; i++) {
      const b = i * 5;
      this._skimData[b] = (Math.random() - 0.5) * 18;
      this._skimData[b + 1] = 0.15 + Math.random() * 0.6;
      this._skimData[b + 2] = -6 - Math.random() * 24;
      this._skimData[b + 3] = Math.random() * Math.PI * 2;
      this._skimData[b + 4] = Math.random() * 1.4;
      this._skimMesh.setMatrixAt(i, this._tmpMat);
    }
    this._skimMesh.instanceMatrix.needsUpdate = true;
    this._skimMesh.visible = false;
    scene.add(this._skimMesh);
    this._refreshWorldParticleColors();

    if (options.mood) this.setMood(options.mood);
  }

  setMood(moodOrBool) {
    let key = 'golden';
    if (typeof moodOrBool === 'boolean') key = moodOrBool ? 'golden' : 'noon';
    else if (typeof moodOrBool === 'string' && ATMO_MOOD_CONFIG[moodOrBool]) key = moodOrBool;

    this._mood = key;
    const cfg = ATMO_MOOD_CONFIG[key];
    this._moodCfg = cfg;

    const hu = this.sunHaloMesh.material.uniforms;
    hu.uCoreColor.value.set(cfg.haloCore);
    hu.uWarmColor.value.set(cfg.haloWarm);
    hu.uRimColor.value.set(cfg.haloRim);

    const mu = this.motesPoints.material.uniforms;
    mu.uColor.value.set(cfg.moteColor);
    mu.uAltColor.value.set(cfg.moteAltColor);
    mu.uShapeMode.value = cfg.shapeMode;
    mu.uPulseSpeed.value = cfg.pulseSpeed;
    mu.uBaseAlpha.value = cfg.baseAlpha;
    if (this._godRayMat) {
      this._godRayMat.uniforms.uColor.value.set(cfg.godRayColor || '#ffcb7a');
    }
    this._refreshWorldParticleColors();
    return key;
  }

  _refreshWorldParticleColors() {
    if (!this._leafMesh) return;
    const isTwi = this._mood === 'twilight';
    const isNoon = this._mood === 'noon';
    const pal = isTwi
      ? [0xffe77a, 0x7cf7d4, 0xff7a3d]
      : (isNoon ? [0xfff4b8, 0xffe27a, 0xd9f99d] : [0xffae42, 0xe86f2c, 0xffd166]);
    for (let i = 0; i < WORLD_LEAF_COUNT; i++) {
      this._tmpCol.setHex(pal[i % 3]);
      this._leafMesh.setColorAt(i, this._tmpCol);
    }
    if (this._leafMesh.instanceColor) this._leafMesh.instanceColor.needsUpdate = true;
    if (this._leafMat) {
      this._leafMat.blending = isTwi ? THREE.AdditiveBlending : THREE.NormalBlending;
      this._leafMat.opacity = isTwi ? 0.95 : 0.88;
      this._leafMat.needsUpdate = true;
    }
    if (this._skimMat) {
      this._skimMat.color.setHex(isTwi ? 0x6b5c7a : (isNoon ? 0xd9be73 : 0xe8a848));
    }
  }

  enhanceLighting(scene, { sunLight, hemiLight } = {}) {
    const cfg = this._moodCfg || ATMO_MOOD_CONFIG.golden;
    if (sunLight && sunLight.color) {
      sunLight.color.set(cfg.sunLight);
    }
    if (hemiLight) {
      if (hemiLight.color) hemiLight.color.set(cfg.hemiSky);
      if (hemiLight.groundColor) hemiLight.groundColor.set(cfg.hemiGround);
    }
    const targetScene = scene || this.scene;
    if (targetScene && targetScene.fog && targetScene.fog.color) {
      targetScene.fog.color.set(cfg.fog);
    }
  }

  update(dt, camera, carSpeedMs = 0, sunDirOverride = null, opts = null) {
    if (!this._enabled || !camera) return;

    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    this._time += step;
    const cfg = this._moodCfg || ATMO_MOOD_CONFIG.golden;

    if (sunDirOverride) {
      this._sunDir.copy(sunDirOverride).normalize();
    } else {
      this._sunDir.copy(this.sunDirection);
    }

    this._camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const sunDot = Math.max(0.0, this._camForward.dot(this._sunDir));
    const maxHalo = cfg.haloMax || MAX_HALO_INTENSITY;
    const targetIntensity = Math.min(maxHalo, Math.pow(sunDot, 2.4) * maxHalo);
    const smooth = 1.0 - Math.exp(-step * 6.0);
    this._intensity += (targetIntensity - this._intensity) * smooth;

    const cx = camera.position.x;
    const cy = camera.position.y;
    const cz = camera.position.z;

    this.sunHaloMesh.position.set(
      cx + this._sunDir.x * HALO_DISTANCE,
      cy + this._sunDir.y * HALO_DISTANCE,
      cz + this._sunDir.z * HALO_DISTANCE
    );
    this.sunHaloMesh.lookAt(cx, cy, cz);
    this.sunHaloMesh.material.uniforms.uTime.value = this._time;
    this.sunHaloMesh.material.uniforms.uIntensity.value = this._intensity;

    const posAttr = this.motesPoints.geometry.getAttribute('position');
    const arr = posAttr.array;
    const vel = this._moteVel;
    const slip = Math.max(0.0, carSpeedMs) * 0.08 * step;
    const fx = this._camForward.x * slip;
    const fz = this._camForward.z * slip;
    const sway = cfg.swayAmp;
    const driftY = cfg.driftY;

    for (let i = 0; i < MOTE_COUNT; i++) {
      const i3 = i * 3;
      const nx = arr[i3] + vel[i3] * step - fx + Math.sin(this._time * 0.95 + i) * sway * step;
      const ny = arr[i3 + 1] + (vel[i3 + 1] * 0.45 + driftY) * step + Math.sin(this._time * 1.4 + i * 0.7) * 0.16 * step;
      const nz = arr[i3 + 2] + vel[i3 + 2] * step - fz + Math.cos(this._time * 0.85 + i) * sway * step;
      arr[i3] = wrapCoord(nx, cx, HALF_X, VOLUME_X);
      arr[i3 + 1] = wrapCoord(ny, cy, HALF_Y, VOLUME_Y);
      arr[i3 + 2] = wrapCoord(nz, cz, HALF_Z, VOLUME_Z);
    }
    posAttr.needsUpdate = true;

    const vfxScale = Math.max(0.35, Math.min(1.15, opts?.vfxScale ?? this._vfxScale ?? 1.0));
    const cloudDark = opts?.cloudDarkness || 0;
    const rainInt = opts?.rainIntensity || 0;
    const windStr = opts?.windStrength || 0.3;
    const godRayOk = opts?.godRayEnabled !== false;

    this.motesPoints.geometry.setDrawRange(0, Math.max(32, Math.floor(MOTE_COUNT * vfxScale)));
    const motesUniforms = this.motesPoints.material.uniforms;
    motesUniforms.uTime.value = this._time;
    motesUniforms.uBacklight.value = maxHalo > 0.01 ? (this._intensity / maxHalo) : 0.0;

    // Update cel-shaded volumetric god-ray shafts
    if (this._godRayGroup) {
      const stormFade = Math.max(0, 1.0 - cloudDark * 1.15 - rainInt * 0.9);
      const targetRay = godRayOk
        ? (cfg.godRayAlpha || 0) * stormFade * (0.45 + 0.55 * sunDot) * Math.min(1, vfxScale + 0.15)
        : 0;
      this._rayAlpha += (targetRay - this._rayAlpha) * smooth;
      const showRays = this._enabled && this._rayAlpha > 0.008 && vfxScale > 0.25;
      this._godRayGroup.visible = showRays;
      if (showRays) {
        this._godRayGroup.position.set(cx, cy, cz);
        this._rayQuat.setFromUnitVectors(this._rayUp, this._sunDir);
        const offs = this._godRayOffsets;
        const hLen = Math.hypot(this._camForward.x, this._camForward.z);
        const fwdX = hLen > 1e-4 ? this._camForward.x / hLen : 0;
        const fwdZ = hLen > 1e-4 ? this._camForward.z / hLen : -1;
        const rightX = -fwdZ;
        const rightZ = fwdX;
        for (let i = 0; i < this._godRayCount; i++) {
          const m = this._godRayMeshes[i];
          const b = i * 3;
          const lat = offs[b];
          const h = offs[b + 1];
          const fwd = -offs[b + 2];
          m.position.set(
            fwdX * fwd + rightX * lat,
            h,
            fwdZ * fwd + rightZ * lat
          );
          m.quaternion.copy(this._rayQuat);
        }
        this._godRayMat.uniforms.uTime.value = this._time;
        this._godRayMat.uniforms.uIntensity.value = this._rayAlpha;
      }
    }

    // Update tumbling autumn leaves (golden) / fireflies (twilight) — disabled in noon so sky stays spotless
    if (this._leafMesh) {
      const isNoon = this._mood === 'noon';
      const rainMask = Math.max(0, 1.0 - rainInt * 1.6);
      const activeLeaves = (!isNoon && rainMask > 0.12) ? Math.floor(WORLD_LEAF_COUNT * 0.65 * vfxScale * rainMask) : 0;
      this._leafMesh.visible = this._enabled && activeLeaves > 0;
      if (this._leafMesh.visible) {
        const isTwi = this._mood === 'twilight';
        const ld = this._leafData;
        for (let i = 0; i < WORLD_LEAF_COUNT; i++) {
          if (i >= activeLeaves) {
            this._tmpMat.compose(this._tmpPos.set(0, -500, 0), this._tmpQuat.identity(), this._zeroScale);
            this._leafMesh.setMatrixAt(i, this._tmpMat);
            continue;
          }
          const b = i * 6;
          const ph = ld[b + 3];
          const sp = ld[b + 4];
          let lx = ld[b] + (Math.sin(this._time * 1.2 + ph) * 1.4 + windStr * 1.8) * step - fx * 1.2;
          let ly = ld[b + 1] + (isTwi ? Math.sin(this._time * 2.4 + ph) * 0.55 : (-0.55 * sp)) * step;
          let lz = ld[b + 2] + Math.cos(this._time * 1.0 + ph) * 1.1 * step - fz * 1.2;
          lx = wrapCoord(lx, cx, 16, 32);
          ly = wrapCoord(ly, cy + 2.5, 5.0, 10.0);
          lz = wrapCoord(lz, cz, 16, 32);
          ld[b] = lx; ld[b + 1] = ly; ld[b + 2] = lz;
          this._tmpPos.set(lx, ly, lz);
          if (isTwi) {
            const pulse = 0.55 + 0.55 * Math.sin(this._time * 4.8 + ph * 2.0);
            this._tmpQuat.copy(camera.quaternion);
            this._tmpScale.set(pulse * 0.55, pulse * 0.95, 1);
          } else {
            this._tmpEuler.set(this._time * 2.4 * sp + ph, this._time * 1.9 + ph, Math.sin(this._time * 3.0 + ph) * 0.8);
            this._tmpQuat.setFromEuler(this._tmpEuler);
            this._tmpScale.set(0.85 + (i % 3) * 0.25, 0.85 + (i % 2) * 0.3, 1);
          }
          this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
          this._leafMesh.setMatrixAt(i, this._tmpMat);
        }
        this._leafMesh.instanceMatrix.needsUpdate = true;
      }
    }

    // Disabled untextured road-skimming rectangles (eliminates flat flying squares & saves 1 draw call)
    if (this._skimMesh) {
      this._skimMesh.visible = false;
      if (false) {
      if (this._skimMesh.visible) {
        const sd = this._skimData;
        const hLenS = Math.hypot(this._camForward.x, this._camForward.z);
        const fwdXS = hLenS > 1e-4 ? this._camForward.x / hLenS : 0;
        const fwdZS = hLenS > 1e-4 ? this._camForward.z / hLenS : -1;
        const rightX = -fwdZS;
        const rightZ = fwdXS;
        const driftFwd = Math.min(24, carSpeedMs * 0.55);
        for (let i = 0; i < SKIM_COUNT; i++) {
          if (i >= activeSkims) {
            this._tmpMat.compose(this._tmpPos.set(0, -500, 0), this._tmpQuat.identity(), this._zeroScale);
            this._skimMesh.setMatrixAt(i, this._tmpMat);
            continue;
          }
          const b = i * 5;
          sd[b + 4] += step;
          sd[b] += (2.8 + windStr * 4.5) * step;
          sd[b + 2] += driftFwd * step;
          if (sd[b + 2] > 2.0 || sd[b + 4] > 1.8) {
            sd[b] = (Math.random() - 0.5) * 16.0;
            sd[b + 1] = 0.12 + Math.random() * 0.55;
            sd[b + 2] = -9.0 - Math.random() * 22.0;
            sd[b + 3] = Math.random() * Math.PI * 2;
            sd[b + 4] = 0;
          }
          const lat = sd[b];
          const fwd = -sd[b + 2];
          this._tmpPos.set(
            cx + fwdXS * fwd + rightX * lat,
            Math.max(0.15, cy - 1.5 + sd[b + 1] + Math.abs(Math.sin(this._time * 5.2 + sd[b + 3])) * 0.25),
            cz + fwdZS * fwd + rightZ * lat
          );
          this._tmpEuler.set(this._time * 5.5 + sd[b + 3], this._time * 4.2, this._time * 6.0);
          this._tmpQuat.setFromEuler(this._tmpEuler);
          this._tmpScale.set(0.85, 0.85, 1);
          this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
          this._skimMesh.setMatrixAt(i, this._tmpMat);
        }
        this._skimMesh.instanceMatrix.needsUpdate = true;
      }
      }
    }
  }

  setEnabled(flag) {
    this._enabled = Boolean(flag);
    this.sunHaloMesh.visible = this._enabled;
    this.motesPoints.visible = this._enabled;
    if (this._godRayGroup) this._godRayGroup.visible = this._enabled && this._rayAlpha > 0.008;
    if (!this._enabled) {
      if (this._leafMesh) this._leafMesh.visible = false;
      if (this._skimMesh) this._skimMesh.visible = false;
    }
  }

  dispose() {
    if (this.scene) {
      this.scene.remove(this.sunHaloMesh);
      this.scene.remove(this.motesPoints);
    }
    this.sunHaloMesh.geometry.dispose();
    this.sunHaloMesh.material.dispose();
    this.motesPoints.geometry.dispose();
    this.motesPoints.material.dispose();
    if (this._godRayGroup) {
      if (this.scene) this.scene.remove(this._godRayGroup);
      for (let i = 0; i < this._godRayMeshes.length; i++) this._godRayMeshes[i].geometry.dispose();
      this._godRayMat.dispose();
    }
    if (this._leafMesh) {
      if (this.scene) this.scene.remove(this._leafMesh);
      this._leafMesh.geometry.dispose();
      this._leafMat.dispose();
    }
    if (this._skimMesh) {
      if (this.scene) this.scene.remove(this._skimMesh);
      this._skimMesh.geometry.dispose();
      this._skimMat.dispose();
    }
  }
}
