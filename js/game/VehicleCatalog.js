/**
 * NEON RALLY 3D — VehicleCatalog.js
 * Single playable car: Group B Rally 80s (user's custom mobile-optimized 3D model, ~26k tris).
 */
import * as THREE from 'three';
import { createRallyCar80s } from '../assets/models/RallyCar80s.js';

export const LIVERY_OPTIONS = [
  { key: 'red', label: '#4 TURBO (Красный)', swatch: '#c41d16' },
  { key: 'blue', label: '#7 RALLY (Синий)', swatch: '#2162c4' },
];

function createWrappedRallyCar80s(opts = {}) {
  const livery = opts.livery === 'blue' ? 'blue' : 'red';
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
  // Model wheelCoords are [0:(+0.86,+1.24), 1:(-0.86,+1.24), 2:(+0.86,-1.22), 3:(-0.86,-1.22)]
  // After 180 deg Y rotation: 0->(-0.86,-1.24)=FL, 1->(+0.86,-1.24)=FR, 2->(-0.86,+1.22)=RL, 3->(+0.86,+1.22)=RR!
  const wheelPivots = car.wheels.map((w) => w.parent);
  const wheelBaseY = wheelPivots.map((p) => (p ? p.position.y : 0.39));

  wrapper.userData.car80s = car;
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
      if (w) w.rotation.x += wheelOmegas[i] * dt;
    }
    if (car.setSuspensionOffsets) car.setSuspensionOffsets(visualOffsetsY);
  };
  wrapper.userData.updateDynamicBody = (dt, state) => {
    if (car.updateDynamicBody) car.updateDynamicBody(dt, state);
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
    id: 'strada',
    name: 'GROUP B #4',
    classTag: 'GROUP B · 80s 4WD',
    description: 'Классический раллийный хэтчбек Группы Б 80-х с полным приводом, турбонаддувом и сбалансированной гравийной подвеской.',
    defaultLivery: 'red',
    supportsLightPod: true,
    stats: {
      speed: 88,
      accel: 92,
      handling: 93,
      drift: 88,
      nitro: 85,
    },
    physics: {
      maxSpeedMs: 56,
      engineForce: 20.2,
      brakeForce: 28.5,
      turnRate: 2.38,
      gripLat: 10.0,
      driftGripLat: 4.1,
      nitroBoost: 14.5,
      suspensionStiffness: 1.0,
      wheelBase: 2.46,
    },
    createMesh(opts = {}) {
      return createWrappedRallyCar80s(opts);
    },
  },
];

export function getVehicleById(id) {
  return VEHICLE_CATALOG.find((v) => v.id === id) || VEHICLE_CATALOG[0];
}
