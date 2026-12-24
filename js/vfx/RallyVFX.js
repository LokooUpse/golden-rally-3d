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

const POOL_SIZE = 128;
const ROCK_POOL = 96;
const SPARK_POOL = 48;
const SKID_POOL = 480;
const MOTE_COUNT = 140;
const CONFETTI_POOL = 72;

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
    // 3 Hand-Painted 256px Volumetric Stylized Cartoon Dust Puff Textures (sunlit cream crown + warm ochre underside + soft wispy edge!)
    const makeDustVariant = (variant) => {
      const sz = 256;
      const dc = document.createElement('canvas');
      dc.width = dc.height = sz;
      const dg = dc.getContext('2d');
      dg.clearRect(0, 0, sz, sz);

      const lobeSets = [
        [
          { x: 128, y: 132, r: 66 }, { x: 82, y: 138, r: 48 }, { x: 174, y: 136, r: 46 },
          { x: 104, y: 94,  r: 46 }, { x: 152, y: 96,  r: 44 }, { x: 128, y: 164, r: 44 },
          { x: 64,  y: 112, r: 30 }, { x: 190, y: 116, r: 28 }, { x: 128, y: 74,  r: 32 },
        ],
        [
          { x: 124, y: 128, r: 64 }, { x: 76, y: 126, r: 46 }, { x: 168, y: 142, r: 50 },
          { x: 98,  y: 88,  r: 44 }, { x: 154, y: 94,  r: 48 }, { x: 116, y: 166, r: 42 },
          { x: 186, y: 114, r: 32 }, { x: 68,  y: 152, r: 30 }, { x: 138, y: 72,  r: 30 },
        ],
        [
          { x: 132, y: 130, r: 65 }, { x: 86, y: 144, r: 48 }, { x: 178, y: 124, r: 46 },
          { x: 112, y: 90,  r: 48 }, { x: 158, y: 96,  r: 42 }, { x: 134, y: 166, r: 44 },
          { x: 66,  y: 118, r: 32 }, { x: 192, y: 146, r: 28 }, { x: 92,  y: 78,  r: 28 },
        ],
      ];
      const puffs = lobeSets[variant % lobeSets.length];

      // Layer 1: Soft outer wispy warm-dust halo (feathered alpha — blends seamlessly between overlapping puffs!)
      for (const p of puffs) {
        const g = dg.createRadialGradient(p.x, p.y + 4, p.r * 0.25, p.x, p.y + 4, p.r * 1.32);
        g.addColorStop(0.00, 'rgba(186, 128, 68, 0.42)');
        g.addColorStop(0.62, 'rgba(176, 118, 60, 0.22)');
        g.addColorStop(1.00, 'rgba(166, 108, 52, 0.00)');
        dg.fillStyle = g;
        dg.beginPath();
        dg.arc(p.x, p.y + 4, p.r * 1.32, 0, Math.PI * 2);
        dg.fill();
      }

      // Layer 2: Warm ochre-tan shaded cloud body (gives rich lower-belly volume!)
      for (const p of puffs) {
        const g = dg.createRadialGradient(p.x - 4, p.y - 6, p.r * 0.12, p.x, p.y + 6, p.r * 1.06);
        g.addColorStop(0.00, 'rgba(232, 186, 124, 0.88)');
        g.addColorStop(0.58, 'rgba(204, 146, 84, 0.78)');
        g.addColorStop(0.88, 'rgba(168, 110, 56, 0.46)');
        g.addColorStop(1.00, 'rgba(156, 98, 48, 0.00)');
        dg.fillStyle = g;
        dg.beginPath();
        dg.arc(p.x, p.y + 4, p.r * 1.06, 0, Math.PI * 2);
        dg.fill();
      }

      // Layer 3: Sunlit creamy-gold upper billows (top-left sunlight catches every puff!)
      for (const p of puffs) {
        const hx = p.x - p.r * 0.16;
        const hy = p.y - p.r * 0.24;
        const hr = p.r * 0.86;
        const g = dg.createRadialGradient(hx, hy, hr * 0.08, hx, hy, hr);
        g.addColorStop(0.00, 'rgba(255, 248, 226, 0.94)');
        g.addColorStop(0.52, 'rgba(250, 228, 178, 0.72)');
        g.addColorStop(0.86, 'rgba(238, 198, 134, 0.22)');
        g.addColorStop(1.00, 'rgba(238, 198, 134, 0.00)');
        dg.fillStyle = g;
        dg.beginPath();
        dg.arc(hx, hy, hr, 0, Math.PI * 2);
        dg.fill();
      }

      // Layer 4: Fine sunlit airborne dust flecks around the cloud rim
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + variant * 0.7;
        const dist = 76 + (i % 5) * 9;
        const fx = 128 + Math.cos(ang) * dist;
        const fy = 128 + Math.sin(ang) * dist;
        const fr = 2.0 + (i % 3) * 1.4;
        dg.fillStyle = i % 2 === 0 ? 'rgba(255, 242, 208, 0.48)' : 'rgba(196, 138, 76, 0.42)';
        dg.beginPath();
        dg.arc(fx, fy, fr, 0, Math.PI * 2);
        dg.fill();
      }

      const tex = new THREE.CanvasTexture(dc);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    this.dustTexVariants = [makeDustVariant(0), makeDustVariant(1), makeDustVariant(2)];
    this.dustCloudTex = this.dustTexVariants[0];
    this.particles = [];
    this.cursor = 0;
    this.emitAccum = 0;
    this.sparkAccum = 0;
    this.moteTime = 0;

    const dustColor = this._dustColorFor(stageId);

    for (let i = 0; i < POOL_SIZE; i++) {
      const tint = (i % 3 === 0) ? 0xfff4dc : (i % 3 === 1 ? dustColor : 0xeec488);
      const mat = new THREE.SpriteMaterial({
        map: this.dustTexVariants[i % 3],
        color: tint,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        rotation: (Math.random() - 0.5) * 0.65,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.particles.push({
        sprite,
        vx: 0, vy: 0, vz: 0,
        age: 1, maxAge: 0.6,
        startScale: 0.5, endScale: 2.5,
        baseOpacity: 0.5,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 4) * 0.08),
      });
    }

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

    // Procedural 128x256 Stylized Flickering Rally Exhaust Flame Texture (white-hot nozzle -> gold/orange licking tongues -> soft zero tip!)
    const fc = document.createElement('canvas');
    fc.width = 128; fc.height = 256;
    const fg = fc.getContext('2d');
    fg.clearRect(0, 0, 128, 256);
    const fGrad = fg.createLinearGradient(0, 256, 0, 0);
    fGrad.addColorStop(0.00, 'rgba(255, 255, 255, 1.00)');
    fGrad.addColorStop(0.22, 'rgba(255, 244, 178, 0.96)');
    fGrad.addColorStop(0.54, 'rgba(255, 160, 42, 0.84)');
    fGrad.addColorStop(0.84, 'rgba(255, 76, 16, 0.42)');
    fGrad.addColorStop(1.00, 'rgba(255, 36, 0, 0.00)');
    // Paint 5 organic licking flame tongues around cylinder circumference
    fg.fillStyle = fGrad;
    for (let i = 0; i < 6; i++) {
      const cx = (i + 0.5) * (128 / 6);
      const tipY = 16 + (i % 3) * 28;
      fg.beginPath();
      fg.moveTo(cx - 18, 256);
      fg.quadraticCurveTo(cx - 12, 130, cx, tipY);
      fg.quadraticCurveTo(cx + 12, 130, cx + 18, 256);
      fg.closePath();
      fg.fill();
    }
    // Bright Mach-diamond plasma rings near nozzle base
    for (const ry of [214, 162, 114]) {
      const rg = fg.createRadialGradient(64, ry, 2, 64, ry, 58);
      rg.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      rg.addColorStop(1, 'rgba(255, 255, 255, 0.00)');
      fg.fillStyle = rg;
      fg.fillRect(0, ry - 18, 128, 36);
    }
    this.flameTex = new THREE.CanvasTexture(fc);
    this.flameTex.colorSpace = THREE.SRGBColorSpace;
    this.flameTex.wrapS = THREE.RepeatWrapping;

    // 3-Layer Twin Exhaust Assembly (Outer Licking Sheath + Mid Plasma Jet + White-Hot Nozzle Core + Muzzle Bloom!)
    const flameGeo = new THREE.CylinderGeometry(0.025, 0.145, 1.18, 10, 1, true);
    flameGeo.rotateX(Math.PI / 2);
    flameGeo.translate(0, 0, 0.59);

    const coreGeo = new THREE.CylinderGeometry(0.015, 0.078, 0.72, 8, 1, true);
    coreGeo.rotateX(Math.PI / 2);
    coreGeo.translate(0, 0, 0.36);

    this.flameMat = new THREE.MeshBasicMaterial({
      map: this.flameTex,
      color: 0xff8a24,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.flameCoreMat = new THREE.MeshBasicMaterial({
      map: this.flameTex,
      color: 0xfffce6,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.muzzleMat = new THREE.SpriteMaterial({
      map: this.softTex,
      color: 0xffa638,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.flameGroup = new THREE.Group();
    this.flameGroup.rotation.order = 'YXZ';
    this.flamePipes = [];
    for (const sideX of [-0.42, 0.42]) {
      const pipeGrp = new THREE.Group();
      pipeGrp.position.set(sideX, 0.28, 1.98);
      const fOuter = new THREE.Mesh(flameGeo, this.flameMat);
      const fCore = new THREE.Mesh(coreGeo, this.flameCoreMat);
      const fFlash = new THREE.Sprite(this.muzzleMat);
      fFlash.position.set(0, 0, 0.08);
      fFlash.scale.set(0.58, 0.58, 1);
      pipeGrp.add(fOuter, fCore, fFlash);
      this.flameGroup.add(pipeGrp);
      this.flamePipes.push(pipeGrp);
    }
    this.flameGroup.visible = false;
    this.group.add(this.flameGroup);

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

    const rockGeo = new THREE.DodecahedronGeometry(0.095, 0);
    const rPos = rockGeo.attributes.position;
    for (let vi = 0; vi < rPos.count; vi++) {
      const vx = rPos.getX(vi), vy = rPos.getY(vi), vz = rPos.getZ(vi);
      const h = Math.sin(vx * 41.3 + vy * 27.9 + vz * 53.1);
      const jitter = 0.78 + (h * 0.5 + 0.5) * 0.44;
      rPos.setXYZ(vi, vx * jitter * 1.15, vy * jitter * 0.82, vz * jitter);
    }
    rockGeo.computeVertexNormals();

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockTex,
      roughness: 0.90,
      flatShading: true,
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

    // 48 Pooled Velocity-Aligned Glowing Spark Streaks (white-hot head -> golden-orange fiery tail!)
    const spc = document.createElement('canvas');
    spc.width = 64; spc.height = 128;
    const spg = spc.getContext('2d');
    const sgGrad = spg.createLinearGradient(0, 0, 0, 128);
    sgGrad.addColorStop(0.00, 'rgba(255, 255, 255, 1.00)');
    sgGrad.addColorStop(0.22, 'rgba(255, 240, 150, 0.98)');
    sgGrad.addColorStop(0.58, 'rgba(255, 140, 32, 0.85)');
    sgGrad.addColorStop(1.00, 'rgba(255, 68, 12, 0.00)');
    spg.fillStyle = sgGrad;
    spg.fillRect(0, 0, 64, 128);
    const sparkTex = new THREE.CanvasTexture(spc);
    sparkTex.colorSpace = THREE.SRGBColorSpace;

    // Crossed tapered diamond-streak geometry aligned along +Z (bright head at +Z, fading tail at -Z!)
    const sparkGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array([
      // Horizontal ribbon
      0, 0,  0.14,  -0.026, 0,  0.03,   0.026, 0,  0.03,
     -0.026, 0,  0.03,   0, 0, -0.34,   0.026, 0,  0.03,
      // Vertical ribbon (crossed so visible from every angle!)
      0, 0,  0.14,   0, -0.026,  0.03,   0,  0.026,  0.03,
      0, -0.026,  0.03,   0, 0, -0.34,   0,  0.026,  0.03,
    ]);
    const sUv = new Float32Array([
      0.5, 1.0,  0.0, 0.8,  1.0, 0.8,
      0.0, 0.8,  0.5, 0.0,  1.0, 0.8,
      0.5, 1.0,  0.0, 0.8,  1.0, 0.8,
      0.0, 0.8,  0.5, 0.0,  1.0, 0.8,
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
    // Subtle 4-point sunbeam sparkle cross
    mg.fillStyle = 'rgba(255, 252, 230, 0.55)';
    mg.fillRect(22, 62, 84, 4);
    mg.fillRect(62, 22, 4, 84);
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
      size: 0.24,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.motePoints = new THREE.Points(this.moteGeo, this.moteMat);
    this.motePoints.frustumCulled = false;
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
    const bL = new THREE.Sprite(brakeMat); bL.position.set(-0.62, 0.54, 1.98); bL.scale.set(1.02, 0.44, 1);
    const bR = new THREE.Sprite(brakeMat); bR.position.set(0.62, 0.54, 1.98); bR.scale.set(1.02, 0.44, 1);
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
  }

  _dustColorFor(stageId) {
    return stageId === 'canyon' ? 0xf2d5a7 : stageId === 'alpine' ? 0xcbd5e1 : 0xe4eaf2;
  }

  _skidColorFor(stageId) {
    return stageId === 'canyon' ? 0xffffff : stageId === 'alpine' ? 0x94a3b8 : 0x64748b;
  }

  setBiome(stageId) {
    this.stageId = stageId;
    const col = this._dustColorFor(stageId);
    for (let i = 0; i < POOL_SIZE; i++) {
      this.particles[i].sprite.material.color.setHex(col);
    }
    this.skidMat.color.setHex(this._skidColorFor(stageId));
    this.skidDummy.position.set(0, -500, 0);
    this.skidDummy.scale.set(0.001, 0.001, 0.001);
    this.skidDummy.updateMatrix();
    for (let i = 0; i < SKID_POOL; i++) {
      this.skidMesh.setMatrixAt(i, this.skidDummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  _spawn(x, y, z, vx, vy, vz, maxAge, startScale, endScale, baseOpacity, tintHex = null) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % POOL_SIZE;
    p.sprite.position.set(x, y, z);
    p.sprite.scale.setScalar(startScale);
    p.sprite.material.rotation = (Math.random() - 0.5) * 0.55;
    if (tintHex !== null) {
      p.sprite.material.color.setHex(tintHex);
    }
    p.sprite.visible = true;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.age = 0;
    p.maxAge = maxAge;
    p.startScale = startScale;
    p.endScale = endScale;
    p.baseOpacity = baseOpacity;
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
    rk.scale = (0.58 + Math.random() * 1.25) * scaleMult;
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

  spawnWakePetals(originPos, carVel, count = 4, isStraw = false) {
    if (!this._spawnConfetti) return;
    const pal = isStraw ? [0xf2c249, 0xd99b26, 0xe8b43c] : [0xfacc15, 0xfde047, 0x84cc16, 0xeab308];
    for (let i = 0; i < count; i++) {
      const vx = (carVel?.x || 0) * 0.25 + (Math.random() - 0.5) * (isStraw ? 7.5 : 4.8);
      const vy = (isStraw ? 3.6 : 2.5) + Math.random() * 2.8;
      const vz = (carVel?.z || 0) * 0.25 + (Math.random() - 0.5) * (isStraw ? 7.5 : 4.8);
      this._spawnConfetti(
        originPos.x + (Math.random() - 0.5) * 2.2,
        originPos.y + (isStraw ? 0.5 : 0.9) + Math.random() * 0.5,
        originPos.z + (Math.random() - 0.5) * 2.2,
        vx, vy, vz,
        pal[i % pal.length],
        originPos.y + 0.04
      );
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
    const power = THREE.MathUtils.clamp(impactSpeed / 5.5, 0.55, 1.65);
    const dustCount = Math.round(12 * power);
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
    const rockCount = Math.round(14 * power);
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
    // Cartoon chassis-scrape landing sparks!
    const sparkCount = Math.round(7 * power);
    for (let i = 0; i < sparkCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (5.0 + Math.random() * 5.0) * power;
      this._spawnSpark(
        pos.x + Math.cos(ang) * 0.7,
        pos.y + 0.14,
        pos.z + Math.sin(ang) * 0.7,
        Math.cos(ang) * spd,
        1.2 + Math.random() * 2.2,
        Math.sin(ang) * spd,
        ang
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

  update(dt, physics) {
    const clampedDt = Math.min(0.05, dt);
    this.moteTime += clampedDt;
    const sinY = Math.sin(physics.yaw);
    const cosY = Math.cos(physics.yaw);

    const maxSpin = physics.wheelSlipRatio
      ? Math.max(Math.abs(physics.wheelSlipRatio[0]), Math.abs(physics.wheelSlipRatio[2]))
      : 0;

    // 1. Volumetric Per-Wheel Gravel Roost & Tire Smoke (only when grounded!)
    const shouldEmit = !physics.isAirborne && (
      physics.isDrifting ||
      physics.isHandbraking ||
      physics.isBrakingHard ||
      physics.offRoad ||
      maxSpin > 0.25 ||
      (this.stageId === 'canyon' && physics.speedMs > 6.5)
    );

    if (shouldEmit) {
      const intense = physics.isDrifting || physics.isHandbraking || maxSpin > 0.42;
      const rate = intense ? 32 : (physics.isBrakingHard ? 24 : 16);
      this.emitAccum += clampedDt * rate;

      const backVx = -physics.velocity.x * 0.14;
      const backVz = -physics.velocity.z * 0.14;

      while (this.emitAccum >= 1) {
        this.emitAccum -= 1;
        // Spawn behind & slightly outside rear tires so dust NEVER swallows the car's trunk or taillights!
        for (let i = 2; i < 4; i++) {
          if (physics.wheelContact && !physics.wheelContact[i]) continue;
          const wl = WHEEL_LOCAL[i];
          const outX = wl.x * 1.14;
          const backZ = wl.z + 0.42;
          const rx = cosY * outX + sinY * backZ;
          const rz = -sinY * outX + cosY * backZ;
          const puffTint = physics.offRoad
            ? (Math.random() > 0.5 ? 0xd2d492 : 0xb8be78)
            : (intense ? (Math.random() > 0.45 ? 0xfff3d4 : 0xf4cf94) : 0xf6ddb0);
          const latKick = (i === 2 ? -1 : 1) * (intense ? 0.95 : 0.45);
          this._spawn(
            physics.position.x + rx + (Math.random() - 0.5) * 0.20,
            physics.position.y + 0.18,
            physics.position.z + rz + (Math.random() - 0.5) * 0.20,
            backVx + cosY * latKick + (Math.random() - 0.5) * 1.2,
            (intense ? 0.68 : 0.44) + Math.random() * 0.55,
            backVz - sinY * latKick + (Math.random() - 0.5) * 1.2,
            intense ? 0.78 : 0.52,
            0.38,
            intense ? 2.15 : 1.48,
            intense ? 0.66 : 0.46,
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

    // 3. Update volumetric billowing dust particle pool (ease-out expansion + soft fade-in/out + drag!)
    const drag = Math.max(0.0, 1.0 - 2.1 * clampedDt);
    for (let i = 0; i < POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.sprite.visible) continue;
      p.age += clampedDt;
      if (p.age >= p.maxAge) {
        p.sprite.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      p.vx *= drag;
      p.vz *= drag;
      p.vy *= Math.max(0.0, 1.0 - 1.1 * clampedDt);
      p.sprite.position.x += p.vx * clampedDt;
      p.sprite.position.y += p.vy * clampedDt;
      p.sprite.position.z += p.vz * clampedDt;
      // Smooth billowing ease-out expansion
      const easeOut = 1.0 - Math.pow(1.0 - t, 2.4);
      const sc = p.startScale + (p.endScale - p.startScale) * easeOut;
      p.sprite.scale.set(sc * 1.12, sc * 0.94, 1);
      // Keep sunlit top oriented upward with gentle billow roll
      p.sprite.material.rotation += p.rotSpeed * clampedDt;
      // Rapid soft fade-in (0..14%) then lingering organic dissipation
      const fadeIn = Math.min(1.0, t / 0.14);
      const fadeOut = Math.pow(1.0 - t, 1.65);
      p.sprite.material.opacity = p.baseOpacity * fadeIn * fadeOut;
    }

    // 3B. Spawn & simulate 3D flying gravel chunks behind rear tires!
    if (!physics.isAirborne && physics.speedMs > 5.5) {
      const rockRate = (physics.isDrifting || physics.isHandbraking || maxSpin > 0.35) ? 50 : 22;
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

    // 3C. Exhaust Sparks & Embers on Backfire / Nitro!
    const activeFlame = physics.isBoosting || physics.backfireTimer > 0;
    if (activeFlame) {
      this.sparkMat.color.setHex(physics.isBoosting ? 0x67e8f9 : 0xffb347);
      this.sparkAccum += clampedDt * (physics.isBoosting ? 55 : 42);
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
      const fade = cf.age > cf.maxAge * 0.8 ? Math.max(0.001, 1.0 - (cf.age - cf.maxAge * 0.8) / (cf.maxAge * 0.2)) : 1.0;
      this._dummy.position.set(cf.x, cf.y, cf.z);
      this._dummy.rotation.set(cf.rx, cf.ry, cf.rz);
      this._dummy.scale.set(cf.scale * fade, cf.scale * fade, 1.0);
      this._dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, this._dummy.matrix);
    }
    if (confettiDirty) this.confettiMesh.instanceMatrix.needsUpdate = true;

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
      this.brakeGlowMat.opacity = braking ? 0.96 : 0.30;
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

    // 4. 3-Layer Flickering Twin Exhaust Flames + Muzzle Bloom + Dynamic Real-Time Rear PointLight!
    if (activeFlame) {
      this.flameGroup.visible = true;
      const isNitro = physics.isBoosting;
      this.flameMat.color.setHex(isNitro ? 0x1ee6ff : 0xff7b1a);
      this.flameCoreMat.color.setHex(isNitro ? 0xe8fdff : 0xfffbe0);
      this.muzzleMat.color.setHex(isNitro ? 0x38bdf8 : 0xff9a2e);
      this.flameGroup.position.copy(physics.position);
      this.flameGroup.rotation.set(physics.chassisPitch, physics.yaw, physics.chassisRoll);
      const baseLen = isNitro ? 1.28 : 0.78;
      for (let pi = 0; pi < this.flamePipes.length; pi++) {
        const pipe = this.flamePipes[pi];
        const flick = 0.78 + 0.34 * Math.sin(this.moteTime * 48.0 + pi * 2.1) + Math.random() * 0.28;
        pipe.scale.set(0.92 + Math.random() * 0.18, 0.92 + Math.random() * 0.18, baseLen * flick);
        pipe.rotation.z = this.moteTime * (pi === 0 ? 14.0 : -14.0);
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
  }
}
