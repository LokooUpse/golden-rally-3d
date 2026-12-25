/**
 * GOLDEN HARVEST RALLY 3D — RoadPuddleField.js
 * Single source of truth for deterministic wet/muddy puddle patches on the gravel road.
 * Exact mathematical parity with the GLSL road shader in TrackBuilder.js (integer-free highp hash).
 *
 * Road UV convention:
 *   u in [0, 1] across track width (0.5 = centerline, 0.32 & 0.68 = wheel ruts)
 *   v = track distance along centerline in road-UV units (dist / 8.0)
 */

export const PUDDLE_CONFIG = {
  freqU: 1.6,
  freqV: 0.085,
  thresholdLow: 0.66,
  thresholdHigh: 0.80,
  rutU1: 0.32,
  rutU2: 0.68,
  rutWidth: 0.14,
};

function fract(x) {
  return x - Math.floor(x);
}

function hash21(px, py) {
  let x = fract(px * 123.34);
  let y = fract(py * 456.21);
  const d = x * (x + 45.32) + y * (y + 45.32);
  x += d;
  y += d;
  return fract(x * y);
}

function smoothstep(e0, e1, x) {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

function valueNoise(px, py) {
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  let fx = px - ix;
  let fy = py - iy;
  fx = fx * fx * (3 - 2 * fx);
  fy = fy * fy * (3 - 2 * fy);
  const a = hash21(ix, iy);
  const b = hash21(ix + 1, iy);
  const c = hash21(ix, iy + 1);
  const d = hash21(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/**
 * Sample deterministic puddle wetness in [0, 1] for road UV (u, v).
 * Returns 0 on outer grass shoulders (u < 0.08 || u > 0.92).
 */
export function samplePuddleWetness(u, v) {
  if (u < 0.08 || u > 0.92) return 0;
  const n =
    valueNoise(u * PUDDLE_CONFIG.freqU, v * PUDDLE_CONFIG.freqV) * 0.68 +
    valueNoise(u * PUDDLE_CONFIG.freqU * 2.13 + 7.1, v * PUDDLE_CONFIG.freqV * 2.13 + 3.4) * 0.32;
  const r1 = 1.0 - smoothstep(0.0, PUDDLE_CONFIG.rutWidth, Math.abs(u - PUDDLE_CONFIG.rutU1));
  const r2 = 1.0 - smoothstep(0.0, PUDDLE_CONFIG.rutWidth, Math.abs(u - PUDDLE_CONFIG.rutU2));
  const rutBias = Math.max(r1, r2) * 0.14;
  return smoothstep(PUDDLE_CONFIG.thresholdLow, PUDDLE_CONFIG.thresholdHigh, n + rutBias);
}

/**
 * Sample deterministic puddle wetness at world (x, z) using track.sampleNearest.
 */
export function sampleTrackPuddleWetness(track, worldX, worldZ, out = null) {
  if (!track || typeof track.sampleNearest !== 'function') return 0;
  const res = track.sampleNearest(worldX, worldZ, out);
  return res && !res.offRoad ? (res.puddleWetness || 0) : 0;
}

/**
 * Interactive cartoon puddle splash crowns + concentric white-ink ripple rings.
 * Zero per-frame allocations; 2 InstancedMesh draw calls total.
 */
export function createPuddleRippleVFX(THREE, scene, options = {}) {
  const CROWN_MAX = options.crownMax || 18;
  const RIPPLE_MAX = options.rippleMax || 28;

  // 1) Jagged cartoon splash crown collar
  const crownGeo = new THREE.CylinderGeometry(0.68, 0.30, 0.58, 10, 1, true);
  crownGeo.translate(0, 0.29, 0);
  const cPos = crownGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    const y = cPos.getY(i);
    if (y > 0.35) {
      const spike = (i % 2 === 0) ? 1.28 : 0.72;
      cPos.setY(i, y * spike);
    }
  }
  crownGeo.computeVertexNormals();
  const crownMat = new THREE.MeshBasicMaterial({
    color: 0xe6fbff,
    transparent: true,
    opacity: 0.84,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, CROWN_MAX);
  crownMesh.frustumCulled = false;
  crownMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // 2) Merged double concentric white-ink ripple ring
  const buildDoubleRingGeo = () => {
    const segs = 14;
    const rings = [
      [0.18, 0.25],
      [0.34, 0.44],
    ];
    const verts = [];
    const indices = [];
    let vOff = 0;
    for (let r = 0; r < rings.length; r++) {
      const [rIn, rOut] = rings[r];
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        verts.push(ca * rIn, 0, sa * rIn);
        verts.push(ca * rOut, 0, sa * rOut);
      }
      for (let s = 0; s < segs; s++) {
        const i0 = vOff + s * 2;
        indices.push(i0, i0 + 1, i0 + 2, i0 + 1, i0 + 3, i0 + 2);
      }
      vOff += (segs + 1) * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setIndex(indices);
    return g;
  };
  const rippleGeo = buildDoubleRingGeo();
  const rippleMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.80,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const rippleMesh = new THREE.InstancedMesh(rippleGeo, rippleMat, RIPPLE_MAX);
  rippleMesh.frustumCulled = false;
  rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const crowns = new Array(CROWN_MAX);
  const ripples = new Array(RIPPLE_MAX);
  const tmpPos = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpScale = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();
  const tmpMat = new THREE.Matrix4();
  const zeroScale = new THREE.Vector3(0.0001, 0.0001, 0.0001);

  tmpMat.compose(tmpPos.set(0, -500, 0), tmpQuat.identity(), zeroScale);
  for (let i = 0; i < CROWN_MAX; i++) {
    crowns[i] = { active: false, x: 0, y: -500, z: 0, age: 0, life: 0.26, yaw: 0, power: 1 };
    crownMesh.setMatrixAt(i, tmpMat);
  }
  for (let i = 0; i < RIPPLE_MAX; i++) {
    ripples[i] = { active: false, x: 0, y: -500, z: 0, age: 0, life: 0.44, power: 1 };
    rippleMesh.setMatrixAt(i, tmpMat);
  }
  crownMesh.instanceMatrix.needsUpdate = true;
  rippleMesh.instanceMatrix.needsUpdate = true;

  const group = new THREE.Group();
  group.name = 'CartoonPuddleVFX';
  group.add(crownMesh);
  group.add(rippleMesh);
  if (scene) scene.add(group);

  let crownCursor = 0;
  let rippleCursor = 0;

  return {
    group,
    spawnAt(x, y, z, intensity = 0.8, withCrown = true) {
      const pwr = Math.max(0.35, Math.min(1.5, intensity));
      const rp = ripples[rippleCursor];
      rippleCursor = (rippleCursor + 1) % RIPPLE_MAX;
      rp.active = true;
      rp.x = x;
      rp.y = y;
      rp.z = z;
      rp.age = 0;
      rp.life = 0.36 + pwr * 0.14;
      rp.power = pwr;

      if (withCrown) {
        const cr = crowns[crownCursor];
        crownCursor = (crownCursor + 1) % CROWN_MAX;
        cr.active = true;
        cr.x = x;
        cr.y = y;
        cr.z = z;
        cr.age = 0;
        cr.life = 0.22 + pwr * 0.08;
        cr.yaw = Math.random() * Math.PI * 2;
        cr.power = pwr;
      }
    },
    update(dt, vfxScale = 1.0) {
      const step = Math.min(0.05, Math.max(0.001, dt || 0.016));
      const maxCrowns = Math.max(4, Math.floor(CROWN_MAX * vfxScale));
      const maxRipples = Math.max(6, Math.floor(RIPPLE_MAX * vfxScale));
      let crownDirty = false;
      let rippleDirty = false;

      for (let i = 0; i < CROWN_MAX; i++) {
        const c = crowns[i];
        if (!c.active || i >= maxCrowns) {
          if (c.active) {
            c.active = false;
            tmpMat.compose(tmpPos.set(0, -500, 0), tmpQuat.identity(), zeroScale);
            crownMesh.setMatrixAt(i, tmpMat);
            crownDirty = true;
          }
          continue;
        }
        c.age += step;
        if (c.age >= c.life) {
          c.active = false;
          tmpMat.compose(tmpPos.set(0, -500, 0), tmpQuat.identity(), zeroScale);
          crownMesh.setMatrixAt(i, tmpMat);
          crownDirty = true;
          continue;
        }
        const t = c.age / c.life;
        const xz = (0.45 + t * 0.92) * c.power;
        const sy = Math.sin(t * Math.PI) * 1.25 * c.power + 0.08;
        tmpPos.set(c.x, c.y, c.z);
        tmpEuler.set(0, c.yaw + t * 0.7, 0);
        tmpQuat.setFromEuler(tmpEuler);
        tmpScale.set(xz, sy, xz);
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        crownMesh.setMatrixAt(i, tmpMat);
        crownDirty = true;
      }

      tmpQuat.identity();
      for (let i = 0; i < RIPPLE_MAX; i++) {
        const r = ripples[i];
        if (!r.active || i >= maxRipples) {
          if (r.active) {
            r.active = false;
            tmpMat.compose(tmpPos.set(0, -500, 0), tmpQuat, zeroScale);
            rippleMesh.setMatrixAt(i, tmpMat);
            rippleDirty = true;
          }
          continue;
        }
        r.age += step;
        if (r.age >= r.life) {
          r.active = false;
          tmpMat.compose(tmpPos.set(0, -500, 0), tmpQuat, zeroScale);
          rippleMesh.setMatrixAt(i, tmpMat);
          rippleDirty = true;
          continue;
        }
        const t = r.age / r.life;
        const fade = 1.0 - t;
        const rad = (0.40 + t * 2.10) * r.power;
        tmpPos.set(r.x, r.y, r.z);
        tmpScale.set(rad, 1.0, rad * (0.65 + 0.35 * fade));
        tmpMat.compose(tmpPos, tmpQuat, tmpScale);
        rippleMesh.setMatrixAt(i, tmpMat);
        rippleDirty = true;
      }

      if (crownDirty) crownMesh.instanceMatrix.needsUpdate = true;
      if (rippleDirty) rippleMesh.instanceMatrix.needsUpdate = true;
    },
    clear() {
      tmpMat.compose(tmpPos.set(0, -500, 0), tmpQuat.identity(), zeroScale);
      for (let i = 0; i < CROWN_MAX; i++) {
        crowns[i].active = false;
        crownMesh.setMatrixAt(i, tmpMat);
      }
      for (let i = 0; i < RIPPLE_MAX; i++) {
        ripples[i].active = false;
        rippleMesh.setMatrixAt(i, tmpMat);
      }
      crownMesh.instanceMatrix.needsUpdate = true;
      rippleMesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      if (group.parent) group.parent.remove(group);
      crownGeo.dispose();
      crownMat.dispose();
      rippleGeo.dispose();
      rippleMat.dispose();
    },
  };
}
