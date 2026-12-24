/**
 * NEON RALLY 3D — GarageShowroomScene.js
 * Full 3D interactive Garage Showroom wiring ALL 5 Garage models (#29-#33)
 * and ALL 4 playable Rally Cars (#1-#10) on the rotating LED turntable.
 */
import * as THREE from 'three';
import { createGarageRoomShell } from '../assets/models/GarageRoomShell.js';
import { createGarageTurntable } from '../assets/models/GarageTurntable.js';
import { createGarageToolboxBench } from '../assets/models/GarageToolboxBench.js';
import { createGarageProp } from '../assets/models/GaragePropsSet.js';
import {
  createGarageBanners,
  updateGarageBanners,
  BANNER_ACCENTS,
} from '../assets/models/GarageBanners.js';
import { getVehicleById } from '../game/VehicleCatalog.js';

export const SHOWROOM_THEMES = [
  { key: 'cyan', label: 'Циан', hex: 0x00e5ff, css: '#00e5ff', shell: 'neonStudioHangar', turntable: 'neonShowroom' },
  { key: 'magenta', label: 'Маджента', hex: 0xff2a85, css: '#ff2a85', shell: 'neonStudioHangar', turntable: 'cyberCarbon' },
  { key: 'amber', label: 'Янтарь', hex: 0xffae00, css: '#ffae00', shell: 'rallyServiceBay', turntable: 'proMotorsport' },
];

export const CAMERA_PRESETS = {
  orbit: { label: '3/4', pos: [4.6, 2.05, 5.2], target: [0, 0.95, 0] },
  front: { label: 'Фронт', pos: [0.3, 1.45, 5.6], target: [0, 0.9, 0] },
  rear: { label: 'Зад/Спойлер', pos: [-3.9, 1.85, -4.6], target: [0, 0.95, 0] },
  low: { label: 'Колёса', pos: [3.2, 0.78, 2.3], target: [0, 0.55, 0.2] },
  wide: { label: 'Весь гараж', pos: [6.8, 3.1, 7.2], target: [0, 1.35, -0.8] },
};

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

export class GarageShowroomScene {
  constructor(options = {}) {
    this.isLegacyGL = !!options.isLegacyGL;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060a12);
    this.scene.fog = new THREE.Fog(0x060a12, 16, 36);

    this.themeIdx = 0;
    this.currentCarId = options.carId || 'strada';
    this.currentLivery = options.livery || getVehicleById(this.currentCarId).defaultLivery;
    this.lightPodOn = true;
    this.headlightsOn = true;
    this.autoSpin = true;
    this.spinSpeed = 0.28;

    this.envGroup = new THREE.Group();
    this.envGroup.name = 'GarageEnvironment';
    this.scene.add(this.envGroup);

    this.turntable = null;
    this.currentCarMesh = null;
    this.animatedBanners = [];
    this.elapsedTime = 0;

    // Smooth camera lerp state
    this._lerpCam = false;
    this._setupLights();
    this.buildEnvironment();
    this.setCar(this.currentCarId, this.currentLivery);
  }

  _setupLights() {
    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.62);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.55);
    this.keyLight.position.set(4.5, 6.4, 5.2);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    this.keyLight.shadow.camera.left = -7;
    this.keyLight.shadow.camera.right = 7;
    this.keyLight.shadow.camera.top = 7;
    this.keyLight.shadow.camera.bottom = -7;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x00e5ff, 0.85);
    this.rimLight.position.set(-5.5, 3.6, -5.0);
    this.scene.add(this.rimLight);

    this.topSoftboxLight = new THREE.PointLight(0xeef6ff, 2.2, 14, 1.2);
    this.topSoftboxLight.position.set(0, 5.4, 0);
    this.scene.add(this.topSoftboxLight);

    this.accentLight = new THREE.PointLight(0x00e5ff, 2.0, 12, 1.3);
    this.accentLight.position.set(0, 2.6, -6.2);
    this.scene.add(this.accentLight);
  }

  buildEnvironment() {
    // Clear previous environment
    while (this.envGroup.children.length > 0) {
      this.envGroup.remove(this.envGroup.children[0]);
    }
    this.animatedBanners.length = 0;

    const theme = SHOWROOM_THEMES[this.themeIdx];
    this.rimLight.color.setHex(theme.hex);
    this.accentLight.color.setHex(theme.hex);

    // 1. Model #30: GarageRoomShell (18m x 18m x 6.8m hangar)
    const shell = createGarageRoomShell({
      variant: theme.shell,
      width: 18,
      depth: 18,
      height: 6.8,
      accentHex: theme.hex,
    });
    this.envGroup.add(shell);

    // 2. Model #29: GarageTurntable (center podium at 0,0,0)
    this.turntable = createGarageTurntable({
      variant: theme.turntable,
      accentHex: theme.hex,
      accentCss: theme.css,
    });
    this.envGroup.add(this.turntable);

    // 3. Model #31: GarageToolboxBench (Left pit-service wall at x = -7.6)
    const bench = createGarageToolboxBench({ variant: 'fullServiceStation', color: 'racingRed' });
    bench.position.set(-7.65, 0, -1.6);
    bench.rotation.y = Math.PI / 2;
    this.envGroup.add(bench);

    const chest = createGarageToolboxBench({ variant: 'rollingToolChest', color: 'racingRed' });
    chest.position.set(-7.55, 0, 0.75);
    chest.rotation.y = Math.PI / 2 + 0.12;
    this.envGroup.add(chest);

    const telemetry = createGarageToolboxBench({ variant: 'telemetryCart', color: 'racingRed' });
    telemetry.position.set(-7.35, 0, -3.75);
    telemetry.rotation.y = Math.PI / 2 - 0.25;
    this.envGroup.add(telemetry);

    // 4. Model #32: GaragePropsSet (Right service corner + rear flanks)
    const tireRack = createGarageProp({ variant: 'tireRack' });
    tireRack.position.set(7.55, 0, -2.5);
    tireRack.rotation.y = -Math.PI / 2;
    this.envGroup.add(tireRack);

    const fuelDrums = createGarageProp({ variant: 'racingFuelDrums' });
    fuelDrums.position.set(7.1, 0, 1.35);
    fuelDrums.rotation.y = -Math.PI * 0.68;
    this.envGroup.add(fuelDrums);

    const floorJack = createGarageProp({ variant: 'floorJackAndStands' });
    floorJack.position.set(-4.35, 0, 3.1);
    floorJack.rotation.y = 0.55;
    this.envGroup.add(floorJack);

    const compressor = createGarageProp({ variant: 'airCompressorRig' });
    compressor.position.set(7.25, 0, -0.35);
    compressor.rotation.y = -Math.PI * 0.42;
    this.envGroup.add(compressor);

    // 5. Model #33: GarageBanners (Hero neon sign, team banners, telemetry board, trophy cabinet)
    const heroSign = createGarageBanners({ variant: 'neonHeroSign', accent: theme.key });
    heroSign.position.set(0, 5.15, -8.68);
    this.envGroup.add(heroSign);
    this.animatedBanners.push(heroSign);

    const teamBanners = createGarageBanners({ variant: 'teamSponsorBanners', accent: theme.key });
    teamBanners.position.set(-5.8, 3.35, -8.72);
    teamBanners.scale.setScalar(0.95);
    this.envGroup.add(teamBanners);

    const stageBoard = createGarageBanners({ variant: 'stageTelemetryBoard', accent: theme.key });
    stageBoard.position.set(5.45, 3.1, -8.7);
    this.envGroup.add(stageBoard);
    this.animatedBanners.push(stageBoard);

    const trophyCabinet = createGarageBanners({ variant: 'trophyShowcase', accent: theme.key });
    trophyCabinet.position.set(5.45, 0, -8.25);
    this.envGroup.add(trophyCabinet);
    this.animatedBanners.push(trophyCabinet);

    // Re-attach current car onto the new turntable deck if one is active
    if (this.currentCarMesh) {
      this._mountCarOnTurntable(this.currentCarMesh);
    }
  }

  _mountCarOnTurntable(carMesh) {
    const deck = this.turntable?.userData?.rotatableDeck;
    const deckH = this.turntable?.userData?.deckHeight ?? 0.24;
    if (!deck) return;
    carMesh.position.set(0, deckH, 0);
    // Face slightly toward front-right camera
    carMesh.rotation.set(0, Math.PI * 0.82, 0);
    deck.add(carMesh);
  }

  setCar(carId, liveryKey = null) {
    const spec = getVehicleById(carId);
    this.currentCarId = spec.id;
    this.currentLivery = liveryKey || spec.defaultLivery;

    if (this.currentCarMesh && this.currentCarMesh.parent) {
      this.currentCarMesh.parent.remove(this.currentCarMesh);
    }

    const carMesh = spec.createMesh({
      livery: this.currentLivery,
      includeLightPod: this.lightPodOn && spec.supportsLightPod,
      headlightsOn: this.headlightsOn,
      underglowOn: true,
      isLegacyGL: this.isLegacyGL,
    });
    this.currentCarMesh = carMesh;
    this._mountCarOnTurntable(carMesh);
    return spec;
  }

  setLivery(liveryKey) {
    return this.setCar(this.currentCarId, liveryKey);
  }

  toggleLightPod() {
    this.lightPodOn = !this.lightPodOn;
    this.setCar(this.currentCarId, this.currentLivery);
    return this.lightPodOn;
  }

  toggleHeadlights() {
    this.headlightsOn = !this.headlightsOn;
    this.setCar(this.currentCarId, this.currentLivery);
    return this.headlightsOn;
  }

  cycleTheme() {
    this.themeIdx = (this.themeIdx + 1) % SHOWROOM_THEMES.length;
    this.buildEnvironment();
    return SHOWROOM_THEMES[this.themeIdx];
  }

  requestCameraPreset(presetKey) {
    const p = CAMERA_PRESETS[presetKey] || CAMERA_PRESETS.orbit;
    _camTargetPos.set(p.pos[0], p.pos[1], p.pos[2]);
    _camTargetLook.set(p.target[0], p.target[1], p.target[2]);
    this._lerpCam = true;
  }

  getTriangleCount() {
    let tris = 0;
    this.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        const g = obj.geometry;
        tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
      }
    });
    return Math.round(tris);
  }

  update(dt, camera, controls) {
    const clampedDt = Math.min(0.05, dt);
    this.elapsedTime += clampedDt;

    if (this.turntable?.userData?.update) {
      this.turntable.userData.update(clampedDt, this.autoSpin ? this.spinSpeed : 0, this.elapsedTime);
    }
    for (let i = 0; i < this.animatedBanners.length; i++) {
      updateGarageBanners(this.animatedBanners[i], this.elapsedTime);
    }

    if (this._lerpCam && camera && controls) {
      const k = 1 - Math.exp(-6.5 * clampedDt);
      camera.position.lerp(_camTargetPos, k);
      controls.target.lerp(_camTargetLook, k);
      if (camera.position.distanceToSquared(_camTargetPos) < 0.002) {
        this._lerpCam = false;
      }
    }
  }
}
