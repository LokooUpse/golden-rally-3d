import * as THREE from 'three';

const MIRROR_POS = { x: 0, y: 1.39, z: -0.34 };
const TARGET_W = 256;
const TARGET_H = 96;
const MIRROR_FRAME_SIZE = [0.24, 0.068, 0.016];
const MIRROR_GLASS_SIZE = [0.222, 0.056];
const LED_SIZE = [0.022, 0.01, 0.008];
const LED_COUNT = 6;
const LED_OFF_COLOR = 0x1a1e24;
const LED_ON_COLORS = [
  0x22ee55,
  0x22ee55,
  0xffb020,
  0xffb020,
  0xff2b2b,
  0xff2b2b,
];
const LED_THRESHOLDS = [0.42, 0.54, 0.66, 0.76, 0.84, 0.90];
const REDLINE_RATIO = 0.92;
const REDLINE_BLINK_HZ = 14;
const LOOK_BACK_DIST = 30;

export class CockpitMirror {
  constructor(scene, carMesh, mirrorPos = null) {
    this._scene = scene || null;
    this._carMesh = carMesh || null;
    this._mirrorPos = mirrorPos ? { x: mirrorPos.x ?? MIRROR_POS.x, y: mirrorPos.y ?? MIRROR_POS.y, z: mirrorPos.z ?? MIRROR_POS.z } : { ...MIRROR_POS };
    this._frameCounter = 0;
    this._blinkTime = 0;
    this._shakeTime = 0;
    this._shakePitch = 0;
    this._shakeVel = 0;

    this._tmpCamLocal = new THREE.Vector3();
    this._tmpTargetLocal = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();

    this._geometries = [];
    this._materials = [];

    this.renderTarget = new THREE.WebGLRenderTarget(TARGET_W, TARGET_H, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false,
    });

    this.mirrorGroup = new THREE.Group();
    this.mirrorGroup.name = 'CockpitMirrorGroup';
    this.mirrorGroup.position.set(this._mirrorPos.x, this._mirrorPos.y, this._mirrorPos.z);

    const frameGeo = new THREE.BoxGeometry(...MIRROR_FRAME_SIZE);
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0x171a20,
      roughness: 0.55,
      metalness: 0.35,
    });
    const frameMesh = new THREE.Mesh(frameGeo, frameMat);
    this.mirrorGroup.add(frameMesh);
    this._geometries.push(frameGeo);
    this._materials.push(frameMat);

    const stemGeo = new THREE.BoxGeometry(0.022, 0.085, 0.016);
    const stemMesh = new THREE.Mesh(stemGeo, frameMat);
    stemMesh.position.set(0, 0.078, 0.008);
    stemMesh.rotation.x = -0.35;
    this.mirrorGroup.add(stemMesh);
    this._geometries.push(stemGeo);

    const planeGeo = new THREE.PlaneGeometry(...MIRROR_GLASS_SIZE);
    const uvAttr = planeGeo.attributes.uv;
    if (uvAttr) {
      for (let i = 0; i < uvAttr.count; i++) uvAttr.setX(i, 1 - uvAttr.getX(i));
      uvAttr.needsUpdate = true;
    }
    const planeMat = new THREE.MeshBasicMaterial({
      map: this.renderTarget.texture,
      toneMapped: false,
      side: THREE.FrontSide,
    });
    this.mirrorSurface = new THREE.Mesh(planeGeo, planeMat);
    this.mirrorSurface.position.set(0, 0, 0.0105);
    this.mirrorGroup.add(this.mirrorSurface);
    this._geometries.push(planeGeo);
    this._materials.push(planeMat);

    const ledGeo = new THREE.BoxGeometry(...LED_SIZE);
    const ledSpacing = 0.031;
    const ledBarY = -MIRROR_FRAME_SIZE[1] * 0.5 - 0.009;
    this._geometries.push(ledGeo);

    const barGeo = new THREE.BoxGeometry(0.20, 0.015, 0.011);
    const barMesh = new THREE.Mesh(barGeo, frameMat);
    barMesh.position.set(0, ledBarY, 0.002);
    this.mirrorGroup.add(barMesh);
    this._geometries.push(barGeo);

    this._leds = [];
    for (let i = 0; i < LED_COUNT; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: LED_OFF_COLOR,
        toneMapped: false,
      });
      const led = new THREE.Mesh(ledGeo, mat);
      const offsetX = (i - (LED_COUNT - 1) * 0.5) * ledSpacing;
      led.position.set(offsetX, ledBarY, 0.0085);
      this.mirrorGroup.add(led);
      this._leds.push(led);
      this._materials.push(mat);
    }

    this.mirrorCamera = new THREE.PerspectiveCamera(
      52,
      TARGET_W / TARGET_H,
      0.4,
      620,
    );

    if (this._carMesh) {
      this._carMesh.add(this.mirrorGroup);
    }
  }

  _updateLeds(dt, rpmRatio) {
    const r = Math.max(0, Math.min(1, Number.isFinite(rpmRatio) ? rpmRatio : 0));
    const isRedline = r > REDLINE_RATIO;

    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.05) : 0;
    if (isRedline) {
      this._blinkTime += safeDt;
    } else {
      this._blinkTime = 0;
    }

    const blinkOn = Math.floor(this._blinkTime * REDLINE_BLINK_HZ * 2) % 2 === 0;

    for (let i = 0; i < LED_COUNT; i++) {
      const mat = this._leds[i].material;
      if (isRedline) {
        mat.color.setHex(blinkOn ? LED_ON_COLORS[5] : LED_OFF_COLOR);
      } else if (r >= LED_THRESHOLDS[i]) {
        mat.color.setHex(LED_ON_COLORS[i]);
      } else {
        mat.color.setHex(LED_OFF_COLOR);
      }
    }
  }

  _updateVibration(dt, speedKmh, bump) {
    const clampedDt = Number.isFinite(dt) ? Math.min(Math.max(dt, 0), 0.05) : 0;
    const safeSpd = Number.isFinite(speedKmh) ? Math.abs(speedKmh) : 0;
    const safeBump = Number.isFinite(bump) ? bump : 0;
    const speedFactor = Math.min(safeSpd / 140, 1);
    const bumpStrength = Math.max(0, Math.min(safeBump, 2));

    this._shakeTime += clampedDt * (18 + speedFactor * 28);

    this._shakeVel += (-this._shakePitch * 140 - this._shakeVel * 16 + bumpStrength * 0.6) * clampedDt;
    this._shakePitch += this._shakeVel * clampedDt;

    const microY = Math.sin(this._shakeTime * 1.15) * (0.0006 + speedFactor * 0.0018);
    const microRotZ = Math.cos(this._shakeTime * 0.87) * (0.002 + speedFactor * 0.007);
    const microRotX = Math.sin(this._shakeTime * 1.73) * speedFactor * 0.005;

    this.mirrorGroup.position.set(
      this._mirrorPos.x,
      this._mirrorPos.y + microY + this._shakePitch * 0.08,
      this._mirrorPos.z,
    );
    this.mirrorGroup.rotation.set(this._shakePitch + microRotX, 0, microRotZ);
  }

  update(dt, options = {}) {
    const {
      renderer,
      scene = this._scene,
      carMesh = this._carMesh,
      isCockpit = false,
      rpmRatio = 0,
      speedKmh = 0,
      bump = 0,
      forwardSign = 1,
      skipMirrorRender = false,
      renderStride = 2,
    } = options;

    const active = !!isCockpit;
    this.mirrorGroup.visible = active;
    if (!active) return;

    this._updateLeds(dt, rpmRatio);
    this._updateVibration(dt, speedKmh, bump);
    if (skipMirrorRender) return;

    const stride = Math.max(1, Math.floor(renderStride || 2));
    this._frameCounter += 1;
    if (this._frameCounter > 1 && (this._frameCounter % stride !== 0)) return;

    if (
      !renderer ||
      typeof renderer.setRenderTarget !== 'function' ||
      typeof renderer.render !== 'function' ||
      !scene ||
      !carMesh
    ) {
      return;
    }

    const dir = forwardSign >= 0 ? 1 : -1;
    carMesh.updateMatrixWorld(true);

    this._tmpCamLocal.set(0, Math.max(1.12, this._mirrorPos.y - 0.01), 0.35 * dir);
    this._tmpTargetLocal.set(0, 1.15, LOOK_BACK_DIST * dir);
    carMesh.localToWorld(this._tmpCamLocal);
    carMesh.localToWorld(this._tmpTargetLocal);

    carMesh.getWorldQuaternion(this._tmpQuat);
    this._tmpUp.set(0, 1, 0).applyQuaternion(this._tmpQuat).normalize();

    this.mirrorCamera.position.copy(this._tmpCamLocal);
    this.mirrorCamera.up.copy(this._tmpUp);
    this.mirrorCamera.lookAt(this._tmpTargetLocal);
    this.mirrorCamera.updateMatrixWorld(true);

    const prevTarget =
      typeof renderer.getRenderTarget === 'function'
        ? renderer.getRenderTarget()
        : null;
    const prevCarVisible = carMesh.visible;
    const prevShadowAutoUpdate = renderer.shadowMap ? renderer.shadowMap.autoUpdate : null;

    carMesh.visible = false;
    if (renderer.shadowMap) renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(this.renderTarget);
      renderer.clear?.();
      renderer.render(scene, this.mirrorCamera);
    } finally {
      renderer.setRenderTarget(prevTarget);
      carMesh.visible = prevCarVisible;
      if (renderer.shadowMap && prevShadowAutoUpdate !== null) {
        renderer.shadowMap.autoUpdate = prevShadowAutoUpdate;
      }
    }
  }

  dispose() {
    if (this.mirrorGroup.parent) {
      this.mirrorGroup.parent.remove(this.mirrorGroup);
    }
    this.renderTarget.dispose();
    for (const geo of this._geometries) {
      geo.dispose();
    }
    for (const mat of this._materials) {
      mat.dispose();
    }
    this._geometries.length = 0;
    this._materials.length = 0;
    this._leds.length = 0;
  }
}
