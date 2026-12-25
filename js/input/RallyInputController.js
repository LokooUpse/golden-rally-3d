/**
 * NEON RALLY 3D — RallyInputController.js (v2)
 * Unified Desktop Keyboard + Fluid Mobile Multi-Touch + Analog Gamepad API (Xbox/PS/Wheel).
 * Fixes Space/Arrow browser focus bugs & supports single-thumb slide steering on mobile!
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
    this.analogSteer = true;
    this.autoGas = false;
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
    };

    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);

    this.state = {
      steer: 0,
      throttle: 0,
      brake: 0,
      handbrake: false,
      nitro: false,
    };
  }

  // Fluid dual-button steering zone: slide thumb freely between Left and Right without lifting!
  bindSteerZone(containerEl, leftEl, rightEl) {
    if (!containerEl || !leftEl || !rightEl) return;
    const applyFromX = (clientX) => {
      const rect = containerEl.getBoundingClientRect();
      const halfW = Math.max(1, rect.width * 0.5);
      const midX = rect.left + halfW;
      // Smooth analog steering across the full pad width (-1..+1), with 8% center deadzone!
      // Tapping outer halves still reaches ~0.75-1.0 immediately, sliding smoothly modulates angle!
      // Full crisp +-1.0 anywhere past 35% of each button (so tapping center of Left/Right = 100% turn!),
      // with a smooth analog ramp near the center gap for fine adjustments when sliding thumb!
      const scale = this.analogSteer ? 0.85 : 0.36;
      const rawNorm = Math.max(-1, Math.min(1, (clientX - midX) / (halfW * scale)));
      const absN = Math.abs(rawNorm);
      const lin = absN <= 0.05 ? 0 : Math.min(1, (absN - 0.05) / 0.95);
      const shaped = lin === 0 ? 0 : Math.sign(rawNorm) * (this.analogSteer ? Math.pow(lin, 1.25) : lin);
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
      this._steerZonePointerId = e.pointerId;
      if (containerEl.setPointerCapture) {
        try { containerEl.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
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
    const setActive = (on) => {
      this.touchState[actionKey] = on;
      el.classList.toggle('pressed', on);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (el.setPointerCapture) {
        try { el.setPointerCapture(e.pointerId); } catch (_) {}
      }
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (_) {} }
      setActive(true);
    });
    const release = (e) => {
      e.preventDefault();
      setActive(false);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', () => setActive(false));
  }

  _pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      const rawX = gp.axes[0] || 0;
      const steer = Math.abs(rawX) > 0.08 ? Math.sign(rawX) * ((Math.abs(rawX) - 0.08) / 0.92) : 0;
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
      const lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      const hb = !!(gp.buttons[0]?.pressed || gp.buttons[1]?.pressed || gp.buttons[4]?.pressed);
      const ni = !!(gp.buttons[2]?.pressed || gp.buttons[5]?.pressed);
      return { steer, throttle: rt, brake: lt, handbrake: hb, nitro: ni };
    }
    return null;
  }

  poll() {
    const k = this.keys;
    const t = this.touchState;

    const keyLeft = k.has('KeyA') || k.has('ArrowLeft');
    const keyRight = k.has('KeyD') || k.has('ArrowRight');
    const gas = k.has('KeyW') || k.has('ArrowUp') || t.gas;
    const brake = k.has('KeyS') || k.has('ArrowDown') || t.brake;
    const handbrake = k.has('Space') || t.handbrake;
    const nitro = k.has('ShiftLeft') || k.has('ShiftRight') || t.nitro;

    let steer = (keyRight ? 1 : 0) - (keyLeft ? 1 : 0);
    if (steer === 0 && t.steerActive) {
      steer = t.steerAnalog;
    }
    let throttle = (gas || (this.autoGas && !brake)) ? 1 : 0;
    let brakeVal = brake ? 1 : 0;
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
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
