/**
 * CartoonWeatherSystem.js — Dynamic Cartoon Weather System (v7.0)
 * Live weather cycle: Clear -> Overcast -> Cartoon Rain -> Thunderstorm (Lightning + Thunder) -> Post-Rain Rainbow!
 * - 180 slanted cartoon rain streaks (1 InstancedMesh)
 * - 44 expanding ground rain-splash rings (1 InstancedMesh)
 * - Stylized horizon lightning zigzag bolt + sky flash impulse
 * - 6-band cel-shaded Rainbow arch after rain fades
 * - 2D <canvas id="weather-overlay"> cartoon windshield/lens raindrops wiped by windshield wipers
 */

export const WEATHER_MODES = ['auto', 'clear', 'rain', 'storm'];

export const WEATHER_LABELS = {
  auto: '🌦️ Авто',
  clear: '☀️ Ясно',
  rain: '🌧️ Ливень',
  storm: '⛈️ Гроза',
};

const PHASE_TOASTS = {
  overcast: '☁️ Набегают грозовые тучи...',
  rain: '🌧️ Начинается ливень — трасса скользкая!',
  storm: '⛈️ Гроза! Фары и дворники на максимум!',
  rainbow: '🌈 Дождь стихает — в небе радуга!',
  clear: '☀️ Небо прояснилось, грунт подсыхает',
};

const RAIN_COUNT = 220;
const SPLASH_COUNT = 36;
const SCREEN_DROP_COUNT = 26;

const RAINBOW_VERT = [
  'varying vec2 vUv;',
  'void main() {',
  '  vUv = uv;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
  '}',
].join('\n');

const RAINBOW_FRAG = [
  'precision mediump float;',
  'uniform float uAlpha;',
  'varying vec2 vUv;',
  'void main() {',
  '  // RingGeometry maps UVs radially around center (0.5, 0.5)',
  '  vec2 p = vUv - vec2(0.5, 0.5);',
  '  float r = length(p) * 2.0;',
  '  // Inner radius ~0.795, outer ~1.0',
  '  float band = clamp((r - 0.79) / 0.21, 0.0, 1.0);',
  '  float edgeFade = smoothstep(0.0, 0.12, band) * (1.0 - smoothstep(0.88, 1.0, band));',
  '  float horFade = smoothstep(0.0, 0.22, p.y * 2.0);',
  '  // 6 crisp cartoon cel bands',
  '  float idx = floor(band * 6.0);',
  '  vec3 col = vec3(1.0, 0.28, 0.34);',
  '  if (idx >= 5.0) col = vec3(1.0, 0.28, 0.34);',
  '  else if (idx >= 4.0) col = vec3(1.0, 0.62, 0.18);',
  '  else if (idx >= 3.0) col = vec3(1.0, 0.92, 0.24);',
  '  else if (idx >= 2.0) col = vec3(0.32, 0.88, 0.44);',
  '  else if (idx >= 1.0) col = vec3(0.24, 0.68, 1.0);',
  '  else col = vec3(0.62, 0.38, 0.98);',
  '  float a = edgeFade * horFade * uAlpha * 0.72;',
  '  if (a < 0.004) discard;',
  '  gl_FragColor = vec4(col, a);',
  '}',
].join('\n');

export class CartoonWeatherSystem {
  constructor(THREE, scene, options = {}) {
    this.THREE = THREE;
    this.scene = scene;
    this.mode = WEATHER_MODES.includes(options.mode) ? options.mode : 'auto';

    // Dynamic smoothed weather state
    this.cycleTime = 0;
    this.phase = 'clear';
    this._lastPhase = 'clear';
    this.rainIntensity = 0;
    this.wetness = 0;
    this.stormIntensity = 0;
    this.windStrength = 0.2;
    this.cloudDarkness = 0;
    this.rainbowAlpha = 0;
    this.lightningFlash = 0;
    this._lightningCooldown = 4.5;
    this._pendingThunder = -1;
    this._boltLife = 0;
    this._time = 0;

    // Reusable scratch math (zero per-frame allocs)
    this._tmpPos = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();
    this._tmpEuler = new THREE.Euler();
    this._camFwd = new THREE.Vector3();
    this._zeroScale = new THREE.Vector3(0.0001, 0.0001, 0.0001);

    this._initRainStreaks();
    this._initGroundSplashes();
    this._initLightningBolt();
    this._initRainbowArch();
    this._initScreenOverlay(options.overlayCanvasId || 'weather-overlay');
  }

  _initRainStreaks() {
    const THREE = this.THREE;
    const geo = new THREE.BoxGeometry(0.011, 1.35, 0.011);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd8eeff,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    this._rainMat = mat;
    this._rainMesh = new THREE.InstancedMesh(geo, mat, RAIN_COUNT);
    this._rainMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._rainMesh.frustumCulled = false;
    this._rainMesh.visible = false;

    this._rainDrops = new Array(RAIN_COUNT);
    this._tmpMat.compose(this._tmpPos.set(0, -100, 0), this._tmpQuat.identity(), this._zeroScale);
    for (let i = 0; i < RAIN_COUNT; i++) {
      this._rainDrops[i] = {
        ox: (Math.random() - 0.5) * 34,
        oy: Math.random() * 18,
        oz: (Math.random() - 0.5) * 34,
        speed: 24 + Math.random() * 11,
        len: 0.75 + Math.random() * 0.65,
      };
      this._rainMesh.setMatrixAt(i, this._tmpMat);
    }
    this._rainMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this._rainMesh);
  }

  _initGroundSplashes() {
    const THREE = this.THREE;
    const geo = new THREE.RingGeometry(0.07, 0.13, 10);
    geo.rotateX(-Math.PI * 0.5);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe6f8ff,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this._splashMat = mat;
    this._splashMesh = new THREE.InstancedMesh(geo, mat, SPLASH_COUNT);
    this._splashMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._splashMesh.frustumCulled = false;
    this._splashMesh.visible = false;

    this._splashes = new Array(SPLASH_COUNT);
    this._tmpMat.compose(this._tmpPos.set(0, -100, 0), this._tmpQuat.identity(), this._zeroScale);
    for (let i = 0; i < SPLASH_COUNT; i++) {
      this._splashes[i] = {
        age: Math.random() * 0.35,
        life: 0.24 + Math.random() * 0.16,
        x: 0, y: -100, z: 0,
      };
      this._splashMesh.setMatrixAt(i, this._tmpMat);
    }
    this._splashMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this._splashMesh);
  }

  _initLightningBolt() {
    const THREE = this.THREE;
    this._boltGroup = new THREE.Group();
    this._boltGroup.visible = false;

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      fog: false,
    });
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x9be7ff,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      fog: false,
    });
    this._boltCoreMat = coreMat;
    this._boltGlowMat = glowMat;

    // Stylized cartoon zigzag bolt (6 jagged segments)
    const segPts = [
      [0, 68], [-5.5, 54], [3.5, 42], [-6.8, 28], [4.2, 16], [-3.0, 2], [1.5, -10],
    ];
    for (let i = 0; i < segPts.length - 1; i++) {
      const [x1, y1] = segPts[i];
      const [x2, y2] = segPts[i + 1];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx) - Math.PI * 0.5;
      const thick = 1.65 - i * 0.16;

      const coreGeo = new THREE.PlaneGeometry(thick, len + 0.8);
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      coreMesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, 0);
      coreMesh.rotation.z = ang;
      this._boltGroup.add(coreMesh);

      const glowGeo = new THREE.PlaneGeometry(thick * 2.7, len + 1.8);
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      glowMesh.position.set((x1 + x2) * 0.5, (y1 + y2) * 0.5, -0.2);
      glowMesh.rotation.z = ang;
      this._boltGroup.add(glowMesh);
    }
    this._boltGroup.frustumCulled = false;
    this.scene.add(this._boltGroup);
  }

  _initRainbowArch() {
    const THREE = this.THREE;
    const geo = new THREE.RingGeometry(165, 205, 44, 1, 0, Math.PI);
    const mat = new THREE.ShaderMaterial({
      vertexShader: RAINBOW_VERT,
      fragmentShader: RAINBOW_FRAG,
      uniforms: {
        uAlpha: { value: 0.0 },
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    this._rainbowMat = mat;
    this._rainbowMesh = new THREE.Mesh(geo, mat);
    this._rainbowMesh.name = 'CartoonRainbowArch';
    this._rainbowMesh.frustumCulled = false;
    this._rainbowMesh.visible = false;
    this._rainbowMesh.renderOrder = -4;
    this.scene.add(this._rainbowMesh);
  }

  _initScreenOverlay(canvasId) {
    this._canvas = null;
    this._ctx = null;
    this._screenDrops = new Array(SCREEN_DROP_COUNT);
    for (let i = 0; i < SCREEN_DROP_COUNT; i++) {
      this._screenDrops[i] = {
        x: Math.random(),
        y: Math.random(),
        r: 4 + Math.random() * 8,
        vy: 0.06 + Math.random() * 0.18,
        alpha: 0,
        active: false,
      };
    }
    if (typeof document === 'undefined' || !document.getElementById) return;
    const el = document.getElementById(canvasId);
    if (!el || typeof el.getContext !== 'function') return;
    this._canvas = el;
    this._ctx = el.getContext('2d');
    this._resizeOverlay();
    if (typeof window !== 'undefined' && window.addEventListener) {
      this._onResize = () => this._resizeOverlay();
      window.addEventListener('resize', this._onResize, { passive: true });
    }
  }

  _resizeOverlay() {
    if (!this._canvas || typeof window === 'undefined') return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this._dpr = dpr;
    const w = Math.max(1, Math.floor((window.innerWidth || 1280) * dpr));
    const h = Math.max(1, Math.floor((window.innerHeight || 720) * dpr));
    if (this._canvas.width !== w || this._canvas.height !== h) {
      this._canvas.width = w;
      this._canvas.height = h;
    }
  }

  setMode(mode) {
    this.mode = WEATHER_MODES.includes(mode) ? mode : 'auto';
    if (this.mode === 'auto') {
      this.cycleTime = 0;
    }
    return this.mode;
  }

  _computeTargets() {
    if (this.mode === 'clear') {
      return { phase: 'clear', rain: 0, storm: 0, cloudDark: 0, wind: 0.2, rainbow: 0 };
    }
    if (this.mode === 'rain') {
      return { phase: 'rain', rain: 0.78, storm: 0.12, cloudDark: 0.62, wind: 0.68, rainbow: 0 };
    }
    if (this.mode === 'storm') {
      return { phase: 'storm', rain: 1.0, storm: 1.0, cloudDark: 0.92, wind: 1.0, rainbow: 0 };
    }

    // Dynamic 95-second live rally weather cycle in 'auto' mode!
    const t = this.cycleTime % 95;
    if (t < 14) {
      return { phase: 'clear', rain: 0, storm: 0, cloudDark: 0, wind: 0.22, rainbow: 0 };
    }
    if (t < 26) {
      const k = (t - 14) / 12;
      return { phase: 'overcast', rain: k * 0.28, storm: 0, cloudDark: k * 0.55, wind: 0.22 + k * 0.42, rainbow: 0 };
    }
    if (t < 50) {
      const k = Math.min(1, (t - 26) / 6);
      return { phase: 'rain', rain: 0.45 + k * 0.42, storm: 0.15, cloudDark: 0.58 + k * 0.14, wind: 0.64 + k * 0.18, rainbow: 0 };
    }
    if (t < 70) {
      const k = Math.min(1, (t - 50) / 5);
      return { phase: 'storm', rain: 0.88 + k * 0.12, storm: 0.45 + k * 0.55, cloudDark: 0.78 + k * 0.16, wind: 0.85 + k * 0.15, rainbow: 0 };
    }
    // 70..95s: Rain clears -> vibrant cartoon Rainbow!
    const k = (t - 70) / 25;
    const rb = k < 0.25 ? (k / 0.25) : (k < 0.78 ? 1.0 : Math.max(0, 1 - (k - 0.78) / 0.22));
    return {
      phase: 'rainbow',
      rain: Math.max(0, 0.45 * (1 - k * 2.2)),
      storm: 0,
      cloudDark: Math.max(0, 0.55 * (1 - k * 1.4)),
      wind: 0.45 * (1 - k * 0.5),
      rainbow: rb,
    };
  }

  triggerLightning(camera) {
    this.lightningFlash = 1.0;
    this._boltLife = 0.24;
    this._pendingThunder = 0.28 + Math.random() * 0.55;
    if (camera) {
      this._camFwd.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      const side = (Math.random() - 0.5) * 1.1;
      const dist = 165 + Math.random() * 55;
      const rx = -this._camFwd.z;
      const rz = this._camFwd.x;
      this._boltGroup.position.set(
        camera.position.x + this._camFwd.x * dist + rx * side * 80,
        camera.position.y + 4,
        camera.position.z + this._camFwd.z * dist + rz * side * 80
      );
      this._boltGroup.lookAt(camera.position.x, this._boltGroup.position.y, camera.position.z);
      this._boltGroup.scale.setScalar(0.85 + Math.random() * 0.45);
      this._boltGroup.visible = true;
    }
  }

  update(dt, opts = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return this.getState(false, false);
    const step = Math.min(dt, 0.05);
    this._time += step;
    if (this.mode === 'auto' && !opts.paused) {
      this.cycleTime += step;
    }

    const targets = this._computeTargets();
    const smooth = 1.0 - Math.exp(-step * 1.45);
    this.rainIntensity += (targets.rain - this.rainIntensity) * smooth;
    this.stormIntensity += (targets.storm - this.stormIntensity) * smooth;
    this.cloudDarkness += (targets.cloudDark - this.cloudDarkness) * smooth;
    this.windStrength += (targets.wind - this.windStrength) * smooth;
    this.rainbowAlpha += (targets.rainbow - this.rainbowAlpha) * (1.0 - Math.exp(-step * 1.1));

    // Road wetness builds fast in rain and dries gradually when sun returns
    if (this.rainIntensity > 0.08) {
      this.wetness = Math.min(1.0, this.wetness + step * (0.14 + this.rainIntensity * 0.24));
    } else {
      this.wetness = Math.max(0.0, this.wetness - step * 0.065);
    }

    const phaseChanged = targets.phase !== this._lastPhase;
    if (phaseChanged) {
      this.phase = targets.phase;
      this._lastPhase = targets.phase;
    }

    const camera = opts.camera || null;
    const carPos = opts.carPosition || (camera ? camera.position : null);
    const carSpeedMs = Math.abs(opts.carSpeedMs || 0);
    const groundY = Number.isFinite(opts.groundY) ? opts.groundY : (carPos ? carPos.y : 0);

    // 1) Lightning & Thunder scheduler during storm
    let thunderTrigger = 0;
    if (this._pendingThunder > 0) {
      this._pendingThunder -= step;
      if (this._pendingThunder <= 0) {
        this._pendingThunder = -1;
        thunderTrigger = 0.65 + this.stormIntensity * 0.35;
      }
    }
    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - step * 3.8);
    }
    if (this._boltLife > 0) {
      this._boltLife -= step;
      const flicker = this._boltLife > 0.14 ? 1.0 : (this._boltLife > 0.08 ? 0.35 : 0.85);
      this._boltCoreMat.opacity = Math.max(0, (this._boltLife / 0.24) * flicker);
      this._boltGlowMat.opacity = this._boltCoreMat.opacity * 0.55;
      if (this._boltLife <= 0) this._boltGroup.visible = false;
    }
    if (this.stormIntensity > 0.35 && !opts.paused) {
      this._lightningCooldown -= step;
      if (this._lightningCooldown <= 0) {
        this.triggerLightning(camera);
        this._lightningCooldown = 4.2 + Math.random() * 5.8 - this.stormIntensity * 1.6;
      }
    }

    // 2) Update 3D Cartoon Rain Streaks
    if (this.rainIntensity > 0.03 && camera) {
      this._rainMesh.visible = true;
      this._rainMat.opacity = Math.min(0.76, 0.24 + this.rainIntensity * 0.52);
      const cx = camera.position.x;
      const cy = camera.position.y;
      const cz = camera.position.z;
      const slantX = 0.14 + this.windStrength * 0.26;
      const slantZ = 0.08 + Math.min(0.32, carSpeedMs * 0.008);
      this._tmpEuler.set(slantZ, 0, slantX);
      this._tmpQuat.setFromEuler(this._tmpEuler);

      const rawVfxScale = Number.isFinite(opts?.vfxScale) ? opts.vfxScale : 1.0;
      const vfxScale = Math.max(0.35, Math.min(1.2, rawVfxScale));
      const activeCount = Math.floor(RAIN_COUNT * Math.min(1, 0.25 + this.rainIntensity * 0.75) * vfxScale);
      for (let i = 0; i < RAIN_COUNT; i++) {
        if (i >= activeCount) {
          this._tmpMat.compose(this._tmpPos.set(0, -100, 0), this._tmpQuat, this._zeroScale);
          this._rainMesh.setMatrixAt(i, this._tmpMat);
          continue;
        }
        const d = this._rainDrops[i];
        d.oy -= d.speed * (0.85 + this.rainIntensity * 0.35) * step;
        d.ox -= slantX * d.speed * 0.35 * step;
        if (d.oy < -2.5) {
          d.oy = 15.5 + Math.random() * 4.5;
          d.ox = (Math.random() - 0.5) * 34;
          d.oz = (Math.random() - 0.5) * 34;
        }
        this._tmpPos.set(cx + d.ox, cy + d.oy - 2.0, cz + d.oz);
        this._tmpScale.set(1, d.len * (0.85 + this.rainIntensity * 0.45), 1);
        this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
        this._rainMesh.setMatrixAt(i, this._tmpMat);
      }
      this._rainMesh.instanceMatrix.needsUpdate = true;
    } else {
      this._rainMesh.visible = false;
    }

    // 3) Update Cartoon Ground Splash Rings around car
    if (this.rainIntensity > 0.12 && carPos) {
      this._splashMesh.visible = true;
      this._splashMat.opacity = Math.min(0.72, this.rainIntensity * 0.68);
      this._tmpQuat.identity();
      const rawSplashScale = Number.isFinite(opts?.vfxScale) ? opts.vfxScale : 1.0;
      const splashScale = Math.max(0.35, Math.min(1.2, rawSplashScale));
      const activeSplashes = Math.floor(SPLASH_COUNT * Math.min(1, this.rainIntensity) * splashScale);
      for (let i = 0; i < SPLASH_COUNT; i++) {
        const s = this._splashes[i];
        if (i >= activeSplashes) {
          this._tmpMat.compose(this._tmpPos.set(0, -100, 0), this._tmpQuat, this._zeroScale);
          this._splashMesh.setMatrixAt(i, this._tmpMat);
          continue;
        }
        s.age += step;
        if (s.age >= s.life) {
          s.age = 0;
          s.life = 0.20 + Math.random() * 0.18;
          const ang = Math.random() * Math.PI * 2;
          const rad = 1.8 + Math.random() * (typeof opts.sampleGroundY === 'function' ? 11.0 : 5.5);
          s.x = carPos.x + Math.cos(ang) * rad;
          s.z = carPos.z + Math.sin(ang) * rad;
          const sampledY = typeof opts.sampleGroundY === 'function' ? opts.sampleGroundY(s.x, s.z) : groundY;
          s.y = (Number.isFinite(sampledY) ? sampledY : groundY) + 0.04;
        }
        const t = s.age / s.life;
        const sc = 0.35 + t * 1.15;
        this._tmpPos.set(s.x, s.y, s.z);
        this._tmpScale.set(sc, 1, sc);
        this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
        this._splashMesh.setMatrixAt(i, this._tmpMat);
      }
      this._splashMesh.instanceMatrix.needsUpdate = true;
    } else {
      this._splashMesh.visible = false;
    }

    // 4) Update Rainbow Arch in sky
    if (this.rainbowAlpha > 0.02 && camera) {
      this._rainbowMesh.visible = true;
      this._rainbowMat.uniforms.uAlpha.value = this.rainbowAlpha;
      this._rainbowMesh.position.set(camera.position.x - 120, camera.position.y - 18, camera.position.z - 190);
      this._rainbowMesh.lookAt(camera.position.x, camera.position.y - 18, camera.position.z);
    } else {
      this._rainbowMesh.visible = false;
    }

    // 5) Update 2D Screen / Windshield Raindrops Overlay
    this._updateScreenOverlay(step, Boolean(opts.isCockpit), opts.wiperSweep || 0, opts.screenDropScale ?? 1.0);

    return this.getState(phaseChanged, thunderTrigger);
  }

  _updateScreenOverlay(dt, isCockpit, wiperSweep, dropScale = 1.0) {
    if (!this._ctx || !this._canvas) return;
    const w = this._canvas.width;
    const h = this._canvas.height;
    const ctx = this._ctx;
    if (this.rainIntensity < 0.04 && this.lightningFlash < 0.05) {
      if (this._overlayDirty) {
        ctx.clearRect(0, 0, w, h);
        this._overlayDirty = false;
      }
      return;
    }
    this._overlayDirty = true;
    ctx.clearRect(0, 0, w, h);

    // Subtle cool overcast atmosphere wash during rain/storm
    if (this.rainIntensity > 0.08) {
      ctx.fillStyle = `rgba(28, 44, 66, ${(Math.min(0.11, this.rainIntensity * 0.09)).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }
    // Subtle lightning screen flash
    if (this.lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(220, 240, 255, ${(this.lightningFlash * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    if (this.rainIntensity < 0.04) return;

    const safeDropScale = Number.isFinite(dropScale) ? dropScale : 1.0;
    const targetDrops = Math.floor(SCREEN_DROP_COUNT * this.rainIntensity * (isCockpit ? 0.9 : 0.42) * Math.max(0.35, Math.min(1.2, safeDropScale)));
    for (let i = 0; i < SCREEN_DROP_COUNT; i++) {
      const d = this._screenDrops[i];
      if (i < targetDrops) {
        if (!d.active) {
          d.active = true;
          // Bias droplets toward screen/windshield edges so central road sightline stays clear
          if (isCockpit && Math.random() < 0.72) {
            d.x = Math.random() < 0.5 ? (0.04 + Math.random() * 0.24) : (0.72 + Math.random() * 0.24);
            d.y = 0.05 + Math.random() * 0.65;
          } else if (isCockpit) {
            d.x = 0.22 + Math.random() * 0.56;
            d.y = 0.04 + Math.random() * 0.26;
          } else {
            d.x = Math.random() < 0.5 ? Math.random() * 0.18 : 0.82 + Math.random() * 0.18;
            d.y = Math.random() * 0.65;
          }
          d.r = (isCockpit ? 2.2 : 1.8) + Math.random() * (isCockpit ? 2.8 : 2.2);
          d.alpha = 0.45 + Math.random() * 0.30;
        }
        d.y += d.vy * (0.75 + this.rainIntensity * 1.25) * dt;
        d.x += (this.windStrength - 0.3) * 0.025 * dt;

        // Windshield wipers physically clear drops in lower-center windshield zone
        if (isCockpit && wiperSweep > 0.22 && d.y > 0.22 && d.x > 0.14 && d.x < 0.86) {
          d.alpha -= dt * 8.5;
        } else {
          d.alpha -= dt * 0.24;
        }

        if (d.y > 1.05 || d.alpha <= 0.04) {
          d.active = false;
          continue;
        }

        const dprScale = this._dpr || 1;
        const px = d.x * w;
        const py = d.y * h;
        const rx = d.r * 0.72 * dprScale;
        const ry = d.r * 1.55 * dprScale;

        // Sleek translucent glass raindrop with faint tail trail & soft specular glint (no heavy dark bubble outline)
        ctx.globalAlpha = Math.max(0, Math.min(0.58, d.alpha * this.rainIntensity));
        ctx.strokeStyle = 'rgba(215, 240, 255, 0.22)';
        ctx.lineWidth = Math.max(1, rx * 0.65);
        ctx.beginPath();
        ctx.moveTo(px, py - ry * 2.4);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = 'rgba(205, 236, 255, 0.34)';
        ctx.strokeStyle = 'rgba(235, 248, 255, 0.38)';
        ctx.lineWidth = 0.85 * dprScale;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(px - rx * 0.22, py - ry * 0.25, Math.max(0.9, rx * 0.32), 0, Math.PI * 2);
        ctx.fill();
      } else {
        d.active = false;
      }
    }
    ctx.globalAlpha = 1;
  }

  getState(phaseChanged = false, thunderTrigger = 0) {
    const s = this._stateObj || (this._stateObj = {});
    s.mode = this.mode;
    s.phase = this.phase;
    s.phaseChanged = phaseChanged;
    s.phaseToast = phaseChanged ? (PHASE_TOASTS[this.phase] || '') : '';
    s.rainIntensity = this.rainIntensity;
    s.wetness = this.wetness;
    s.stormIntensity = this.stormIntensity;
    s.windStrength = this.windStrength;
    s.cloudDarkness = this.cloudDarkness;
    s.rainbowAlpha = this.rainbowAlpha;
    s.lightningFlash = this.lightningFlash;
    s.thunderTrigger = thunderTrigger;
    return s;
  }

  reset() {
    this.lightningFlash = 0;
    this._boltLife = 0;
    this._pendingThunder = -1;
    this._boltGroup.visible = false;
    this._lightningCooldown = 4.5;
    if (this._rainMesh) this._rainMesh.visible = false;
    if (this._splashMesh) this._splashMesh.visible = false;
    if (this._rainbowMesh) this._rainbowMesh.visible = false;
    if (this._splashes) {
      for (let i = 0; i < this._splashes.length; i++) {
        this._splashes[i].age = this._splashes[i].life;
        this._splashes[i].x = 0;
        this._splashes[i].y = -100;
        this._splashes[i].z = 0;
      }
    }
    if (this._screenDrops) {
      for (let i = 0; i < this._screenDrops.length; i++) this._screenDrops[i].active = false;
    }
    this._overlayDirty = false;
    if (this.mode === 'auto') {
      this.cycleTime = 0;
      this.phase = 'clear';
      this._lastPhase = 'clear';
      this.rainIntensity = 0;
      this.wetness = 0;
      this.stormIntensity = 0;
      this.cloudDarkness = 0;
      this.rainbowAlpha = 0;
      this.windStrength = 0.2;
    }
    if (this._ctx && this._canvas) {
      this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    }
  }

  dispose() {
    if (this._onResize && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', this._onResize);
    }
    if (this._rainMesh) {
      this.scene.remove(this._rainMesh);
      this._rainMesh.geometry.dispose();
      this._rainMat.dispose();
    }
    if (this._splashMesh) {
      this.scene.remove(this._splashMesh);
      this._splashMesh.geometry.dispose();
      this._splashMat.dispose();
    }
    if (this._boltGroup) {
      this.scene.remove(this._boltGroup);
      this._boltGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      this._boltCoreMat.dispose();
      this._boltGlowMat.dispose();
    }
    if (this._rainbowMesh) {
      this.scene.remove(this._rainbowMesh);
      this._rainbowMesh.geometry.dispose();
      this._rainbowMat.dispose();
    }
    if (this._ctx && this._canvas) {
      this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    }
  }
}

export default CartoonWeatherSystem;
