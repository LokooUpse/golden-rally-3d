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
  '  vec3 coreCol = vec3(1.0, 0.94, 0.76);',
  '  vec3 warmCol = vec3(1.0, 0.62, 0.24);',
  '  vec3 rimCol = vec3(0.92, 0.38, 0.16);',
  '  vec3 col = mix(coreCol, warmCol, smoothstep(0.0, 0.45, dist));',
  '  col = mix(col, rimCol, smoothstep(0.45, 1.0, dist));',
  '  gl_FragColor = vec4(col * alpha, alpha);',
  '}'
].join('\n');

const MOTES_VERTEX_SHADER = [
  'attribute float aSize;',
  'attribute float aPhase;',
  'uniform float uTime;',
  'uniform float uPixelRatio;',
  'uniform float uBacklight;',
  'varying float vAlpha;',
  'void main() {',
  '  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);',
  '  float dist = max(-mvPosition.z, 1.0);',
  '  float pulse = 0.65 + 0.35 * sin(uTime * 1.9 + aPhase);',
  '  gl_PointSize = clamp((aSize * uPixelRatio * 42.0) / dist, 1.5, 18.0);',
  '  float distFade = smoothstep(24.0, 6.0, dist) * smoothstep(0.6, 2.5, dist);',
  '  vAlpha = pulse * distFade * (0.28 + 0.52 * uBacklight);',
  '  gl_Position = projectionMatrix * mvPosition;',
  '}'
].join('\n');

const MOTES_FRAGMENT_SHADER = [
  'precision mediump float;',
  'uniform vec3 uColor;',
  'varying float vAlpha;',
  'void main() {',
  '  vec2 c = gl_PointCoord - vec2(0.5, 0.5);',
  '  float r = length(c) * 2.0;',
  '  float soft = exp(-r * r * 5.2) * max(0.0, 1.0 - r);',
  '  float a = soft * vAlpha;',
  '  if (a < 0.004) discard;',
  '  gl_FragColor = vec4(uColor * a, a);',
  '}'
].join('\n');

const MOTE_COUNT = 110;
const VOLUME_X = 36.0;
const VOLUME_Y = 14.0;
const VOLUME_Z = 36.0;
const HALF_X = VOLUME_X * 0.5;
const HALF_Y = VOLUME_Y * 0.5;
const HALF_Z = VOLUME_Z * 0.5;
const HALO_DISTANCE = 240.0;
const MAX_HALO_INTENSITY = 0.55;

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
    this._camForward = new THREE.Vector3(0, 0, -1);
    this._sunDir = new THREE.Vector3();

    this.sunDirection = (
      options.sunDirection instanceof THREE.Vector3
        ? options.sunDirection.clone()
        : new THREE.Vector3(-0.62, 0.24, -0.75)
    ).normalize();

    const pixelRatio = typeof options.pixelRatio === 'number' ? options.pixelRatio : 1.0;

    const haloGeo = new THREE.PlaneGeometry(180, 180);
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERTEX_SHADER,
      fragmentShader: HALO_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0.0 },
        uIntensity: { value: 0.0 }
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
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
      sizes[i] = 0.75 + rand() * 1.45;
      phases[i] = rand() * Math.PI * 2.0;
      this._moteVel[i3] = (rand() - 0.5) * 0.55;
      this._moteVel[i3 + 1] = 0.12 + rand() * 0.28;
      this._moteVel[i3 + 2] = (rand() - 0.5) * 0.55;
    }

    const motesGeo = new THREE.BufferGeometry();
    motesGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    motesGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    motesGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const motesMat = new THREE.ShaderMaterial({
      vertexShader: MOTES_VERTEX_SHADER,
      fragmentShader: MOTES_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0.0 },
        uPixelRatio: { value: Math.min(pixelRatio, 2.0) },
        uBacklight: { value: 0.0 },
        uColor: { value: new THREE.Color('#ffd685') }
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
  }

  enhanceLighting(scene, { sunLight, hemiLight } = {}) {
    if (sunLight && sunLight.color) {
      sunLight.color.set('#ffb463');
    }
    if (hemiLight) {
      if (hemiLight.color) hemiLight.color.set('#ffd39b');
      if (hemiLight.groundColor) hemiLight.groundColor.set('#3b3048');
    }
    const targetScene = scene || this.scene;
    if (targetScene && targetScene.fog && targetScene.fog.color) {
      targetScene.fog.color.set('#d48f63');
    }
  }

  update(dt, camera, carSpeedMs = 0, sunDirOverride = null) {
    if (!this._enabled || !camera) return;

    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    this._time += step;

    if (sunDirOverride) {
      this._sunDir.copy(sunDirOverride).normalize();
    } else {
      this._sunDir.copy(this.sunDirection);
    }

    this._camForward.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
    const sunDot = Math.max(0.0, this._camForward.dot(this._sunDir));
    const targetIntensity = Math.min(MAX_HALO_INTENSITY, Math.pow(sunDot, 2.5) * MAX_HALO_INTENSITY);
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

    for (let i = 0; i < MOTE_COUNT; i++) {
      const i3 = i * 3;
      const nx = arr[i3] + vel[i3] * step - fx + Math.sin(this._time * 0.8 + i) * 0.18 * step;
      const ny = arr[i3 + 1] + vel[i3 + 1] * step;
      const nz = arr[i3 + 2] + vel[i3 + 2] * step - fz + Math.cos(this._time * 0.7 + i) * 0.18 * step;
      arr[i3] = wrapCoord(nx, cx, HALF_X, VOLUME_X);
      arr[i3 + 1] = wrapCoord(ny, cy, HALF_Y, VOLUME_Y);
      arr[i3 + 2] = wrapCoord(nz, cz, HALF_Z, VOLUME_Z);
    }
    posAttr.needsUpdate = true;

    const motesUniforms = this.motesPoints.material.uniforms;
    motesUniforms.uTime.value = this._time;
    motesUniforms.uBacklight.value = this._intensity / MAX_HALO_INTENSITY;
  }

  setEnabled(flag) {
    this._enabled = Boolean(flag);
    this.sunHaloMesh.visible = this._enabled;
    this.motesPoints.visible = this._enabled;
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
  }
}
