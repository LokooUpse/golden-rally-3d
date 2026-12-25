/**
 * GOLDEN HARVEST RALLY 3D — RallyCollisionDamage.js
 * Zero-dependency ES module for spatial obstacle queries, solid obstacle collisions,
 * car-to-car rival contact, and persistent rally damage state.
 *
 * Coordinate convention (matches RallyCarPhysics.js & RallyRaceScene.js):
 *   fwd   = (-Math.sin(yaw), 0, -Math.cos(yaw))
 *   right = ( Math.cos(yaw), 0, -Math.sin(yaw))
 *   angularVel = d(yaw)/dt (rad/s)
 */

const TWO_PI = Math.PI * 2;

function clamp(v, min, max) {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : (v > max ? max : v);
}

/**
 * Fast 2D cell-based spatial hash for static rally obstacles (circles & OBBs).
 * Designed for zero per-frame allocations during queryNear().
 */
export class ObstacleSpatialGrid {
  /**
   * @param {number} cellSize Cell size in meters (default 14m).
   */
  constructor(cellSize = 14) {
    this.cellSize = cellSize > 1 ? cellSize : 14;
    this.invCellSize = 1 / this.cellSize;
    this.cells = new Map();
    this.obstacles = [];

    // Pre-allocated query scratch buffers (zero per-frame GC)
    this._queryResult = [];
    this._queryStamp = 0;
  }

  clear() {
    this.cells.clear();
    this.obstacles.length = 0;
    this._queryResult.length = 0;
    this._queryStamp = 0;
  }

  /**
   * Insert a circular obstacle (e.g. tree trunk, silo, boulder, hay bale, pole).
   * @param {number} x World X
   * @param {number} z World Z
   * @param {number} r Radius in meters
   * @param {string} [type='tree'] Obstacle material/category tag
   * @returns {number} Obstacle index
   */
  addCircle(x, z, r, type = 'tree', height = 0) {
    const id = this.obstacles.length;
    const radius = r > 0.05 ? r : 0.05;
    const defaultH = height > 0 ? height : (type === 'hay' ? 1.05 : (type === 'bollard' ? 0.95 : 0));
    const obs = {
      id,
      shape: 'circle',
      type,
      x,
      z,
      r: radius,
      hx: radius,
      hz: radius,
      height: defaultH,
      cosY: 1,
      sinY: 0,
      _stamp: 0,
    };
    this.obstacles.push(obs);
    this._insertBounds(obs, x - radius, z - radius, x + radius, z + radius);
    return id;
  }

  /**
   * Insert an oriented rectangular box obstacle (e.g. barn, tractor, tire wall, arch pillar).
   * @param {number} x World X center
   * @param {number} z World Z center
   * @param {number} hx Local half-extent along X (right)
   * @param {number} hz Local half-extent along Z (forward/back)
   * @param {number} [yaw=0] Rotation around +Y in radians
   * @param {string} [type='barn'] Obstacle material/category tag
   * @returns {number} Obstacle index
   */
  addBox(x, z, hx, hz, yaw = 0, type = 'barn', height = 0) {
    const id = this.obstacles.length;
    const ehx = hx > 0.05 ? hx : 0.05;
    const ehz = hz > 0.05 ? hz : 0.05;
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    // Conservative world AABB half-extents for spatial hash cell insertion
    const absCos = Math.abs(cosY);
    const absSin = Math.abs(sinY);
    const aabbX = ehx * absCos + ehz * absSin;
    const aabbZ = ehx * absSin + ehz * absCos;
    const defaultH = height > 0 ? height : (type === 'tirewall' ? 0.95 : (type === 'hay' ? 1.1 : 0));
    const obs = {
      id,
      shape: 'box',
      type,
      x,
      z,
      r: Math.hypot(ehx, ehz),
      hx: ehx,
      hz: ehz,
      height: defaultH,
      cosY,
      sinY,
      _stamp: 0,
    };
    this.obstacles.push(obs);
    this._insertBounds(obs, x - aabbX, z - aabbZ, x + aabbX, z + aabbZ);
    return id;
  }

  _cellKey(cx, cz) {
    // Bijection into a safe 53-bit integer key for grid coords in [-32768, 32767]
    return ((cx + 32768) * 65536) + (cz + 32768);
  }

  _insertBounds(obs, minX, minZ, maxX, maxZ) {
    const inv = this.invCellSize;
    const cMinX = Math.floor(minX * inv);
    const cMaxX = Math.floor(maxX * inv);
    const cMinZ = Math.floor(minZ * inv);
    const cMaxZ = Math.floor(maxZ * inv);
    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const key = this._cellKey(cx, cz);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = [];
          this.cells.set(key, bucket);
        }
        bucket.push(obs);
      }
    }
  }

  /**
   * Returns a reused internal array of unique obstacles overlapping the query square.
   * Do NOT retain a reference across calls; copy elements if needed.
   * @param {number} x World X
   * @param {number} z World Z
   * @param {number} radius Search radius in meters
   * @returns {Array<object>}
   */
  queryNear(x, z, radius) {
    const out = this._queryResult;
    out.length = 0;

    let stamp = this._queryStamp + 1;
    if (stamp > 1000000000) {
      stamp = 1;
      for (let i = 0; i < this.obstacles.length; i++) {
        this.obstacles[i]._stamp = 0;
      }
    }
    this._queryStamp = stamp;

    const inv = this.invCellSize;
    const cMinX = Math.floor((x - radius) * inv);
    const cMaxX = Math.floor((x + radius) * inv);
    const cMinZ = Math.floor((z - radius) * inv);
    const cMaxZ = Math.floor((z + radius) * inv);

    for (let cx = cMinX; cx <= cMaxX; cx++) {
      for (let cz = cMinZ; cz <= cMaxZ; cz++) {
        const bucket = this.cells.get(this._cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const obs = bucket[i];
          if (obs._stamp === stamp) continue;
          obs._stamp = stamp;
          out.push(obs);
        }
      }
    }
    return out;
  }
}

/**
 * Persistent mechanical & cosmetic damage state for the player rally car.
 * All component wear values are normalized in [0, 1] (0 = pristine, 1 = heavily damaged).
 */
export class RallyDamageState {
  constructor(enabled = true) {
    this.enabled = !!enabled;
    this.body = 0;
    this.engine = 0;
    this.steering = 0;
    this.steerPullDir = 1; // -1 (pull left) or +1 (pull right)
    this.headlightBrokenL = false;
    this.headlightBrokenR = false;
    this.headlightBroken = false;
    this.dmgCooldown = 0;
  }

  reset() {
    this.body = 0;
    this.engine = 0;
    this.steering = 0;
    this.steerPullDir = 1;
    this.headlightBrokenL = false;
    this.headlightBrokenR = false;
    this.headlightBroken = false;
    this.dmgCooldown = 0;
  }

  getSnapshot() {
    return {
      body: this.body,
      engine: this.engine,
      steering: this.steering,
      steerPullDir: this.steerPullDir,
      headlightBrokenL: this.headlightBrokenL,
      headlightBrokenR: this.headlightBrokenR,
      headlightBroken: this.headlightBroken,
    };
  }

  applySnapshot(snap) {
    if (!snap || typeof snap !== 'object') {
      this.reset();
      return;
    }
    this.body = clamp(Number(snap.body) || 0, 0, 1);
    this.engine = clamp(Number(snap.engine) || 0, 0, 1);
    this.steering = clamp(Number(snap.steering) || 0, 0, 1);
    this.steerPullDir = snap.steerPullDir === -1 ? -1 : 1;
    const legacyBroken = Boolean(snap.headlightBroken);
    this.headlightBrokenL = snap.headlightBrokenL !== undefined ? Boolean(snap.headlightBrokenL) : legacyBroken;
    this.headlightBrokenR = snap.headlightBrokenR !== undefined ? Boolean(snap.headlightBrokenR) : legacyBroken;
    this.headlightBroken = this.headlightBrokenL || this.headlightBrokenR;
    this.dmgCooldown = 0;
  }

  /**
   * Apply collision damage from an impact.
   * @param {number} severity Normalized impact intensity (0..1)
   * @param {number} [localHitX=0] Contact offset on car's local X axis (<0 left, >0 right)
   */
  applyImpact(severity, localHitX = 0) {
    if (!this.enabled || !Number.isFinite(severity)) return;
    const safeHitX = Number.isFinite(localHitX) ? localHitX : 0;
    const s = clamp(severity, 0, 1);
    if (s < 0.08) return;
    if (s < 0.32 && this.dmgCooldown > 0) return;
    this.dmgCooldown = 0.14;

    // Non-linear scaling so gentle rubs scuff bodywork while heavy crashes hurt mechanics
    const eff = (s - 0.08) / 0.92;
    const heavy = eff * eff;

    this.body = clamp(this.body + eff * 0.24, 0, 1);
    this.engine = clamp(this.engine + heavy * 0.28 + (eff > 0.45 ? 0.04 : 0), 0, 1);
    this.steering = clamp(this.steering + heavy * 0.30, 0, 1);

    if (Math.abs(safeHitX) > 0.12 && (eff > 0.25 || this.steering < 0.15)) {
      this.steerPullDir = safeHitX >= 0 ? 1 : -1;
    }
    if (this.body >= 0.42 || eff >= 0.62) {
      if (localHitX < -0.15) {
        this.headlightBrokenL = true;
      } else if (localHitX > 0.15) {
        this.headlightBrokenR = true;
      } else {
        this.headlightBrokenL = true;
        this.headlightBrokenR = true;
      }
      this.headlightBroken = this.headlightBrokenL || this.headlightBrokenR;
    }
  }

  /**
   * Engine torque multiplier: 1.00 when healthy down to 0.72 at max engine damage.
   * @returns {number}
   */
  getEngineMultiplier() {
    if (!this.enabled) return 1.0;
    return 1.0 - clamp(this.engine, 0, 1) * 0.28;
  }

  /**
   * Subtle steering alignment bias in radians (up to ±0.09 rad at max steering damage).
   * @returns {number}
   */
  getSteerBias() {
    if (!this.enabled) return 0;
    return this.steerPullDir * clamp(this.steering, 0, 1) * 0.09;
  }

  /**
   * Overall vehicle integrity percentage (0..100%) for HUD display.
   * @returns {number}
   */
  getHudPercent() {
    if (!this.enabled) return 100;
    const wear = this.body * 0.42 + this.engine * 0.34 + this.steering * 0.24;
    return Math.round(clamp(1 - wear, 0, 1) * 100);
  }
}

// Per-obstacle material response tuning
const OBSTACLE_MATS = {
  tree:     { restitution: 0.26, damp: 0.78, dmgScale: 1.00 },
  barn:     { restitution: 0.20, damp: 0.72, dmgScale: 1.08 },
  silo:     { restitution: 0.30, damp: 0.76, dmgScale: 1.05 },
  boulder:  { restitution: 0.34, damp: 0.75, dmgScale: 1.12 },
  windmill: { restitution: 0.24, damp: 0.76, dmgScale: 1.00 },
  tractor:  { restitution: 0.28, damp: 0.74, dmgScale: 0.95 },
  hay:      { restitution: 0.14, damp: 0.86, dmgScale: 0.28 },
  tirewall: { restitution: 0.42, damp: 0.84, dmgScale: 0.40 },
  arch:     { restitution: 0.28, damp: 0.76, dmgScale: 0.92 },
  fence:    { restitution: 0.18, damp: 0.90, dmgScale: 0.32 },
  bollard:  { restitution: 0.20, damp: 0.92, dmgScale: 0.22 },
  default:  { restitution: 0.25, damp: 0.78, dmgScale: 0.90 },
};

// Reused scratch object for obstacle collision output
const _obsHitOut = { hit: false, severity: 0, type: '', nx: 0, nz: 0, cx: 0, cz: 0 };
// Reused scratch object for rival collision output
const _rivalHitOut = { hit: false, pushLat: 0 };

/**
 * Closest-point circle vs oriented box collision in 2D (XZ plane).
 * Writes penetration & outward normal (from obstacle toward car) into `out`.
 */
function testCircleVsBox(cx, cz, cr, obs, out) {
  const dx = cx - obs.x;
  const dz = cz - obs.z;
  const cosY = obs.cosY;
  const sinY = obs.sinY;

  // Transform car center into box local space (inverse Y rotation)
  const lx = dx * cosY - dz * sinY;
  const lz = dx * sinY + dz * cosY;

  const clx = clamp(lx, -obs.hx, obs.hx);
  const clz = clamp(lz, -obs.hz, obs.hz);

  const dlx = lx - clx;
  const dlz = lz - clz;
  const d2 = dlx * dlx + dlz * dlz;

  if (d2 >= cr * cr) {
    out.pen = 0;
    return false;
  }

  let lnx = 0;
  let lnz = 0;
  let pen = 0;

  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    lnx = dlx / d;
    lnz = dlz / d;
    pen = cr - d;
  } else {
    // Car center is inside the box: push out along nearest face (prevents trapping!)
    const px = obs.hx - Math.abs(lx);
    const pz = obs.hz - Math.abs(lz);
    if (px < pz) {
      lnx = lx >= 0 ? 1 : -1;
      lnz = 0;
      pen = px + cr;
    } else {
      lnx = 0;
      lnz = lz >= 0 ? 1 : -1;
      pen = pz + cr;
    }
  }

  // Rotate local normal back to world XZ
  out.nx = lnx * cosY + lnz * sinY;
  out.nz = -lnx * sinY + lnz * cosY;
  out.pen = pen;
  return true;
}

const _contactTmp = { pen: 0, nx: 0, nz: 0 };

/**
 * Resolve solid collisions between the player car and static obstacles in `grid`.
 * Uses a dual-sphere capsule proxy (front & rear bumpers) so glancing corner hits
 * deflect yaw realistically without snagging or trapping the chassis.
 *
 * @param {object} physics RallyCarPhysics instance
 * @param {ObstacleSpatialGrid} grid Populated spatial grid from TrackBuilder
 * @param {RallyDamageState|null} damageState Optional damage state to update
 * @param {number} [dt=1/60] Frame timestep in seconds
 * @returns {{hit: boolean, severity: number, type: string, nx: number, nz: number, cx: number, cz: number}}
 */
export function resolveObstacleCollisions(physics, grid, damageState, dt = 1 / 60) {
  _obsHitOut.hit = false;
  _obsHitOut.severity = 0;
  _obsHitOut.type = '';

  if (!physics || !grid || !physics.position || !physics.velocity) {
    return _obsHitOut;
  }

  const pos = physics.position;
  const vel = physics.velocity;
  if (!Number.isFinite(pos.x) || !Number.isFinite(pos.z) || !Number.isFinite(vel.x) || !Number.isFinite(vel.z)) {
    return _obsHitOut;
  }
  const yaw = Number.isFinite(physics.yaw) ? physics.yaw : 0;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const fwdX = -sinY;
  const fwdZ = -cosY;
  const rightX = cosY;
  const rightZ = -sinY;

  const AXLE_HALF = 1.12;
  const CAR_RAD = 0.96;
  const QUERY_RAD = AXLE_HALF + CAR_RAD + 2.5;

  const near = grid.queryNear(pos.x, pos.z, QUERY_RAD);
  if (near.length === 0) return _obsHitOut;

  let maxSeverity = 0;
  let anyHit = false;
  const stepDt = clamp(Number.isFinite(dt) ? dt : 0.016, 0.001, 0.05);
  if (damageState && damageState.dmgCooldown > 0) {
    damageState.dmgCooldown = Math.max(0, damageState.dmgCooldown - stepDt);
  }

  const carClearance = Number.isFinite(physics.airClearance) ? physics.airClearance : 0;
  let bestDmgSeverity = 0;
  let bestDmgLocalHitX = 0;

  // Two relaxation passes guarantee the car is cleanly pushed out even in tight corners
  for (let pass = 0; pass < 2; pass++) {
    let passMoved = false;
    for (let i = 0; i < near.length; i++) {
      const obs = near[i];
      if (obs.height > 0 && carClearance > obs.height + 0.12) continue;
      let bestPen = 0;
      let bestNx = 0;
      let bestNz = 0;
      let bestSign = 0;

      // Test rear (-1), center (0), and front (+1) capsule spheres against obstacle
      for (let s = -1; s <= 1; s += 1) {
        const sx = pos.x + fwdX * (s * AXLE_HALF);
        const sz = pos.z + fwdZ * (s * AXLE_HALF);

        let hit = false;
        if (obs.shape === 'circle') {
          const dx = sx - obs.x;
          const dz = sz - obs.z;
          const minR = CAR_RAD + obs.r;
          const d2 = dx * dx + dz * dz;
          if (d2 < minR * minR) {
            if (d2 > 1e-8) {
              const d = Math.sqrt(d2);
              _contactTmp.nx = dx / d;
              _contactTmp.nz = dz / d;
              _contactTmp.pen = minR - d;
            } else {
              // Exact center overlap fallback: eject opposite forward vector
              _contactTmp.nx = -fwdX;
              _contactTmp.nz = -fwdZ;
              _contactTmp.pen = minR;
            }
            hit = true;
          }
        } else {
          hit = testCircleVsBox(sx, sz, CAR_RAD, obs, _contactTmp);
        }

        if (hit && _contactTmp.pen > bestPen) {
          bestPen = _contactTmp.pen;
          bestNx = _contactTmp.nx;
          bestNz = _contactTmp.nz;
          bestSign = s;
        }
      }

      if (bestPen <= 0.0005) continue;

      // 1. Clean positional push-out along minimum separation normal (+minimal slop)
      const pushDist = bestPen + 0.002;
      pos.x += bestNx * pushDist;
      pos.z += bestNz * pushDist;
      passMoved = true;

      if (pass > 0) {
        // Still cancel residual inward normal velocity in tight obstacle corners on pass 2
        const vn2 = vel.x * bestNx + vel.z * bestNz;
        if (vn2 < 0) {
          vel.x -= bestNx * vn2;
          vel.z -= bestNz * vn2;
        }
        continue;
      }

      const mat = OBSTACLE_MATS[obs.type] || OBSTACLE_MATS.default;
      const vn = vel.x * bestNx + vel.z * bestNz;

      // Compute contact offset in car-local frame for steering pull & yaw torque
      const hitWorldX = pos.x + fwdX * (bestSign * AXLE_HALF) - bestNx * CAR_RAD;
      const hitWorldZ = pos.z + fwdZ * (bestSign * AXLE_HALF) - bestNz * CAR_RAD;
      const localHitX = (hitWorldX - pos.x) * rightX + (hitWorldZ - pos.z) * rightZ;
      const leverZ = bestSign * AXLE_HALF;

      if (vn < 0) {
        const impactSpd = -vn;
        // 2. Normal impulse (zero elastic bounce on gentle wall rubs < 1.2 m/s!)
        const effRest = impactSpd < 1.2 ? 0 : mat.restitution * clamp((impactSpd - 1.2) / 3.0, 0, 1);
        const j = -(1 + effRest) * vn;
        vel.x += bestNx * j;
        vel.z += bestNz * j;

        // 3. Tangential scrape friction / velocity damping
        const tx = -bestNz;
        const tz = bestNx;
        const vt = vel.x * tx + vel.z * tz;
        const dampFactor = clamp(mat.damp, 0.55, 0.96);
        const scrapeLoss = vt * (1 - dampFactor) * Math.min(1, 0.20 + impactSpd * 0.06);
        vel.x -= tx * scrapeLoss;
        vel.z -= tz * scrapeLoss;

        // 4. Bumper yaw deflection & chassis jolt (gated to genuine impacts > 0.8 m/s)
        if (impactSpd > 0.8) {
          const joltScale = clamp((impactSpd - 0.8) / 2.2, 0, 1);
          const cross = fwdZ * bestNx - fwdX * bestNz;
          const yawImpulse = ((leverZ * cross * impactSpd * 0.11) + (localHitX * impactSpd * 0.035)) * joltScale;
          if (typeof physics.angularVel === 'number') {
            physics.angularVel = clamp(physics.angularVel + yawImpulse, -3.6, 3.6);
          }
          if (typeof physics.chassisPitchVel === 'number') {
            physics.chassisPitchVel += clamp(bestSign * impactSpd * 0.065 * joltScale, -1.0, 1.0);
          }
          if (typeof physics.chassisRollVel === 'number') {
            physics.chassisRollVel += clamp(-localHitX * impactSpd * 0.075 * joltScale, -1.2, 1.2);
          }
        }

        const severity = clamp((impactSpd / 20.0) * mat.dmgScale, 0, 1);
        if (severity > maxSeverity) {
          maxSeverity = severity;
          _obsHitOut.type = obs.type;
          _obsHitOut.nx = bestNx;
          _obsHitOut.nz = bestNz;
          _obsHitOut.cx = hitWorldX;
          _obsHitOut.cz = hitWorldZ;
        }
        anyHit = true;

        if (damageState && impactSpd > 2.2 && severity > bestDmgSeverity) {
          bestDmgSeverity = severity;
          bestDmgLocalHitX = localHitX;
        }
      } else {
        // Gentle rubbing push against obstacle while already sliding outward
        const rubDrag = Math.max(0.88, 1 - 1.2 * stepDt);
        vel.x *= rubDrag;
        vel.z *= rubDrag;
      }
    }
    if (!passMoved) break;
  }

  if (damageState && bestDmgSeverity > 0) {
    damageState.applyImpact(bestDmgSeverity, bestDmgLocalHitX);
  }

  if (anyHit && maxSeverity > 0.02) {
    physics.impactEvent = Math.max(physics.impactEvent || 0, maxSeverity);
    physics.speedMs = Math.hypot(vel.x, vel.z);
    physics.speedKmh = Math.round(physics.speedMs * 3.6);
    physics.forwardSpeed = vel.x * fwdX + vel.z * fwdZ;
    physics.lateralSpeed = vel.x * rightX + vel.z * rightZ;
    _obsHitOut.hit = true;
    _obsHitOut.severity = maxSeverity;
  }

  return _obsHitOut;
}

/**
 * Resolve car-to-car contact between player physics car and rival rally car.
 * Uses a ~1.18m effective circle/dual-sphere proxy for crisp door-to-door rubbing & bumps.
 *
 * @param {object} physics RallyCarPhysics instance
 * @param {{x: number, y?: number, z: number}} rivalPos Rival world position
 * @param {number} rivalYaw Rival heading yaw in radians
 * @param {number} rivalSpeedMs Rival forward speed in m/s
 * @param {RallyDamageState|null} damageState Optional damage state to update
 * @param {number} [dt=1/60] Frame timestep in seconds
 * @returns {{hit: boolean, pushLat: number}}
 */
export function resolveRivalCollision(physics, rivalPos, rivalYaw, rivalSpeedMs, damageState, dt = 1 / 60) {
  _rivalHitOut.hit = false;
  _rivalHitOut.pushLat = 0;

  if (!physics || !rivalPos || !physics.position || !physics.velocity) {
    return _rivalHitOut;
  }

  const pos = physics.position;
  const vel = physics.velocity;
  if (
    !Number.isFinite(pos.x) || !Number.isFinite(pos.z) ||
    !Number.isFinite(vel.x) || !Number.isFinite(vel.z) ||
    !Number.isFinite(rivalPos.x) || !Number.isFinite(rivalPos.z)
  ) {
    return _rivalHitOut;
  }
  const pYaw = Number.isFinite(physics.yaw) ? physics.yaw : 0;
  const rYaw = Number.isFinite(rivalYaw) ? rivalYaw : 0;
  rivalSpeedMs = Number.isFinite(rivalSpeedMs) ? rivalSpeedMs : 0;

  const dxC = pos.x - rivalPos.x;
  const dzC = pos.z - rivalPos.z;
  // Fast broadphase cull (5.2m center-to-center)
  if (dxC * dxC + dzC * dzC > 27.04) return _rivalHitOut;

  const pSin = Math.sin(pYaw);
  const pCos = Math.cos(pYaw);
  const pFwdX = -pSin;
  const pFwdZ = -pCos;
  const pRightX = pCos;
  const pRightZ = -pSin;

  const rSin = Math.sin(rYaw);
  const rCos = Math.cos(rYaw);
  const rFwdX = -rSin;
  const rFwdZ = -rCos;
  const rRightX = rCos;
  const rRightZ = -rSin;

  const AXLE_HALF = 1.05;
  const CAR_RAD = 1.18; // Requested ~1.18m contact proxy radius
  const MIN_DIST = CAR_RAD * 2.0;
  const minDistSq = MIN_DIST * MIN_DIST;

  let deepestPen = 0;
  let hitNx = 0;
  let hitNz = 0;
  let hitSign = 0;

  for (let pSign = -1; pSign <= 1; pSign += 2) {
    const px = pos.x + pFwdX * (pSign * AXLE_HALF);
    const pz = pos.z + pFwdZ * (pSign * AXLE_HALF);
    for (let rSign = -1; rSign <= 1; rSign += 2) {
      const rx = rivalPos.x + rFwdX * (rSign * AXLE_HALF);
      const rz = rivalPos.z + rFwdZ * (rSign * AXLE_HALF);
      const dx = px - rx;
      const dz = pz - rz;
      const d2 = dx * dx + dz * dz;
      if (d2 < minDistSq && d2 > 1e-8) {
        const d = Math.sqrt(d2);
        const pen = MIN_DIST - d;
        if (pen > deepestPen) {
          deepestPen = pen;
          hitNx = dx / d;
          hitNz = dz / d;
          hitSign = pSign;
        }
      }
    }
  }

  // Fallback if centers overlap almost identically
  if (deepestPen <= 0.0005) {
    const d2 = dxC * dxC + dzC * dzC;
    if (d2 < CAR_RAD * CAR_RAD) {
      hitNx = rRightX;
      hitNz = rRightZ;
      deepestPen = CAR_RAD - Math.sqrt(Math.max(0, d2));
    } else {
      return _rivalHitOut;
    }
  }

  // 1. Separate cleanly (62% player, 38% rival via pushLat)
  const pPush = deepestPen * 0.62;
  pos.x += hitNx * pPush;
  pos.z += hitNz * pPush;

  const rVx = rFwdX * (rivalSpeedMs || 0);
  const rVz = rFwdZ * (rivalSpeedMs || 0);
  const relVx = vel.x - rVx;
  const relVz = vel.z - rVz;
  const vRelN = relVx * hitNx + relVz * hitNz;

  let pushLat = -(hitNx * rRightX + hitNz * rRightZ) * (deepestPen * 0.38);

  if (vRelN < 0) {
    const impactSpd = -vRelN;
    const restitution = impactSpd < 1.2 ? 0 : 0.34 * clamp((impactSpd - 1.2) / 3.0, 0, 1);
    const jImp = (1 + restitution) * impactSpd;

    // 2. Momentum exchange on player car
    vel.x += hitNx * (jImp * 0.58);
    vel.z += hitNz * (jImp * 0.58);

    // Yaw deflection on front/rear quarter-panel hits
    const cross = pFwdZ * hitNx - pFwdX * hitNz;
    const hitLever = hitSign * AXLE_HALF * cross;
    if (typeof physics.angularVel === 'number') {
      physics.angularVel = clamp(physics.angularVel + hitLever * impactSpd * 0.13, -3.5, 3.5);
    }

    // 3. Lateral shove velocity for rival car (applied to rivalLatVel in RallyRaceScene)
    pushLat += -(hitNx * rRightX + hitNz * rRightZ) * (jImp * 0.52);

    const severity = clamp(impactSpd / 16.0, 0, 1);
    physics.impactEvent = Math.max(physics.impactEvent || 0, severity);

    if (damageState && impactSpd > 2.4) {
      const localHitX = -(hitNx * pRightX + hitNz * pRightZ) * CAR_RAD;
      damageState.applyImpact(severity * 0.72, localHitX);
    }

    physics.forwardSpeed = vel.x * pFwdX + vel.z * pFwdZ;
    physics.lateralSpeed = vel.x * pRightX + vel.z * pRightZ;
    physics.speedMs = Math.hypot(vel.x, vel.z);
    physics.speedKmh = Math.round(physics.speedMs * 3.6);
  } else {
    // Already separating: dampen residual lateral scrape without double-pushing penetration
    vel.x *= 0.96;
    vel.z *= 0.96;
  }

  _rivalHitOut.hit = true;
  _rivalHitOut.pushLat = clamp(pushLat, -12, 12);
  return _rivalHitOut;
}
