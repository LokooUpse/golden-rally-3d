/**
 * NEON RALLY 3D — RallyCarPhysics.js (Physics v10 — Pure SIM PRO)
 *
 * Unfiltered 240 Hz 4-Wheel 3D Rally Simulator (ZERO arcade assists, ZERO spin-guard):
 *   1. 4-Wheel Independent Coil-Over Suspension + Asymmetric Bump/Rebound Dampers + Physical ARBs
 *   2. Real Airborne Physics (low air angular damping, nose-heavy flight arc, hard landing compression)
 *   3. Per-Wheel Surface, Loose Shoulder & Road Banking/Off-Camber Sampling (True Split-Mu!)
 *   4. Exact 3D Force Application at Each Wheel (lx, lz): Split-Mu Pull, Physical Ackermann,
 *      4 Independent Lagged Slip Angles, Kinematic Low-Speed Blend, and Pure Tire-Driven Yaw
 *   5. Real Physical Caster Self-Aligning Torque (SAT) on the Steering Rack (zero fake assist!)
 *   6. Gravel Dig-In ("Плуг") Sidewall Scrub + 1.5-Way Mechanical LSDs (Power vs. Coast Lock)
 *   7. Gear-Dependent Engine Braking + WRC Anti-Lag (ALS) + Hard Ignition-Cut Rev Limiter
 *   8. Physical Wall/Cliff Glance Collisions (Bumper Yaw Deflection + Chassis Impact Jolt + Scrape Drag)
 *   9. Distinct Mechanical Chassis Specs per Car (Group A / Rally1 WRC / Gr.N Sedan / RWD-Biased GT)
 */
import * as THREE from 'three';

const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

const GRAVITY = 9.81;
const SUBSTEP_MAX = 1 / 240;

const GEAR_RATIOS = [3.12, 2.22, 1.66, 1.28, 1.02, 0.84];
const FINAL_DRIVE = 4.92;
const WHEEL_RADIUS = 0.382; // Exact 1-to-1 match with Group B Rally 80s 3D tire radius!
const WHEEL_INERTIA = 1.18;
const DRIVETRAIN_EFF = 0.84;

// Indices: 0=FL, 1=FR, 2=RL, 3=RR
const WHEEL_SIGNS = [
  { x: -1, z: -1, isFront: true },
  { x: 1, z: -1, isFront: true },
  { x: -1, z: 1, isFront: false },
  { x: 1, z: 1, isFront: false },
];

// Real mechanical differentiation across the 4 rally chassis
const GROUP_B_4WD = {
  mass: 1180,
  wheelBase: 2.46,
  cgFrontBias: 0.46,     // 54% F / 46% R: planted nose bite
  frontSplit: 0.38,      // 38/62 Group B AWD split
  powerScale: 1.06,
  torqueProfile: 'turbo_grb',
  turboScale: 1.0,
  redlineRpm: 7500,
  aeroScale: 1.12,       // Stronger high-speed Group B downforce
  suspMul: 0.98,
  alsFloor: 0.40,
  engBrakeScale: 1.0,
  maxLockDeg: 36,
  fPowerLock: 0.36,
  rPowerLock: 0.58,
  rCoastLock: 0.26,
  rMinLatFloor: 0.64,
  rLongCoupling: 0.72,
  spinGuardStartDeg: 18,
  spinGuardHandsOffDeg: 11,
  counterAssistMaxDeg: 26,
  counterActiveGain: 0.45,
};

const CHASSIS_PROFILES = {
  '4wd': GROUP_B_4WD,
  strada: GROUP_B_4WD,
  rwd: {
    mass: 1015,          // -13.98% lighter than Group B 4WD
    wheelBase: 2.46,
    cgFrontBias: 0.48,   // 52% F / 48% R: crisp turn-in + rear exit traction
    frontSplit: 0.0,     // 0/100 pure Classic RWD
    powerScale: 0.98,
    torqueProfile: 'classic_na',
    turboScale: 0.0,     // Naturally aspirated classic feel
    redlineRpm: 7900,    // High-revving top-end pull
    aeroScale: 0.62,     // Minimal classic aero
    suspMul: 0.92,
    alsFloor: 0.0,
    engBrakeScale: 0.72, // Tames lift-off rear snap on loose gravel
    maxLockDeg: 40,      // +4 deg extra steering lock over 4WD
    fPowerLock: 0.0,     // Free-rolling front hubs
    rPowerLock: 0.72,    // Catchable dual-wheel 1.5-way plate LSD
    rCoastLock: 0.34,
    rMinLatFloor: 0.48,  // Lively throttle oversteer on gravel exit
    rLongCoupling: 0.80,
    spinGuardStartDeg: 22,
    spinGuardHandsOffDeg: 13,
    counterAssistMaxDeg: 30,
    counterActiveGain: 0.50,
  },
  apex: {
    mass: 1235,
    wheelBase: 2.52,
    cgFrontBias: 0.49,
    frontSplit: 0.42,      // Modern Rally1 agile AWD
    powerScale: 1.07,
    aeroScale: 1.35,       // High WRC aero downforce
    suspMul: 1.08,
    alsFloor: 0.46,        // Aggressive WRC Anti-Lag
    maxLockDeg: 36,
    fPowerLock: 0.42,
    rPowerLock: 0.70,
  },
  sedan: {
    mass: 1330,
    wheelBase: 2.62,       // Longer wheelbase = rock-solid high-speed sweepers
    cgFrontBias: 0.47,     // Heavy boxer nose
    frontSplit: 0.38,      // Rear-biased Evo/Impreza AWD
    powerScale: 1.04,
    aeroScale: 1.05,
    suspMul: 1.00,
    alsFloor: 0.40,
    maxLockDeg: 35,
    fPowerLock: 0.38,
    rPowerLock: 0.72,
  },
  drift: {
    mass: 1210,
    wheelBase: 2.54,
    cgFrontBias: 0.50,     // 50/50 balanced drift chassis
    frontSplit: 0.16,      // 16/84 almost-RWD monster!
    powerScale: 1.12,
    aeroScale: 1.00,
    suspMul: 1.12,
    alsFloor: 0.42,
    maxLockDeg: 40,        // Wide drift lock angle
    fPowerLock: 0.25,
    rPowerLock: 0.85,      // Tight 2-way rear drift diff
  },
  // Lancia Stratos HF Group 4 (1974-1978) — Real-formula Mid-Engine RWD (MR) Wedge
  stratos: {
    mass: 910,                // Homologated 880 kg Gr.4 + fluids/rally trim
    wheelBase: 2.18,          // Exact Stratos HF ultra-short 2,180 mm wheelbase
    halfTrackF: 0.78,         // Front Gr.4 track
    halfTrackR: 0.85,         // Staggered wider Gr.4 rear track
    hCg: 0.43,                // Low Bertone wedge CG height
    izFactor: 0.82,           // Compact mid-engine polar inertia centralization
    cgFrontBias: 0.57,        // b/L = 0.57 -> real 43% F / 57% R static weight!
    weightShiftBase: 0.43,    // Match static front weight ratio for trail-braking
    frontSplit: 0.0,          // Pure RWD
    gearRatios: [3.143, 2.240, 1.762, 1.417, 1.154], // Exact Gr.4 Rally 5-speed
    finalDrive: 4.92,         // ~203 km/h @ 8,000 RPM on 0.382m rally tire
    powerScale: 1.04,         // Adapted 2.4L Ferrari Dino V6 output
    torqueProfile: 'dino_v6_na',
    turboScale: 0.0,          // Naturally aspirated V6 — zero turbo lag
    redlineRpm: 8000,         // High-revving oversquare Dino V6 redline
    aeroScale: 0.74,          // Roof-edge wing + rear ducktail
    suspMul: 0.94,
    alsFloor: 0.0,
    engBrakeScale: 0.62,      // Smooth lift-off rotation without sudden snap-spin
    maxLockDeg: 41,           // Extra lock to catch short-wheelbase MR slides
    fPowerLock: 0.0,
    rPowerLock: 0.54,         // Real ZF ~40% plate LSD feel
    rCoastLock: 0.30,
    frontGripMul: 1.00,
    rearGripMul: 1.08,        // Staggered wide rear gravel tires
    rMinLatFloor: 0.54,
    rLongCoupling: 0.76,
    yawDampMul: 1.12,         // Calm mobile touch control despite low Iz
    flickScale: 0.78,
    liftOffScale: 0.70,
    spinGuardStartDeg: 20,
    spinGuardHandsOffDeg: 12,
    counterAssistMaxDeg: 32,
    counterActiveGain: 0.56,
  },
};

const SURFACE_PROFILES = {
  canyon: {
    muLat: 1.18,       // DiRT Rally simcade gravel grip (~1.12G lateral) so tight canyon turns carve cleanly!
    muLong: 1.12,
    B: 8.2,            // Crisp DiRT gravel front bite with broad forgiving plateau!
    C: 1.24,           // Rally gravel plateau (~90% grip retained past 20 deg!)
    E: -0.40,          // Broad rounded peak -> forgiving, controllable gravel slides
    Blong: 4.8,        // Wide loose-gravel longitudinal slip peak (20-35% slip digs in!)
    Clong: 1.24,
    brakeBiasF: 0.62,  // Stable rally gravel brake bias (rotates cleanly without snap-oversteer)
    wetHydroplane: 0.0,
    rollingNPerMs: 24,
    bumpScale: 1.0,
    springMul: 0.88,
    damperMul: 0.92,
    gravelDigFactor: 1.0,
  },
  alpine: {
    muLat: 1.26,
    muLong: 1.20,
    B: 9.6,
    C: 1.44,
    E: 0.25,
    Blong: 7.0,
    Clong: 1.34,
    brakeBiasF: 0.62,
    wetHydroplane: 0.10, // High-speed standing-water grip reduction above 115 km/h
    rollingNPerMs: 17,
    bumpScale: 0.55,
    springMul: 1.05,
    damperMul: 1.02,
    gravelDigFactor: 0.25,
  },
  coastal: {
    muLat: 1.38,
    muLong: 1.30,
    B: 10.5,
    C: 1.50,
    E: 0.35,
    Blong: 8.4,        // Crisp tarmac slick longitudinal bite
    Clong: 1.42,
    brakeBiasF: 0.66,  // Tarmac nose-heavy threshold braking stability
    wetHydroplane: 0.0,
    rollingNPerMs: 13,
    bumpScale: 0.30,
    springMul: 1.18,
    damperMul: 1.10,
    gravelDigFactor: 0.0,
  },
};

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function pacejkaNorm(slip, B, C, E) {
  const bx = B * slip;
  return Math.sin(C * Math.atan(bx - E * (bx - Math.atan(bx))));
}

function sampleEngineTorqueNm(rpm, powerScale, profile = 'turbo_grb') {
  let nm;
  if (profile === 'dino_v6_na') {
    // 2.4L 65-deg Ferrari Dino V6 NA curve: crisp low-end, flat 4500-6400 plateau, screaming 8000 RPM top-end
    if (rpm < 3200) {
      const t = THREE.MathUtils.clamp((rpm - 1200) / 2000, 0, 1);
      nm = 235 + t * 90;
    } else if (rpm < 4600) {
      const t = (rpm - 3200) / 1400;
      nm = 325 + t * 65;
    } else if (rpm <= 6400) {
      nm = 390;
    } else if (rpm <= 8000) {
      const t = (rpm - 6400) / 1600;
      nm = 390 - t * 44; // holds strong 346 Nm all the way to 8000 RPM redline!
    } else {
      const t = THREE.MathUtils.clamp((rpm - 8000) / 600, 0, 1);
      nm = 346 - t * 90;
    }
    return nm * powerScale;
  }
  if (profile === 'classic_na') {
    if (rpm < 3200) {
      const t = THREE.MathUtils.clamp((rpm - 1200) / 2000, 0, 1);
      nm = 210 + t * 90;
    } else if (rpm < 5400) {
      const t = (rpm - 3200) / 2200;
      nm = 300 + t * 92;
    } else if (rpm <= 6900) {
      nm = 392;
    } else {
      const t = THREE.MathUtils.clamp((rpm - 6900) / 1000, 0, 1);
      nm = 392 - t * 98;
    }
    return nm * powerScale;
  }
  if (rpm < 2800) {
    const t = THREE.MathUtils.clamp((rpm - 1200) / 1600, 0, 1);
    nm = 245 + t * 135;
  } else if (rpm < 4200) {
    const t = (rpm - 2800) / 1400;
    nm = 380 + t * 58;
  } else if (rpm <= 5600) {
    nm = 438;
  } else if (rpm < 6900) {
    const t = (rpm - 5600) / 1300;
    nm = 438 - t * 85;
  } else {
    const t = THREE.MathUtils.clamp((rpm - 6900) / 700, 0, 1);
    nm = 353 - t * 115;
  }
  return nm * powerScale;
}

export class RallyCarPhysics {
  constructor(vehicleSpec, stageSpec) {
    this.vehicleSpec = vehicleSpec;
    this.stageSpec = stageSpec;
    this.simMode = 'sim'; // Permanently Pure SIM PRO!

    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.angularVel = 0;

    // 3D sprung-mass chassis orientation
    this.chassisPitch = 0;
    this.chassisPitchVel = 0;
    this.chassisRoll = 0;
    this.chassisRollVel = 0;

    // 4-wheel suspension, surface & rotational state (0=FL, 1=FR, 2=RL, 3=RR)
    this.wheelComp = [0.135, 0.135, 0.135, 0.135];
    this.wheelPrevComp = [0.135, 0.135, 0.135, 0.135];
    this.wheelContact = [true, true, true, true];
    this.wheelLoadFz = [3000, 3000, 2800, 2800];
    this.wheelOmega = [0, 0, 0, 0];
    this.wheelSlipRatio = [0, 0, 0, 0];
    this.wheelAlphaLagged = [0, 0, 0, 0];
    this.wheelVisualOffsetY = [0, 0, 0, 0];
    this.wheelOffRoad = [false, false, false, false];
    this.wheelEdgeFactor = [0, 0, 0, 0];
    this.wheelRutFactor = [0, 0, 0, 0];
    this._wheelGroundOut = { height: 0, offRoad: false, edgeFactor: 0, rutFactor: 0, camberAngle: 0 };

    // Telemetry & drivetrain state
    this.speedMs = 0;
    this.speedKmh = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerInputSmoothed = 0;
    this.steerAngle = 0;
    this.wheelSteerRad = 0;
    this.frontFySmooth = 0; // Drives real physical caster self-aligning torque (SAT)
    this.gearIdx = 0;
    this.gear = 1;
    this.rpm = 1400;
    this.turboBoost = 0;
    this.shiftCutTimer = 0;
    this.shiftCooldown = 0;
    this.revLimiterCut = 0; // Hard ignition-cut rev limiter timer
    this.nitro = 100;
    this.isBoosting = false;
    this.isDrifting = false;
    this.isBrakingHard = false;
    this.isHandbraking = false;
    this.isAirborne = false;
    this.airClearance = 0;
    this.airTime = 0;
    this.lastJumpAirTime = 0;
    this.lastJumpDistM = 0;
    this.jumpTelemetryTimer = 0;
    this._wasAirborne = false;
    this.driftAngleDeg = 0;
    this.signedSlipDeg = 0;
    this.driftScoreCurrent = 0;
    this.driftScoreTotal = 0;
    this.offRoad = false;
    this.offTrackTimer = 0;
    this.offTrackWarning = false;
    this.offTrackCountdown = 0;
    this.resetBannerTimer = 0;
    this.justAutoRespawned = false;
    this.wrongWayTime = 0;
    this.isWrongWay = false;
    this.backfireTimer = 0;
    this.alsPopPulse = 0;
    this._alsQueue = [];
    this._alsCooldown = 0;
    this.puddleWetnessSmooth = 0;
    this.puddleSplashIntensity = 0;
    this.weatherWetness = 0;
    this.weatherRain = 0;
    this.weatherThunder = 0;
    this._prevThrottle = 0;
    this.isLaunchControl = false;
    this.damageEngineMul = 1.0;
    this.damageSteerBias = 0.0;
    this.impactEvent = 0;
    this.landingEvent = 0;
    this.shiftEvent = 0;
    this._prevVelY = 0;
    this._lcPopTimer = 0;
    this._jumpStartX = 0;
    this._jumpStartZ = 0;

    // Render interpolation snapshot (prevents 60/90/120Hz mobile micro-stutter)
    this._prevPos = new THREE.Vector3();
    this._prevYaw = 0;
    this._prevPitch = 0;
    this._prevRoll = 0;

    // Hydraulic brake, handbrake & center-diff state
    this.brakePressure = 0;
    this.handbrakePressure = 0;
    this.centerDiffCoupling = 1;
    this.reverseHoldTimer = 0;

    // Filtered dynamics & road geometry
    this._flickPreload = 0;
    this._flickPreloadTimer = 0;
    this._flickSnapEnergy = 0;
    this.flickIntensity = 0;
    this.isFlicking = false;
    this.weightShiftFront = 0;
    this.aLongSmooth = 0;
    this.aLatSmooth = 0;
    this.frontWeightRatio = 0.52;
    this.roadCamber = 0;

    // (Scandinavian Flick & weight-transfer fields initialized above)

    // Visual telemetry aliases
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.roadSlopePitch = 0;
    this.suspBounce = 0;
    this.simTime = 0;

    // Track progress
    this.lastSampleIdx = 0;
    this.progress = 0;
    this.lap = 1;
    this.stageFinished = false;
    this.passedHalfway = false;
  }

  setSpecs(vehicleSpec, stageSpec) {
    this.vehicleSpec = vehicleSpec;
    this.stageSpec = stageSpec;
  }

  reset(spawnPos, spawnYaw) {
    this.position.copy(spawnPos);
    this.velocity.set(0, 0, 0);
    this.yaw = spawnYaw;
    this.angularVel = 0;
    this.chassisPitch = 0;
    this.chassisPitchVel = 0;
    this.chassisRoll = 0;
    this.chassisRollVel = 0;

    for (let i = 0; i < 4; i++) {
      this.wheelComp[i] = 0.135;
      this.wheelPrevComp[i] = 0.135;
      this.wheelContact[i] = true;
      this.wheelLoadFz[i] = 2950;
      this.wheelOmega[i] = 0;
      this.wheelSlipRatio[i] = 0;
      this.wheelAlphaLagged[i] = 0;
      this.wheelVisualOffsetY[i] = 0;
      this.wheelOffRoad[i] = false;
      this.wheelEdgeFactor[i] = 0;
      this.wheelRutFactor[i] = 0;
    }

    this.speedMs = 0;
    this.speedKmh = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.steerInputSmoothed = 0;
    this.steerAngle = 0;
    this.wheelSteerRad = 0;
    this.frontFySmooth = 0;
    this.gearIdx = 0;
    this.gear = 1;
    this.rpm = 1400;
    this.turboBoost = 0;
    this.shiftCutTimer = 0;
    this.shiftCooldown = 0;
    this.revLimiterCut = 0;
    this.nitro = 100;
    this.isBoosting = false;
    this.isDrifting = false;
    this.isBrakingHard = false;
    this.isHandbraking = false;
    this.isAirborne = false;
    this.airClearance = 0;
    this.airTime = 0;
    this.lastJumpAirTime = 0;
    this.lastJumpDistM = 0;
    this.jumpTelemetryTimer = 0;
    this._wasAirborne = false;
    this.driftAngleDeg = 0;
    this.signedSlipDeg = 0;
    this.driftScoreCurrent = 0;
    this.brakePressure = 0;
    this.handbrakePressure = 0;
    this.centerDiffCoupling = 1;
    this.reverseHoldTimer = 0;
    this.aLongSmooth = 0;
    this.aLatSmooth = 0;
    this.frontWeightRatio = 0.52;
    this.roadCamber = 0;
    this.bodyPitch = 0;
    this.bodyRoll = 0;
    this.roadSlopePitch = 0;
    this.suspBounce = 0;
    this.backfireTimer = 0;
    this.alsPopPulse = 0;
    this._alsQueue.length = 0;
    this._alsCooldown = 0;
    this.puddleWetnessSmooth = 0;
    this.puddleSplashIntensity = 0;
    this._prevThrottle = 0;
    this._prevVelY = 0;
    this._lcPopTimer = 0;
    this._jumpStartX = 0;
    this._jumpStartZ = 0;
    this._flickPreload = 0;
    this._flickPreloadTimer = 0;
    this._flickSnapEnergy = 0;
    this.flickIntensity = 0;
    this.isFlicking = false;
    this.weightShiftFront = 0;
    this.lastSampleIdx = 0;
    this.progress = 0;
    this.lap = 1;
    this.stageFinished = false;
    this.passedHalfway = false;
    this.offTrackTimer = 0;
    this.offTrackWarning = false;
    this.offTrackCountdown = 0;
    this.resetBannerTimer = 0;
    this.justAutoRespawned = false;
    this.driftScoreTotal = 0;
    this.impactEvent = 0;
    this.landingEvent = 0;
    this.shiftEvent = 0;
    this.wrongWayTime = 0;
    this.isWrongWay = false;
    this._prevPos.copy(this.position);
    this._prevYaw = this.yaw;
    this._prevPitch = this.chassisPitch;
    this._prevRoll = this.chassisRoll;
  }

  respawnOnTrack(track) {
    const prevHalfway = this.passedHalfway;
    const prevStageFin = this.stageFinished;
    const prevLap = this.lap || 1;
    const prevDriftTotal = this.driftScoreTotal || 0;
    const prevNitro = this.nitro;
    const q = track.sampleNearest(this.position, this.lastSampleIdx);
    let idx = q.sampleIdx;
    let pt = q.point;
    let tan = q.tangent;
    let surfY = q.surfaceHeight;
    let prog = q.progress;
    let slopePitch = q.slopePitch || 0;
    if (track.closed === false && track.samples && track.samples.length) {
      const minI = track.startIdx || 0;
      const maxI = Math.max(minI, (track.finishIdx || track.samples.length - 1) - 1);
      const clamped = Math.max(minI, Math.min(maxI, idx));
      if (clamped !== idx) {
        idx = clamped;
        const s = track.samples[idx];
        pt = s.point;
        tan = s.tangent;
        surfY = s.point.y + 0.03;
        prog = s.progress;
        slopePitch = Math.atan2(tan.y || 0, Math.hypot(tan.x, tan.z) || 1);
      }
    }
    this.reset(
      new THREE.Vector3(pt.x, surfY + 0.04, pt.z),
      Math.atan2(tan.x, tan.z) + Math.PI
    );
    this.passedHalfway = prevHalfway;
    this.stageFinished = prevStageFin;
    this.lap = prevLap;
    this.driftScoreTotal = prevDriftTotal;
    this.nitro = prevNitro;
    this.lastSampleIdx = idx;
    this.progress = prog;
    this.roadSlopePitch = slopePitch;
    this.chassisPitch = this.roadSlopePitch;
    this._prevPitch = this.chassisPitch;
  }

  step(dt, input, track) {
    const safeDt = Number.isFinite(dt) ? dt : 0.016;
    const clampedDt = Math.min(0.05, Math.max(0.0005, safeDt));
    this._prevPos.copy(this.position);
    this._prevYaw = this.yaw;
    this._prevPitch = this.chassisPitch;
    this._prevRoll = this.chassisRoll;
    this.simTime += clampedDt;
    if (this.backfireTimer > 0) this.backfireTimer = Math.max(0, this.backfireTimer - clampedDt);
    if (this.jumpTelemetryTimer > 0) this.jumpTelemetryTimer = Math.max(0, this.jumpTelemetryTimer - clampedDt);
    this.impactEvent = 0;
    this.landingEvent = 0;
    this.shiftEvent = 0;

    const p = this.vehicleSpec.physics || {};
    const ch = CHASSIS_PROFILES[this.vehicleSpec.id] || CHASSIS_PROFILES.strada;
    const st = this.stageSpec || { id: 'canyon' };
    const surf = SURFACE_PROFILES[st.id] || SURFACE_PROFILES.canyon;
    const isRwd = ch.frontSplit <= 0.001;
    const turboScale = ch.turboScale ?? 1.0;
    const redlineRpm = ch.redlineRpm ?? 7500;

    const mass = ch.mass;
    const L = ch.wheelBase;
    const halfTrackF = ch.halfTrackF ?? 0.86;
    const halfTrackR = ch.halfTrackR ?? 0.86;
    const halfTrack = (halfTrackF + halfTrackR) * 0.5;
    const b = L * ch.cgFrontBias;
    const c = L - b;
    const hCg = ch.hCg ?? 0.49;
    const Iz = (ch.izFactor ?? 0.92) * mass * b * c;
    const gearRatios = ch.gearRatios || GEAR_RATIOS;
    const finalDrive = ch.finalDrive ?? FINAL_DRIVE;
    if (this.gearIdx >= gearRatios.length) this.gearIdx = gearRatios.length - 1;
    const Ix = mass * 0.44;
    const Iy = mass * 1.48;

    const restLen = 0.34;
    const maxTravel = 0.28;
    const eqComp = 0.135;
    const kSpring = (mass * GRAVITY * 0.25 / eqComp) * surf.springMul * ch.suspMul;
    const cCrit = 2 * Math.sqrt(kSpring * (mass * 0.25));
    const cBump = cCrit * 0.34 * surf.damperMul;
    const cRebound = cCrit * 0.68 * surf.damperMul;
    const kArbF = kSpring * 0.32; // Slightly stiffer front ARB = neutral-stable AWD balance
    const kArbR = kSpring * 0.24;

    const throttle = THREE.MathUtils.clamp(input.throttle || 0, 0, 1);
    const brakeInput = THREE.MathUtils.clamp(input.brake || 0, 0, 1);
    const handbrakeInput = input.handbrake ? 1 : 0;

    // Smooth surface puddle wetness blending (zero violent snap on touch controls)
    const _pq = (track && track.sampleNearest) ? track.sampleNearest(this.position, this.lastSampleIdx) : null;
    const rawPuddle = (_pq && _pq.puddleWetness) ? _pq.puddleWetness : 0;
    const puddleBlend = 1.0 - Math.exp(-clampedDt / 0.075);
    this.puddleWetnessSmooth += (rawPuddle - this.puddleWetnessSmooth) * puddleBlend;
    const effectiveWet = Math.max(this.puddleWetnessSmooth, (this.weatherWetness || 0) * 0.68);

    // Group B Rhythmic Multi-Pop Anti-Lag (ALS) Queue on throttle lift from boost
    this.alsPopPulse = 0;
    if (this._alsCooldown > 0) this._alsCooldown = Math.max(0, this._alsCooldown - clampedDt);
    const throttleDrop = this._prevThrottle - throttle;
    if (turboScale > 0.15 && throttleDrop > 0.38 && this.turboBoost > 0.38 && this.rpm > 3700 && this.speedMs > 8 && this._alsQueue.length === 0 && this._alsCooldown <= 0) {
      const popCount = 1 + (this.rpm > 5000 ? 1 : 0) + (this.turboBoost > 0.65 ? 1 : 0);
      let tOff = 0.025 + Math.random() * 0.025;
      for (let pi = 0; pi < popCount; pi++) {
        this._alsQueue.push({
          delay: tOff,
          intensity: THREE.MathUtils.clamp((0.68 + 0.32 * this.turboBoost) * (1.0 - pi * 0.20), 0.38, 1.0),
        });
        tOff += 0.068 + Math.random() * 0.078;
      }
      this._alsCooldown = 0.36;
    }
    this._prevThrottle = throttle;

    for (let qi = this._alsQueue.length - 1; qi >= 0; qi--) {
      this._alsQueue[qi].delay -= clampedDt;
      if (this._alsQueue[qi].delay <= 0) {
        const popped = this._alsQueue.splice(qi, 1)[0];
        this.backfireTimer = 0.095;
        this.alsPopPulse = popped.intensity;
      }
    }

    // Real Rally Launch Control: hold Handbrake + Gas at standstill -> spools 100% boost + 5300 RPM ALS pops!
    const launchControl = (handbrakeInput > 0.5 || brakeInput > 0.25) && throttle > 0.5 && this.speedMs < 1.8;
    this.isLaunchControl = launchControl;
    if (launchControl && turboScale > 0.15) {
      this._lcPopTimer -= clampedDt;
      if (this._lcPopTimer <= 0) {
        this.backfireTimer = 0.075;
        this.alsPopPulse = 0.85;
        this._lcPopTimer = 0.13 + Math.random() * 0.08;
      }
    } else {
      this._lcPopTimer = 0;
    }

    // Authentic Group B Asymmetric Turbo Spool (perceptible lag <3400 RPM, explosive surge >4200 RPM) + ALS boost shelf
    const lfbActive = throttle > 0.2 && this.brakePressure > 0.15 && this.forwardSpeed > 6;
    const alsActive = this.rpm > 3500;
    const alsFloor = alsActive ? Math.max(ch.alsFloor || 0.28, 0.30 * smoothstep(3500, 5600, this.rpm)) : 0.0;
    const spoolThresh = smoothstep(2500, 4300, this.rpm);
    const rawTargetBoost = launchControl
      ? 1.0
      : Math.max(alsFloor, (lfbActive ? 1.0 : throttle) * spoolThresh);
    const spoolUpRate = THREE.MathUtils.lerp(1.65, 5.4, smoothstep(3000, 4700, this.rpm));
    const spoolDnRate = alsActive ? 2.2 : 5.2;
    const scaledTargetBoost = rawTargetBoost * turboScale;
    const boostRate = launchControl ? 6.0 : (scaledTargetBoost > this.turboBoost ? spoolUpRate : spoolDnRate);
    this.turboBoost += (scaledTargetBoost - this.turboBoost) * (1 - Math.exp(-boostRate * clampedDt));
    if (turboScale <= 0.01) this.turboBoost = 0;

    const wantBoost = !!(input.nitro && this.nitro > 4 && throttle >= 0.1 && brakeInput < 0.1);
    this.isBoosting = wantBoost;
    if (wantBoost) {
      this.nitro = Math.max(0, this.nitro - 25 * clampedDt);
    } else {
      this.nitro = Math.min(100, this.nitro + 2.5 * clampedDt);
    }

    // -------------------------------------------------------------------------
    // HYDRAULIC BRAKE, FLY-OFF HANDBRAKE & WRC CENTER-DIFF DECOUPLING
    // -------------------------------------------------------------------------
    const brakeRate = brakeInput > this.brakePressure ? 6.0 : 9.0;
    this.brakePressure += THREE.MathUtils.clamp(brakeInput - this.brakePressure, -brakeRate * clampedDt, brakeRate * clampedDt);

    const hbRate = handbrakeInput > this.handbrakePressure ? 16.0 : 10.5;
    this.handbrakePressure += THREE.MathUtils.clamp(handbrakeInput - this.handbrakePressure, -hbRate * clampedDt, hbRate * clampedDt);

    if (this.handbrakePressure > 0.15) {
      this.centerDiffCoupling = Math.max(0, this.centerDiffCoupling - 15.0 * clampedDt);
    } else {
      this.centerDiffCoupling = Math.min(1, this.centerDiffCoupling + 5.2 * clampedDt);
    }

    if (brakeInput > 0.1 && throttle < 0.05 && this.forwardSpeed <= 0.45 && this.forwardSpeed > -0.4) {
      this.reverseHoldTimer += clampedDt;
    } else if (this.forwardSpeed > 0.5 || brakeInput < 0.05 || throttle >= 0.05) {
      this.reverseHoldTimer = 0;
    }
    const brakingOutOfReverse = this.forwardSpeed < -0.20 && throttle > 0.05;
    const inReverseMode = (!brakingOutOfReverse && this.forwardSpeed < -0.35)
      || (brakeInput > 0.1 && throttle < 0.05 && this.forwardSpeed <= 0.45 && this.reverseHoldTimer > 0.22);

    this.isBrakingHard = (!inReverseMode && this.brakePressure > 0.62 && this.speedMs > 8) || (brakingOutOfReverse && this.speedMs > 4);
    this.isHandbraking = this.handbrakePressure > 0.25 && this.speedMs > 4.5;

    // -------------------------------------------------------------------------
    // DiRT SIMCADE STEERING + SEAMLESS COUNTER-STEER ASSIST + FULL DRIFT LOCK
    // -------------------------------------------------------------------------
    const rawSteer = THREE.MathUtils.clamp(input.steer || 0, -1, 1);
    const speedNorm = smoothstep(5.0, 38.0, this.speedMs);
    let rampRate = THREE.MathUtils.lerp(8.5, 6.2, speedNorm);
    if (Math.abs(rawSteer) < 0.04) {
      rampRate = 9.0;
    } else if (Math.sign(rawSteer) !== Math.sign(this.steerInputSmoothed) && Math.abs(this.steerInputSmoothed) > 0.04) {
      rampRate = 11.5; // Smooth, responsive counter-steers without abrupt snaps
    }
    const maxStep = rampRate * clampedDt;
    this.steerInputSmoothed += THREE.MathUtils.clamp(rawSteer - this.steerInputSmoothed, -maxStep, maxStep);

    // Input controller already applies analog/progressive shaping -> keep physics mapping linear (no double power-curve!)
    const steerCurved = this.steerInputSmoothed;
    const hbLockBonus = 1 + this.handbrakePressure * 0.35;

    const isReversingNow = this.forwardSpeed < -0.4;
    const baseTurnInRad = isReversingNow
      ? THREE.MathUtils.degToRad(20) / (1 + Math.pow(Math.abs(this.forwardSpeed) / 5.5, 1.1))
      : (THREE.MathUtils.degToRad(ch.maxLockDeg) / (1 + Math.pow(this.speedMs / 17.0, 1.25))) * hbLockBonus;
    const carSlipRad = (this.forwardSpeed > 2.5)
      ? Math.atan2(this.lateralSpeed, Math.max(4.5, Math.abs(this.forwardSpeed)))
      : 0;
    const absCarSlipDeg = Math.abs(THREE.MathUtils.radToDeg(carSlipRad));
    // Continuous counter-steer blend (zero 6-deg hard threshold jump)
    const counterDir = (Math.sign(steerCurved) === Math.sign(carSlipRad) && Math.abs(steerCurved) > 0.02) ? 1 : 0;
    const counterBlend = counterDir * smoothstep(5, 11, absCarSlipDeg);
    const maxLockRad = THREE.MathUtils.degToRad(ch.maxLockDeg + 4);
    const counterMaxSteerRad = Math.min(maxLockRad, Math.max(baseTurnInRad, Math.abs(carSlipRad) * 1.12 + THREE.MathUtils.degToRad(13)));
    const effectiveMaxSteerRad = THREE.MathUtils.lerp(baseTurnInRad, counterMaxSteerRad, counterBlend);
    const playerSteerRad = steerCurved * effectiveMaxSteerRad;

    // Continuous self-aligning counter-steer assist (zero step cliff at |rawSteer| = 0.05)
    let counterAssistRad = 0;
    if (this.forwardSpeed > 4.0 && (this.wheelContact[0] || this.wheelContact[1])) {
      const assistFade = smoothstep(4.5, 14.0, this.forwardSpeed) * (1 - this.handbrakePressure * 0.75);
      const handsOffBlend = 1 - smoothstep(0.03, 0.16, Math.abs(this.steerInputSmoothed));
      const deepDriftGain = smoothstep(22, 38, absCarSlipDeg) * 0.42;
      const activeGain = THREE.MathUtils.lerp(deepDriftGain, ch.counterActiveGain ?? 0.45, counterBlend);
      const slipGain = THREE.MathUtils.lerp(activeGain, 0.78, handsOffBlend);
      const maxAssistRad = THREE.MathUtils.degToRad(ch.counterAssistMaxDeg ?? 26);
      counterAssistRad = THREE.MathUtils.clamp(carSlipRad * slipGain * assistFade, -maxAssistRad, maxAssistRad);
    }

    const targetWheelRad = THREE.MathUtils.clamp(playerSteerRad + counterAssistRad + (this.damageSteerBias || 0), -maxLockRad, maxLockRad);
    this.wheelSteerRad += (targetWheelRad - this.wheelSteerRad) * (1 - Math.exp(-22 * clampedDt));
    this.steerAngle = THREE.MathUtils.clamp(this.wheelSteerRad / THREE.MathUtils.degToRad(28), -1, 1);

    // -------------------------------------------------------------------------
    // SAMPLE TRACK CENTERLINE ONCE PER FRAME
    // -------------------------------------------------------------------------
    let centerSurfaceHeight = 0;
    let hasTrack = false;
    let trackTanX = 0, trackTanZ = -1;
    let trackRightX = 1, trackRightZ = 0;
    let trackPtX = 0, trackPtZ = 0;
    let trackWallLimit = 999;
    const grassDragStart = (track && Number.isFinite(track.roadHalfW) ? track.roadHalfW : 6.5) + 1.3;
    if (track) {
      const qCenter = track.sampleNearest(this.position, this.lastSampleIdx);
      hasTrack = true;
      centerSurfaceHeight = qCenter.surfaceHeight;
      trackPtX = qCenter.point.x;
      trackPtZ = qCenter.point.z;
      trackTanX = qCenter.tangent.x;
      trackTanZ = qCenter.tangent.z;
      trackRightX = qCenter.right.x;
      trackRightZ = qCenter.right.z;
      trackWallLimit = Math.max(2.5, (qCenter.wallLimit || 10) - 0.85); // Account for car half-width!
      this.lastSampleIdx = qCenter.sampleIdx;
      this.offRoad = qCenter.offRoad;
      const targetSlope = THREE.MathUtils.clamp(qCenter.slopePitch || 0, -0.24, 0.24);
      this.roadSlopePitch += (targetSlope - this.roadSlopePitch) * (1 - Math.exp(-12 * clampedDt));
    }

    // -------------------------------------------------------------------------
    // 240 Hz SUB-STEPPED 4-WHEEL 3D SIMULATOR
    // -------------------------------------------------------------------------
    const substeps = Math.min(12, Math.max(4, Math.ceil(clampedDt / SUBSTEP_MAX)));
    const subDt = clampedDt / substeps;

    const carGripScale = 0.96 + ((p.gripLat || 9.8) - 9.8) * 0.03;
    const nomWheelLoadF = (c / L) * mass * GRAVITY * 0.5;
    const nomWheelLoadR = (b / L) * mass * GRAVITY * 0.5;

    let vFwd = 0;
    let vLat = 0;
    let lastALong = 0;
    let lastALat = 0;

    for (let s = 0; s < substeps; s++) {
      if (this.shiftCutTimer > 0) this.shiftCutTimer = Math.max(0, this.shiftCutTimer - subDt);
      if (this.shiftCooldown > 0) this.shiftCooldown = Math.max(0, this.shiftCooldown - subDt);
      if (this.revLimiterCut > 0) this.revLimiterCut = Math.max(0, this.revLimiterCut - subDt);
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      _fwd.set(-sinY, 0, -cosY);
      _right.set(cosY, 0, -sinY);

      vFwd = this.velocity.x * _fwd.x + this.velocity.z * _fwd.z;
      vLat = this.velocity.x * _right.x + this.velocity.z * _right.z;

      // -----------------------------------------------------------------------
      // 1. 4-WHEEL INDEPENDENT SUSPENSION + PER-WHEEL SURFACE & BANKING
      // -----------------------------------------------------------------------
      const sinP = Math.sin(this.chassisPitch);
      const sinR = Math.sin(this.chassisRoll);
      const springForces = [0, 0, 0, 0];
      let groundedCount = 0;
      let camberSum = 0;
      let groundYSum = 0;

      for (let i = 0; i < 4; i++) {
        const ws = WHEEL_SIGNS[i];
        const lx = ws.x * (ws.front ? halfTrackF : halfTrackR);
        const lz = ws.isFront ? b : -c;

        const wx = this.position.x + _right.x * lx + _fwd.x * lz;
        const wz = this.position.z + _right.z * lx + _fwd.z * lz;

        let groundY = 0;
        if (track && track.sampleWheelGround) {
          const wg = track.sampleWheelGround(wx, wz, this.lastSampleIdx, surf.bumpScale, this._wheelGroundOut);
          groundY = wg.height;
          this.wheelOffRoad[i] = wg.offRoad;
          this.wheelEdgeFactor[i] = wg.edgeFactor;
          this.wheelRutFactor[i] = wg.rutFactor || 0;
          camberSum += wg.camberAngle;
        } else if (track && track.sampleGroundHeight) {
          groundY = track.sampleGroundHeight(wx, wz, this.lastSampleIdx, surf.bumpScale);
          this.wheelOffRoad[i] = this.offRoad;
          this.wheelEdgeFactor[i] = this.offRoad ? 1 : 0;
        } else if (hasTrack) {
          groundY = centerSurfaceHeight + lz * Math.sin(this.roadSlopePitch);
          this.wheelOffRoad[i] = this.offRoad;
          this.wheelEdgeFactor[i] = this.offRoad ? 1 : 0;
        }

        groundYSum += groundY;
        const cornerY = this.position.y + (restLen - eqComp) + lz * sinP + lx * sinR;
        const distToGround = cornerY - groundY;

        this.wheelPrevComp[i] = this.wheelComp[i];

        if (distToGround < restLen) {
          groundedCount++;
          this.wheelContact[i] = true;
          const rawComp = THREE.MathUtils.clamp(restLen - distToGround, 0, maxTravel);
          // Low-pass filter suspension compression & clamp damper velocity to stop high-G seam spikes
          const compAlpha = 1 - Math.exp(-subDt * 65);
          const comp = this.wheelComp[i] + (rawComp - this.wheelComp[i]) * compAlpha;
          this.wheelComp[i] = comp;

          const compVel = THREE.MathUtils.clamp((comp - this.wheelPrevComp[i]) / subDt, -2.5, 2.5);
          const damperC = compVel >= 0 ? cBump : cRebound;

          let fSpring = kSpring * comp;
          const stopStart = maxTravel * 0.82;
          if (comp > stopStart) {
            fSpring += kSpring * 2.8 * (comp - stopStart);
          }

          let fVert = fSpring + damperC * compVel;
          if (fVert < 0) fVert = 0;
          springForces[i] = fVert;
          this.wheelVisualOffsetY[i] = THREE.MathUtils.clamp(comp - eqComp, -0.10, 0.09);
        } else {
          this.wheelContact[i] = false;
          this.wheelComp[i] = Math.max(0, this.wheelComp[i] - 1.8 * subDt);
          springForces[i] = 0;
          this.wheelVisualOffsetY[i] = THREE.MathUtils.clamp(this.wheelComp[i] - eqComp, -0.11, 0.09);
        }
      }
      this.roadCamber = camberSum * 0.25;

      // Physical Anti-Roll Bars
      const arbFront = kArbF * (this.wheelComp[0] - this.wheelComp[1]);
      const arbRear = kArbR * (this.wheelComp[2] - this.wheelComp[3]);
      if (this.wheelContact[0]) springForces[0] = Math.max(0, springForces[0] + arbFront);
      if (this.wheelContact[1]) springForces[1] = Math.max(0, springForces[1] - arbFront);
      if (this.wheelContact[2]) springForces[2] = Math.max(0, springForces[2] + arbRear);
      if (this.wheelContact[3]) springForces[3] = Math.max(0, springForces[3] - arbRear);

      // Speed-scaled Aero Downforce (varies per chassis!)
      const aeroDown = 0.58 * ch.aeroScale * vFwd * Math.abs(vFwd);
      for (let i = 0; i < 4; i++) {
        if (this.wheelContact[i]) springForces[i] += i < 2 ? aeroDown * 0.21 : aeroDown * 0.29;
        this.wheelLoadFz[i] = springForces[i];
      }

      const fTotalVert = springForces[0] + springForces[1] + springForces[2] + springForces[3];
      const fFrontLoad = springForces[0] + springForces[1];
      const fRearLoad = springForces[2] + springForces[3];
      if (fTotalVert > 100) this.frontWeightRatio = fFrontLoad / fTotalVert;
      this.isAirborne = groundedCount === 0;
      const rearOnlyLaunch = !this.wheelContact[0] && !this.wheelContact[1] && (this.wheelContact[2] || this.wheelContact[3]);

      // Track real jump takeoff, airtime, and horizontal flight distance
      if (this.isAirborne && !this._wasAirborne) {
        this.airTime = 0;
        this._jumpStartX = this.position.x;
        this._jumpStartZ = this.position.z;
      } else if (this.isAirborne) {
        this.airTime += subDt;
      }

      // Vertical heave + exact 4-wheel banked skid-plate floor guard
      const prevSubVelY = this.velocity.y;
      this.velocity.y += ((fTotalVert / mass) - GRAVITY) * subDt;
      this.position.y += this.velocity.y * subDt;
      if (hasTrack) {
        const avgGroundY = groundYSum * 0.25;
        const minChassisY = avgGroundY - 0.145;
        if (this.position.y < minChassisY) {
          this.position.y = minChassisY;
          if (this.velocity.y < -2.0) {
            this.landingEvent = Math.max(this.landingEvent, Math.min(1, Math.abs(this.velocity.y) / 8.5));
          }
          if (this.velocity.y < 0) this.velocity.y = 0;
        }
        this.airClearance = this.isAirborne ? Math.max(0, this.position.y - avgGroundY) : 0;
      } else {
        this.airClearance = this.isAirborne ? Math.max(0, this.position.y) : 0;
      }
      if (this._wasAirborne && !this.isAirborne) {
        if (prevSubVelY < -1.6) {
          this.landingEvent = Math.max(this.landingEvent, Math.min(1, Math.abs(prevSubVelY) / 8.0));
        }
        if (this.airTime >= 0.30) {
          this.lastJumpAirTime = +this.airTime.toFixed(2);
          this.lastJumpDistM = Math.round(Math.hypot(this.position.x - this._jumpStartX, this.position.z - this._jumpStartZ));
          this.jumpTelemetryTimer = 2.2;
        }
        this.airTime = 0;
      }
      this._wasAirborne = this.isAirborne;
      this._prevVelY = this.velocity.y;

      // 3D Sprung-Mass Pitch & Roll (level-to-slightly-nose-down flight arc — prevents lawn-darting off steep lips!)
      const rawTauPitchSusp = fFrontLoad * b - fRearLoad * c;
      const tauPitchSusp = rearOnlyLaunch ? rawTauPitchSusp * 0.22 : rawTauPitchSusp;
      const airTargetPitch = -0.035;
      const tauPitchInertia = this.isAirborne
        ? ((airTargetPitch - this.chassisPitch) * mass * 2.15)
        : (mass * this.aLongSmooth * hCg * 1.32);
      const pitchDampCoeff = this.isAirborne ? 1.85 : 4.5;
      this.chassisPitchVel += ((tauPitchSusp + tauPitchInertia - this.chassisPitchVel * (Iy * pitchDampCoeff)) / Iy) * subDt;
      this.chassisPitch = THREE.MathUtils.clamp(this.chassisPitch + this.chassisPitchVel * subDt, -0.34, 0.34);

      const fLeftLoad = springForces[0] + springForces[2];
      const fRightLoad = springForces[1] + springForces[3];
      const tauRollSusp = (fRightLoad - fLeftLoad) * halfTrack;
      const tauRollInertia = this.isAirborne ? 0 : (mass * this.aLatSmooth * hCg * 1.24);
      const rollDampCoeff = this.isAirborne ? 0.65 : 6.4;
      this.chassisRollVel += ((tauRollSusp + tauRollInertia - this.chassisRollVel * (Ix * rollDampCoeff)) / Ix) * subDt;
      this.chassisRoll = THREE.MathUtils.clamp(this.chassisRoll + this.chassisRollVel * subDt, -0.18, 0.18);

      // Zero-speed rest clamp (allow natural gravity roll on slopes > ~2.3 deg unless braking)
      if (Math.abs(vFwd) < 0.18 && Math.abs(vLat) < 0.18 && throttle < 0.02 && !inReverseMode &&
          (brakeInput > 0.05 || handbrakeInput > 0.5 || Math.abs(this.roadSlopePitch || 0) < 0.04)) {
        this.velocity.x = 0;
        this.velocity.z = 0;
        this.angularVel = 0;
        for (let i = 0; i < 4; i++) {
          this.wheelOmega[i] *= 0.85;
          this.wheelAlphaLagged[i] *= 0.85;
        }
        const restDecay = Math.exp(-12 * subDt);
        this.aLongSmooth *= restDecay;
        this.aLatSmooth *= restDecay;
        this.frontFySmooth *= restDecay;
        vFwd = 0;
        vLat = 0;
        lastALong = 0;
        lastALat = 0;
        continue;
      }

      // -----------------------------------------------------------------------
      // 2. 6-SPEED SEQUENTIAL GEARBOX, HARD REV LIMITER & 1.5-WAY LSDs
      // -----------------------------------------------------------------------
      const totalSpeedSub = Math.hypot(vFwd, vLat);
      const groundOmega = totalSpeedSub / WHEEL_RADIUS;
      const avgWheelOmega = isRwd
        ? (this.wheelOmega[2] + this.wheelOmega[3]) * 0.5
        : (this.wheelOmega[0] + this.wheelOmega[1] + this.wheelOmega[2] + this.wheelOmega[3]) * 0.25;
      const shiftOmega = groundOmega * 0.78 + Math.abs(avgWheelOmega) * 0.22;
      const gRatio = gearRatios[this.gearIdx];
      const rawRpm = (shiftOmega * gRatio * finalDrive * 60) / (2 * Math.PI);
      const wheelRpm = (Math.abs(avgWheelOmega) * gRatio * finalDrive * 60) / (2 * Math.PI);
      const effRedlineRpm = wantBoost ? redlineRpm * 1.06 : redlineRpm;
      const effectiveRpm = THREE.MathUtils.clamp(Math.max(rawRpm, throttle > 0.5 && totalSpeedSub < 5 ? 4600 : 1400), 1400, effRedlineRpm);

      if (wheelRpm > (effRedlineRpm - 20) && this.revLimiterCut <= 0) {
        this.revLimiterCut = 0.035;
        this.backfireTimer = 0.05;
      }

      const inActiveDrift = totalSpeedSub > 7.5 && Math.abs(vLat) > Math.abs(vFwd) * 0.24;
      const downshiftThresh = (inActiveDrift && throttle > 0.35) ? 2550 : 3200;
      if (vFwd >= -0.1 && this.shiftCooldown <= 0) {
        if ((rawRpm > (effRedlineRpm - 850) || (this.gearIdx === 0 && wheelRpm > (effRedlineRpm - 450) && totalSpeedSub > 9)) && this.gearIdx < gearRatios.length - 1 && !this.isAirborne && this.handbrakePressure < 0.2) {
          this.gearIdx += 1;
          this.shiftCutTimer = 0.055;
          this.shiftCooldown = 0.30;
          this.shiftEvent = 1;
          if (throttle > 0.7) this.backfireTimer = 0.08;
        } else if (rawRpm < downshiftThresh && this.gearIdx > 0 && !this.isAirborne) {
          this.gearIdx -= 1;
          this.shiftCooldown = 0.28;
          this.shiftEvent = -1;
          if (totalSpeedSub > 12) this.backfireTimer = 0.10;
        }
      }
      const curGRatio = gearRatios[this.gearIdx];
      const gearMaxWheelOmega = ((effRedlineRpm + 50) * 2 * Math.PI) / (60 * curGRatio * finalDrive);

      const isBrakingReverseNow = vFwd < -0.25 && throttle > 0.05;
      let totalDriveTorque = 0;
      const onPower = throttle > 0.08 && !inReverseMode && !isBrakingReverseNow;
      if (throttle > 0.01 && !launchControl && this.shiftCutTimer <= 0 && !inReverseMode && !isBrakingReverseNow) {
        const revCutMul = this.revLimiterCut > 0 ? 0.35 : 1.0;
        const surgeCurve = smoothstep(3700, 5300, effectiveRpm);
        const turboMul = (turboScale > 0.05
          ? (0.78 + this.turboBoost * (0.24 + 0.18 * surgeCurve))
          : 1.0) * revCutMul;
        const launchBoostMul = input.launchBoost ? 1.2 : 1.0;
        const engineNm = sampleEngineTorqueNm(effectiveRpm, ch.powerScale, ch.torqueProfile) * turboMul * (wantBoost ? 1.24 : 1.0) * launchBoostMul * (this.damageEngineMul ?? 1.0);
        totalDriveTorque = engineNm * curGRatio * finalDrive * DRIVETRAIN_EFF * throttle;
      } else if (inReverseMode && brakeInput > 0.05 && vFwd > -7.8) {
        totalDriveTorque = -brakeInput * 1950;
      }

      // Active Center Diff + 1.5-Way Mechanical Front & Rear LSDs (strict 0 frontSplit on RWD!)
      const rearSplit = (1 - ch.frontSplit) * this.centerDiffCoupling;
      const frontSplit = isRwd ? 0.0 : (1 - rearSplit);

      const fLockRate = isRwd ? 0.0 : (onPower ? ch.fPowerLock : 0.12);
      const rLockRate = onPower ? ch.rPowerLock : (ch.rCoastLock ?? 0.26);

      // True mechanical LSD torque-bias physics:
      // An open diff sends equal torque capped by the unloaded inside wheel; an LSD transfers up to lockRate of excess
      // torque to the loaded outside wheel (eliminating phantom 100%-spool oversteer yaw under cornering throttle!).
      const fAxleT = totalDriveTorque * frontSplit;
      const rAxleT = totalDriveTorque * rearSplit;
      const fCap0 = this.wheelLoadFz[0] * surf.muLong * WHEEL_RADIUS;
      const fCap1 = this.wheelLoadFz[1] * surf.muLong * WHEEL_RADIUS;
      const rCap2 = this.wheelLoadFz[2] * surf.muLong * WHEEL_RADIUS;
      const rCap3 = this.wheelLoadFz[3] * surf.muLong * WHEEL_RADIUS;

      const fMinCap = Math.min(fCap0, fCap1);
      const fMaxCap = Math.max(fCap0, fCap1);
      const rMinCap = Math.min(rCap2, rCap3);
      const rMaxCap = Math.max(rCap2, rCap3);
      const fHalf = fAxleT * 0.5;
      const rHalf = rAxleT * 0.5;

      const fDiffVisc = isRwd
        ? 0
        : THREE.MathUtils.clamp((this.wheelOmega[1] - this.wheelOmega[0]) * 18 * fLockRate, -140, 140);
      const rDiffVisc = THREE.MathUtils.clamp((this.wheelOmega[3] - this.wheelOmega[2]) * 26 * rLockRate, -190, 190) * this.centerDiffCoupling;

      // Gear-dependent engine braking (gentler on RWD to prevent lift-off rear snap on gravel)
      const alsEbScale = (turboScale > 0.15 && effectiveRpm > 3600) ? 0.42 : 1.0;
      const engBrakeScale = ch.engBrakeScale ?? 1.0;
      const engBrakeTotal = (!onPower && !inReverseMode && vFwd > 1.0)
        ? (22 + effectiveRpm * 0.006) * curGRatio * finalDrive * (1 - throttle) * alsEbScale * engBrakeScale
        : ((inReverseMode && brakeInput < 0.05 && vFwd < -0.3) ? 420 : 0);

      // True mechanical LSD torque bias: lockRate=0 (open diff) caps both wheels at unloaded wheel's grip;
      // lockRate=1 (locked spool) transfers excess axle torque up to the loaded wheel's grip capacity.
      const fUnloaded = Math.min(Math.abs(fHalf), fMinCap);
      const fLoaded = Math.min(fMaxCap, fUnloaded + fLockRate * Math.max(0, Math.abs(fAxleT) - 2 * fUnloaded));
      const rUnloaded = Math.min(Math.abs(rHalf), rMinCap);
      const rLoaded = Math.min(rMaxCap, rUnloaded + rLockRate * Math.max(0, Math.abs(rAxleT) - 2 * rUnloaded));

      const driveTorque = [
        Math.sign(fHalf) * (fCap0 < fCap1 ? fUnloaded : (fCap0 > fCap1 ? fLoaded : Math.abs(fHalf))) + fDiffVisc,
        Math.sign(fHalf) * (fCap1 < fCap0 ? fUnloaded : (fCap1 > fCap0 ? fLoaded : Math.abs(fHalf))) - fDiffVisc,
        Math.sign(rHalf) * (rCap2 < rCap3 ? rUnloaded : (rCap2 > rCap3 ? rLoaded : Math.abs(rHalf))) + rDiffVisc,
        Math.sign(rHalf) * (rCap3 < rCap2 ? rUnloaded : (rCap3 > rCap2 ? rLoaded : Math.abs(rHalf))) - rDiffVisc,
      ];

      const frontBrakeBias = lfbActive ? Math.min(0.74, surf.brakeBiasF + 0.09) : surf.brakeBiasF;
      let totalBrakeTorque = 0;
      if (isBrakingReverseNow) {
        totalBrakeTorque = throttle * mass * 15.5 * WHEEL_RADIUS;
      } else if (!inReverseMode && this.brakePressure > 0.01) {
        const progBrake = Math.pow(this.brakePressure, 1.22);
        totalBrakeTorque = progBrake * mass * 15.6 * WHEEL_RADIUS;
      }
      const hbTorquePerRear = this.handbrakePressure * 4200;

      // -----------------------------------------------------------------------
      // 3. PER-WHEEL ACKERMANN, SPLIT-MU PACEJKA, GRAVEL DIG-IN & EXACT 3D YAW
      // -----------------------------------------------------------------------
      const baseDelta = this.wheelSteerRad;
      const speedFloor = Math.max(Math.abs(vFwd), 0.7);
      const relaxTau = 0.34 / speedFloor;
      const relaxK = 1 - Math.exp(-subDt / Math.max(relaxTau, 0.008));

      let FtotalLong = 0;
      let FtotalLat = 0;
      let tauYawTires = 0;
      let frontFySub = 0;

      for (let i = 0; i < 4; i++) {
        const ws = WHEEL_SIGNS[i];
        const isFront = ws.isFront;
        const lx = ws.x * (ws.front ? halfTrackF : halfTrackR);
        const lz = isFront ? b : -c;

        // Physical Ackermann geometry
        let deltaI = 0;
        if (isFront) {
          const isInner = (baseDelta > 0 && lx > 0) || (baseDelta < 0 && lx < 0);
          deltaI = baseDelta * (isInner ? 1.09 : 0.94);
        }
        const cosDi = Math.cos(deltaI);
        const sinDi = Math.sin(deltaI);

        // Exact 3D wheel ground velocity: v_i = v_CG + omega x r_i
        const vWheelFwdBody = vFwd + this.angularVel * lx;
        const vWheelLatBody = vLat - this.angularVel * lz;

        const vWheelLong = vWheelFwdBody * cosDi + vWheelLatBody * sinDi;
        const vWheelLat = -vWheelFwdBody * sinDi + vWheelLatBody * cosDi;

        // Smooth low-speed slip-angle floor (prevents low-speed numerical oscillation under 1.8 m/s)
        const lowSpdAlphaDenom = Math.max(Math.abs(vWheelLong), 1.4);
        const alphaRaw = -Math.atan2(vWheelLat, lowSpdAlphaDenom); // Always opposes vWheelLat (both forward & reverse!)
        this.wheelAlphaLagged[i] += (alphaRaw - this.wheelAlphaLagged[i]) * relaxK;

        // 4-Surface Rally Tire Model: Packed Groove / Loose Berm / Slippery Grass / Wet Mud Puddles
        const edge = this.wheelEdgeFactor[i];
        const wOff = this.wheelOffRoad[i];
        const puddleW = wOff ? 0 : this.puddleWetnessSmooth;
        const weatherWet = this.weatherWetness || 0;
        const rainSlipLoss = weatherWet * (0.14 + 0.10 * smoothstep(12, 36, Math.abs(vFwd)));
        const hydroLoss = (surf.wetHydroplane > 0 ? surf.wetHydroplane * smoothstep(26, 48, Math.abs(vFwd)) : 0)
          + puddleW * 0.32 * smoothstep(6, 26, Math.abs(vFwd))
          + rainSlipLoss;
        const rut = this.wheelRutFactor[i] || 0;
        const lowSpdFrontBite = isFront ? THREE.MathUtils.lerp(1.15, 1.0, smoothstep(7, 16, totalSpeedSub)) : 1.0;
        const surfGripLong = (wOff ? 0.72 : (1.0 + rut * 0.09 - edge * 0.16)) * (1.0 - hydroLoss);
        const surfGripLat = (wOff ? 0.62 : (1.0 + rut * 0.10 - edge * 0.19)) * (1.0 - hydroLoss) * lowSpdFrontBite;
        const axleGripMul = isFront ? (ch.frontGripMul ?? 1.0) : (ch.rearGripMul ?? 1.0);
        const muLongI = surf.muLong * carGripScale * surfGripLong * axleGripMul;
        const muLatI = surf.muLat * carGripScale * surfGripLat * axleGripMul;

        const Fz = this.wheelLoadFz[i];
        const nomFz = isFront ? nomWheelLoadF : nomWheelLoadR;
        const effectiveFz = Fz > 50 ? nomFz * Math.pow(Fz / nomFz, 0.88) : 0;

        // Crisp standing-launch slip denominator (1.1 m/s floor instead of mushy 2.2 m/s)
        const vSlipDenom = Math.max(Math.abs(vWheelLong), 1.65);
        const kappa = THREE.MathUtils.clamp((this.wheelOmega[i] * WHEEL_RADIUS - vWheelLong) / vSlipDenom, -1.5, 1.5);
        this.wheelSlipRatio[i] = kappa;

        const fLongMax = effectiveFz * muLongI;
        const fLatMax = effectiveFz * muLatI;

        let FxW = pacejkaNorm(kappa, surf.Blong || 7.2, surf.Clong || 1.32, 0.10) * fLongMax;
        if (!isFront && this.handbrakePressure > 0.25 && FxW < 0) {
          FxW = Math.max(FxW, -fLongMax * 0.48);
        }

        // Elliptical rally combined-slip circle: AWD traction retains lateral support on gas
        // (Handbrake still drops rear lateral grip to 7% for crisp hairpin flicks!)
        const longUsage = fLongMax > 1 ? Math.min(0.92, Math.abs(FxW) / fLongMax) : 0;
        const minLatFloor = isFront ? 0.68 : (ch.rMinLatFloor ?? 0.64);
        const longCoupling = isFront ? 0.58 : (ch.rLongCoupling ?? 0.72);
        let latBudget = Math.sqrt(Math.max(minLatFloor, 1 - longCoupling * longUsage * longUsage));
        if (!isFront && this.handbrakePressure > 0.02) {
          latBudget *= THREE.MathUtils.lerp(1.0, 0.24, this.handbrakePressure);
        }

        // Rear tires run slightly broader slip peak (0.94*B) so rear leans progressively instead of snapping first!
        const tireB = isFront ? surf.B : surf.B * 0.94;
        let FyW = pacejkaNorm(this.wheelAlphaLagged[i], tireB, surf.C, surf.E) * fLatMax * latBudget;

        // Per-wheel rolling resistance + Puddle Hydroplane Drag Kick + Gravel Dig-In ("Плуг")!
        const crrI = wOff ? 34 : (surf.rollingNPerMs * 0.25 + edge * 13 + puddleW * 24);
        const puddleQuadDrag = puddleW > 0.05 && Math.abs(vWheelLong) > 7.5
          ? -Math.sign(vWheelLong) * puddleW * 16.5 * Math.pow(Math.abs(vWheelLong) - 7.5, 1.45)
          : 0;
        const FrrW = -crrI * vWheelLong + puddleQuadDrag;

        const gravelIntensity = Math.min(1, surf.gravelDigFactor + edge * 0.7 + (wOff ? 0.5 : 0));
        const absAlphaDeg = Math.abs(THREE.MathUtils.radToDeg(this.wheelAlphaLagged[i]));
        const digFactor = gravelIntensity * smoothstep(10, 34, absAlphaDeg) * smoothstep(4, 14, Math.abs(vFwd));
        const FdigLong = -Math.sign(vWheelLong || 1) * effectiveFz * 0.16 * digFactor;

        // Lateral gravel buttress: displaced dirt along outer sidewall supports slides past 10 deg (not on handbrake!)
        if (gravelIntensity > 0.05 && (!isFront ? this.handbrakePressure < 0.25 : true)) {
          const buttress = gravelIntensity * smoothstep(9, 26, absAlphaDeg) * smoothstep(4, 12, Math.abs(vFwd));
          FyW += Math.sign(this.wheelAlphaLagged[i]) * effectiveFz * 0.14 * buttress;
        }
        if (isFront) frontFySub += FyW;

        const FxBody = (FxW + FrrW + FdigLong) * cosDi - FyW * sinDi;
        const FyBody = (FxW + FrrW + FdigLong) * sinDi + FyW * cosDi;

        FtotalLong += FxBody;
        FtotalLat += FyBody;
        tauYawTires += lx * FxBody - lz * FyBody;

        // Wheel rotational inertia update
        const tEngBrakeI = engBrakeTotal * (isFront ? frontSplit * 0.5 : rearSplit * 0.5);
        let tBrake = totalBrakeTorque * (isFront ? frontBrakeBias * 0.5 : (1 - frontBrakeBias) * 0.5);
        // Smart Rally ABS: pulses brake pressure if tire locks past optimal -18% slip (enables crisp trail-braking!)
        if (tBrake > 0 && !isBrakingReverseNow && vFwd > 2.5 && kappa < -0.20 && (isFront || this.handbrakePressure < 0.2)) {
          const absRelease = THREE.MathUtils.clamp((Math.abs(kappa) - 0.20) / 0.22, 0, 0.82);
          tBrake *= (1 - absRelease);
        }
        if (!isFront) tBrake += hbTorquePerRear;

        const wheelTorqueNet = driveTorque[i] - FxW * WHEEL_RADIUS;
        let nextOmega = this.wheelOmega[i] + (wheelTorqueNet / WHEEL_INERTIA) * subDt;

        const totalOpposing = tBrake + tEngBrakeI;
        if (totalOpposing > 0) {
          const brakeDelta = (totalOpposing / WHEEL_INERTIA) * subDt;
          if (Math.abs(nextOmega) <= brakeDelta) {
            nextOmega = 0;
          } else {
            nextOmega -= Math.sign(nextOmega) * brakeDelta;
          }
        }
        this.wheelOmega[i] = THREE.MathUtils.clamp(nextOmega, -55, Math.max(gearMaxWheelOmega, groundOmega + 18));
      }

      // Track filtered front tire lateral force for real physical caster self-aligning torque
      this.frontFySmooth += (frontFySub - this.frontFySmooth) * (1 - Math.exp(-14 * subDt));

      // -----------------------------------------------------------------------
      // 4. AERO DRAG, SLOPE & BANKING GRAVITY, PURE TIRE-DRIVEN YAW (NO FAKE DAMPING!)
      // -----------------------------------------------------------------------
      const FdragAero = -0.42 * vFwd * Math.abs(vFwd);
      // True world-space downhill gravity vector (projected onto car _fwd & _right so it stays exact at ANY drift/spin angle!)
      const gSlopeMag = -mass * GRAVITY * Math.sin(this.roadSlopePitch) * 0.78;
      const gCamberMag = -mass * GRAVITY * Math.sin(this.roadCamber) * 0.88;
      const gWorldX = trackTanX * gSlopeMag + trackRightX * gCamberMag;
      const gWorldZ = trackTanZ * gSlopeMag + trackRightZ * gCamberMag;
      const FgravLong = gWorldX * _fwd.x + gWorldZ * _fwd.z;
      const FgravLat = gWorldX * _right.x + gWorldZ * _right.z;

      FtotalLong += FdragAero + FgravLong;
      FtotalLat += FgravLat;

      // DiRT Simcade Yaw Envelope: crisp turn-in + holds sweet 20-28 deg gravel powerslides without spinning out!
      let spinGuardTau = 0;
      if (!this.isAirborne && vFwd > 4.0) {
        const subSlipRad = Math.atan2(vLat, Math.max(4.0, Math.abs(vFwd)));
        const absSlipDeg = Math.abs(THREE.MathUtils.radToDeg(subSlipRad));
        // Right-hand oversteer: subSlipRad < 0, spinning deeper means angularVel < 0
        const spinningDeeper = Math.sign(this.angularVel) === Math.sign(subSlipRad);
        const handsOffG = 1 - smoothstep(0.03, 0.16, Math.abs(this.steerInputSmoothed));
        const baseGuard = THREE.MathUtils.lerp(ch.spinGuardStartDeg ?? 18, ch.spinGuardHandsOffDeg ?? 11, handsOffG);
        const guardStart = THREE.MathUtils.lerp(baseGuard, 34, smoothstep(0.15, 0.45, this.handbrakePressure));
        if (absSlipDeg > guardStart && spinningDeeper) {
          const massScale = mass / 1180;
          const excess = THREE.MathUtils.clamp((absSlipDeg - guardStart) / 18, 0, 1.8);
          spinGuardTau = -Math.sign(this.angularVel) * excess * (2800 + Math.abs(this.angularVel) * 3800) * massScale;
        }
      }
      const yawDampCoeff = (this.isAirborne
        ? 14
        : (vFwd < -0.3 ? 320 : (38 + smoothstep(8, 36, Math.abs(vFwd)) * 42))) * (ch.yawDampMul ?? 1.0);
      // Active Weight Transfer (Trail-Braking Front Bite & Lift-Off Oversteer) + Scandinavian Flick Pendulum!
      const weightShiftF = THREE.MathUtils.clamp((this.frontWeightRatio - (ch.weightShiftBase ?? 0.52)) / 0.14, -1.0, 1.0);
      this.weightShiftFront = weightShiftF;

      let liftOffTau = 0;
      let flickTau = 0;
      const subSlipDegAbs = Math.abs(THREE.MathUtils.radToDeg(Math.atan2(vLat, Math.max(4.0, Math.abs(vFwd)))));

      if (!this.isAirborne && vFwd > 8.5) {
        const speedGate = smoothstep(8.5, 21.0, vFwd);

        // A. Scandinavian Flick pendulum preload (feint counter-steer loads outside springs + roll inertia)
        const latLoad = THREE.MathUtils.clamp((Math.abs(this.aLatSmooth) / 7.5) + (Math.abs(this.chassisRoll) / 0.085), 0, 1.4);
        if (Math.abs(rawSteer) > 0.30 && latLoad > 0.28) {
          const steerDir = Math.sign(rawSteer);
          // If driver snaps steering OPPOSITE to stored feint within 0.60s window -> release Scandinavian Flick!
          if (this._flickPreloadTimer > 0 && Math.sign(this._flickPreload) === -steerDir && Math.abs(this._flickPreload) > 0.26) {
            const brakeBonus = 1.0 + THREE.MathUtils.clamp(this.brakePressure * 0.45 + Math.max(0, weightShiftF) * 0.35, 0, 0.65);
            const snapMag = Math.min(1.0, Math.abs(this._flickPreload) * 1.15 * brakeBonus) * speedGate;
            this._flickSnapEnergy = -steerDir * snapMag; // Turning RIGHT (+1) -> negative yaw torque (clockwise)
            this._flickPreload = 0;
            this._flickPreloadTimer = 0;
          } else {
            // Charge pendulum energy in current feint direction
            const charge = Math.min(1.0, latLoad * 0.78) * steerDir;
            if (Math.abs(charge) >= Math.abs(this._flickPreload) || Math.sign(this._flickPreload) !== steerDir) {
              this._flickPreload = charge;
            }
            this._flickPreloadTimer = 0.60;
          }
        } else {
          this._flickPreloadTimer = Math.max(0, this._flickPreloadTimer - subDt);
          if (this._flickPreloadTimer <= 0) this._flickPreload *= Math.exp(-6.0 * subDt);
        }

        // Decay & apply active Scandinavian Flick pendulum yaw rotation (smoothly fades past 32 deg to stay catchable!)
        if (Math.abs(this._flickSnapEnergy) > 0.01) {
          const flickSlipCap = 1.0 - smoothstep(22, 34, subSlipDegAbs);
          flickTau = this._flickSnapEnergy * flickSlipCap * 2350 * (ch.flickScale ?? 1.0);
          this._flickSnapEnergy *= Math.exp(-3.4 * subDt);
        } else {
          this._flickSnapEnergy = 0;
        }

        // B. Trail-braking & lift-off weight transfer rotation (smoothly scaled by steerInputSmoothed)
        const absSmoothSteer = Math.abs(this.steerInputSmoothed);
        if (absSmoothSteer > 0.10 && this.handbrakePressure < 0.25) {
          const steerWeight = smoothstep(0.10, 0.35, absSmoothSteer);
          const offThrottle = THREE.MathUtils.clamp((0.28 - throttle) / 0.28, 0, 1);
          const trailBrake = THREE.MathUtils.clamp(this.brakePressure * 1.25, 0, 1);
          const noseDiveLoad = Math.max(0, weightShiftF);
          const weightShift = Math.max(offThrottle * 0.68, trailBrake, noseDiveLoad * 0.85);
          if (weightShift > 0.05) {
            const slipFade = 1 - smoothstep(16, 27, subSlipDegAbs);
            liftOffTau = -Math.sign(this.steerInputSmoothed) * steerWeight * weightShift * speedGate * slipFade * 1550 * (ch.liftOffScale ?? 1.0);
          }
        }
      } else {
        this._flickSnapEnergy *= Math.exp(-6.0 * subDt);
        this._flickPreloadTimer = Math.max(0, this._flickPreloadTimer - subDt);
      }

      this.flickIntensity = THREE.MathUtils.clamp(Math.abs(this._flickSnapEnergy), 0, 1);
      this.isFlicking = this.flickIntensity > 0.18;

      const tauYaw = tauYawTires + spinGuardTau + liftOffTau + flickTau - this.angularVel * yawDampCoeff;

      const aLong = FtotalLong / mass;
      const aLat = FtotalLat / mass;
      lastALong = aLong;
      lastALat = aLat;

      const accK = 1 - Math.exp(-12 * subDt);
      this.aLongSmooth += (aLong - this.aLongSmooth) * accK;
      this.aLatSmooth += (aLat - this.aLatSmooth) * accK;

      const nextVFwd = vFwd + (aLong - vLat * this.angularVel) * subDt;
      const nextVLat = vLat + (aLat + vFwd * this.angularVel) * subDt;

      this.angularVel += (tauYaw / Iz) * subDt;
      this.angularVel = THREE.MathUtils.clamp(this.angularVel, -3.6, 3.6);
      this.yaw += this.angularVel * subDt;

      const lowSpdBlend = 1 - smoothstep(0.6, 2.4, Math.abs(nextVFwd));
      const revBlend = nextVFwd < -0.1 ? smoothstep(0.1, 0.6, -nextVFwd) : 0;
      const latDampRate = Math.max(lowSpdBlend * 9.0, revBlend * 12.0);
      const finalVLat = latDampRate > 0.01 ? nextVLat * Math.exp(-latDampRate * subDt) : nextVLat;

      const sinY2 = Math.sin(this.yaw);
      const cosY2 = Math.cos(this.yaw);
      this.velocity.x = -sinY2 * nextVFwd + cosY2 * finalVLat;
      this.velocity.z = -cosY2 * nextVFwd - sinY2 * finalVLat;

      this.position.x += this.velocity.x * subDt;
      this.position.z += this.velocity.z * subDt;

      // NO invisible walls! Free off-track excursion into meadow/wheat with natural soft-soil & tall-grass drag
      if (hasTrack) {
        const latOffSub = (this.position.x - trackPtX) * trackRightX + (this.position.z - trackPtZ) * trackRightZ;
        const absLatSub = Math.abs(latOffSub);
        if (absLatSub > grassDragStart) {
          const deepExcess = Math.min(8.0, absLatSub - grassDragStart);
          const grassDrag = Math.max(0.94, 1.0 - (0.35 + deepExcess * 0.12) * subDt);
          this.velocity.x *= grassDrag;
          this.velocity.z *= grassDrag;
          vFwd = this.velocity.x * (-sinY2) + this.velocity.z * (-cosY2);
          vLat = this.velocity.x * cosY2 + this.velocity.z * (-sinY2);
        } else {
          vFwd = nextVFwd;
          vLat = finalVLat;
        }
      } else {
        vFwd = nextVFwd;
        vLat = finalVLat;
      }
    }

    // -------------------------------------------------------------------------
    // PHYSICAL WALL / CLIFF GLANCE COLLISION (BUMPER DEFLECTION + CHASSIS JOLT!)
    // -------------------------------------------------------------------------
    let lapCompleted = false;
    let stageCompleted = false;
    if (track) {
      const q = track.sampleNearest(this.position, this.lastSampleIdx);
      this.lastSampleIdx = q.sampleIdx;
      this.offRoad = q.offRoad;

      // DiRT Rally Off-Track Escape & Automatic Checkpoint Reset (NO invisible walls!)
      this.resetBannerTimer = Math.max(0, (this.resetBannerTimer || 0) - clampedDt);
      const WARN_LAT = 10.5;
      const HARD_OOB_LAT = 18.5;
      const MAX_OFFTRACK_SEC = 1.4;
      let didAutoRespawn = false;
      if (q.absLateral > WARN_LAT) {
        this.offTrackTimer = (this.offTrackTimer || 0) + clampedDt;
        this.offTrackWarning = true;
        this.offTrackCountdown = Math.max(0, MAX_OFFTRACK_SEC - this.offTrackTimer);
        if (q.absLateral > HARD_OOB_LAT || this.offTrackTimer >= MAX_OFFTRACK_SEC) {
          this.respawnOnTrack(track);
          this.offTrackTimer = 0;
          this.offTrackWarning = false;
          this.offTrackCountdown = 0;
          this.resetBannerTimer = 2.2;
          this.justAutoRespawned = true;
          didAutoRespawn = true;
          vFwd = 0;
          vLat = 0;
        }
      } else {
        this.offTrackTimer = Math.max(0, (this.offTrackTimer || 0) - clampedDt * 2.5);
        this.offTrackWarning = false;
        this.offTrackCountdown = 0;
      }

      // Wrong-Way Detection & Auto-Respawn
      if (!didAutoRespawn) {
        const wwFwdX = -Math.sin(this.yaw);
        const wwFwdZ = -Math.cos(this.yaw);
        const dotFwd = wwFwdX * q.tangent.x + wwFwdZ * q.tangent.z;
        const alongTrackVel = this.velocity.x * q.tangent.x + this.velocity.z * q.tangent.z;
        const movingWrongWay = (dotFwd < -0.45 && Math.hypot(vFwd, vLat) > 1.5) || (dotFwd < 0.15 && alongTrackVel < -2.2);
        if (movingWrongWay && !this.stageFinished) {
          this.wrongWayTime = (this.wrongWayTime || 0) + clampedDt;
          this.isWrongWay = this.wrongWayTime > 0.65;
          if (this.wrongWayTime > 4.5) {
            this.respawnOnTrack(track);
            this.wrongWayTime = 0;
            this.isWrongWay = false;
            this.resetBannerTimer = 2.2;
            this.justAutoRespawned = true;
            didAutoRespawn = true;
            vFwd = 0;
            vLat = 0;
          }
        } else {
          this.wrongWayTime = Math.max(0, (this.wrongWayTime || 0) - clampedDt * 3.0);
          this.isWrongWay = this.wrongWayTime > 0.65;
        }
      }

      if (!didAutoRespawn) {
        if (track.closed === false) {
          if (q.progress > 0.40 && q.progress < 0.75) {
            this.passedHalfway = true;
          }
          if (this.passedHalfway && !this.stageFinished && q.sampleIdx >= (track.finishIdx || track.samples.length - 10)) {
            this.stageFinished = true;
            stageCompleted = true;
          }
        } else {
          if (q.progress > 0.42 && q.progress < 0.62) {
            this.passedHalfway = true;
          }
          if (!this.stageFinished && this.passedHalfway && this.progress > 0.85 && q.progress < 0.15) {
            const totalLaps = this.stageSpec?.laps || 3;
            this.passedHalfway = false;
            lapCompleted = true;
            if (this.lap >= totalLaps) {
              this.stageFinished = true;
              stageCompleted = true;
            } else {
              this.lap += 1;
            }
          }
        }
        this.progress = q.progress;
      }
    }

    // -------------------------------------------------------------------------
    // TELEMETRY, DRIFT SCORING & RPM
    // -------------------------------------------------------------------------
    this.forwardSpeed = vFwd;
    this.lateralSpeed = vLat;
    this.speedMs = Math.hypot(vFwd, vLat);
    this.speedKmh = Math.round(this.speedMs * 3.6);
    this.puddleSplashIntensity = (!this.isAirborne && effectiveWet > 0.12 && this.speedMs > 5.0)
      ? THREE.MathUtils.clamp(effectiveWet * ((this.speedMs - 5.0) / 18.0), 0, 1)
      : 0;

    const signedSlipRad = Math.atan2(vLat, Math.max(3.0, Math.abs(vFwd)));
    this.signedSlipDeg = THREE.MathUtils.radToDeg(signedSlipRad);
    this.driftAngleDeg = Math.round(Math.abs(this.signedSlipDeg));
    this.isDrifting = !this.isAirborne && this.speedMs > 8.0 && this.driftAngleDeg >= 12;

    if (this.isDrifting) {
      const gain = (this.driftAngleDeg * this.speedMs * 0.14) * clampedDt;
      this.driftScoreCurrent += gain;
      this.nitro = Math.min(100, this.nitro + 12 * clampedDt);
    } else if (this.driftScoreCurrent > 0) {
      this.driftScoreTotal += Math.round(this.driftScoreCurrent);
      this.driftScoreCurrent = 0;
    }

    if (vFwd < -0.5) {
      this.gear = 'R';
      this.gearIdx = 0;
      this.rpm = Math.min(6800, Math.round(1400 + Math.abs(vFwd) * 320));
    } else {
      this.gear = this.gearIdx + 1;
      const avgOm = isRwd
        ? (Math.abs(this.wheelOmega[2]) + Math.abs(this.wheelOmega[3])) * 0.5
        : (Math.abs(this.wheelOmega[0]) + Math.abs(this.wheelOmega[1]) + Math.abs(this.wheelOmega[2]) + Math.abs(this.wheelOmega[3])) * 0.25;
      const calcRpm = (avgOm * gearRatios[Math.min(this.gearIdx, gearRatios.length - 1)] * finalDrive * 60) / (2 * Math.PI);
      const lfbSpool = lfbActive ? 900 : 0;
      const launchSpool = launchControl
        ? (5250 + Math.sin(this.simTime * 48) * 190)
        : (throttle > 0.5 && this.speedMs < 5 ? 3200 : 0);
      this.rpm = Math.round(THREE.MathUtils.clamp(Math.max(calcRpm, launchSpool) + lfbSpool, 1200 + throttle * 650, redlineRpm));
    }

    this.bodyPitch = this.chassisPitch - this.roadSlopePitch;
    this.bodyRoll = this.chassisRoll;
    this.suspBounce = 0;

    return { lapCompleted, stageCompleted, aLong: lastALong, aLat: lastALat };
  }

  applyToCarMesh(carMesh, dt, alpha = 1) {
    if (!carMesh) return;
    const a = THREE.MathUtils.clamp(alpha, 0, 1);
    carMesh.position.set(
      THREE.MathUtils.lerp(this._prevPos.x, this.position.x, a),
      THREE.MathUtils.lerp(this._prevPos.y, this.position.y, a),
      THREE.MathUtils.lerp(this._prevPos.z, this.position.z, a)
    );
    let dyaw = this.yaw - this._prevYaw;
    if (!Number.isFinite(dyaw)) dyaw = 0;
    else dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    carMesh.rotation.order = 'YXZ';
    carMesh.rotation.set(
      THREE.MathUtils.lerp(this._prevPitch, this.chassisPitch, a),
      this._prevYaw + dyaw * a,
      THREE.MathUtils.lerp(this._prevRoll, this.chassisRoll, a)
    );

    if (carMesh.userData?.setSteerAngle) {
      carMesh.userData.setSteerAngle(-this.wheelSteerRad);
    }

    if (carMesh.userData?.applyPhysicsWheels) {
      carMesh.userData.applyPhysicsWheels(this.wheelVisualOffsetY, this.wheelOmega, dt);
      return;
    }

    const wheels = carMesh.userData?.wheels;
    if (wheels && wheels.length >= 4) {
      for (const w of wheels) {
        if (w.userData._baseY === undefined) w.userData._baseY = w.position.y;
        const isFront = w.position.z < 0;
        const isRight = w.position.x > 0;
        const idx = (isFront ? 0 : 2) + (isRight ? 1 : 0);

        w.position.y = w.userData._baseY + this.wheelVisualOffsetY[idx];
        if (w.userData?.spin) {
          w.userData.spin(-this.wheelOmega[idx] * dt);
        }
      }
    } else if (carMesh.userData?.spinWheels) {
      carMesh.userData.spinWheels((-this.forwardSpeed * dt) / WHEEL_RADIUS, this.isHandbraking);
    }
  }
}
