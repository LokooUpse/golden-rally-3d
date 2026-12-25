import * as THREE from 'three';

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vSide = new THREE.Vector3();
const _vNorm = new THREE.Vector3();
const _vTan1 = new THREE.Vector3();
const _vTan2 = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vScale = new THREE.Vector3();
const _mRot = new THREE.Matrix4();
const _mInst = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _worldUp = new THREE.Vector3(0, 1, 0);
const _altAxis = new THREE.Vector3(1, 0, 0);

const WET_RGB = [0.14, 0.10, 0.07];
const DRY_RGB = [0.26, 0.19, 0.13];

export class RallySkidmarks {
  constructor(scene, maxQuads = 480) {
    this.scene = scene;
    this.maxQuads = Math.max(1, maxQuads | 0);
    this.head = 0;
    this.prevPos = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    this.prevActive = new Uint8Array(4);

    const vertCount = this.maxQuads * 4;
    const positions = new Float32Array(vertCount * 3);
    const colors = new Float32Array(vertCount * 3);
    const indices = vertCount > 65535 ? new Uint32Array(this.maxQuads * 6) : new Uint16Array(this.maxQuads * 6);

    for (let i = 0; i < this.maxQuads; i++) {
      const v = i * 4;
      const idx = i * 6;
      indices[idx] = v;
      indices[idx + 1] = v + 1;
      indices[idx + 2] = v + 2;
      indices[idx + 3] = v + 2;
      indices[idx + 4] = v + 1;
      indices[idx + 5] = v + 3;
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(positions, 3);
    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.colAttr = new THREE.BufferAttribute(colors, 3);
    this.colAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('color', this.colAttr);
    this.geometry.setIndex(new THREE.BufferAttribute(indices, 1));

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  update(dt, { wheelPositions, slipIntensity = 0, isGrounded = false, isWet = false, groundNormal } = {}) {
    if (!wheelPositions || wheelPositions.length === 0) return;

    const wheelCount = wheelPositions.length;
    while (this.prevPos.length < wheelCount) this.prevPos.push(new THREE.Vector3());
    if (this.prevActive.length < wheelCount) {
      const next = new Uint8Array(wheelCount);
      next.set(this.prevActive);
      this.prevActive = next;
    }

    if (!isGrounded || slipIntensity < 0.16) {
      this.prevActive.fill(0);
      return;
    }

    const baseRgb = isWet ? WET_RGB : DRY_RGB;
    const slipClamped = Math.min(1, Math.max(0.16, slipIntensity));
    const shade = 1.0 - (slipClamped - 0.16) * 0.42;
    const r = baseRgb[0] * shade;
    const g = baseRgb[1] * shade;
    const b = baseRgb[2] * shade;

    if (groundNormal && groundNormal.lengthSq() > 1e-6) {
      _vUp.copy(groundNormal).normalize();
    } else {
      _vUp.copy(_worldUp);
    }

    const halfWidth = 0.13;
    const yLift = 0.04;
    const posArr = this.posAttr.array;
    const colArr = this.colAttr.array;
    let added = false;

    for (let i = 0; i < wheelCount; i++) {
      const curr = wheelPositions[i];
      if (!curr || !Number.isFinite(curr.x) || !Number.isFinite(curr.y) || !Number.isFinite(curr.z)) {
        this.prevActive[i] = 0;
        continue;
      }

      let prev = this.prevPos[i];
      if (!prev) prev = this.prevPos[i] = new THREE.Vector3();
      if (!this.prevActive[i]) {
        prev.copy(curr);
        this.prevActive[i] = 1;
        continue;
      }

      _vDir.subVectors(curr, prev);
      const dist = _vDir.length();

      if (dist < 0.22) continue;

      if (dist > 4.5) {
        prev.copy(curr);
        continue;
      }

      _vDir.multiplyScalar(1 / dist);
      _vSide.crossVectors(_vDir, _vUp);
      if (_vSide.lengthSq() < 1e-6) {
        _vSide.crossVectors(_vDir, _altAxis);
      }
      _vSide.normalize().multiplyScalar(halfWidth);

      const base = this.head * 12;

      const lx = _vUp.x * yLift;
      const ly = _vUp.y * yLift;
      const lz = _vUp.z * yLift;

      posArr[base] = prev.x - _vSide.x + lx;
      posArr[base + 1] = prev.y - _vSide.y + ly;
      posArr[base + 2] = prev.z - _vSide.z + lz;

      posArr[base + 3] = prev.x + _vSide.x + lx;
      posArr[base + 4] = prev.y + _vSide.y + ly;
      posArr[base + 5] = prev.z + _vSide.z + lz;

      posArr[base + 6] = curr.x - _vSide.x + lx;
      posArr[base + 7] = curr.y - _vSide.y + ly;
      posArr[base + 8] = curr.z - _vSide.z + lz;

      posArr[base + 9] = curr.x + _vSide.x + lx;
      posArr[base + 10] = curr.y + _vSide.y + ly;
      posArr[base + 11] = curr.z + _vSide.z + lz;

      for (let v = 0; v < 4; v++) {
        const c = base + v * 3;
        colArr[c] = r;
        colArr[c + 1] = g;
        colArr[c + 2] = b;
      }

      prev.copy(curr);
      this.head = (this.head + 1) % this.maxQuads;
      added = true;
    }

    if (added) {
      this.posAttr.needsUpdate = true;
      this.colAttr.needsUpdate = true;
    }
  }

  clear() {
    this.posAttr.array.fill(0);
    this.colAttr.array.fill(0);
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.head = 0;
    this.prevActive.fill(0);
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}

export class ImpactSparks {
  constructor(scene, poolSize = 84) {
    this.scene = scene;
    this.poolSize = Math.max(1, poolSize | 0);
    this.cursor = 0;

    this.densityScale = 1.0;
    const sparkGeo = new THREE.CylinderGeometry(0.004, 0.019, 0.36, 7);
    sparkGeo.rotateX(Math.PI * 0.5);
    sparkGeo.translate(0, 0, -0.06);
    this.geometry = sparkGeo;
    this.material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, this.poolSize);
    const _sparkCol = new THREE.Color();
    for (let c = 0; c < this.poolSize; c++) {
      _sparkCol.setHex(c % 3 === 0 ? 0xfffce0 : (c % 3 === 1 ? 0xffc857 : 0xff6a18));
      this.mesh.setColorAt(c, _sparkCol);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    _mInst.makeScale(0.0001, 0.0001, 0.0001);
    this.particles = new Array(this.poolSize);
    for (let i = 0; i < this.poolSize; i++) {
      this.particles[i] = {
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.4,
      };
      this.mesh.setMatrixAt(i, _mInst);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.mesh);
  }

  emit(worldPos, normal, intensity = 1.0) {
    if (!worldPos || (this.densityScale ?? 1.0) <= 0) return;

    const k = Math.max(0, Math.min(2, intensity));
    const count = Math.max(3, Math.round((8 + Math.min(1, k) * 14) * (this.densityScale ?? 1.0)));

    if (normal && normal.lengthSq() > 1e-6) {
      _vNorm.copy(normal).normalize();
    } else {
      _vNorm.copy(_worldUp);
    }

    const ref = Math.abs(_vNorm.y) < 0.9 ? _worldUp : _altAxis;
    _vTan1.crossVectors(_vNorm, ref).normalize();
    _vTan2.crossVectors(_vNorm, _vTan1).normalize();

    for (let n = 0; n < count; n++) {
      const p = this.particles[this.cursor];
      this.cursor = (this.cursor + 1) % this.poolSize;

      p.active = true;
      p.pos.copy(worldPos);
      p.maxLife = 0.25 + Math.random() * 0.30;
      p.life = p.maxLife;

      const angle = Math.random() * Math.PI * 2;
      const spread = 0.35 + Math.random() * 0.85;
      const speed = 6 + Math.random() * 12;

      _vA.copy(_vTan1).multiplyScalar(Math.cos(angle) * spread);
      _vB.copy(_vTan2).multiplyScalar(Math.sin(angle) * spread);
      p.vel
        .copy(_vNorm)
        .multiplyScalar(0.55 + Math.random() * 0.75)
        .add(_vA)
        .add(_vB)
        .normalize()
        .multiplyScalar(speed);
      p.vel.y += 1.5 + Math.random() * 2.0;
    }
  }

  update(dt, groundY = 0) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const step = Math.min(dt, 0.05);

    const gravity = -19;
    const bounceRestitution = Math.sqrt(0.45);
    let dirty = false;

    for (let i = 0; i < this.poolSize; i++) {
      const p = this.particles[i];
      if (!p.active) continue;

      dirty = true;
      p.life -= step;

      if (p.life <= 0) {
        p.active = false;
        _mInst.makeScale(0.0001, 0.0001, 0.0001);
        this.mesh.setMatrixAt(i, _mInst);
        continue;
      }

      p.vel.y += gravity * step;
      p.pos.addScaledVector(p.vel, step);

      if (p.pos.y < groundY) {
        p.pos.y = groundY;
        if (p.vel.y < 0) {
          p.vel.y = -p.vel.y * bounceRestitution;
          p.vel.x *= 0.82;
          p.vel.z *= 0.82;
        }
      }

      const t = p.life / p.maxLife;
      const thickness = 0.35 + 0.65 * t;
      const length = Math.max(0.25, t * (0.65 + p.vel.length() * 0.04));
      _vScale.set(thickness, thickness, length);

      const velLenSq = p.vel.lengthSq();
      if (velLenSq > 1e-6) {
        _vTarget.copy(p.pos).add(p.vel);
        const upAxis = (Math.abs(p.vel.y) / Math.sqrt(velLenSq) > 0.98) ? _altAxis : _worldUp;
        _mRot.lookAt(_vTarget, p.pos, upAxis);
        _quat.setFromRotationMatrix(_mRot);
      } else {
        _quat.identity();
      }

      _mInst.compose(p.pos, _quat, _vScale);
      this.mesh.setMatrixAt(i, _mInst);
    }

    if (dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  clear() {
    _mInst.makeScale(0.0001, 0.0001, 0.0001);
    for (let i = 0; i < this.poolSize; i++) {
      this.particles[i].active = false;
      this.particles[i].life = 0;
      this.mesh.setMatrixAt(i, _mInst);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.mesh);
    this.geometry.dispose();
    this.material.dispose();
  }
}
