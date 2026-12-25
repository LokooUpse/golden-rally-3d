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
    this._pebbleCooldown = 0;
    this._splashCooldown = 0;
    this._landingCooldown = 0;
    this._shiftCooldown = 0;
    this._prevThunder = 0;
    this._suspendTimer = null;
  }

  _bindAutoCleanup(src, nodes) {
    if (!src) return;
    src.onended = () => {
      try { src.disconnect(); } catch (_) {}
      if (nodes) {
        for (let i = 0; i < nodes.length; i++) {
          try { nodes[i].disconnect(); } catch (_) {}
        }
      }
    };
  }

  unlock() {
    if (this.ctx && this.ctx.state === 'closed') {
      this.unlocked = false;
      this.ctx = null;
    }
    if (this.unlocked && this.ctx) {
      if (!this.paused && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master gain -> DynamicsCompressor anti-clipping limiter -> destination
      this.master = ctx.createGain();
      this.master.gain.value = (this.muted || this.paused) ? 0 : (0.50 * this.volume);
      if (typeof ctx.createDynamicsCompressor === 'function') {
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;
        this.master.connect(this.compressor);
        this.compressor.connect(ctx.destination);
      } else {
        this.master.connect(ctx.destination);
      }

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

      // 4. Airborne wind rush channel (high-speed jump atmosphere)
      this.windSrc = ctx.createBufferSource();
      this.windSrc.buffer = noiseBuf;
      this.windSrc.loop = true;

      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 480;
      this.windFilter.Q.value = 1.4;

      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0.0001;

      this.windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      this.windSrc.start();

      // 5. Dynamic Cartoon Rain ambience channel
      this.rainSrc = ctx.createBufferSource();
      this.rainSrc.buffer = noiseBuf;
      this.rainSrc.loop = true;

      this.rainFilter = ctx.createBiquadFilter();
      this.rainFilter.type = 'bandpass';
      this.rainFilter.frequency.value = 1450;
      this.rainFilter.Q.value = 0.85;

      this.rainGain = ctx.createGain();
      this.rainGain.gain.value = 0.0001;

      this.rainSrc.connect(this.rainFilter);
      this.rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.master);
      this.rainSrc.start();

      this.unlocked = true;
    } catch (_) {
      if (this.ctx) {
        try { this.ctx.close(); } catch (__) {}
        this.ctx = null;
      }
      this.unlocked = false;
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, Number(vol) || 0));
    if (this.master && this.ctx && this.ctx.state !== 'closed') {
      this.master.gain.setTargetAtTime((this.muted || this.paused) ? 0 : (0.50 * this.volume), this.ctx.currentTime, 0.04);
    }
    return this.volume;
  }

  setMuted(muted) {
    this.muted = !!muted;
    if (this.master && this.ctx && this.ctx.state !== 'closed') {
      this.master.gain.setTargetAtTime((this.muted || this.paused) ? 0 : (0.50 * this.volume), this.ctx.currentTime, 0.04);
    }
    return this.muted;
  }

  setPaused(paused) {
    this.paused = !!paused;
    if (this._suspendTimer !== null) {
      clearTimeout(this._suspendTimer);
      this._suspendTimer = null;
    }
    if (this.master && this.ctx && this.ctx.state !== 'closed') {
      const ctx = this.ctx;
      this.master.gain.setTargetAtTime((this.muted || this.paused) ? 0 : (0.50 * this.volume), ctx.currentTime, 0.035);
      try {
        if (this.paused && ctx.state === 'running') {
          this._suspendTimer = setTimeout(() => {
            this._suspendTimer = null;
            if (this.paused && this.ctx === ctx && ctx.state === 'running') {
              ctx.suspend().catch(() => {});
            }
          }, 140);
        } else if (!this.paused && this.unlocked && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
      } catch (_) {}
    }
  }

  _triggerBackfirePop() {
    if (!this.unlocked || this.muted || this.paused || (!this.ctx || this.ctx.state === 'closed') || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    // Punchy double-pop rally exhaust crackle ("POP-pop!")
    const pops = [
      { delay: 0.0, freq: 620, gain: 0.46, dur: 0.11 },
      { delay: 0.068, freq: 440, gain: 0.28, dur: 0.085 },
    ];
    for (let i = 0; i < pops.length; i++) {
      const p = pops[i];
      const t0 = now + p.delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;

      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(p.freq, t0);
      flt.frequency.exponentialRampToValueAtTime(115, t0 + p.dur * 0.85);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(p.gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + p.dur);

      src.connect(flt);
      flt.connect(g);
      g.connect(this.master);
      this._bindAutoCleanup(src, [flt, g]);
      src.start(t0);
      src.stop(t0 + p.dur + 0.015);
    }
  }

  _triggerBovFlutter() {
    if (!this.unlocked || this.muted || this.paused || (!this.ctx || this.ctx.state === 'closed') || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    // Signature Group B 5-pulse decaying turbo flutter ("stu-tu-tu-tu-tu")
    for (let k = 0; k < 5; k++) {
      const t0 = now + k * 0.058;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 2350 - k * 230;
      flt.Q.value = 4.6;

      const g = this.ctx.createGain();
      const peak = 0.13 * Math.pow(0.74, k);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.052);

      src.connect(flt);
      flt.connect(g);
      g.connect(this.master);
      this._bindAutoCleanup(src, [flt, g]);
      src.start(t0);
      src.stop(t0 + 0.058);
    }
  }

  _triggerGravelPebble(speedNorm) {
    if (!this.unlocked || this.muted || this.paused || (!this.ctx || this.ctx.state === 'closed') || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 2400 + Math.random() * 2400;
    flt.Q.value = 5.5;
    const g = this.ctx.createGain();
    const safeNorm = Math.max(0, Math.min(1, Number.isFinite(speedNorm) ? speedNorm : 0));
    const vol = Math.max(0.001, (0.045 + Math.random() * 0.055) * safeNorm);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    this._bindAutoCleanup(src, [flt, g]);
    src.start(now, Math.random() * 1.4, 0.032);
  }

  _triggerPuddleSplash(intensity) {
    if (!this.unlocked || this.muted || this.paused || (!this.ctx || this.ctx.state === 'closed') || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0.2, Math.min(1, Number.isFinite(intensity) ? intensity : 0.5));
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1100 + s * 900, now);
    flt.frequency.exponentialRampToValueAtTime(2800, now + 0.14);
    flt.Q.value = 1.3;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22 * s, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    this._bindAutoCleanup(src, [flt, g]);
    src.start(now);
    src.stop(now + 0.24);
  }

  playImpact(intensity = 0.5) {
    if (!this.unlocked || this.muted || this.paused || (!this.ctx || this.ctx.state === 'closed') || !this.noiseBuf) return;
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
    this._bindAutoCleanup(thumpOsc, [thumpGain]);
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
    this._bindAutoCleanup(crunchSrc, [crunchFlt, crunchGain]);
    crunchSrc.start(now);
    crunchSrc.stop(now + 0.22);
  }

  _triggerImpact(strength) {
    this.playImpact(strength);
  }

  triggerLandingThump(strength = 0.65) {
    if (!this.unlocked || this.muted || this.paused || !this.ctx || this.ctx.state === 'closed') return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, Math.max(0.2, Number(strength) || 0.5));

    // Layer 1: Deep cartoon suspension bottom-out bass punch
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(108 + s * 28, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.17);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.52 * s, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
    osc.connect(g);
    g.connect(this.master);
    this._bindAutoCleanup(osc, [g]);
    osc.start(now);
    osc.stop(now + 0.21);

    // Layer 2: Springy strut rebound boing/chirp
    const spring = this.ctx.createOscillator();
    spring.type = 'triangle';
    spring.frequency.setValueAtTime(185, now + 0.02);
    spring.frequency.exponentialRampToValueAtTime(95, now + 0.13);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.16 * s, now + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    spring.connect(sg);
    sg.connect(this.master);
    this._bindAutoCleanup(spring, [sg]);
    spring.start(now + 0.02);
    spring.stop(now + 0.15);

    // Layer 3: Gravel splash burst under chassis on touchdown
    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(980, now);
      flt.frequency.exponentialRampToValueAtTime(240, now + 0.15);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.26 * s, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(flt);
      flt.connect(ng);
      ng.connect(this.master);
      this._bindAutoCleanup(src, [flt, ng]);
      src.start(now);
      src.stop(now + 0.18);
    }
  }

  _triggerLanding(strength) {
    this.triggerLandingThump(strength);
  }

  triggerThunder(strength = 0.8) {
    if (!this.unlocked || this.muted || this.paused || (!this.ctx || this.ctx.state === 'closed') || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const s = Math.max(0.3, Math.min(1.0, Number(strength) || 0.8));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(340 + s * 220, now);
    flt.frequency.exponentialRampToValueAtTime(68, now + 2.1);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42 * s, now + 0.07);
    g.gain.linearRampToValueAtTime(0.24 * s, now + 0.45);
    g.gain.linearRampToValueAtTime(0.32 * s, now + 0.78);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.25);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.master);
    this._bindAutoCleanup(src, [flt, g]);
    src.start(now);
    src.stop(now + 2.3);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(76, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.65);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.34 * s, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sub.connect(sg);
    sg.connect(this.master);
    this._bindAutoCleanup(sub, [sg]);
    sub.start(now);
    sub.stop(now + 0.75);
  }

  _triggerShiftClunk(dir) {
    if (!this.unlocked || this.muted || this.paused || !this.ctx || this.ctx.state === 'closed') return;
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
    this._bindAutoCleanup(osc, [flt, g]);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  update(dt, physics, stageId = 'canyon', throttle = 0) {
    if (!this.unlocked || !this.ctx || this.ctx.state === 'closed' || this.muted || this.paused) return;
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.1, dt) : 0;
    if (this._bovCooldown > 0) this._bovCooldown -= safeDt;
    if (this._impactCooldown > 0) this._impactCooldown -= safeDt;
    if (this._pebbleCooldown > 0) this._pebbleCooldown -= safeDt;
    if (this._splashCooldown > 0) this._splashCooldown -= safeDt;
    if (this._landingCooldown > 0) this._landingCooldown -= safeDt;
    if (this._shiftCooldown > 0) this._shiftCooldown -= safeDt;

    const now = this.ctx.currentTime;
    const safeRpm = Number.isFinite(physics.rpm) ? physics.rpm : 1200;
    const safeThrottle = Number.isFinite(throttle) ? Math.max(0, Math.min(1, throttle)) : 0;
    const rpmNorm = Math.max(0, Math.min(1, (safeRpm - 1200) / 6300));

    const ap = physics.vehicleSpec?.audio || {};
    const pitchMul = Number.isFinite(ap.enginePitchMul) ? ap.enginePitchMul : 1.0;
    const turboAudioScale = Number.isFinite(ap.turboScale) ? ap.turboScale : 1.0;
    const gbAudioScale = Number.isFinite(ap.gearboxScale) ? ap.gearboxScale : 1.0;

    // Engine fundamental pitch (4-cyl firing frequency ~ rpm/30 Hz)
    const baseHz = Math.max(32, (safeRpm / 30) * 0.92 * pitchMul);
    this.osc1.frequency.setTargetAtTime(baseHz, now, 0.03);
    this.osc2.frequency.setTargetAtTime(baseHz * 1.505, now, 0.03);
    this.oscSub.frequency.setTargetAtTime(baseHz * 0.5, now, 0.03);

    const cutDuck = (physics.shiftCutTimer > 0 || physics.revLimiterCut > 0) ? 0.35 : 1.0;
    const load = 0.28 + safeThrottle * 0.52 + rpmNorm * 0.20;
    this.engFilter.frequency.setTargetAtTime(240 + rpmNorm * 1150 + safeThrottle * 480, now, 0.04);
    this.engGain.gain.setTargetAtTime(0.24 * load * cutDuck, now, 0.03);

    // Group B Turbo whine (muted on naturally-aspirated Classic RWD)
    const boost = Math.max(0, Number.isFinite(physics.turboBoost) ? physics.turboBoost : 0);
    this.turboOsc.frequency.setTargetAtTime(1200 + boost * 3100 + rpmNorm * 650, now, 0.035);
    this.turboGain.gain.setTargetAtTime(Math.pow(boost, 1.25) * 0.055 * (0.45 + safeThrottle * 0.55) * turboAudioScale, now, 0.035);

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
      const decelBoost = safeThrottle < 0.15 ? 0.85 : (0.68 + safeThrottle * 0.32);
      const airScale = physics.isAirborne ? 0.55 : 1.0;
      const whineGain = speedGate * decelBoost * airScale * cutDuck * gbAudioScale * (0.042 + Math.min(0.038, speedMs / 1050));

      this.gearboxOsc.frequency.setTargetAtTime(whineHz, now, 0.025);
      this.gearboxHarmOsc.frequency.setTargetAtTime(whineHz * 1.995, now, 0.025);
      this.gearboxFilter.frequency.setTargetAtTime(filterHz, now, 0.03);
      this.gearboxGain.gain.setTargetAtTime(whineGain, now, 0.035);
    }

    // Blow-off flutter ("stu-tu-tu") on sudden boost drop (turbo cars only)
    if (turboAudioScale >= 0.25 && this._prevBoost > 0.56 && throttle < 0.14 && this._bovCooldown <= 0 && physics.speedMs > 9) {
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
    if (physics.landingEvent > 0.12 && this._landingCooldown <= 0) {
      this.triggerLandingThump(physics.landingEvent);
      this._landingCooldown = 0.28;
    }
    if (typeof physics.shiftEvent === 'number' && physics.shiftEvent !== 0 && this._shiftCooldown <= 0) {
      this._triggerShiftClunk(physics.shiftEvent);
      this._shiftCooldown = 0.14;
    }

    // Airborne wind rush (swells during big rally jumps)
    if (this.windGain && this.windFilter) {
      const airSpd = Math.min(1, Math.abs(physics.speedMs || 0) / 36);
      const windTarget = physics.isAirborne ? (0.04 + airSpd * 0.14) : (airSpd > 0.65 ? (airSpd - 0.65) * 0.05 : 0.0001);
      this.windFilter.frequency.setTargetAtTime(340 + airSpd * 780, now, 0.06);
      this.windGain.gain.setTargetAtTime(windTarget, now, 0.06);
    }

    // Stochastic gravel pebble patter under floorpan (muted when airborne)
    if (!physics.isAirborne && (stageId === 'canyon' || physics.offRoad) && (physics.speedMs || 0) > 10 && this._pebbleCooldown <= 0) {
      const spdNorm = Math.min(1, (physics.speedMs || 0) / 34);
      const driftBoost = Math.min(1, Math.abs(physics.driftAngleDeg || 0) / 22);
      if (Math.random() < (0.28 + driftBoost * 0.52) * spdNorm) {
        this._triggerGravelPebble(spdNorm * (0.7 + driftBoost * 0.5));
        this._pebbleCooldown = 0.045 + Math.random() * 0.075;
      }
    }

    // Puddle splash water-spray whoosh
    if (!physics.isAirborne && (physics.puddleSplashIntensity || 0) > 0.18 && (physics.speedMs || 0) > 5 && this._splashCooldown <= 0) {
      this._triggerPuddleSplash(physics.puddleSplashIntensity);
      this._splashCooldown = 0.18;
    }

    // Dynamic rain ambience & thunder rumble
    if (this.rainGain && this.rainFilter) {
      const rain = Math.max(0, Math.min(1, physics.weatherRain || 0));
      const rainTarget = rain > 0.03 ? (0.025 + rain * 0.16) : 0.0001;
      this.rainFilter.frequency.setTargetAtTime(1150 + rain * 1100, now, 0.08);
      this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.08);
    }
    const curThunder = physics.weatherThunder || 0;
    if (curThunder > 0.05 && this._prevThunder <= 0.05) {
      this.triggerThunder(curThunder);
    }
    this._prevThunder = curThunder;

    // Tire scrub / gravel roost noise (zero-alloc loop)
    let maxSpin = 0;
    if (physics.wheelSlipRatio) {
      for (let i = 0; i < physics.wheelSlipRatio.length; i++) {
        const av = Math.abs(physics.wheelSlipRatio[i]);
        if (av > maxSpin) maxSpin = av;
      }
    }
    const safeDriftDeg = Number.isFinite(physics.driftAngleDeg) ? Math.abs(physics.driftAngleDeg) : 0;
    const slipIntensity = Math.min(1, (safeDriftDeg / 26) * 0.75 + Math.min(1, maxSpin * 0.85) * 0.5 + (physics.isHandbraking ? 0.6 : 0));
    const safeSpeedMs = Math.max(0, Number.isFinite(physics.speedMs) ? physics.speedMs : 0);
    const speedFactor = Math.min(1, safeSpeedMs / 16);

    if (stageId === 'canyon' || physics.offRoad) {
      // Progressive gravel grip-limit audio: light roll + distinct crunch/pitch rise past 5 deg slip + off-road rumble
      const gravelRoll = Math.min(0.14, (safeSpeedMs / 38) * 0.14);
      const edgeCue = Math.max(0, Math.min(1, (safeDriftDeg - 4.5) / 14));
      const offRoadBoost = physics.offRoad ? 0.11 : 0;
      const safePuddle = Number.isFinite(physics.puddleSplashIntensity) ? Math.max(0, Math.min(1, physics.puddleSplashIntensity)) : 0;
      const puddleBoost = safePuddle * 0.28;
      const vol = (physics.isAirborne ? 0 : (gravelRoll + edgeCue * 0.22 + slipIntensity * 0.24 + offRoadBoost + puddleBoost)) * speedFactor;
      const wetFreqShift = safePuddle * 950;
      this.scrubFilter.frequency.setTargetAtTime(560 + edgeCue * 420 + slipIntensity * 620 + wetFreqShift, now, 0.04);
      this.scrubFilter.Q.setTargetAtTime(1.0 + edgeCue * 1.2, now, 0.05);
      this.scrubGain.gain.setTargetAtTime(vol, now, 0.035);
    } else if (stageId === 'coastal') {
      // Progressive tarmac tire scrub -> squeal right as tires approach grip limit (5+ deg)
      const edgeCue = Math.max(0, Math.min(1, (safeDriftDeg - 5.0) / 15));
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

  dispose() {
    this.paused = true;
    this.unlocked = false;
    if (this._suspendTimer !== null) {
      clearTimeout(this._suspendTimer);
      this._suspendTimer = null;
    }
    const sources = [
      this.osc1, this.osc2, this.oscSub, this.turboOsc,
      this.gearboxOsc, this.gearboxHarmOsc,
      this.scrubSrc, this.windSrc, this.rainSrc,
    ];
    for (const s of sources) {
      if (!s) continue;
      try { if (typeof s.stop === 'function') s.stop(); } catch (_) {}
      try { if (typeof s.disconnect === 'function') s.disconnect(); } catch (_) {}
    }
    this.osc1 = this.osc2 = this.oscSub = this.turboOsc = null;
    this.gearboxOsc = this.gearboxHarmOsc = null;
    this.scrubSrc = this.windSrc = this.rainSrc = null;
    this.master = this.compressor = this.noiseBuf = null;
    try {
      if (this.ctx && typeof this.ctx.close === 'function') {
        this.ctx.close().catch(() => {});
      }
    } catch (_) {}
    this.ctx = null;
  }
}
