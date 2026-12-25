export class AdaptiveQualityController {
  constructor(renderer, options = {}) {
    this.renderer = renderer ?? null;
    this.isMobile =
      options.isMobile ?? (typeof window !== 'undefined' && 'ontouchstart' in window);

    const baseMaxDpr = options.maxDpr ?? (this.isMobile ? 1.25 : 1.75);
    this.baseMaxDpr = baseMaxDpr;
    this.maxDpr = baseMaxDpr;
    this.minDpr = options.minDpr ?? (this.isMobile ? 0.72 : 0.85);
    this.targetLowFps = options.targetLowFps ?? 44;
    this.targetHighFps = options.targetHighFps ?? 56;
    this.enabled = options.enabled !== false;

    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentDpr = Math.min(baseMaxDpr, deviceDpr);
    this.emaFps = 60;

    this.lowHoldSec = 0;
    this.highHoldSec = 0;
    this.cooldownSec = 0;
    this.badgeTimer = 0;

    this._applyPixelRatio(this.currentDpr);
  }

  _applyPixelRatio(dpr) {
    if (this.renderer && typeof this.renderer.setPixelRatio === 'function') {
      this.renderer.setPixelRatio(dpr);
    }
  }

  update(dt, fpsBadgeEl = null) {
    if (!Number.isFinite(dt) || dt <= 0.001 || dt > 0.25) {
      return { fps: Math.round(this.emaFps), dpr: this.currentDpr, adjusted: false };
    }

    const instFps = 1 / dt;
    this.emaFps += (instFps - this.emaFps) * Math.min(1, dt * 4.5);

    let adjusted = false;
    const canAdjust =
      this.enabled && this.renderer && typeof this.renderer.setPixelRatio === 'function';

    if (canAdjust) {
      if (this.cooldownSec > 0) {
        this.cooldownSec = Math.max(0, this.cooldownSec - dt);
      } else if (this.emaFps < this.targetLowFps) {
        this.lowHoldSec += dt;
        this.highHoldSec = 0;

        if (this.lowHoldSec >= 1.4 && this.currentDpr > this.minDpr + 0.01) {
          this.currentDpr = Math.max(this.minDpr, +(this.currentDpr - 0.12).toFixed(2));
          this._applyPixelRatio(this.currentDpr);
          this.cooldownSec = 1.6;
          this.lowHoldSec = 0;
          adjusted = true;
        }
      } else if (this.emaFps >= this.targetHighFps) {
        this.highHoldSec += dt;
        this.lowHoldSec = 0;

        if (this.highHoldSec >= 4.0 && this.currentDpr < this.maxDpr - 0.01) {
          this.currentDpr = Math.min(this.maxDpr, +(this.currentDpr + 0.08).toFixed(2));
          this._applyPixelRatio(this.currentDpr);
          this.cooldownSec = 2.5;
          this.highHoldSec = 0;
          adjusted = true;
        }
      } else {
        this.lowHoldSec = 0;
        this.highHoldSec = 0;
      }
    }

    this.badgeTimer += dt;
    if (this.badgeTimer >= 0.35) {
      this.badgeTimer = 0;
      if (fpsBadgeEl && 'textContent' in fpsBadgeEl) {
        fpsBadgeEl.textContent = `${Math.round(this.emaFps)} FPS · ${this.currentDpr.toFixed(2)}x`;
      }
    }

    return { fps: Math.round(this.emaFps), dpr: this.currentDpr, adjusted };
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    this.lowHoldSec = 0;
    this.highHoldSec = 0;
  }

  setMaxDpr(maxDpr) {
    if (!Number.isFinite(maxDpr) || maxDpr <= 0) return;
    this.maxDpr = Math.max(this.minDpr, +maxDpr.toFixed(2));
    if (this.currentDpr > this.maxDpr) {
      this.currentDpr = this.maxDpr;
      this._applyPixelRatio(this.currentDpr);
    }
  }

  reset() {
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentDpr = Math.min(this.maxDpr, deviceDpr);
    this.emaFps = 60;
    this.lowHoldSec = 0;
    this.highHoldSec = 0;
    this.cooldownSec = 0;
    this.badgeTimer = 0;
    this._applyPixelRatio(this.currentDpr);
  }
}
