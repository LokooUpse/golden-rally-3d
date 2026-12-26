/**
 * NEON RALLY 3D — RallyVFX.js (v25 — AAA Stylized Rally Particles & Dynamic Lighting)
 * Zero-allocation pooled particle, skidmark, ember & atmospheric system:
 *   - 128 pooled multi-tone sunlit dust/gravel/smoke clouds driven by wheel slip & drift angle
 *   - 220 pooled persistent 4-wheel tire skidmarks / dark gravel ruts (InstancedMesh, 1 draw call)
 *   - 72 pooled 3D tumbling faceted gravel chunks with gravity & bounce (InstancedMesh, 1 draw call)
 *   - 28 pooled glowing exhaust/backfire sparks & embers (InstancedMesh, 1 draw call)
 *   - 80 floating golden sunbeam dust motes drifting in a volume around the car (Points, 1 draw call)
 *   - Dual-core twin exhaust flames + dynamic real-time PointLight (fiery orange backfire / cyan Nitro / crimson brake)
 *   - Radial jump-landing dust & gravel shockwave burst
 */
import * as THREE from 'three';
import { createSoftParticleTexture } from '../assets/textures/tex_garage_and_vfx.js';
import { createDualCoreExhaustFlame } from '../assets/models/ultra/HeroAtmosphereVFXUltra.js';

const POOL_SIZE = 220;
const ROCK_POOL = 96;
const SPARK_POOL = 48;
const SKID_POOL = 480;
const MOTE_COUNT = 140;
const CONFETTI_POOL = 72;
const WAKE_LEAF_POOL = 96;
const HEAT_RING_POOL = 8;
const SHOCK_RING_POOL = 6;
const SPRAY_POOL = 64;
const _vPos = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _zeroScale = new THREE.Vector3(0.0001, 0.0001, 0.0001);

const WHEEL_LOCAL = [
  { x: -0.78, z: -1.24 }, // FL
  { x: 0.78, z: -1.24 },  // FR
  { x: -0.78, z: 1.24 },  // RL
  { x: 0.78, z: 1.24 },   // RR
];

export class RallyVFX {
  constructor(scene, stageId = 'canyon') {
    this.scene = scene;
    this.stageId = stageId;
    this.group = new THREE.Group();
    this.group.name = 'RallyVFX';
    scene.add(this.group);

    this.softTex = createSoftParticleTexture();
    this.particles = [];
    this.cursor = 0;
    this.emitAccum = 0;
    this.densityScale = 1.0;
    this.sparkAccum = 0;
    this.moteTime = 0;

    // 1-Draw-Call GPU Instanced Stylized Curl-Noise Alpha-Erosion Dust Plumes (220 billboards!)
    const baseQuad = new THREE.PlaneGeometry(1, 1);
    const dustGeo = new THREE.InstancedBufferGeometry();
    dustGeo.index = baseQuad.index;
    dustGeo.attributes.position = baseQuad.attributes.position;
    dustGeo.attributes.uv = baseQuad.attributes.uv;
    dustGeo.instanceCount = POOL_SIZE;

    this._dustPosScale = new Float32Array(POOL_SIZE * 4);
    this._dustLifeRotOp = new Float32Array(POOL_SIZE * 4);
    this._dustColor = new Float32Array(POOL_SIZE * 3);

    this._dustPosScaleAttr = new THREE.InstancedBufferAttribute(this._dustPosScale, 4);
    this._dustLifeRotOpAttr = new THREE.InstancedBufferAttribute(this._dustLifeRotOp, 4);
    this._dustColorAttr = new THREE.InstancedBufferAttribute(this._dustColor, 3);
    this._dustPosScaleAttr.setUsage(THREE.DynamicDrawUsage);
    this._dustLifeRotOpAttr.setUsage(THREE.DynamicDrawUsage);
    this._dustColorAttr.setUsage(THREE.DynamicDrawUsage);

    dustGeo.setAttribute('aPosScale', this._dustPosScaleAttr);
    dustGeo.setAttribute('aLifeRotOp', this._dustLifeRotOpAttr);
    dustGeo.setAttribute('aColor', this._dustColorAttr);

    this.dustShaderMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(-0.55, 0.78, 0.35).normalize() },
      },
      vertexShader: `
        attribute vec4 aPosScale;
        attribute vec4 aLifeRotOp;
        attribute vec3 aColor;
        varying vec2 vUv;
        varying float vLife;
        varying float vOpacity;
        varying float vSeed;
        varying vec3 vColor;
        varying float vCamDist;
        void main() {
          vUv = uv;
          vLife = aLifeRotOp.x;
          float rot = aLifeRotOp.y;
          vOpacity = aLifeRotOp.z;
          vSeed = aLifeRotOp.w;
          vColor = aColor;

          if (vOpacity <= 0.002 || aPosScale.w <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            vCamDist = 999.0;
            return;
          }

          vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
          vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
          float c = cos(rot);
          float s = sin(rot);
          vec2 p = position.xy;
          vec2 rp = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
          // Slightly wider ground-hugging billow silhouette
          rp.x *= aPosScale.w * 1.18;
          rp.y *= aPosScale.w * 0.92;
          vec3 worldPos = aPosScale.xyz + camRight * rp.x + camUp * rp.y;
          vec4 mvPos = viewMatrix * vec4(worldPos, 1.0);
          vCamDist = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying float vLife;
        varying float vOpacity;
        varying float vSeed;
        varying vec3 vColor;
        varying float vCamDist;

        float dHash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }
        float dNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(dHash(i), dHash(i + vec2(1.0, 0.0)), f.x),
            mix(dHash(i + vec2(0.0, 1.0)), dHash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 1.0) discard;

          vec2 seedOff = vec2(vSeed * 13.7, vSeed * 29.3);
          float n1 = dNoise(p * 2.4 + seedOff + vec2(0.0, -vLife * 0.7));
          float n2 = dNoise(p * 4.2 + seedOff * 1.3 + vec2(vLife * 0.4, -vLife * 0.35));

          // Soft volumetric billowy cloud density (zero hard paper edges or ink outlines)
          float lobe = (n1 - 0.5) * 0.42 + (n2 - 0.5) * 0.22;
          float radial = 1.0 - smoothstep(0.06, 0.98, r - lobe);

          // Wide feathered lifetime erosion so dust dissolves like real sunlit air
          float erode = smoothstep(0.16, 1.0, vLife) * 0.68;
          float softMask = smoothstep(erode, erode + 0.46, radial);
          float edgeFeather = 1.0 - smoothstep(0.55, 0.98, r);
          float alpha = softMask * mix(0.65, 1.0, edgeFeather);
          float camFade = smoothstep(1.35, 3.25, vCamDist);
          alpha *= vOpacity * camFade * 0.82;
          if (alpha < 0.012) discard;

          // Smooth volumetric sunlit hemisphere shading + warm backlit translucency
          vec3 nrm = normalize(vec3(p.x * 0.72 + (n2 - 0.5) * 0.28, p.y * 0.88 + (n1 - 0.5) * 0.42, 0.78));
          float ndl = clamp(dot(nrm, uSunDir) * 0.5 + 0.5, 0.0, 1.0);
          float lit = smoothstep(0.14, 0.88, ndl);
          vec3 shadowCol = vColor * vec3(0.62, 0.52, 0.45);
          vec3 topCol = mix(vColor, vec3(1.0, 0.97, 0.90), 0.66);
          vec3 col = mix(shadowCol, vColor, smoothstep(0.0, 0.55, lit));
          col = mix(col, topCol, smoothstep(0.45, 1.0, lit));

          // Soft sunlit translucent silver-lining along upper wisps
          float wispGlow = (1.0 - smoothstep(0.18, 0.72, alpha)) * smoothstep(-0.15, 0.85, p.y + 0.25);
          col += vec3(0.18, 0.15, 0.11) * wispGlow;

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.dustMesh = new THREE.Mesh(dustGeo, this.dustShaderMat);
    this.dustMesh.frustumCulled = false;
    this.dustMesh.renderOrder = 4;
    this.group.add(this.dustMesh);

    const dustColor = this._dustColorFor(stageId);
    const tmpC = new THREE.Color();
    for (let i = 0; i < POOL_SIZE; i++) {
      const tint = (i % 3 === 0) ? 0xf6d39c : (i % 3 === 1 ? dustColor : 0xdba468);
      tmpC.setHex(tint);
      this._dustColor[i * 3] = tmpC.r;
      this._dustColor[i * 3 + 1] = tmpC.g;
      this._dustColor[i * 3 + 2] = tmpC.b;
      this._dustPosScale[i * 4 + 1] = -999;
      this._dustPosScale[i * 4 + 3] = 0;
      this._dustLifeRotOp[i * 4 + 2] = 0;
      this.particles.push({
        active: false,
        x: 0, y: -999, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 1, maxAge: 0.6,
        startScale: 0.5, endScale: 2.5,
        baseOpacity: 0.5,
        rot: (Math.random() - 0.5) * 3.14,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.32 + (i % 5) * 0.10),
        seed: (i * 0.371 + Math.random()) % 10.0,
      });
    }
    this._dustPosScaleAttr.needsUpdate = true;
    this._dustLifeRotOpAttr.needsUpdate = true;
    this._dustColorAttr.needsUpdate = true;
    this._tmpDustColor = new THREE.Color();

    // High-Detail 256x512 Hand-Painted Group-B Rally Tire-Tread & Churned-Dirt Rut Texture!
    // Features pushed-up sunlit outer dirt berms, organic ragged gravel edges, deep pressed-in chevron lugs & scrub streaks.
    const sc = document.createElement('canvas');
    sc.width = 256; sc.height = 512;
    const sg = sc.getContext('2d');
    sg.clearRect(0, 0, 256, 512);

    const STEPS = 64;
    const edgeL = (y) => 36 + Math.sin((y / 512) * Math.PI * 6) * 4.5 + Math.cos((y / 512) * Math.PI * 14 + 0.7) * 2.5;
    const edgeR = (y) => 220 - Math.sin((y / 512) * Math.PI * 6 + 1.4) * 4.5 - Math.cos((y / 512) * Math.PI * 14 + 2.1) * 2.5;

    const traceRut = (padX) => {
      sg.beginPath();
      for (let i = 0; i <= STEPS; i++) {
        const y = (i / STEPS) * 512;
        const x = edgeL(y) - padX;
        if (i === 0) sg.moveTo(x, y);
        else sg.lineTo(x, y);
      }
      for (let i = STEPS; i >= 0; i--) {
        const y = (i / STEPS) * 512;
        sg.lineTo(edgeR(y) + padX, y);
      }
      sg.closePath();
    };

    // Layer 1: Pushed-up sunlit loose dirt berms flanking the dug-in tire groove
    traceRut(16);
    sg.fillStyle = 'rgba(232, 186, 114, 0.36)';
    sg.fill();
    traceRut(8);
    sg.fillStyle = 'rgba(218, 166, 94, 0.52)';
    sg.fill();

    // Layer 2: Compacted churned-earth base rut
    traceRut(0);
    sg.fillStyle = 'rgba(116, 68, 30, 0.74)';
    sg.fill();

    // Layer 3: Deep recessed tire-contact groove & outer shoulder bite walls
    traceRut(-10);
    sg.fillStyle = 'rgba(78, 42, 16, 0.78)';
    sg.fill();

    // Outer shoulder ridge shadows (where tire sidewall bites into gravel)
    sg.strokeStyle = 'rgba(48, 24, 9, 0.88)';
    sg.lineWidth = 10;
    sg.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const y = (i / STEPS) * 512;
      const x = edgeL(y) + 14;
      if (i === 0) sg.moveTo(x, y); else sg.lineTo(x, y);
    }
    sg.stroke();
    sg.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const y = (i / STEPS) * 512;
      const x = edgeR(y) - 14;
      if (i === 0) sg.moveTo(x, y); else sg.lineTo(x, y);
    }
    sg.stroke();

    // Twin longitudinal drainage channels down the center
    sg.fillStyle = 'rgba(42, 20, 8, 0.62)';
    sg.fillRect(114, 16, 8, 480);
    sg.fillRect(134, 16, 8, 480);

    // Staggered Group-B Rally Chevron Tread Lugs with pressed-in relief (dark cavity + warm soil crest!)
    for (let y = 18; y < 488; y += 30) {
      // Left angled tread block (dark pressed-in lug)
      sg.fillStyle = 'rgba(38, 18, 7, 0.92)';
      sg.beginPath();
      sg.moveTo(54, y);
      sg.lineTo(110, y + 11);
      sg.lineTo(110, y + 23);
      sg.lineTo(54, y + 12);
      sg.closePath();
      sg.fill();
      // Subtle sunlit soil ridge pushed right behind the lug
      sg.fillStyle = 'rgba(182, 124, 62, 0.44)';
      sg.beginPath();
      sg.moveTo(56, y + 13);
      sg.lineTo(108, y + 24);
      sg.lineTo(108, y + 28);
      sg.lineTo(56, y + 17);
      sg.closePath();
      sg.fill();

      // Right angled tread block (staggered by half-pitch for authentic rally tire pattern!)
      const yr = y + 15;
      if (yr < 482) {
        sg.fillStyle = 'rgba(38, 18, 7, 0.92)';
        sg.beginPath();
        sg.moveTo(202, yr);
        sg.lineTo(146, yr + 11);
        sg.lineTo(146, yr + 23);
        sg.lineTo(202, yr + 12);
        sg.closePath();
        sg.fill();
        sg.fillStyle = 'rgba(182, 124, 62, 0.44)';
        sg.beginPath();
        sg.moveTo(200, yr + 13);
        sg.lineTo(148, yr + 24);
        sg.lineTo(148, yr + 28);
        sg.lineTo(200, yr + 17);
        sg.closePath();
        sg.fill();
      }
    }

    // Longitudinal tire-scrub streaks (gives authentic handbrake / locked-wheel slide motion!)
    for (let i = 0; i < 18; i++) {
      const sx = 54 + ((i * 37) % 148);
      const sy = (i * 71) % 440;
      const slen = 52 + (i % 4) * 28;
      sg.fillStyle = i % 2 === 0 ? 'rgba(32, 15, 6, 0.36)' : 'rgba(168, 112, 56, 0.24)';
      sg.fillRect(sx, sy, 3 + (i % 3), slen);
    }

    // Scattered displaced loose dirt crumbs along both outer berms
    for (let i = 0; i < 42; i++) {
      const cy = 24 + ((i * 53) % 464);
      const isLeft = i % 2 === 0;
      const cx = (isLeft ? edgeL(cy) - 5 - (i % 5) * 3.5 : edgeR(cy) + 5 + (i % 5) * 3.5);
      const rad = 2.0 + (i % 3) * 1.4;
      sg.fillStyle = i % 3 === 0 ? 'rgba(66, 36, 14, 0.72)' : 'rgba(196, 140, 74, 0.68)';
      sg.beginPath();
      sg.arc(cx, cy, rad, 0, Math.PI * 2);
      sg.fill();
    }

    // Smooth vertical end-feathering so consecutive ribbon segments overlap seamlessly
    const vFade = sg.createLinearGradient(0, 0, 0, 512);
    vFade.addColorStop(0.00, 'rgba(255,255,255,0.00)');
    vFade.addColorStop(0.11, 'rgba(255,255,255,0.98)');
    vFade.addColorStop(0.89, 'rgba(255,255,255,0.98)');
    vFade.addColorStop(1.00, 'rgba(255,255,255,0.00)');
    sg.globalCompositeOperation = 'destination-in';
    sg.fillStyle = vFade;
    sg.fillRect(0, 0, 256, 512);
    sg.globalCompositeOperation = 'source-over';

    this.skidTex = new THREE.CanvasTexture(sc);
    this.skidTex.colorSpace = THREE.SRGBColorSpace;
    this.skidTex.anisotropy = 8;

    // Pooled 4-wheel continuous textured tire-tread skidmarks (InstancedMesh = 1 draw call!)
    const skidGeo = new THREE.PlaneGeometry(0.46, 1.0);
    skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      map: this.skidTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, this.skidMat, SKID_POOL);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.renderOrder = 2;
    this.skidDummy = new THREE.Object3D();
    this.skidColor = new THREE.Color();
    this.skidCursor = 0;
    this.skidAccum = 0;
    this.prevWheelSkid = [null, null, null, null];
    this.skidDummy.position.set(0, -500, 0);
    this.skidDummy.scale.set(0.001, 0.001, 0.001);
    this.skidDummy.updateMatrix();
    this.skidColor.setHex(0xffffff);
    for (let i = 0; i < SKID_POOL; i++) {
      this.skidMesh.setMatrixAt(i, this.skidDummy.matrix);
      this.skidMesh.setColorAt(i, this.skidColor);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    this.group.add(this.skidMesh);

    // Cel-Shaded Cartoon 80s Group B Exhaust Assembly (Ink-Rimmed Comic Petals + White-Yellow Core + Muzzle Bloom)
    const flameGeo = new THREE.ConeGeometry(0.145, 1.24, 7, 1, true);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.62);

    const coreGeo = new THREE.ConeGeometry(0.072, 0.74, 7, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 0.37);

    this.comicFlameMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uIsNitro: { value: 0 },
        uAlpha: { value: 0.96 },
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
        uniform float uTime;
        uniform float uIsNitro;
        uniform float uAlpha;
        varying vec2 vUv;
        void main() {
          float wave = sin(vUv.x * 37.699 + uTime * 42.0) * 0.14;
          float tip = 1.0 - smoothstep(0.52 + wave, 0.98 + wave, vUv.y);
          if (tip < 0.08) discard;
          vec3 cCore = uIsNitro > 0.5 ? vec3(0.92, 0.99, 1.0) : vec3(1.0, 0.98, 0.72);
          vec3 cMid  = uIsNitro > 0.5 ? vec3(0.18, 0.88, 1.0) : vec3(1.0, 0.46, 0.08);
          vec3 cOut  = uIsNitro > 0.5 ? vec3(0.08, 0.36, 0.92) : vec3(0.88, 0.14, 0.06);
          vec3 cInk  = vec3(0.09, 0.06, 0.05);
          vec3 col = vUv.y < 0.34 ? cCore : (vUv.y < 0.68 ? cMid : cOut);
          if (tip < 0.24) col = cInk;
          float a = smoothstep(0.08, 0.20, tip) * uAlpha;
          gl_FragColor = vec4(col, a);
        }
      `,
    });
    this.comicFlameInkMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: { uAlpha: { value: 0.90 }, uThickness: { value: 0.018 } },
      vertexShader: `
        uniform float uThickness;
        void main() {
          float _nLen = length(normal);
          vec3 _safeN = _nLen > 1e-4 ? normal / _nLen : vec3(0.0, 1.0, 0.0);
          vec3 displaced = position + _safeN * uThickness;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
        }
      `,
      fragmentShader: `
        precision mediump float;
        uniform float uAlpha;
        void main() {
          gl_FragColor = vec4(0.086, 0.066, 0.055, uAlpha);
        }
      `,
    });
    this.flameMat = this.comicFlameMat;
    this.flameCoreMat = new THREE.MeshBasicMaterial({
      color: 0xfffce6,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.muzzleMat = new THREE.SpriteMaterial({
      map: this.softTex,
      color: 0xffa638,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Ultra VFX 2.0 Turbulent Blue-Core Mach-Diamond Anti-Lag Exhaust Assembly (zero rigid cones!)
    this.flameGroup = new THREE.Group();
    this.flameGroup.rotation.order = 'YXZ';
    this.ultraFlameRoot = createDualCoreExhaustFlame(THREE);
    // Collect shader materials for live uTime animation in update()
    this._ultraFlameShaders = [];
    this.ultraFlameRoot.traverse((ch) => {
      if (ch.isMesh && ch.material && ch.material.uniforms && ch.material.uniforms.uTime) {
        this._ultraFlameShaders.push(ch.material);
      }
    });
    this.flameGroup.add(this.ultraFlameRoot);
    this.flamePipes = [this.ultraFlameRoot];
    this.flameGroup.visible = false;
    this.group.add(this.flameGroup);

    // Expanding Cartoon Exhaust Heat-Rings (1 InstancedMesh draw call)
    const heatRingGeo = new THREE.TorusGeometry(0.14, 0.024, 6, 16);
    this.heatRingMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.heatRingMesh = new THREE.InstancedMesh(heatRingGeo, this.heatRingMat, HEAT_RING_POOL);
    this.heatRingMesh.frustumCulled = false;
    this.heatRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.heatRings = new Array(HEAT_RING_POOL);
    this.heatRingCursor = 0;
    this._ringCooldown = 0;
    this._prevThrottle = 0;
    _mat4.makeScale(0.0001, 0.0001, 0.0001);
    for (let i = 0; i < HEAT_RING_POOL; i++) {
      this.heatRings[i] = {
        active: false, age: 0, maxAge: 0.24,
        x: 0, y: -500, z: 0, vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: 0, startScale: 0.6, endScale: 2.3,
      };
      this.heatRingMesh.setMatrixAt(i, _mat4);
      this.heatRingMesh.setColorAt(i, _color.setHex(0xffb347));
    }
    this.heatRingMesh.instanceMatrix.needsUpdate = true;
    if (this.heatRingMesh.instanceColor) this.heatRingMesh.instanceColor.needsUpdate = true;
    this.group.add(this.heatRingMesh);

    // Hard-Landing Ground Dust Shockwave Rings (painted scalloped dust-burst texture, 1 draw call)
    const shc = document.createElement('canvas');
    shc.width = shc.height = 128;
    const shg = shc.getContext('2d');
    const shGrad = shg.createRadialGradient(64, 64, 24, 64, 64, 62);
    shGrad.addColorStop(0.00, 'rgba(255, 240, 208, 0.00)');
    shGrad.addColorStop(0.42, 'rgba(255, 236, 196, 0.14)');
    shGrad.addColorStop(0.66, 'rgba(255, 232, 188, 0.88)');
    shGrad.addColorStop(0.84, 'rgba(246, 206, 148, 0.42)');
    shGrad.addColorStop(1.00, 'rgba(246, 206, 148, 0.00)');
    shg.fillStyle = shGrad;
    shg.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rr = 40 + (i % 3) * 5;
      shg.fillStyle = 'rgba(255, 244, 220, 0.42)';
      shg.beginPath();
      shg.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 7 + (i % 4) * 2.2, 0, Math.PI * 2);
      shg.fill();
    }
    const shockTex = new THREE.CanvasTexture(shc);
    shockTex.colorSpace = THREE.SRGBColorSpace;
    const shockGeo = new THREE.PlaneGeometry(1.9, 1.9);
    shockGeo.rotateX(-Math.PI * 0.5);
    this.shockRingMat = new THREE.MeshBasicMaterial({
      map: shockTex,
      color: 0xfce6bd,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    this.shockRingMesh = new THREE.InstancedMesh(shockGeo, this.shockRingMat, SHOCK_RING_POOL);
    this.shockRingMesh.frustumCulled = false;
    this.shockRingMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shockRings = new Array(SHOCK_RING_POOL);
    this.shockRingCursor = 0;
    for (let i = 0; i < SHOCK_RING_POOL; i++) {
      this.shockRings[i] = { active: false, age: 0, maxAge: 0.42, x: 0, y: -500, z: 0, startScale: 0.8, endScale: 4.0 };
      this.shockRingMesh.setMatrixAt(i, _mat4);
    }
    this.shockRingMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.shockRingMesh);

    // Dedicated Wet-Road Water Spray Fans (feathered V-plume foam crest + crisp flying droplets, 1 draw call)
    const wsc = document.createElement('canvas');
    wsc.width = wsc.height = 128;
    const wsg = wsc.getContext('2d');
    wsg.clearRect(0, 0, 128, 128);
    // Soft translucent mist skirt
    const wsGrad = wsg.createRadialGradient(64, 88, 6, 64, 62, 56);
    wsGrad.addColorStop(0.00, 'rgba(255, 255, 255, 0.96)');
    wsGrad.addColorStop(0.32, 'rgba(240, 251, 255, 0.78)');
    wsGrad.addColorStop(0.68, 'rgba(195, 236, 252, 0.26)');
    wsGrad.addColorStop(1.00, 'rgba(195, 236, 252, 0.00)');
    wsg.fillStyle = wsGrad;
    wsg.beginPath();
    wsg.moveTo(64, 118);
    wsg.bezierCurveTo(22, 102, 14, 46, 44, 18);
    wsg.bezierCurveTo(56, 8, 72, 8, 84, 18);
    wsg.bezierCurveTo(114, 46, 106, 102, 64, 118);
    wsg.closePath();
    wsg.fill();
    // Bright arcing foam streaks radiating upward from tire contact
    for (let i = 0; i < 9; i++) {
      const frac = (i / 8) - 0.5;
      wsg.strokeStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(225, 247, 255, 0.58)';
      wsg.lineWidth = 3.2 - Math.abs(frac) * 2.2;
      wsg.lineCap = 'round';
      wsg.beginPath();
      wsg.moveTo(64 + frac * 18, 106);
      wsg.quadraticCurveTo(64 + frac * 54, 62, 64 + frac * 78, 22 + Math.abs(frac) * 28);
      wsg.stroke();
    }
    // Crisp white flying micro-droplets around the crest
    for (let i = 0; i < 44; i++) {
      const ang = -Math.PI * 0.92 + (i / 43) * Math.PI * 0.84;
      const rad = 18 + ((i * 23) % 38);
      const dx = 64 + Math.cos(ang) * rad * 0.95;
      const dy = 86 + Math.sin(ang) * rad * 1.18;
      if (dx < 8 || dx > 120 || dy < 8 || dy > 118) continue;
      const dr = 1.5 + (i % 4) * 1.15;
      wsg.fillStyle = i % 3 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(218, 246, 255, 0.62)';
      wsg.beginPath();
      wsg.arc(dx, dy, dr, 0, Math.PI * 2);
      wsg.fill();
    }
    const sprayTex = new THREE.CanvasTexture(wsc);
    sprayTex.colorSpace = THREE.SRGBColorSpace;
    const sprayGeo = new THREE.PlaneGeometry(0.76, 1.08);
    this.sprayMat = new THREE.MeshBasicMaterial({
      map: sprayTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
      alphaTest: 0.02,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.sprayMesh = new THREE.InstancedMesh(sprayGeo, this.sprayMat, SPRAY_POOL);
    this.sprayMesh.frustumCulled = false;
    this.sprayMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.sprays = new Array(SPRAY_POOL);
    this.sprayCursor = 0;
    this._sprayAccum = 0;
    for (let i = 0; i < SPRAY_POOL; i++) {
      this.sprays[i] = { active: false, age: 0, maxAge: 0.34, x: 0, y: -500, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, spin: 0 };
      this.sprayMesh.setMatrixAt(i, _mat4);
      this.sprayMesh.setColorAt(i, _color.setHex(0xdff8ff));
    }
    this.sprayMesh.instanceMatrix.needsUpdate = true;
    if (this.sprayMesh.instanceColor) this.sprayMesh.instanceColor.needsUpdate = true;
    this.group.add(this.sprayMesh);

    // Dynamic real-time rear PointLight (illuminates gravel & dust on Backfire / Nitro / Braking!)
    this.rearLight = new THREE.PointLight(0xff6a18, 0, 7.5, 2.0);
    this.group.add(this.rearLight);

    // 3D Flying Sculpted Dirt Clods & Gravel Pebbles (faceted irregular chunks + mottled soil texture + per-instance tint!)
    const rc = document.createElement('canvas');
    rc.width = rc.height = 128;
    const rg = rc.getContext('2d');
    rg.fillStyle = '#c89a64';
    rg.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 64; i++) {
      const x = (i * 47 + 13) % 128;
      const y = (i * 73 + 29) % 128;
      const rad = 4 + (i % 5) * 3.5;
      rg.fillStyle = i % 3 === 0 ? 'rgba(72, 42, 18, 0.55)' : (i % 3 === 1 ? 'rgba(244, 214, 162, 0.48)' : 'rgba(138, 86, 40, 0.50)');
      rg.beginPath();
      rg.arc(x, y, rad, 0, Math.PI * 2);
      rg.fill();
    }
    const rockTex = new THREE.CanvasTexture(rc);
    rockTex.colorSpace = THREE.SRGBColorSpace;

    // Refined organic sculpted gravel pebble & mud clod (smooth subdivided silhouette, zero sharp diamonds)
    const rockGeo = new THREE.IcosahedronGeometry(0.052, 1);
    const rPos = rockGeo.attributes.position;
    for (let vi = 0; vi < rPos.count; vi++) {
      const vx = rPos.getX(vi), vy = rPos.getY(vi), vz = rPos.getZ(vi);
      const h1 = Math.sin(vx * 52.3 + vy * 37.9 + vz * 61.1);
      const h2 = Math.cos(vx * 29.7 - vy * 48.2 + vz * 33.4);
      const jitter = 0.76 + (h1 * 0.5 + 0.5) * 0.28 + (h2 * 0.5 + 0.5) * 0.16;
      rPos.setXYZ(vi, vx * jitter * 1.18, vy * jitter * 0.78, vz * jitter * 1.04);
    }
    rockGeo.computeVertexNormals();

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockTex,
      roughness: 0.92,
      flatShading: false,
    });
    this.rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, ROCK_POOL);
    this.rockMesh.frustumCulled = false;
    this.rockDummy = new THREE.Object3D();
    this.rockColor = new THREE.Color();
    this.rockCursor = 0;
    this.rockAccum = 0;
    this.rocks = [];
    this.rockDummy.position.set(0, -500, 0);
    this.rockDummy.scale.setScalar(0.001);
    this.rockDummy.updateMatrix();
    this.rockColor.setHex(0xb8763e);
    for (let i = 0; i < ROCK_POOL; i++) {
      this.rockMesh.setMatrixAt(i, this.rockDummy.matrix);
      this.rockMesh.setColorAt(i, this.rockColor);
      this.rocks.push({
        active: false, x: 0, y: -500, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        age: 1, maxAge: 0.6, scale: 1,
        sx: 1, sy: 1, sz: 1,
        floorY: 0,
      });
    }
    this.rockMesh.instanceMatrix.needsUpdate = true;
    if (this.rockMesh.instanceColor) this.rockMesh.instanceColor.needsUpdate = true;
    this.group.add(this.rockMesh);

    // 48 Pooled Velocity-Aligned Glowing Spark Needles (feathered hot core + fiery ember tail, zero diamond edges!)
    const spc = document.createElement('canvas');
    spc.width = 64; spc.height = 128;
    const spg = spc.getContext('2d');
    const sgGlow = spg.createRadialGradient(32, 26, 2, 32, 54, 42);
    sgGlow.addColorStop(0.00, 'rgba(255, 255, 255, 1.00)');
    sgGlow.addColorStop(0.28, 'rgba(255, 240, 148, 0.94)');
    sgGlow.addColorStop(0.62, 'rgba(255, 134, 28, 0.45)');
    sgGlow.addColorStop(1.00, 'rgba(255, 64, 12, 0.00)');
    spg.fillStyle = sgGlow;
    spg.beginPath();
    spg.ellipse(32, 52, 16, 52, 0, 0, Math.PI * 2);
    spg.fill();
    const sgCore = spg.createLinearGradient(0, 8, 0, 118);
    sgCore.addColorStop(0.00, 'rgba(255, 255, 255, 1.00)');
    sgCore.addColorStop(0.32, 'rgba(255, 245, 185, 0.95)');
    sgCore.addColorStop(1.00, 'rgba(255, 110, 24, 0.00)');
    spg.fillStyle = sgCore;
    spg.beginPath();
    spg.ellipse(32, 46, 5, 40, 0, 0, Math.PI * 2);
    spg.fill();
    const sparkTex = new THREE.CanvasTexture(spc);
    sparkTex.colorSpace = THREE.SRGBColorSpace;

    // Crossed slender feathered quad ribbons aligned along +Z
    const sparkGeo = new THREE.BufferGeometry();
    const sw = 0.022;
    const sPos = new Float32Array([
      -sw, 0,  0.14,   sw, 0,  0.14,  -sw, 0, -0.34,
       sw, 0,  0.14,   sw, 0, -0.34,  -sw, 0, -0.34,
       0, -sw, 0.14,   0,  sw, 0.14,   0, -sw, -0.34,
       0,  sw, 0.14,   0,  sw, -0.34,  0, -sw, -0.34,
    ]);
    const sUv = new Float32Array([
      0, 1,  1, 1,  0, 0,
      1, 1,  1, 0,  0, 0,
      0, 1,  1, 1,  0, 0,
      1, 1,  1, 0,  0, 0,
    ]);
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sparkGeo.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));

    this.sparkMat = new THREE.MeshBasicMaterial({
      map: sparkTex,
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sparkMesh = new THREE.InstancedMesh(sparkGeo, this.sparkMat, SPARK_POOL);
    this.sparkMesh.frustumCulled = false;
    this.sparkDummy = new THREE.Object3D();
    this.sparkColor = new THREE.Color();
    this.sparkCursor = 0;
    this.sparks = [];
    this.sparkDummy.position.set(0, -500, 0);
    this.sparkDummy.scale.setScalar(0.001);
    this.sparkDummy.updateMatrix();
    this.sparkColor.setHex(0xffd27d);
    for (let i = 0; i < SPARK_POOL; i++) {
      this.sparkMesh.setMatrixAt(i, this.sparkDummy.matrix);
      this.sparkMesh.setColorAt(i, this.sparkColor);
      this.sparks.push({
        active: false, x: 0, y: -500, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 1, maxAge: 0.35, yaw: 0, floorY: 0,
      });
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
    this.group.add(this.sparkMesh);

    // 140 Floating Golden Harvest Pollen & Sunbeam Dust Motes (warm bokeh + 4-point sun glint + vertex colors)
    const mc = document.createElement('canvas');
    mc.width = 128; mc.height = 128;
    const mg = mc.getContext('2d');
    const mGrad = mg.createRadialGradient(64, 64, 2, 64, 64, 56);
    mGrad.addColorStop(0.00, 'rgba(255, 255, 245, 1.00)');
    mGrad.addColorStop(0.24, 'rgba(255, 238, 170, 0.85)');
    mGrad.addColorStop(0.58, 'rgba(255, 206, 98, 0.30)');
    mGrad.addColorStop(1.00, 'rgba(255, 190, 70, 0.00)');
    mg.fillStyle = mGrad;
    mg.fillRect(0, 0, 128, 128);
    // Clean soft radial dust mote (removed harsh 4-point fairy sparkle cross)
    const moteTex = new THREE.CanvasTexture(mc);
    moteTex.colorSpace = THREE.SRGBColorSpace;

    const motePos = new Float32Array(MOTE_COUNT * 3);
    const moteCol = new Float32Array(MOTE_COUNT * 3);
    this.moteSeeds = new Float32Array(MOTE_COUNT * 3);
    const motePalette = [
      new THREE.Color(0xffe87c), // sunlit gold pollen
      new THREE.Color(0xfff7d6), // dandelion fluff ivory
      new THREE.Color(0xffcb57), // warm honey
      new THREE.Color(0xffa940), // golden-hour amber
    ];
    for (let i = 0; i < MOTE_COUNT; i++) {
      const ix = i * 3;
      this.moteSeeds[ix] = (Math.random() - 0.5) * 38;
      this.moteSeeds[ix + 1] = 0.22 + Math.random() * 2.8;
      this.moteSeeds[ix + 2] = (Math.random() - 0.5) * 38;
      motePos[ix] = this.moteSeeds[ix];
      motePos[ix + 1] = this.moteSeeds[ix + 1];
      motePos[ix + 2] = this.moteSeeds[ix + 2];
      const c = motePalette[i % motePalette.length];
      moteCol[ix] = c.r;
      moteCol[ix + 1] = c.g;
      moteCol[ix + 2] = c.b;
    }
    this.moteGeo = new THREE.BufferGeometry();
    this.moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
    this.moteMat = new THREE.PointsMaterial({
      map: moteTex,
      vertexColors: true,
      size: 0.11,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.motePoints = new THREE.Points(this.moteGeo, this.moteMat);
    this.motePoints.frustumCulled = false;
    this.motePoints.visible = false; // Disabled per user request (no floating dots)
    this.group.add(this.motePoints);

    // 72 Pooled Fluttering Rally Finish Confetti & Streamer Ribbons (InstancedMesh, 1 draw call!)
    const confettiGeo = new THREE.PlaneGeometry(0.18, 0.34);
    const confettiMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.confettiMesh = new THREE.InstancedMesh(confettiGeo, confettiMat, CONFETTI_POOL);
    this.confettiMesh.frustumCulled = false;
    this.confetti = [];
    this.confettiIdx = 0;
    this.confettiColor = new THREE.Color();
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < CONFETTI_POOL; i++) {
      this._dummy.position.set(0, -500, 0);
      this._dummy.scale.set(0.001, 0.001, 0.001);
      this._dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
      this.confettiMesh.setColorAt(i, this.confettiColor.setHex(0xffd23f));
      this.confetti.push({
        active: false, x: 0, y: -500, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        swayPhase: Math.random() * Math.PI * 2,
        age: 1, maxAge: 2.6, floorY: 0, scale: 1,
      });
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
    this.group.add(this.confettiMesh);

    // 96 Pooled Tiny Organic Roadside Petals, Grass Blades & Golden Chaff (Dedicated InstancedMesh, NEVER blocks camera!)
    const leafCan = document.createElement('canvas');
    leafCan.width = 64; leafCan.height = 64;
    const lg = leafCan.getContext('2d');
    lg.clearRect(0, 0, 64, 64);
    lg.save();
    lg.translate(32, 32);
    // Tapered organic petal / leaf teardrop silhouette (zero boxy edges!)
    lg.beginPath();
    lg.moveTo(0, -28);
    lg.bezierCurveTo(18, -14, 17, 14, 0, 28);
    lg.bezierCurveTo(-17, 14, -18, -14, 0, -28);
    lg.closePath();
    const lGrad = lg.createLinearGradient(0, -28, 0, 28);
    lGrad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
    lGrad.addColorStop(0.55, 'rgba(242, 242, 242, 0.98)');
    lGrad.addColorStop(1.0, 'rgba(195, 195, 195, 0.95)');
    lg.fillStyle = lGrad;
    lg.fill();
    // Subtle center vein highlight for natural leaf/petal feel
    lg.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    lg.lineWidth = 2.0;
    lg.beginPath();
    lg.moveTo(0, -22);
    lg.lineTo(0, 22);
    lg.stroke();
    lg.restore();
    const wakeLeafTex = new THREE.CanvasTexture(leafCan);
    wakeLeafTex.colorSpace = THREE.SRGBColorSpace;

    const wakeLeafGeo = new THREE.PlaneGeometry(0.068, 0.115);
    const wakeLeafMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: wakeLeafTex,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
    });
    this.wakeLeafMesh = new THREE.InstancedMesh(wakeLeafGeo, wakeLeafMat, WAKE_LEAF_POOL);
    this.wakeLeafMesh.frustumCulled = false;
    this.wakeLeaves = [];
    this.wakeLeafIdx = 0;
    this.wakeLeafColor = new THREE.Color();
    for (let i = 0; i < WAKE_LEAF_POOL; i++) {
      this._dummy.position.set(0, -500, 0);
      this._dummy.scale.set(0.001, 0.001, 0.001);
      this._dummy.updateMatrix();
      this.wakeLeafMesh.setMatrixAt(i, this._dummy.matrix);
      this.wakeLeafMesh.setColorAt(i, this.wakeLeafColor.setHex(0xf5b82e));
      this.wakeLeaves.push({
        active: false, x: 0, y: -500, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0, vrz: 0,
        swayPhase: Math.random() * Math.PI * 2,
        age: 1, maxAge: 1.2, floorY: 0, maxY: 1.1, sx: 0.8, sy: 0.8,
      });
    }
    this.wakeLeafMesh.instanceMatrix.needsUpdate = true;
    if (this.wakeLeafMesh.instanceColor) this.wakeLeafMesh.instanceColor.needsUpdate = true;
    this.group.add(this.wakeLeafMesh);

    // Wide Horizontal Tail-Light / Brake-Light Bloom Texture + 4-Wheel Glowing Slotted Brake Disc Rotors!
    const tlc = document.createElement('canvas');
    tlc.width = 128; tlc.height = 64;
    const tlg = tlc.getContext('2d');
    const tlGrad = tlg.createRadialGradient(64, 32, 4, 64, 32, 58);
    tlGrad.addColorStop(0.00, 'rgba(255, 235, 220, 1.00)');
    tlGrad.addColorStop(0.28, 'rgba(255, 58, 32, 0.92)');
    tlGrad.addColorStop(0.68, 'rgba(220, 16, 12, 0.36)');
    tlGrad.addColorStop(1.00, 'rgba(180, 0, 0, 0.00)');
    tlg.fillStyle = tlGrad;
    tlg.fillRect(0, 0, 128, 64);
    const tailGlowTex = new THREE.CanvasTexture(tlc);
    tailGlowTex.colorSpace = THREE.SRGBColorSpace;

    const brakeMat = new THREE.SpriteMaterial({
      map: tailGlowTex,
      color: 0xff2b1f,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.brakeGlowMat = brakeMat;
    this.brakeGroup = new THREE.Group();
    this.brakeGroup.rotation.order = 'YXZ';
    this.brakeGroup.rotation.order = 'YXZ';
    const bL = new THREE.Sprite(brakeMat); bL.position.set(-0.70, 0.73, 2.05); bL.scale.set(1.02, 0.44, 1);
    const bR = new THREE.Sprite(brakeMat); bR.position.set( 0.70, 0.73, 2.05); bR.scale.set(1.02, 0.44, 1);
    this.brakeGroup.add(bL, bR);
    this.group.add(this.brakeGroup);

    // 128x128 Incandescent Slotted Brake Disc Rotor Glow Texture (glows cherry-red -> orange-gold under heavy braking!)
    const bdc = document.createElement('canvas');
    bdc.width = bdc.height = 128;
    const bdg = bdc.getContext('2d');
    bdg.clearRect(0, 0, 128, 128);
    const bdGrad = bdg.createRadialGradient(64, 64, 14, 64, 64, 62);
    bdGrad.addColorStop(0.00, 'rgba(20, 8, 4, 0.00)');
    bdGrad.addColorStop(0.26, 'rgba(255, 92, 16, 0.25)');
    bdGrad.addColorStop(0.46, 'rgba(255, 196, 64, 0.96)');
    bdGrad.addColorStop(0.66, 'rgba(255, 68, 14, 0.92)');
    bdGrad.addColorStop(0.84, 'rgba(220, 24, 8, 0.42)');
    bdGrad.addColorStop(1.00, 'rgba(160, 0, 0, 0.00)');
    bdg.fillStyle = bdGrad;
    bdg.beginPath();
    bdg.arc(64, 64, 62, 0, Math.PI * 2);
    bdg.fill();
    // Cooling ventilation slots carved across the glowing rotor ring
    bdg.strokeStyle = 'rgba(72, 12, 4, 0.65)';
    bdg.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      bdg.beginPath();
      bdg.moveTo(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26);
      bdg.lineTo(64 + Math.cos(a + 0.22) * 46, 64 + Math.sin(a + 0.22) * 46);
      bdg.stroke();
    }
    const rotorTex = new THREE.CanvasTexture(bdc);
    rotorTex.colorSpace = THREE.SRGBColorSpace;

    this.rotorFrontMat = new THREE.MeshBasicMaterial({
      map: rotorTex,
      color: 0xff6a18,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.rotorRearMat = new THREE.MeshBasicMaterial({
      map: rotorTex,
      color: 0xff5a14,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const rotorGeo = new THREE.PlaneGeometry(0.46, 0.46);
    rotorGeo.rotateY(Math.PI / 2);
    this.rotorGroup = new THREE.Group();
    this.rotorGroup.rotation.order = 'YXZ';
    this.rotorGroup.rotation.order = 'YXZ';
    for (let i = 0; i < 4; i++) {
      const wl = WHEEL_LOCAL[i];
      const mat = i < 2 ? this.rotorFrontMat : this.rotorRearMat;
      const m = new THREE.Mesh(rotorGeo, mat);
      m.position.set(wl.x * 1.02, 0.34, wl.z);
      this.rotorGroup.add(m);
    }
    this.group.add(this.rotorGroup);
    this.brakeHeatFront = 0;
    this.brakeHeatRear = 0;
    this.atmoMood = 'golden';
  }

  _dustColorFor(stageId) {
    return stageId === 'canyon' ? 0xf2d5a7 : stageId === 'alpine' ? 0xcbd5e1 : 0xe4eaf2;
  }

  _skidColorFor(stageId) {
    return stageId === 'canyon' ? 0xffffff : stageId === 'alpine' ? 0x94a3b8 : 0x64748b;
  }

  setAtmoMood(mood) {
    this.atmoMood = (mood === 'twilight' || mood === 'noon' || mood === 'golden') ? mood : 'golden';
  }

  setSunDirection(dir) {
    if (!dir) return;
    if (this.dustShaderMat?.uniforms?.uSunDir?.value?.copy) {
      this.dustShaderMat.uniforms.uSunDir.value.copy(dir).normalize();
    }
  }

  setBiome(stageId) {
    this.stageId = stageId;
    const col = this._dustColorFor(stageId);
    const dustPalette = [0xf6d39c, col, 0xdba468];
    for (let i = 0; i < POOL_SIZE; i++) {
      this._tmpDustColor.setHex(dustPalette[i % 3]);
      this._dustColor[i * 3] = this._tmpDustColor.r;
      this._dustColor[i * 3 + 1] = this._tmpDustColor.g;
      this._dustColor[i * 3 + 2] = this._tmpDustColor.b;
      this._dustPosScale[i * 4 + 1] = -999;
      this._dustPosScale[i * 4 + 3] = 0;
      this._dustLifeRotOp[i * 4 + 2] = 0;
      if (this.particles[i]) this.particles[i].active = false;
    }
    this._dustColorAttr.needsUpdate = true;
    this._dustPosScaleAttr.needsUpdate = true;
    this._dustLifeRotOpAttr.needsUpdate = true;

    this.skidMat.color.setHex(this._skidColorFor(stageId));
    this.skidDummy.position.set(0, -500, 0);
    this.skidDummy.scale.set(0.001, 0.001, 0.001);
    this.skidDummy.updateMatrix();
    for (let i = 0; i < SKID_POOL; i++) {
      this.skidMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < ROCK_POOL; i++) {
      if (this.rocks[i]) this.rocks[i].active = false;
      this.rockMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.rockMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < SPARK_POOL; i++) {
      if (this.sparks[i]) this.sparks[i].active = false;
      this.sparkMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < CONFETTI_POOL; i++) {
      if (this.confetti[i]) this.confetti[i].active = false;
      this.confettiMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < WAKE_LEAF_POOL; i++) {
      if (this.wakeLeaves[i]) this.wakeLeaves[i].active = false;
      this.wakeLeafMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.wakeLeafMesh.instanceMatrix.needsUpdate = true;

    if (this.heatRings && this.heatRingMesh) {
      for (let i = 0; i < this.heatRings.length; i++) {
        this.heatRings[i].active = false;
        this.heatRingMesh.setMatrixAt(i, this.skidDummy.matrix);
      }
      this.heatRingMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.shockRings && this.shockRingMesh) {
      for (let i = 0; i < this.shockRings.length; i++) {
        this.shockRings[i].active = false;
        this.shockRingMesh.setMatrixAt(i, this.skidDummy.matrix);
      }
      this.shockRingMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.sprays && this.sprayMesh) {
      for (let i = 0; i < this.sprays.length; i++) {
        this.sprays[i].active = false;
        this.sprayMesh.setMatrixAt(i, this.skidDummy.matrix);
      }
      this.sprayMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.prevWheelSkid) this.prevWheelSkid.fill(null);
    this.brakeHeatFront = 0;
    this.brakeHeatRear = 0;
    this.emitAccum = 0;
    this.rockAccum = 0;
    this.sparkAccum = 0;
    if (this.flameGroup) this.flameGroup.visible = false;
    if (this.rearLight) this.rearLight.intensity = 0;
    this._sprayAccum = 0;
    this._brakeSparkAccum = 0;
    this._prevThrottle = 0;
    this._ringCooldown = 0;
    if (this.brakeGlowMat) this.brakeGlowMat.opacity = 0;
    if (this.rotorFrontMat) this.rotorFrontMat.opacity = 0;
    if (this.rotorRearMat) this.rotorRearMat.opacity = 0;
  }

  _spawn(x, y, z, vx, vy, vz, maxAge, startScale, endScale, baseOpacity, tintHex = null) {
    const idx = this.cursor;
    const p = this.particles[idx];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.active = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.age = 0;
    p.maxAge = maxAge;
    p.startScale = startScale;
    p.endScale = endScale;
    p.baseOpacity = baseOpacity;
    p.rot = (Math.random() - 0.5) * 2.4;
    p.seed = Math.random() * 17.0;
    if (tintHex !== null) {
      this._tmpDustColor.setHex(tintHex);
      this._dustColor[idx * 3] = this._tmpDustColor.r;
      this._dustColor[idx * 3 + 1] = this._tmpDustColor.g;
      this._dustColor[idx * 3 + 2] = this._tmpDustColor.b;
      this._dustColorAttr.needsUpdate = true;
    }
  }

  _spawnRock(x, y, z, vx, vy, vz, floorY, scaleMult = 1.0, offRoad = false) {
    const idx = this.rockCursor;
    const rk = this.rocks[idx];
    this.rockCursor = (this.rockCursor + 1) % ROCK_POOL;
    rk.active = true;
    rk.x = x; rk.y = y; rk.z = z;
    rk.floorY = floorY;
    rk.vx = vx; rk.vy = vy; rk.vz = vz;
    rk.rx = Math.random() * 6; rk.ry = Math.random() * 6; rk.rz = Math.random() * 6;
    rk.vrx = (Math.random() - 0.5) * 20;
    rk.vry = (Math.random() - 0.5) * 20;
    rk.vrz = (Math.random() - 0.5) * 20;
    rk.age = 0;
    rk.maxAge = 0.55 + Math.random() * 0.38;
    rk.scale = (0.55 + Math.random() * 0.85) * scaleMult;
    rk.sx = 0.75 + Math.random() * 0.65;
    rk.sy = 0.55 + Math.random() * 0.55;
    rk.sz = 0.75 + Math.random() * 0.65;
    const palette = offRoad
      ? [0x5d7236, 0x4b5c28, 0x76522e, 0x8d7244]
      : [0x6e401d, 0x9c612c, 0xc88c48, 0xe0c89e, 0x542e12];
    this.rockColor.setHex(palette[idx % palette.length]);
    this.rockMesh.setColorAt(idx, this.rockColor);
    if (this.rockMesh.instanceColor) this.rockMesh.instanceColor.needsUpdate = true;
  }

  _spawnSpark(x, y, z, vx, vy, vz, yaw, isCyan = false, floorY = null) {
    const idx = this.sparkCursor;
    const sp = this.sparks[idx];
    this.sparkCursor = (this.sparkCursor + 1) % SPARK_POOL;
    sp.active = true;
    sp.x = x; sp.y = y; sp.z = z;
    sp.vx = vx; sp.vy = vy; sp.vz = vz;
    sp.age = 0;
    sp.maxAge = 0.22 + Math.random() * 0.26;
    sp.yaw = yaw;
    sp.floorY = floorY !== null ? floorY : (y - 0.14);
    const pal = isCyan ? [0xe0faff, 0x67e8f9, 0x38bdf8] : [0xfff8d6, 0xffd15c, 0xff8a24];
    this.sparkColor.setHex(pal[idx % pal.length]);
    this.sparkMesh.setColorAt(idx, this.sparkColor);
    if (this.sparkMesh.instanceColor) this.sparkMesh.instanceColor.needsUpdate = true;
  }

  spawnSpark(x, y, z, vx, vy, vz, yaw, isCyan = false, floorY = null) {
    this._spawnSpark(x, y, z, vx, vy, vz, yaw, isCyan, floorY);
  }

  spawnHeatRing(x, y, z, vx, vy, vz, yaw, pitch = 0, isNitro = false) {
    const idx = this.heatRingCursor;
    this.heatRingCursor = (this.heatRingCursor + 1) % HEAT_RING_POOL;
    const hr = this.heatRings[idx];
    hr.active = true;
    hr.age = 0;
    hr.maxAge = isNitro ? 0.28 : 0.22;
    hr.x = x; hr.y = y; hr.z = z;
    hr.vx = vx; hr.vy = vy; hr.vz = vz;
    hr.yaw = yaw; hr.pitch = pitch;
    hr.startScale = isNitro ? 0.78 : 0.55;
    hr.endScale = isNitro ? 2.65 : 2.15;
    _color.setHex(isNitro ? 0x38bdf8 : 0xffb347);
    this.heatRingMesh.setColorAt(idx, _color);
    if (this.heatRingMesh.instanceColor) this.heatRingMesh.instanceColor.needsUpdate = true;
  }

  spawnShockRing(x, y, z, power = 1.0) {
    const idx = this.shockRingCursor;
    this.shockRingCursor = (this.shockRingCursor + 1) % SHOCK_RING_POOL;
    const sr = this.shockRings[idx];
    sr.active = true;
    sr.age = 0;
    sr.maxAge = 0.36 + power * 0.12;
    sr.x = x; sr.y = y + 0.09; sr.z = z;
    sr.startScale = 0.78;
    sr.endScale = 3.8 * power;
  }

  _spawnSpray(x, y, z, vx, vy, vz, yaw, hexColor) {
    const idx = this.sprayCursor;
    this.sprayCursor = (this.sprayCursor + 1) % SPRAY_POOL;
    const sp = this.sprays[idx];
    sp.active = true;
    sp.age = 0;
    sp.maxAge = 0.24 + Math.random() * 0.14;
    sp.x = x; sp.y = y; sp.z = z;
    sp.vx = vx; sp.vy = vy; sp.vz = vz;
    sp.yaw = yaw;
    sp.spin = (Math.random() - 0.5) * 6.0;
    _color.setHex(hexColor);
    this.sprayMesh.setColorAt(idx, _color);
    if (this.sprayMesh.instanceColor) this.sprayMesh.instanceColor.needsUpdate = true;
  }

  _spawnConfetti(x, y, z, vx, vy, vz, hexColor, floorY) {
    const idx = this.confettiIdx;
    this.confettiIdx = (this.confettiIdx + 1) % CONFETTI_POOL;
    const cf = this.confetti[idx];
    cf.active = true;
    cf.x = x; cf.y = y; cf.z = z;
    cf.vx = vx; cf.vy = vy; cf.vz = vz;
    cf.rx = Math.random() * Math.PI;
    cf.ry = Math.random() * Math.PI;
    cf.rz = Math.random() * Math.PI;
    cf.vrx = (Math.random() - 0.5) * 11.0;
    cf.vry = (Math.random() - 0.5) * 10.0;
    cf.vrz = (Math.random() - 0.5) * 9.0;
    cf.swayPhase = Math.random() * Math.PI * 2;
    cf.age = 0;
    cf.maxAge = 2.4 + Math.random() * 1.3;
    cf.floorY = floorY;
    cf.scale = 0.78 + Math.random() * 0.65;
    this.confettiColor.setHex(hexColor);
    this.confettiMesh.setColorAt(idx, this.confettiColor);
    if (this.confettiMesh.instanceColor) this.confettiMesh.instanceColor.needsUpdate = true;
  }

  spawnWakePetals(originPos, carVel, count = 4, isStraw = false, carYaw = 0) {
    if (!this.wakeLeaves) return;
    const pal = isStraw
      ? [0xd9a441, 0xc78f2c, 0xe3bc62, 0x5c9418, 0x76ad24]
      : [0xf5b82e, 0xfacc15, 0x65a30d, 0x84cc16, 0xd9a84e];
    // Car forward is (-sin(yaw), -cos(yaw)); rear-wheel wake kicks outward & back, staying low!
    const sinY = Math.sin(carYaw);
    const cosY = Math.cos(carYaw);
    const backX = sinY;
    const backZ = cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    for (let i = 0; i < count; i++) {
      const idx = this.wakeLeafIdx;
      this.wakeLeafIdx = (this.wakeLeafIdx + 1) % WAKE_LEAF_POOL;
      const lf = this.wakeLeaves[idx];
      const side = (i % 2 === 0 ? 1 : -1) * (0.78 + Math.random() * 0.52);
      const backOff = 0.85 + Math.random() * 0.95;

      lf.active = true;
      lf.x = originPos.x + backX * backOff + rightX * side;
      lf.y = originPos.y + 0.12 + Math.random() * 0.32;
      lf.z = originPos.z + backZ * backOff + rightZ * side;

      const outSpd = (isStraw ? 2.4 : 1.9) + Math.random() * 2.1;
      const backKick = 1.6 + Math.random() * 2.2;
      lf.vx = (carVel?.x || 0) * 0.14 + rightX * Math.sign(side) * outSpd + backX * backKick;
      lf.vy = (isStraw ? 0.85 : 0.72) + Math.random() * 0.95;
      lf.vz = (carVel?.z || 0) * 0.14 + rightZ * Math.sign(side) * outSpd + backZ * backKick;

      lf.rx = Math.random() * Math.PI;
      lf.ry = Math.random() * Math.PI;
      lf.rz = Math.random() * Math.PI;
      lf.vrx = (Math.random() - 0.5) * 14.0;
      lf.vry = (Math.random() - 0.5) * 13.0;
      lf.vrz = (Math.random() - 0.5) * 11.0;
      lf.swayPhase = Math.random() * Math.PI * 2;
      lf.age = 0;
      lf.maxAge = 0.85 + Math.random() * 0.55;
      lf.floorY = originPos.y + 0.03;
      lf.maxY = originPos.y + 1.12;
      // Thin straw wisps vs soft oval petals/leaves (realistic 4-10cm size!)
      if (isStraw && i % 3 !== 0) {
        lf.sx = 0.38 + Math.random() * 0.25;
        lf.sy = 0.95 + Math.random() * 0.55;
      } else {
        const s = 0.58 + Math.random() * 0.44;
        lf.sx = s;
        lf.sy = s * (0.9 + Math.random() * 0.35);
      }
      this.wakeLeafColor.setHex(pal[i % pal.length]);
      this.wakeLeafMesh.setColorAt(idx, this.wakeLeafColor);
      if (this.wakeLeafMesh.instanceColor) this.wakeLeafMesh.instanceColor.needsUpdate = true;
    }
  }

  triggerLapFinishBurst(pos) {
    const confettiPal = [0xffd23f, 0xe63946, 0x38bdf8, 0xf8fafc, 0x2ec4b6, 0xff9f1c];
    // Twin celebratory rally confetti cannons firing high arcs above the finish line!
    for (let i = 0; i < CONFETTI_POOL; i++) {
      const side = (i % 2 === 0) ? -1 : 1;
      const spread = (Math.random() - 0.5) * 1.35;
      const ang = (side < 0 ? 0.45 : Math.PI - 0.45) + spread;
      const spd = 2.6 + Math.random() * 5.8;
      this._spawnConfetti(
        pos.x + side * (2.6 + Math.random() * 0.9),
        pos.y + 1.4 + Math.random() * 1.6,
        pos.z + (Math.random() - 0.5) * 1.4,
        Math.cos(ang) * spd + (Math.random() - 0.5) * 2.2,
        6.2 + Math.random() * 4.8,
        Math.sin(ang) * spd * 0.65 + (Math.random() - 0.5) * 2.5,
        confettiPal[i % confettiPal.length],
        pos.y + 0.05
      );
    }
    // 28 golden & cyan celebration sparks shooting upward
    for (let i = 0; i < 28; i++) {
      const ang = (i / 28) * Math.PI * 2;
      const spd = 4.6 + Math.random() * 5.2;
      this._spawnSpark(
        pos.x + Math.cos(ang) * 1.2,
        pos.y + 1.9 + Math.random() * 1.4,
        pos.z + Math.sin(ang) * 1.2,
        Math.cos(ang) * spd,
        4.2 + Math.random() * 3.8,
        Math.sin(ang) * spd,
        ang,
        i % 3 === 0,
        pos.y + 0.06
      );
    }
    // 12 sunlit festival smoke plumes framing the finish arch
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      this._spawn(
        pos.x + Math.cos(ang) * 2.2,
        pos.y + 0.7,
        pos.z + Math.sin(ang) * 1.6,
        Math.cos(ang) * 2.4,
        2.4 + Math.random() * 1.9,
        Math.sin(ang) * 2.4,
        1.05, 0.72, 3.1, 0.68
      );
    }
  }

  triggerLandingBurst(pos, impactSpeed) {
    if (!pos || !Number.isFinite(impactSpeed)) return;
    const dens = Math.max(0, Number.isFinite(this.densityScale) ? this.densityScale : 1.0);
    const power = THREE.MathUtils.clamp(impactSpeed / 5.5, 0.55, 1.65);
    const dustCount = Math.round(12 * power * dens);
    for (let i = 0; i < dustCount; i++) {
      const ang = (i / dustCount) * Math.PI * 2 + Math.random() * 0.4;
      const spd = (2.8 + Math.random() * 3.4) * power;
      this._spawn(
        pos.x + Math.cos(ang) * 0.95,
        pos.y + 0.18,
        pos.z + Math.sin(ang) * 0.95,
        Math.cos(ang) * spd,
        0.65 + Math.random() * 1.15 * power,
        Math.sin(ang) * spd,
        0.72 + Math.random() * 0.25,
        0.75 * power,
        3.5 * power,
        0.72
      );
    }
    const rockCount = Math.round(14 * power * dens);
    for (let i = 0; i < rockCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (3.5 + Math.random() * 4.5) * power;
      this._spawnRock(
        pos.x + Math.cos(ang) * 0.85,
        pos.y + 0.16,
        pos.z + Math.sin(ang) * 0.85,
        Math.cos(ang) * spd,
        (2.4 + Math.random() * 3.0) * power,
        Math.sin(ang) * spd,
        pos.y + 0.05,
        1.15
      );
    }
    // Expanding ground dust shockwave ring(s)
    this.spawnShockRing(pos.x, pos.y, pos.z, power);
    if (impactSpeed > 4.6) {
      this.spawnShockRing(pos.x, pos.y + 0.04, pos.z, power * 1.25);
    }

    // Titanium bottom-out skid-plate spark shower!
    const sparkCount = Math.round((impactSpeed > 4.2 ? 14 : 7) * power * (this.densityScale ?? 1.0));
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (6.2 + Math.random() * 6.5) * power;
      this._spawnSpark(
        pos.x + Math.cos(ang) * 0.65,
        pos.y + 0.10,
        pos.z + Math.sin(ang) * 0.65,
        Math.cos(ang) * spd,
        1.4 + Math.random() * 2.6,
        Math.sin(ang) * spd,
        ang,
        impactSpeed > 4.6 && i % 3 === 0,
        pos.y + 0.04
      );
    }
  }

  _stampSkid(x, y, z, yaw, pitch, scaleX, scaleZ, colorHex) {
    this.skidDummy.position.set(x, y + 0.055, z);
    this.skidDummy.rotation.order = 'YXZ';
    this.skidDummy.rotation.set(pitch, yaw, 0);
    this.skidDummy.scale.set(scaleX, 1, scaleZ);
    this.skidDummy.updateMatrix();
    this.skidMesh.setMatrixAt(this.skidCursor, this.skidDummy.matrix);
    this.skidColor.setHex(colorHex);
    this.skidMesh.setColorAt(this.skidCursor, this.skidColor);
    this.skidCursor = (this.skidCursor + 1) % SKID_POOL;
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
  }

  update(dt, physics, cameraPos = null, exhaustPivot = null) {
    if (!Number.isFinite(dt) || dt <= 0 || !physics) return;
    const clampedDt = Math.min(0.05, dt);
    this.moteTime += clampedDt;
    const sinY = Math.sin(physics.yaw);
    const cosY = Math.cos(physics.yaw);

    const maxSpin = physics.wheelSlipRatio
      ? Math.max(
          Math.abs(physics.wheelSlipRatio[0] || 0),
          Math.abs(physics.wheelSlipRatio[1] || 0),
          Math.abs(physics.wheelSlipRatio[2] || 0),
          Math.abs(physics.wheelSlipRatio[3] || 0)
        )
      : 0;

    // 1. Thick Stylized Cartoon Per-Wheel Gravel Roost & Drift Billows (grounded!)
    const shouldEmit = !physics.isAirborne && (
      physics.isDrifting ||
      physics.isHandbraking ||
      physics.isBrakingHard ||
      physics.offRoad ||
      maxSpin > 0.22 ||
      physics.speedMs > 5.0
    );

    const puddleWet = Math.max(physics.puddleSplashIntensity || 0, (physics.weatherWetness || 0) * 0.55);
    if (shouldEmit && puddleWet < 0.72) {
      const intense = physics.isDrifting || physics.isHandbraking || physics.offRoad || maxSpin > 0.38;
      const spdFactor = Math.min(1.35, Math.max(0.45, physics.speedMs / 24.0));
      const dryFactor = Math.max(0.15, 1.0 - puddleWet * 1.15);
      const rate = (intense ? 46 : (physics.isBrakingHard ? 34 : 26)) * spdFactor * dryFactor * (this.densityScale ?? 1.0);
      this.emitAccum += clampedDt * rate;

      const backVx = -physics.velocity.x * 0.16;
      const backVz = -physics.velocity.z * 0.16;

      while (this.emitAccum >= 1) {
        this.emitAccum -= 1;
        // Spawn behind & slightly outside rear tires so thick clouds billow dramatically without blocking taillights!
        for (let i = 2; i < 4; i++) {
          if (physics.wheelContact && !physics.wheelContact[i]) continue;
          const wl = WHEEL_LOCAL[i];
          const outX = wl.x * 1.18;
          const backZ = wl.z + 0.46;
          const rx = cosY * outX + sinY * backZ;
          const rz = -sinY * outX + cosY * backZ;
          const rTint = Math.random();
          const puffTint = physics.offRoad
            ? (rTint > 0.5 ? 0xbca65e : 0x8e7c44)
            : (intense
                ? (rTint > 0.55 ? 0xf6d39c : (rTint > 0.22 ? 0xe0a96a : 0xc88a4c))
                : (rTint > 0.5 ? 0xefd09c : 0xdba468));
          const latKick = (i === 2 ? -1 : 1) * (intense ? 1.35 : 0.62);
          this._spawn(
            physics.position.x + rx + (Math.random() - 0.5) * 0.26,
            physics.position.y + 0.22,
            physics.position.z + rz + (Math.random() - 0.5) * 0.26,
            backVx + cosY * latKick + (Math.random() - 0.5) * 1.4,
            (intense ? 0.96 : 0.58) + Math.random() * 0.68,
            backVz - sinY * latKick + (Math.random() - 0.5) * 1.4,
            intense ? 1.18 : 0.84,
            intense ? 0.60 : 0.46,
            intense ? 3.35 : 2.25,
            intense ? 0.92 : 0.76,
            puffTint
          );
        }
      }
    }

    // 2. Continuous Per-Wheel Textured Tire-Tread Ribbons (soft on drift, deep dark lugs on Brake / Handbrake!)
    const wantSkids = !physics.isAirborne && physics.speedMs > 3.0 && (
      physics.isDrifting ||
      physics.isHandbraking ||
      physics.isBrakingHard ||
      maxSpin > 0.48
    );
    for (let i = 0; i < 4; i++) {
      const grounded = !physics.wheelContact || physics.wheelContact[i];
      const isRear = i >= 2;
      const wSpin = physics.wheelSlipRatio ? Math.abs(physics.wheelSlipRatio[i]) : 0;
      const isHeavyLock = (isRear && physics.isHandbraking) || physics.isBrakingHard;
      const wheelSliding = wantSkids && grounded && (physics.isDrifting || wSpin > 0.46 || isHeavyLock);
      if (!wheelSliding) {
        this.prevWheelSkid[i] = null;
        continue;
      }
      const wl = WHEEL_LOCAL[i];
      const wx = physics.position.x + cosY * wl.x + sinY * wl.z;
      const wy = physics.position.y;
      const wz = physics.position.z - sinY * wl.x + cosY * wl.z;
      const prev = this.prevWheelSkid[i];
      if (!prev) {
        this.prevWheelSkid[i] = { x: wx, y: wy, z: wz };
        continue;
      }
      const dx = wx - prev.x;
      const dy = wy - prev.y;
      const dz = wz - prev.z;
      const dist = Math.hypot(dx, dz);
      if (dist >= 0.42) {
        if (dist < 4.5) {
          const segYaw = Math.atan2(-dx, -dz);
          const segPitch = Math.atan2(dy, dist);
          const midX = (wx + prev.x) * 0.5;
          const midY = (wy + prev.y) * 0.5;
          const midZ = (wz + prev.z) * 0.5;
          // Deep charred-earth dark lugs when braking or pulling handbrake; warm churned soil when drifting!
          const skidHex = isHeavyLock ? 0x725848 : (physics.offRoad ? 0x9aa068 : 0xffe8d2);
          const widthScale = isHeavyLock ? 1.28 : 1.04;
          this._stampSkid(midX, midY, midZ, segYaw, segPitch, widthScale, dist * 1.24, skidHex);

          // Kick up rich dirt clods directly from locked rear tires on handbrake/braking!
          if (isRear && isHeavyLock && Math.random() < 0.48) {
            this._spawnRock(
              wx, wy + 0.14, wz,
              -physics.velocity.x * 0.22 + (Math.random() - 0.5) * 2.4,
              1.6 + Math.random() * 1.9,
              -physics.velocity.z * 0.22 + (Math.random() - 0.5) * 2.4,
              wy + 0.04,
              0.95
            );
          }
        }
        prev.x = wx; prev.y = wy; prev.z = wz;
      }
    }

    // 3. Update 1-draw-call GPU Instanced Curl-Erosion Dust Plumes (ease-out billow + upward thermal curl!)
    const drag = Math.max(0.0, 1.0 - 2.0 * clampedDt);
    let dustDirty = false;
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dustDirty = true;
      p.age += clampedDt;
      if (p.age >= p.maxAge) {
        p.active = false;
        this._dustPosScale[i * 4 + 3] = 0;
        this._dustLifeRotOp[i * 4 + 2] = 0;
        continue;
      }
      const t = p.age / p.maxAge;
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * Math.max(0.0, 1.0 - 1.05 * clampedDt) + 0.24 * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      p.z += p.vz * clampedDt;
      p.rot += p.rotSpeed * clampedDt;
      const easeOut = 1.0 - Math.pow(1.0 - t, 2.3);
      const sc = p.startScale + (p.endScale - p.startScale) * easeOut;
      const fadeIn = Math.min(1.0, t / 0.10);
      const fadeOut = Math.pow(1.0 - t, 0.85); // erosion shader handles wispy breakup!

      const o4 = i * 4;
      this._dustPosScale[o4] = p.x;
      this._dustPosScale[o4 + 1] = p.y;
      this._dustPosScale[o4 + 2] = p.z;
      this._dustPosScale[o4 + 3] = sc;
      this._dustLifeRotOp[o4] = t;
      this._dustLifeRotOp[o4 + 1] = p.rot;
      this._dustLifeRotOp[o4 + 2] = p.baseOpacity * fadeIn * fadeOut;
      this._dustLifeRotOp[o4 + 3] = p.seed;
    }
    if (dustDirty) {
      this._dustPosScaleAttr.needsUpdate = true;
      this._dustLifeRotOpAttr.needsUpdate = true;
    }

    // 3B. Spawn & simulate 3D flying gravel chunks behind rear tires!
    if (!physics.isAirborne && physics.speedMs > 5.5) {
      const rockRate = ((physics.isDrifting || physics.isHandbraking || maxSpin > 0.35) ? 50 : 22) * (this.densityScale ?? 1.0);
      this.rockAccum += clampedDt * rockRate;
      while (this.rockAccum >= 1) {
        this.rockAccum -= 1;
        const wi = Math.random() > 0.5 ? 2 : 3;
        if (physics.wheelContact && !physics.wheelContact[wi]) continue;
        const wl = WHEEL_LOCAL[wi];
        const rx = cosY * wl.x + sinY * wl.z;
        const rz = -sinY * wl.x + cosY * wl.z;
        const kick = 3.5 + Math.min(9.5, physics.speedMs * 0.32);
        this._spawnRock(
          physics.position.x + rx + (Math.random() - 0.5) * 0.28,
          physics.position.y + 0.16,
          physics.position.z + rz + (Math.random() - 0.5) * 0.28,
          sinY * kick + (Math.random() - 0.5) * 3.8,
          2.4 + Math.random() * 3.4,
          cosY * kick + (Math.random() - 0.5) * 3.8,
          physics.position.y + 0.05,
          1.0,
          physics.offRoad
        );
      }
    }
    let rocksDirty = false;
    for (let i = 0; i < ROCK_POOL; i++) {
      const rk = this.rocks[i];
      if (!rk.active) continue;
      rocksDirty = true;
      rk.age += clampedDt;
      if (rk.age >= rk.maxAge) {
        rk.active = false;
        this.rockDummy.position.set(0, -500, 0);
        this.rockDummy.scale.setScalar(0.001);
        this.rockDummy.updateMatrix();
        this.rockMesh.setMatrixAt(i, this.rockDummy.matrix);
        continue;
      }
      rk.vy -= 14.5 * clampedDt;
      rk.x += rk.vx * clampedDt;
      rk.y += rk.vy * clampedDt;
      rk.z += rk.vz * clampedDt;
      if (rk.y < rk.floorY) {
        rk.y = rk.floorY;
        rk.vy = Math.abs(rk.vy) * 0.38;
        rk.vx *= 0.72; rk.vz *= 0.72;
      }
      rk.rx += rk.vrx * clampedDt; rk.ry += rk.vry * clampedDt; rk.rz += rk.vrz * clampedDt;
      const fade = Math.max(0.05, 1 - (rk.age / rk.maxAge) * 0.65);
      this.rockDummy.position.set(rk.x, rk.y, rk.z);
      this.rockDummy.rotation.set(rk.rx, rk.ry, rk.rz);
      this.rockDummy.scale.set(rk.scale * fade * rk.sx, rk.scale * fade * rk.sy, rk.scale * fade * rk.sz);
      this.rockDummy.updateMatrix();
      this.rockMesh.setMatrixAt(i, this.rockDummy.matrix);
    }
    if (rocksDirty) this.rockMesh.instanceMatrix.needsUpdate = true;

    // 3B-2. Crisp White Foamy Water Splash Fans + Warm Mud Spray in Road Puddles!
    if (!physics.isAirborne && (physics.puddleSplashIntensity || 0) > 0.06 && this.densityScale > 0.15) {
      const spInt = physics.puddleSplashIntensity * this.densityScale;
      const bursts = spInt > 0.45 ? 2 : 1;
      for (let bi = 0; bi < bursts; bi++) {
        if (Math.random() < Math.min(1.0, spInt * 1.15)) {
          const wSide = (bi % 2 === 0 ? 1 : -1) * (Math.random() > 0.5 ? 0.86 : -0.86);
          const wx = physics.position.x + cosY * wSide + sinY * (Math.random() > 0.45 ? 1.18 : -1.12);
          const wz = physics.position.z - sinY * wSide + cosY * (Math.random() > 0.45 ? 1.18 : -1.12);
          const outX = cosY * wSide * (2.4 + Math.random() * 3.0);
          const outZ = -sinY * wSide * (2.4 + Math.random() * 3.0);
          this._spawn(
            wx, physics.position.y + 0.16, wz,
            outX + (Math.random() - 0.5) * 1.6,
            2.6 + spInt * 3.6 + Math.random() * 1.6,
            outZ + (Math.random() - 0.5) * 1.6,
            0.38 + Math.random() * 0.24,
            0.34, 1.05 + spInt * 0.55,
            Math.min(0.88, 0.78 * spInt),
            Math.random() > 0.22 ? 0xf2f8ff : 0xa68964
          );
        }
      }
    }

    // 3C. Exhaust Sparks & Embers on Backfire / Nitro!
    const activeFlame = physics.isBoosting || physics.backfireTimer > 0;
    if (activeFlame) {
      const sparkDens = Math.max(0, Number.isFinite(this.densityScale) ? this.densityScale : 1.0);
      this.sparkAccum += clampedDt * (physics.isBoosting ? 55 : 42) * sparkDens;
      while (this.sparkAccum >= 1) {
        this.sparkAccum -= 1;
        const sideX = Math.random() > 0.5 ? 0.42 : -0.42;
        const exX = physics.position.x + cosY * sideX + sinY * 2.02;
        const exZ = physics.position.z - sinY * sideX + cosY * 2.02;
        const shoot = 8.0 + Math.random() * 7.0;
        this._spawnSpark(
          exX,
          physics.position.y + 0.28 + (Math.random() - 0.5) * 0.08,
          exZ,
          sinY * shoot + (Math.random() - 0.5) * 2.6,
          0.6 + Math.random() * 1.8,
          cosY * shoot + (Math.random() - 0.5) * 2.6,
          physics.yaw,
          physics.isBoosting,
          physics.position.y + 0.04
        );
      }
    }
    let sparksDirty = false;
    for (let i = 0; i < SPARK_POOL; i++) {
      const sp = this.sparks[i];
      if (!sp.active) continue;
      sparksDirty = true;
      sp.age += clampedDt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        this.sparkDummy.position.set(0, -500, 0);
        this.sparkDummy.scale.setScalar(0.001);
        this.sparkDummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this.sparkDummy.matrix);
        continue;
      }
      sp.vy -= 13.5 * clampedDt;
      sp.x += sp.vx * clampedDt;
      sp.y += sp.vy * clampedDt;
      sp.z += sp.vz * clampedDt;
      if (sp.y < sp.floorY) {
        sp.y = sp.floorY;
        sp.vy = Math.abs(sp.vy) * 0.48 + 0.6;
        sp.vx *= 0.82;
        sp.vz *= 0.82;
      }
      const life = 1 - sp.age / sp.maxAge;
      const horizSpd = Math.hypot(sp.vx, sp.vz);
      const totalSpd = Math.hypot(horizSpd, sp.vy);
      const sYaw = Math.atan2(sp.vx, sp.vz);
      const sPitch = -Math.atan2(sp.vy, Math.max(0.05, horizSpd));
      this.sparkDummy.position.set(sp.x, sp.y, sp.z);
      this.sparkDummy.rotation.order = 'YXZ';
      this.sparkDummy.rotation.set(sPitch, sYaw, 0);
      const stretch = Math.min(2.6, 0.65 + totalSpd * 0.14) * life;
      this.sparkDummy.scale.set(0.6 + life * 0.7, 0.6 + life * 0.7, stretch);
      this.sparkDummy.updateMatrix();
      this.sparkMesh.setMatrixAt(i, this.sparkDummy.matrix);
    }
    if (sparksDirty) this.sparkMesh.instanceMatrix.needsUpdate = true;

    // 3D. Floating Golden Sunbeam Dust Motes (wrap seamlessly in 34m box around car)
    // Update fluttering rally finish confetti ribbons
    let confettiDirty = false;
    for (let i = 0; i < CONFETTI_POOL; i++) {
      const cf = this.confetti[i];
      if (!cf.active) continue;
      confettiDirty = true;
      cf.age += clampedDt;
      if (cf.age >= cf.maxAge) {
        cf.active = false;
        this._dummy.position.set(0, -500, 0);
        this._dummy.scale.set(0.001, 0.001, 0.001);
        this._dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      // Aerodynamic drag + gentle gravity + fluttering horizontal sway
      cf.vy -= 4.2 * clampedDt;
      cf.vx *= Math.max(0.0, 1.0 - 1.55 * clampedDt);
      cf.vz *= Math.max(0.0, 1.0 - 1.55 * clampedDt);
      cf.vy = Math.max(cf.vy, -2.1); // terminal flutter velocity
      const sway = Math.sin(this.moteTime * 6.5 + cf.swayPhase) * 1.25;
      cf.x += (cf.vx + sway) * clampedDt;
      cf.y += cf.vy * clampedDt;
      cf.z += (cf.vz + Math.cos(this.moteTime * 5.2 + cf.swayPhase) * 0.9) * clampedDt;
      if (cf.y < cf.floorY) {
        cf.y = cf.floorY;
        cf.vx *= 0.2; cf.vz *= 0.2; cf.vy = 0;
        cf.vrx *= 0.1; cf.vry *= 0.1; cf.vrz *= 0.1;
      } else {
        cf.rx += cf.vrx * clampedDt;
        cf.ry += cf.vry * clampedDt;
        cf.rz += cf.vrz * clampedDt;
      }
      let camFade = 1.0;
      if (cameraPos) {
        const cdx = cf.x - cameraPos.x, cdy = cf.y - cameraPos.y, cdz = cf.z - cameraPos.z;
        const cd2 = cdx * cdx + cdy * cdy + cdz * cdz;
        if (cd2 < 6.25) camFade = Math.max(0.001, (Math.sqrt(cd2) - 1.35) / 1.15);
      }
      const fade = (cf.age > cf.maxAge * 0.8 ? Math.max(0.001, 1.0 - (cf.age - cf.maxAge * 0.8) / (cf.maxAge * 0.2)) : 1.0) * camFade;
      this._dummy.position.set(cf.x, cf.y, cf.z);
      this._dummy.rotation.set(cf.rx, cf.ry, cf.rz);
      this._dummy.scale.set(cf.scale * fade, cf.scale * fade, 1.0);
      this._dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (confettiDirty) this.confettiMesh.instanceMatrix.needsUpdate = true;

    // Update low-swirling organic roadside petals, leaves & straw chaff (strictly below camera line!)
    let leavesDirty = false;
    for (let i = 0; i < WAKE_LEAF_POOL; i++) {
      const lf = this.wakeLeaves[i];
      if (!lf.active) continue;
      leavesDirty = true;
      lf.age += clampedDt;
      if (lf.age >= lf.maxAge) {
        lf.active = false;
        this._dummy.position.set(0, -500, 0);
        this._dummy.scale.set(0.001, 0.001, 0.001);
        this._dummy.updateMatrix();
        this.wakeLeafMesh.setMatrixAt(i, this._dummy.matrix);
        continue;
      }
      lf.vy -= 3.8 * clampedDt;
      lf.vx *= Math.max(0.0, 1.0 - 2.6 * clampedDt);
      lf.vz *= Math.max(0.0, 1.0 - 2.6 * clampedDt);
      lf.vy = Math.max(lf.vy, -1.65);
      const flutter = Math.sin(this.moteTime * 9.5 + lf.swayPhase) * 0.65;
      lf.x += (lf.vx + flutter) * clampedDt;
      lf.y = Math.min(lf.maxY, lf.y + lf.vy * clampedDt);
      lf.z += (lf.vz + Math.cos(this.moteTime * 7.8 + lf.swayPhase) * 0.55) * clampedDt;
      if (lf.y <= lf.floorY) {
        lf.y = lf.floorY;
        lf.vx *= 0.15; lf.vz *= 0.15; lf.vy = 0;
        lf.vrx *= 0.1; lf.vry *= 0.1; lf.vrz *= 0.1;
      } else {
        lf.rx += lf.vrx * clampedDt;
        lf.ry += lf.vry * clampedDt;
        lf.rz += lf.vrz * clampedDt;
      }
      let camFade = 1.0;
      if (cameraPos) {
        const cdx = lf.x - cameraPos.x, cdy = lf.y - cameraPos.y, cdz = lf.z - cameraPos.z;
        const cd2 = cdx * cdx + cdy * cdy + cdz * cdz;
        if (cd2 < 5.76) camFade = Math.max(0.001, (Math.sqrt(cd2) - 1.4) / 1.0);
      }
      const lifeFade = lf.age > lf.maxAge * 0.72
        ? Math.max(0.001, 1.0 - (lf.age - lf.maxAge * 0.72) / (lf.maxAge * 0.28))
        : Math.min(1.0, lf.age * 10.0);
      const scaleMult = Math.max(0.001, lifeFade * camFade);
      this._dummy.position.set(lf.x, lf.y, lf.z);
      this._dummy.rotation.set(lf.rx, lf.ry, lf.rz);
      this._dummy.scale.set(lf.sx * scaleMult, lf.sy * scaleMult, 1.0);
      this._dummy.updateMatrix();
      this.wakeLeafMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (leavesDirty) this.wakeLeafMesh.instanceMatrix.needsUpdate = true;

    const mAttr = this.moteGeo.attributes.position;
    const arr = mAttr.array;
    const px = physics.position.x;
    const py = physics.position.y;
    const pz = physics.position.z;
    const t = this.moteTime;
    for (let i = 0; i < MOTE_COUNT; i++) {
      const ix = i * 3;
      const sx = this.moteSeeds[ix] + Math.sin(t * 0.55 + i) * 0.9;
      const sy = this.moteSeeds[ix + 1] + Math.cos(t * 0.7 + i * 1.3) * 0.45;
      const sz = this.moteSeeds[ix + 2] + Math.cos(t * 0.45 + i * 0.7) * 0.9;
      // Wrap relative to car position so motes feel anchored in world space!
      const rx = ((((sx - px) % 34) + 51) % 34) - 17;
      const rz = ((((sz - pz) % 34) + 51) % 34) - 17;
      arr[ix] = px + rx;
      arr[ix + 1] = py + sy;
      arr[ix + 2] = pz + rz;
    }
    mAttr.needsUpdate = true;

    // Update glowing brake-light halos & thermal incandescent 4-wheel brake disc rotors!
    const braking = physics.isBrakingHard || physics.isHandbraking;
    const speedFactor = Math.min(1.0, (physics.speedMs || 0) / 14.0);
    if (physics.isBrakingHard) {
      this.brakeHeatFront = Math.min(1.0, this.brakeHeatFront + clampedDt * (1.8 + speedFactor * 1.4));
      this.brakeHeatRear = Math.min(1.0, this.brakeHeatRear + clampedDt * (1.4 + speedFactor * 1.0));
    } else {
      this.brakeHeatFront = Math.max(0.0, this.brakeHeatFront - clampedDt * 0.55);
    }
    if (physics.isHandbraking) {
      this.brakeHeatRear = Math.min(1.0, this.brakeHeatRear + clampedDt * (2.4 + speedFactor * 1.6));
    } else if (!physics.isBrakingHard) {
      this.brakeHeatRear = Math.max(0.0, this.brakeHeatRear - clampedDt * 0.55);
    }

    if (this.brakeGroup) {
      this.brakeGroup.position.copy(physics.position);
      this.brakeGroup.rotation.set(physics.chassisPitch || 0, physics.yaw, physics.chassisRoll || 0);
      const twilightBoost = this.atmoMood === 'twilight' ? 0.24 : (this.atmoMood === 'golden' ? 0.08 : 0.0);
      this.brakeGlowMat.opacity = braking ? 0.98 : Math.min(0.75, 0.30 + twilightBoost);
    }
    if (this.rotorGroup) {
      this.rotorGroup.position.copy(physics.position);
      this.rotorGroup.rotation.set(physics.chassisPitch || 0, physics.yaw, physics.chassisRoll || 0);
      this.rotorFrontMat.opacity = Math.max(0, (this.brakeHeatFront - 0.12) * 1.12);
      this.rotorRearMat.opacity = Math.max(0, (this.brakeHeatRear - 0.12) * 1.12);
      // Shift color from deep cherry-red to incandescent orange-gold as rotor heats up!
      this.rotorFrontMat.color.setRGB(1.0, 0.22 + this.brakeHeatFront * 0.46, 0.04 + this.brakeHeatFront * 0.12);
      this.rotorRearMat.color.setRGB(1.0, 0.22 + this.brakeHeatRear * 0.46, 0.04 + this.brakeHeatRear * 0.12);
    }

    // 3.5 Caliper Brake-Spark Streaks when rotors glow hot under heavy braking
    const brakeHeatMax = Math.max(this.brakeHeatFront || 0, this.brakeHeatRear || 0);
    if (!physics.isAirborne && brakeHeatMax > 0.42 && (physics.isBrakingHard || physics.isHandbraking) && physics.speedMs > 9.0) {
      this._brakeSparkAccum = (this._brakeSparkAccum || 0) + clampedDt * (10 + brakeHeatMax * 26) * (this.densityScale ?? 1.0);
      while (this._brakeSparkAccum >= 1) {
        this._brakeSparkAccum -= 1;
        const wi = physics.isHandbraking && Math.random() > 0.35 ? (Math.random() > 0.5 ? 2 : 3) : (Math.random() > 0.5 ? 0 : 1);
        if (physics.wheelContact && !physics.wheelContact[wi]) continue;
        const wl = WHEEL_LOCAL[wi];
        const wx = px + cosY * (wl.x * 1.02) + sinY * wl.z;
        const wz = pz - sinY * (wl.x * 1.02) + cosY * wl.z;
        const kick = 5.5 + physics.speedMs * 0.28 + Math.random() * 4.5;
        this._spawnSpark(
          wx, py + 0.22 + (Math.random() - 0.5) * 0.06, wz,
          sinY * kick + (Math.random() - 0.5) * 1.8,
          0.8 + Math.random() * 1.9,
          cosY * kick + (Math.random() - 0.5) * 1.8,
          physics.yaw,
          false,
          py + 0.03
        );
      }
    }

    // 3.6 Dedicated Wet-Road Water Spray Fans + Volumetric White Mist Plumes (all 4 wheels in puddles!)
    const wetness = Math.max(physics.puddleSplashIntensity || 0, (physics.weatherWetness || 0) * 0.78);
    if (!physics.isAirborne && wetness > 0.08 && physics.speedMs > 3.2 && (this.densityScale ?? 1.0) > 0.15) {
      const sprayRate = (32 + wetness * 64) * Math.min(1.6, physics.speedMs / 18.0) * (this.densityScale ?? 1.0);
      this._sprayAccum += clampedDt * sprayRate;
      while (this._sprayAccum >= 1) {
        this._sprayAccum -= 1;
        // Front wheels throw wide side-wings of water; rear wheels throw high roostertails!
        const wi = Math.random() < 0.38 ? (Math.random() > 0.5 ? 0 : 1) : (Math.random() > 0.5 ? 2 : 3);
        if (physics.wheelContact && !physics.wheelContact[wi]) continue;
        const wl = WHEEL_LOCAL[wi];
        const isFront = wi < 2;
        const side = (wi === 0 || wi === 2) ? -1 : 1;
        const sx = px + cosY * (wl.x * 1.12) + sinY * (wl.z + (isFront ? 0.12 : 0.34));
        const sy = py + 0.16;
        const sz = pz - sinY * (wl.x * 1.12) + cosY * (wl.z + (isFront ? 0.12 : 0.34));
        const outSpd = isFront ? (3.6 + wetness * 3.2) : (2.2 + wetness * 2.4);
        const backSpd = isFront ? (1.4 + physics.speedMs * 0.10) : (3.6 + physics.speedMs * 0.22);
        this._spawnSpray(
          sx, sy, sz,
          cosY * side * outSpd + sinY * backSpd,
          (isFront ? 2.1 : 2.4) + wetness * 2.8 + Math.random() * 1.5,
          -sinY * side * outSpd + cosY * backSpd,
          physics.yaw + side * (isFront ? 0.55 : 0.25),
          physics.offRoad ? 0x9b8262 : (Math.random() > 0.22 ? 0xf7fcff : 0xc6ebfc)
        );
        // Volumetric white water-mist cloud behind tires (reuses soft dust billboard pool — 0 extra draw calls!)
        if (!isFront && Math.random() < 0.42) {
          this._spawn(
            sx, sy + 0.14, sz,
            cosY * side * (1.5 + wetness * 1.4) + sinY * (1.8 + physics.speedMs * 0.10),
            1.15 + wetness * 1.4 + Math.random() * 0.6,
            -sinY * side * (1.5 + wetness * 1.4) + cosY * (1.8 + physics.speedMs * 0.10),
            0.52 + Math.random() * 0.26,
            0.55,
            2.35 + wetness * 0.9,
            0.46 + wetness * 0.22,
            physics.offRoad ? 0xb8a88e : (Math.random() > 0.35 ? 0xf0f9ff : 0xd0eefc)
          );
        }
      }
    }

    // 4. Cel-Shaded Comic Twin Exhaust Flames + Expanding Heat-Rings + Rear PointLight
    const throttleNow = physics.throttle ?? 0;
    const liftOffPop = (this._prevThrottle - throttleNow > 0.35) && (physics.turboBoost || 0) > 0.32 && physics.speedMs > 12;
    this._prevThrottle = throttleNow;
    this._ringCooldown = Math.max(0, (this._ringCooldown || 0) - clampedDt);

    if (activeFlame) {
      this.flameGroup.visible = true;
      const isNitro = Boolean(physics.isBoosting);
      this.comicFlameMat.uniforms.uTime.value = this.moteTime;
      this.comicFlameMat.uniforms.uIsNitro.value = isNitro ? 1.0 : 0.0;
      this.comicFlameMat.uniforms.uAlpha.value = isNitro ? 0.98 : 0.92;
      this.comicFlameInkMat.uniforms.uAlpha.value = isNitro ? 0.92 : 0.86;
      this.flameCoreMat.color.setHex(isNitro ? 0xe8fdff : 0xfffbe0);
      this.muzzleMat.color.setHex(isNitro ? 0x38bdf8 : 0xff9a2e);

      if (exhaustPivot) {
        exhaustPivot.getWorldPosition(_vPos);
        exhaustPivot.getWorldQuaternion(_quat);
        this.flameGroup.quaternion.copy(_quat);
        this.flameGroup.position.copy(_vPos);
      } else {
        this.flameGroup.position.set(px + sinY * 1.98, py + 0.29, pz + cosY * 1.98);
        this.flameGroup.rotation.set(physics.chassisPitch || 0, physics.yaw, physics.chassisRoll || 0);
      }

      const baseLen = isNitro ? 1.38 : 0.92;
      const flick = 0.84 + 0.28 * Math.sin(this.moteTime * 48.0) + Math.random() * 0.22;
      if (this.ultraFlameRoot) {
        this.ultraFlameRoot.scale.set(0.95 + Math.random() * 0.14, 0.95 + Math.random() * 0.14, baseLen * flick);
      }
      if (this._ultraFlameShaders) {
        for (let si = 0; si < this._ultraFlameShaders.length; si++) {
          this._ultraFlameShaders[si].uniforms.uTime.value = this.moteTime;
        }
      }

      if (this._ringCooldown <= 0 && (physics.shiftEvent || (physics.alsPopPulse || 0) > 0.22 || liftOffPop || isNitro)) {
        this.spawnHeatRing(
          this.flameGroup.position.x,
          this.flameGroup.position.y,
          this.flameGroup.position.z,
          sinY * 6.5, 0.35, cosY * 6.5,
          physics.yaw, physics.chassisPitch || 0, isNitro
        );
        this._ringCooldown = isNitro ? 0.14 : 0.22;
      }

      this.rearLight.position.set(px + sinY * 2.35, py + 0.45, pz + cosY * 2.35);
      this.rearLight.color.setHex(isNitro ? 0x38bdf8 : 0xff7315);
      this.rearLight.intensity = (isNitro ? 3.5 : 2.8) * (0.8 + Math.random() * 0.4);
    } else if (braking) {
      this.flameGroup.visible = false;
      this.rearLight.position.set(px + sinY * 2.25, py + 0.58, pz + cosY * 2.25);
      this.rearLight.color.setHex(0xff2418);
      this.rearLight.intensity = 1.45;
    } else {
      this.flameGroup.visible = false;
      this.rearLight.intensity = 0;
    }

    // Step expanding exhaust heat-rings (zero alloc)
    let ringDirty = false;
    for (let i = 0; i < HEAT_RING_POOL; i++) {
      const hr = this.heatRings[i];
      if (!hr.active) continue;
      hr.age += clampedDt;
      if (hr.age >= hr.maxAge) {
        hr.active = false;
        _mat4.compose(_vPos.set(0, -500, 0), _quat.identity(), _zeroScale);
        this.heatRingMesh.setMatrixAt(i, _mat4);
        ringDirty = true;
        continue;
      }
      const t = hr.age / hr.maxAge;
      hr.x += hr.vx * clampedDt;
      hr.y += hr.vy * clampedDt;
      hr.z += hr.vz * clampedDt;
      const sc = hr.startScale + (hr.endScale - hr.startScale) * t;
      const thick = Math.max(0.05, 1.0 - t);
      _vPos.set(hr.x, hr.y, hr.z);
      _euler.set(hr.pitch, hr.yaw, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      _vScale.set(sc, sc, thick);
      _mat4.compose(_vPos, _quat, _vScale);
      this.heatRingMesh.setMatrixAt(i, _mat4);
      ringDirty = true;
    }
    if (ringDirty) this.heatRingMesh.instanceMatrix.needsUpdate = true;

    // Step landing shockwave rings (zero alloc)
    let shockDirty = false;
    _quat.identity();
    for (let i = 0; i < SHOCK_RING_POOL; i++) {
      const sr = this.shockRings[i];
      if (!sr.active) continue;
      sr.age += clampedDt;
      if (sr.age >= sr.maxAge) {
        sr.active = false;
        _mat4.compose(_vPos.set(0, -500, 0), _quat, _zeroScale);
        this.shockRingMesh.setMatrixAt(i, _mat4);
        shockDirty = true;
        continue;
      }
      const t = sr.age / sr.maxAge;
      const sc = sr.startScale + (sr.endScale - sr.startScale) * (1 - (1 - t) * (1 - t));
      const fade = Math.max(0.05, 1.0 - t);
      _vPos.set(sr.x, sr.y, sr.z);
      _vScale.set(sc, 1.0, sc * (0.55 + 0.45 * fade));
      _mat4.compose(_vPos, _quat, _vScale);
      this.shockRingMesh.setMatrixAt(i, _mat4);
      shockDirty = true;
    }
    if (shockDirty) this.shockRingMesh.instanceMatrix.needsUpdate = true;

    // Step wet-road water spray fans (zero alloc)
    let sprayDirty = false;
    for (let i = 0; i < SPRAY_POOL; i++) {
      const sp = this.sprays[i];
      if (!sp.active) continue;
      sp.age += clampedDt;
      if (sp.age >= sp.maxAge) {
        sp.active = false;
        _mat4.compose(_vPos.set(0, -500, 0), _quat.identity(), _zeroScale);
        this.sprayMesh.setMatrixAt(i, _mat4);
        sprayDirty = true;
        continue;
      }
      const t = sp.age / sp.maxAge;
      sp.vy -= 13.5 * clampedDt;
      sp.x += sp.vx * clampedDt;
      sp.y += sp.vy * clampedDt;
      sp.z += sp.vz * clampedDt;
      const sc = (0.55 + t * 1.45) * (1.0 - t * 0.65);
      _vPos.set(sp.x, sp.y, sp.z);
      _euler.set(-0.45 + t * 0.5, sp.yaw + sp.spin * sp.age, sp.spin * 0.25, 'YXZ');
      _quat.setFromEuler(_euler);
      _vScale.set(sc, sc * 1.35, 1.0);
      _mat4.compose(_vPos, _quat, _vScale);
      this.sprayMesh.setMatrixAt(i, _mat4);
      sprayDirty = true;
    }
    if (sprayDirty) this.sprayMesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    const seenGeo = new Set();
    const seenMat = new Set();
    const seenTex = new Set();
    if (this.group) {
      this.group.traverse((obj) => {
        if (obj.geometry && !seenGeo.has(obj.geometry)) {
          seenGeo.add(obj.geometry);
          if (obj.geometry.dispose) obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (let j = 0; j < mats.length; j++) {
            const mt = mats[j];
            if (!mt || seenMat.has(mt)) continue;
            seenMat.add(mt);
            if (mt.map && !seenTex.has(mt.map)) {
              seenTex.add(mt.map);
              if (mt.map.dispose) mt.map.dispose();
            }
            if (mt.dispose) mt.dispose();
          }
        }
      });
      if (this.group.parent) this.group.parent.remove(this.group);
    }
    if (this.softTex && !seenTex.has(this.softTex) && this.softTex.dispose) {
      seenTex.add(this.softTex);
      this.softTex.dispose();
    }
    if (this.skidTex && !seenTex.has(this.skidTex) && this.skidTex.dispose) {
      seenTex.add(this.skidTex);
      this.skidTex.dispose();
    }
    this.softTex = null;
    this.skidTex = null;
  }
}
