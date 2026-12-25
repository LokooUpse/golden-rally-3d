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
    this._domUnbindFns = [];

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
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.code === 'KeyC' && !e.repeat && this.onCameraToggle) this.onCameraToggle();
        if (e.code === 'KeyR' && !e.repeat && this.onResetTrack) this.onResetTrack();
        if (e.code === 'KeyM' && !e.repeat && this.onMuteToggle) this.onMuteToggle();
        if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat && this.onPauseToggle) this.onPauseToggle();
      }
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onBlur = () => {
      this.resetInputs();
    };
    this._onVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) this.resetInputs();
    };
    this._onResize = () => {
      this._steerZoneRect = null;
    };
    this._steerZoneRect = null;

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this._onKeyDown, { passive: false });
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('blur', this._onBlur);
      window.addEventListener('resize', this._onResize);
      window.addEventListener('orientationchange', this._onResize);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibilityChange);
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
  // Uses native Touch Events on mobile (immune to Android Chrome setPointerCapture/lostpointercapture bugs)
  // and Pointer Events for mouse/pen, with zero stuck-pointer deadlock.
  bindSteerZone(containerEl, leftEl, rightEl) {
    if (!containerEl || !leftEl || !rightEl) return;
    this._steerZoneEl = containerEl;
    this._steerLeftEl = leftEl;
    this._steerRightEl = rightEl;

    let activeTouchId = null;
    let activeMousePointerId = null;

    const applyFromX = (clientX) => {
      const rect = this._steerZoneRect || (this._steerZoneRect = containerEl.getBoundingClientRect());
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
      activeTouchId = null;
      activeMousePointerId = null;
      this._steerZonePointerId = null;
      this.touchState.steerAnalog = 0;
      this.touchState.steerActive = false;
      this.touchState.left = false;
      this.touchState.right = false;
      leftEl.classList.remove('pressed');
      rightEl.classList.remove('pressed');
    };

    if (!this._holdResetFns) this._holdResetFns = [];
    const resetSteerFn = () => clearSteer();
    this._holdResetFns.push(resetSteerFn);

    const findTouch = (list, id) => {
      if (!list) return null;
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === id) return list[i];
      }
      return null;
    };

    // Native Touch Events (Android Chrome / MIUI / iOS Safari reliable)
    const onTouchStart = (e) => {
      e.preventDefault();
      // Self-heal if previous touch id is no longer present in active touches
      if (activeTouchId !== null && !findTouch(e.touches, activeTouchId)) {
        activeTouchId = null;
      }
      if (activeTouchId === null && e.changedTouches && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        activeTouchId = t.identifier;
        this._steerZonePointerId = t.identifier;
        this._steerZoneRect = containerEl.getBoundingClientRect();
        if (typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(8); } catch (_) {} }
        applyFromX(t.clientX);
      }
    };
    const onTouchMove = (e) => {
      if (activeTouchId === null) return;
      const t = findTouch(e.touches, activeTouchId) || findTouch(e.changedTouches, activeTouchId);
      if (!t) return;
      e.preventDefault();
      applyFromX(t.clientX);
    };
    const onTouchEnd = (e) => {
      if (activeTouchId === null) return;
      if (findTouch(e.changedTouches, activeTouchId) || !findTouch(e.touches, activeTouchId)) {
        e.preventDefault();
        clearSteer();
      }
    };

    // Non-touch Pointer Events (desktop mouse/pen)
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      activeMousePointerId = e.pointerId;
      this._steerZonePointerId = e.pointerId;
      this._steerZoneRect = containerEl.getBoundingClientRect();
      applyFromX(e.clientX);
    };
    const onPointerMove = (e) => {
      if (e.pointerType === 'touch' || activeMousePointerId !== e.pointerId) return;
      e.preventDefault();
      applyFromX(e.clientX);
    };
    const onPointerUp = (e) => {
      if (e.pointerType === 'touch' || activeMousePointerId !== e.pointerId) return;
      clearSteer();
    };
    const onContextMenu = (e) => { e.preventDefault(); };

    if (this._unbindSteerZone) {
      this._unbindSteerZone();
      const prevIdx = this._domUnbindFns.indexOf(this._unbindSteerZone);
      if (prevIdx !== -1) this._domUnbindFns.splice(prevIdx, 1);
      this._unbindSteerZone = null;
    }

    containerEl.addEventListener('touchstart', onTouchStart, { passive: false });
    containerEl.addEventListener('touchmove', onTouchMove, { passive: false });
    containerEl.addEventListener('touchend', onTouchEnd, { passive: false });
    containerEl.addEventListener('touchcancel', onTouchEnd, { passive: false });
    containerEl.addEventListener('pointerdown', onPointerDown);
    containerEl.addEventListener('contextmenu', onContextMenu);
    if (typeof window !== 'undefined') {
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    }

    const unbind = () => {
      containerEl.removeEventListener('touchstart', onTouchStart);
      containerEl.removeEventListener('touchmove', onTouchMove);
      containerEl.removeEventListener('touchend', onTouchEnd);
      containerEl.removeEventListener('touchcancel', onTouchEnd);
      containerEl.removeEventListener('pointerdown', onPointerDown);
      containerEl.removeEventListener('contextmenu', onContextMenu);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      }
      if (this._holdResetFns) {
        const ri = this._holdResetFns.indexOf(resetSteerFn);
        if (ri !== -1) this._holdResetFns.splice(ri, 1);
      }
    };
    this._unbindSteerZone = unbind;
    this._domUnbindFns.push(unbind);
  }

  bindHoldButton(el, actionKey) {
    if (!el) return;
    this._holdButtonEls.push(el);
    if (!this._holdResetFns) this._holdResetFns = [];
    const activeTouches = new Set();
    const activePointers = new Set();

    const syncActive = () => {
      const on = activeTouches.size > 0 || activePointers.size > 0;
      this.touchState[actionKey] = on;
      el.classList.toggle('pressed', on);
    };

    const resetFn = () => {
      activeTouches.clear();
      activePointers.clear();
      syncActive();
    };
    this._holdResetFns.push(resetFn);

    // Native Touch Events (immune to Android Chrome setPointerCapture / lostpointercapture bugs)
    const onTouchStart = (e) => {
      e.preventDefault();
      if (e.changedTouches) {
        for (let i = 0; i < e.changedTouches.length; i++) {
          activeTouches.add(e.changedTouches[i].identifier);
        }
      }
      if (typeof navigator !== 'undefined' && navigator.vibrate) { try { navigator.vibrate(10); } catch (_) {} }
      syncActive();
    };
    const onTouchEnd = (e) => {
      e.preventDefault();
      if (e.changedTouches) {
        for (let i = 0; i < e.changedTouches.length; i++) {
          activeTouches.delete(e.changedTouches[i].identifier);
        }
      }
      // Self-heal: if zero touches remain anywhere on screen, clear all touch IDs
      if (!e.touches || e.touches.length === 0) {
        activeTouches.clear();
      }
      syncActive();
    };

    // Non-touch Pointer Events (desktop mouse/pen)
    const onPointerDown = (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      activePointers.add(e.pointerId);
      syncActive();
    };
    const onPointerUp = (e) => {
      if (e.pointerType === 'touch') return;
      if (activePointers.delete(e.pointerId)) {
        syncActive();
      }
    };
    const onContextMenu = (e) => { e.preventDefault(); };

    el.addEventListener('touchstart', onTouchStart, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    el.addEventListener('touchcancel', onTouchEnd, { passive: false });
    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('contextmenu', onContextMenu);
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerUp);
    }

    this._domUnbindFns.push(() => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('contextmenu', onContextMenu);
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerUp);
      }
    });
  }

  _pollGamepad() {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    let pads;
    try { pads = navigator.getGamepads(); } catch (_) { return null; }
    if (!pads) return null;
    let chosen = null;
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      if (!chosen || gp.mapping === 'standard') {
        chosen = gp;
        if (gp.mapping === 'standard') break;
      }
    }
    if (chosen) {
      const axes = chosen.axes || [];
      const btns = chosen.buttons || [];
      const rawAxis = axes.length > 0 && Number.isFinite(axes[0]) ? axes[0] : 0;
      const rawX = Math.max(-1, Math.min(1, rawAxis));
      const absX = Math.abs(rawX);
      const steer = absX > 0.08 ? Math.sign(rawX) * Math.pow((absX - 0.08) / 0.92, 1.35) : 0;
      const trig = (v) => {
        const clamped = Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
        return clamped > 0.04 ? (clamped - 0.04) / 0.96 : 0;
      };
      const rt = trig(btns.length > 7 && btns[7] ? btns[7].value : 0);
      const lt = trig(btns.length > 6 && btns[6] ? btns[6].value : 0);
      const hb = !!((btns[0] && btns[0].pressed) || (btns[1] && btns[1].pressed) || (btns[4] && btns[4].pressed));
      const ni = !!((btns[2] && btns[2].pressed) || (btns[5] && btns[5].pressed));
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
    this.resetInputs();
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('blur', this._onBlur);
      window.removeEventListener('resize', this._onResize);
      window.removeEventListener('orientationchange', this._onResize);
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this._onVisibilityChange);
    }
    if (this._domUnbindFns) {
      for (let i = 0; i < this._domUnbindFns.length; i++) {
        this._domUnbindFns[i]();
      }
      this._domUnbindFns.length = 0;
    }
    this._steerZoneEl = null;
    this._steerLeftEl = null;
    this._steerRightEl = null;
    this._holdButtonEls.length = 0;
    if (this._holdResetFns) this._holdResetFns.length = 0;
    this._unbindSteerZone = null;
  }
}
