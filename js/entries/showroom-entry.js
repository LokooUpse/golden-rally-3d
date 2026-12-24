/**
 * NEON RALLY 3D — Stage 1 Entry: Interactive 3D Garage Showroom
 * Bootstraps Renderer + OrbitControls + GarageShowroomScene + Mobile/Desktop Showroom HUD.
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  GarageShowroomScene,
  CAMERA_PRESETS,
} from '../scenes/GarageShowroomScene.js';
import {
  VEHICLE_CATALOG,
  LIVERY_OPTIONS,
} from '../game/VehicleCatalog.js';

export function bootShowroom() {
  const wrap = document.getElementById('canvas-wrap');
  let useWebGL2 = true;
  let renderer;

  const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 100);
  camera.position.set(4.6, 2.05, 5.2);

  let controls;
  const showroom = new GarageShowroomScene({ carId: 'strada', isLegacyGL: false });

  function initRenderer() {
    if (renderer) {
      renderer.dispose();
      wrap.innerHTML = '';
    }
    const canvas = document.createElement('canvas');
    if (!useWebGL2) {
      const ctx = canvas.getContext('webgl', { antialias: true, powerPreference: 'high-performance' });
      renderer = new THREE.WebGLRenderer({ canvas, context: ctx, antialias: true });
    } else {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    }
    // Cap DPR slightly on mobile touch devices for smooth 60fps
    const maxDpr = ('ontouchstart' in window) ? 1.5 : 2.0;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    wrap.appendChild(renderer.domElement);

    const prevPos = camera.position.clone();
    const prevTgt = controls ? controls.target.clone() : new THREE.Vector3(0, 0.95, 0);
    if (controls) controls.dispose();

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.4;
    controls.maxDistance = 11.2;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.copy(prevTgt);
    camera.position.copy(prevPos);
    controls.addEventListener('start', () => {
      showroom._lerpCam = false;
    });
  }

  initRenderer();

  // --- HUD Binding ---
  const elCarName = document.getElementById('car-name');
  const elCarClass = document.getElementById('car-class');
  const elTriCount = document.getElementById('tri-count');
  const elStatBars = {
    speed: document.getElementById('bar-speed'),
    accel: document.getElementById('bar-accel'),
    handling: document.getElementById('bar-handling'),
    drift: document.getElementById('bar-drift'),
    nitro: document.getElementById('bar-nitro'),
  };

  function syncHud(spec) {
    elCarName.textContent = spec.name;
    elCarClass.textContent = spec.classTag;
    elTriCount.textContent = `${showroom.getTriangleCount().toLocaleString('ru-RU')} Δ`;

    for (const [k, el] of Object.entries(elStatBars)) {
      if (el) el.style.width = `${spec.stats[k]}%`;
    }

    document.querySelectorAll('[data-car]').forEach((b) => {
      b.classList.toggle('active', b.dataset.car === spec.id);
    });
    document.querySelectorAll('[data-livery]').forEach((b) => {
      b.classList.toggle('active', b.dataset.livery === showroom.currentLivery);
    });

    const podBtn = document.getElementById('btn-pod');
    podBtn.disabled = !spec.supportsLightPod;
    podBtn.style.opacity = spec.supportsLightPod ? '1' : '0.45';
    podBtn.classList.toggle('active', spec.supportsLightPod && showroom.lightPodOn);
  }

  // Car selector buttons
  document.querySelectorAll('[data-car]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spec = showroom.setCar(btn.dataset.car);
      syncHud(spec);
    });
  });

  // Livery swatches
  document.querySelectorAll('[data-livery]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spec = showroom.setLivery(btn.dataset.livery);
      syncHud(spec);
    });
  });

  // Light pod toggle
  document.getElementById('btn-pod').addEventListener('click', () => {
    showroom.toggleLightPod();
    syncHud(VEHICLE_CATALOG.find((v) => v.id === showroom.currentCarId));
  });

  // Headlights toggle
  document.getElementById('btn-lights').addEventListener('click', (e) => {
    const on = showroom.toggleHeadlights();
    e.target.classList.toggle('active', on);
    e.target.textContent = `Фары: ${on ? 'ВКЛ' : 'ВЫКЛ'}`;
  });

  // Showroom LED Theme cycle
  document.getElementById('btn-theme').addEventListener('click', (e) => {
    const theme = showroom.cycleTheme();
    e.target.textContent = `LED: ${theme.label}`;
    elTriCount.textContent = `${showroom.getTriangleCount().toLocaleString('ru-RU')} Δ`;
  });

  // Turntable spin toggle
  document.getElementById('btn-spin').addEventListener('click', (e) => {
    showroom.autoSpin = !showroom.autoSpin;
    e.target.classList.toggle('active', showroom.autoSpin);
    e.target.textContent = `Подиум: ${showroom.autoSpin ? 'ВКЛ' : 'ВЫКЛ'}`;
  });

  // Camera presets cycle
  const camKeys = Object.keys(CAMERA_PRESETS);
  let camIdx = 0;
  document.getElementById('btn-cam').addEventListener('click', (e) => {
    camIdx = (camIdx + 1) % camKeys.length;
    const key = camKeys[camIdx];
    showroom.requestCameraPreset(key);
    e.target.textContent = `Камера: ${CAMERA_PRESETS[key].label}`;
  });

  // Renderer WebGL2 / Legacy toggle
  document.getElementById('btn-gl').addEventListener('click', (e) => {
    useWebGL2 = !useWebGL2;
    e.target.textContent = useWebGL2 ? 'WebGL2 PBR' : 'WebGL1 Legacy';
    initRenderer();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  syncHud(VEHICLE_CATALOG[0]);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = clock.getDelta();
    showroom.update(dt, camera, controls);
    controls.update();
    renderer.render(showroom.scene, camera);
  }
  animate();
}

bootShowroom();
