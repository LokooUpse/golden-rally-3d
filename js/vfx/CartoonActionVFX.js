/**
 * CartoonActionVFX.js — Stylized anime/manga & cel-shaded rally action effects (v6.9)
 * 1) Radial manga speed lines on 2D <canvas id="cartoon-speedlines"> (inner 68% clear)
 * 2) Billowing cel-shaded toon drift dust clouds (48 puffs, 1 InstancedMesh)
 * 3) Comic exhaust backfire starburst at exhaustPivot
 * 4) Chunky cartoon puddle splash water droplets (32 drops, 1 InstancedMesh)
 */

const MOOD_PALETTES = {
  golden: {
    dustColor: 0xf4c98b,
    dustShadow: 0xc9884c,
    waterColor: 0x8be2f7,
    speedLineMain: 'rgba(255, 241, 200, ',
    speedLineAccent: 'rgba(255, 186, 92, ',
    speedLineInk: 'rgba(24, 18, 16, ',
    warpEdge: 'rgba(255, 148, 42, ',
    warpChromaA: 'rgba(255, 58, 92, ',
    warpChromaB: 'rgba(34, 211, 238, ',
    flareCore: 'rgba(255, 248, 214, ',
    flareTint: 'rgba(255, 188, 78, ',
    backfireOuter: 0xff5a1f,
    backfireInner: 0xfff3a1,
  },
  noon: {
    dustColor: 0xf5e2bc,
    dustShadow: 0xcfa972,
    waterColor: 0x5cd6ff,
    speedLineMain: 'rgba(255, 255, 255, ',
    speedLineAccent: 'rgba(130, 224, 255, ',
    speedLineInk: 'rgba(24, 18, 16, ',
    warpEdge: 'rgba(56, 189, 248, ',
    warpChromaA: 'rgba(250, 204, 21, ',
    warpChromaB: 'rgba(34, 211, 238, ',
    flareCore: 'rgba(255, 255, 240, ',
    flareTint: 'rgba(130, 224, 255, ',
    backfireOuter: 0xff6229,
    backfireInner: 0xffffcc,
  },
  twilight: {
    dustColor: 0x9b86b8,
    dustShadow: 0x5c4978,
    waterColor: 0x5eead4,
    speedLineMain: 'rgba(255, 210, 150, ',
    speedLineAccent: 'rgba(232, 121, 249, ',
    speedLineInk: 'rgba(20, 12, 28, ',
    warpEdge: 'rgba(232, 121, 249, ',
    warpChromaA: 'rgba(255, 59, 92, ',
    warpChromaB: 'rgba(56, 189, 248, ',
    flareCore: 'rgba(255, 225, 185, ',
    flareTint: 'rgba(244, 114, 182, ',
    backfireOuter: 0xff3b5c,
    backfireInner: 0xffef99,
  },
};

const DUST_COUNT = 48;
const WATER_COUNT = 32;
const SPEEDLINE_COUNT = 38;

export class CartoonActionVFX {
  constructor(THREE, scene, options = {}) {
    this.THREE = THREE;
    this.scene = scene;
    this.mood = 'golden';
    this._palette = MOOD_PALETTES.golden;
    this._time = 0;

    // Reusable math scratchpad (zero per-frame heap allocs)
    this._tmpPos = new THREE.Vector3();
    this._tmpPos2 = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._tmpScale = new THREE.Vector3();
    this._tmpMat = new THREE.Matrix4();
    this._tmpEuler = new THREE.Euler();
    this._tmpColor = new THREE.Color();
    this._zeroScale = new THREE.Vector3(0.0001, 0.0001, 0.0001);

    this._dustEmitAccum = 0;
    this._waterEmitAccum = 0;
    this._dustCursor = 0;
    this._waterCursor = 0;
    this._backfireLife = 0;
    this._backfireMaxLife = 0.16;
    this._backfireCooldown = 0;

    this._initToonDust();
    this._initToonWater();
    this._initBackfireStarburst();
    this._initSpeedLinesCanvas(options.speedLinesCanvasId || 'cartoon-speedlines');

    this.setMood(options.mood || 'golden');
  }

  _createToonRamp() {
    const THREE = this.THREE;
    if (this._toonRamp) return this._toonRamp;
    // Smooth 6-band painterly gradient (eliminates harsh faceted plastic balls)
    const data = new Uint8Array([
      132, 132, 132, 255,
      162, 162, 162, 255,
      192, 192, 192, 255,
      218, 218, 218, 255,
      240, 240, 240, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(data, 6, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this._toonRamp = tex;
    return tex;
  }

  _initToonDust() {
    const THREE = this.THREE;
    // Sculpted organic multi-lobe cloud puff (smooth cel-shaded billows instead of faceted polygon balls)
    const geo = new THREE.SphereGeometry(0.38, 12, 9);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const lobe = 1.0
        + 0.19 * Math.sin(x * 7.2 + y * 5.4)
        + 0.14 * Math.cos(z * 6.8 - y * 6.1)
        + 0.10 * Math.sin(x * 11.5 - z * 9.2);
      pos.setXYZ(i, x * lobe * 1.12, y * lobe * 0.86, z * lobe * 1.08);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this._createToonRamp(),
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    });
    this._dustMesh = new THREE.InstancedMesh(geo, mat, DUST_COUNT);
    this._dustMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._dustMesh.frustumCulled = false;
    this._dustMesh.castShadow = false;
    this._dustMesh.receiveShadow = false;

    this._dustParticles = new Array(DUST_COUNT);
    this._tmpMat.compose(this._tmpPos.set(0, -50, 0), this._tmpQuat.identity(), this._zeroScale);
    for (let i = 0; i < DUST_COUNT; i++) {
      this._dustParticles[i] = {
        active: false,
        age: 0,
        life: 0.7,
        x: 0, y: -50, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vr: 1,
        baseScale: 0.6,
        tint: 0,
      };
      this._dustMesh.setMatrixAt(i, this._tmpMat);
      this._dustMesh.setColorAt(i, this._tmpColor.setHex(this._palette.dustColor));
    }
    this._dustMesh.instanceMatrix.needsUpdate = true;
    if (this._dustMesh.instanceColor) this._dustMesh.instanceColor.needsUpdate = true;
    this.scene.add(this._dustMesh);
  }

  _initToonWater() {
    const THREE = this.THREE;
    // Smooth sculpted liquid teardrop profile via LatheGeometry (zero diamond/octahedron facets!)
    const pts = [];
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps; // 0 = rounded bottom, 1 = tapered tip
      const y = (t - 0.36) * 0.24;
      const r = Math.sin(Math.pow(t, 0.62) * Math.PI) * 0.088 * (1.0 - t * 0.25);
      pts.push(new THREE.Vector2(Math.max(0.001, r), y));
    }
    const geo = new THREE.LatheGeometry(pts, 12);
    geo.computeVertexNormals();
    const mat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      gradientMap: this._createToonRamp(),
      transparent: true,
      opacity: 0.88,
    });
    this._waterMesh = new THREE.InstancedMesh(geo, mat, WATER_COUNT);
    this._waterMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this._waterMesh.frustumCulled = false;
    this._waterMesh.castShadow = false;
    this._waterMesh.receiveShadow = false;

    this._waterParticles = new Array(WATER_COUNT);
    this._tmpMat.compose(this._tmpPos.set(0, -50, 0), this._tmpQuat.identity(), this._zeroScale);
    for (let i = 0; i < WATER_COUNT; i++) {
      this._waterParticles[i] = {
        active: false,
        age: 0,
        life: 0.55,
        x: 0, y: -50, z: 0,
        vx: 0, vy: 0, vz: 0,
        scale: 0.5,
      };
      this._waterMesh.setMatrixAt(i, this._tmpMat);
      this._waterMesh.setColorAt(i, this._tmpColor.setHex(this._palette.waterColor));
    }
    this._waterMesh.instanceMatrix.needsUpdate = true;
    if (this._waterMesh.instanceColor) this._waterMesh.instanceColor.needsUpdate = true;
    this.scene.add(this._waterMesh);
  }

  _initBackfireStarburst() {
    const THREE = this.THREE;
    this._backfireGroup = new THREE.Group();
    this._backfireGroup.visible = false;

    // 5-spike comic starburst built from elongated cones pointing backward (+Z local exhaust)
    const spikeGeo = new THREE.ConeGeometry(0.11, 0.62, 5);
    spikeGeo.rotateX(Math.PI * 0.5);
    spikeGeo.translate(0, 0, 0.31);

    this._backfireOuterMat = new THREE.MeshBasicMaterial({
      color: this._palette.backfireOuter,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this._backfireInnerMat = new THREE.MeshBasicMaterial({
      color: this._palette.backfireInner,
      transparent: true,
      opacity: 0.98,
      depthWrite: false,
    });

    const coreSpike = new THREE.Mesh(spikeGeo, this._backfireInnerMat);
    coreSpike.scale.set(0.68, 0.68, 0.78);
    this._backfireGroup.add(coreSpike);

    const outerSpike = new THREE.Mesh(spikeGeo, this._backfireOuterMat);
    outerSpike.scale.set(1.1, 1.1, 1.05);
    this._backfireGroup.add(outerSpike);

    // 4 radial comic flash fins around the burst
    const finGeo = new THREE.ConeGeometry(0.065, 0.34, 4);
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const fin = new THREE.Mesh(finGeo, this._backfireOuterMat);
      fin.position.set(Math.cos(ang) * 0.08, Math.sin(ang) * 0.08, 0.12);
      fin.rotation.z = ang - Math.PI * 0.5;
      fin.rotation.x = 0.38;
      this._backfireGroup.add(fin);
    }

    // Crisp comic ink outline halo behind burst
    const ringGeo = new THREE.RingGeometry(0.14, 0.2, 10);
    this._backfireInkMat = new THREE.MeshBasicMaterial({
      color: 0x1a1423,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, this._backfireInkMat);
    ring.position.z = 0.06;
    this._backfireGroup.add(ring);

    this.scene.add(this._backfireGroup);
  }

  _initSpeedLinesCanvas(canvasId) {
    this._canvas = null;
    this._ctx = null;
    this._speedLineIntensity = 0;
    if (this._v72Inited) {
      this._warpIntensity = 0;
      this._driftHoldSec = 0;
      this._prevBoosting = false;
      this._prevAirbornePopup = false;
      this._impactRing.active = false;
      for (let i = 0; i < this._popupPool.length; i++) this._popupPool[i].active = false;
      for (const k in this._popupCooldowns) this._popupCooldowns[k] = 0;
    }
    this._lineSeeds = new Array(SPEEDLINE_COUNT);
    for (let i = 0; i < SPEEDLINE_COUNT; i++) {
      const baseAngle = (i / SPEEDLINE_COUNT) * Math.PI * 2;
      this._lineSeeds[i] = {
        angle: baseAngle + (((i * 73) % 19) - 9) * 0.008,
        speed: 14 + (i % 7) * 3.1,
        phase: (i * 1.618) % 1,
        width: 1.6 + (i % 4) * 1.1,
        lenFrac: 0.14 + (i % 5) * 0.032,
        accent: i % 3 === 0,
      };
    }

    if (typeof document === 'undefined' || !document.getElementById) return;
    const el = document.getElementById(canvasId);
    if (!el || typeof el.getContext !== 'function') return;
    this._canvas = el;
    this._ctx = el.getContext('2d');
    this._resizeSpeedLines();
    if (typeof window !== 'undefined' && window.addEventListener) {
      this._onResize = () => this._resizeSpeedLines();
      window.addEventListener('resize', this._onResize, { passive: true });
    }
  }

  _ensureV72OverlayState() {
    if (this._v72Inited) return;
    this._v72Inited = true;
    this._qualityTier = 2;
    this._dpr = 1;
    this._warpIntensity = 0;
    this._warpGrad = null;
    this._driftHoldSec = 0;
    this._prevBoosting = false;
    this._prevAirbornePopup = false;
    this._impactRing = { active: false, age: 0, life: 0.24, strength: 0 };
    this._popupPool = new Array(4);
    for (let i = 0; i < 4; i++) {
      this._popupPool[i] = {
        active: false, text: '', fill: '#fde047', burst: '#ef4444',
        nx: 0.2, ny: 0.45, rot: 0, age: 0, life: 0.5, scale: 1,
      };
    }
    this._popupCooldowns = { crunch: 0, bang: 0, whoosh: 0, skrrt: 0, air: 0, thud: 0 };
    this._popupSlotIdx = 0;
    this._starSpikes = new Float32Array(20);
    for (let i = 0; i < 20; i++) {
      this._starSpikes[i] = (i % 2 === 0) ? (0.94 + ((i * 37) % 10) * 0.028) : (0.56 + ((i * 19) % 7) * 0.02);
    }
    this._bokehSpecs = [
      { t: -0.22, rFrac: 0.022, alpha: 0.20 },
      { t:  0.28, rFrac: 0.036, alpha: 0.16 },
      { t:  0.56, rFrac: 0.018, alpha: 0.22 },
      { t:  0.88, rFrac: 0.052, alpha: 0.12 },
      { t:  1.18, rFrac: 0.028, alpha: 0.15 },
    ];
  }

  setQualityTier(tier) {
    this._ensureV72OverlayState();
    this._qualityTier = Math.max(0, Math.min(2, tier | 0));
  }

  triggerImpactRing(strength = 1.0) {
    this._ensureV72OverlayState();
    this._impactRing.active = true;
    this._impactRing.age = 0;
    this._impactRing.life = 0.22 + Math.min(0.12, strength * 0.08);
    this._impactRing.strength = Math.max(0.3, Math.min(1.4, strength));
  }

  triggerComicPopup(key, text, fill, burst, life = 0.52, cooldown = 1.2, scale = 1.0) {
    this._ensureV72OverlayState();
    if (this._qualityTier === 0) return false;
    if ((this._popupCooldowns[key] || 0) > 0) return false;
    let slot = null;
    let oldestAge = -1;
    for (let i = 0; i < this._popupPool.length; i++) {
      const p = this._popupPool[i];
      if (!p.active) { slot = p; break; }
      if (p.age > oldestAge) { oldestAge = p.age; slot = p; }
    }
    if (!slot) return false;
    const s = this._popupSlotIdx++ & 3;
    slot.nx = (s === 0 || s === 2) ? 0.19 : 0.81;
    slot.ny = (s === 0 || s === 1) ? 0.44 : 0.60;
    slot.rot = ((s & 1) === 0 ? -0.14 : 0.14) + ((Math.random() - 0.5) * 0.08);
    slot.active = true;
    slot.text = text;
    slot.fill = fill;
    slot.burst = burst;
    slot.age = 0;
    slot.life = life;
    slot.scale = scale;
    this._popupCooldowns[key] = cooldown;
    return true;
  }

  _rebuildOverlayGradients(w, h) {
    if (!this._ctx) return;
    const cx = w * 0.5, cy = h * 0.5;
    const rMax = Math.hypot(cx, cy);
    const g = this._ctx.createRadialGradient(cx, cy, rMax * 0.48, cx, cy, rMax);
    g.addColorStop(0, 'rgba(24,18,16,0)');
    g.addColorStop(0.72, 'rgba(24,18,16,0.08)');
    g.addColorStop(1, 'rgba(24,18,16,0.62)');
    this._warpGrad = g;
  }

  _resizeSpeedLines() {
    this._ensureV72OverlayState();
    if (!this._canvas || typeof window === 'undefined') return;
    const isTouch = 'ontouchstart' in window;
    const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5);
    this._dpr = dpr;
    const w = Math.max(1, Math.floor((window.innerWidth || 1280) * dpr));
    const h = Math.max(1, Math.floor((window.innerHeight || 720) * dpr));
    if (this._canvas.width !== w || this._canvas.height !== h) {
      this._canvas.width = w;
      this._canvas.height = h;
      this._rebuildOverlayGradients(w, h);
    } else if (!this._warpGrad) {
      this._rebuildOverlayGradients(w, h);
    }
  }

  setMood(mood) {
    const key = MOOD_PALETTES[mood] ? mood : 'golden';
    this.mood = key;
    this._palette = MOOD_PALETTES[key];

    if (this._backfireOuterMat) this._backfireOuterMat.color.setHex(this._palette.backfireOuter);
    if (this._backfireInnerMat) this._backfireInnerMat.color.setHex(this._palette.backfireInner);

    // Refresh water droplet colors for active & pooled droplets
    if (this._waterMesh && this._waterMesh.instanceColor) {
      this._tmpColor.setHex(this._palette.waterColor);
      for (let i = 0; i < WATER_COUNT; i++) {
        this._waterMesh.setColorAt(i, this._tmpColor);
      }
      this._waterMesh.instanceColor.needsUpdate = true;
    }
    // Refresh dust puff colors for active & pooled puffs
    if (this._dustMesh && this._dustMesh.instanceColor) {
      const cA = new THREE.Color(this._palette.dustColor);
      const cB = new THREE.Color(this._palette.dustShadow);
      for (let i = 0; i < DUST_COUNT; i++) {
        const p = this._dustParticles[i];
        this._tmpColor.copy(cA).lerp(cB, p ? (p.tint || 0) : 0);
        this._dustMesh.setColorAt(i, this._tmpColor);
      }
      this._dustMesh.instanceColor.needsUpdate = true;
    }
  }

  _spawnDust(x, y, z, vx, vy, vz, scale) {
    const p = this._dustParticles[this._dustCursor];
    this._dustCursor = (this._dustCursor + 1) % DUST_COUNT;
    p.active = true;
    p.age = 0;
    p.life = 0.55 + Math.random() * 0.35;
    p.x = x + (Math.random() - 0.5) * 0.32;
    p.y = y + 0.22 + Math.random() * 0.14;
    p.z = z + (Math.random() - 0.5) * 0.32;
    p.vx = vx + (Math.random() - 0.5) * 1.4;
    p.vy = vy + 1.15 + Math.random() * 1.25;
    p.vz = vz + (Math.random() - 0.5) * 1.4;
    p.rx = Math.random() * Math.PI * 2;
    p.ry = Math.random() * Math.PI * 2;
    p.rz = Math.random() * Math.PI * 2;
    p.vr = (Math.random() - 0.5) * 3.8;
    p.baseScale = scale;
    p.tint = Math.random() > 0.38 ? 0 : 1;

    if (this._dustMesh.instanceColor) {
      this._tmpColor.setHex(p.tint === 0 ? this._palette.dustColor : this._palette.dustShadow);
      this._dustMesh.setColorAt(this._dustCursor === 0 ? DUST_COUNT - 1 : this._dustCursor - 1, this._tmpColor);
      this._dustMesh.instanceColor.needsUpdate = true;
    }
  }

  _spawnWaterDrop(x, y, z, spreadVx, spreadVz, speedFactor) {
    const p = this._waterParticles[this._waterCursor];
    this._waterCursor = (this._waterCursor + 1) % WATER_COUNT;
    p.active = true;
    p.age = 0;
    p.life = 0.38 + Math.random() * 0.26;
    p.x = x + (Math.random() - 0.5) * 0.35;
    p.y = y + 0.16;
    p.z = z + (Math.random() - 0.5) * 0.35;
    p.vx = spreadVx + (Math.random() - 0.5) * 4.5;
    p.vy = 3.2 + Math.random() * 3.4 * speedFactor;
    p.vz = spreadVz + (Math.random() - 0.5) * 4.5;
    p.scale = 0.65 + Math.random() * 0.75;
  }

  triggerBackfire(strength = 1.0) {
    this._backfireLife = this._backfireMaxLife * Math.max(0.7, Math.min(1.4, strength));
    this._backfireCooldown = 0.09;
  }

  update(dt, state = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const clampedDt = Math.min(dt, 0.05);
    this._time += clampedDt;
    if (this._backfireCooldown > 0) this._backfireCooldown = Math.max(0, this._backfireCooldown - clampedDt);

    const physics = state.physics || null;
    const rearWheels = state.rearWheelPositions || null;
    const exhaustPivot = state.exhaustPivot || null;

    const speedMs = physics ? Math.abs(physics.speedMs || 0) : 0;
    const speedKmh = speedMs * 3.6;
    const driftDeg = physics ? Math.abs(physics.driftAngleDeg || physics.signedSlipDeg || 0) : 0;
    const isAirborne = Boolean(physics && physics.isAirborne);
    const puddleIntensity = physics ? (physics.puddleSplashIntensity || 0) : 0;
    const turboBoost = physics ? (physics.turboBoost || 0) : 0;

    const tierScale = this._qualityTier === 0 ? 0.4 : (this._qualityTier === 1 ? 0.7 : 1.0);

    // 1) Emit cartoon billowing drift dust
    if (rearWheels && rearWheels.length >= 2 && !isAirborne && speedMs > 4.5) {
      const driftFactor = Math.max(0, Math.min(1, (driftDeg - 6) / 28));
      const accelFactor = state.input && state.input.throttle > 0.6 && speedMs < 24 ? 0.35 : 0;
      const emitRate = (driftFactor * 28 + accelFactor * 8) * (puddleIntensity > 0.14 ? 0.0 : 1.0) * tierScale;
      if (emitRate > 1) {
        this._dustEmitAccum += clampedDt * emitRate;
        while (this._dustEmitAccum >= 1) {
          this._dustEmitAccum -= 1;
          const wPos = rearWheels[this._dustCursor & 1];
          if (wPos && Number.isFinite(wPos.x)) {
            const puffScale = 0.44 + driftFactor * 0.52 + Math.random() * 0.22;
            this._spawnDust(wPos.x, wPos.y, wPos.z, 0, 0.35, 0, puffScale);
          }
        }
      }
    }

    // 2) Emit lively 3D puddle water droplets
    if (rearWheels && rearWheels.length >= 2 && !isAirborne && puddleIntensity > 0.08 && speedMs > 3.0) {
      const dropRate = (26 + puddleIntensity * 54) * tierScale;
      const speedFactor = Math.max(0.65, Math.min(1.65, speedMs / 22));
      this._waterEmitAccum += clampedDt * dropRate;
      while (this._waterEmitAccum >= 1) {
        this._waterEmitAccum -= 1;
        const side = (this._waterCursor & 1) === 0 ? -1 : 1;
        const wPos = rearWheels[this._waterCursor & 1];
        if (wPos && Number.isFinite(wPos.x)) {
          this._spawnWaterDrop(wPos.x, wPos.y, wPos.z, side * (2.8 + puddleIntensity * 3.2), 0, speedFactor);
        }
      }
    }

    // 3) Step Toon Dust InstancedMesh
    let dustDirty = false;
    for (let i = 0; i < DUST_COUNT; i++) {
      const p = this._dustParticles[i];
      if (!p.active) continue;
      p.age += clampedDt;
      if (p.age >= p.life) {
        p.active = false;
        this._tmpMat.compose(this._tmpPos.set(0, -50, 0), this._tmpQuat.identity(), this._zeroScale);
        this._dustMesh.setMatrixAt(i, this._tmpMat);
        dustDirty = true;
        continue;
      }
      const t = p.age / p.life;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;
      p.vx *= Math.pow(0.18, clampedDt);
      p.vz *= Math.pow(0.18, clampedDt);
      p.vy *= Math.pow(0.42, clampedDt);
      p.ry += p.vr * clampedDt;
      p.rx += p.vr * 0.6 * clampedDt;

      // Elastic cartoon pop-in then puffy swell then crisp pop-out
      const env = t < 0.18
        ? (t / 0.18) * 1.15
        : (t < 0.72 ? 1.15 + ((t - 0.18) / 0.54) * 0.55 : 1.7 * (1 - (t - 0.72) / 0.28));
      const s = Math.max(0.01, p.baseScale * env);
      this._tmpPos.set(p.x, p.y, p.z);
      this._tmpEuler.set(p.rx, p.ry, p.rz);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      this._tmpScale.set(s * 1.12, s * 0.88, s * 1.12);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._dustMesh.setMatrixAt(i, this._tmpMat);
      dustDirty = true;
    }
    if (dustDirty) this._dustMesh.instanceMatrix.needsUpdate = true;

    // 4) Step Toon Water Drops InstancedMesh
    let waterDirty = false;
    for (let i = 0; i < WATER_COUNT; i++) {
      const p = this._waterParticles[i];
      if (!p.active) continue;
      p.age += clampedDt;
      if (p.age >= p.life) {
        p.active = false;
        this._tmpMat.compose(this._tmpPos.set(0, -50, 0), this._tmpQuat.identity(), this._zeroScale);
        this._waterMesh.setMatrixAt(i, this._tmpMat);
        waterDirty = true;
        continue;
      }
      const t = p.age / p.life;
      p.vy -= 14.5 * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;

      const s = Math.max(0.01, p.scale * (1 - t * 0.75));
      this._tmpPos.set(p.x, p.y, p.z);
      // Tilt droplet along vertical velocity
      this._tmpEuler.set(Math.atan2(p.vy, 6) * 0.5, i * 0.9, Math.atan2(-p.vx, 6) * 0.4);
      this._tmpQuat.setFromEuler(this._tmpEuler);
      this._tmpScale.set(s, s * (1.1 + Math.min(0.6, Math.abs(p.vy) * 0.08)), s);
      this._tmpMat.compose(this._tmpPos, this._tmpQuat, this._tmpScale);
      this._waterMesh.setMatrixAt(i, this._tmpMat);
      waterDirty = true;
    }
    if (waterDirty) this._waterMesh.instanceMatrix.needsUpdate = true;

    this._ensureV72OverlayState();

    const isBoosting = Boolean(physics && physics.isBoosting);
    const alsPulse = physics ? (physics.alsPopPulse || 0) : 0;
    const backfireActive = (alsPulse > 0.25) || Boolean(physics && physics.backfireTimer > 0.04);
    if (backfireActive && this._backfireCooldown <= 0) {
      this._backfireLife = 0.14;
      this._backfireCooldown = 0.11;
    }
    if (this._backfireLife > 0) {
      this._backfireLife = Math.max(0, this._backfireLife - clampedDt);
      const tBf = this._backfireLife / 0.14;
      const pivot = exhaustPivot || state.carMesh?.userData?.exhaustPivot || null;
      const cam = state.camera || null;
      if (pivot && typeof pivot.getWorldPosition === 'function') {
        pivot.getWorldPosition(this._tmpPos);
      } else if (physics && physics.position) {
        const sy = Math.sin(physics.yaw || 0), cy = Math.cos(physics.yaw || 0);
        this._tmpPos.set(physics.position.x + sy * 2.02, physics.position.y + 0.30, physics.position.z + cy * 2.02);
      }
      this._backfireGroup.position.copy(this._tmpPos);
      if (cam && cam.position) this._backfireGroup.lookAt(cam.position);
      const sc = (0.45 + 0.85 * Math.sin(tBf * Math.PI)) * (isBoosting ? 1.25 : 0.95);
      this._backfireGroup.scale.set(sc, sc, sc);
      this._backfireGroup.visible = true;
    } else {
      this._backfireGroup.visible = false;
    }
    const impactEv = physics ? (physics.impactEvent || 0) : 0;
    const landingImpact = state?.landingImpact || 0;
    const absSlip = physics ? Math.abs(physics.signedSlipDeg || 0) : 0;

    if (impactEv >= 0.35) {
      this.triggerComicPopup('crunch', 'CRUNCH!', '#fde047', '#ef4444', 0.56, 0.90, 1.05);
    } else if (landingImpact >= 4.2) {
      this.triggerComicPopup('thud', 'CRUMP!', '#fde68a', '#ea580c', 0.50, 1.10, 1.0);
    } else if (alsPulse > 0.25 || (physics && physics.backfireTimer > 0.08)) {
      this.triggerComicPopup('bang', 'BANG!', '#ffedd5', '#ff5a1f', 0.40, 1.45, 0.92);
    }

    if (isBoosting && !this._prevBoosting) {
      this.triggerComicPopup('whoosh', 'WHOOSH!', '#cffafe', '#0ea5e9', 0.50, 1.65, 0.98);
    }
    this._prevBoosting = isBoosting;

    if (isAirborne && !this._prevAirbornePopup && ((physics?.velocity?.y ?? physics?.vel?.y) || 0) > 2.2) {
      this.triggerComicPopup('air', 'AIR!', '#e0f2fe', '#0284c7', 0.58, 1.85, 1.0);
    }
    this._prevAirbornePopup = isAirborne;

    if (!isAirborne && absSlip >= 19 && speedKmh > 48) {
      this._driftHoldSec += clampedDt;
      if (this._driftHoldSec >= 0.62) {
        this.triggerComicPopup('skrrt', 'SKRRT!', '#fef08a', '#f59e0b', 0.54, 2.50, 0.94);
        this._driftHoldSec = 0;
      }
    } else {
      this._driftHoldSec = Math.max(0, this._driftHoldSec - clampedDt * 2.0);
    }

    this._updateOverlay2D(clampedDt, speedKmh, turboBoost, isBoosting, isAirborne, alsPulse, state?.sun2d || null);
  }

  _updateOverlay2D(dt, speedKmh, turboBoost, isBoosting, isAirborne, alsPulse, sun2d) {
    if (!this._ctx || !this._canvas) return;
    this._ensureV72OverlayState();
    const ctx = this._ctx;
    const w = this._canvas.width;
    const h = this._canvas.height;
    const hasActiveOverlay = (sun2d && sun2d.visible && sun2d.intensity > 0.04 && this._qualityTier !== 0)
      || speedKmh > 65 || turboBoost > 0.25 || isBoosting || isAirborne || alsPulse > 0.05
      || this._speedLineIntensity > 0.025 || this._warpIntensity > 0.02
      || Boolean(this._impactRing && this._impactRing.active)
      || Boolean(this._popupPool && this._popupPool.some((p) => p.active));
    if (!hasActiveOverlay) {
      if (this._overlayDirty) {
        ctx.clearRect(0, 0, w, h);
        this._overlayDirty = false;
      }
      return;
    }
    this._overlayDirty = true;
    ctx.clearRect(0, 0, w, h);

    this._drawComicSunFlare(ctx, w, h, sun2d);
    this._drawSpeedLinesAndWarp(ctx, w, h, dt, speedKmh, turboBoost, isBoosting, isAirborne, alsPulse);
    this._drawImpactRing(ctx, w, h, dt);
    this._drawComicPopups(ctx, w, h, dt);
  }

  _drawComicSunFlare(ctx, w, h, sun2d) {
    if (!sun2d || !sun2d.visible || sun2d.intensity <= 0.04 || this._qualityTier === 0) return;
    const sx = (sun2d.x / 100) * w;
    const sy = (sun2d.y / 100) * h;
    if (sx < -w * 0.25 || sx > w * 1.25 || sy < -h * 0.25 || sy > h * 0.85) return;

    const cx = w * 0.5, cy = h * 0.5;
    const inten = Math.min(1, sun2d.intensity);
    const dx = cx - sx, dy = cy - sy;
    const minDim = Math.min(w, h);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const streakW = w * (0.28 + inten * 0.22);
    const streakH = Math.max(2, minDim * 0.0085 * (0.7 + inten * 0.5));
    ctx.fillStyle = this._palette.flareTint + (inten * 0.22).toFixed(3) + ')';
    ctx.fillRect(sx - streakW, sy - streakH * 0.5, streakW * 2, streakH);
    ctx.fillStyle = this._palette.flareCore + (inten * 0.32).toFixed(3) + ')';
    ctx.fillRect(sx - streakW * 0.45, sy - streakH * 0.28, streakW * 0.9, streakH * 0.56);

    const count = this._qualityTier >= 2 ? this._bokehSpecs.length : 3;
    for (let i = 0; i < count; i++) {
      const b = this._bokehSpecs[i];
      const bx = sx + dx * b.t;
      const by = sy + dy * b.t;
      const br = minDim * b.rFrac * (0.85 + inten * 0.35);
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const a = (s / 6) * Math.PI * 2 + Math.PI / 6;
        const px = bx + Math.cos(a) * br;
        const py = by + Math.sin(a) * br;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = this._palette.flareTint + (b.alpha * inten).toFixed(3) + ')';
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, 1.5 * this._dpr);
      ctx.strokeStyle = this._palette.flareCore + (b.alpha * inten * 1.1).toFixed(3) + ')';
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawSpeedLinesAndWarp(ctx, w, h, dt, speedKmh, turboBoost, isBoosting, isAirborne, alsPulse) {
    const speedNorm = Math.max(0, Math.min(1, (speedKmh - 108) / 88));
    const boostAdd = isBoosting ? 0.55 : (turboBoost > 0.25 ? 0.32 * Math.min(1, turboBoost) : 0);
    const airAdd = isAirborne && speedKmh > 60 ? 0.36 : 0;
    const target = Math.min(1, speedNorm + boostAdd + airAdd);
    this._speedLineIntensity += (target - this._speedLineIntensity) * Math.min(1, dt * 9.0);

    const warpTarget = Math.min(
      1,
      Math.max(0, (speedKmh - 142) / 70) * 0.55 +
        (isBoosting ? 0.65 : 0) +
        (alsPulse > 0.2 ? 0.42 * alsPulse : 0)
    );
    this._warpIntensity += (warpTarget - this._warpIntensity) * Math.min(1, dt * 11.0);

    if (this._speedLineIntensity < 0.025 && this._warpIntensity < 0.02) return;

    const cx = w * 0.5;
    const cy = h * 0.48;
    const maxR = Math.hypot(cx, cy) * 1.05;
    const clearScale = 1.04 - this._speedLineIntensity * 0.09;
    const clearR = Math.max(Math.min(w, h) * 0.36 * clearScale, maxR * 0.65);
    const lineLimit = this._qualityTier === 0 ? 18 : (this._qualityTier === 1 ? 28 : SPEEDLINE_COUNT);
    const drawInk = this._qualityTier >= 1;

    ctx.save();
    if (this._warpGrad && this._warpIntensity > 0.03) {
      ctx.globalAlpha = this._warpIntensity * 0.40;
      ctx.fillStyle = this._warpGrad;
      ctx.fillRect(0, 0, w, h);

      if (this._warpIntensity > 0.28 && this._qualityTier >= 1) {
        const pulse = 0.5 + 0.5 * Math.sin(this._time * 38);
        const cAlpha = (this._warpIntensity - 0.28) * (0.13 + 0.13 * pulse);
        const inset = 3 + pulse * 3;
        ctx.globalAlpha = 1;
        ctx.lineWidth = Math.max(2, this._dpr * 2.2);
        ctx.strokeStyle = this._palette.warpChromaA + cAlpha.toFixed(3) + ')';
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
        ctx.strokeStyle = this._palette.warpChromaB + cAlpha.toFixed(3) + ')';
        ctx.strokeRect(inset * 1.9, inset * 1.9, w - inset * 3.8, h - inset * 3.8);
      }
    }

    ctx.globalAlpha = 1;
    for (let i = 0; i < lineLimit; i++) {
      const seed = this._lineSeeds[i];
      const pulse = (this._time * seed.speed * (0.75 + this._speedLineIntensity * 0.55) + seed.phase) % 1;
      const alpha = this._speedLineIntensity * (0.28 + 0.55 * Math.sin(pulse * Math.PI));
      if (alpha < 0.045) continue;

      const ang = seed.angle + Math.sin(this._time * 6 + i) * 0.011;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);
      const perpX = -sinA;
      const perpY = cosA;
      const rInner = clearR + (1 - this._speedLineIntensity) * maxR * 0.08 + pulse * maxR * 0.09;
      if (rInner >= maxR) continue;

      const halfThick = seed.width * this._dpr * (0.85 + this._speedLineIntensity * 1.15);
      const ix = cx + cosA * rInner;
      const iy = cy + sinA * rInner;
      const ox = cx + cosA * maxR;
      const oy = cy + sinA * maxR;

      if (drawInk && (seed.accent || i % 2 === 0)) {
        const inkThick = halfThick + 1.4 * this._dpr;
        ctx.fillStyle = this._palette.speedLineInk + (alpha * 0.42).toFixed(3) + ')';
        ctx.beginPath();
        ctx.moveTo(ix, iy);
        ctx.lineTo(ox + perpX * inkThick, oy + perpY * inkThick);
        ctx.lineTo(ox - perpX * inkThick, oy - perpY * inkThick);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = (seed.accent ? this._palette.speedLineAccent : this._palette.speedLineMain) + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(ix, iy);
      ctx.lineTo(ox + perpX * halfThick, oy + perpY * halfThick);
      ctx.lineTo(ox - perpX * halfThick, oy - perpY * halfThick);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawImpactRing(ctx, w, h, dt) {
    const rState = this._impactRing;
    if (!rState || !rState.active) return;
    rState.age += dt;
    if (rState.age >= rState.life) { rState.active = false; return; }
    const t = rState.age / rState.life;
    const alpha = (1 - t) * Math.min(0.85, 0.45 + rState.strength * 0.35);
    const cx = w * 0.5, cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.48;
    const radius = maxR * (0.14 + t * 0.86);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(2, (10 - t * 8) * this._dpr * rState.strength);
    ctx.strokeStyle = '#181210';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = Math.max(1.5, (5.5 - t * 4.5) * this._dpr * rState.strength);
    ctx.strokeStyle = t < 0.35 ? '#fff8d6' : '#facc15';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawComicPopups(ctx, w, h, dt) {
    for (const k in this._popupCooldowns) {
      if (this._popupCooldowns[k] > 0) {
        this._popupCooldowns[k] = Math.max(0, this._popupCooldowns[k] - dt);
      }
    }
    const baseUnit = Math.max(24, Math.min(w, h) * 0.052);
    const drawDots = this._qualityTier >= 2;

    for (let i = 0; i < this._popupPool.length; i++) {
      const p = this._popupPool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) { p.active = false; continue; }

      const t = p.age / p.life;
      const popEnv = t < 0.18
        ? (0.35 + (t / 0.18) * 0.88)
        : (t < 0.72 ? (1.23 - (t - 0.18) * 0.25) : (1.095 * (1 - (t - 0.72) / 0.28)));
      const alpha = t < 0.76 ? 1 : (1 - (t - 0.76) / 0.24);
      const x = p.nx * w;
      const y = p.ny * h - t * baseUnit * 0.22;
      const sc = Math.max(0.05, popEnv * p.scale);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(p.rot);
      ctx.scale(sc, sc);

      const rx = baseUnit * 1.44;
      const ry = baseUnit * 0.84;
      ctx.beginPath();
      for (let v = 0; v < 20; v++) {
        const ang = (v / 20) * Math.PI * 2;
        const rad = this._starSpikes[v];
        const px = Math.cos(ang) * rx * rad;
        const py = Math.sin(ang) * ry * rad;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = p.burst;
      ctx.fill();
      ctx.lineWidth = Math.max(2.4, 3.2 * this._dpr);
      ctx.strokeStyle = '#181210';
      ctx.lineJoin = 'miter';
      ctx.stroke();

      if (drawDots) {
        ctx.fillStyle = 'rgba(24,18,16,0.22)';
        const rDot = Math.max(1.4, 1.9 * this._dpr);
        for (let gx = -2; gx <= 2; gx++) {
          ctx.beginPath();
          ctx.arc(gx * rx * 0.26, ry * 0.28 + (gx & 1) * rDot * 1.8, rDot, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const fontSize = Math.round(baseUnit * 0.60);
      ctx.font = `900 italic ${fontSize}px "Arial Black", "Impact", "Roboto Condensed", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = Math.max(2.8, 4.8 * this._dpr);
      ctx.strokeStyle = '#181210';
      ctx.strokeText(p.text, 0, 1);
      ctx.fillStyle = p.fill;
      ctx.fillText(p.text, 0, 1);
      ctx.restore();
    }
  }

  reset() {
    this._dustEmitAccum = 0;
    this._waterEmitAccum = 0;
    this._backfireLife = 0;
    this._backfireCooldown = 0;
    this._speedLineIntensity = 0;
    this._backfireGroup.visible = false;

    this._tmpMat.compose(this._tmpPos.set(0, -50, 0), this._tmpQuat.identity(), this._zeroScale);
    for (let i = 0; i < DUST_COUNT; i++) {
      this._dustParticles[i].active = false;
      this._dustMesh.setMatrixAt(i, this._tmpMat);
    }
    this._dustMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < WATER_COUNT; i++) {
      this._waterParticles[i].active = false;
      this._waterMesh.setMatrixAt(i, this._tmpMat);
    }
    this._waterMesh.instanceMatrix.needsUpdate = true;

    this._warpIntensity = 0;
    this._driftHoldSec = 0;
    this._prevBoosting = false;
    this._prevAirbornePopup = false;
    if (this._impactRing) {
      this._impactRing.active = false;
      this._impactRing.age = 0;
    }
    if (this._popupPool) {
      for (let i = 0; i < this._popupPool.length; i++) {
        this._popupPool[i].active = false;
        this._popupPool[i].age = 0;
      }
    }
    if (this._popupCooldowns) {
      for (const k in this._popupCooldowns) this._popupCooldowns[k] = 0;
    }
    if (this._ctx && this._canvas) {
      this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    }
  }

  dispose() {
    if (this._onResize && typeof window !== 'undefined' && window.removeEventListener) {
      window.removeEventListener('resize', this._onResize);
    }
    if (this._dustMesh) {
      this.scene.remove(this._dustMesh);
      this._dustMesh.geometry.dispose();
      this._dustMesh.material.dispose();
    }
    if (this._waterMesh) {
      this.scene.remove(this._waterMesh);
      this._waterMesh.geometry.dispose();
      this._waterMesh.material.dispose();
    }
    if (this._backfireGroup) {
      this.scene.remove(this._backfireGroup);
      const disposedGeos = new Set();
      this._backfireGroup.traverse((obj) => {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
      });
      if (this._backfireOuterMat) this._backfireOuterMat.dispose();
      if (this._backfireInnerMat) this._backfireInnerMat.dispose();
      if (this._backfireInkMat) this._backfireInkMat.dispose();
    }
    if (this._toonRamp) {
      this._toonRamp.dispose();
      this._toonRamp = null;
    }
    if (this._ctx && this._canvas) {
      this._ctx.clearRect(0, 0, this._canvas.width, this._canvas.height);
    }
    this._ctx = null;
    this._canvas = null;
  }
}

export default CartoonActionVFX;
