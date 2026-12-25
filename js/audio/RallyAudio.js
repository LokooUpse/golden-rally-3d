/**
 * NEON RALLY 3D — RallyAudio.js
 * Zero-dependency procedural Web Audio rally sound engine:
 *   - Boxer/Inline-4 turbo rally engine (RPM + throttle load harmonics)
 *   - Turbocharger whine + WRC blow-off flutter on throttle lift-off
 *   - Group B straight-cut sequential gearbox whine (speed + gear ratio harmonics)
 *   - Punchy collision impact synthesizer (55-110 Hz thump + metallic crunch)
 *   - Exhaust Anti-Lag (ALS) backfire pops
 *   - Surface-aware gravel crunch / wet hiss / tarmac tire squeal
 * Safely unlocks on first user gesture (mobile & desktop) with mute toggle.
 */
const GEAR_RATIOS_AUDIO = [3.12, 2.22, 1.66, 1.28, 1.02, 0.84];

export class RallyAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.paused = true;
    this.volume = 0.85;
    this.unlocked = false;
    this._prevBackfire = 0;
    this._prevBoost = 0;
    this._bovCooldown = 0;
    this._impactCooldown = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master gain
      this.master = ctx.createGain();
      this.master.gain.value = (this.muted || this.paused) ? 0 : (0.48 * this.volume);
      this.master.connect(ctx.destination);

      // 1. Engine core: dual detuned oscillators (growly rally boxer/4-cyl) -> lowpass -> gain
      this.engFilter = ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 360;
      this.engFilter.Q.value = 2.4;

      this.engGain = ctx.createGain();
      this.engGain.gain.value = 0.001;

      this.osc1 = ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc1.frequency.value = 55;

      this.osc2 = ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc2.frequency.value = 110;

      this.oscSub = ctx.createOscillator();
      this.oscSub.type = 'sine';
      this.oscSub.frequency.value = 28;

      const gSub = ctx.createGain();
      gSub.gain.value = 0.55;

      this.osc1.connect(this.engFilter);
      this.osc2.connect(this.engFilter);
      this.oscSub.connect(gSub);
      gSub.connect(this.engFilter);
      this.engFilter.connect(this.engGain);
      this.engGain.connect(this.master);

      this.osc1.start();
      this.osc2.start();
      this.oscSub.start();

      // 2. Turbocharger whine
      this.turboOsc = ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 1400;
      this.turboGain = ctx.createGain();
      this.turboGain.gain.value = 0.0001;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.master);
      this.turboOsc.start();

      // 2b. Group B straight-cut sequential gearbox whine (metallic harmonic + resonant bandpass)
      this.gearboxOsc = ctx.createOscillator();
      this.gearboxOsc.type = 'sawtooth';
      this.gearboxOsc.frequency.value = 320;

      this.gearboxHarmOsc = ctx.createOscillator();
      this.gearboxHarmOsc.type = 'triangle';
      this.gearboxHarmOsc.frequency.value = 640;

      this.gearboxHarmGain = ctx.createGain();
      this.gearboxHarmGain.gain.value = 0.42;

      this.gearboxFilter = ctx.createBiquadFilter();
      this.gearboxFilter.type = 'bandpass';
      this.gearboxFilter.frequency.value = 1150;
      this.gearboxFilter.Q.value = 4.8;

      this.gearboxGain = ctx.createGain();
      this.gearboxGain.gain.value = 0.0001;

      this.gearboxOsc.connect(this.gearboxFilter);
      this.gearboxHarmOsc.connect(this.gearboxHarmGain);
      this.gearboxHarmGain.connect(this.gearboxFilter);
      this.gearboxFilter.connect(this.gearboxGain);
      this.gearboxGain.connect(this.master);
      this.gearboxOsc.start();
      this.gearboxHarmOsc.start();

      // 3. Shared white-noise buffer for gravel crunch, tire squeal & exhaust pops
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuf = noiseBuf;

      // Surface/tire scrub channel
      this.scrubSrc = ctx.createBufferSource();
      this.scrubSrc.buffer = noiseBuf;
      this.scrubSrc.loop = true;

      this.scrubFilter = ctx.createBiquadFilter();
      this.scrubFilter.type = 'bandpass';
      this.scrubFilter.frequency.value = 750;
      this.scrubFilter.Q.value = 1.6;

      this.scrubGain = ctx.createGain();
      this.scrubGain.gain.value = 0.0001;

      this.scrubSrc.connect(this.scrubFilter);
      this.scrubFilter.connect(this.scrubGain);
      this.scrubGain.connect(this.master);
      this.scrubSrc.start();

      this.unlocked = true;
    } catch (_) {
      // Ignore if browser blocks audio
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime((this.muted || this.paused) ? 0 : (0.48 * this.volume), this.ctx.currentTime, 0.04);
    }
    return this.volume;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime((this.muted || this.paused) ? 0 : (0.48 * this.volume), this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  setPaused(paused) {
    this.paused = !!paused;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime((this.muted || this.paused) ? 0 : (0.48 * this.volume), this.ctx.currentTime, 0.05);
    }
  }

  _triggerBackfirePop() {
    if (!this.unlocked || this.muted || this.paused || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(520, now);
    flt.frequency.exponentialRampToValueAtTime(110, now + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.12);
  }

  _triggerBovFlutter() {
    if (!this.unlocked || this.muted || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    // Classic 3-pulse WRC turbo flutter ("stu-tu-tu")
    for (let k = 0; k < 3; k++) {
      const t0 = now + k * 0.065;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 2100 - k * 240;
      flt.Q.value = 4.2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11 * (1 - k * 0.25), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.055);

      src.connect(flt);
      flt.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + 0.06);
    }
  }

  playImpact(intensity = 0.5) {
    if (!this.unlocked || this.muted || this.paused || !this.ctx || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0.15, Number(intensity) || 0.5));

    // Low-frequency chassis thump (55–110 Hz pitch-drop sine)
    const thumpStartHz = 55 + s * 55;
    const thumpOsc = this.ctx.createOscillator();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(thumpStartHz, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(28, now + 0.16);
    const thumpGain = this.ctx.createGain();
    thumpGain.gain.setValueAtTime(0.52 * s, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    thumpOsc.connect(thumpGain);
    thumpGain.connect(this.master);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.2);

    // Filtered metallic crunch noise burst
    const crunchSrc = this.ctx.createBufferSource();
    crunchSrc.buffer = this.noiseBuf;
    const crunchFlt = this.ctx.createBiquadFilter();
    crunchFlt.type = 'bandpass';
    crunchFlt.frequency.setValueAtTime(920 + s * 780, now);
    crunchFlt.frequency.exponentialRampToValueAtTime(340, now + 0.18);
    crunchFlt.Q.value = 2.1;
    const crunchGain = this.ctx.createGain();
    crunchGain.gain.setValueAtTime(0.38 * s, now);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    crunchSrc.connect(crunchFlt);
    crunchFlt.connect(crunchGain);
    crunchGain.connect(this.master);
    crunchSrc.start(now);
    crunchSrc.stop(now + 0.22);
  }

  _triggerImpact(strength) {
    this.playImpact(strength);
  }

  _triggerLanding(strength) {
    if (!this.unlocked || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0.2, strength));
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.48 * s, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  _triggerShiftClunk(dir) {
    if (!this.unlocked || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(dir > 0 ? 190 : 145, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.045);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  update(dt, physics, stageId = 'canyon', throttle = 0) {
    if (!this.unlocked || !this.ctx) return;
    if (this._bovCooldown > 0) this._bovCooldown -= dt;
    if (this._impactCooldown > 0) this._impactCooldown -= dt;

    const now = this.ctx.currentTime;
    const rpmNorm = Math.max(0, Math.min(1, (physics.rpm - 1200) / 6300));

    // Engine fundamental pitch (4-cyl firing frequency ~ rpm/30 Hz)
    const baseHz = Math.max(32, (physics.rpm / 30) * 0.92);
    this.osc1.frequency.setTargetAtTime(baseHz, now, 0.03);
    this.osc2.frequency.setTargetAtTime(baseHz * 1.505, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.03);

    const cutDuck = (physics.shiftCutTimer > 0 || physics.revLimiterCut > 0) ? 0.35 : 1.0;
    const load = 0.28 + throttle * 0.52 + rpmNorm * 0.20;
    this.engFilter.frequency.setTargetAtTime(240 + rpmNorm * 1150 + throttle * 480, now, 0.04);
    this.engGain.gain.setTargetAtTime(0.24 * load * cutDuck, now, 0.03);

    // Group B Turbo whine (clearer spool pitch & surge presence)
    const boost = physics.turboBoost || 0;
    this.turboOsc.frequency.setTargetAtTime(1200 + boost * 3100 + rpmNorm * 650, now, 0.035);
    this.turboGain.gain.setTargetAtTime(Math.pow(boost, 1.25) * 0.055 * (0.45 + throttle * 0.55), now, 0.035);

    // Group B straight-cut sequential gearbox whine (scales with speed & gear ratio; audible on throttle + lift-off decel)
    if (this.gearboxOsc && this.gearboxHarmOsc && this.gearboxFilter && this.gearboxGain) {
      const speedMs = Math.max(0, physics.speedMs || 0);
      const gearIdx = Number.isInteger(physics.gearIdx)
        ? Math.max(0, Math.min(GEAR_RATIOS_AUDIO.length - 1, physics.gearIdx))
        : Math.max(0, Math.min(GEAR_RATIOS_AUDIO.length - 1, (Number(physics.gear) || 1) - 1));
      const gearRatio = physics.gear === 'R' ? 3.35 : GEAR_RATIOS_AUDIO[gearIdx];
      const whineHz = Math.max(180, Math.min(2800, 140 + speedMs * gearRatio * 18.5));
      const filterHz = Math.max(520, Math.min(4600, whineHz * 1.48));
      const speedGate = Math.max(0, Math.min(1, (speedMs - 2.0) / 10.0));
      const decelBoost = throttle < 0.15 ? 0.85 : (0.68 + throttle * 0.32);
      const airScale = physics.isAirborne ? 0.55 : 1.0;
      const whineGain = speedGate * decelBoost * airScale * cutDuck * (0.042 + Math.min(0.038, speedMs / 1050));

      this.gearboxOsc.frequency.setTargetAtTime(whineHz, now, 0.025);
      this.gearboxHarmOsc.frequency.setTargetAtTime(whineHz * 1.995, now, 0.025);
      this.gearboxFilter.frequency.setTargetAtTime(filterHz, now, 0.03);
      this.gearboxGain.gain.setTargetAtTime(whineGain, now, 0.035);
    }

    // Blow-off flutter ("stu-tu-tu") on sudden boost drop
    if (this._prevBoost > 0.56 && throttle < 0.14 && this._bovCooldown <= 0 && physics.speedMs > 9) {
      this._triggerBovFlutter();
      this._bovCooldown = 0.48;
    }
    this._prevBoost = boost;

    // Rhythmic ALS Exhaust backfire pops (supports 1-3 rapid spaced crackles!)
    if ((physics.alsPopPulse && physics.alsPopPulse > 0.05) || (physics.backfireTimer > 0.02 && this._prevBackfire <= 0.02)) {
      this._triggerBackfirePop();
    }
    this._prevBackfire = physics.backfireTimer;

    // Physical impact (180ms cooldown prevents scraping crackle), jump landing & sequential gearbox shift audio
    if (physics.impactEvent > 0.08 && this._impactCooldown <= 0) {
      this.playImpact(physics.impactEvent);
      this._impactCooldown = 0.18;
    }
    if (physics.landingEvent > 0.12) this._triggerLanding(physics.landingEvent);
    if (physics.shiftEvent !== 0 && physics.shiftEvent !== undefined) this._triggerShiftClunk(physics.shiftEvent);

    // Tire scrub / gravel roost noise
    const maxSpin = physics.wheelSlipRatio
      ? Math.max(...physics.wheelSlipRatio.map((v) => Math.abs(v)))
      : 0;
    const slipIntensity = Math.min(1, (physics.driftAngleDeg / 26) * 0.75 + Math.min(1, maxSpin * 0.85) * 0.5 + (physics.isHandbraking ? 0.6 : 0));
    const speedFactor = Math.min(1, physics.speedMs / 16);

    if (stageId === 'canyon' || physics.offRoad) {
      // Progressive gravel grip-limit audio: light roll + distinct crunch/pitch rise past 5 deg slip + off-road rumble
      const gravelRoll = Math.min(0.14, (physics.speedMs / 38) * 0.14);
      const edgeCue = Math.max(0, Math.min(1, (physics.driftAngleDeg - 4.5) / 14));
      const offRoadBoost = physics.offRoad ? 0.11 : 0;
      const puddleBoost = (physics.puddleSplashIntensity || 0) * 0.28;
      const vol = (physics.isAirborne ? 0 : (gravelRoll + edgeCue * 0.22 + slipIntensity * 0.24 + offRoadBoost + puddleBoost)) * speedFactor;
      const wetFreqShift = (physics.puddleSplashIntensity || 0) * 950;
      this.scrubFilter.frequency.setTargetAtTime(560 + edgeCue * 420 + slipIntensity * 620 + wetFreqShift, now, 0.04);
      this.scrubFilter.Q.setTargetAtTime(1.0 + edgeCue * 1.2, now, 0.05);
      this.scrubGain.gain.setTargetAtTime(vol, now, 0.035);
    } else if (stageId === 'coastal') {
      // Progressive tarmac tire scrub -> squeal right as tires approach grip limit (5+ deg)
      const edgeCue = Math.max(0, Math.min(1, (physics.driftAngleDeg - 5.0) / 15));
      const vol = (physics.isAirborne ? 0 : Math.max(edgeCue * 0.16, Math.max(0, slipIntensity - 0.15) * 0.26)) * speedFactor;
      this.scrubFilter.frequency.setTargetAtTime(1480 + edgeCue * 360 + slipIntensity * 520, now, 0.035);
      this.scrubFilter.Q.setTargetAtTime(3.8 + edgeCue * 2.2, now, 0.04);
      this.scrubGain.gain.setTargetAtTime(vol, now, 0.035);
    } else {
      // Wet alpine road hiss + damp tire scrub
      const vol = (physics.isAirborne ? 0 : (0.06 + slipIntensity * 0.22)) * speedFactor;
      this.scrubFilter.frequency.setTargetAtTime(1250 + slipIntensity * 450, now, 0.05);
      this.scrubFilter.Q.setTargetAtTime(2.2, now, 0.05);
      this.scrubGain.gain.setTargetAtTime(vol, now, 0.04);
    }
  }
}
