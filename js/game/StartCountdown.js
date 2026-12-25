/**
 * GOLDEN HARVEST RALLY 3D — StartCountdown.js
 * Zero-dependency ES module implementing a 5-light rally start gantry countdown,
 * Launch Control spool/boost, and False Start penalty detection.
 */

const COUNTDOWN_DURATION_SEC = 3.2;
const GO_FLASH_DURATION_SEC = 1.1;
const FALSE_START_GRACE_SEC = 0.35;
const FALSE_START_PENALTY_SEC = 5.0;
const LAUNCH_BOOST_DURATION_SEC = 1.35;
const LAUNCH_CHARGE_THRESHOLD = 0.55;
const LAMP_TRIGGER_TIMES = [0.0, 0.6, 1.2, 1.8, 2.4];

const OVERLAY_ID = 'rally-countdown-overlay';
const STYLE_ID = 'rally-countdown-styles';

function ensureStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    #${OVERLAY_ID} {
      position: fixed;
      inset: 0;
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: flex-start;
      padding-top: clamp(54px, 11vh, 110px);
      pointer-events: none;
      z-index: 65;
      user-select: none;
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    }
    #${OVERLAY_ID}.visible {
      display: flex;
    }
    #${OVERLAY_ID}.fading {
      opacity: 0;
      transition: opacity 0.45s ease-out;
    }
    .rc-gantry {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 18px;
      background: linear-gradient(180deg, #2b211a 0%, #17110d 100%);
      border: 3px solid #18120c;
      border-radius: 16px;
      box-shadow: 0 6px 0 #18120c, 0 12px 26px rgba(0, 0, 0, 0.45), inset 0 2px 0 rgba(255, 224, 170, 0.14);
      transform: skewX(-6deg);
    }
    .rc-pod {
      width: 38px;
      height: 54px;
      border-radius: 10px;
      background: #0f0b09;
      border: 2px solid #3a2d24;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-evenly;
      padding: 4px 0;
      box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.85);
    }
    .rc-lamp {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 32%, #4a2323 0%, #1f0d0d 72%, #120707 100%);
      border: 2px solid #18120c;
      transition: background 0.08s linear, box-shadow 0.08s linear, transform 0.08s ease-out;
    }
    .rc-lamp.red {
      background: radial-gradient(circle at 35% 30%, #ffd2d2 0%, #ff3b30 42%, #b91c1c 100%);
      box-shadow: 0 0 14px #ef4444, 0 0 28px rgba(239, 68, 68, 0.72), inset 0 1px 4px #fff;
      transform: scale(1.06);
    }
    .rc-lamp.green {
      background: radial-gradient(circle at 35% 30%, #ecfdf5 0%, #22c55e 42%, #15803d 100%);
      box-shadow: 0 0 18px #4ade80, 0 0 36px rgba(34, 197, 94, 0.85), inset 0 1px 4px #fff;
      transform: scale(1.08);
    }
    .rc-label {
      margin-top: 14px;
      min-height: 54px;
      font-size: clamp(34px, 6.4vw, 58px);
      font-weight: 900;
      font-style: italic;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #fef3c7;
      text-shadow:
        -3px -3px 0 #18120c,
         3px -3px 0 #18120c,
        -3px  3px 0 #18120c,
         3px  3px 0 #18120c,
         0    6px 0 #18120c,
         0    10px 20px rgba(0, 0, 0, 0.45);
      transform: skewX(-6deg) scale(1);
      transition: transform 0.12s cubic-bezier(0.2, 1.4, 0.35, 1), color 0.1s linear;
    }
    .rc-label.go {
      color: #4ade80;
      transform: skewX(-6deg) scale(1.16);
    }
    .rc-label.pop {
      transform: skewX(-6deg) scale(1.12);
    }
    .rc-badges {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      min-height: 36px;
    }
    .rc-badge {
      padding: 6px 14px;
      border-radius: 999px;
      border: 2.5px solid #18120c;
      font-size: clamp(12px, 2.2vw, 15px);
      font-weight: 900;
      font-style: italic;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #18120c;
      box-shadow: 0 4px 0 #18120c, 0 8px 18px rgba(0, 0, 0, 0.35);
      transform: skewX(-6deg);
      opacity: 0;
      display: none;
    }
    .rc-badge.show {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      opacity: 1;
    }
    .rc-badge.lc-ready {
      background: linear-gradient(180deg, #fde047 0%, #f59e0b 100%);
      animation: rc-pulse 0.42s ease-in-out infinite alternate;
    }
    .rc-badge.perfect {
      background: linear-gradient(180deg, #86efac 0%, #22c55e 100%);
    }
    .rc-badge.false-start {
      background: linear-gradient(180deg, #fca5a5 0%, #ef4444 100%);
      color: #fff;
      text-shadow: 0 1px 0 #18120c;
      animation: rc-shake 0.34s ease-in-out;
    }
    .rc-charge-wrap {
      width: 190px;
      height: 10px;
      border-radius: 999px;
      background: rgba(24, 18, 12, 0.85);
      border: 2px solid #18120c;
      box-shadow: 0 3px 0 rgba(0, 0, 0, 0.45);
      overflow: hidden;
      transform: skewX(-6deg);
      opacity: 0;
      transition: opacity 0.14s ease-out;
    }
    .rc-charge-wrap.show {
      opacity: 1;
    }
    .rc-charge-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #facc15 0%, #f97316 65%, #4ade80 100%);
      transition: width 0.05s linear;
    }
    @keyframes rc-pulse {
      from { transform: skewX(-6deg) scale(1); filter: brightness(1); }
      to   { transform: skewX(-6deg) scale(1.07); filter: brightness(1.16); }
    }
    @keyframes rc-shake {
      0%, 100% { transform: skewX(-6deg) translateX(0); }
      20% { transform: skewX(-6deg) translateX(-7px); }
      40% { transform: skewX(-6deg) translateX(7px); }
      60% { transform: skewX(-6deg) translateX(-5px); }
      80% { transform: skewX(-6deg) translateX(5px); }
    }
  `;
  document.head.appendChild(style);
}

export class StartCountdown {
  constructor(options = {}) {
    this.state = 'idle'; // 'idle' | 'counting' | 'go' | 'done'
    this.volume = Math.max(0, Math.min(1, options.volume ?? 0.85));
    this.elapsed = 0;
    this.goElapsed = 0;
    this.litLamps = 0;
    this.lastLabel = '';
    this.launchCharge = 0;
    this.launchBoostTimer = 0;
    this.falseStartTriggered = false;
    this.falseStartPenaltySec = 0;
    this.falseStartFlashTimer = 0;
    this.perfectFlashTimer = 0;
    this._justLaunchedPending = false;
    this._overlay = null;
    this._lamps = [];
    this._labelEl = null;
    this._lcBadgeEl = null;
    this._statusBadgeEl = null;
    this._chargeWrapEl = null;
    this._chargeFillEl = null;
    this._mount();
  }

  _mount() {
    if (typeof document === 'undefined' || !document.body) return;
    ensureStyles();

    const existing = document.getElementById(OVERLAY_ID);
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('aria-live', 'polite');

    const gantry = document.createElement('div');
    gantry.className = 'rc-gantry';
    const lamps = [];
    for (let i = 0; i < 5; i++) {
      const pod = document.createElement('div');
      pod.className = 'rc-pod';
      const lamp = document.createElement('div');
      lamp.className = 'rc-lamp';
      pod.appendChild(lamp);
      gantry.appendChild(pod);
      lamps.push(lamp);
    }

    const labelEl = document.createElement('div');
    labelEl.className = 'rc-label';

    const badges = document.createElement('div');
    badges.className = 'rc-badges';

    const chargeWrap = document.createElement('div');
    chargeWrap.className = 'rc-charge-wrap';
    const chargeFill = document.createElement('div');
    chargeFill.className = 'rc-charge-fill';
    chargeWrap.appendChild(chargeFill);

    const lcBadge = document.createElement('div');
    lcBadge.className = 'rc-badge lc-ready';
    lcBadge.textContent = '🔥 LAUNCH CONTROL ГОТОВ';

    const statusBadge = document.createElement('div');
    statusBadge.className = 'rc-badge';

    badges.appendChild(chargeWrap);
    badges.appendChild(lcBadge);
    badges.appendChild(statusBadge);

    overlay.appendChild(gantry);
    overlay.appendChild(labelEl);
    overlay.appendChild(badges);
    document.body.appendChild(overlay);

    this._overlay = overlay;
    this._lamps = lamps;
    this._labelEl = labelEl;
    this._lcBadgeEl = lcBadge;
    this._statusBadgeEl = statusBadge;
    this._chargeWrapEl = chargeWrap;
    this._chargeFillEl = chargeFill;
  }

  _playBeep(audioCtx, type) {
    if (!audioCtx || audioCtx.state === 'closed' || this.volume <= 0.001) return;
    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      audioCtx.resume().catch(() => {});
    }
    const autoDisconnect = (osc, nodes) => {
      osc.onended = () => {
        try { osc.disconnect(); } catch (_) {}
        for (let ni = 0; ni < nodes.length; ni++) {
          try { nodes[ni].disconnect(); } catch (_) {}
        }
      };
    };
    try {
      const now = audioCtx.currentTime;
      if (type === 'red') {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(360, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.22 * this.volume, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        autoDisconnect(osc, [gain]);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (type === 'go') {
        // Dual-harmonic crisp 880 Hz GO tone (880 Hz fundamental + 1320 Hz fifth)
        const freqs = [880, 1320];
        const gains = [0.24, 0.13];
        for (let i = 0; i < freqs.length; i++) {
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = i === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(freqs[i], now);
          gain.gain.setValueAtTime(0.001, now);
          gain.gain.linearRampToValueAtTime(gains[i] * this.volume, now + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          autoDisconnect(osc, [gain]);
          osc.start(now);
          osc.stop(now + 0.45);
        }
      } else if (type === 'false') {
        const osc = audioCtx.createOscillator();
        const flt = audioCtx.createBiquadFilter();
        const gain = audioCtx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(140, now);
        osc.frequency.linearRampToValueAtTime(118, now + 0.34);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(520, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.24 * this.volume, now + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(flt);
        flt.connect(gain);
        gain.connect(audioCtx.destination);
        autoDisconnect(osc, [flt, gain]);
        osc.start(now);
        osc.stop(now + 0.38);
      }
    } catch (_) {
      // Graceful no-op if WebAudio is blocked or unavailable
    }
  }

  _setLamps(colorClass, count) {
    for (let i = 0; i < this._lamps.length; i++) {
      const lamp = this._lamps[i];
      lamp.className = 'rc-lamp';
      if (colorClass && i < count) lamp.classList.add(colorClass);
    }
  }

  _setLabel(text, mode = '') {
    if (!this._labelEl) return;
    if (this.lastLabel === text && this._labelEl.dataset.mode === mode) return;
    this.lastLabel = text;
    this._labelEl.dataset.mode = mode;
    this._labelEl.textContent = text;
    this._labelEl.className = mode ? `rc-label ${mode}` : 'rc-label';
    if (text && mode !== 'go') {
      this._labelEl.classList.remove('pop');
      void this._labelEl.offsetWidth;
      this._labelEl.classList.add('pop');
    }
  }

  _syncBadges() {
    if (this._chargeWrapEl && this._chargeFillEl) {
      const showCharge = this.state === 'counting' && this.launchCharge > 0.02;
      this._chargeWrapEl.classList.toggle('show', showCharge);
      this._chargeFillEl.style.width = `${Math.round(this.launchCharge * 100)}%`;
    }
    if (this._lcBadgeEl) {
      const lcReady = this.state === 'counting' && !this.falseStartTriggered && this.launchCharge > LAUNCH_CHARGE_THRESHOLD;
      this._lcBadgeEl.classList.toggle('show', lcReady);
    }
    if (this._statusBadgeEl) {
      if (this.falseStartFlashTimer > 0) {
        this._statusBadgeEl.className = 'rc-badge false-start show';
        this._statusBadgeEl.textContent = `⚠️ ФАЛЬСТАРТ +${this.falseStartPenaltySec.toFixed(1)}с`;
      } else if (this.perfectFlashTimer > 0) {
        this._statusBadgeEl.className = 'rc-badge perfect show';
        this._statusBadgeEl.textContent = '⚡ ИДЕАЛЬНЫЙ СТАРТ!';
      } else {
        this._statusBadgeEl.className = 'rc-badge';
        this._statusBadgeEl.textContent = '';
      }
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    return this.volume;
  }

  start() {
    if (!this._overlay) this._mount();
    this.reset();
    this.state = 'counting';
    if (this._overlay) {
      this._overlay.classList.remove('fading');
      this._overlay.classList.add('visible');
    }
    this._setLamps('red', 0);
    this._setLabel('3');
    this._syncBadges();
  }

  reset() {
    this.state = 'idle';
    this.elapsed = 0;
    this.goElapsed = 0;
    this.litLamps = 0;
    this.lastLabel = '';
    this.launchCharge = 0;
    this.launchBoostTimer = 0;
    this.falseStartTriggered = false;
    this.falseStartPenaltySec = 0;
    this.falseStartFlashTimer = 0;
    this.perfectFlashTimer = 0;
    this._justLaunchedPending = false;
    if (this._overlay) {
      this._overlay.classList.remove('visible', 'fading');
    }
    this._setLamps('', 0);
    this._setLabel('');
    this._syncBadges();
  }

  cancel() {
    this.reset();
  }

  update(dt = 0, input = null, audioCtx = null) {
    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    const throttle = Number(input?.throttle) || 0;
    const brake = Number(input?.brake) || 0;
    const handbrake = !!input?.handbrake;
    const holdingBrake = brake > 0.25 || handbrake;

    if (this.launchBoostTimer > 0) {
      this.launchBoostTimer = Math.max(0, this.launchBoostTimer - safeDt);
    }
    if (this.falseStartFlashTimer > 0) {
      this.falseStartFlashTimer = Math.max(0, this.falseStartFlashTimer - safeDt);
    }
    if (this.perfectFlashTimer > 0) {
      this.perfectFlashTimer = Math.max(0, this.perfectFlashTimer - safeDt);
    }

    let justLaunched = false;

    if (this.state === 'counting') {
      this.elapsed += safeDt;
      const remaining = Math.max(0, COUNTDOWN_DURATION_SEC - this.elapsed);

      // Light up 5 red gantry lamps in sequence with 360 Hz beep
      let targetLamps = 0;
      for (let i = 0; i < LAMP_TRIGGER_TIMES.length; i++) {
        if (this.elapsed >= LAMP_TRIGGER_TIMES[i]) targetLamps = i + 1;
      }
      if (targetLamps > this.litLamps) {
        this.litLamps = targetLamps;
        this._setLamps('red', this.litLamps);
        this._playBeep(audioCtx, 'red');
      }

      // Countdown display ('3', '2', '1')
      const countText = remaining > 2.0 ? '3' : (remaining > 1.0 ? '2' : '1');
      this._setLabel(countText);

      // Launch Control charge while holding throttle + brake/handbrake
      if (!this.falseStartTriggered && throttle > 0.45 && holdingBrake) {
        this.launchCharge = Math.min(1, this.launchCharge + safeDt * 0.95);
      } else {
        this.launchCharge = Math.max(0, this.launchCharge - safeDt * 0.65);
      }

      // False start penalty check across full countdown (after 0.35s grace window)
      if (
        !this.falseStartTriggered &&
        this.elapsed >= FALSE_START_GRACE_SEC &&
        remaining > 0 &&
        throttle > 0.65 &&
        !holdingBrake
      ) {
        this.falseStartTriggered = true;
        this.falseStartPenaltySec += FALSE_START_PENALTY_SEC;
        this.falseStartFlashTimer = 1.65;
        this.launchCharge = 0;
        this._playBeep(audioCtx, 'false');
      }

      // Transition to GREEN GO at 3.2s
      if (this.elapsed >= COUNTDOWN_DURATION_SEC) {
        this.state = 'go';
        this.goElapsed = 0;
        justLaunched = true;
        this._setLamps('green', 5);
        this._setLabel('СТАРТ!', 'go');
        this._playBeep(audioCtx, 'go');

        if (!this.falseStartTriggered && this.launchCharge > LAUNCH_CHARGE_THRESHOLD) {
          this.launchBoostTimer = LAUNCH_BOOST_DURATION_SEC;
          this.perfectFlashTimer = 1.25;
        }
      }
      this._syncBadges();
    } else if (this.state === 'go') {
      this.goElapsed += safeDt;
      if (this.goElapsed >= GO_FLASH_DURATION_SEC - 0.35 && this._overlay) {
        this._overlay.classList.add('fading');
      }
      if (this.goElapsed >= GO_FLASH_DURATION_SEC) {
        this.state = 'done';
        if (this._overlay && this.falseStartFlashTimer <= 0 && this.perfectFlashTimer <= 0) {
          this._overlay.classList.remove('visible', 'fading');
        }
      }
      this._syncBadges();
    } else if (this.falseStartFlashTimer > 0 || this.perfectFlashTimer > 0) {
      this._syncBadges();
    } else if (this.state === 'done' && this._overlay && this._overlay.classList.contains('visible')) {
      this._overlay.classList.remove('visible', 'fading');
    }

    const isLocked = this.state === 'counting';
    return {
      isLocked,
      launchBoostActive: this.launchBoostTimer > 0,
      revAllowed: isLocked,
      falseStartPenaltySec: this.falseStartPenaltySec,
      justLaunched,
    };
  }
}
