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
import { RallyRaceScene } from '../scenes/RallyRaceScene.js';
import { RallyInputController } from '../input/RallyInputController.js';
import { VEHICLE_CATALOG } from '../game/VehicleCatalog.js';
import { RallyAudio } from '../audio/RallyAudio.js';

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 100) % 100);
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const maxDpr = ('ontouchstart' in window) ? 1.65 : 2.0;
  const getSafeSize = () => {
    const w = Math.max(1, Math.round(wrap.clientWidth || window.innerWidth || 360));
    const h = Math.max(1, Math.round(wrap.clientHeight || window.innerHeight || 640));
    return { w, h };
  };
  let lastW = 0, lastH = 0;
  const initSz = getSafeSize();
  lastW = initSz.w; lastH = initSz.h;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(initSz.w, initSz.h, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  wrap.appendChild(renderer.domElement);

  buildTachometerTicks();

  const camera = new THREE.PerspectiveCamera(60, initSz.w / initSz.h, 0.2, 950);
  const raceScene = new RallyRaceScene({ stageId: 'canyon', carId: 'strada' });

  // AAA Post-Processing Pipeline: Selective HDR UnrealBloomPass + Filmic OutputPass!
  let composer = null;
  let bloomPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    composer.setSize(initSz.w, initSz.h);
    composer.addPass(new RenderPass(raceScene.scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(initSz.w * 0.5)), Math.max(1, Math.floor(initSz.h * 0.5))),
      0.28, // crisp selective glow strength for sunlit countryside
      0.50, // soft golden halo radius
      0.88  // high threshold so ONLY sun, taillights, flames & clearcoat specular glints bloom!
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
  } catch (e) {
    composer = null;
  }

  // Procedural Golden Desert IBL Environment Map via PMREMGenerator (juicy reflections & sun glints on car paint, glass & chrome!)
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x63c5ff);
    const envSky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x9cdbff, side: THREE.BackSide })
    );
    envScene.add(envSky);
    const envGround = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0x4ca63c })
    );
    envGround.rotation.x = -Math.PI / 2;
    envGround.position.y = -4;
    envScene.add(envGround);
    const envSun = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    envSun.position.set(11, 8, -7);
    envScene.add(envSun);
    const envSunGlow = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd27d, transparent: true, opacity: 0.65 })
    );
    envSunGlow.position.set(11, 8, -7);
    envScene.add(envSunGlow);
    const dayEnvRT = pmrem.fromScene(envScene, 0.04);
    raceScene.dayEnvTex = dayEnvRT.texture;
    // Build fiery violet-orange Sunset IBL environment map for real sunset reflections on car paint & glass!
    envScene.background = new THREE.Color(0x522546);
    envSky.material.color.setHex(0xb84a39);
    envGround.material.color.setHex(0x7a2e1f);
    envSun.position.set(12, 4.5, 8);
    envSunGlow.position.set(12, 4.5, 8);
    envSunGlow.material.color.setHex(0xff7b2e);
    const sunsetEnvRT = pmrem.fromScene(envScene, 0.04);
    raceScene.sunsetEnvTex = sunsetEnvRT.texture;

    raceScene.scene.environment = raceScene.dayEnvTex;
    raceScene.scene.environmentIntensity = 0.50;
    pmrem.dispose();
  } catch (err) {
    // Graceful fallback if PMREM unavailable on legacy WebGL
  }
  const input = new RallyInputController();
  const audio = new RallyAudio();

  const unlockAudio = () => audio.unlock();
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
  const elPaceHud = document.getElementById('pacenote-hud');
  const elPaceArrow = document.getElementById('pacenote-arrow');
  const elPaceLabel = document.getElementById('pacenote-label');
  const elPaceDist = document.getElementById('pacenote-dist');
  const elStageBtn = document.getElementById('btn-stage');
  const elCarBtn = document.getElementById('btn-car');
  const elCamBtn = document.getElementById('btn-cam');
  const elSunGlow = document.getElementById('vfx-sun-glow');
  const elSpeedLines = document.getElementById('vfx-speed-lines');
  const elBrakeVig = document.getElementById('vfx-brake-vignette');
  const minimapCanvas = document.getElementById('minimap');
  const minimapCtx = minimapCanvas.getContext('2d');

  // Top-right quick buttons
  let sunsetMode = false;
  document.querySelectorAll('.quick-btn').forEach((b) => b.addEventListener('click', () => b.blur()));

  elStageBtn.addEventListener('click', () => {
    sunsetMode = !sunsetMode;
    raceScene.setSunsetMode(sunsetMode);
    if (raceScene.dayEnvTex && raceScene.sunsetEnvTex) {
      raceScene.scene.environment = sunsetMode ? raceScene.sunsetEnvTex : raceScene.dayEnvTex;
      raceScene.scene.environmentIntensity = sunsetMode ? 0.92 : 0.50;
    }
    if (bloomPass) bloomPass.strength = sunsetMode ? 0.44 : 0.28;
    elStageBtn.textContent = sunsetMode ? '🌅' : '☀️';
  });

  let liveryIdx = 0;
  const liveries = [
    { key: 'red', label: '#4' },
    { key: 'blue', label: '#7' },
  ];
  elCarBtn.addEventListener('click', () => {
    liveryIdx = (liveryIdx + 1) % liveries.length;
    raceScene.loadCar(VEHICLE_CATALOG[0].id, liveries[liveryIdx].key);
    elCarBtn.textContent = liveries[liveryIdx].label;
  });

  const cycleCam = () => {
    const mode = raceScene.cycleCameraMode();
    elCamBtn.textContent = mode.id === 'chase' ? '🎥' : (mode.id === 'cockpit' ? '🚘' : (mode.id === 'hood' ? '🏎️' : '🚁'));
  };
  elCamBtn.addEventListener('click', cycleCam);
  input.onCameraToggle = cycleCam;

  const resetOnTrack = () => raceScene.respawnCar();
  document.getElementById('btn-reset').addEventListener('click', resetOnTrack);
  input.onResetTrack = resetOnTrack;

  const elAutoGasBtn = document.getElementById('btn-autogas');
  const elPadGas = document.getElementById('pad-gas');
  if (elAutoGasBtn) {
    elAutoGasBtn.addEventListener('click', () => {
      input.autoGas = !input.autoGas;
      elAutoGasBtn.classList.toggle('active', input.autoGas);
      if (elPadGas) elPadGas.classList.toggle('auto-on', input.autoGas);
    });
  }

  const elAudioBtn = document.getElementById('btn-audio');
  if (elAudioBtn) {
    elAudioBtn.addEventListener('click', () => {
      audio.unlock();
      audio.setMuted(!audio.muted);
      elAudioBtn.textContent = audio.muted ? '🔇' : '🔊';
    });
  }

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
    }
  };
  window.addEventListener('resize', syncViewport);
  window.addEventListener('orientationchange', () => setTimeout(syncViewport, 120));

  const clock = new THREE.Clock();
  let hudAccum = 0;
  let smoothRpmDeg = -135;

  function animate() {
    requestAnimationFrame(animate);
    syncViewport();
    const dt = Math.min(0.05, clock.getDelta());
    const ctrl = input.poll();

    raceScene.update(dt, ctrl, camera);
    audio.update(dt, raceScene.physics, raceScene.stageId, ctrl.throttle);
    if (composer) composer.render(); else renderer.render(raceScene.scene, camera);

    hudAccum += dt;
    if (hudAccum >= 0.04) {
      hudAccum = 0;
      const p = raceScene.physics;
      const rpmFrac = THREE.MathUtils.clamp((p.rpm || 0) / 8000, 0, 1.03);
      const targetDeg = -135 + rpmFrac * 240;
      smoothRpmDeg += (targetDeg - smoothRpmDeg) * 0.42;

      elSpeed.textContent = String(p.speedKmh || 0);
      elGear.textContent = String(p.gear || 1);
      const isRedline = p.rpm >= 6550;
      elGear.classList.toggle('redline', isRedline);

      if (elNeedle) {
        elNeedle.setAttribute('transform', `translate(124, 106) rotate(${smoothRpmDeg.toFixed(1)})`);
      }

      // Curved left Nitro arc (path length ≈ 106)
      if (elNitroArc) {
        const nitroFrac = THREE.MathUtils.clamp((p.nitro || 0) / 100, 0, 1);
        elNitroArc.setAttribute('stroke-dashoffset', String((106 * (1 - nitroFrac)).toFixed(1)));
        elNitroArc.setAttribute('stroke', p.isBoosting ? '#38bdf8' : '#ffffff');
      }

      // Tire grip indicator color feedback
      if (elTire) {
        const tireRect = elTire.firstElementChild;
        if (tireRect) {
          tireRect.setAttribute(
            'fill',
            p.isAirborne ? '#38bdf8' : (p.isDrifting ? '#facc15' : (p.offRoad ? '#f97316' : '#6b7280'))
          );
        }
      }

      // Top-Left stack: POS, GAP to Blue Rival, Sector/Lap (matches reference!)
      const posRank = raceScene.playerPositionRank || 2;
      elLap.textContent = `POS: ${posRank} / 2`;
      const progress = raceScene.track?.samples?.[p.lastSampleIdx]?.progress || 0;
      const sectorNum = Math.min(5, Math.floor(progress * 5) + 1);
      if (elSector) elSector.textContent = `КРУГ ${p.lap} · СЕКТ ${sectorNum}/5`;

      if (elBest) {
        const gap = raceScene.rivalGapSec || 0;
        const sign = gap >= 0 ? '+' : '';
        elBest.textContent = `GAP: ${sign}${gap.toFixed(1)}s`;
        elBest.classList.toggle('ahead', gap < 0);
      }

      // Top-Center giant timer + live Drift / Launch / Delta sub-line
      elTime.textContent = formatTime(raceScene.raceTime);
      if (elSubDelta) {
        if (p.isLaunchControl) {
          elSubDelta.textContent = 'LAUNCH CONTROL';
          elSubDelta.className = 'comic-txt drift';
        } else if (p.isDrifting) {
          elSubDelta.textContent = `DRIFT ${p.driftAngleDeg}°  +${Math.round(p.driftScoreCurrent)}`;
          elSubDelta.className = 'comic-txt drift';
        } else if (raceScene.bestLapTime !== null) {
          const curLapT = raceScene.raceTime - raceScene.currentLapStart;
          const expected = raceScene.bestLapTime * Math.max(0.01, progress);
          const delta = curLapT - expected;
          const sign = delta >= 0 ? '+' : '';
          elSubDelta.textContent = `${sign}${delta.toFixed(2)}s`;
          elSubDelta.className = delta <= 0 ? 'comic-txt ahead' : 'comic-txt';
        } else {
          elSubDelta.textContent = '';
          elSubDelta.className = 'comic-txt';
        }
      }

      // WRC Pacenote Pill
      const pn = raceScene.getPacenote();
      if (pn && (pn.dir !== 0 || pn.isCrest)) {
        elPaceHud.style.opacity = '1';
        const col = pn.isHairpin ? '#ef4444' : (pn.grade <= 2 ? '#f97316' : (pn.grade <= 4 ? '#facc15' : '#4ade80'));
        elPaceHud.style.borderColor = col;
        elPaceArrow.style.color = col;
        if (pn.isHairpin) {
          elPaceArrow.textContent = pn.dir < 0 ? '↶' : '↷';
          elPaceLabel.textContent = pn.dir < 0 ? 'ШПИЛЬКА ЛЕВО' : 'ШПИЛЬКА ПРАВО';
        } else if (pn.dir !== 0) {
          elPaceArrow.textContent = pn.dir < 0 ? '↰' : '↱';
          elPaceLabel.textContent = `${pn.grade} ${pn.dir < 0 ? 'ЛЕВО' : 'ПРАВО'}${pn.isCrest ? ' · ТРАМПЛИН' : ''}`;
        } else {
          elPaceArrow.textContent = '▲';
          elPaceLabel.textContent = 'ТРАМПЛИН';
        }
        elPaceDist.textContent = `${pn.distM}м`;
      } else {
        elPaceHud.style.opacity = '0';
      }

      // Cinematic speed-lines on Nitro / high-speed straights + subtle braking vignette
      if (elSpeedLines) {
        const kmh = p.speedKmh || 0;
        const speedAlpha = p.isBoosting ? 0.62 : Math.max(0, Math.min(0.36, (kmh - 130) / 145));
        elSpeedLines.style.opacity = speedAlpha.toFixed(2);
        elSpeedLines.classList.toggle('nitro', !!p.isBoosting);
        if (speedAlpha > 0.02) {
          const jitterRot = ((raceScene.elapsedTime * 28) % 10).toFixed(1);
          elSpeedLines.style.transform = `rotate(${jitterRot}deg) scale(${p.isBoosting ? 1.04 : 1.0})`;
        }
      }
      if (elBrakeVig) {
        const vigAlpha = p.isBrakingHard ? 0.65 : (isRedline ? 0.25 : 0);
        elBrakeVig.style.opacity = vigAlpha.toFixed(2);
      }
      if (elSunGlow && raceScene.getSunScreenPos) {
        const sun2d = raceScene.getSunScreenPos(camera);
        if (sun2d && sun2d.visible) {
          const sx = Math.max(-10, Math.min(110, sun2d.x)).toFixed(1);
          const sy = Math.max(-10, Math.min(60, sun2d.y)).toFixed(1);
          const op = (0.35 + sun2d.intensity * 0.65).toFixed(2);
          elSunGlow.style.opacity = op;
          elSunGlow.style.background = `radial-gradient(circle at ${sx}% ${sy}%, rgba(255, 240, 185, 0.34) 0%, rgba(255, 198, 118, 0.14) 24%, rgba(255, 172, 92, 0) 56%)`;
        } else {
          elSunGlow.style.opacity = '0.18';
        }
      }

      raceScene.drawMinimap(minimapCtx, minimapCanvas.width, minimapCanvas.height);
    }
  }
  animate();
}

bootTestDrive();
