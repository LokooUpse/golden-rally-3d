/**
 * GOLDEN HARVEST RALLY 3D — RallyInputController.js (v3)
 * Unified Desktop Keyboard + Fluid Mobile Multi-Touch + Analog Gamepad API (Xbox/PS/Wheel).
 * Features progressive speed-aware keyboard/pedal ramps, jitter-filtered analog touch steering,
 * multi-touch pointer-ID safety, and clean background resetInputs().
 */

const PREVENT_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class RallyInputController {
  constructor() {
    this.keys = new Set();
    this.touchState = {
      left: false,
      right: false,
      steerAnalog: 0,
      steerActive: false,
      gas: false,
      brake: false,
      handbrake: false,
      nitro: false,
    };
    this._steerZonePointerId = null;
    this._steerZoneEl = null;
    this._steerLeftEl = null;
    this._steerRightEl = null;
    this._holdButtonEls = [];

    this.analogSteer = true;
    this.autoGas = false;

    // Progressive smoothed outputs (frame-rate independent)
    this._keySteerSmooth = 0;
    this._touchSteerSmooth = 0;
    this._throttleSmooth = 0;
    this._brakeSmooth = 0;

    this._onKeyDown = (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target && e.target.isContentEditable)) return;
      if (PREVENT_KEYS.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      if (e.code === 'KeyC' && this.onCameraToggle) this.onCameraToggle();
      if (e.code === 'KeyR' && this.onResetTrack) this.onResetTrack();
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onBlur = () => {
      this.resetInputs();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown, { passive: false });
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
    }

    this.state = {
      steer: 0,
      throttle: 0,
      brake: 0,
      handbrake: false,
      nitro: false,
    };
  }

  resetInputs() {
    this.keys.clear();
    this.touchState.left = false;
    this.touchState.right = false;
    this.touchState.steerAnalog = 0;
    this.touchState.steerActive = false;
    this.touchState.gas = false;
    this.touchState.brake = false;
    this.touchState.handbrake = false;
    this.touchState.nitro = false;
    this._steerZonePointerId = null;
    this._keySteerSmooth = 0;
    this._touchSteerSmooth = 0;
    this._throttleSmooth = 0;
    this._brakeSmooth = 0;
    if (this._steerLeftEl) this._steerLeftEl.classList.remove('pressed');
    if (this._steerRightEl) this._steerRightEl.classList.remove('pressed');
    for (let i = 0; i < this._holdButtonEls.length; i++) {
      const el = this._holdButtonEls[i];
      if (el) el.classList.remove('pressed');
    }
    if (this._holdResetFns) {
      for (let i = 0; i < this._holdResetFns.length; i++) {
        this._holdResetFns[i]();
      }
    }
    this.state.steer = 0;
    this.state.throttle = 0;
    this.state.brake = 0;
    this.state.handbrake = false;
    this.state.nitro = false;
  }

  // Fluid dual-button steering zone: slide thumb freely between Left and Right without lifting!
  bindSteerZone(containerEl, leftEl, rightEl) {
    if (!containerEl || !leftEl || !rightEl) return;
    this._steerZoneEl = containerEl;
    this._steerLeftEl = leftEl;
    this._steerRightEl = rightEl;

    const applyFromX = (clientX) => {
      const rect = containerEl.getBoundingClientRect();
      const halfW = Math.max(1, rect.width * 0.5);
      const midX = rect.left + halfW;
      // 7% center deadzone + smooth progressive ^1.45 curve for fine straight-line control
      const scale = this.analogSteer ? 0.90 : 0.42;
      const rawNorm = Math.max(-1, Math.min(1, (clientX - midX) / (halfW * scale)));
      const absN = Math.abs(rawNorm);
      const dz = 0.07;
      const lin = absN <= dz ? 0 : Math.min(1, (absN - dz) / (1 - dz));
      const shaped = lin === 0 ? 0 : Math.sign(rawNorm) * (this.analogSteer ? Math.pow(lin, 1.45) : lin);
      this.touchState.steerAnalog = shaped;
      this.touchState.steerActive = true;
      this.touchState.left = shaped < -0.05;
      this.touchState.right = shaped > 0.05;
      leftEl.classList.toggle('pressed', shaped < -0.05);
      rightEl.classList.toggle('pressed', shaped > 0.05);
    };
    const clearSteer = () => {
      this._steerZonePointerId = null;
      this.touchState.steerAnalog = 0;
      this.touchState.steerActive = false;
      this.touchState.left = false;
      this.touchState.right = false;
      leftEl.classList.remove('pressed');
      rightEl.classList.remove('pressed');
    };
    containerEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // Ignore secondary accidental touches while a primary steering thumb is active
      if (this._steerZonePointerId !== null && this._steerZonePointerId !== e.pointerId) return;
      this._steerZonePointerId = e.pointerId;
      if (containerEl.setPointerCapture) {
        try { containerEl.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
      applyFromX(e.clientX);
    });
    containerEl.addEventListener('pointermove', (e) => {
      if (this._steerZonePointerId !== e.pointerId) return;
      e.preventDefault();
      applyFromX(e.clientX);
    });
    const end = (e) => {
      if (this._steerZonePointerId !== e.pointerId) return;
      e.preventDefault();
      clearSteer();
    };
    containerEl.addEventListener('pointerup', end);
    containerEl.addEventListener('pointercancel', end);
    containerEl.addEventListener('lostpointercapture', clearSteer);
  }

  bindHoldButton(el, actionKey) {
    if (!el) return;
    this._holdButtonEls.push(el);
    if (!this._holdResetFns) this._holdResetFns = [];
    let activePointerId = null;
    const setActive = (on) => {
      this.touchState[actionKey] = on;
      el.classList.toggle('pressed', on);
    };
    this._holdResetFns.push(() => {
      activePointerId = null;
      setActive(false);
    });
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (activePointerId !== null && activePointerId !== e.pointerId) return;
      activePointerId = e.pointerId;
      if (el.setPointerCapture) {
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(10); } catch (_) {} }
      setActive(true);
    });
    const release = (e) => {
      if (activePointerId !== null && e.pointerId !== undefined && activePointerId !== e.pointerId) return;
      e.preventDefault();
      activePointerId = null;
      setActive(false);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', () => {
      activePointerId = null;
      setActive(false);
    });
  }

  _pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    let pads;
    try { pads = navigator.getGamepads(); } catch (_) { return null; }
    if (!pads) return null;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      const rawX = gp.axes[0] || 0;
      const absX = Math.abs(rawX);
      const steer = absX > 0.08 ? Math.sign(rawX) * Math.pow((absX - 0.08) / 0.92, 1.35) : 0;
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
      const lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      const hb = !!(gp.buttons[0]?.pressed || gp.buttons[1]?.pressed || gp.buttons[4]?.pressed);
      const ni = !!(gp.buttons[2]?.pressed || gp.buttons[5]?.pressed);
      return { steer, throttle: rt, brake: lt, handbrake: hb, nitro: ni };
    }
    return null;
  }

  poll(dtSec = 1 / 60, speedKmh = 0) {
    const dt = Math.min(0.05, Math.max(0.001, Number.isFinite(dtSec) ? dtSec : 1 / 60));
    const spdNorm = Math.min(1, Math.max(0, (Number(speedKmh) || 0) / 140));
    const k = this.keys;
    const t = this.touchState;

    const keyLeft = k.has('KeyA') || k.has('ArrowLeft');
    const keyRight = k.has('KeyD') || k.has('ArrowRight');
    const gas = k.has('KeyW') || k.has('ArrowUp') || t.gas;
    const brake = k.has('KeyS') || k.has('ArrowDown') || t.brake;
    const handbrake = k.has('Space') || t.handbrake;
    const nitro = k.has('ShiftLeft') || k.has('ShiftRight') || t.nitro;

    // 1. Progressive speed-sensitive keyboard steering ramp (eliminates binary 0 -> +-1 snap!)
    const rawKeySteer = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0);
    if (rawKeySteer !== 0) {
      const opposing = Math.sign(rawKeySteer) !== Math.sign(this._keySteerSmooth) && Math.abs(this._keySteerSmooth) > 0.02;
      const keyRate = opposing ? 10.5 : (5.8 - 2.1 * spdNorm); // 5.8/s slow -> 3.7/s fast
      const step = keyRate * dt;
      const diff = rawKeySteer - this._keySteerSmooth;
      this._keySteerSmooth += Math.max(-step, Math.min(step, diff));
    } else {
      const returnRate = 7.8 * dt;
      if (Math.abs(this._keySteerSmooth) <= returnRate) this._keySteerSmooth = 0;
      else this._keySteerSmooth -= Math.sign(this._keySteerSmooth) * returnRate;
    }

    // 2. Exponential low-pass filter on touch analog steering (eliminates micro-jitter from thumb tremor)
    const touchTarget = t.steerActive ? t.steerAnalog : 0;
    const touchTau = t.steerActive ? 18.0 : 14.0;
    this._touchSteerSmooth += (touchTarget - this._touchSteerSmooth) * (1 - Math.exp(-touchTau * dt));
    if (!t.steerActive && Math.abs(this._touchSteerSmooth) < 0.004) this._touchSteerSmooth = 0;

    // 3. Progressive pedal ramps for digital gas/brake
    const rawThrottle = (gas || (this.autoGas && !brake)) ? 1 : 0;
    const thRate = rawThrottle > this._throttleSmooth ? 7.5 : 11.0;
    this._throttleSmooth += Math.max(-thRate * dt, Math.min(thRate * dt, rawThrottle - this._throttleSmooth));

    const rawBrake = brake ? 1 : 0;
    const brRate = rawBrake > this._brakeSmooth ? 8.5 : 12.0;
    this._brakeSmooth += Math.max(-brRate * dt, Math.min(brRate * dt, rawBrake - this._brakeSmooth));

    let steer = Math.abs(this._keySteerSmooth) >= Math.abs(this._touchSteerSmooth)
      ? this._keySteerSmooth
      : this._touchSteerSmooth;
    let throttle = this._throttleSmooth;
    let brakeVal = this._brakeSmooth;
    let hbVal = handbrake;
    let nitroVal = nitro;

    const gp = this._pollGamepad();
    if (gp) {
      if (Math.abs(gp.steer) > Math.abs(steer)) steer = gp.steer;
      throttle = Math.max(throttle, gp.throttle);
      brakeVal = Math.max(brakeVal, gp.brake);
      hbVal = hbVal || gp.handbrake;
      nitroVal = nitroVal || gp.nitro;
    }

    this.state.steer = steer;
    this.state.throttle = throttle;
    this.state.brake = brakeVal;
    this.state.handbrake = hbVal;
    this.state.nitro = nitroVal;
    return this.state;
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
    }
  }
}
