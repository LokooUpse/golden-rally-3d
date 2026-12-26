export const VFX_QUALITY_TIERS = Object.freeze({
  low: Object.freeze({
    tier: 'low',
    tierIdx: 0,
    vfxScale: 0.48,
    rainScale: 0.50,
    worldMoteScale: 0.42,
    puddleScale: 0.50,
    godRayEnabled: false,
    ribbonScale: 0.60,
    screenDropScale: 0.45,
  }),
  medium: Object.freeze({
    tier: 'medium',
    tierIdx: 1,
    vfxScale: 0.78,
    rainScale: 0.78,
    worldMoteScale: 0.75,
    puddleScale: 0.80,
    godRayEnabled: true,
    ribbonScale: 0.85,
    screenDropScale: 0.75,
  }),
  high: Object.freeze({
    tier: 'high',
    tierIdx: 2,
    vfxScale: 1.0,
    rainScale: 1.0,
    worldMoteScale: 1.0,
    puddleScale: 1.0,
    godRayEnabled: true,
    ribbonScale: 1.0,
    screenDropScale: 1.0,
  }),
});

export class AdaptiveQualityController {
  constructor(renderer, options = {}) {
    this.renderer = renderer ?? null;
    this.isMobile =
      options.isMobile ??
      (typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)')?.matches ||
          ('ontouchstart' in window && window.innerWidth <= 1024)));

    const baseMaxDpr = options.maxDpr ?? (this.isMobile ? 1.25 : 1.85);
    this.baseMaxDpr = baseMaxDpr;
    this.maxDpr = baseMaxDpr;
    this.minDpr = options.minDpr ?? (this.isMobile ? 0.68 : 0.90);
    this.targetLowFps = options.targetLowFps ?? 44;
    this.targetHighFps = options.targetHighFps ?? 56;
    this.enabled = options.enabled !== false;

    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentDpr = Math.min(baseMaxDpr, deviceDpr);
    this.emaFps = 60;

    this.vfxTier = options.vfxTier ?? (this.isMobile ? 'medium' : 'high');
    this.vfxBudget = VFX_QUALITY_TIERS[this.vfxTier] || VFX_QUALITY_TIERS.high;
    this._manualTier = null;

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

  setVfxTier(tier) {
    if (tier && VFX_QUALITY_TIERS[tier]) {
      this._manualTier = tier;
      this.vfxTier = tier;
      this.vfxBudget = VFX_QUALITY_TIERS[tier];
    } else {
      this._manualTier = null;
    }
  }

  getVfxBudget() {
    return this.vfxBudget;
  }

  update(dt, fpsBadgeEl = null) {
    if (!Number.isFinite(dt) || dt <= 0.001 || dt > 0.25) {
      return {
        fps: Math.round(this.emaFps),
        dpr: this.currentDpr,
        adjusted: false,
        vfxTier: this.vfxTier,
        vfxScale: this.vfxBudget.vfxScale,
        vfxBudget: this.vfxBudget,
      };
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

        if (this.lowHoldSec >= 1.4) {
          let didChange = false;
          if (this.currentDpr > this.minDpr + 0.01) {
            this.currentDpr = Math.max(this.minDpr, +(this.currentDpr - 0.12).toFixed(2));
            this._applyPixelRatio(this.currentDpr);
            didChange = true;
          }
          if (!this._manualTier && (this.currentDpr <= this.minDpr + 0.08 || this.emaFps < 36)) {
            const nextTier = this.vfxTier === 'high' ? 'medium' : 'low';
            if (nextTier !== this.vfxTier) {
              this.vfxTier = nextTier;
              this.vfxBudget = VFX_QUALITY_TIERS[nextTier];
              didChange = true;
            }
          }
          if (didChange) {
            this.cooldownSec = 2.8;
            this.lowHoldSec = 0;
            adjusted = true;
          }
        }
      } else if (this.emaFps >= this.targetHighFps) {
        this.highHoldSec += dt;
        this.lowHoldSec = 0;

        if (this.highHoldSec >= 4.0) {
          const nativeDpr = (typeof window !== 'undefined' && window.devicePixelRatio) ? window.devicePixelRatio : 1;
          const effectiveMaxDpr = Math.min(this.maxDpr, nativeDpr);
          let didChange = false;
          if (this.currentDpr < effectiveMaxDpr - 0.01) {
            this.currentDpr = Math.min(effectiveMaxDpr, +(this.currentDpr + 0.08).toFixed(2));
            this._applyPixelRatio(this.currentDpr);
            didChange = true;
          }
          if (!this._manualTier && this.currentDpr >= effectiveMaxDpr - 0.12) {
            const maxAutoTier = this.isMobile ? 'medium' : 'high';
            const nextTier = this.vfxTier === 'low' ? 'medium' : maxAutoTier;
            if (nextTier !== this.vfxTier) {
              this.vfxTier = nextTier;
              this.vfxBudget = VFX_QUALITY_TIERS[nextTier];
              didChange = true;
            }
          }
          if (didChange) {
            this.cooldownSec = 2.8;
            this.highHoldSec = 0;
            adjusted = true;
          }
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
        fpsBadgeEl.textContent = `${Math.round(this.emaFps)} FPS · ${this.currentDpr.toFixed(2)}x · ${this.vfxTier.toUpperCase()}`;
      }
    }

    return {
      fps: Math.round(this.emaFps),
      dpr: this.currentDpr,
      adjusted,
      vfxTier: this.vfxTier,
      vfxScale: this.vfxBudget.vfxScale,
      vfxBudget: this.vfxBudget,
    };
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    this.lowHoldSec = 0;
    this.highHoldSec = 0;
  }

  setDprRange(minDpr, maxDpr) {
    if (!Number.isFinite(minDpr) || !Number.isFinite(maxDpr)) return;
    const lo = Math.max(0.45, Math.min(2.25, +minDpr.toFixed(2)));
    const hi = Math.max(lo, Math.min(2.25, +maxDpr.toFixed(2)));
    this.minDpr = lo;
    this.maxDpr = hi;
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const effMax = Math.min(this.maxDpr, deviceDpr);
    const clamped = Math.max(this.minDpr, Math.min(effMax, this.currentDpr));
    if (Math.abs(this.currentDpr - clamped) > 0.01) {
      this.currentDpr = +clamped.toFixed(2);
      this._applyPixelRatio(this.currentDpr);
    }
  }

  lockDpr(fixedDpr) {
    if (!Number.isFinite(fixedDpr) || fixedDpr <= 0) return;
    const val = Math.max(0.45, Math.min(2.25, +fixedDpr.toFixed(2)));
    this.currentDpr = val;
    this.maxDpr = val;
    this._applyPixelRatio(val);
  }

  setMaxDpr(maxDpr) {
    if (!Number.isFinite(maxDpr) || maxDpr <= 0) return;
    this.maxDpr = Math.max(this.minDpr, +maxDpr.toFixed(2));
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const targetDpr = Math.min(this.maxDpr, deviceDpr);
    if (Math.abs(this.currentDpr - targetDpr) > 0.01) {
      this.currentDpr = +targetDpr.toFixed(2);
      this._applyPixelRatio(this.currentDpr);
    }
  }

  reset() {
    const deviceDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    this.currentDpr = Math.min(this.maxDpr, deviceDpr);
    this.emaFps = 60;
    if (!this._manualTier) {
      this.vfxTier = this.isMobile ? 'medium' : 'high';
      this.vfxBudget = VFX_QUALITY_TIERS[this.vfxTier];
    }
    this.lowHoldSec = 0;
    this.highHoldSec = 0;
    this.cooldownSec = 0;
    this.badgeTimer = 0;
    this._applyPixelRatio(this.currentDpr);
  }
}
