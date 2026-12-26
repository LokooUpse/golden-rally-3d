/**
 * GOLDEN HARVEST RALLY 3D — WindshieldSplatter.js (v7.2)
 * Zero-allocation screen-space 2D canvas overlay for:
 *  - Cockpit mode: full mud & water windshield splatters + curved wiper sweeps
 *  - Chase/Hood mode: subtle outer-edge camera-lens mud specks & auto-clearing water streaks
 */

const MAX_DROPS = 28;
const WIPER_DURATION_SEC = 1.15;
const COVERAGE_WIPER_THRESHOLD = 6.2;

export class WindshieldSplatter {
  constructor(parentEl = null) {
    this.parentEl = parentEl || (typeof document !== 'undefined' ? document.body : null);
    this.canvas = null;
    this.ctx = null;

    this.maxDrops = MAX_DROPS;
    this.drops = new Array(MAX_DROPS);
    for (let i = 0; i < MAX_DROPS; i++) {
      this.drops[i] = {
        active: false, x: 0, y: 0, r: 8, type: 'water',
        alpha: 0, streakLen: 0, seed: i * 1.37, lensOnly: false,
      };
    }
    this._dropCursor = 0;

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

  _syncCanvasSize(force = false) {
    if (!this.canvas || typeof window === 'undefined') return;
    const isTouch = 'ontouchstart' in window;
    const dpr = Math.min(window.devicePixelRatio || 1, isTouch ? 1.25 : 1.5);
    const cssW = Math.max(1, window.innerWidth || 1280);
    const cssH = Math.max(1, window.innerHeight || 720);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);

    if (force || targetW !== this._width || targetH !== this._height || dpr !== this._dpr) {
      this._width = targetW;
      this._height = targetH;
      this._dpr = dpr;
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  _setVisible(show) {
    if (this._visible === show) return;
    this._visible = show;
    if (this.canvas) this.canvas.style.display = show ? 'block' : 'none';
  }

  triggerWiper() {
    if (!this._wiperActive) {
      this._wiperActive = true;
      this._wiperPhase = 0;
      this._prevWiperNorm = 0;
    }
  }

  clear() {
    for (let i = 0; i < MAX_DROPS; i++) this.drops[i].active = false;
    this._wiperActive = false;
    this._wiperPhase = 0;
    this._prevWiperNorm = 0;
    this._wiperCooldown = 0;
    this._spawnAccum = 0;
    this._lastSplash = 0;
    this._puddleExitTimer = -1;
    if (this.ctx) this.ctx.clearRect(0, 0, this._width, this._height);
    this._setVisible(false);
  }

  update(dt, opts = {}) {
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    const isCockpit = Boolean(opts.isCockpit);
    const camMode = opts.cameraMode || (isCockpit ? 'cockpit' : 'chase');
    const qualityTier = opts.qualityTier !== undefined ? (opts.qualityTier | 0) : 2;

    // Restrict 2D glass droplets strictly to Cockpit mode — never paste grey circles onto the sky in Chase/Hood/Heli!
    if (!isCockpit) {
      this.clear();
      this._setVisible(false);
      return;
    }

    const splash = Math.max(0, Math.min(1, Number(opts.puddleSplashIntensity) || 0));
    const offRoad = Boolean(opts.offRoad);
    const speedKmh = Math.max(0, Number(opts.speedKmh) || 0);
    const speedNorm = Math.min(1.5, speedKmh / 90);

    const lensScale = isCockpit ? 1.0 : (qualityTier >= 2 ? 0.52 : 0.34);
    let rate = 0;
    let mudBias = 0.25;
    if (splash > 0.08 && speedKmh > 14) {
      rate += (7.5 + splash * 16.0) * (0.55 + speedNorm * 0.6) * lensScale;
      mudBias = offRoad ? 0.45 : 0.22;
    } else if (offRoad && speedKmh > 38) {
      rate += (2.0 + speedNorm * 3.8) * lensScale;
      mudBias = 0.78;
    }

    if (rate > 0) {
      this._spawnAccum += rate * safeDt;
      const cap = isCockpit ? MAX_DROPS : (qualityTier >= 2 ? 14 : 10);
      while (this._spawnAccum >= 1) {
        this._spawnAccum -= 1;
        this._spawnDrop(Math.random() < mudBias ? 'mud' : 'water', !isCockpit, cap);
      }
    }

    if (isCockpit) {
      if (this._wiperCooldown > 0) this._wiperCooldown = Math.max(0, this._wiperCooldown - safeDt);
      if (this._lastSplash > 0.25 && splash <= 0.08) {
        this._puddleExitTimer = 0.45;
      }
      this._lastSplash = splash;
      if (this._puddleExitTimer >= 0) {
        this._puddleExitTimer -= safeDt;
        if (this._puddleExitTimer < 0 && this._wiperCooldown <= 0) {
          this.triggerWiper();
          this._wiperCooldown = 2.0;
        }
      }
    } else {
      this._wiperActive = false;
      this._puddleExitTimer = -1;
      this._lastSplash = splash;
    }

    let activeCount = 0;
    let coverage = 0;
    for (let i = 0; i < MAX_DROPS; i++) {
      const d = this.drops[i];
      if (!d.active) continue;
      if (!isCockpit && !d.lensOnly) {
        d.alpha -= safeDt * 1.4;
      } else if (d.type === 'water') {
        const grav = d.lensOnly ? 0.095 : (0.045 + speedNorm * 0.04);
        d.y += grav * safeDt;
        d.streakLen = Math.min(d.lensOnly ? 32 : 44, d.streakLen + (d.lensOnly ? 28 : 16) * safeDt);
        d.alpha -= (d.lensOnly ? 0.36 : 0.095) * safeDt;
      } else {
        d.y += (d.lensOnly ? 0.014 : 0.004) * safeDt;
        d.alpha -= (d.lensOnly ? 0.20 : 0.032) * safeDt;
      }
      if (d.alpha <= 0.02 || d.y > 1.08) {
        d.active = false;
        continue;
      }
      activeCount++;
      coverage += (d.r / 12) * d.alpha;
    }

    if (isCockpit && !this._wiperActive && this._wiperCooldown <= 0 && coverage >= COVERAGE_WIPER_THRESHOLD) {
      this.triggerWiper();
      this._wiperCooldown = 2.4;
    }

    let wiperNorm = 0;
    if (isCockpit && this._wiperActive) {
      this._wiperPhase += safeDt / WIPER_DURATION_SEC;
      if (this._wiperPhase >= 1) {
        this._wiperActive = false;
        this._wiperPhase = 0;
        this._prevWiperNorm = 0;
      } else {
        const p = this._wiperPhase;
        wiperNorm = p < 0.5 ? (p * 2) : ((1 - p) * 2);
        this._eraseDropsInWiperArc(this._prevWiperNorm, wiperNorm);
        this._prevWiperNorm = wiperNorm;
      }
    }

    if (activeCount === 0 && !this._wiperActive) {
      if (this._visible && this.ctx) this.ctx.clearRect(0, 0, this._width, this._height);
      this._setVisible(false);
      return;
    }

    this._setVisible(true);
    this._render(isCockpit, wiperNorm);
  }

  _spawnDrop(type, lensOnly, cap) {
    let active = 0;
    let slot = null;
    for (let i = 0; i < MAX_DROPS; i++) {
      if (this.drops[i].active) active++;
      else if (!slot) slot = this.drops[i];
    }
    if (active >= cap || !slot) {
      let recycled = null;
      for (let k = 0; k < MAX_DROPS; k++) {
        const idx = (this._dropCursor + k) % MAX_DROPS;
        if (this.drops[idx].active) {
          recycled = this.drops[idx];
          this._dropCursor = (idx + 1) % MAX_DROPS;
          break;
        }
      }
      slot = recycled || this.drops[this._dropCursor];
      if (!recycled) this._dropCursor = (this._dropCursor + 1) % MAX_DROPS;
    }
    slot.active = true;
    slot.type = type;
    slot.lensOnly = lensOnly;
    if (lensOnly) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.39 + Math.random() * 0.13;
      slot.x = Math.max(0.03, Math.min(0.97, 0.5 + Math.cos(ang) * rad));
      slot.y = Math.max(0.08, Math.min(0.92, 0.5 + Math.sin(ang) * rad));
      slot.r = type === 'mud' ? (5.5 + Math.random() * 6.5) : (4.5 + Math.random() * 5.0);
      slot.alpha = type === 'mud' ? (0.55 + Math.random() * 0.25) : (0.52 + Math.random() * 0.26);
    } else {
      // Keep driver's central road sightline clean; bias splatters to edges & lower corners
      let sx = 0.06 + Math.random() * 0.88;
      let sy = 0.12 + Math.random() * 0.72;
      if (sx > 0.26 && sx < 0.74 && sy > 0.20 && sy < 0.62) {
        sx = sx < 0.5 ? (0.06 + Math.random() * 0.20) : (0.74 + Math.random() * 0.20);
      }
      slot.x = sx;
      slot.y = sy;
      slot.r = type === 'mud' ? (4.0 + Math.random() * 4.5) : (3.0 + Math.random() * 3.5);
      slot.alpha = type === 'mud' ? (0.45 + Math.random() * 0.22) : (0.42 + Math.random() * 0.20);
    }
    slot.streakLen = 0;
    slot.seed = Math.random() * Math.PI * 2;
  }

  _eraseDropsInWiperArc(prevNorm, currNorm) {
    const w = this._width || 1280;
    const h = this._height || 720;
    const lo = Math.min(prevNorm, currNorm) - 0.06;
    const hi = Math.max(prevNorm, currNorm) + 0.06;
    const pivots = [w * 0.29, w * 0.71];
    const py = h * 1.04;
    const armR = Math.min(w, h) * 0.58;
    const minR = armR * 0.14;
    for (let i = 0; i < MAX_DROPS; i++) {
      const d = this.drops[i];
      if (!d.active) continue;
      const px = d.x * w;
      const dy = py - d.y * h;
      for (let p = 0; p < 2; p++) {
        const dx = px - pivots[p];
        const dist = Math.hypot(dx, dy);
        if (dist > armR || dist < minR) continue;
        const ang = Math.atan2(dy, dx);
        const norm = (ang - 0.32) / (Math.PI - 0.64);
        if (norm >= lo && norm <= hi) {
          d.active = false;
          break;
        }
      }
    }
  }

  _render(isCockpit, wiperNorm) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const w = this._width;
    const h = this._height;
    ctx.clearRect(0, 0, w, h);

    for (let i = 0; i < MAX_DROPS; i++) {
      const d = this.drops[i];
      if (!d.active) continue;
      const cx = d.x * w;
      const cy = d.y * h;
      const r = d.r * this._dpr;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, d.alpha));
      if (d.type === 'mud') {
        ctx.fillStyle = '#4e331e';
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 1.15, r * 0.88, d.seed, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, 1.5 * this._dpr);
        ctx.strokeStyle = 'rgba(24, 18, 16, 0.65)';
        ctx.stroke();
        ctx.fillStyle = '#7c5331';
        ctx.beginPath();
        ctx.arc(cx - r * 0.22, cy - r * 0.18, r * 0.42, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (d.streakLen > 1) {
          ctx.strokeStyle = 'rgba(215, 240, 255, 0.40)';
          ctx.lineWidth = Math.max(1.5, r * 0.28);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx, cy - d.streakLen * this._dpr);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(186, 228, 250, 0.42)';
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.85, r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(24, 18, 16, 0.28)';
        ctx.lineWidth = Math.max(1, 1.2 * this._dpr);
        ctx.stroke();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
        ctx.beginPath();
        ctx.arc(cx - r * 0.26, cy - r * 0.28, Math.max(1.2, r * 0.28), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (isCockpit && this._wiperActive) {
      const ang = 0.32 + wiperNorm * (Math.PI - 0.64);
      const armLen = Math.min(w, h) * 0.56;
      const pivots = [w * 0.29, w * 0.71];
      const py = h * 1.04;
      ctx.save();
      ctx.strokeStyle = '#181210';
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i++) {
        const px = pivots[i];
        const tx = px + Math.cos(ang) * armLen;
        const ty = py - Math.sin(ang) * armLen;
        ctx.lineWidth = Math.max(5, 7 * this._dpr);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
      ctx.restore();
    }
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
  }
}
