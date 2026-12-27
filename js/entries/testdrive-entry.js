/**
 * NEON RALLY 3D — Stage 2 Entry: Playable Stylized Cartoon Red Canyon Rally (v19)
 * Wires Renderer + RallyRaceScene + RallyInputController + Reference-Grade Arcade Rally HUD
 * (Outlined Telemetry, Heading-Up Circular Radar, Live SVG Analog Tachometer & Nitro Arc).
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { RallyRaceScene } from '../scenes/RallyRaceScene.js';
import { RallyInputController } from '../input/RallyInputController.js';
import { VEHICLE_CATALOG } from '../game/VehicleCatalog.js';
import { RallyAudio } from '../audio/RallyAudio.js';
import { CoDriverVoice } from '../audio/CoDriverVoice.js';
import { WindshieldSplatter } from '../vfx/WindshieldSplatter.js';
import { SeedRecords } from '../game/SeedRecords.js';
import { StartCountdown } from '../game/StartCountdown.js';
import { RaceTelemetry } from '../game/RaceTelemetry.js';
import { PilotProfile, MiniChampionship } from '../game/MiniChampionship.js';
import { AdaptiveQualityController } from '../render/AdaptiveQuality.js';
import {
  pickLoadingTip,
  copySeedToClipboard,
  readSeedFromUrl,
  formatMenuPbBadge,
  injectMenuLoaderStyles,
} from '../ui/MenuLoaderUpgrade.js';
import { generateTrackLayout, normalizeSeed, randomSeedCode } from '../world/SeededTrackGen.js';

function formatTime(sec) {
  const safe = Number.isFinite(sec) ? Math.max(0, sec) : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const cs = Math.floor((safe * 100) % 100);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function buildTachometerTicks() {
  const ticksG = document.getElementById('tach-ticks');
  const labelsG = document.getElementById('tach-labels');
  if (!ticksG || !labelsG) return;
  const cx = 124, cy = 106;
  const startDeg = -135; // 0 RPM
  const sweepDeg = 240;  // 0..8000 RPM -> -135..+105 deg
  const svgNS = 'http://www.w3.org/2000/svg';

  for (let i = 0; i <= 16; i++) {
    const frac = i / 16;
    const deg = startDeg + frac * sweepDeg;
    const rad = (deg - 90) * Math.PI / 180;
    const isMajor = i % 2 === 0;
    const rOuter = 77;
    const rInner = isMajor ? 66 : 70;
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', (cx + Math.cos(rad) * rInner).toFixed(1));
    line.setAttribute('y1', (cy + Math.sin(rad) * rInner).toFixed(1));
    line.setAttribute('x2', (cx + Math.cos(rad) * rOuter).toFixed(1));
    line.setAttribute('y2', (cy + Math.sin(rad) * rOuter).toFixed(1));
    line.setAttribute('stroke-width', isMajor ? '2.6' : '1.5');
    ticksG.appendChild(line);

    if (isMajor) {
      const val = i / 2;
      const rTxt = 55;
      const txt = document.createElementNS(svgNS, 'text');
      txt.setAttribute('x', (cx + Math.cos(rad) * rTxt).toFixed(1));
      txt.setAttribute('y', (cy + Math.sin(rad) * rTxt).toFixed(1));
      txt.setAttribute('class', val >= 7 ? 'tach-num red' : 'tach-num');
      txt.textContent = String(val);
      labelsG.appendChild(txt);
    }
  }
}

export function bootTestDrive() {
  const wrap = document.getElementById('canvas-wrap');
  const canvas = document.createElement('canvas');
  const _isMobileGPU = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !_isMobileGPU, powerPreference: 'high-performance' });
  const maxDpr = ('ontouchstart' in window) ? 1.25 : 2.0;
  const getSafeSize = () => {
    const w = Math.max(1, Math.round((wrap && wrap.clientWidth) || window.innerWidth || 360));
    const h = Math.max(1, Math.round((wrap && wrap.clientHeight) || window.innerHeight || 640));
    return { w, h };
  };
  let lastW = 0, lastH = 0;
  const initSz = getSafeSize();
  lastW = initSz.w; lastH = initSz.h;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(initSz.w, initSz.h, false);
  renderer.toneMapping = THREE.AgXToneMapping !== undefined ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = ('ontouchstart' in window) ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  wrap.appendChild(renderer.domElement);
  let contextLost = false;
  renderer.domElement.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    contextLost = true;
    try { audio.setPaused(true); coDriver.setPaused(true); } catch (_) {}
  }, false);
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    try {
      applySettings(false);
      if (gameState === 'playing' && !settingsOpen && !isGeneratingTrack) {
        audio.setPaused(false);
        coDriver.setPaused(false);
      }
    } catch (_) {}
  }, false);

  buildTachometerTicks();

  const camera = new THREE.PerspectiveCamera(60, initSz.w / initSz.h, 0.2, 950);
  const raceScene = new RallyRaceScene({ stageId: 'canyon', carId: 'strada' });
  if (raceScene.initNextGenIBL) raceScene.initNextGenIBL(renderer);

  // Next-Gen Post-Processing Pipeline: Selective HDR Bloom + Filmic Color Grading & Vignette + OutputPass + SMAA!
  let composer = null;
  let bloomPass = null;
  let smaaPass = null;
  let gradePass = null;
  const _isTouchBoot = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (!_isTouchBoot) try {
    const initDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(initDpr);
    composer.setSize(initSz.w, initSz.h);
    composer.addPass(new RenderPass(raceScene.scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(initSz.w * 0.5)), Math.max(1, Math.floor(initSz.h * 0.5))),
      0.30, // warm cinematic golden sunlight & clearcoat bloom
      0.58, // soft painterly halo radius
      0.80  // selective threshold for sun, clearcoat glints, puddles & lamps
    );
    composer.addPass(bloomPass);
    // Stylized Filmic Color Grading (warm sunlit highlights, cool shadows, vibrance lift & subtle vignette)
    gradePass = new ShaderPass({
      uniforms: {
        tDiffuse: { value: null },
        uContrast: { value: 1.07 },
        uSaturation: { value: 1.04 },
        uVignette: { value: 0.20 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform sampler2D tDiffuse;
        uniform float uContrast;
        uniform float uSaturation;
        uniform float uVignette;
        varying vec2 vUv;
        void main() {
          vec4 tex = texture2D(tDiffuse, vUv);
          vec3 col = tex.rgb;
          // Subtle split-tone: warm sunlit highlights + cool deep shadows
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          vec3 shadowTint = vec3(0.95, 0.98, 1.04);
          vec3 highTint = vec3(1.03, 1.01, 0.96);
          col *= mix(shadowTint, highTint, smoothstep(0.18, 0.82, lum));
          // Filmic vibrance / saturation lift
          col = mix(vec3(lum), col, uSaturation);
          // Gentle S-curve contrast around mid-grey
          col = max(vec3(0.0), (col - 0.5) * uContrast + 0.5);
          // Soft cinematic edge vignette
          vec2 p = vUv * 2.0 - 1.0;
          float vig = 1.0 - dot(p * vec2(0.75, 0.85), p * vec2(0.75, 0.85)) * uVignette;
          col *= clamp(vig, 0.72, 1.0);
          gl_FragColor = vec4(col, tex.a);
        }
      `,
    });
    composer.addPass(gradePass);
    composer.addPass(new OutputPass());
    smaaPass = new SMAAPass(Math.max(1, Math.floor(initSz.w * initDpr)), Math.max(1, Math.floor(initSz.h * initDpr)));
    composer.addPass(smaaPass);
  } catch (e) {
    composer = null;
  }

  // Procedural Golden Desert IBL Environment Map via PMREMGenerator (juicy reflections & sun glints on car paint, glass & chrome!)
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x2890f0);
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(22, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x52b6ff, side: THREE.BackSide })
    );
    envScene.add(envSky);
    // Bright sunlit horizon band for crisp horizontal reflections across car fenders & windows
    const envHorizon = new THREE.Mesh(
      new THREE.CylinderGeometry(19, 19, 6.5, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff0c8, side: THREE.BackSide })
    );
    envHorizon.position.y = 1.0;
    envScene.add(envHorizon);
    // Overhead cloud light-strips for dynamic paint clearcoat highlights
    const envCloud1 = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 5.5),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
    );
    envCloud1.position.set(-4, 13, 2);
    envCloud1.rotation.x = Math.PI / 2;
    envScene.add(envCloud1);
    const envCloud2 = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 4.0),
      new THREE.MeshBasicMaterial({ color: 0xf4f9ff, side: THREE.DoubleSide })
    );
    envCloud2.position.set(7, 11, -6);
    envCloud2.rotation.set(Math.PI / 2, 0, 0.55);
    envScene.add(envCloud2);
    const envGround = new THREE.Mesh(
      new THREE.PlaneGeometry(44, 44),
      new THREE.MeshBasicMaterial({ color: 0x6a8238 })
    );
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -4;
    envScene.add(envGround);
    const envSunMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.8, 2.0) });
    const envSun = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 12), envSunMat);
    envSun.position.set(12, 7.5, -8);
    envScene.add(envSun);
    const envSunGlow = new THREE.Mesh(
      new THREE.SphereGeometry(6.8, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe090, transparent: true, opacity: 0.72 })
    );
    envSunGlow.position.set(12, 7.5, -8);
    envScene.add(envSunGlow);
    const dayEnvRT = pmrem.fromScene(envScene, 0.03);
    raceScene.dayEnvTex = dayEnvRT.texture;
    // Build rich Golden Hour / Sunset IBL environment map for warm amber reflections on car paint & glass
    envScene.background = new THREE.Color(0x3a1c48);
    envSky.material.color.setHex(0xb84a52);
    envHorizon.material.color.setHex(0xffb45c);
    envCloud1.material.color.setHex(0xffd9a0);
    envCloud2.material.color.setHex(0xff9e68);
    envGround.material.color.setHex(0x6e3a20);
    envSunMat.color.setRGB(3.6, 2.1, 1.0);
    envSun.position.set(12, 4.2, 8);
    envSunGlow.position.set(12, 4.2, 8);
    envSunGlow.material.color.setHex(0xff7b2e);
    const sunsetEnvRT = pmrem.fromScene(envScene, 0.03);
    raceScene.sunsetEnvTex = sunsetEnvRT.texture;

    raceScene.scene.environment = raceScene.dayEnvTex;
    raceScene.scene.environmentIntensity = 0.95;
    [envSky, envHorizon, envCloud1, envCloud2, envGround, envSun, envSunGlow].forEach((m) => {
      m.geometry.dispose();
      m.material.dispose();
    });
    pmrem.dispose();
  } catch (err) {
    // Graceful fallback if PMREM unavailable on legacy WebGL
  }
  const input = new RallyInputController();
  const audio = new RallyAudio();
  const coDriver = new CoDriverVoice();
  const splatter = new WindshieldSplatter(document.body);
  const seedRecords = new SeedRecords();
  const countdown = new StartCountdown({ volume: 0.85 });
  const telemetry = new RaceTelemetry();
  const pilotProfile = new PilotProfile();
  const championship = new MiniChampionship();
  const adaptiveQuality = new AdaptiveQualityController(renderer);
  const elPilotScore = document.getElementById('pilot-score-lbl');
  const elPilotLevel = document.getElementById('pilot-level-lbl');
  const elPilotXpFill = document.getElementById('pilot-xp-fill');
  const elBtnStartChamp = document.getElementById('btn-start-championship');

  function updatePilotProfileUI() {
    const s = pilotProfile.getSummary();
    if (elPilotScore) elPilotScore.textContent = `🏆 ${s.totalScore.toLocaleString('ru-RU')}`;
    if (elPilotLevel) elPilotLevel.textContent = `УРОВЕНЬ ${s.level} · ${s.stagesCompleted} СУ`;
    if (elPilotXpFill) elPilotXpFill.style.width = `${Math.max(6, Math.round(s.xpRatio * 100))}%`;
  }
  updatePilotProfileUI();
  injectMenuLoaderStyles();
  let runSectorTimes = [];
  let lastRecordedSector = -1;
  let lastKnownLap = 1;
  let sectorDeltaText = '';
  let sectorDeltaAhead = true;
  let sectorDeltaTimer = 0;

  const unlockAudio = () => {
    audio.unlock();
    coDriver.unlock();
    if (audio.unlocked) {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    }
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  // Bind fluid mobile thumb-slide steering zone + multi-touch pedals
  input.bindSteerZone(
    document.querySelector('.touch-left'),
    document.getElementById('pad-left'),
    document.getElementById('pad-right')
  );
  input.bindHoldButton(document.getElementById('pad-gas'), 'gas');
  input.bindHoldButton(document.getElementById('pad-brake'), 'brake');
  input.bindHoldButton(document.getElementById('pad-drift'), 'handbrake');
  input.bindHoldButton(document.getElementById('pad-nitro'), 'nitro');

  // HUD elements
  const elSpeed = document.getElementById('hud-speed');
  const elGear = document.getElementById('hud-gear');
  const elLap = document.getElementById('hud-lap');
  const elBest = document.getElementById('hud-best');
  const elSector = document.getElementById('hud-sector');
  const elTime = document.getElementById('hud-time');
  const elSubDelta = document.getElementById('hud-subdelta');
  const elNeedle = document.getElementById('tach-needle');
  const elNitroArc = document.getElementById('nitro-arc');
  const elTire = document.getElementById('hud-tire');
  const elShiftBar = document.getElementById('shift-leds');
  const elShiftLeds = elShiftBar ? Array.from(elShiftBar.querySelectorAll('.shift-led')) : [];
  const elBoostWrap = document.getElementById('hud-boost-wrap');
  const elBoostBar = document.getElementById('hud-boost-bar');
  const elBoostVal = document.getElementById('hud-boost-val');
  const elGripPill = document.getElementById('hud-grip-pill');
  const elTireRect = elTire ? elTire.firstElementChild : null;
  const elPaceHud = document.getElementById('pacenote-hud');
  const elOfftrackBanner = document.getElementById('offtrack-banner');
  const elWrongWayBanner = document.getElementById('wrong-way-banner');
  const elPaceArrow = document.getElementById('pacenote-arrow');
  const elPaceLabel = document.getElementById('pacenote-label');
  const elPaceDist = document.getElementById('pacenote-dist');
  const elActionCallout = document.getElementById('hud-action-callout');

  const hudCache = {
    speed: -1,
    gear: -1,
    gearPopToggle: false,
    redline: null,
    shiftLit: -1,
    shiftFlash: null,
    boostPct: -1,
    alsPop: null,
    gripKey: '',
    tireFill: '',
    nitroOff: '',
    nitroCol: '',
    needleDeg: 999,
    lapText: '',
    sectorText: '',
    integrityPct: -1,
    brakeVig: '',
    sunKey: '',
    subDeltaKey: '',
  };
  const elStageBtn = document.getElementById('btn-stage');
  const elCarBtn = document.getElementById('btn-car');
  const elCamBtn = document.getElementById('btn-cam');
  const elSunGlow = document.getElementById('vfx-sun-glow');
  const elSpeedLines = document.getElementById('vfx-speed-lines');
  const elBrakeVig = document.getElementById('vfx-brake-vignette');
  const minimapCanvas = document.getElementById('minimap');
  const minimapCtx = minimapCanvas ? minimapCanvas.getContext('2d') : null;

  // Top-right quick buttons — 3-mood cartoon atmosphere cycle (golden -> noon -> twilight)
  const ATMO_MOOD_ORDER = ['golden', 'noon', 'twilight'];
  const ATMO_MOOD_ICONS = { golden: '🌅', noon: '☀️', twilight: '🌆' };
  let atmoMood = 'golden';
  try {
    const savedMood = localStorage.getItem('gh_rally_atmo_mood');
    if (savedMood && ATMO_MOOD_ORDER.includes(savedMood)) atmoMood = savedMood;
  } catch (_) {}
  let sunsetMode = atmoMood !== 'noon';
  document.querySelectorAll('.quick-btn').forEach((b) => b.addEventListener('click', () => b.blur()));

  const applyAtmoMoodUI = (mood, persist = true) => {
    atmoMood = ATMO_MOOD_ORDER.includes(mood) ? mood : 'golden';
    sunsetMode = atmoMood !== 'noon';
    if (persist) {
      try { localStorage.setItem('gh_rally_atmo_mood', atmoMood); } catch (_) {}
    }
    raceScene.setSunsetMode(atmoMood);
    if (raceScene.dayEnvTex && raceScene.sunsetEnvTex) {
      raceScene.scene.environment = atmoMood === 'noon' ? raceScene.dayEnvTex : raceScene.sunsetEnvTex;
      raceScene.scene.environmentIntensity = atmoMood === 'twilight' ? 0.72 : (atmoMood === 'golden' ? 0.92 : 0.50);
    }
    if (bloomPass) {
      bloomPass.strength = atmoMood === 'twilight' ? 0.56 : (atmoMood === 'golden' ? 0.44 : 0.28);
    }
    if (elStageBtn) elStageBtn.textContent = ATMO_MOOD_ICONS[atmoMood] || '🌅';
    const dBtn = document.getElementById('menu-time-day');
    const sBtn = document.getElementById('menu-time-sunset');
    const tBtn = document.getElementById('menu-time-twilight');
    if (dBtn) dBtn.classList.toggle('active', atmoMood === 'noon');
    if (sBtn) sBtn.classList.toggle('active', atmoMood === 'golden');
    if (tBtn) tBtn.classList.toggle('active', atmoMood === 'twilight');
  };

  if (elStageBtn) elStageBtn.addEventListener('click', () => {
    const nextIdx = (ATMO_MOOD_ORDER.indexOf(atmoMood) + 1) % ATMO_MOOD_ORDER.length;
    applyAtmoMoodUI(ATMO_MOOD_ORDER[nextIdx]);
  });

  // Dynamic Weather Mode switcher (auto -> clear -> rain -> storm) + live toast
  const WEATHER_ORDER = ['auto', 'clear', 'rain', 'storm'];
  const WEATHER_ICONS = { auto: '🌦️', clear: '☀️', rain: '🌧️', storm: '⛈️' };
  const elWeatherBtn = document.getElementById('btn-weather');
  const elWeatherToast = document.getElementById('weather-toast');
  let weatherToastTimer = null;
  const showWeatherToast = (text) => {
    if (!elWeatherToast || !text) return;
    elWeatherToast.textContent = text;
    elWeatherToast.style.opacity = '1';
    elWeatherToast.style.transform = 'translateX(-50%) translateY(0)';
    if (weatherToastTimer) clearTimeout(weatherToastTimer);
    weatherToastTimer = setTimeout(() => {
      elWeatherToast.style.opacity = '0';
      elWeatherToast.style.transform = 'translateX(-50%) translateY(-10px)';
    }, 3200);
  };
  raceScene.onWeatherToast = (msg) => {
    if (!document.body.classList.contains('in-menu')) showWeatherToast(msg);
  };

  let weatherMode = 'auto';
  try {
    const savedW = localStorage.getItem('gh_rally_weather_mode');
    if (savedW && WEATHER_ORDER.includes(savedW)) weatherMode = savedW;
  } catch (_) {}

  const applyWeatherModeUI = (mode, notify = false) => {
    weatherMode = WEATHER_ORDER.includes(mode) ? mode : 'auto';
    try { localStorage.setItem('gh_rally_weather_mode', weatherMode); } catch (_) {}
    raceScene.setWeatherMode(weatherMode);
    if (elWeatherBtn) {
      const wLabels = { auto: 'Авто', clear: 'Ясно', rain: 'Ливень', storm: 'Гроза' };
      elWeatherBtn.textContent = WEATHER_ICONS[weatherMode] || '🌦️';
      const wTip = `Погода: ${wLabels[weatherMode] || 'Авто'}`;
      elWeatherBtn.title = wTip;
      elWeatherBtn.setAttribute('aria-label', wTip);
    }
    WEATHER_ORDER.forEach((m) => {
      const btn = document.getElementById('menu-weather-' + m);
      if (btn) btn.classList.toggle('active', weatherMode === m);
    });
    if (notify) {
      const labels = {
        auto: '🌦️ Погода: Динамическая (смена в заезде)',
        clear: '☀️ Погода: Ясно',
        rain: '🌧️ Погода: Тёплый ливень',
        storm: '⛈️ Погода: Гроза и молнии!',
      };
      showWeatherToast(labels[weatherMode]);
    }
  };
  if (elWeatherBtn) elWeatherBtn.addEventListener('click', () => {
    const nextIdx = (WEATHER_ORDER.indexOf(weatherMode) + 1) % WEATHER_ORDER.length;
    applyWeatherModeUI(WEATHER_ORDER[nextIdx], true);
  });
  WEATHER_ORDER.forEach((m) => {
    const btn = document.getElementById('menu-weather-' + m);
    if (btn) btn.addEventListener('click', () => applyWeatherModeUI(m, false));
  });
  applyWeatherModeUI(weatherMode, false);

  let liveryIdx = 0;
  const liveries = [
    { key: 'red', label: '#4', defaultClass: '4wd' },
    { key: 'blue', label: '#7', defaultClass: '4wd' },
    { key: 'classic', label: '#12', defaultClass: 'rwd' },
  ];
  if (elCarBtn) elCarBtn.addEventListener('click', () => {
    liveryIdx = (liveryIdx + 1) % liveries.length;
    const carId = raceScene.carClass || '4wd';
    raceScene.loadCar(carId, liveries[liveryIdx].key);
    elCarBtn.textContent = liveries[liveryIdx].label;
    const rBtn = document.getElementById('menu-car-red');
    const bBtn = document.getElementById('menu-car-blue');
    const cBtn = document.getElementById('menu-car-classic');
    if (rBtn) rBtn.classList.toggle('active', liveryIdx === 0);
    if (bBtn) bBtn.classList.toggle('active', liveryIdx === 1);
    if (cBtn) cBtn.classList.toggle('active', liveryIdx === 2);
  });

  const cycleCam = () => {
    if (gameState !== 'playing' || settingsOpen || stageFinishShown || isGeneratingTrack) return;
    const mode = raceScene.cycleCameraMode();
    if (elCamBtn) {
      elCamBtn.textContent = mode.id === 'chase' ? '🎥' : (mode.id === 'cockpit' ? '🚘' : (mode.id === 'hood' ? '🏎️' : '🚁'));
      const cTip = `Камера: ${mode.label || mode.id}`;
      elCamBtn.title = cTip;
      elCamBtn.setAttribute('aria-label', cTip);
    }
  };
  if (elCamBtn) elCamBtn.addEventListener('click', cycleCam);
  input.onCameraToggle = cycleCam;

  const resetOnTrack = () => {
    if (gameState !== 'playing' || settingsOpen || stageFinishShown || isGeneratingTrack) return;
    raceScene.respawnCar();
  };
  const elResetBtn = document.getElementById('btn-reset');
  if (elResetBtn) elResetBtn.addEventListener('click', resetOnTrack);
  input.onResetTrack = resetOnTrack;

  const elAutoGasBtn = document.getElementById('btn-autogas');
  const elPadGas = document.getElementById('pad-gas');
  if (elAutoGasBtn) {
    if (elAutoGasBtn) elAutoGasBtn.addEventListener('click', () => {
      input.autoGas = !input.autoGas;
      elAutoGasBtn.classList.toggle('active', input.autoGas);
      if (elPadGas) elPadGas.classList.toggle('auto-on', input.autoGas);
    });
  }

  // =========================================================================
  // START MENU, GRAPHICS/AUDIO SETTINGS (localStorage) & WARM BOOT FADE-IN
  // =========================================================================
  const SETTINGS_KEY = 'golden_rally_settings_v100';
  const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  const PRESETS = {
    low:    { renderScale: 0.75, shadows: 'off',    drawDist: 'near',   vfxDensity: 0.4,  bloom: false,          carDirt: false, autoDpr: true  },
    medium: { renderScale: isTouchDevice ? 0.78 : 1.0, shadows: isTouchDevice ? 'off' : 'low', drawDist: 'medium', vfxDensity: isTouchDevice ? 0.65 : 0.75, bloom: false, carDirt: true, autoDpr: true },
    high:   { renderScale: isTouchDevice ? 1.05 : 1.25, shadows: 'medium', drawDist: 'medium', vfxDensity: 1.0, bloom: !isTouchDevice, carDirt: true, autoDpr: false },
    ultra:  { renderScale: 1.5,  shadows: 'high',   drawDist: 'far',    vfxDensity: 1.0,  bloom: true,           carDirt: true,  autoDpr: false },
  };
  const DEFAULT_SETTINGS = {
    preset: isTouchDevice ? 'medium' : 'high',
    ...(isTouchDevice ? PRESETS.medium : PRESETS.high),
    exposure: 105,
    volume: 85,
    autoGas: false,
    showFps: false,
    coDriverVoice: true,
    vehicleDamage: true,
    analogSteer: true,
    autoDpr: isTouchDevice,
    dprRange: isTouchDevice ? '0.55-0.85' : '0.80-1.25',
  };
  const DPR_RANGES = {
    '0.55-0.85': { min: 0.55, max: 0.85, label: '0.55–0.85x (Макс. FPS)' },
    '0.68-1.05': { min: 0.68, max: 1.05, label: '0.68–1.05x (Баланс)' },
    '0.80-1.25': { min: 0.80, max: 1.25, label: '0.80–1.25x (Чётко)' },
    '1.00-1.50': { min: 1.00, max: 1.50, label: '1.00–1.50x (Ультра)' },
  };

  let settings = { ...DEFAULT_SETTINGS };
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    if (saved && typeof saved === 'object') settings = { ...DEFAULT_SETTINGS, ...saved };
  } catch (_) {}

  const elMuteBtn = document.getElementById('btn-mute') || document.getElementById('btn-audio');
  const syncMuteUI = () => {
    const volNorm = (Number(settings.volume) || 0) / 100;
    if (elMuteBtn) {
      elMuteBtn.textContent = audio.muted ? '🔇' : '🔊';
      elMuteBtn.classList.toggle('active', audio.muted);
      elMuteBtn.setAttribute('aria-pressed', String(audio.muted));
    }
    const cdEnabled = !!settings.coDriverVoice;
    coDriver.setEnabled(cdEnabled && !audio.muted && volNorm > 0);
    countdown.setVolume(audio.muted ? 0 : volNorm);
  };
  const toggleMute = () => {
    audio.unlock();
    coDriver.unlock();
    audio.setMuted(!audio.muted);
    syncMuteUI();
  };
  if (elMuteBtn) elMuteBtn.addEventListener('click', toggleMute);
  input.onMuteToggle = toggleMute;

  const syncViewport = () => {
    const { w, h } = getSafeSize();
    if (w <= 1 || h <= 1) return;
    if (w !== lastW || h !== lastH) {
      lastW = w; lastH = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      if (smaaPass) { const pr = renderer.getPixelRatio(); smaaPass.setSize(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr))); }
    }
  };
  let _orientTimer = null;
  window.addEventListener('resize', syncViewport);
  window.addEventListener('orientationchange', () => {
    if (_orientTimer) clearTimeout(_orientTimer);
    _orientTimer = setTimeout(syncViewport, 120);
  });

  const elStartMenu = document.getElementById('start-menu');
  const elSettingsModal = document.getElementById('settings-modal');
  const elFpsBadge = document.getElementById('fps-badge');
  const elMenuDay = document.getElementById('menu-time-day');
  const elMenuSunset = document.getElementById('menu-time-sunset');
  const elMenuCarRed = document.getElementById('menu-car-red');
  const elMenuCarBlue = document.getElementById('menu-car-blue');
  const elBtnStartRace = document.getElementById('btn-start-race');
  const elBtnOpenSettings = document.getElementById('btn-open-settings');
  const elBtnSettingsTop = document.getElementById('btn-settings');
  const elBtnSettingsX = document.getElementById('btn-settings-x');
  const elBtnSetDone = document.getElementById('btn-set-done');
  const elBtnSetMenu = document.getElementById('btn-set-menu');
  const elBtnSetReset = document.getElementById('btn-set-reset');

  const elTogBloom = document.getElementById('tog-bloom');
  const elTogAutoDpr = document.getElementById('tog-auto-dpr');
  const elRowDprRange = document.getElementById('row-dpr-range');
  const elTogDirt = document.getElementById('tog-dirt');
  const elTogAutoGas = document.getElementById('tog-autogas');
  const elTogFps = document.getElementById('tog-fps');
  const elTogCoDriver = document.getElementById('tog-codriver');
  const elTogDamage = document.getElementById('tog-damage');
  const elTogAnalog = document.getElementById('tog-analog');
  const elHudSeedPb = document.getElementById('hud-seed-pb');
  const elHudIntegrityWrap = document.getElementById('hud-integrity-wrap');
  const elHudIntegrityBar = document.getElementById('hud-integrity-bar');
  const elFinPbBadge = document.getElementById('fin-pb-badge');
  const elFinScorecard = document.getElementById('fin-scorecard');
  const elLoaderTip = document.getElementById('loader-tip-text');
  const elBtnSeedCopy = document.getElementById('btn-seed-copy');
  const elMenuPbBadge = document.getElementById('menu-pb-badge');
  const elRngExposure = document.getElementById('rng-exposure');
  const elRngVolume = document.getElementById('rng-volume');

  let gameState = 'menu'; // 'menu' | 'playing'
  let settingsOpen = false;
  let useBloom = true;

  const PRESET_NAMES = { low: 'Низкая', medium: 'Средняя', high: 'Высокая', ultra: 'Ультра', custom: 'Своя' };
  const SHADOW_NAMES = { off: 'Выкл', low: 'Низкие', medium: 'Средние', high: 'Высокие' };
  const DIST_NAMES = { near: 'Ближняя (320м)', medium: 'Средняя (580м)', far: 'Дальняя (950м)' };

  function syncSettingsUI() {
    document.querySelectorAll('.seg-group').forEach((grp) => {
      const key = grp.dataset.setting;
      const cur = String(settings[key]);
      grp.querySelectorAll('.seg-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.val === cur);
      });
    });
    const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    setTxt('val-preset', PRESET_NAMES[settings.preset] || 'Своя');
    setTxt('val-scale', `${Number(settings.renderScale).toFixed(2).replace(/\.00$/, '.0')}x`);
    const rngInfo = DPR_RANGES[settings.dprRange] || DPR_RANGES['0.68-1.05'];
    setTxt('val-dpr-range', settings.autoDpr ? rngInfo.label : 'Ручной режим');
    setTxt('val-shadows', SHADOW_NAMES[settings.shadows] || 'Средние');
    setTxt('val-drawDist', DIST_NAMES[settings.drawDist] || 'Средняя');
    setTxt('val-vfx', `${Math.round(Number(settings.vfxDensity) * 100)}%`);
    setTxt('val-exposure', `${settings.exposure}%`);
    setTxt('val-volume', `${settings.volume}%`);

    const syncTog = (el, on) => {
      if (!el) return;
      el.classList.toggle('on', !!on);
      el.textContent = on ? 'ВКЛ' : 'ВЫКЛ';
    };
    syncTog(elTogBloom, settings.bloom);
    syncTog(elTogAutoDpr, settings.autoDpr);
    if (elRowDprRange) {
      elRowDprRange.style.opacity = settings.autoDpr ? '1' : '0.45';
      elRowDprRange.style.pointerEvents = settings.autoDpr ? '' : 'none';
    }
    syncTog(elTogDirt, settings.carDirt);
    syncTog(elTogAutoGas, settings.autoGas);
    syncTog(elTogFps, settings.showFps);
    syncTog(elTogCoDriver, settings.coDriverVoice);
    syncTog(elTogDamage, settings.vehicleDamage);
    syncTog(elTogAnalog, settings.analogSteer);
    if (elRngExposure) elRngExposure.value = String(settings.exposure);
    if (elRngVolume) elRngVolume.value = String(settings.volume);
    if (elAutoGasBtn) elAutoGasBtn.classList.toggle('active', !!settings.autoGas);
    if (elPadGas) elPadGas.classList.toggle('auto-on', !!settings.autoGas);
    if (elBtnSetMenu) elBtnSetMenu.style.display = gameState === 'playing' ? '' : 'none';
    if (elBtnSetDone) elBtnSetDone.textContent = gameState === 'playing' ? '▶ Продолжить' : '✓ Готово';
  }

  function applySettings(save = true) {
    const scale = Math.max(0.5, Math.min(2.0, Number(settings.renderScale) || 1.0));
    const autoOn = !!settings.autoDpr;
    // Manual mode honors user's exact renderScale up to 2.0x on mobile (razor-sharp Ultra, zero forced downgrade!)
    const dpr = isTouchDevice
      ? Math.min(scale, Math.min(window.devicePixelRatio || 1, autoOn ? 1.25 : 2.0))
      : Math.min((window.devicePixelRatio || 1) * scale, 2.25);
    const rng = DPR_RANGES[settings.dprRange] || DPR_RANGES['0.68-1.05'];
    if (typeof adaptiveQuality !== 'undefined' && adaptiveQuality) {
      adaptiveQuality.setEnabled(autoOn);
      if (autoOn && adaptiveQuality.setDprRange) {
        if (adaptiveQuality.setVfxTier) adaptiveQuality.setVfxTier(null);
        adaptiveQuality.setDprRange(rng.min, rng.max);
        const effDpr = adaptiveQuality.currentDpr;
        renderer.setPixelRatio(effDpr);
        if (composer) composer.setPixelRatio(effDpr);
      } else {
        const manualTier = settings.preset === 'low' ? 'low' : (settings.preset === 'medium' ? 'medium' : 'high');
        if (adaptiveQuality.setVfxTier) adaptiveQuality.setVfxTier(manualTier);
        if (adaptiveQuality.lockDpr) adaptiveQuality.lockDpr(dpr);
        renderer.setPixelRatio(dpr);
        if (composer) composer.setPixelRatio(dpr);
      }
    } else {
      renderer.setPixelRatio(dpr);
      if (composer) composer.setPixelRatio(dpr);
    }
    const { w, h } = getSafeSize();
    renderer.setSize(w, h, false);
    if (composer) composer.setSize(w, h);
    if (bloomPass) bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    if (smaaPass) { const pr = renderer.getPixelRatio(); smaaPass.setSize(Math.max(1, Math.floor(w * pr)), Math.max(1, Math.floor(h * pr))); }

    renderer.shadowMap.type = settings.shadows === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (raceScene.setShadowQuality) raceScene.setShadowQuality(settings.shadows, renderer);

    const farMap = { near: 240, medium: isTouchDevice ? 340 : 440, far: 760 };
    const fogMult = { near: 1.55, medium: 1.0, far: 0.72 };
    camera.far = farMap[settings.drawDist] || 580;
    camera.updateProjectionMatrix();
    if (raceScene.scene?.fog) {
      const moodFogMap = { twilight: 0.00145, golden: 0.00115, noon: 0.00105 };
      const baseFog = moodFogMap[atmoMood] || (sunsetMode ? 0.00115 : 0.00105);
      raceScene._baseFogDensity = baseFog * (fogMult[settings.drawDist] || 1.0);
      raceScene.scene.fog.density = raceScene._baseFogDensity;
    }

    raceScene.userVfxDensity = Number(settings.vfxDensity) || 1.0;
    if (raceScene.setVfxBudget) {
      raceScene.setVfxBudget(raceScene.vfxBudget);
    } else if (raceScene.vfx) {
      raceScene.vfx.densityScale = raceScene.userVfxDensity;
    }
    raceScene.dirtEnabled = !!settings.carDirt;
    useBloom = !!settings.bloom && !!composer;
    renderer.toneMappingExposure = Math.max(0.65, Math.min(1.5, (Number(settings.exposure) || 102) / 100));

    const volNorm = (Number(settings.volume) || 0) / 100;
    audio.setVolume(volNorm);
    coDriver.volume = volNorm;
    coDriver.setEnabled(!!settings.coDriverVoice && !audio.muted && volNorm > 0);
    countdown.setVolume(audio.muted ? 0 : volNorm);
    if (typeof syncMuteUI === 'function') syncMuteUI();
    if (raceScene.setDamageEnabled) raceScene.setDamageEnabled(!!settings.vehicleDamage);
    if (elHudIntegrityWrap) elHudIntegrityWrap.style.display = settings.vehicleDamage ? 'flex' : 'none';
    input.analogSteer = settings.analogSteer !== false;
    input.autoGas = !!settings.autoGas;
    if (elFpsBadge) elFpsBadge.classList.toggle('show', !!settings.showFps);

    syncSettingsUI();
    if (save) {
      try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (_) {}
    }
  }

  // Wire segmented controls
  document.querySelectorAll('.seg-group').forEach((grp) => {
    const key = grp.dataset.setting;
    grp.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.val;
        if (key === 'preset' && PRESETS[val]) {
          settings = { ...settings, preset: val, ...PRESETS[val] };
        } else {
          settings[key] = (key === 'renderScale' || key === 'vfxDensity') ? parseFloat(val) : val;
          settings.preset = 'custom';
        }
        applySettings(true);
      });
    });
  });

  if (elTogBloom) elTogBloom.addEventListener('click', () => { settings.bloom = !settings.bloom; settings.preset = 'custom'; applySettings(true); });
  if (elTogAutoDpr) elTogAutoDpr.addEventListener('click', () => { settings.autoDpr = !settings.autoDpr; applySettings(true); });
  if (elTogDirt) elTogDirt.addEventListener('click', () => { settings.carDirt = !settings.carDirt; settings.preset = 'custom'; applySettings(true); });
  if (elTogAutoGas) elTogAutoGas.addEventListener('click', () => { settings.autoGas = !settings.autoGas; applySettings(true); });
  if (elTogFps) elTogFps.addEventListener('click', () => { settings.showFps = !settings.showFps; applySettings(true); });
  if (elTogCoDriver) elTogCoDriver.addEventListener('click', () => { settings.coDriverVoice = !settings.coDriverVoice; applySettings(true); });
  if (elTogDamage) elTogDamage.addEventListener('click', () => { settings.vehicleDamage = !settings.vehicleDamage; applySettings(true); });
  if (elTogAnalog) elTogAnalog.addEventListener('click', () => { settings.analogSteer = !settings.analogSteer; applySettings(true); });
  if (elRngExposure) elRngExposure.addEventListener('input', () => { settings.exposure = parseInt(elRngExposure.value, 10) || 102; applySettings(true); });
  if (elRngVolume) elRngVolume.addEventListener('input', () => { audio.unlock(); settings.volume = parseInt(elRngVolume.value, 10) || 0; applySettings(true); });

  const openSettings = () => {
    settingsOpen = true;
    audio.setPaused(true); coDriver.setPaused(true);
    syncSettingsUI();
    if (elSettingsModal) elSettingsModal.classList.add('open');
  };
  const closeSettings = () => {
    settingsOpen = false;
    if (elSettingsModal) elSettingsModal.classList.remove('open');
    if (gameState === 'playing' && !isGeneratingTrack) {
      audio.setPaused(false);
      coDriver.setPaused(false);
    }
  };
  const enterStartMenu = () => {
    countdown.cancel();
    splatter.clear();
    stageFinishShown = false;
    if (elStageFinishModal) elStageFinishModal.classList.remove('open');
    const wasChamp = typeof championship !== 'undefined' && Boolean(championship.active);
    if (typeof championship !== 'undefined' && championship.stop) championship.stop();
    if (wasChamp) {
      const saved = loadSavedTrackCfg();
      selectedSeed = saved.seed;
      selectedMode = saved.mode;
      if (elSeedInput) elSeedInput.value = selectedSeed;
      let savedMood = 'golden';
      try {
        const m = localStorage.getItem('gh_rally_atmo_mood');
        if (m && ATMO_MOOD_ORDER.includes(m)) savedMood = m;
      } catch (_) {}
      applyAtmoMoodUI(savedMood, false);
    }
    if (typeof applyRaceConfigToScene === 'function') applyRaceConfigToScene({ forceChampionshipAI: false });
    refreshMenuPreview({ persist: false });
    closeSettings();
    coDriver.reset();
    if (input && input.resetInputs) input.resetInputs();
    gameState = 'menu';
    audio.setPaused(true); coDriver.setPaused(true);
    document.body.classList.add('in-menu');
    if (elStartMenu) elStartMenu.classList.remove('hidden');
  };
  // === SEEDED TRACK SELECTION & ANIMATED LOADING SCREEN ===
  const TRACK_STORAGE_KEY = 'gh_rally_track_v1';
  const VALID_RACE_MODES = ['solo', 'rookie', 'rally', 'groupb'];
  const RACE_MODE_LABELS = { solo: 'Соло TA', rookie: 'Новичок', rally: 'Ралли', groupb: 'Группа B' };
  const loadSavedTrackCfg = () => {
    let seed = 'HARVEST-84';
    let mode = 'circuit';
    let raceMode = 'rally';
    let carClass = '4wd';
    try {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('seed')) seed = normalizeSeed(sp.get('seed'));
      const urlMode = (sp.get('mode') || '').trim().toLowerCase();
      if (urlMode === 'stage' || urlMode === 'circuit') mode = urlMode;
      const raw = localStorage.getItem(TRACK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!sp.get('seed') && parsed.seed) seed = normalizeSeed(parsed.seed);
        if (!sp.get('mode') && (parsed.mode === 'stage' || parsed.mode === 'circuit')) mode = parsed.mode;
        if (VALID_RACE_MODES.includes(parsed.raceMode)) raceMode = parsed.raceMode;
        if (parsed.carClass === '4wd' || parsed.carClass === 'rwd') carClass = parsed.carClass;
        else if (parsed.carClass === 'stratos') carClass = '4wd';
      }
    } catch (_) {}
    return { seed, mode, raceMode, carClass };
  };
  const saveTrackCfg = (seed, mode, raceMode = selectedRaceMode, carClass = selectedCarClass) => {
    try { localStorage.setItem(TRACK_STORAGE_KEY, JSON.stringify({ seed, mode, raceMode, carClass })); } catch (_) {}
  };

  const initCfg = loadSavedTrackCfg();
  let selectedSeed = initCfg.seed;
  let selectedMode = initCfg.mode;
  let selectedRaceMode = initCfg.raceMode;
  let selectedCarClass = initCfg.carClass;
  let activeSoloMode = selectedRaceMode === 'solo';
  let loadedSeed = raceScene.trackSeed || 'HARVEST-84';
  let loadedMode = raceScene.trackMode || 'circuit';
  let isGeneratingTrack = false;
  let genSeq = 0;
  let stageFinishShown = false;

  const elLoader = document.getElementById('rally-loader');
  const elLoaderModeSub = document.getElementById('loader-mode-sub');
  const elLoaderSeedPill = document.getElementById('loader-seed-pill');
  const elLoaderTrackBg = document.getElementById('loader-track-bg');
  const elLoaderTrackActive = document.getElementById('loader-track-active');
  const elLoaderJumpPins = document.getElementById('loader-jump-pins');
  const elLoaderStartPin = document.getElementById('loader-start-pin');
  const elLoaderFinishPin = document.getElementById('loader-finish-pin');
  const elLoaderElevArea = document.getElementById('loader-elev-area');
  const elLoaderElevLine = document.getElementById('loader-elev-line');
  const elLoaderStLen = document.getElementById('loader-st-len');
  const elLoaderStTurns = document.getElementById('loader-st-turns');
  const elLoaderStJumps = document.getElementById('loader-st-jumps');
  const elLoaderStDiff = document.getElementById('loader-st-diff');
  const elLoaderBarFill = document.getElementById('loader-bar-fill');
  const elLoaderStatus = document.getElementById('loader-status-text');
  const elLoaderPct = document.getElementById('loader-pct');

  const elModeCircuit = document.getElementById('menu-mode-circuit');
  const elModeStage = document.getElementById('menu-mode-stage');
  const elSeedInput = document.getElementById('seed-input');
  const elBtnSeedRand = document.getElementById('btn-seed-rand');
  const elMenuPrevPath = document.getElementById('menu-prev-path');
  const elMenuPrevStart = document.getElementById('menu-prev-start');
  const elMenuPrevFinish = document.getElementById('menu-prev-finish');
  const elMenuStLen = document.getElementById('menu-st-len');
  const elMenuStTurns = document.getElementById('menu-st-turns');
  const elMenuStJumps = document.getElementById('menu-st-jumps');
  const elMenuStDiff = document.getElementById('menu-st-diff');

  const elStageFinishModal = document.getElementById('stage-finish-modal');
  const elFinTime = document.getElementById('fin-time');
  const elFinMeta = document.getElementById('fin-meta');
  const elBtnFinRetry = document.getElementById('btn-fin-retry');
  const elBtnFinNewSeed = document.getElementById('btn-fin-newseed');
  const elBtnFinMenu = document.getElementById('btn-fin-menu');

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const populateLoaderTelemetry = (layout) => {
    if (!layout || !layout.telemetry) return;
    const t = layout.telemetry;
    if (elLoaderSeedPill) elLoaderSeedPill.textContent = t.seed;
    if (elLoaderModeSub) elLoaderModeSub.textContent = t.modeLabel;
    if (elLoaderTrackBg) elLoaderTrackBg.setAttribute('d', t.svgPath);
    if (elLoaderTrackActive) elLoaderTrackActive.setAttribute('d', t.svgPath);
    if (elLoaderStartPin) {
      elLoaderStartPin.setAttribute('cx', String(t.startPin.x));
      elLoaderStartPin.setAttribute('cy', String(t.startPin.y));
    }
    if (elLoaderFinishPin) {
      if (t.mode === 'stage') {
        elLoaderFinishPin.style.display = '';
        elLoaderFinishPin.setAttribute('cx', String(t.finishPin.x));
        elLoaderFinishPin.setAttribute('cy', String(t.finishPin.y));
      } else {
        elLoaderFinishPin.style.display = 'none';
      }
    }
    if (elLoaderJumpPins) {
      elLoaderJumpPins.innerHTML = '';
      for (const jp of (t.jumpPins || [])) {
        const c = document.createElementNS(SVG_NS, 'circle');
        c.setAttribute('cx', String(jp.x));
        c.setAttribute('cy', String(jp.y));
        c.setAttribute('r', '2.8');
        c.setAttribute('fill', '#38bdf8');
        c.setAttribute('stroke', '#18120c');
        c.setAttribute('stroke-width', '1');
        elLoaderJumpPins.appendChild(c);
      }
    }
    if (elLoaderElevArea) elLoaderElevArea.setAttribute('d', t.elevAreaPath);
    if (elLoaderElevLine) elLoaderElevLine.setAttribute('d', t.elevPath);
    if (elLoaderStLen) elLoaderStLen.textContent = `${t.lengthKm.toFixed(1)} км`;
    if (elLoaderStTurns) elLoaderStTurns.textContent = String(t.cornerCount);
    if (elLoaderStJumps) elLoaderStJumps.textContent = String(t.jumpCount);
    if (elLoaderStDiff) elLoaderStDiff.textContent = t.difficulty;
  };

  const setLoaderProgress = (pct, statusText) => {
    const p = Math.max(0.05, Math.min(1, pct / 100));
    if (elLoaderBarFill) elLoaderBarFill.style.transform = `scaleX(${p.toFixed(3)})`;
    if (elLoaderPct) elLoaderPct.textContent = `${Math.round(pct)}%`;
    if (elLoaderStatus && statusText) elLoaderStatus.textContent = statusText;
    if (elLoaderTrackActive) elLoaderTrackActive.style.strokeDashoffset = String((1 - p).toFixed(3));
    if (elLoaderElevLine) elLoaderElevLine.style.strokeDashoffset = String((1 - p).toFixed(3));
  };

  const _loaderTimers = [];
  const _clearLoaderTimers = () => {
    while (_loaderTimers.length) clearTimeout(_loaderTimers.pop());
  };

  const showLoaderError = (err) => {
    _clearLoaderTimers();
    const msg = (err && err.message) ? err.message : String(err || 'Неизвестная ошибка загрузки');
    if (elLoader) {
      elLoader.style.display = 'flex';
      elLoader.classList.remove('hidden');
    }
    setLoaderProgress(100, `Ошибка: ${msg}`);
    if (elLoaderTip) {
      elLoaderTip.innerHTML = `<span style="color:#ff8a65;font-weight:800;">⚠️ Ошибка загрузки 3D-сцены: ${msg.replace(/</g, '&lt;')}</span> <button id="btn-loader-retry" style="margin-left:8px;padding:4px 10px;border-radius:6px;border:1px solid #ffd04d;background:#ff8c32;color:#111;font-weight:900;cursor:pointer;">ПОВТОРИТЬ</button>`;
      const retryBtn = document.getElementById('btn-loader-retry');
      if (retryBtn) retryBtn.addEventListener('click', () => location.reload());
    }
  };

  const showLoaderOverlay = (layout) => {
    _clearLoaderTimers();
    if (elLoaderTip) elLoaderTip.textContent = `💡 ${pickLoadingTip(layout?.seed || selectedSeed)}`;
    if (!elLoader) return;
    elLoader.style.display = 'flex';
    elLoader.classList.remove('hidden');
    populateLoaderTelemetry(layout);
    setLoaderProgress(8, 'Инициализация генератора трассы...');
  };

  const hideLoaderOverlay = () => {
    _clearLoaderTimers();
    if (!elLoader) return;
    setLoaderProgress(100, 'Готово! Запуск 3D-двигателя...');
    _loaderTimers.push(setTimeout(() => {
      elLoader.classList.add('hidden');
      _loaderTimers.push(setTimeout(() => {
        if (elLoader.classList.contains('hidden')) elLoader.style.display = 'none';
      }, 450));
    }, 260));
  };

  let cachedPreviewLayout = null;
  const refreshMenuPreview = ({ persist = true } = {}) => {
    selectedSeed = normalizeSeed(elSeedInput ? elSeedInput.value : selectedSeed);
    if (elMenuPbBadge) {
      const rec = seedRecords.getRecord(selectedSeed, selectedMode, selectedCarClass);
      elMenuPbBadge.textContent = formatMenuPbBadge(rec, formatTime);
      elMenuPbBadge.classList.toggle('empty', !rec);
    }
    cachedPreviewLayout = generateTrackLayout(selectedSeed, selectedMode);
    const t = cachedPreviewLayout.telemetry;
    if (elModeCircuit) elModeCircuit.classList.toggle('active', selectedMode === 'circuit');
    if (elModeStage) elModeStage.classList.toggle('active', selectedMode === 'stage');
    if (elMenuPrevPath) elMenuPrevPath.setAttribute('d', t.svgPath);
    if (elMenuPrevStart) {
      elMenuPrevStart.setAttribute('cx', String(t.startPin.x));
      elMenuPrevStart.setAttribute('cy', String(t.startPin.y));
    }
    if (elMenuPrevFinish) {
      if (selectedMode === 'stage') {
        elMenuPrevFinish.style.display = '';
        elMenuPrevFinish.setAttribute('cx', String(t.finishPin.x));
        elMenuPrevFinish.setAttribute('cy', String(t.finishPin.y));
      } else {
        elMenuPrevFinish.style.display = 'none';
      }
    }
    if (elMenuStLen) elMenuStLen.textContent = `${t.lengthKm.toFixed(1)} км`;
    if (elMenuStTurns) elMenuStTurns.textContent = String(t.cornerCount);
    if (elMenuStJumps) elMenuStJumps.textContent = String(t.jumpCount);
    if (elMenuStDiff) {
      elMenuStDiff.textContent = t.difficulty;
      elMenuStDiff.style.color = t.difficulty === 'ЭКСТРИМ' ? '#f87171' : (t.difficulty === 'СЛОЖНЫЙ' ? '#fb923c' : '#86efac');
    }
    document.querySelectorAll('.seed-chip').forEach((ch) => {
      ch.classList.toggle('active', ch.dataset.seed === selectedSeed);
    });
    const elSeedBadge = document.getElementById('gh-seed-badge');
    if (elSeedBadge) elSeedBadge.textContent = selectedSeed;
    if (persist) saveTrackCfg(selectedSeed, selectedMode);
  };

  if (elSeedInput) {
    elSeedInput.value = selectedSeed;
    elSeedInput.addEventListener('input', refreshMenuPreview);
    elSeedInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); elSeedInput.blur(); }
    });
  }
  if (elModeCircuit) elModeCircuit.addEventListener('click', () => { selectedMode = 'circuit'; refreshMenuPreview(); });
  if (elModeStage) elModeStage.addEventListener('click', () => { selectedMode = 'stage'; refreshMenuPreview(); });
  if (elBtnSeedRand) elBtnSeedRand.addEventListener('click', () => {
    selectedSeed = randomSeedCode();
    if (elSeedInput) elSeedInput.value = selectedSeed;
    refreshMenuPreview();
  });
  if (elBtnSeedCopy) elBtnSeedCopy.addEventListener('click', () => {
    copySeedToClipboard(selectedSeed, elBtnSeedCopy, { includeUrl: true, mode: selectedMode });
  });
  document.querySelectorAll('.seed-chip').forEach((ch) => {
    ch.addEventListener('click', () => {
      selectedSeed = ch.dataset.seed;
      if (elSeedInput) elSeedInput.value = selectedSeed;
      refreshMenuPreview();
    });
  });

  const nextPaintFrame = () => new Promise((r) => {
    let done = false;
    const finish = () => { if (!done) { done = true; r(); } };
    const timer = setTimeout(finish, 90);
    requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(timer); finish(); }));
  });

  const resetHudState = () => {
    hudCache.speed = -1;
    hudCache.gear = -1;
    hudCache.gearPopToggle = false;
    hudCache.redline = null;
    hudCache.shiftLit = -1;
    hudCache.shiftFlash = null;
    hudCache.boostPct = -1;
    hudCache.alsPop = null;
    hudCache.gripKey = '';
    hudCache.tireFill = '';
    hudCache.nitroOff = '';
    hudCache.nitroCol = '';
    hudCache.needleDeg = 999;
    hudCache.lapText = '';
    hudCache.sectorText = '';
    hudCache.integrityPct = -1;
    hudCache.brakeVig = '';
    hudCache.sunKey = '';
    hudCache.subDeltaKey = '';
    if (elOfftrackBanner) { elOfftrackBanner.classList.remove('show'); elOfftrackBanner.style.opacity = '0'; }
    if (elWrongWayBanner) elWrongWayBanner.classList.remove('show');
    if (elActionCallout) elActionCallout.className = '';
    if (elBrakeVig) elBrakeVig.style.opacity = '0';
    if (input && input.resetInputs) input.resetInputs();
  };

  const rebuildTrackWithLoader = async (seed, mode, enterPlayingAfter = false, carriedDamage = null) => {
    const mySeq = ++genSeq;
    isGeneratingTrack = true;
    audio.setPaused(true); coDriver.setPaused(true);
    stageFinishShown = false;
    if (elStageFinishModal) elStageFinishModal.classList.remove('open');

    try {
      const normSeed = normalizeSeed(seed);
      const normMode = mode === 'stage' ? 'stage' : 'circuit';
      const layout = (cachedPreviewLayout && cachedPreviewLayout.seed === normSeed && cachedPreviewLayout.mode === normMode)
        ? cachedPreviewLayout
        : generateTrackLayout(normSeed, normMode);

      showLoaderOverlay(layout);
      await nextPaintFrame();
      if (mySeq !== genSeq) return;

      await raceScene.loadStageAsync('canyon', { seed: normSeed, mode: normMode, layout }, ({ pct, label, layout: lo }) => {
        if (mySeq !== genSeq) return;
        if (lo) populateLoaderTelemetry(lo);
        setLoaderProgress(pct, label);
      });
      if (mySeq !== genSeq) return;

      loadedSeed = normSeed;
      loadedMode = normMode;
      applySettings(false);
      setLoaderProgress(96, 'Компиляция шейдеров и прогрев кадра...');
      await nextPaintFrame();
      if (mySeq !== genSeq) return;

      try { renderer.compile(raceScene.scene, camera); } catch (_) {}
      try {
        if (useBloom && composer) composer.render(); else renderer.render(raceScene.scene, camera);
      } catch (renderErr) {
        console.warn('[GoldenHarvest] Warm-up render failed:', renderErr);
      }

      if (enterPlayingAfter) {
        raceScene.resetRace();
        if (carriedDamage && raceScene.damageState?.applySnapshot) {
          raceScene.damageState.applySnapshot(carriedDamage);
          raceScene.physics.damageEngineMul = raceScene.damageState.getEngineMultiplier();
          raceScene.physics.damageSteerBias = raceScene.damageState.getSteerBias();
        }
        resetHudState();
        coDriver.reset();
        splatter.clear();
        telemetry.reset();
        if (elFinScorecard) elFinScorecard.innerHTML = '';
        runSectorTimes = [];
        lastRecordedSector = -1;
        lastKnownLap = 1;
        sectorDeltaTimer = 0;
        if (elHudSeedPb) {
          const rec = seedRecords.getRecord(loadedSeed, loadedMode, selectedCarClass);
          elHudSeedPb.textContent = rec ? `РЕК: ${formatTime(rec.bestTime)}` : 'РЕК: --:--.--';
        }
        gameState = 'playing';
        audio.setPaused(false); coDriver.setPaused(false);
        document.body.classList.remove('in-menu');
        if (elStartMenu) elStartMenu.classList.add('hidden');
        countdown.start();
      }
      hideLoaderOverlay();
    } catch (err) {
      console.error('[GoldenHarvest] Track rebuild failed:', err);
      showLoaderError(err);
    } finally {
      if (mySeq === genSeq) isGeneratingTrack = false;
    }
  };

  // Initial menu preview + animated boot load of saved/default seed!
  refreshMenuPreview();
  if (selectedSeed !== loadedSeed || selectedMode !== loadedMode) {
    rebuildTrackWithLoader(selectedSeed, selectedMode, false);
  } else {
    showLoaderOverlay(cachedPreviewLayout);
    _loaderTimers.push(setTimeout(() => setLoaderProgress(68, 'Сборка гравийного полотна и окружения...'), 120));
    _loaderTimers.push(setTimeout(() => hideLoaderOverlay(), 480));
  }

  const startRace = async ({ carriedDamage = null } = {}) => {
    if (isGeneratingTrack) return;
    audio.unlock();
    coDriver.unlock();
    closeSettings();
    if (elStageFinishModal) elStageFinishModal.classList.remove('open');
    stageFinishShown = false;
    applyRaceConfigToScene({ forceChampionshipAI: championship.active });
    if (selectedSeed !== loadedSeed || selectedMode !== loadedMode) {
      await rebuildTrackWithLoader(selectedSeed, selectedMode, true, carriedDamage);
      return;
    }
    if (input && input.resetInputs) input.resetInputs();
    raceScene.resetRace();
    if (carriedDamage && raceScene.damageState?.applySnapshot) {
      raceScene.damageState.applySnapshot(carriedDamage);
      raceScene.physics.damageEngineMul = raceScene.damageState.getEngineMultiplier();
      raceScene.physics.damageSteerBias = raceScene.damageState.getSteerBias();
    }
    resetHudState();
    coDriver.reset();
    coDriver.setPaused(false);
    splatter.clear();
    telemetry.reset();
    if (elFinScorecard) elFinScorecard.innerHTML = '';
    runSectorTimes = [];
    lastRecordedSector = -1;
    lastKnownLap = 1;
    sectorDeltaTimer = 0;
    countdown.start();
    if (elHudSeedPb) {
      const rec = seedRecords.getRecord(loadedSeed, loadedMode, selectedCarClass);
      elHudSeedPb.textContent = rec ? `РЕК: ${formatTime(rec.bestTime)}` : 'РЕК: --:--.--';
    }
    gameState = 'playing';
    audio.setPaused(false); coDriver.setPaused(false);
    document.body.classList.remove('in-menu');
    if (elStartMenu) elStartMenu.classList.add('hidden');
  };

  if (elBtnFinRetry) elBtnFinRetry.addEventListener('click', () => {
    if (isGeneratingTrack) return;
    if (elStageFinishModal) elStageFinishModal.classList.remove('open');
    stageFinishShown = false;
    if (!championship.active) applyRaceConfigToScene({ forceChampionshipAI: false });
    if (input && input.resetInputs) input.resetInputs();
    raceScene.resetRace();
    if (championship.active && raceScene.damageState?.applySnapshot) {
      raceScene.damageState.applySnapshot(championship.preStageDamage);
      raceScene.physics.damageEngineMul = raceScene.damageState.getEngineMultiplier();
      raceScene.physics.damageSteerBias = raceScene.damageState.getSteerBias();
    }
    resetHudState();
    coDriver.reset();
    splatter.clear();
    telemetry.reset();
    if (elFinScorecard) elFinScorecard.innerHTML = '';
    runSectorTimes = [];
    lastRecordedSector = -1;
    lastKnownLap = 1;
    sectorDeltaTimer = 0;
    countdown.start();
  });
  if (elBtnFinNewSeed) elBtnFinNewSeed.addEventListener('click', async () => {
    if (isGeneratingTrack) return;
    if (championship.active) {
      championship.stop();
      applyRaceConfigToScene({ forceChampionshipAI: false });
    }
    selectedSeed = randomSeedCode();
    if (elSeedInput) elSeedInput.value = selectedSeed;
    refreshMenuPreview();
    await rebuildTrackWithLoader(selectedSeed, selectedMode, true);
  });
  if (elBtnFinMenu) elBtnFinMenu.addEventListener('click', () => {
    if (elStageFinishModal) elStageFinishModal.classList.remove('open');
    stageFinishShown = false;
    enterStartMenu();
  });

  if (elBtnStartChamp) {
    elBtnStartChamp.addEventListener('click', () => {
      if (isGeneratingTrack) return;
      const st = championship.start();
      if (!st) return;
      selectedSeed = st.seed;
      selectedMode = 'stage';
      if (elSeedInput) elSeedInput.value = st.seed;
      refreshMenuPreview({ persist: false });
      applyAtmoMoodUI(st.sunset ? 'golden' : 'noon', false);
      applySettings(false);
      applyRaceConfigToScene({ forceChampionshipAI: true });
      startRace();
    });
  }
  if (elBtnStartRace) elBtnStartRace.addEventListener('click', () => { startRace(); });
  if (elBtnOpenSettings) elBtnOpenSettings.addEventListener('click', openSettings);
  if (elBtnSettingsTop) elBtnSettingsTop.addEventListener('click', openSettings);
  if (elBtnSettingsX) elBtnSettingsX.addEventListener('click', closeSettings);
  if (elBtnSetDone) elBtnSetDone.addEventListener('click', closeSettings);
  if (elBtnSetMenu) elBtnSetMenu.addEventListener('click', enterStartMenu);
  if (elBtnSetReset) elBtnSetReset.addEventListener('click', () => { settings = { ...DEFAULT_SETTINGS }; applySettings(true); });

  const elMenuTwilight = document.getElementById('menu-time-twilight');
  const setMenuTime = (moodOrBool) => {
    const mood = typeof moodOrBool === 'boolean' ? (moodOrBool ? 'golden' : 'noon') : moodOrBool;
    applyAtmoMoodUI(mood);
    applySettings(false);
  };
  if (elMenuDay) elMenuDay.addEventListener('click', () => setMenuTime('noon'));
  if (elMenuSunset) elMenuSunset.addEventListener('click', () => setMenuTime('golden'));
  if (elMenuTwilight) elMenuTwilight.addEventListener('click', () => setMenuTime('twilight'));
  applyAtmoMoodUI(atmoMood);

  const elMenuCarClassic = document.getElementById('menu-car-classic');
  const setMenuCar = (idx, carClassOverride = null) => {
    liveryIdx = idx;
    const inferredClass = liveries[liveryIdx]?.defaultClass || '4wd';
    const carId = (carClassOverride === 'rwd' || carClassOverride === '4wd')
      ? carClassOverride
      : ((selectedCarClass === 'rwd' || selectedCarClass === '4wd') ? selectedCarClass : inferredClass);
    selectedCarClass = carId;
    raceScene.setCarClass(carId);
    raceScene.loadCar(carId, liveries[liveryIdx].key);
    if (elCarBtn) elCarBtn.textContent = liveries[liveryIdx].label;
    if (elMenuCarRed) elMenuCarRed.classList.toggle('active', liveryIdx === 0);
    if (elMenuCarBlue) elMenuCarBlue.classList.toggle('active', liveryIdx === 1);
    if (elMenuCarClassic) elMenuCarClassic.classList.toggle('active', liveryIdx === 2);
  };
  if (elMenuCarRed) elMenuCarRed.addEventListener('click', () => {
    selectedCarClass = '4wd';
    saveTrackCfg(selectedSeed, selectedMode, selectedRaceMode, selectedCarClass);
    setMenuCar(0, '4wd');
    syncRaceConfigUI();
    refreshMenuPreview({ persist: false });
  });
  if (elMenuCarBlue) elMenuCarBlue.addEventListener('click', () => {
    selectedCarClass = '4wd';
    saveTrackCfg(selectedSeed, selectedMode, selectedRaceMode, selectedCarClass);
    setMenuCar(1, '4wd');
    syncRaceConfigUI();
    refreshMenuPreview({ persist: false });
  });
  if (elMenuCarClassic) elMenuCarClassic.addEventListener('click', () => {
    selectedCarClass = 'rwd';
    saveTrackCfg(selectedSeed, selectedMode, selectedRaceMode, selectedCarClass);
    setMenuCar(2, 'rwd');
    syncRaceConfigUI();
    refreshMenuPreview({ persist: false });
  });

  const syncRaceConfigUI = () => {
    document.querySelectorAll('[data-car-class]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.carClass === selectedCarClass);
    });
    document.querySelectorAll('[data-race-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.raceMode === selectedRaceMode);
    });
    const garBadge = document.getElementById('gh-garage-badge');
    if (garBadge) {
      const clsShort = selectedCarClass === 'rwd' ? 'RWD' : '4WD';
      garBadge.textContent = `${clsShort} · ${selectedRaceMode === 'solo' ? 'TA' : (RACE_MODE_LABELS[selectedRaceMode] || 'Ралли')}`;
    }
    const loadPlayerChip = document.getElementById('loader-player-chip');
    if (loadPlayerChip) {
      loadPlayerChip.textContent = selectedCarClass === 'rwd' ? 'ВЫ · CLASSIC RWD' : 'ВЫ · GROUP B 4WD';
    }
    const loadChip = document.getElementById('loader-rival-chip');
    if (loadChip) {
      loadChip.textContent = activeSoloMode ? 'РЕЖИМ · СОЛО TIME ATTACK' : `СОПЕРНИК ИИ · ${RACE_MODE_LABELS[selectedRaceMode] || 'Ралли'}`;
    }
  };

  function applyRaceConfigToScene({ forceChampionshipAI = false } = {}) {
    const isChamp = forceChampionshipAI || championship.active;
    const effectiveSolo = isChamp ? false : (selectedRaceMode === 'solo');
    const effectiveDiff = (selectedRaceMode === 'solo') ? 'rally' : selectedRaceMode;
    activeSoloMode = effectiveSolo;
    const classChanged = raceScene.carClass !== selectedCarClass;
    raceScene.setCarClass(selectedCarClass);
    raceScene.setRaceMode({ soloMode: effectiveSolo, aiDifficulty: effectiveDiff });
    if (classChanged) {
      setMenuCar(liveryIdx, selectedCarClass);
    }
    syncRaceConfigUI();
  }

  document.querySelectorAll('[data-car-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rawCls = btn.dataset.carClass;
      const nextClass = (rawCls === 'rwd') ? 'rwd' : '4wd';
      selectedCarClass = nextClass;
      // Pair iconic livery automatically on class switch (player can still pick any livery afterwards)
      if (nextClass === 'rwd' && liveryIdx !== 2) liveryIdx = 2;
      else if (nextClass === '4wd' && liveryIdx === 2) liveryIdx = 0;
      saveTrackCfg(selectedSeed, selectedMode, selectedRaceMode, selectedCarClass);
      raceScene.setCarClass(selectedCarClass);
      setMenuCar(liveryIdx, selectedCarClass);
      applyRaceConfigToScene();
      refreshMenuPreview({ persist: false });
    });
  });
  document.querySelectorAll('[data-race-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rm = btn.dataset.raceMode;
      if (!VALID_RACE_MODES.includes(rm)) return;
      selectedRaceMode = rm;
      saveTrackCfg(selectedSeed, selectedMode, selectedRaceMode, selectedCarClass);
      applyRaceConfigToScene();
    });
  });
  if (selectedCarClass === 'rwd') {
    liveryIdx = 2;
    setMenuCar(2, 'rwd');
  }
  applyRaceConfigToScene();

  // Sync Escape / KeyP via RallyInputController to toggle Settings / Pause
  input.onPauseToggle = () => {
    if (settingsOpen) closeSettings();
    else if (gameState === 'playing' && !stageFinishShown && !isGeneratingTrack) openSettings();
  };

  const clock = new THREE.Clock();

  // Mute audio & release keys when browser tab / mobile app goes to background
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.setPaused(true); coDriver.setPaused(true);
      if (input && input.resetInputs) input.resetInputs();
      else if (input && input.keys) input.keys.clear();
    } else {
      clock.getDelta();
      if (gameState === 'playing' && !settingsOpen && !isGeneratingTrack) {
        audio.setPaused(false); coDriver.setPaused(false);
      }
    }
  });

  // Apply loaded settings immediately before frame 1
  applySettings(false);
  let hudAccum = 0;
  let smoothRpmDeg = -135;
  let menuOrbitAngle = 0.55;
  let firstFrameDone = false;
  let fpsFrames = 0;
  let fpsTime = 0;

  function animate() {
    requestAnimationFrame(animate);
    syncViewport();
    const rawDt = Math.max(0.001, Math.min(0.25, clock.getDelta()));
    const dt = Math.min(0.05, rawDt);

    // Live FPS meter uses real unclamped rawDt (never artificially pinned at 20 FPS!)
    fpsFrames++;
    fpsTime += rawDt;
    if (fpsTime >= 0.45) {
      const fps = Math.round(fpsFrames / fpsTime);
      if (elFpsBadge && settings.showFps) {
        const dprStr = adaptiveQuality.currentDpr.toFixed(2);
        const tierStr = String(adaptiveQuality.vfxTier || 'high').toUpperCase();
        elFpsBadge.textContent = `${fps} FPS · ${dprStr}x · ${tierStr}`;
        elFpsBadge.style.color = fps >= 50 ? '#86efac' : (fps >= 30 ? '#fde047' : '#fca5a5');
      }
      fpsFrames = 0;
      fpsTime = 0;
    }

    if (isGeneratingTrack || contextLost) return;

    if (gameState === 'menu') {
      // Live orbiting 3D showcase around the car on the Golden Harvest track!
      menuOrbitAngle += dt * 0.28;
      const p = raceScene.physics.position;
      const r = 6.2;
      camera.fov = 48;
      camera.near = 0.2;
      camera.updateProjectionMatrix();
      camera.position.set(
        p.x + Math.sin(menuOrbitAngle) * r,
        p.y + 1.95 + Math.sin(menuOrbitAngle * 0.7) * 0.25,
        p.z + Math.cos(menuOrbitAngle) * r
      );
      camera.lookAt(p.x, p.y + 0.85, p.z);
      if (raceScene.track?.update) {
        raceScene.track.update(raceScene.elapsedTime + dt, p, raceScene.physics.velocity, false);
        raceScene.elapsedTime += dt;
      }
      if (raceScene.sunFlare?.userData?.update) {
        raceScene.sunFlare.userData.update(camera);
      }
      if (useBloom && composer) composer.render(); else renderer.render(raceScene.scene, camera);
      if (!firstFrameDone) firstFrameDone = true;
      return;
    }

    if (settingsOpen) {
      // Paused mid-race: keep rendering live 3D frame so graphics settings preview immediately!
      if (useBloom && composer) composer.render(); else renderer.render(raceScene.scene, camera);
      return;
    }

    const ctrl = stageFinishShown
      ? { steer: 0, throttle: 0, brake: 0.72, handbrake: false, nitro: false }
      : input.poll(dt, raceScene.physics.speedKmh || 0);

    const manualGas = !!(input.touchState?.gas || input.keys?.has('KeyW') || input.keys?.has('ArrowUp'));
    const holdingLaunchBrake = (ctrl.brake || 0) > 0.25 || !!ctrl.handbrake;
    if (countdown.state === 'counting' && input.autoGas && !manualGas) {
      ctrl.throttle = holdingLaunchBrake ? 1.0 : 0;
    }

    const cdState = countdown.update(dt, ctrl, audio.muted ? null : audio.ctx);
    if (cdState.justLaunched && cdState.falseStartPenaltySec > 0) {
      telemetry.setFalseStartPenalty(cdState.falseStartPenaltySec);
    }
    let simDt = dt;
    if (raceScene._hitStopCd > 0) raceScene._hitStopCd = Math.max(0, raceScene._hitStopCd - dt);
    if ((raceScene._hitStopTimer || 0) <= 0 && (raceScene._hitStopCd || 0) <= 0 && (raceScene.physics?.impactEvent || 0) >= 0.58) {
      raceScene._hitStopTimer = 0.036;
      raceScene._hitStopCd = 0.85;
    }
    if ((raceScene._hitStopTimer || 0) > 0) {
      raceScene._hitStopTimer = Math.max(0, raceScene._hitStopTimer - dt);
      simDt = dt * 0.08;
    }
    const aqState = adaptiveQuality.update(rawDt, null);
    if (composer && aqState?.dpr && Math.abs((composer._pixelRatio || 0) - aqState.dpr) > 0.01) {
      composer.setPixelRatio(aqState.dpr);
    }
    if (raceScene.setVfxBudget && aqState?.vfxBudget) {
      raceScene.setVfxBudget(aqState.vfxBudget);
    }
    try {
      raceScene.update(simDt, ctrl, camera, cdState, renderer);
      audio.update(dt, raceScene.physics, raceScene.stageId, cdState.isLocked ? (cdState.revAllowed ? ctrl.throttle : 0) : ctrl.throttle);
      if (raceScene.raceStarted && !raceScene.stageFinished) {
        telemetry.update(simDt, raceScene.physics, raceScene.getIntegrityPercent ? raceScene.getIntegrityPercent() : 100);
      }
      const isCockpitNow = raceScene.isCockpitCamera ? raceScene.isCockpitCamera() : false;
      document.body.classList.toggle('cam-cockpit', isCockpitNow);
      const camModeNow = raceScene.getCameraModeId ? raceScene.getCameraModeId() : (isCockpitNow ? 'cockpit' : 'chase');
      splatter.update(dt, {
        isCockpit: isCockpitNow,
        cameraMode: camModeNow,
        qualityTier: aqState?.vfxBudget?.tierIdx ?? 2,
        puddleSplashIntensity: raceScene.physics.puddleSplashIntensity || 0,
        offRoad: !!raceScene.physics.offRoad,
        speedKmh: raceScene.physics.speedKmh || 0,
      });
    } catch (err) {
      console.error('[RallyLoop]', err);
    }
    if (useBloom && composer) composer.render(); else renderer.render(raceScene.scene, camera);

    if (!firstFrameDone) firstFrameDone = true;

    hudAccum += dt;
    if (hudAccum >= 0.04) {
      const hudDt = hudAccum;
      hudAccum = 0;
      const p = raceScene.physics;
      if (elOfftrackBanner) {
        if (p.offTrackWarning) {
          elOfftrackBanner.textContent = `⚠️ ВЫЛЕТ С ТРАССЫ • ВОЗВРАТ ${(p.offTrackCountdown || 0).toFixed(1)}с`;
          elOfftrackBanner.style.opacity = '1';
        } else if ((p.resetBannerTimer || 0) > 0.05) {
          elOfftrackBanner.textContent = '↺ ВОЗВРАТ НА ЧЕКПОИНТ';
          elOfftrackBanner.style.opacity = '1';
        } else {
          elOfftrackBanner.style.opacity = '0';
        }
      }
      if (elWrongWayBanner) {
        const showWw = !!p.isWrongWay;
        elWrongWayBanner.classList.toggle('show', showWw);
        if (showWw) {
          const rem = Math.max(0, 4.5 - (p.wrongWayTime || 0));
          elWrongWayBanner.textContent = `↺ НЕ ТУДА! • СБРОС ${rem.toFixed(1)}с`;
        }
      }
      const rpm = p.rpm || 0;
      const rpmFrac = THREE.MathUtils.clamp(rpm / 8000, 0, 1.03);
      const targetDeg = -135 + rpmFrac * 240;
      smoothRpmDeg += (targetDeg - smoothRpmDeg) * 0.42;

      const curSpeed = p.speedKmh || 0;
      if (elSpeed && curSpeed !== hudCache.speed) {
        hudCache.speed = curSpeed;
        elSpeed.textContent = String(curSpeed);
      }

      const curGear = p.gear || 1;
      if (elGear && curGear !== hudCache.gear) {
        const hadPrev = hudCache.gear !== -1;
        hudCache.gear = curGear;
        elGear.textContent = String(curGear);
        if (hadPrev) {
          hudCache.gearPopToggle = !hudCache.gearPopToggle;
          elGear.classList.toggle('gear-pop-a', hudCache.gearPopToggle);
          elGear.classList.toggle('gear-pop-b', !hudCache.gearPopToggle);
        }
      }

      const isRedline = rpm >= 6550;
      if (elGear && isRedline !== hudCache.redline) {
        hudCache.redline = isRedline;
        elGear.classList.toggle('redline', isRedline);
      }

      if (elShiftLeds.length === 6) {
        const litCount = rpm < 4200 ? 0 : Math.min(6, Math.floor(((rpm - 4200) / 2500) * 6) + 1);
        if (litCount !== hudCache.shiftLit) {
          hudCache.shiftLit = litCount;
          for (let i = 0; i < 6; i++) elShiftLeds[i].classList.toggle('on', i < litCount);
        }
      }
      if (elShiftBar && isRedline !== hudCache.shiftFlash) {
        hudCache.shiftFlash = isRedline;
        elShiftBar.classList.toggle('flash', isRedline);
      }

      if (elNeedle && Math.abs(smoothRpmDeg - hudCache.needleDeg) >= 0.25) {
        hudCache.needleDeg = smoothRpmDeg;
        elNeedle.setAttribute('transform', `translate(124, 106) rotate(${smoothRpmDeg.toFixed(1)})`);
      }

      if (elNitroArc) {
        const nitroFrac = THREE.MathUtils.clamp((p.nitro || 0) / 100, 0, 1);
        const offStr = (106 * (1 - nitroFrac)).toFixed(1);
        if (offStr !== hudCache.nitroOff) {
          hudCache.nitroOff = offStr;
          elNitroArc.setAttribute('stroke-dashoffset', offStr);
        }
        const nCol = p.isBoosting ? '#38bdf8' : '#ffffff';
        if (nCol !== hudCache.nitroCol) {
          hudCache.nitroCol = nCol;
          elNitroArc.setAttribute('stroke', nCol);
        }
      }

      const boostNorm = THREE.MathUtils.clamp(p.turboBoost || 0, 0, 1);
      const boostPct = Math.round(boostNorm * 100);
      if (boostPct !== hudCache.boostPct) {
        hudCache.boostPct = boostPct;
        if (elBoostBar) elBoostBar.style.transform = `scaleX(${(boostPct / 100).toFixed(2)})`;
        if (elBoostVal) elBoostVal.textContent = `${boostPct}%`;
      }
      const alsPopNow = (p.alsPopPulse || 0) > 0.05 || (p.backfireTimer || 0) > 0.02;
      if (elBoostWrap && alsPopNow !== hudCache.alsPop) {
        hudCache.alsPop = alsPopNow;
        elBoostWrap.classList.toggle('als-pop', alsPopNow);
      }

      const isWet = (p.weatherWetness || 0) > 0.22;
      const gripKey = p.isAirborne ? 'air' : (p.isDrifting ? 'drift' : (isWet ? 'wet' : 'gravel'));
      if (elGripPill && gripKey !== hudCache.gripKey) {
        hudCache.gripKey = gripKey;
        const label = gripKey === 'air' ? 'AIR!' : (gripKey === 'drift' ? 'DRIFT!' : (gripKey === 'wet' ? 'WET!' : 'ГРАВИЙ'));
        elGripPill.textContent = label;
        elGripPill.className = `grip-pill state-${gripKey}`;
      }

      if (elTireRect) {
        const tireFill = p.isAirborne ? '#38bdf8' : (p.isDrifting ? '#facc15' : (p.offRoad ? '#f97316' : (isWet ? '#60a5fa' : '#6b7280')));
        if (tireFill !== hudCache.tireFill) {
          hudCache.tireFill = tireFill;
          elTireRect.setAttribute('fill', tireFill);
        }
      }

      const posRank = raceScene.playerPositionRank || 2;
      const lapText = activeSoloMode ? 'TIME ATTACK' : `МЕСТО: ${posRank} / 2`;
      if (elLap && lapText !== hudCache.lapText) {
        hudCache.lapText = lapText;
        elLap.textContent = lapText;
      }
      const progress = raceScene.track?.samples?.[p.lastSampleIdx]?.progress || 0;
      const sectorNum = Math.min(5, Math.floor(progress * 5) + 1);
      if (elSector) {
        let sectorText;
        if (raceScene.track && raceScene.track.closed === false) {
          const totalKm = ((raceScene.track.competitiveLength || 3000) / 1000);
          const doneKm = Math.min(totalKm, totalKm * progress);
          sectorText = `СУ A→B · ${doneKm.toFixed(1)} / ${totalKm.toFixed(1)} км`;
        } else {
          const totalLapsHud = p.stageSpec?.laps || 3;
          sectorText = `КРУГ ${p.lap}/${totalLapsHud} · СЕКТ ${sectorNum}/5`;
        }
        if (sectorText !== hudCache.sectorText) {
          hudCache.sectorText = sectorText;
          elSector.textContent = sectorText;
        }
      }
      if (elHudIntegrityBar && raceScene.getIntegrityPercent) {
        const pct = raceScene.getIntegrityPercent();
        if (pct !== hudCache.integrityPct) {
          hudCache.integrityPct = pct;
          elHudIntegrityBar.style.width = `${pct}%`;
          elHudIntegrityBar.style.backgroundColor = pct > 65 ? '#4ade80' : (pct > 32 ? '#facc15' : '#ef4444');
        }
      }
      if (sectorDeltaTimer > 0) sectorDeltaTimer = Math.max(0, sectorDeltaTimer - hudDt);
      if (raceScene.track?.closed !== false && p.lap > lastKnownLap && !raceScene.stageFinished) {
        lastKnownLap = p.lap;
        runSectorTimes = [];
        lastRecordedSector = -1;
        sectorDeltaTimer = 0;
      }
      const curSecIdx = Math.min(4, Math.floor((progress || 0) * 5));
      if (raceScene.raceStarted && !raceScene.stageFinished && curSecIdx > lastRecordedSector && curSecIdx > 0) {
        const splitIdx = curSecIdx - 1;
        lastRecordedSector = curSecIdx;
        const runElapsed = raceScene.raceTime - raceScene.currentLapStart;
        runSectorTimes[splitIdx] = runElapsed;
        const secRes = seedRecords.recordSector(loadedSeed, loadedMode, splitIdx, runElapsed, selectedCarClass);
        telemetry.recordSector(splitIdx, runElapsed, (secRes && secRes.hasBest) ? secRes.deltaSec : null);
        if (secRes && secRes.hasBest) {
          sectorDeltaText = `СЕКТ ${splitIdx + 1}: ${seedRecords.formatDelta(secRes.deltaSec)}`;
          sectorDeltaAhead = secRes.deltaSec <= 0;
          sectorDeltaTimer = 2.4;
        }
      }
      if (raceScene.stageFinished && !stageFinishShown && elStageFinishModal) {
        const finRawTime = raceScene.stageFinishTime || raceScene.raceTime;
        const finTimeWithPenalty = finRawTime + (telemetry.falseStartPenaltySec || 0);
        if (!Number.isFinite(runSectorTimes[4])) {
          const finElapsed = finRawTime - (raceScene.currentLapStart || 0);
          runSectorTimes[4] = finElapsed;
          const secRes = seedRecords.recordSector(loadedSeed, loadedMode, 4, finElapsed, selectedCarClass);
          telemetry.recordSector(4, finElapsed, (secRes && secRes.hasBest) ? secRes.deltaSec : null);
        }
        const sectorsForPb = runSectorTimes;
        const finRec = seedRecords.submitFinish(loadedSeed, loadedMode, finTimeWithPenalty, sectorsForPb, selectedCarClass);
        if (elFinPbBadge) {
          if (finRec.isNewRecord) {
            elFinPbBadge.textContent = finRec.prevBest ? `🏆 НОВЫЙ РЕКОРД! (${seedRecords.formatDelta(finRec.deltaSec)})` : '🏆 ПЕРВЫЙ РЕКОРД СИДА!';
            elFinPbBadge.style.color = '#4ade80';
          } else {
            elFinPbBadge.textContent = `Лучшее: ${formatTime(finRec.bestTime)} (${seedRecords.formatDelta(finRec.deltaSec)})`;
            elFinPbBadge.style.color = '#fde047';
          }
        }
        if (elHudSeedPb && finRec.bestTime) {
          elHudSeedPb.textContent = `РЕК: ${formatTime(finRec.bestTime)}`;
        }
        if (elFinScorecard) {
          const rawTotalT = raceScene.stageFinishTime || raceScene.raceTime;
          const totalLapsFin = raceScene.physics?.stageSpec?.laps || 3;
          const trackLenM = (raceScene.track?.competitiveLength || 3000) * (raceScene.track?.closed === false ? 1 : totalLapsFin);
          const summary = telemetry.getSummary(rawTotalT, trackLenM);
          const totalT = rawTotalT + (summary.penaltySec || 0);
          const baseScorecardHtml = telemetry.renderScorecardHtml(summary, formatTime, (d) => seedRecords.formatDelta(d));
          const medalKey = String(summary.medal || 'BRONZE').toLowerCase();
          let champHtml = '';
          let isChampWin = false;
          if (championship.active) {
            const integNorm = (raceScene.getIntegrityPercent ? raceScene.getIntegrityPercent() : 100) / 100;
            const damageSnapshot = raceScene.damageState?.getSnapshot ? raceScene.damageState.getSnapshot() : null;
            const cSum = championship.recordStageResult({
              timeSec: totalT,
              rank: posRank,
              integrity: integNorm,
              medal: medalKey,
              damageSnapshot,
            });
            isChampWin = cSum.isFinal && championship.getChampionshipMedal() === 'gold';
            champHtml = championship.renderFinishHtml(cSum);
            if (cSum.isFinal) championship.stop();
          }
          const xpRes = pilotProfile.awardRace({
            medal: medalKey,
            maxKmh: summary.maxSpeedKmh || 0,
            driftMeters: summary.totalDriftScore || 0,
            isChampionshipWin: isChampWin,
          });
          updatePilotProfileUI();
          const xpBanner = `<div style="margin-top:6px;padding:5px 8px;border-radius:6px;background:rgba(255,208,77,0.14);border:1px solid rgba(255,208,77,0.38);font-size:11px;font-weight:800;color:#ffd04d;display:flex;justify-content:space-between;"><span>+${xpRes.gainedXp} XP · +${xpRes.gainedScore} ОЧК.${xpRes.leveledUp ? ' 🎉 НОВЫЙ УРОВЕНЬ!' : ''}</span><span>УР. ${xpRes.level}</span></div>`;
          elFinScorecard.innerHTML = baseScorecardHtml + xpBanner + champHtml;
          const champBtns = elFinScorecard.querySelectorAll('[data-champ-action]');
          champBtns.forEach((btn) => {
            btn.addEventListener('click', async () => {
              if (isGeneratingTrack || btn.disabled) return;
              champBtns.forEach((b) => { b.disabled = true; });
              const doRepair = btn.getAttribute('data-champ-action') === 'repair';
              const rep = championship.applyServiceRepair(doRepair);
              const nextSt = championship.advanceStage();
              if (!nextSt) return;
              elStageFinishModal.classList.remove('open');
              stageFinishShown = false;
              selectedSeed = nextSt.seed;
              selectedMode = 'stage';
              if (elSeedInput) elSeedInput.value = nextSt.seed;
              refreshMenuPreview({ persist: false });
              applyAtmoMoodUI(nextSt.sunset ? 'golden' : 'noon', false);
              applySettings(false);
              await startRace({ carriedDamage: rep.carriedDamage });
            });
          });
        }
        stageFinishShown = true;
        if (elFinTime) elFinTime.textContent = formatTime((raceScene.stageFinishTime || raceScene.raceTime) + (telemetry.falseStartPenaltySec || 0));
        const km = ((raceScene.track?.competitiveLength || 3000) / 1000).toFixed(1);
        if (elFinMeta) {
          const clsLbl = selectedCarClass === 'rwd' ? 'RWD' : '4WD';
          if (activeSoloMode) {
            const deltaTxt = finRec.prevBest !== null ? `Δ ${seedRecords.formatDelta(finRec.deltaSec)}` : 'Первый PB';
            const pbTxt = finRec.bestTime ? formatTime(finRec.bestTime) : '--:--.--';
            elFinMeta.textContent = `Time Attack (${clsLbl}) · PB: ${pbTxt} · ${deltaTxt} · Сид: ${loadedSeed} · ${km} км`;
          } else {
            const diffLbl = RACE_MODE_LABELS[raceScene.aiDifficulty] || 'Ралли';
            elFinMeta.textContent = `Место: ${posRank} / 2 (${diffLbl} · ${clsLbl}) · Сид: ${loadedSeed} · ${km} км`;
          }
        }
        elStageFinishModal.classList.add('open');
      }

      if (elBest) {
        if (activeSoloMode) {
          const pbRec = seedRecords.getRecord(loadedSeed, loadedMode, selectedCarClass);
          if (pbRec && Number.isFinite(pbRec.bestTime)) {
            const curLapT = raceScene.raceTime - raceScene.currentLapStart;
            const expected = pbRec.bestTime * Math.max(0.01, progress);
            const delta = curLapT - expected;
            elBest.textContent = `PB ${formatTime(pbRec.bestTime)} (${seedRecords.formatDelta(delta)})`;
            elBest.classList.toggle('ahead', delta <= 0);
          } else {
            elBest.textContent = 'PB: НЕТ РЕКОРДА';
            elBest.classList.remove('ahead');
          }
        } else {
          const gap = raceScene.rivalGapSec || 0;
          const sign = gap >= 0 ? '+' : '';
          elBest.textContent = `ОТРЫВ: ${sign}${gap.toFixed(1)}с`;
          elBest.classList.toggle('ahead', gap < 0);
        }
      }

      if (elTime) elTime.textContent = formatTime(raceScene.raceTime);
      if (elSubDelta) {
        let subText = '';
        let subCls = 'comic-txt';
        if (p.isLaunchControl) {
          subText = 'LAUNCH CONTROL';
          subCls = 'comic-txt drift';
        } else if ((p.jumpTelemetryTimer || 0) > 0 && (p.lastJumpDistM || 0) >= 12) {
          subText = `🚀 ПРЫЖОК ${p.lastJumpDistM}м · ${(p.lastJumpAirTime || 0).toFixed(1)}с`;
          subCls = 'comic-txt ahead';
        } else if (p.isDrifting) {
          const dAng = Number.isFinite(p.driftAngleDeg) ? Math.round(p.driftAngleDeg) : 0;
          const dPts = Number.isFinite(p.driftScoreCurrent) ? Math.round(p.driftScoreCurrent) : 0;
          subText = `DRIFT ${dAng}°  +${dPts}`;
          subCls = 'comic-txt drift';
        } else if (raceScene.bestLapTime !== null) {
          const curLapT = raceScene.raceTime - raceScene.currentLapStart;
          const expected = raceScene.bestLapTime * Math.max(0.01, progress);
          const delta = curLapT - expected;
          const sign = delta >= 0 ? '+' : '';
          subText = `${sign}${delta.toFixed(2)}s`;
          subCls = delta <= 0 ? 'comic-txt ahead' : 'comic-txt';
        } else if (sectorDeltaTimer > 0 && sectorDeltaText) {
          subText = sectorDeltaText;
          subCls = sectorDeltaAhead ? 'comic-txt ahead' : 'comic-txt';
        }
        const subKey = subCls + '|' + subText;
        if (subKey !== hudCache.subDeltaKey) {
          hudCache.subDeltaKey = subKey;
          elSubDelta.textContent = subText;
          elSubDelta.className = subCls;
        }
      }

      // v7.1 Cartoon Action Callout Pill (big drifts, big jumps, launch control)
      if (elActionCallout) {
        if (p.isLaunchControl) {
          elActionCallout.textContent = 'LAUNCH!';
          elActionCallout.className = 'show callout-launch';
        } else if ((p.jumpTelemetryTimer || 0) > 0 && (p.lastJumpAirTime || 0) >= 0.45) {
          elActionCallout.textContent = `ПОЛЁТ ${(p.lastJumpAirTime || 0).toFixed(1)}с!`;
          elActionCallout.className = 'show callout-air';
        } else if (p.isDrifting && Math.abs(p.driftAngleDeg || 0) >= 14) {
          elActionCallout.textContent = `DRIFT ${Math.round(Math.abs(p.driftAngleDeg))}°!`;
          elActionCallout.className = 'show callout-drift';
        } else {
          elActionCallout.className = '';
        }
      }

      // v7.1 WRC Pacenote Sign Card with Severity Themes
      const pn = raceScene.getPacenote();
      if (!stageFinishShown) coDriver.update(pn, p.speedKmh || 0);
      if (elPaceHud && pn && (pn.dir !== 0 || pn.isCrest || pn.isFinish)) {
        elPaceHud.style.opacity = '1';
        let sevClass = 'pn-sev-fast';
        if (pn.isFinish) {
          sevClass = 'pn-sev-finish';
          elPaceArrow.textContent = '🏁';
          elPaceLabel.textContent = 'ФИНИШ СУ';
        } else if (pn.isHairpin) {
          sevClass = 'pn-sev-hairpin';
          elPaceArrow.textContent = pn.dir < 0 ? '↶' : '↷';
          elPaceLabel.textContent = pn.dir < 0 ? 'ШПИЛЬКА ЛЕВО' : 'ШПИЛЬКА ПРАВО';
        } else if (pn.dir !== 0) {
          sevClass = pn.grade <= 2 ? 'pn-sev-medium' : ((pn.isBigJump || pn.isDoubleCrest) ? 'pn-sev-jump' : 'pn-sev-fast');
          elPaceArrow.textContent = pn.dir < 0 ? '↰' : '↱';
          const crestTag = pn.isBlindCorner ? ' · СЛЕПОЙ ГРЕБЕНЬ' : (pn.isBigJump ? ' · БОЛЬШОЙ ТРАМПЛИН' : (pn.isDoubleCrest ? ' · ДВОЙНОЙ ГРЕБЕНЬ' : (pn.isCrest ? ' · ТРАМПЛИН' : '')));
          elPaceLabel.textContent = `${pn.grade} ${pn.dir < 0 ? 'ЛЕВО' : 'ПРАВО'}${crestTag}`;
        } else {
          sevClass = 'pn-sev-jump';
          elPaceArrow.textContent = '▲';
          elPaceLabel.textContent = pn.isBigJump ? 'БОЛЬШОЙ ТРАМПЛИН!' : (pn.isDoubleCrest ? 'ДВОЙНОЙ ГРЕБЕНЬ' : 'ТРАМПЛИН');
        }
        elPaceHud.className = sevClass;
        elPaceDist.textContent = `${pn.distM}м`;
      } else if (elPaceHud) {
        elPaceHud.style.opacity = '0';
      }

      if (elSpeedLines && elSpeedLines.style.display !== 'none') {
        elSpeedLines.style.display = 'none';
      }
      if (elBrakeVig) {
        const vigAlpha = (p.isBrakingHard ? 0.65 : (isRedline ? 0.25 : 0)).toFixed(2);
        if (vigAlpha !== hudCache.brakeVig) {
          hudCache.brakeVig = vigAlpha;
          elBrakeVig.style.opacity = vigAlpha;
        }
      }
      if (elSunGlow && raceScene.getSunScreenPos) {
        const sun2d = raceScene.getSunScreenPos(camera);
        if (sun2d && sun2d.visible) {
          const sx = Math.max(-10, Math.min(110, sun2d.x)).toFixed(0);
          const sy = Math.max(-10, Math.min(60, sun2d.y)).toFixed(0);
          const op = (0.35 + sun2d.intensity * 0.65).toFixed(2);
          const sunKey = `${sx}|${sy}|${op}`;
          if (sunKey !== hudCache.sunKey) {
            hudCache.sunKey = sunKey;
            elSunGlow.style.opacity = op;
            elSunGlow.style.background = `radial-gradient(circle at ${sx}% ${sy}%, rgba(255, 240, 185, 0.34) 0%, rgba(255, 198, 118, 0.14) 24%, rgba(255, 172, 92, 0) 56%)`;
          }
        } else if (hudCache.sunKey !== 'off') {
          hudCache.sunKey = 'off';
          elSunGlow.style.opacity = '0.18';
        }
      }

      if (minimapCtx && minimapCanvas) raceScene.drawMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height);
    }
  }
  animate();
}

const _showFatalBootErr = (err) => {
  console.error('[GoldenHarvest] Fatal boot error:', err);
  const elL = document.getElementById('rally-loader');
  const elS = document.getElementById('loader-status-text') || document.getElementById('loader-stage-text') || document.getElementById('loader-sub');
  const elT = document.getElementById('loader-tip-text') || document.getElementById('loader-tip');
  if (elL) { elL.style.display = 'flex'; elL.classList.remove('hidden'); }
  const msg = (err && err.message) ? err.message : String(err || 'Ошибка запуска');
  if (elS) elS.textContent = `Ошибка запуска: ${msg}`;
  if (elT) elT.innerHTML = `<span style="color:#ff8a65;font-weight:800;">⚠️ ${msg.replace(/</g, '&lt;')}</span> <button onclick="location.reload()" style="margin-left:8px;padding:4px 10px;border-radius:6px;border:1px solid #ffd04d;background:#ff8c32;color:#111;font-weight:900;cursor:pointer;">ПОВТОРИТЬ</button>`;
};
window.addEventListener('unhandledrejection', (e) => { if (document.getElementById('rally-loader') && !document.getElementById('rally-loader').classList.contains('hidden')) _showFatalBootErr(e.reason); });
try {
  const bootRes = bootTestDrive();
  if (bootRes && typeof bootRes.catch === 'function') {
    bootRes.catch((err) => { throw err; });
  }
} catch (err) {
  console.error('[GoldenHarvest] Fatal boot error:', err);
  const elL = document.getElementById('rally-loader');
  const elS = document.getElementById('loader-status-text') || document.getElementById('loader-stage-text') || document.getElementById('loader-sub');
  const elT = document.getElementById('loader-tip-text') || document.getElementById('loader-tip');
  if (elL) { elL.style.display = 'flex'; elL.classList.remove('hidden'); }
  const msg = (err && err.message) ? err.message : String(err || 'Ошибка запуска');
  if (elS) elS.textContent = `Ошибка запуска: ${msg}`;
  if (elT) elT.innerHTML = `<span style="color:#ff8a65;font-weight:800;">⚠️ ${msg.replace(/</g, '&lt;')}</span> <button onclick="location.reload()" style="margin-left:8px;padding:4px 10px;border-radius:6px;border:1px solid #ffd04d;background:#ff8c32;color:#111;font-weight:900;cursor:pointer;">ПОВТОРИТЬ</button>`;
}
