/**
 * GOLDEN HARVEST RALLY 3D — VehicleCatalog.js (v6.7 Stage 2)
 * Playable classes: 4WD Group B Turbo (#4/#7) vs Classic RWD (#12).
 */
import * as THREE from 'three';
import { createRallyCar80s } from '../assets/models/RallyCar80s.js';
import { createStratosRallyCar } from '../assets/models/StratosRallyCar.js';

export const LIVERY_OPTIONS = [
  { key: 'red', label: '#4 TURBO (Красный)', swatch: '#c41d16', defaultClass: '4wd' },
  { key: 'blue', label: '#7 RALLY (Синий)', swatch: '#2162c4', defaultClass: '4wd' },
  { key: 'classic', label: '#12 CLASSIC (Белый)', swatch: '#f4f1ea', defaultClass: 'rwd' },
];

function createWrappedRallyCar80s(opts = {}) {
  const livery = (opts.livery === 'blue' || opts.livery === 'classic') ? opts.livery : 'red';
  const car = createRallyCar80s(THREE, {
    livery,
    quality: opts.isRival ? 'lod1' : (opts.quality || 'mobile'),
    staticDoors: true,
    outline: false,
  });

  // Wrap and rotate 180 deg around Y so model's +Z nose aligns with game physics -Z forward!
  const wrapper = new THREE.Group();
  wrapper.name = 'GroupB_Rally80s_Root';
  car.root.rotation.y = Math.PI;
  wrapper.add(car.root);

  car.setLights(opts.headlightsOn !== undefined ? opts.headlightsOn : true);
  car.setBrakes(!!opts.brakeLightsOn);

  // Cache wheel pivots in physics order: [0=FL, 1=FR, 2=RL, 3=RR]
  const wheelPivots = car.wheels.map((w) => (w ? w.parent : null));
  const wheelBaseY = wheelPivots.map((p) => (p ? p.position.y : 0.39));

  wrapper.userData.car80s = car;
  wrapper.userData.wiperPivots = car.wiperPivots || null;
  wrapper.userData.exhaustPivot = car.exhaustPivot || null;
  wrapper.userData.wiperSweep = 0;
  wrapper.userData.setSteerAngle = (rad) => {
    car.setSteer(rad);
  };
  wrapper.userData.setLights = (headlightsOn, brakeLightsOn, brokenL = false, brokenR = false) => {
    car.setLights(!!headlightsOn, !!brokenL, !!brokenR);
    car.setBrakes(!!brakeLightsOn);
  };
  wrapper.userData.applyPhysicsWheels = (visualOffsetsY, wheelOmegas, dt) => {
    for (let i = 0; i < 4; i++) {
      const piv = wheelPivots[i];
      if (piv) piv.position.y = wheelBaseY[i] + visualOffsetsY[i];
      const w = car.wheels[i];
      if (w) w.rotation.x += wheelOmegas[i] * dt;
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
  wrapper.userData.dispose = () => car.dispose(false);

  return wrapper;
}

function createWrappedStratosRallyCar(opts = {}) {
  const livery = (opts.livery === 'red' || opts.livery === 'blue') ? opts.livery : 'alitalia';
  const car = createStratosRallyCar(THREE, {
    livery,
    quality: opts.isRival ? 'lod1' : (opts.quality || 'mobile'),
  });

  const wrapper = new THREE.Group();
  wrapper.name = 'Group4_StratosHF_Root';
  car.root.rotation.y = Math.PI;
  wrapper.add(car.root);

  car.setLights(opts.headlightsOn !== undefined ? opts.headlightsOn : true);
  car.setBrakes(!!opts.brakeLightsOn);

  const wheelPivots = car.wheels.map((w) => (w ? w.parent : null));
  const wheelBaseY = wheelPivots.map((p) => (p ? p.position.y : 0.39));

  wrapper.userData.car80s = car;
  wrapper.userData.wiperPivots = car.wiperPivots || null;
  wrapper.userData.exhaustPivot = car.exhaustPivot || null;
  wrapper.userData.wiperSweep = 0;
  wrapper.userData.setSteerAngle = (rad) => car.setSteer(rad);
  wrapper.userData.setLights = (headlightsOn, brakeLightsOn, brokenL = false, brokenR = false) => {
    car.setLights(!!headlightsOn, !!brokenL, !!brokenR);
    car.setBrakes(!!brakeLightsOn);
  };
  wrapper.userData.applyPhysicsWheels = (visualOffsetsY, wheelOmegas, dt) => {
    for (let i = 0; i < 4; i++) {
      const piv = wheelPivots[i];
      if (piv) piv.position.y = wheelBaseY[i] + visualOffsetsY[i];
      const w = car.wheels[i];
      if (w) w.rotation.x += wheelOmegas[i] * dt;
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
  wrapper.userData.dispose = () => car.dispose(false);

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
      return createWrappedRallyCar80s(opts);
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
      maxSpeedMs: 54,
      engineForce: 19.0,
      brakeForce: 27.5,
      turnRate: 2.52,
      gripLat: 9.7,
      driftGripLat: 3.9,
      nitroBoost: 14.0,
      suspensionStiffness: 0.94,
      wheelBase: 2.46,
    },
    createMesh(opts = {}) {
      return createWrappedRallyCar80s(opts);
    },
  },
  {
    id: 'stratos',
    name: 'STRATOS V6 #1',
    classTag: 'GROUP 4 · MR V6',
    description: 'Среднемоторный клин Lancia Stratos HF (910 кг, база 2.18 м, 43/57, Dino V6 8000 об/мин): мгновенный вход в поворот и мощнейший зацеп на выходе.',
    defaultLivery: 'classic',
    supportsLightPod: true,
    cockpitEye: { eyeRight: -0.32, eyeRightPortrait: -0.26, eyeFwd: -0.04, eyeUp: 1.09, lookDrop: 0.72 },
    cockpitMirrorPos: { x: 0, y: 1.19, z: -0.38 },
    audio: { enginePitchMul: 1.42, turboScale: 0.0, gearboxScale: 0.82 },
    stats: {
      speed: 91,
      accel: 92,
      handling: 98,
      drift: 97,
      nitro: 86,
    },
    physics: {
      maxSpeedMs: 56.5,
      engineForce: 20.2,
      brakeForce: 28.0,
      turnRate: 2.68,
      gripLat: 10.1,
      driftGripLat: 4.0,
      nitroBoost: 14.5,
      suspensionStiffness: 0.94,
      wheelBase: 2.18,
    },
    createMesh(opts = {}) {
      return createWrappedStratosRallyCar(opts);
    },
  },
];

export function getVehicleById(id) {
  const key = id === 'strada' ? '4wd' : id;
  return VEHICLE_CATALOG.find((v) => v.id === key) || VEHICLE_CATALOG[0];
}
