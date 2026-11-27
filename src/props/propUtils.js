import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const gltfLoader = new GLTFLoader();

export function fitModelToAnchor(model, anchor, targetSize, yOffset = 0, useMaxHorizontal = false) {
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = rawBox.getSize(new THREE.Vector3());
  const dimension = useMaxHorizontal ? Math.max(rawSize.x, rawSize.z) : rawSize.y;
  model.scale.setScalar(targetSize / (dimension || 1));

  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.set(
    anchor.x - center.x,
    anchor.y - box.min.y + yOffset,
    anchor.z - center.z
  );
  return box.getSize(new THREE.Vector3());
}
