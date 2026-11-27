import * as THREE from 'three';

export function createStonePedestal(
  initialHexColor,
  initialIntensity = 1.05,
  initialOuterIntensity = 0.82
) {
  const group = new THREE.Group();

  // Carved stone material
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x2c2e35,
    roughness: 0.88,
    metalness: 0.08,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e47,
    roughness: 0.72,
    metalness: 0.15,
  });

  // 1. Wide Octagonal Base Plinth
  const baseGeo = new THREE.CylinderGeometry(1.35, 1.5, 0.24, 8);
  const baseMesh = new THREE.Mesh(baseGeo, stoneMat);
  baseMesh.position.y = -0.52;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 2. Stepped Middle Collar
  const midGeo = new THREE.CylinderGeometry(1.05, 1.2, 0.18, 8);
  const midMesh = new THREE.Mesh(midGeo, trimMat);
  midMesh.position.y = -0.32;
  midMesh.receiveShadow = true;
  group.add(midMesh);

  // 3. Top Altar Slab (top surface sits at y = -0.15)
  const topGeo = new THREE.CylinderGeometry(1.15, 1.05, 0.16, 16);
  const topMesh = new THREE.Mesh(topGeo, stoneMat);
  topMesh.position.y = -0.23;
  topMesh.receiveShadow = true;
  group.add(topMesh);

  // Shared glowing material: fog: false keeps the back half of the ring evenly lit
  const glowRingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialHexColor),
    emissive: new THREE.Color(initialHexColor),
    emissiveIntensity: initialIntensity * 1.15,
    roughness: 0.35,
    metalness: 0.2,
    side: THREE.DoubleSide,
    fog: false,
  });

  // 4. Inner Alchemical Rune Ring inlaid on top of the stone
  const innerRingGeo = new THREE.RingGeometry(0.71, 0.79, 64);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, glowRingMat);
  innerRingMesh.position.y = -0.148;
  group.add(innerRingMesh);

  // 5. Softer Colored Glow Light illuminating the top of the stone altar
  const glowLight = new THREE.PointLight(initialHexColor, 1.1, 3.2);
  glowLight.position.set(0, 0.12, 0);
  group.add(glowLight);

  // 6. Floor Disc beneath the pedestal (radius = 2.6)
  const floorGeo = new THREE.CircleGeometry(2.6, 64);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x141418,
    roughness: 0.95,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -0.64;
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // 7. Thinner Outer Colored Ring (opaque so bloom triggers gently at exact outerIntensity)
  // 7. Thin 3D Torus Ring keeps a round profile at grazing angles so the back 25% stays lit
  const outerRingMat = glowRingMat.clone();
  outerRingMat.emissiveIntensity = initialOuterIntensity;

  const outerFloorRingGeo = new THREE.TorusGeometry(2.585, 0.018, 12, 96);
  outerFloorRingGeo.rotateX(Math.PI / 2);
  const outerFloorRingMesh = new THREE.Mesh(outerFloorRingGeo, outerRingMat);
  outerFloorRingMesh.position.y = -0.625;
  group.add(outerFloorRingMesh);

  function setColor(hexColor, intensity = 1.05, outerIntensity = 0.82) {
    glowRingMat.color.setHex(hexColor);
    glowRingMat.emissive.setHex(hexColor);
    glowRingMat.emissiveIntensity = intensity * 1.15;

    outerRingMat.color.setHex(hexColor);
    outerRingMat.emissive.setHex(hexColor);
    outerRingMat.emissiveIntensity = outerIntensity;

    glowLight.color.setHex(hexColor);
  }

  return { group, setColor, glowLight };
}
