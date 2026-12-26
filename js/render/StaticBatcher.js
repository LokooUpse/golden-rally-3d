/**
 * GOLDEN HARVEST RALLY 3D — StaticBatcher.js
 * Zero-dependency BufferGeometry static mesh merger grouped by (material, castShadow, receiveShadow).
 * Cuts hundreds of procedural sub-meshes into a handful of draw calls while preserving animated subtrees.
 */
import * as THREE from 'three';

function mergeGeometriesSimple(geos) {
  let totalVerts = 0;
  let hasUv = true;
  let hasColor = true;
  for (let i = 0; i < geos.length; i++) {
    const g = geos[i];
    const pos = g.attributes.position;
    if (!pos) continue;
    totalVerts += pos.count;
    if (!g.attributes.uv) hasUv = false;
    if (!g.attributes.color) hasColor = false;
  }
  if (totalVerts === 0) return null;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
  const colors = hasColor ? new Float32Array(totalVerts * 3) : null;

  let offset = 0;
  for (let i = 0; i < geos.length; i++) {
    const g = geos[i];
    const pos = g.attributes.position;
    if (!pos) continue;
    const count = pos.count;

    // Copy position
    if (pos.array instanceof Float32Array && pos.itemSize === 3 && !pos.isInterleavedBufferAttribute) {
      positions.set(pos.array.subarray(0, count * 3), offset * 3);
    } else {
      for (let v = 0; v < count; v++) {
        positions[(offset + v) * 3] = pos.getX(v);
        positions[(offset + v) * 3 + 1] = pos.getY(v);
        positions[(offset + v) * 3 + 2] = pos.getZ(v);
      }
    }

    // Copy normal
    const norm = g.attributes.normal;
    if (norm) {
      if (norm.array instanceof Float32Array && norm.itemSize === 3 && !norm.isInterleavedBufferAttribute) {
        normals.set(norm.array.subarray(0, count * 3), offset * 3);
      } else {
        for (let v = 0; v < count; v++) {
          normals[(offset + v) * 3] = norm.getX(v);
          normals[(offset + v) * 3 + 1] = norm.getY(v);
          normals[(offset + v) * 3 + 2] = norm.getZ(v);
        }
      }
    } else {
      for (let v = 0; v < count; v++) {
        normals[(offset + v) * 3 + 1] = 1;
      }
    }

    if (uvs) {
      const uv = g.attributes.uv;
      for (let v = 0; v < count; v++) {
        uvs[(offset + v) * 2] = uv.getX(v);
        uvs[(offset + v) * 2 + 1] = uv.getY(v);
      }
    }

    if (colors) {
      const col = g.attributes.color;
      for (let v = 0; v < count; v++) {
        colors[(offset + v) * 3] = col.getX(v);
        colors[(offset + v) * 3 + 1] = col.getY(v);
        colors[(offset + v) * 3 + 2] = col.getZ(v);
      }
    }

    offset += count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (colors) out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

function getTextureKey(tex) {
  if (!tex) return '0';
  // Deduplicate tiny DataTextures such as 4x1 toon gradient maps created per-prop
  if (tex.isDataTexture && tex.image && tex.image.data && tex.image.data.length <= 64) {
    const d = tex.image.data;
    let sig = `dt:${tex.image.width}x${tex.image.height}:${tex.minFilter}:${tex.magFilter}:`;
    for (let i = 0; i < d.length; i++) {
      sig += d[i].toString(16).padStart(2, '0');
    }
    return sig;
  }
  return tex.uuid;
}

function getMaterialMergeKey(mat) {
  if (!mat) return 'null';
  const defaultOnBeforeCompile = THREE.Material && THREE.Material.prototype
    ? THREE.Material.prototype.onBeforeCompile
    : null;
  const hasCustomCompile = typeof mat.onBeforeCompile === 'function' && mat.onBeforeCompile !== defaultOnBeforeCompile;
  const hasCustomCacheKey = typeof mat.customProgramCacheKey === 'function' &&
    THREE.Material && THREE.Material.prototype &&
    mat.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey;
  const isCustomShader = !!(mat.isShaderMaterial || mat.isRawShaderMaterial || mat.uniforms);
  // Fix: MeshStandardMaterial defaults to emissiveIntensity=1 even when emissive=0x000000!
  // Only bypass batching for custom shaders/onBeforeCompile; include emissiveIntensity in the merge key instead.
  if (hasCustomCompile || hasCustomCacheKey || isCustomShader) {
    return `unique:${mat.uuid}`;
  }

  const type = mat.type || (mat.constructor && mat.constructor.name) || 'Material';
  const colorHex = mat.color && typeof mat.color.getHexString === 'function' ? mat.color.getHexString() : 'none';
  const emissiveHex = mat.emissive && typeof mat.emissive.getHexString === 'function' ? mat.emissive.getHexString() + ':' + (mat.emissiveIntensity ?? 1).toFixed(2) : 'none';
  const roughness = typeof mat.roughness === 'number' ? mat.roughness.toFixed(4) : '';
  const metalness = typeof mat.metalness === 'number' ? mat.metalness.toFixed(4) : '';
  const opacity = typeof mat.opacity === 'number' ? mat.opacity.toFixed(4) : '1';
  const transparent = mat.transparent ? 1 : 0;
  const alphaTest = typeof mat.alphaTest === 'number' ? mat.alphaTest.toFixed(4) : '0';
  const side = mat.side ?? 0;
  const depthWrite = mat.depthWrite === false ? 0 : 1;
  const depthTest = mat.depthTest === false ? 0 : 1;
  const fog = mat.fog === false ? 0 : 1;
  const flatShading = mat.flatShading ? 1 : 0;
  const vertexColors = mat.vertexColors ? 1 : 0;
  const wireframe = mat.wireframe ? 1 : 0;

  const maps = [
    getTextureKey(mat.map),
    getTextureKey(mat.emissiveMap),
    getTextureKey(mat.normalMap),
    getTextureKey(mat.roughnessMap),
    getTextureKey(mat.metalnessMap),
    getTextureKey(mat.gradientMap),
    getTextureKey(mat.envMap),
    getTextureKey(mat.alphaMap),
    getTextureKey(mat.aoMap),
    getTextureKey(mat.bumpMap),
  ].join(',');

  const po = mat.polygonOffset ? `${mat.polygonOffsetFactor || 0}:${mat.polygonOffsetUnits || 0}` : 0;
  const bl = mat.blending ?? 1;
  const tm = mat.toneMapped === false ? 0 : 1;
  const cc = typeof mat.clearcoat === 'number' ? mat.clearcoat.toFixed(3) : '';
  const ccr = typeof mat.clearcoatRoughness === 'number' ? mat.clearcoatRoughness.toFixed(3) : '';
  const envI = typeof mat.envMapIntensity === 'number' ? mat.envMapIntensity.toFixed(3) : '';
  const cw = mat.colorWrite === false ? 0 : 1;
  const ss = mat.shadowSide ?? 'n';
  return `${type}|c:${colorHex}|e:${emissiveHex}|r:${roughness}|m:${metalness}|o:${opacity}|t:${transparent}|a:${alphaTest}|s:${side}|dw:${depthWrite}|dt:${depthTest}|f:${fog}|fs:${flatShading}|vc:${vertexColors}|wf:${wireframe}|po:${po}|bl:${bl}|tm:${tm}|cc:${cc}|ccr:${ccr}|ei:${envI}|cw:${cw}|ss:${ss}|tex:${maps}`;
}

/**
 * Merges static non-instanced child meshes under `rootGroup` grouped by structurally identical material + shadow flags.
 * Any node for which `isProtected(node)` returns true (or has `userData.noMerge`) and its entire subtree is left completely untouched.
 *
 * @param {THREE.Object3D} rootGroup
 * @param {(node: THREE.Object3D) => boolean} [isProtected]
 * @returns {{ before: number, after: number, mergedGroups: number, dedupedMaterials: number }}
 */
export function mergeStaticMeshesByMaterial(rootGroup, isProtected = null, options = null) {
  if (!rootGroup) return { before: 0, after: 0, mergedGroups: 0, dedupedMaterials: 0 };
  if (
    !rootGroup.visible ||
    (rootGroup.userData && (rootGroup.userData.noMerge || rootGroup.userData.animated || rootGroup.userData.isDynamic)) ||
    (isProtected && isProtected(rootGroup))
  ) {
    return { before: 0, after: 0, mergedGroups: 0, dedupedMaterials: 0 };
  }

  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const localMat = new THREE.Matrix4();
  const chunkSize = (options && options.chunkSize > 0) ? Number(options.chunkSize) : 0;
  const _tmpCenter = new THREE.Vector3();

  const buckets = new Map();
  const matKeyCache = new Map();
  let candidateCount = 0;

  const geoRefCount = new Map();
  rootGroup.traverse((n) => {
    if (n.isMesh && n.geometry) {
      geoRefCount.set(n.geometry, (geoRefCount.get(n.geometry) || 0) + 1);
    }
  });

  function isMergeableGeometry(geo) {
    const attrs = geo && geo.attributes;
    if (!attrs || !attrs.position) return false;
    for (const key in attrs) {
      if (key !== 'position' && key !== 'normal' && key !== 'uv' && key !== 'color') return false;
      const a = attrs[key];
      if (!a || a.isInterleavedBufferAttribute) return false;
    }
    if (attrs.position.itemSize !== 3) return false;
    if (attrs.normal && attrs.normal.itemSize !== 3) return false;
    if (attrs.uv && attrs.uv.itemSize !== 2) return false;
    if (attrs.color && attrs.color.itemSize !== 3) return false;
    return true;
  }

  function walk(node) {
    if (node !== rootGroup) {
      if (!node.visible) return true;
      if (node.userData && (node.userData.noMerge || node.userData.animated || node.userData.isDynamic)) {
        return true;
      }
      if (isProtected && isProtected(node)) {
        return true; // Skip entire protected/animated subtree
      }
    }
    // Recurse into children FIRST so child outlines/sub-meshes are collected before parent
    const children = node.children;
    let hasProtectedDescendant = false;
    if (children && children.length) {
      for (let i = 0; i < children.length; i++) {
        if (walk(children[i])) hasProtectedDescendant = true;
      }
    }
    if (
      node !== rootGroup &&
      !hasProtectedDescendant &&
      node.isMesh &&
      !node.isInstancedMesh &&
      !node.isSkinnedMesh &&
      node.visible &&
      node.geometry &&
      isMergeableGeometry(node.geometry) &&
      node.material &&
      !Array.isArray(node.material) &&
      !node.morphTargetInfluences
    ) {
      candidateCount++;
      const mat = node.material;
      let matKey = matKeyCache.get(mat.uuid);
      if (matKey === undefined) {
        matKey = getMaterialMergeKey(mat);
        matKeyCache.set(mat.uuid, matKey);
      }
      const hasUv = !!node.geometry.attributes.uv;
      const hasCol = !!node.geometry.attributes.color;
      let chunkSuffix = '';
      if (chunkSize > 0) {
        if (!node.geometry.boundingSphere) node.geometry.computeBoundingSphere();
        if (node.geometry.boundingSphere) {
          _tmpCenter.copy(node.geometry.boundingSphere.center).applyMatrix4(node.matrixWorld);
        } else {
          _tmpCenter.setFromMatrixPosition(node.matrixWorld);
        }
        const cx = Math.floor(_tmpCenter.x / chunkSize);
        const cz = Math.floor(_tmpCenter.z / chunkSize);
        chunkSuffix = `|c${cx},${cz}`;
      }
      const key = `${matKey}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}|${node.renderOrder || 0}|${hasUv ? 1 : 0}|${hasCol ? 1 : 0}${chunkSuffix}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          material: mat,
          seenMatUuids: new Set([mat.uuid]),
          castShadow: !!node.castShadow,
          receiveShadow: !!node.receiveShadow,
          renderOrder: node.renderOrder || 0,
          meshes: [],
        };
        buckets.set(key, b);
      } else {
        b.seenMatUuids.add(mat.uuid);
      }
      b.meshes.push(node);
    }
    return hasProtectedDescendant;
  }

  walk(rootGroup);

  let mergedGroups = 0;
  let removedCount = 0;
  let dedupedMaterials = 0;

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;
    if (b.seenMatUuids && b.seenMatUuids.size > 1) {
      dedupedMaterials += b.seenMatUuids.size - 1;
    }

    const prepared = [];
    for (let i = 0; i < b.meshes.length; i++) {
      const m = b.meshes[i];
      localMat.multiplyMatrices(invRoot, m.matrixWorld);
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(localMat);

      // If transform has negative determinant (mirrored scale), flip triangle winding
      if (localMat.determinant() < 0) {
        const pos = g.attributes.position;
        const norm = g.attributes.normal;
        const uv = g.attributes.uv;
        const col = g.attributes.color;
        const count = pos.count;
        for (let v = 0; v + 2 < count; v += 3) {
          // Swap vertex v+1 and v+2
          for (let k = 0; k < 3; k++) {
            const i1 = (v + 1) * 3 + k;
            const i2 = (v + 2) * 3 + k;
            let tmp = pos.array[i1]; pos.array[i1] = pos.array[i2]; pos.array[i2] = tmp;
            if (norm) { tmp = norm.array[i1]; norm.array[i1] = norm.array[i2]; norm.array[i2] = tmp; }
            if (col) { tmp = col.array[i1]; col.array[i1] = col.array[i2]; col.array[i2] = tmp; }
          }
          if (uv) {
            for (let k = 0; k < 2; k++) {
              const i1 = (v + 1) * 2 + k;
              const i2 = (v + 2) * 2 + k;
              const tmp = uv.array[i1]; uv.array[i1] = uv.array[i2]; uv.array[i2] = tmp;
            }
          }
        }
      }
      prepared.push(g);
    }

    const mergedGeo = mergeGeometriesSimple(prepared);
    for (let i = 0; i < prepared.length; i++) prepared[i].dispose();
    if (!mergedGeo) continue;

    const mergedMesh = new THREE.Mesh(mergedGeo, b.material);
    mergedMesh.name = `Batched_${b.material.name || b.material.type}`;
    mergedMesh.castShadow = b.castShadow;
    mergedMesh.receiveShadow = b.receiveShadow;
    mergedMesh.renderOrder = b.renderOrder;
    rootGroup.add(mergedMesh);

    for (let i = 0; i < b.meshes.length; i++) {
      const m = b.meshes[i];
      if (m.children && m.children.length > 0) {
        // Keep mesh transform node as empty Group if any non-merged child remains
        const keepChildren = m.children.slice();
        if (m.parent) {
          const holder = new THREE.Group();
          holder.name = m.name;
          holder.position.copy(m.position);
          holder.quaternion.copy(m.quaternion);
          holder.scale.copy(m.scale);
          holder.matrixAutoUpdate = m.matrixAutoUpdate;
          if (!m.matrixAutoUpdate) holder.matrix.copy(m.matrix);
          for (let ci = 0; ci < keepChildren.length; ci++) holder.add(keepChildren[ci]);
          m.parent.add(holder);
        }
      }
      if (m.parent) m.parent.remove(m);
      if (m.geometry && !m.geometry.userData?._shared && !m.geometry.userData?.shared) {
        const rem = (geoRefCount.get(m.geometry) || 1) - 1;
        geoRefCount.set(m.geometry, rem);
        if (rem <= 0) m.geometry.dispose();
      }
      removedCount++;
    }
    mergedGroups++;
  }

  return {
    before: candidateCount,
    after: candidateCount - removedCount + mergedGroups,
    mergedGroups,
    dedupedMaterials,
  };
}
