/**
 * GOLDEN HARVEST RALLY 3D — VehicleCatalog.js (v9.0 Ultra Pack)
 * Playable classes: 4WD Group B Turbo (#4/#7) vs Classic RWD (#12).
 * Powered by Model #1: HeroRallyCarUltra.
 */
import * as THREE from 'three';
import { mergeStaticMeshesByMaterial } from '../render/StaticBatcher.js';
import { createHeroRallyCarUltra } from '../assets/models/ultra/HeroRallyCarUltra.js';

export const LIVERY_OPTIONS = [
  { key: 'red', label: '#4 TURBO (Красный)', swatch: '#c41d16', defaultClass: '4wd' },
  { key: 'blue', label: '#7 RALLY (Синий)', swatch: '#2162c4', defaultClass: '4wd' },
  { key: 'classic', label: '#12 CLASSIC (Белый)', swatch: '#f4f1ea', defaultClass: 'rwd' },
];

function createWrappedRallyCarUltra(opts = {}) {
  const livery = (opts.livery === 'blue' || opts.livery === 'classic') ? opts.livery : 'red';
  const car = createHeroRallyCarUltra(THREE, {
    livery,
    quality: opts.isRival ? 'lod1' : (opts.quality || 'mobile'),
  });

  // HeroRallyCarUltra is natively built with -Z forward & +Y up (matching physics directly!)
  const wrapper = new THREE.Group();
  wrapper.name = 'GroupB_RallyUltra_Root';
  wrapper.add(car.root);

  car.setLights(opts.headlightsOn !== undefined ? opts.headlightsOn : true);
  car.setBrakes(!!opts.brakeLightsOn);

  // Tag animated wheel/steer/exhaust nodes with PROTECTED_KEYWORDS so CarMeshOptimizer never merges them!
  if (car.exhaustPivot) car.exhaustPivot.name = 'ExhaustPivot';
  if (car.brakeGlowMeshes) {
    car.brakeGlowMeshes.forEach((m, idx) => { if (m) m.name = 'BrakeTailLight_' + idx; });
  }
  car.wheels.forEach((w, idx) => {
    if (w) {
      w.name = 'WheelSpin_' + idx;
      if (w.parent) w.parent.name = 'WheelSteerPivot_' + idx;
    }
  });

  // Cache wheel pivots in physics order: [0=FL, 1=FR, 2=RL, 3=RR]
  // Massive mobile FPS boost: merge static sub-meshes inside each spinning wheel (118 -> ~4 draw calls/wheel!)
  // and inside BodyGroup (172 -> ~12 draw calls!) while keeping animated wheels, steering, brakes & exhaust untouched!
  try {
    if (car.bodyGroup) {
      mergeStaticMeshesByMaterial(car.bodyGroup, (n) => {
        const nm = (n.name || '');
        return nm.includes('BrakeTailLight') || nm.includes('ExhaustPivot') || nm.includes('Wheel');
      });
    }
    for (let wi = 0; wi < car.wheels.length; wi++) {
      if (car.wheels[wi]) {
        mergeStaticMeshesByMaterial(car.wheels[wi]);
      }
    }
  } catch (e) {
    console.warn('[VehicleCatalog] Car static batch skipped:', e);
  }

  const wheelPivots = car.wheels.map((w) => (w ? w.parent : null));
  const wheelBaseY = wheelPivots.map((p) => (p ? p.position.y : 0.35));

  wrapper.userData.car80s = car;
  wrapper.userData.wiperPivots = car.wiperPivots || null;
  wrapper.userData.exhaustPivot = car.exhaustPivot || null;
  wrapper.userData.wiperSweep = 0;
  wrapper.userData.setSteerAngle = (rad) => {
    car.setSteer(rad);
  };
  wrapper.userData.setLights = (headlightsOn, brakeLightsOn) => {
    car.setLights(!!headlightsOn);
    car.setBrakes(!!brakeLightsOn);
  };
  wrapper.userData.applyPhysicsWheels = (visualOffsetsY, wheelOmegas, dt) => {
    for (let i = 0; i < 4; i++) {
      const piv = wheelPivots[i];
      if (piv) piv.position.y = wheelBaseY[i] + visualOffsetsY[i];
      const w = car.wheels[i];
      // Forward is -Z, so positive forward angular speed rotates wheel around -X
      if (w) w.rotation.x -= wheelOmegas[i] * dt;
    }
    if (car.setSuspensionOffsets) car.setSuspensionOffsets(visualOffsetsY);
  };
  wrapper.userData.updateDynamicBody = (dt, state) => {
    if (car.updateDynamicBody) car.updateDynamicBody(dt, state);
    if (car.root && car.root.userData) {
      wrapper.userData.wiperSweep = car.root.userData.wiperSweep || 0;
    }
  };
  wrapper.userData.updateCockpit = (dt, state) => {
    if (car.updateCockpit) car.updateCockpit(dt, state);
  };
  wrapper.userData.setCockpitMode = (isCockpit) => {
    if (car.setCockpitMode) car.setCockpitMode(isCockpit);
  };
  wrapper.userData.dispose = () => car.dispose();

  return wrapper;
}

export const VEHICLE_CATALOG = [
  {
    id: '4wd',
    name: 'GROUP B #4',
    classTag: 'GROUP B · 4WD TURBO',
    description: 'Турбо-монстр Группы Б с полным приводом 38/62, мощным подхватом и прижимной силой.',
    defaultLivery: 'red',
    supportsLightPod: true,
    audio: { enginePitchMul: 1.0, turboScale: 1.0, gearboxScale: 1.0 },
    stats: {
      speed: 90,
      accel: 94,
      handling: 92,
      drift: 86,
      nitro: 85,
    },
    physics: {
      maxSpeedMs: 56,
      engineForce: 20.6,
      brakeForce: 28.5,
      turnRate: 2.38,
      gripLat: 10.2,
      driftGripLat: 4.1,
      nitroBoost: 14.5,
      suspensionStiffness: 1.0,
      wheelBase: 2.46,
    },
    createMesh(opts = {}) {
      return createWrappedRallyCarUltra(opts);
    },
  },
  {
    id: 'rwd',
    name: 'CLASSIC #12',
    classTag: 'CLASSIC · RWD',
    description: 'Лёгкий заднеприводный олдскул (−14% массы), +4° выворота, острый вход и живой контролируемый занос.',
    defaultLivery: 'classic',
    supportsLightPod: true,
    audio: { enginePitchMul: 1.12, turboScale: 0.0, gearboxScale: 0.65 },
    stats: {
      speed: 87,
      accel: 86,
      handling: 95,
      drift: 96,
      nitro: 85,
    },
    physics: {
      maxSpeedMs: 53.5,
      engineForce: 18.8,
      brakeForce: 27.5,
      turnRate: 2.66,
      gripLat: 8.6,
      driftGripLat: 3.15,
      nitroBoost: 13.8,
      suspensionStiffness: 0.90,
      wheelBase: 2.42,
    },
    createMesh(opts = {}) {
      return createWrappedRallyCarUltra({ ...opts, livery: opts.livery || 'classic' });
    },
  },
];

export function getVehicleById(id) {
  return VEHICLE_CATALOG.find((v) => v.id === id) || VEHICLE_CATALOG[0];
}
