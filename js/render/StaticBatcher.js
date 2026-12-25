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

/**
 * Merges static non-instanced child meshes under `rootGroup` grouped by material + shadow flags.
 * Any node for which `isProtected(node)` returns true (and its entire subtree) is left completely untouched.
 *
 * @param {THREE.Object3D} rootGroup
 * @param {(node: THREE.Object3D) => boolean} [isProtected]
 * @returns {{ before: number, after: number, mergedGroups: number }}
 */
export function mergeStaticMeshesByMaterial(rootGroup, isProtected = null) {
  if (!rootGroup) return { before: 0, after: 0, mergedGroups: 0 };

  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const localMat = new THREE.Matrix4();

  const buckets = new Map();
  let candidateCount = 0;

  function walk(node) {
    if (node !== rootGroup && isProtected && isProtected(node)) {
      return true; // Skip entire protected/animated subtree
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
      node.geometry.attributes &&
      node.geometry.attributes.position &&
      node.material &&
      !Array.isArray(node.material) &&
      !node.morphTargetInfluences
    ) {
      candidateCount++;
      const mat = node.material;
      const hasUv = !!node.geometry.attributes.uv;
      const hasCol = !!node.geometry.attributes.color;
      const key = `${mat.uuid}|${node.castShadow ? 1 : 0}|${node.receiveShadow ? 1 : 0}|${node.renderOrder || 0}|${hasUv ? 1 : 0}|${hasCol ? 1 : 0}`;
      let b = buckets.get(key);
      if (!b) {
        b = {
          material: mat,
          castShadow: !!node.castShadow,
          receiveShadow: !!node.receiveShadow,
          renderOrder: node.renderOrder || 0,
          meshes: [],
        };
        buckets.set(key, b);
      }
      b.meshes.push(node);
    }
    return hasProtectedDescendant;
  }

  walk(rootGroup);

  let mergedGroups = 0;
  let removedCount = 0;

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) continue;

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
          holder.position.copy(m.position);
          holder.quaternion.copy(m.quaternion);
          holder.scale.copy(m.scale);
          for (let ci = 0; ci < keepChildren.length; ci++) holder.add(keepChildren[ci]);
          m.parent.add(holder);
        }
      }
      if (m.parent) m.parent.remove(m);
      if (m.geometry && !m.geometry.userData?._shared) {
        m.geometry.dispose();
      }
      removedCount++;
    }
    mergedGroups++;
  }

  return {
    before: candidateCount,
    after: candidateCount - removedCount + mergedGroups,
    mergedGroups,
  };
}
