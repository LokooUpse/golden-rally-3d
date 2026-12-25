/**
 * GOLDEN HARVEST RALLY 3D — WindshieldSplatter.js
 * Lightweight screen-space 2D canvas overlay for cockpit-mode mud & water splatters
 * with synchronized dual curved wiper sweeps that physically erase droplets in their arc.
 *
 * Designed for zero per-frame canvas resize thrashing and clean pause outside cockpit view.
 */

const MAX_DROPS = 28;
const WIPER_DURATION_SEC = 1.15;
const COVERAGE_WIPER_THRESHOLD = 6.2;

export class WindshieldSplatter {
  /**
   * @param {HTMLElement|null} [parentEl] DOM container to mount overlay canvas into.
   */
  constructor(parentEl = null) {
    this.parentEl = parentEl || (typeof document !== 'undefined' ? document.body : null);
    this.canvas = null;
    this.ctx = null;

    this.drops = [];
    this.maxDrops = MAX_DROPS;

    this._width = 0;
    this._height = 0;
    this._dpr = 1;
    this._visible = false;

    this._wiperActive = false;
    this._wiperPhase = 0;
    this._prevWiperNorm = 0;
    this._wiperCooldown = 0;

    this._spawnAccum = 0;
    this._lastSplash = 0;
    this._puddleExitTimer = -1;

    this._onResize = () => this._syncCanvasSize(true);

    if (typeof document !== 'undefined' && this.parentEl) {
      const canvas = document.createElement('canvas');
      canvas.id = 'vfx-windshield-splatter';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.position = 'fixed';
      canvas.style.inset = '0';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.pointerEvents = 'none';
      canvas.style.zIndex = '6';
      canvas.style.display = 'none';
      this.parentEl.appendChild(canvas);

      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this._syncCanvasSize(true);

      if (typeof window !== 'undefined') {
        window.addEventListener('resize', this._onResize, { passive: true });
      }
    }
  }

  /** @returns {boolean} True while the wipers are mid-sweep (sync with RallyCar80s 3D wipers). */
  getWiperActive() {
    return this._wiperActive;
  }

  /** @returns {number} Current sweep phase in [0, 1]. */
  getWiperPhase() {
    return this._wiperPhase;
  }

  /** Manually kick off a wiper sweep if one is not already active. */
  triggerWiper() {
    if (this._wiperActive) return false;
    this._wiperActive = true;
    this._wiperPhase = 0;
    this._prevWiperNorm = 0;
    this._puddleExitTimer = -1;
    return true;
  }

  /** Clear all drops and reset wiper state immediately. */
  clear() {
    this.drops.length = 0;
    this._wiperActive = false;
    this._wiperPhase = 0;
    this._prevWiperNorm = 0;
    this._wiperCooldown = 0;
    this._puddleExitTimer = -1;
    this._spawnAccum = 0;
    this._lastSplash = 0;
    if (this.ctx && this._width > 0 && this._height > 0) {
      this.ctx.clearRect(0, 0, this._width, this._height);
    }
  }

  /**
   * Update and render screen-space splatters for the current frame.
   * @param {number} dt Delta time in seconds.
   * @param {object} [opts]
   * @param {boolean} [opts.isCockpit=false] Overlay only renders when strictly true.
   * @param {number} [opts.puddleSplashIntensity=0] Normalized puddle splash intensity [0..1+].
   * @param {boolean} [opts.offRoad=false] Whether car is off-road (increases mud spray).
   * @param {number} [opts.mudSprayIntensity=0] Optional explicit mud spray intensity [0..1+].
   * @param {number} [opts.speedKmh=0] Vehicle speed in km/h for rain/water streak elongation.
   */
  update(dt, opts = {}) {
    const isCockpit = !!opts.isCockpit;
    if (!this.canvas || !this.ctx) return;

    if (!isCockpit) {
      if (this._visible) {
        this._visible = false;
        this.canvas.style.display = 'none';
        this.ctx.clearRect(0, 0, this._width, this._height);
      }
      return;
    }

    if (!this._visible) {
      this._visible = true;
      this.canvas.style.display = 'block';
      this._syncCanvasSize(false);
    }

    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    const splash = Math.max(0, Number(opts.puddleSplashIntensity) || 0);
    const speedKmh = Math.max(0, Number(opts.speedKmh) || 0);
    const offRoad = !!opts.offRoad;
    const explicitMud = Math.max(0, Number(opts.mudSprayIntensity) || 0);
    const mudSpray = Math.max(
      explicitMud,
      offRoad ? Math.min(1, Math.max(0, (speedKmh - 28) / 95)) : 0
    );

    if (this._wiperCooldown > 0) this._wiperCooldown = Math.max(0, this._wiperCooldown - safeDt);

    // 1. Spawn water & mud splatters when splashing through puddles or kicking up off-road mud
    const wantsWater = splash > 0.15;
    const wantsMud = mudSpray > 0.35;
    if ((wantsWater || wantsMud) && this.drops.length < this.maxDrops) {
      const rate = (wantsWater ? 14 * Math.min(1.6, splash) : 0) + (wantsMud ? 6.5 * mudSpray : 0);
      this._spawnAccum += rate * safeDt;
      while (this._spawnAccum >= 1 && this.drops.length < this.maxDrops) {
        this._spawnAccum -= 1;
        const type = wantsWater
          ? (Math.random() < (offRoad ? 0.28 : 0.14) ? 'mud' : 'water')
          : 'mud';
        this._spawnDrop(type, speedKmh, splash);
      }
    } else {
      this._spawnAccum = 0;
    }

    // 2. Detect puddle exit to auto-trigger a wiper sweep shortly after clearing water
    if (this._lastSplash > 0.25 && splash < 0.12 && this.drops.length > 0 && !this._wiperActive) {
      this._puddleExitTimer = 0.26;
    }
    this._lastSplash = splash;

    if (this._puddleExitTimer >= 0) {
      this._puddleExitTimer -= safeDt;
      if (this._puddleExitTimer <= 0) {
        this._puddleExitTimer = -1;
        if (this.drops.length > 0 && !this._wiperActive) {
          this.triggerWiper();
        }
      }
    }

    // 3. Auto-trigger wipers if accumulated splatter coverage exceeds threshold
    if (!this._wiperActive && this._wiperCooldown <= 0 && this.drops.length > 0) {
      let coverage = 0;
      for (let i = 0; i < this.drops.length; i++) {
        const d = this.drops[i];
        coverage += d.alpha * (d.type === 'mud' ? 0.85 : 0.55) * (0.65 + (d.r / 28) * 0.7);
      }
      if (coverage >= COVERAGE_WIPER_THRESHOLD || this.drops.length >= this.maxDrops - 2) {
        this.triggerWiper();
      }
    }

    // 4. Advance wipers & physically erase drops swept by the two curved arcs
    let wiperNorm = 0;
    if (this._wiperActive) {
      this._wiperPhase += safeDt / WIPER_DURATION_SEC;
      if (this._wiperPhase >= 1) {
        this._wiperPhase = 0;
        this._prevWiperNorm = 0;
        this._wiperActive = false;
        this._wiperCooldown = 0.85;
      } else {
        // Smooth out-and-back sweep: 0 -> 1 -> 0
        wiperNorm = Math.sin(this._wiperPhase * Math.PI);
        this._eraseDropsInWiperArc(this._prevWiperNorm, wiperNorm);
        this._prevWiperNorm = wiperNorm;
      }
    }

    // 5. Subtle gravity/airflow streak growth & natural water evaporation
    const speedFactor = Math.min(1.5, speedKmh / 120);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.type === 'water') {
        d.streakLen = Math.min(44, d.streakLen + (4 + 14 * speedFactor) * safeDt);
        d.y -= 0.018 * speedFactor * safeDt;
        d.alpha -= 0.045 * safeDt;
      } else {
        d.alpha -= 0.008 * safeDt;
      }
      if (d.alpha <= 0.03 || d.y < -0.05) {
        this.drops.splice(i, 1);
      }
    }

    // 6. Render overlay (only clears/draws when needed)
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this._width, this._height);

    if (this.drops.length > 0) {
      for (let i = 0; i < this.drops.length; i++) {
        this._drawDrop(ctx, this.drops[i]);
      }
    }
    if (this._wiperActive) {
      this._drawWipers(ctx, wiperNorm);
    }
  }

  _syncCanvasSize(force) {
    if (!this.canvas || !this.ctx || typeof window === 'undefined') return;
    const w = Math.max(1, Math.round(this.parentEl?.clientWidth || window.innerWidth || 360));
    const h = Math.max(1, Math.round(this.parentEl?.clientHeight || window.innerHeight || 640));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    if (!force && w === this._width && h === this._height && dpr === this._dpr) return;
    this._width = w;
    this._height = h;
    this._dpr = dpr;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _spawnDrop(type, speedKmh, splash) {
    const isMud = type === 'mud';
    // Bias splashes toward the lower/outer windshield where real spray hits first
    const x = 0.08 + Math.random() * 0.84;
    const yBias = Math.pow(Math.random(), 0.72);
    const y = 0.14 + yBias * 0.74;
    const scaleBoost = Math.min(1.4, 0.85 + splash * 0.4);
    const r = (isMud ? (9 + Math.random() * 19) : (6 + Math.random() * 14)) * scaleBoost;
    const streakLen = isMud
      ? (Math.random() * 8)
      : (4 + Math.random() * 14 + Math.min(12, speedKmh * 0.07));
    const alpha = isMud ? (0.62 + Math.random() * 0.28) : (0.42 + Math.random() * 0.34);

    this.drops.push({
      x,
      y,
      r,
      type,
      alpha,
      streakLen,
      seed: Math.random() * Math.PI * 2,
    });
  }

  _getWiperGeometry() {
    const w = this._width || 1;
    const h = this._height || 1;
    const bladeLen = Math.min(w * 0.48, h * 0.78);
    // Two pivots positioned along lower cowl
    return {
      bladeLen,
      pivots: [
        { px: w * 0.26, py: h * 1.04, startDeg: -14, endDeg: -112 },
        { px: w * 0.74, py: h * 1.04, startDeg: -14, endDeg: -112 },
      ],
    };
  }

  _eraseDropsInWiperArc(prevNorm, curNorm) {
    const w = this._width || 1;
    const h = this._height || 1;
    const { bladeLen, pivots } = this._getWiperGeometry();
    const minN = Math.min(prevNorm, curNorm) - 0.04;
    const maxN = Math.max(prevNorm, curNorm) + 0.04;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      const dx = d.x * w;
      const dy = d.y * h;
      let hit = false;

      for (let p = 0; p < pivots.length; p++) {
        const pv = pivots[p];
        const vx = dx - pv.px;
        const vy = dy - pv.py;
        const dist = Math.hypot(vx, vy);
        if (dist > bladeLen + d.r * 0.6 || dist < bladeLen * 0.14) continue;

        const angDeg = Math.atan2(vy, vx) * (180 / Math.PI);
        const span = pv.endDeg - pv.startDeg;
        const norm = (angDeg - pv.startDeg) / span;
        if (norm >= minN && norm <= maxN) {
          hit = true;
          break;
        }
      }

      if (hit) {
        this.drops.splice(i, 1);
      }
    }
  }

  _drawDrop(ctx, d) {
    const cx = d.x * this._width;
    const cy = d.y * this._height;
    const r = d.r;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));

    if (d.type === 'mud') {
      // Irregular earthy mud blotch with subtle darker rim
      ctx.fillStyle = '#5c3c22';
      ctx.beginPath();
      const lobes = 7;
      for (let i = 0; i <= lobes; i++) {
        const a = (i / lobes) * Math.PI * 2;
        const wobble = 0.78 + 0.34 * Math.sin(a * 3 + d.seed) * Math.cos(a * 2 - d.seed);
        const px = cx + Math.cos(a) * r * wobble;
        const py = cy + Math.sin(a) * r * wobble * 0.86;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(42, 24, 12, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Lighter wet grit speck inside blotch
      ctx.fillStyle = 'rgba(138, 96, 56, 0.42)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.2, cy - r * 0.16, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Translucent water droplet with airflow streak
      if (d.streakLen > 1) {
        const grad = ctx.createLinearGradient(cx, cy, cx, cy - d.streakLen);
        grad.addColorStop(0, 'rgba(215, 240, 255, 0.52)');
        grad.addColorStop(1, 'rgba(215, 240, 255, 0)');
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.5, r * 0.34);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - d.streakLen);
        ctx.stroke();
      }

      const dropGrad = ctx.createRadialGradient(
        cx - r * 0.28, cy - r * 0.28, r * 0.1,
        cx, cy, r
      );
      dropGrad.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      dropGrad.addColorStop(0.55, 'rgba(186, 224, 245, 0.28)');
      dropGrad.addColorStop(1, 'rgba(90, 128, 150, 0.38)');
      ctx.fillStyle = dropGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.88, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawWipers(ctx, wiperNorm) {
    const { bladeLen, pivots } = this._getWiperGeometry();
    ctx.save();

    for (let p = 0; p < pivots.length; p++) {
      const pv = pivots[p];
      const angRad = (pv.startDeg + (pv.endDeg - pv.startDeg) * wiperNorm) * (Math.PI / 180);
      const tx = pv.px + Math.cos(angRad) * bladeLen;
      const ty = pv.py + Math.sin(angRad) * bladeLen;

      // Subtle motion-sweep arc trail
      ctx.strokeStyle = 'rgba(235, 248, 255, 0.16)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(pv.px, pv.py, bladeLen * 0.62, angRad - 0.08, angRad + 0.08);
      ctx.stroke();

      // Rubber wiper blade arm
      ctx.strokeStyle = 'rgba(22, 22, 24, 0.82)';
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pv.px + Math.cos(angRad) * (bladeLen * 0.16), pv.py + Math.sin(angRad) * (bladeLen * 0.16));
      ctx.lineTo(tx, ty);
      ctx.stroke();

      // Thin metallic spine highlight
      ctx.strokeStyle = 'rgba(180, 190, 200, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pv.px + Math.cos(angRad) * (bladeLen * 0.24), pv.py + Math.sin(angRad) * (bladeLen * 0.24));
      ctx.lineTo(pv.px + Math.cos(angRad) * (bladeLen * 0.94), pv.py + Math.sin(angRad) * (bladeLen * 0.94));
      ctx.stroke();
    }

    ctx.restore();
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
    }
    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.ctx = null;
    this.drops.length = 0;
  }
}
