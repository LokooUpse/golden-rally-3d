import * as THREE from 'three';

const PROTECTED_KEYWORDS = [
  'wheel', 'tire', 'rim', 'hub', 'steer', 'needle', 'gauge',
  'cockpit', 'mirror', 'led', 'light', 'lamp', 'brake', 'tail',
  'wiper', 'exhaust', 'flame', 'mud', 'dirt', 'susp', 'door',
  'hood', 'trunk', 'wing_anim', 'antenna', 'body_dyn',
];

const NO_SHADOW_KEYWORDS = ['cockpit', 'mirror', 'gauge'];

const MIN_SHADOW_DIAGONAL = 0.36;

function hasKeyword(name, keywords) {
  if (!name) return false;
  const lower = name.toLowerCase();
  for (let i = 0; i < keywords.length; i++) {
    if (lower.includes(keywords[i])) return true;
  }
  return false;
}

function hasTransparentMaterial(material) {
  if (!material) return false;
  if (Array.isArray(material)) {
    return material.some((m) => m && m.transparent === true);
  }
  return material.transparent === true;
}

function isProtectedType(obj) {
  return Boolean(
    obj.isInstancedMesh ||
    obj.isSkinnedMesh ||
    obj.isPoints ||
    obj.isLine ||
    obj.isLight ||
    obj.isCamera
  );
}

function protectSubtree(node, protectedSet) {
  if (!node || typeof node.traverse !== 'function') return;
  node.traverse((child) => {
    protectedSet.add(child);
  });
}

function protectAncestors(node, root, protectedSet) {
  let curr = node;
  while (curr) {
    protectedSet.add(curr);
    if (curr === root) break;
    curr = curr.parent;
  }
}

function collectUserDataObjects(value, depth, visited, out) {
  if (!value || typeof value !== 'object' || depth < 0 || visited.has(value)) {
    return;
  }
  visited.add(value);

  if (value.isObject3D || value instanceof THREE.Object3D) {
    out.push(value);
    return;
  }

  if (depth === 0) return;

  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) {
      collectUserDataObjects(value[i], depth - 1, visited, out);
    }
    return;
  }

  const keys = Object.keys(value);
  for (let i = 0; i < keys.length; i++) {
    collectUserDataObjects(value[keys[i]], depth - 1, visited, out);
  }
}

function isInsideNoShadowBranch(node, root) {
  let curr = node;
  while (curr) {
    if (hasKeyword(curr.name, NO_SHADOW_KEYWORDS)) return true;
    if (curr === root) break;
    curr = curr.parent;
  }
  return false;
}

function countMeshesAndShadows(root) {
  let meshes = 0;
  let shadowCasters = 0;
  root.traverse((obj) => {
    if (obj.isMesh) {
      meshes++;
      if (obj.castShadow) shadowCasters++;
    }
  });
  return { meshes, shadowCasters };
}

export function optimizeCarMesh(carMesh, mergeStaticMeshesByMaterial = null) {
  const emptyStats = {
    beforeMeshes: 0,
    afterMeshes: 0,
    beforeShadowCasters: 0,
    afterShadowCasters: 0,
  };
  if (!carMesh) return emptyStats;

  const before = countMeshesAndShadows(carMesh);
  const protectedSet = new Set();

  if (carMesh.userData && typeof carMesh.userData === 'object') {
    const refs = [];
    collectUserDataObjects(carMesh.userData, 2, new WeakSet(), refs);
    for (let i = 0; i < refs.length; i++) {
      const refObj = refs[i];
      if (refObj.isMesh) {
        protectedSet.add(refObj);
      } else if (refObj.children && refObj.children.length <= 14) {
        protectSubtree(refObj, protectedSet);
      }
      protectAncestors(refObj, carMesh, protectedSet);
    }
  }

  const sizeVec = new THREE.Vector3();
  carMesh.traverse((obj) => {
    if (hasKeyword(obj.name, PROTECTED_KEYWORDS)) {
      protectSubtree(obj, protectedSet);
    }
    if (isProtectedType(obj)) {
      protectedSet.add(obj);
    }
    if (obj.isMesh && hasTransparentMaterial(obj.material)) {
      protectedSet.add(obj);
    }
  });

  carMesh.traverse((obj) => {
    if (!obj.isMesh || !obj.castShadow) return;

    if (isInsideNoShadowBranch(obj, carMesh)) {
      obj.castShadow = false;
      return;
    }

    const geo = obj.geometry;
    if (!geo) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (geo.boundingBox) {
      const diagonal = geo.boundingBox.getSize(sizeVec).length();
      if (diagonal < MIN_SHADOW_DIAGONAL) {
        obj.castShadow = false;
      }
    }
  });

  if (typeof mergeStaticMeshesByMaterial === 'function') {
    try {
      const batchTargets = [carMesh];
      carMesh.traverse((obj) => {
        if (obj !== carMesh && obj.isGroup && obj.children.length > 16 && !hasKeyword(obj.name, PROTECTED_KEYWORDS)) {
          batchTargets.push(obj);
        }
      });
      for (const tgt of batchTargets) {
        mergeStaticMeshesByMaterial(tgt, (obj) => protectedSet.has(obj));
      }
    } catch (err) {
      console.warn('[CarMeshOptimizer] Static batching skipped:', err);
    }
  }

  const after = countMeshesAndShadows(carMesh);
  const stats = {
    beforeMeshes: before.meshes,
    afterMeshes: after.meshes,
    beforeShadowCasters: before.shadowCasters,
    afterShadowCasters: after.shadowCasters,
  };
  carMesh.userData.optStats = stats;
  return stats;
}
