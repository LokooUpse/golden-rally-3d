/**
 * NEON RALLY 3D — CanyonCartoonPack.js
 * Complete stylized cartoon 3D asset library for the Red Rock Canyon stage (Packs 1–4, v2 High Detail):
 *   Pack 1 (Скалы и рельеф): Mesa Rock, Spire Rock, Natural Sandstone Arch, Boulder Cluster
 *   Pack 2 (Природа пустыни): Detailed Saguaro + Prickly Pear, Scrub + Agave + Barrel Cactus, Joshua Tree
 *   Pack 3 (Раллийная инфраструктура): Start/Finish Arch, Canyon Bridge, Turn Chevrons, 100m Sign,
 *                                      W-Beam Guardrail, Tire Barrier Wall, Service Tent, Spectator Zone
 *   Pack 4 (Атмосферные ориентиры): Water Tower + Spinning Windmill, Canyon Gas Station,
 *                                   Spectator Pickup 4x4 Camp, Telegraph Poles with Sagging Wires
 *   + Stylized Cartoon Desert Clouds
 *
 * All textures & materials are shared once across the stage for 60 FPS mobile performance.
 */
import * as THREE from 'three';

let _assets = null;

function makeTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = repeatX > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repeatY > 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function getAssets() {
  if (_assets) return _assets;

  const texMesaStrata = makeTex(512, 512, (g, w, h) => {
    const baseG = g.createLinearGradient(0, 0, 0, h);
    baseG.addColorStop(0.0, '#eb9f67');
    baseG.addColorStop(0.35, '#de8651');
    baseG.addColorStop(0.7, '#cf7140');
    baseG.addColorStop(1.0, '#c26336');
    g.fillStyle = baseG;
    g.fillRect(0, 0, w, h);
    const bands = [
      [24, 18, 'rgba(248, 188, 128, 0.24)'],
      [68, 22, 'rgba(176, 82, 44, 0.16)'],
      [118, 28, 'rgba(244, 178, 118, 0.20)'],
      [172, 20, 'rgba(162, 72, 38, 0.16)'],
      [218, 18, 'rgba(238, 166, 108, 0.18)'],
    ];
    bands.forEach(([y, bh, col]) => {
      g.fillStyle = col;
      g.fillRect(0, y, w, bh);
      g.fillStyle = 'rgba(110, 44, 22, 0.10)';
      g.fillRect(0, y + bh - 2, w, 2);
    });
  }, 2, 1);

  const texStartBanner = makeTex(512, 128, (g, w, h) => {
    g.fillStyle = '#1f1918'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d93829'; g.fillRect(0, 0, 68, h); g.fillRect(w - 68, 0, 68, h);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? '#fff6e8' : '#1f1918';
        g.fillRect(68 + c * 18, r * 32, 18, 32);
        g.fillRect(w - 68 - (c + 1) * 18, r * 32, 18, 32);
      }
    }
    g.fillStyle = '#f5b942'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9);
    g.fillStyle = '#fff8ec';
    g.font = '900 28px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('RED CANYON RALLY', w / 2, h * 0.42);
    g.fillStyle = '#f5b942';
    g.font = '800 19px system-ui, sans-serif';
    g.fillText('SS-01  ·  GROUP B  ·  START', w / 2, h * 0.76);
  });

  const texLedClock = makeTex(256, 96, (g, w, h) => {
    g.fillStyle = '#171414'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#47413f'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#ff6b2b';
    g.font = '900 42px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SS-01', w / 2, h * 0.54);
  });

  const texFeatherFlag = makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#d93829'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f5be36';
    g.beginPath(); g.moveTo(0, 48); g.lineTo(w, 22); g.lineTo(w, 72); g.lineTo(0, 98); g.closePath(); g.fill();
    g.fillStyle = '#fff3e0';
    g.beginPath(); g.moveTo(0, 108); g.lineTo(w, 82); g.lineTo(w, 106); g.lineTo(0, 132); g.closePath(); g.fill();
    g.fillStyle = '#1f1918';
    for (let i = 0; i < 4; i++) g.fillRect(i * 32, h - 42, 16, 20);
    for (let i = 0; i < 4; i++) g.fillRect(i * 32 + 16, h - 22, 16, 20);
    g.save(); g.translate(w * 0.5, h * 0.62); g.rotate(-Math.PI / 2);
    g.fillStyle = '#fff8ec'; g.font = '900 22px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('GROUP B', 0, 0); g.restore();
  });

  const texChecker = makeTex(256, 64, (g, w, h) => {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 8; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? '#fff5e4' : '#231c1a';
        g.fillRect(c * 32, r * 32, 32, 32);
      }
    }
  }, 3, 1);

  const texBridgeSign = makeTex(256, 96, (g, w, h) => {
    g.fillStyle = '#f5c23b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#201815'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#201815';
    g.font = '900 24px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('УЗКИЙ МОСТ', w / 2, h * 0.36);
    g.fillStyle = '#b5281c';
    g.font = '900 22px system-ui, sans-serif';
    g.fillText('MAX 3.5T  ·  ◄ ►', w / 2, h * 0.72);
  });

  const texChevronRight = makeTex(256, 128, (g, w, h) => {
    g.fillStyle = '#f5c23b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#201815';
    for (let i = -1; i < 3; i++) {
      const x = i * 92 + 30;
      g.beginPath();
      g.moveTo(x, 10); g.lineTo(x + 42, 10); g.lineTo(x + 80, h / 2);
      g.lineTo(x + 42, h - 10); g.lineTo(x, h - 10); g.lineTo(x + 38, h / 2);
      g.closePath(); g.fill();
    }
    g.strokeStyle = '#201815'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  });

  const texChevronLeft = makeTex(256, 128, (g, w, h) => {
    g.fillStyle = '#f5c23b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#201815';
    for (let i = -1; i < 3; i++) {
      const x = i * 92 + 78;
      g.beginPath();
      g.moveTo(x, 10); g.lineTo(x - 42, 10); g.lineTo(x - 80, h / 2);
      g.lineTo(x - 42, h - 10); g.lineTo(x, h - 10); g.lineTo(x - 38, h / 2);
      g.closePath(); g.fill();
    }
    g.strokeStyle = '#201815'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  });

  const texDist100 = makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#fff5e4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d93829';
    g.fillRect(0, 14, w, 26); g.fillRect(0, 54, w, 26); g.fillRect(0, 94, w, 26);
    g.fillStyle = '#1f1918';
    g.font = '900 44px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('100', w / 2, 178);
    g.font = '800 21px system-ui, sans-serif';
    g.fillText('МЕТРОВ', w / 2, 224);
    g.strokeStyle = '#201815'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  });

  const texWarnTri = makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f5c23b'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d93829'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
    g.fillStyle = '#1f1918'; g.font = '900 76px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', w / 2, h * 0.54);
  });

  const texDangerSign = makeTex(256, 128, (g, w, h) => {
    g.fillStyle = '#f5be36'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d93829'; g.fillRect(0, 0, w, 36);
    g.fillStyle = '#fff8ec'; g.font = '900 22px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ОПАСНАЯ ЗОНА', w / 2, 19);
    g.fillStyle = '#201815'; g.font = '900 24px system-ui, sans-serif'; g.fillText('НЕ ЗАХОДИТЬ', w / 2, 76);
    g.strokeStyle = '#201815'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  });

  const texTentValance = makeTex(512, 64, (g, w, h) => {
    g.fillStyle = '#d93829'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f5be36'; g.fillRect(0, h - 9, w, 9);
    g.fillStyle = '#fff8ec'; g.font = '900 26px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TURBO RALLY TEAM  ·  SERVICE', w / 2, h * 0.45);
  });

  const texPitBoard = makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#1c1918'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f5be36'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#f5be36'; g.font = '900 32px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P1', w / 2, 34);
    g.fillStyle = '#34c759'; g.font = '900 26px monospace'; g.fillText('-0.4s', w / 2, 74);
  });

  const texHazard = makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#f5be36'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#231a16';
    for (let i = -2; i < 6; i++) {
      g.beginPath();
      g.moveTo(i * 42, 0); g.lineTo(i * 42 + 22, 0);
      g.lineTo(i * 42 - 38, h); g.lineTo(i * 42 - 60, h);
      g.closePath(); g.fill();
    }
  });

  const texWood = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9c663c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? '#8c5933' : '#ab7346';
      g.fillRect(0, i * 32, w, 30);
      g.fillStyle = '#57331a'; g.fillRect(0, i * 32 + 30, w, 2);
    }
  });

  const texWoodStaves = makeTex(512, 256, (g, w, h) => {
    g.fillStyle = '#9c663c'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 3 === 0 ? '#8a5630' : (i % 2 === 0 ? '#a87044' : '#945f37');
      g.fillRect(i * 32, 0, 30, h);
      g.fillStyle = '#4e2c15'; g.fillRect(i * 32 + 30, 0, 2, h);
    }
    g.fillStyle = 'rgba(255, 243, 224, 0.90)'; g.font = '900 32px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CANYON RANCH', w * 0.5, h * 0.42);
    g.fillStyle = 'rgba(245, 190, 54, 0.92)'; g.font = '800 20px system-ui, sans-serif';
    g.fillText('EST. 1968  ·  WATER', w * 0.5, h * 0.62);
  });

  const texGasSign = makeTex(512, 128, (g, w, h) => {
    g.fillStyle = '#1f4e5f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d93829'; g.fillRect(0, 0, w, 16); g.fillRect(0, h - 16, w, 16);
    g.strokeStyle = '#f5be36'; g.lineWidth = 6; g.strokeRect(10, 20, w - 20, h - 40);
    g.fillStyle = '#fff6e4'; g.font = '900 42px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★ CANYON GAS ★', w / 2, h * 0.45);
    g.fillStyle = '#f5be36'; g.font = '800 18px system-ui, sans-serif';
    g.fillText('FUEL  ·  TIRES  ·  GARAGE', w / 2, h * 0.77);
  });

  const texPylonSign = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#fff3de'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d93829'; g.fillRect(0, 0, w, 64);
    g.fillStyle = '#fff8ec'; g.font = '900 38px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GAS', w / 2, 34);
    g.fillStyle = '#1f1918'; g.font = '900 54px monospace'; g.fillText('$1.89', w / 2, 128);
    g.fillStyle = '#1f4e5f'; g.fillRect(18, 180, w - 36, 54);
    g.fillStyle = '#f5be36'; g.font = '900 30px system-ui, sans-serif'; g.fillText('OPEN 24H', w / 2, 208);
    g.strokeStyle = '#231a16'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
  });

  const texStucco = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#edd8b9'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#276b78'; g.fillRect(0, 38, w, 18);
    g.fillStyle = '#d93829'; g.fillRect(0, 56, w, 10);
    g.fillStyle = '#b5744a'; g.fillRect(0, h - 38, w, 38);
  });

  const texGarageDoor = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#d8cbb8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 === 0 ? '#cfc0ab' : '#dfd2bf';
      g.fillRect(8, i * 42 + 4, w - 16, 36);
      g.strokeStyle = '#6b5c4d'; g.lineWidth = 3; g.strokeRect(8, i * 42 + 4, w - 16, 36);
    }
    for (let c = 0; c < 3; c++) { g.fillStyle = '#384b59'; g.fillRect(22 + c * 76, 52, 60, 24); }
  });

  const texPumpDial = makeTex(128, 128, (g, w, h) => {
    g.fillStyle = '#fff5e4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#201815'; g.fillRect(14, 22, w - 28, 34);
    g.fillStyle = '#f5be36'; g.font = '900 22px monospace';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('042.5', w / 2, 40);
    g.fillStyle = '#d93829'; g.font = '900 18px system-ui, sans-serif'; g.fillText('SUPER 98', w / 2, 92);
  });

  const texSoda = makeTex(128, 256, (g, w, h) => {
    g.fillStyle = '#d93829'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3de'; g.fillRect(12, 14, w - 24, 98);
    g.fillStyle = '#d93829'; g.font = '900 22px system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('COLD', w / 2, 46); g.fillText('SODA', w / 2, 78);
    g.fillStyle = '#231a16'; g.fillRect(18, 134, 52, 44);
  });

  const texCorrugated = makeTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 2 === 0 ? '#78412e' : '#9c5a42';
      g.fillRect(i * 16, 0, 16, h);
    }
  });

  const texStone = makeTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b5a898'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 6; r++) {
      const y = r * 42, off = (r % 2) * 32;
      for (let c = -1; c < 5; c++) {
        g.fillStyle = (r + c) % 2 === 0 ? '#bdb0a0' : '#a69888';
        g.fillRect(c * 64 + off + 2, y + 2, 60, 38);
      }
    }
  });

  const texTape = makeTex(256, 64, (g, w, h) => {
    g.fillStyle = '#fff5e4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0352b';
    for (let i = 0; i < 4; i++) g.fillRect(i * 64, 0, 32, h);
  }, 3, 1);

  const texTentRoof = makeTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? '#d93829' : '#fff3e0';
      g.fillRect(i * 32, 0, 32, h);
    }
  });

  const texAwningStripe = makeTex(256, 256, (g, w, h) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = i % 2 === 0 ? '#eb6a23' : '#fff3e0';
      g.fillRect(i * 32, 0, 32, h);
    }
  });

  const MAT = {
    // Pack 1 Rocks
    mesaStrata: new THREE.MeshStandardMaterial({ map: texMesaStrata, roughness: 0.90, flatShading: true }),
    rockTerracotta: new THREE.MeshStandardMaterial({ color: '#d97b48', roughness: 0.90, flatShading: true }),
    rockOchre: new THREE.MeshStandardMaterial({ color: '#eb9a60', roughness: 0.92, flatShading: true }),
    rockDeep: new THREE.MeshStandardMaterial({ color: '#b85c34', roughness: 0.92, flatShading: true }),
    sandSkirt: new THREE.MeshStandardMaterial({ color: '#e09158', roughness: 0.96, flatShading: true }),
    // Pack 2 Nature
    cactusGreen: new THREE.MeshStandardMaterial({ color: '#4d8a47', roughness: 0.78, flatShading: true }),
    cactusLight: new THREE.MeshStandardMaterial({ color: '#6ba353', roughness: 0.76, flatShading: true }),
    sageGreen: new THREE.MeshStandardMaterial({ color: '#7a9458', roughness: 0.88, flatShading: true }),
    agaveTeal: new THREE.MeshStandardMaterial({ color: '#4d8272', roughness: 0.80, flatShading: true }),
    dryGrass: new THREE.MeshStandardMaterial({ color: '#c99748', roughness: 0.94, flatShading: true }),
    joshuaBark: new THREE.MeshStandardMaterial({ color: '#755339', roughness: 0.95, flatShading: true }),
    blossomCream: new THREE.MeshStandardMaterial({ color: '#fff3c4', roughness: 0.65, flatShading: true }),
    flowerMagenta: new THREE.MeshStandardMaterial({ color: '#e04877', roughness: 0.60, flatShading: true }),
    // Pack 3 & 4 Structures & Props
    steelDark: new THREE.MeshStandardMaterial({ color: '#383230', roughness: 0.62, metalness: 0.38, flatShading: true }),
    steelLight: new THREE.MeshStandardMaterial({ color: '#b8c0c7', roughness: 0.48, metalness: 0.50, flatShading: true }),
    chrome: new THREE.MeshStandardMaterial({ color: '#e2e9ef', roughness: 0.25, metalness: 0.72, flatShading: true }),
    rustSteel: new THREE.MeshStandardMaterial({ color: '#7d4532', roughness: 0.80, metalness: 0.24, flatShading: true }),
    corrugated: new THREE.MeshStandardMaterial({ map: texCorrugated, roughness: 0.78, metalness: 0.22, flatShading: true }),
    concrete: new THREE.MeshStandardMaterial({ color: '#b5aa9c', roughness: 0.92, flatShading: true }),
    stone: new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.92, flatShading: true }),
    stucco: new THREE.MeshStandardMaterial({ map: texStucco, roughness: 0.90, flatShading: true }),
    wood: new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.88, flatShading: true }),
    woodStaves: new THREE.MeshStandardMaterial({ map: texWoodStaves, roughness: 0.88, flatShading: true }),
    woodDark: new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.92, flatShading: true }),
    woodWorn: new THREE.MeshStandardMaterial({ color: '#5c3b24', roughness: 0.95, flatShading: true }),
    woodPole: new THREE.MeshStandardMaterial({ color: '#785134', roughness: 0.94, flatShading: true }),
    straw: new THREE.MeshStandardMaterial({ color: '#d9aa4e', roughness: 0.95, flatShading: true }),
    redRally: new THREE.MeshStandardMaterial({ color: '#d93829', roughness: 0.52, flatShading: true }),
    tealVintage: new THREE.MeshStandardMaterial({ color: '#276b78', roughness: 0.52, flatShading: true }),
    pickupBlue: new THREE.MeshStandardMaterial({ color: '#2f6ea6', roughness: 0.46, metalness: 0.14, flatShading: true }),
    pickupCream: new THREE.MeshStandardMaterial({ color: '#f7ebd4', roughness: 0.52, flatShading: true }),
    whiteRally: new THREE.MeshStandardMaterial({ color: '#fff3e0', roughness: 0.62, flatShading: true }),
    yellowRally: new THREE.MeshStandardMaterial({ color: '#f5be36', roughness: 0.52, flatShading: true }),
    hiVisYellow: new THREE.MeshStandardMaterial({ color: '#d9f229', emissive: '#6a7a08', emissiveIntensity: 0.2, roughness: 0.55, flatShading: true }),
    blueRally: new THREE.MeshStandardMaterial({ color: '#2b6cb0', roughness: 0.58, flatShading: true }),
    denim: new THREE.MeshStandardMaterial({ color: '#334e6b', roughness: 0.85, flatShading: true }),
    greenRally: new THREE.MeshStandardMaterial({ color: '#3b8c52', roughness: 0.62, flatShading: true }),
    orangeCone: new THREE.MeshStandardMaterial({ color: '#f26419', roughness: 0.50, flatShading: true }),
    awningStripe: new THREE.MeshStandardMaterial({ map: texAwningStripe, roughness: 0.76, side: THREE.DoubleSide }),
    glass: new THREE.MeshStandardMaterial({ color: '#395568', roughness: 0.22, metalness: 0.52, flatShading: true }),
    insulator: new THREE.MeshStandardMaterial({ color: '#66c2cc', roughness: 0.28, flatShading: true }),
    waterPool: new THREE.MeshStandardMaterial({ color: '#4da6b8', roughness: 0.20, metalness: 0.22 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#282323', roughness: 0.88, flatShading: true }),
    skin: new THREE.MeshStandardMaterial({ color: '#f2be91', roughness: 0.72, flatShading: true }),
    lampGlow: new THREE.MeshStandardMaterial({ color: '#fff4c2', emissive: '#ffdf85', emissiveIntensity: 0.75 }),
    ledRed: new THREE.MeshStandardMaterial({ color: '#ff3b30', emissive: '#ff2d20', emissiveIntensity: 0.90 }),
    ledAmber: new THREE.MeshStandardMaterial({ color: '#ff9f1a', emissive: '#ff8c00', emissiveIntensity: 0.85 }),
    ledGreen: new THREE.MeshStandardMaterial({ color: '#34c759', emissive: '#28bd4c', emissiveIntensity: 0.90 }),
    neonRed: new THREE.MeshStandardMaterial({ color: '#ff4b3a', emissive: '#ff3824', emissiveIntensity: 0.85 }),
    startBanner: new THREE.MeshStandardMaterial({ map: texStartBanner, roughness: 0.60 }),
    ledClock: new THREE.MeshStandardMaterial({ map: texLedClock, emissive: '#ff6b2b', emissiveIntensity: 0.25 }),
    featherFlag: new THREE.MeshStandardMaterial({ map: texFeatherFlag, roughness: 0.70, side: THREE.DoubleSide }),
    checker: new THREE.MeshStandardMaterial({ map: texChecker, roughness: 0.85 }),
    bridgeSign: new THREE.MeshStandardMaterial({ map: texBridgeSign, roughness: 0.60 }),
    chevronRight: new THREE.MeshStandardMaterial({ map: texChevronRight, roughness: 0.58 }),
    chevronLeft: new THREE.MeshStandardMaterial({ map: texChevronLeft, roughness: 0.58 }),
    dist100: new THREE.MeshStandardMaterial({ map: texDist100, roughness: 0.62 }),
    warnTri: new THREE.MeshStandardMaterial({ map: texWarnTri, roughness: 0.60 }),
    dangerSign: new THREE.MeshStandardMaterial({ map: texDangerSign, roughness: 0.65 }),
    tentValance: new THREE.MeshStandardMaterial({ map: texTentValance, roughness: 0.72 }),
    pitBoard: new THREE.MeshStandardMaterial({ map: texPitBoard, roughness: 0.55 }),
    hazard: new THREE.MeshStandardMaterial({ map: texHazard, roughness: 0.65 }),
    tape: new THREE.MeshStandardMaterial({ map: texTape, roughness: 0.70, side: THREE.DoubleSide }),
    tentRoof: new THREE.MeshStandardMaterial({ map: texTentRoof, roughness: 0.76, side: THREE.DoubleSide }),
    gasSign: new THREE.MeshStandardMaterial({ map: texGasSign, roughness: 0.55 }),
    pylonSign: new THREE.MeshStandardMaterial({ map: texPylonSign, roughness: 0.55 }),
    garageDoor: new THREE.MeshStandardMaterial({ map: texGarageDoor, roughness: 0.75 }),
    pumpDial: new THREE.MeshStandardMaterial({ map: texPumpDial, roughness: 0.50 }),
    soda: new THREE.MeshStandardMaterial({ map: texSoda, roughness: 0.50 }),
    cloud: new THREE.MeshStandardMaterial({ color: '#fff5e6', roughness: 0.95, flatShading: true }),
    outlineLine: new THREE.LineBasicMaterial({ color: '#261009', transparent: true, opacity: 0.72 }),
  };

  _assets = { MAT, spinRotors: [], flutterFlags: [] };
  return _assets;
}

export function resetCanyonCartoonAnimations() {
  const a = getAssets();
  a.spinRotors.length = 0;
  a.flutterFlags.length = 0;
}

export function updateCanyonCartoonAnimations(timeSec) {
  const a = getAssets();
  for (let i = 0; i < a.spinRotors.length; i++) {
    a.spinRotors[i].rotation.z = -timeSec * 1.45;
  }
  for (let i = 0; i < a.flutterFlags.length; i++) {
    const fl = a.flutterFlags[i];
    fl.mesh.rotation.y = Math.sin(timeSec * 4.2 + fl.phase) * 0.16;
  }
  a.MAT.ledAmber.emissiveIntensity = 0.45 + (0.5 + Math.sin(timeSec * 6.5) * 0.5) * 0.85;
  a.MAT.neonRed.emissiveIntensity = 0.65 + Math.sin(timeSec * 4.0) * 0.30;
}

function fin(mesh, withOutline = false, thresholdDeg = 26) {
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}

function makeStrut(p1, p2, radius, mat, segs = 6) {
  const dir = new THREE.Vector3().subVectors(p2, p1);
  const mesh = fin(new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, dir.length(), segs), mat), false);
  mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return mesh;
}

function jitterGeo(geo, amp, seed) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 1.7 + y * 2.3 + seed) * Math.cos(z * 1.9 - seed * 0.7);
    pos.setXYZ(i, x + n * amp, y + n * amp * 0.35, z + n * amp);
  }
  geo.computeVertexNormals();
  return geo;
}

// =============================================================================
// PACK 1: СКАЛЫ И РЕЛЬЕФ (Mesa, Spire, Natural Arch, Boulder Cluster)
// =============================================================================
export function buildMesaRock(scale = 1.0, seed = 1) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const base = fin(new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(8.5, 13.5, 5.5, 9), 0.7, seed), MAT.sandSkirt), false);
  base.position.y = 2.75; g.add(base);
  const mid = fin(new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(6.8, 8.6, 9.5, 9), 0.55, seed + 3), MAT.mesaStrata), true, 26);
  mid.position.y = 10.0; g.add(mid);
  const cap = fin(new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(7.2, 6.9, 3.2, 9), 0.35, seed + 7), MAT.rockOchre), true, 26);
  cap.position.y = 16.2; g.add(cap);
  g.scale.setScalar(scale);
  return g;
}

export function buildSpireRock(scale = 1.0, seed = 2) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const skirt = fin(new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(3.2, 6.2, 3.8, 7), 0.5, seed), MAT.sandSkirt), false);
  skirt.position.y = 1.9; g.add(skirt);
  const shaft = fin(new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(1.7, 3.4, 10.5, 7), 0.38, seed + 4), MAT.mesaStrata), true, 24);
  shaft.position.y = 8.8; g.add(shaft);
  const crown = fin(new THREE.Mesh(jitterGeo(new THREE.DodecahedronGeometry(2.1, 0), 0.25, seed + 9), MAT.rockOchre), true, 24);
  crown.scale.set(0.95, 1.45, 0.95); crown.position.y = 15.2; g.add(crown);
  g.scale.setScalar(scale);
  return g;
}

export function buildNaturalArch(span = 16.5, height = 10.2) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const hw = span * 0.5;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-hw - 1.5, -1.0, 0),
    new THREE.Vector3(-hw * 0.86, height * 0.62, 0.3),
    new THREE.Vector3(-hw * 0.36, height * 0.98, -0.2),
    new THREE.Vector3(hw * 0.36, height * 0.98, 0.2),
    new THREE.Vector3(hw * 0.86, height * 0.62, -0.3),
    new THREE.Vector3(hw + 1.5, -1.0, 0),
  ]);
  const archGeo = jitterGeo(new THREE.TubeGeometry(curve, 22, 2.25, 7, false), 0.32, 17);
  const archMesh = fin(new THREE.Mesh(archGeo, MAT.mesaStrata), true, 24);
  archMesh.castShadow = true;
  g.add(archMesh);
  [-1, 1].forEach((side) => {
    const buttress = fin(new THREE.Mesh(jitterGeo(new THREE.CylinderGeometry(2.8, 5.2, 5.2, 7), 0.45, side * 9), MAT.rockTerracotta), true, 26);
    buttress.position.set(side * (hw + 1.2), 2.0, 0); g.add(buttress);
  });
  return g;
}

export function buildBoulderCluster(scale = 1.0, seed = 5) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const specs = [
    [0, 0.85, 0, 1.35, MAT.rockTerracotta],
    [1.3, 0.55, 0.6, 0.88, MAT.rockOchre],
    [-1.1, 0.45, 0.7, 0.72, MAT.rockDeep],
  ];
  specs.forEach(([x, y, z, r, mat], i) => {
    const b = fin(new THREE.Mesh(jitterGeo(new THREE.DodecahedronGeometry(r, 0), 0.14, seed + i * 3), mat), true, 26);
    b.scale.set(1.2, 0.82, 1.05); b.position.set(x, y, z); g.add(b);
  });
  g.scale.setScalar(scale);
  return g;
}

// =============================================================================
// PACK 2 v2: ПРИРОДА ПУСТЫНИ (Saguaro, Scrub+Agave, Joshua Tree)
// =============================================================================
export function buildSaguaroCactus(scale = 1.0) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const trunk = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.4, 10), MAT.cactusGreen), true, 28);
  trunk.position.y = 2.2; g.add(trunk);
  const cap = fin(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), MAT.cactusLight), false);
  cap.position.y = 4.4; g.add(cap);
  // 2 curved saguaro arms
  [[-1, 2.0, 1.55], [1, 2.65, 1.25]].forEach(([side, ay, ah]) => {
    const elbow = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.22, 0.75, 8), MAT.cactusGreen), false);
    elbow.rotation.z = Math.PI / 2; elbow.position.set(side * 0.55, ay, 0); g.add(elbow);
    const arm = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.21, ah, 8), MAT.cactusGreen), true, 28);
    arm.position.set(side * 0.90, ay + ah * 0.5, 0); g.add(arm);
    const aCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 7, 5), MAT.cactusLight);
    aCap.position.set(side * 0.90, ay + ah, 0); g.add(aCap);
    // Blossom crown
    const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.12, 0), MAT.blossomCream);
    fl.position.set(side * 0.90, ay + ah + 0.16, 0); g.add(fl);
  });
  // Prickly pear pad at base with magenta fruit
  const pad = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.12, 8), MAT.cactusLight), false);
  pad.rotation.x = Math.PI / 2; pad.position.set(0.65, 0.38, 0.48); g.add(pad);
  const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), MAT.flowerMagenta);
  fruit.position.set(0.65, 0.74, 0.48); g.add(fruit);
  g.scale.setScalar(scale);
  return g;
}

export function buildDesertScrubCluster(scale = 1.0) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  // Flowering Agave rosette
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const leaf = fin(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 4), MAT.agaveTeal), false);
    leaf.position.set(Math.cos(ang) * 0.35, 0.34, Math.sin(ang) * 0.35);
    leaf.rotation.z = -Math.cos(ang) * 0.78;
    leaf.rotation.x = Math.sin(ang) * 0.78;
    g.add(leaf);
  }
  // Sagebrush puffs
  [[-0.95, 0.36, 0.4, 0.52], [-0.55, 0.48, -0.35, 0.42], [0.85, 0.30, 0.5, 0.44]].forEach(([x, y, z, r]) => {
    const puff = fin(new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), MAT.sageGreen), false);
    puff.scale.set(1.25, 0.78, 1.15); puff.position.set(x, y, z); g.add(puff);
  });
  // Golden barrel cactus
  const barrel = fin(new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), MAT.cactusLight), false);
  barrel.position.set(0.72, 0.30, -0.45); g.add(barrel);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 6), MAT.yellowRally);
  crown.position.set(0.72, 0.62, -0.45); g.add(crown);
  g.scale.setScalar(scale);
  return g;
}

export function buildJoshuaTree(scale = 1.0) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const trunk = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.32, 3.0, 7), MAT.joshuaBark), true, 28);
  trunk.position.y = 1.5; g.add(trunk);
  const branches = [
    [0, 2.8, 0, -0.95, 4.35, 0.45],
    [0, 2.6, 0, 1.05, 4.10, -0.35],
    [0, 2.9, 0, 0.25, 4.65, 0.85],
  ];
  branches.forEach(([x1, y1, z1, x2, y2, z2]) => {
    g.add(makeStrut(new THREE.Vector3(x1, y1, z1), new THREE.Vector3(x2, y2, z2), 0.13, MAT.joshuaBark, 6));
    const rosette = fin(new THREE.Mesh(new THREE.DodecahedronGeometry(0.56, 0), MAT.cactusLight), false);
    rosette.position.set(x2, y2 + 0.22, z2); g.add(rosette);
    const bloom = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), MAT.blossomCream);
    bloom.position.set(x2, y2 + 0.78, z2); g.add(bloom);
  });
  g.scale.setScalar(scale);
  return g;
}

// =============================================================================
// PACK 3 v2: РАЛЛИЙНАЯ ИНФРАСТРУКТУРА (Arch, Bridge, Signs, Barriers, Tent, Fans)
// =============================================================================
export function buildStartFinishArch(span = 11.8) {
  const { MAT, flutterFlags } = getAssets();
  const g = new THREE.Group();
  const halfSpan = span * 0.5;
  const archH = 5.75;

  const strip = fin(new THREE.Mesh(new THREE.BoxGeometry(span * 0.86, 0.04, 1.2), MAT.checker), false);
  strip.position.set(0, 0.04, 0); g.add(strip);

  [-1, 1].forEach((side) => {
    const x = side * halfSpan;
    const plinth = fin(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.45, 1.7), MAT.concrete), true);
    plinth.position.set(x, 0.22, 0); g.add(plinth);
    const haz = fin(new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.72, 1.34), MAT.hazard), true);
    haz.position.set(x, 0.80, 0); g.add(haz);
    const off = 0.38;
    [[-off,-off],[off,-off],[-off,off],[off,off]].forEach(([lx, lz]) => {
      const leg = fin(new THREE.Mesh(new THREE.BoxGeometry(0.13, archH, 0.13), MAT.steelDark), false);
      leg.position.set(x + lx, 1.2 + archH * 0.5, lz); g.add(leg);
    });
    for (let b = 0; b < 4; b++) {
      const y = 1.45 + b * 1.28, y2 = y + 1.28;
      g.add(makeStrut(new THREE.Vector3(x - off, y, off), new THREE.Vector3(x + off, y2, off), 0.032, MAT.steelLight));
      g.add(makeStrut(new THREE.Vector3(x + off, y, off), new THREE.Vector3(x - off, y2, off), 0.032, MAT.steelLight));
      g.add(makeStrut(new THREE.Vector3(x - off, y, -off), new THREE.Vector3(x + off, y2, -off), 0.032, MAT.steelLight));
    }
    g.add(makeStrut(new THREE.Vector3(x - side * 0.4, archH - 1.3, 0), new THREE.Vector3(x - side * 1.9, archH + 0.15, 0), 0.07, MAT.redRally));
    // Feather flag
    const pole = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 6.2, 6), MAT.steelLight), false);
    pole.position.set(x + side * 1.25, 3.1, 0); g.add(pole);
    const sail = fin(new THREE.Mesh(new THREE.BoxGeometry(0.88, 3.2, 0.05), MAT.featherFlag), true);
    sail.position.set(x + side * 1.72, 4.4, 0); g.add(sail);
    /* anim */ sail.userData.noMerge = true; flutterFlags.push({ mesh: sail, phase: side * 1.4 });
  });

  const bannerW = span + 1.5;
  const banner = fin(new THREE.Mesh(new THREE.BoxGeometry(bannerW, 1.52, 0.72), [
    MAT.redRally, MAT.redRally, MAT.steelDark, MAT.steelDark, MAT.startBanner, MAT.startBanner
  ]), true);
  banner.position.set(0, archH + 0.98, 0); g.add(banner);

  const lightBox = fin(new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.62, 0.42), MAT.steelDark), true);
  lightBox.position.set(-0.9, archH - 0.22, 0); g.add(lightBox);
  for (let i = 0; i < 5; i++) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.46, 8), i === 4 ? MAT.ledGreen : MAT.ledRed);
    lamp.rotation.x = Math.PI / 2; lamp.position.set(-2.05 + i * 0.58, archH - 0.22, 0); g.add(lamp);
  }
  const clock = fin(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.62, 0.38), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.ledClock, MAT.ledClock
  ]), true);
  clock.position.set(1.95, archH - 0.22, 0); g.add(clock);

  [-4.2, -1.5, 1.5, 4.2].forEach((lx) => {
    const head = fin(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.30), MAT.steelDark), false);
    head.position.set(lx, archH + 2.05, 0.65); head.rotation.x = 0.45; g.add(head);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.20, 0.06), MAT.lampGlow);
    lens.position.set(lx, archH + 1.99, 0.78); lens.rotation.x = 0.45; g.add(lens);
  });

  return g;
}

export function buildCanyonBridge(bridgeLen = 18.0, bridgeW = 9.4) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const trussH = 2.65;

  // Timber deck overlay slightly above road surface (z-fighting free)
  const deck = fin(new THREE.Mesh(new THREE.BoxGeometry(bridgeW, 0.14, bridgeLen), MAT.wood), false);
  deck.position.set(0, 0.02, 0); g.add(deck);
  [-1.6, 1.6].forEach((rx) => {
    const runner = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, bridgeLen - 0.5), MAT.woodWorn);
    runner.position.set(rx, 0.10, 0); g.add(runner);
  });

  [-1, 1].forEach((side) => {
    const sx = side * (bridgeW * 0.5 + 0.15);
    const curb = fin(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, bridgeLen), MAT.woodDark), true);
    curb.position.set(side * (bridgeW * 0.5 - 0.15), 0.22, 0); g.add(curb);

    const innerLen = bridgeLen - 3.2;
    const topChord = fin(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, innerLen), MAT.rustSteel), true);
    topChord.position.set(sx, trussH, 0); g.add(topChord);
    const midRail = fin(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, bridgeLen - 0.4), MAT.steelDark), false);
    midRail.position.set(sx, 1.15, 0); g.add(midRail);

    [-1, 1].forEach((end) => {
      g.add(makeStrut(new THREE.Vector3(sx, 0.15, end * (bridgeLen * 0.5 - 0.2)), new THREE.Vector3(sx, trussH, end * (innerLen * 0.5)), 0.13, MAT.rustSteel));
      const hp = fin(new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.6, 0.38), MAT.hazard), true);
      hp.position.set(sx, 0.80, end * (bridgeLen * 0.5 - 0.1)); g.add(hp);
      const capLed = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), MAT.ledAmber);
      capLed.position.set(sx, 1.68, end * (bridgeLen * 0.5 - 0.1)); g.add(capLed);
    });

    const segs = 4;
    const segLen = innerLen / segs;
    for (let i = 0; i <= segs; i++) {
      const pz = -innerLen * 0.5 + i * segLen;
      const vPost = fin(new THREE.Mesh(new THREE.BoxGeometry(0.24, trussH, 0.24), MAT.rustSteel), true);
      vPost.position.set(sx, trussH * 0.5, pz); g.add(vPost);
      if (i < segs) {
        g.add(makeStrut(new THREE.Vector3(sx, 0.2, pz), new THREE.Vector3(sx, trussH - 0.1, pz + segLen), 0.065, MAT.rustSteel));
        g.add(makeStrut(new THREE.Vector3(sx, trussH - 0.1, pz), new THREE.Vector3(sx, 0.2, pz + segLen), 0.065, MAT.rustSteel));
      }
    }
  });

  // Overhead portal tie-bars + "УЗКИЙ МОСТ" clearance sign
  const portalZ = (bridgeLen - 3.2) * 0.5;
  [-portalZ, 0, portalZ].forEach((tz, idx) => {
    const tie = fin(new THREE.Mesh(new THREE.BoxGeometry(bridgeW + 0.7, 0.24, 0.24), MAT.rustSteel), true);
    tie.position.set(0, trussH + 0.12, tz); g.add(tie);
    if (idx === 0 || idx === 2) {
      const bSign = fin(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.86, 0.10), [
        MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.bridgeSign, MAT.bridgeSign
      ]), true);
      bSign.position.set(0, trussH + 0.12, tz + (idx === 2 ? 0.18 : -0.18)); g.add(bSign);
    }
  });
  return g;
}

export function buildTurnChevron(dir = 'right') {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  [-0.55, 0.55].forEach((px) => {
    const post = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.1, 6), MAT.steelLight), false);
    post.position.set(px, 1.05, 0); g.add(post);
    g.add(makeStrut(new THREE.Vector3(px, 1.5, -0.05), new THREE.Vector3(px, 0.1, -0.75), 0.028, MAT.steelDark));
  });
  const matFace = dir === 'left' ? MAT.chevronLeft : MAT.chevronRight;
  const board = fin(new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.96, 0.10), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, matFace, MAT.steelDark
  ]), true);
  board.position.set(0, 1.62, 0.06); g.add(board);
  return g;
}

export function buildDist100Sign() {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const post = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.8, 6), MAT.steelDark), false);
  post.position.y = 1.4; g.add(post);
  const board = fin(new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.52, 0.09), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.dist100, MAT.steelDark
  ]), true);
  board.position.set(0, 1.48, 0.06); g.add(board);
  const wSign = fin(new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.08), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.warnTri, MAT.steelDark
  ]), true);
  wSign.position.set(0, 2.70, 0.06); wSign.rotation.z = Math.PI / 4; g.add(wSign);
  return g;
}

export function buildWBeamGuardrail(len = 7.0) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const px = -len * 0.42 + i * (len * 0.28);
    const post = fin(new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.05, 0.15), MAT.steelDark), false);
    post.position.set(px, 0.52, -0.16); g.add(post);
    const del = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.05), MAT.orangeCone);
    del.position.set(px, 1.12, -0.14); g.add(del);
  }
  const rail = fin(new THREE.Mesh(new THREE.BoxGeometry(len, 0.42, 0.14), MAT.steelLight), true);
  rail.position.set(0, 0.72, 0.02); g.add(rail);
  [-2.0, 0, 2.0].forEach((hx) => {
    const hp = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.30, 0.05), MAT.redRally);
    hp.position.set(hx, 0.72, 0.10); g.add(hp);
  });
  return g;
}

export function buildTireWall() {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const tireGeo = new THREE.TorusGeometry(0.36, 0.16, 6, 12);
  tireGeo.rotateX(Math.PI / 2);
  [[-1.35, 3, MAT.redRally], [-0.45, 3, MAT.whiteRally], [0.45, 3, MAT.redRally], [1.35, 2, MAT.whiteRally]].forEach(([sx, count, mat]) => {
    for (let k = 0; k < count; k++) {
      const tire = fin(new THREE.Mesh(tireGeo, mat), false);
      tire.position.set(sx, 0.18 + k * 0.34, 0); g.add(tire);
    }
  });
  const apron = fin(new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.74, 0.08), MAT.rubber), true);
  apron.position.set(0, 0.54, 0.56); g.add(apron);
  return g;
}

export function buildServiceTent() {
  const { MAT, flutterFlags } = getAssets();
  const g = new THREE.Group();
  const tw = 5.6, td = 4.6, th = 2.85;
  const matFloor = fin(new THREE.Mesh(new THREE.BoxGeometry(tw + 0.7, 0.06, td + 0.7), MAT.steelDark), false);
  matFloor.position.y = 0.03; g.add(matFloor);
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx, sz]) => {
    const leg = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, th, 6), MAT.steelLight), false);
    leg.position.set(sx * (tw * 0.5 - 0.16), th * 0.5, sz * (td * 0.5 - 0.16)); g.add(leg);
  });
  const roof = fin(new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(tw, td) * 0.52, 1.4, 4), MAT.tentRoof), true);
  roof.position.y = th + 0.70; roof.rotation.y = Math.PI / 4; roof.scale.set(tw / td, 1, 1); g.add(roof);
  const valance = fin(new THREE.Mesh(new THREE.BoxGeometry(tw + 0.14, 0.46, td + 0.14), [
    MAT.tentValance, MAT.tentValance, MAT.redRally, MAT.redRally, MAT.tentValance, MAT.tentValance
  ]), true);
  valance.position.y = th - 0.18; g.add(valance);
  const pPole = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 1.25, 6), MAT.steelLight), false);
  pPole.position.y = th + 1.82; g.add(pPole);
  const pFlag = fin(new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.46, 0.04), MAT.yellowRally), true);
  pFlag.position.set(0.42, th + 2.15, 0); g.add(pFlag);
  /* anim */ pFlag.userData.noMerge = true; flutterFlags.push({ mesh: pFlag, phase: 0.7 });
  // Tool chest + tire rack + oil drums + pit-board
  const chest = fin(new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.15, 0.60), MAT.redRally), true);
  chest.position.set(-1.6, 0.60, -1.35); g.add(chest);
  for (let i = 0; i < 4; i++) {
    const tire = fin(new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.13, 6, 12), MAT.rubber), false);
    tire.rotation.y = Math.PI / 2; tire.position.set(0.65 + i * 0.44, 0.62, -1.35); g.add(tire);
  }
  const drum1 = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.92, 10), MAT.blueRally), true);
  drum1.position.set(-2.1, 0.49, 0.75); g.add(drum1);
  const drum2 = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.92, 10), MAT.yellowRally), true);
  drum2.position.set(-1.5, 0.49, 1.15); g.add(drum2);
  const pb = fin(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.06), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.pitBoard, MAT.steelDark
  ]), true);
  pb.position.set(2.35, 0.44, 1.45); pb.rotation.y = -0.35; g.add(pb);
  return g;
}

export function buildSpectatorZone() {
  const { MAT, flutterFlags } = getAssets();
  const g = new THREE.Group();
  [-3.4, -1.7, 0, 1.7, 3.4].forEach((sx) => {
    const stake = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.18, 6), MAT.woodDark), false);
    stake.position.set(sx, 0.59, 1.38); g.add(stake);
  });
  [0.98, 0.58].forEach((ty) => {
    const tape = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.11, 0.03), MAT.tape);
    tape.position.set(0, ty, 1.38); g.add(tape);
  });
  const dSign = fin(new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.04), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.dangerSign, MAT.steelDark
  ]), true);
  dSign.position.set(0.85, 0.80, 1.44); g.add(dSign);

  const fanSpecs = [
    [-2.4, 0.55, MAT.hiVisYellow, MAT.steelDark, true],
    [-1.0, 0.50, MAT.redRally, MAT.yellowRally, false],
    [0.5, 0.58, MAT.blueRally, MAT.whiteRally, true],
    [1.9, 0.48, MAT.greenRally, MAT.redRally, false],
  ];
  fanSpecs.forEach(([fx, fz, jMat, hMat, hasFlag], idx) => {
    const f = new THREE.Group();
    f.position.set(fx, 0, fz);
    const legs = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.72, 6), MAT.denim), false);
    legs.position.y = 0.36; f.add(legs);
    const torso = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.20, 0.64, 8), jMat), true);
    torso.position.y = 1.04; f.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.20, 8, 6), MAT.skin);
    head.position.y = 1.54; f.add(head);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), hMat);
    cap.position.y = 1.56; f.add(cap);
    if (hasFlag) {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 6), MAT.steelLight);
      fp.position.set(0.36, 2.05, 0.15); f.add(fp);
      const fl = fin(new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.46, 0.04), idx === 0 ? MAT.yellowRally : MAT.checker), true);
      fl.position.set(0.74, 2.48, 0.15); f.add(fl);
      /* anim */ fl.userData.noMerge = true; flutterFlags.push({ mesh: fl, phase: fx });
    }
    g.add(f);
  });

  // Shade umbrella + cooler
  const uPole = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.65, 6), MAT.steelLight), false);
  uPole.position.set(-1.45, 1.32, -0.95); g.add(uPole);
  const uTop = fin(new THREE.Mesh(new THREE.ConeGeometry(1.60, 0.58, 8), MAT.tentRoof), true);
  uTop.position.set(-1.45, 2.62, -0.95); g.add(uTop);
  const cooler = fin(new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.50, 0.46), MAT.blueRally), true);
  cooler.position.set(0.45, 0.25, -0.88); g.add(cooler);
  return g;
}

// =============================================================================
// PACK 4 v2: АТМОСФЕРНЫЕ ОРИЕНТИРЫ (Water Tower+Windmill, Gas Station, Pickup, Poles)
// =============================================================================
export function buildWaterTowerAndWindmill() {
  const { MAT, spinRotors } = getAssets();
  const g = new THREE.Group();
  const towerH = 5.4, baseHalf = 2.08, topHalf = 1.48;
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]];
  corners.forEach(([sx, sz]) => {
    const pad = fin(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 0.68), MAT.concrete), true);
    pad.position.set(sx * baseHalf, 0.22, sz * baseHalf); g.add(pad);
    g.add(makeStrut(new THREE.Vector3(sx * baseHalf, 0.44, sz * baseHalf), new THREE.Vector3(sx * topHalf, towerH, sz * topHalf), 0.16, MAT.woodDark));
  });
  // Cross-bracing
  const tierYs = [0.6, 3.0, towerH - 0.15];
  function cAt(idx, y) {
    const h = baseHalf + (topHalf - baseHalf) * ((y - 0.44) / (towerH - 0.44));
    return new THREE.Vector3(corners[idx][0] * h, y, corners[idx][1] * h);
  }
  for (let ti = 0; ti < tierYs.length - 1; ti++) {
    for (let c = 0; c < 4; c++) {
      g.add(makeStrut(cAt(c, tierYs[ti]), cAt((c + 1) % 4, tierYs[ti + 1]), 0.065, MAT.woodDark));
      g.add(makeStrut(cAt((c + 1) % 4, tierYs[ti]), cAt(c, tierYs[ti + 1]), 0.065, MAT.woodDark));
    }
  }
  const shed = fin(new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.85, 1.45), MAT.wood), true);
  shed.position.set(0, 0.92, 0); g.add(shed);
  const deck = fin(new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.55, 0.24, 12), MAT.woodDark), true);
  deck.position.y = towerH + 0.14; g.add(deck);
  const tank = fin(new THREE.Mesh(new THREE.CylinderGeometry(1.94, 2.0, 3.35, 14), MAT.woodStaves), true);
  tank.position.y = towerH + 1.94; g.add(tank);
  [0.5, 1.5, 2.6].forEach((hy) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.045, 6, 16), MAT.steelDark);
    hoop.rotation.x = Math.PI / 2; hoop.position.y = towerH + 0.25 + hy; g.add(hoop);
  });
  const roof = fin(new THREE.Mesh(new THREE.ConeGeometry(2.42, 1.78, 12), MAT.corrugated), true);
  roof.position.y = towerH + 4.48; g.add(roof);

  // Spinning Windmill beside tower
  const wm = new THREE.Group();
  wm.position.set(4.1, 0, -1.6);
  const wmH = 7.6;
  [[-0.88,-0.88],[0.88,-0.88],[0.88,0.88],[-0.88,0.88]].forEach(([wx, wz]) => {
    wm.add(makeStrut(new THREE.Vector3(wx, 0, wz), new THREE.Vector3(wx * 0.18, wmH, wz * 0.18), 0.055, MAT.rustSteel));
  });
  const tailFin = fin(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 1.25), MAT.redRally), true);
  tailFin.position.set(0, wmH + 0.22, -1.85); wm.add(tailFin);
  const rotor = new THREE.Group();
  rotor.position.set(0, wmH + 0.15, 0.55);
  rotor.add(new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.045, 6, 16), MAT.steelLight));
  for (let b = 0; b < 10; b++) {
    const bGrp = new THREE.Group();
    bGrp.rotation.z = (b / 10) * Math.PI * 2;
    const blade = fin(new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.24, 0.04), b % 2 === 0 ? MAT.redRally : MAT.steelLight), false);
    blade.position.y = 0.84; blade.rotation.y = 0.35; bGrp.add(blade); rotor.add(bGrp);
  }
  wm.add(rotor);
  rotor.userData.noMerge = true; spinRotors.push(rotor);
  g.add(wm);
  return g;
}

export function buildCanyonGasStation() {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const slab = fin(new THREE.Mesh(new THREE.BoxGeometry(11.8, 0.18, 9.0), MAT.concrete), true);
  slab.position.set(0, 0.09, 0.5); g.add(slab);
  const bldg = fin(new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.6, 4.2), MAT.stucco), true);
  bldg.position.set(0, 1.98, -1.6); g.add(bldg);
  const parapet = fin(new THREE.Mesh(new THREE.BoxGeometry(8.76, 0.40, 4.56), MAT.tealVintage), true);
  parapet.position.set(0, 3.96, -1.6); g.add(parapet);
  const gDoor = fin(new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.65, 0.16), [
    MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.steelDark, MAT.garageDoor, MAT.steelDark
  ]), true);
  gDoor.position.set(2.25, 1.52, 0.52); g.add(gDoor);
  const sign = fin(new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.48, 0.24), [
    MAT.redRally, MAT.redRally, MAT.steelDark, MAT.steelDark, MAT.gasSign, MAT.gasSign
  ]), true);
  sign.position.set(0, 4.98, 0.35); g.add(sign);
  const canRoof = fin(new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 3.9), MAT.corrugated), true);
  canRoof.position.set(-0.6, 3.55, 2.55); g.add(canRoof);
  const canTrim = fin(new THREE.Mesh(new THREE.BoxGeometry(6.92, 0.24, 4.02), MAT.redRally), true);
  canTrim.position.set(-0.6, 3.38, 2.55); g.add(canTrim);
  [-3.2, 2.0].forEach((cx) => {
    const col = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.25, 8), MAT.tealVintage), true);
    col.position.set(cx, 1.80, 3.65); g.add(col);
  });
  [[-1.75, MAT.redRally], [0.55, MAT.tealVintage]].forEach(([px, pMat]) => {
    const pBody = fin(new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.5, 0.48), pMat), true);
    pBody.position.set(px, 1.0, 3.25); g.add(pBody);
    const dial = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.51), [pMat, pMat, pMat, pMat, MAT.pumpDial, MAT.pumpDial]);
    dial.position.set(px, 1.32, 3.25); g.add(dial);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), MAT.lampGlow);
    globe.position.set(px, 1.98, 3.25); g.add(globe);
  });
  const vend = fin(new THREE.Mesh(new THREE.BoxGeometry(0.90, 1.82, 0.70), [
    MAT.redRally, MAT.redRally, MAT.redRally, MAT.redRally, MAT.soda, MAT.redRally
  ]), true);
  vend.position.set(-3.55, 1.10, 0.98); g.add(vend);
  // Tall price pylon
  const pyPole = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 5.5, 8), MAT.steelLight), false);
  pyPole.position.set(5.45, 2.90, 3.55); g.add(pyPole);
  const pyBoard = fin(new THREE.Mesh(new THREE.BoxGeometry(1.92, 2.02, 0.24), [
    MAT.redRally, MAT.redRally, MAT.redRally, MAT.redRally, MAT.pylonSign, MAT.pylonSign
  ]), true);
  pyBoard.position.set(5.45, 5.20, 3.55); pyBoard.rotation.y = -0.35; g.add(pyBoard);
  return g;
}

export function buildSpectatorPickupCamp() {
  const { MAT, flutterFlags } = getAssets();
  const g = new THREE.Group();
  const lower = fin(new THREE.Mesh(new THREE.BoxGeometry(2.06, 0.42, 4.86), MAT.pickupCream), true);
  lower.position.set(0, 0.88, 0); g.add(lower);
  const hood = fin(new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.38, 1.78), MAT.pickupBlue), true);
  hood.position.set(0, 1.24, 1.50); g.add(hood);
  const cab = fin(new THREE.Mesh(new THREE.BoxGeometry(1.90, 1.05, 1.44), MAT.pickupBlue), true);
  cab.position.set(0, 1.60, 0.0); g.add(cab);
  const roof = fin(new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.10, 1.46), MAT.pickupCream), true);
  roof.position.set(0, 2.15, 0.0); g.add(roof);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.52, 0.08), MAT.glass);
  glass.position.set(0, 1.78, 0.72); g.add(glass);
  [[-1.04, 0.46, 1.50], [1.04, 0.46, 1.50], [-1.04, 0.46, -1.48], [1.04, 0.46, -1.48]].forEach(([wx, wy, wz]) => {
    const tire = fin(new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.15, 6, 12), MAT.rubber), false);
    tire.rotation.y = Math.PI / 2; tire.position.set(wx, wy, wz); g.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.22, 8), MAT.whiteRally);
    rim.rotation.z = Math.PI / 2; rim.position.set(wx, wy, wz); g.add(rim);
  });
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.15, 6), MAT.steelLight);
  fPole.position.set(-0.86, 2.98, -0.82); g.add(fPole);
  const fCloth = fin(new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.58, 0.04), MAT.yellowRally), true);
  fCloth.position.set(-0.36, 3.72, -0.82); g.add(fCloth);
  /* anim */ fCloth.userData.noMerge = true; flutterFlags.push({ mesh: fCloth, phase: 1.1 });
  // Striped side awning
  const awn = fin(new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.07, 2.75), MAT.awningStripe), true);
  awn.position.set(2.02, 2.08, -0.55); awn.rotation.z = -0.14; g.add(awn);
  [-1.82, 0.72].forEach((az) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.96, 6), MAT.steelLight);
    p.position.set(3.12, 0.98, az); g.add(p);
  });
  return g;
}

export function buildTelegraphPole(hasTransformer = false) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  const h = 7.4;
  const pole = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.23, h, 7), MAT.woodPole), true);
  pole.position.y = h * 0.5; g.add(pole);
  const arm = fin(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 2.4), MAT.woodDark), true);
  arm.position.set(0, h - 0.65, 0); g.add(arm);
  [-0.98, 0, 0.98].forEach((iz) => {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 0.16, 6), MAT.insulator);
    ins.position.set(0, h - 0.44, iz); g.add(ins);
  });
  if (hasTransformer) {
    const tr = fin(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 1.05, 8), MAT.steelDark), true);
    tr.position.set(0.48, h - 2.2, 0); g.add(tr);
  }
  return g;
}

export function buildCartoonCloud(scale = 1.0) {
  const { MAT } = getAssets();
  const g = new THREE.Group();
  [[0, 0, 0, 5.2], [-4.8, -0.7, 0.6, 3.8], [5.0, -0.6, -0.4, 4.1], [1.8, 1.2, 1.2, 3.5]].forEach(([x, y, z, r]) => {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), MAT.cloud);
    puff.scale.set(1.25, 0.68, 1.0); puff.position.set(x, y, z); g.add(puff);
  });
  g.scale.setScalar(scale);
  return g;
}
