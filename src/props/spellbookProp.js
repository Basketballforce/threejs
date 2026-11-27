import * as THREE from 'three';
import { gltfLoader, fitModelToAnchor } from './propUtils.js';

function createGoldCornerBracket(goldMat) {
  const shape = new THREE.Shape();
  const len = 0.16;
  const width = 0.036;
  shape.moveTo(0, 0);
  shape.lineTo(len, 0);
  shape.lineTo(len, width);
  shape.quadraticCurveTo(width * 1.1, width * 1.1, width, len);
  shape.lineTo(0, len);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.003,
    bevelThickness: 0.003,
  });
  geo.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geo, goldMat);
}

function createSilkBookmark(bookSize) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, bookSize.y * 0.62, bookSize.z * 0.15),
    new THREE.Vector3(0.02, bookSize.y * 0.55, bookSize.z * 0.48),
    new THREE.Vector3(0.05, bookSize.y * 0.15, bookSize.z * 0.56),
    new THREE.Vector3(0.09, -0.06, bookSize.z * 0.62),
  ]);
  const ribbonGeo = new THREE.TubeGeometry(curve, 24, 0.018, 6, false);
  ribbonGeo.scale(1.8, 0.25, 1.0);
  return new THREE.Mesh(
    ribbonGeo,
    new THREE.MeshStandardMaterial({ color: 0x8b1e3f, roughness: 0.48, metalness: 0.12 })
  );
}

export function createSpellbookProp(scene, anchor, runePage) {
  let model = null;
  let pageOverlayMat = null;
  let magicCircleMesh = null;
  let magicCircleMat = null;
  let spinVelY = 0;

  gltfLoader.load('./spellbook.glb', (gltf) => {
    const rawBook = gltf.scene;
    rawBook.traverse((child) => {
      if (!child.isMesh || !child.material || child.material.metalness >= 0.5) return;
      const { r, g, b } = child.material.color;
      if (r > 0.25 || g > 0.25 || b > 0.25) {
        child.material.color.setHex(0x6e5a3e);
      }
      child.material.emissive.setHex(0x000000);
      child.material.emissiveIntensity = 0;
      child.material.roughness = 0.95;
      child.material.envMapIntensity = 0.15;
    });

    rawBook.rotation.y = Math.PI / 2;
    const bookSize = fitModelToAnchor(rawBook, new THREE.Vector3(0, 0, 0), 1.45, 0, true);

    model = new THREE.Group();
    model.add(rawBook);

    const goldCornerMat = new THREE.MeshStandardMaterial({
      color: 0xffc845,
      metalness: 0.92,
      roughness: 0.36,
      envMapIntensity: 0.85,
    });

    const halfW = bookSize.x * 0.488;
    const halfD = bookSize.z * 0.488;
    const cornerY = bookSize.y * 0.68;
    [
      { x: -halfW, z: halfD, rotY: 0 },
      { x: halfW, z: halfD, rotY: Math.PI / 2 },
      { x: halfW, z: -halfD, rotY: Math.PI },
      { x: -halfW, z: -halfD, rotY: -Math.PI / 2 },
    ].forEach((c) => {
      const bracket = createGoldCornerBracket(goldCornerMat);
      bracket.position.set(c.x, cornerY, c.z);
      bracket.rotation.y = c.rotY;
      model.add(bracket);
    });

    const pageWidth = bookSize.x * 0.86;
    const pageDepth = bookSize.z * 0.86;
    const pageOverlayGeo = new THREE.PlaneGeometry(pageWidth, pageDepth, 16, 2);
    pageOverlayGeo.rotateX(-Math.PI / 2);

    const posAttr = pageOverlayGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const normX = Math.abs(posAttr.getX(i)) / (pageWidth * 0.5);
      posAttr.setY(i, Math.sin(normX * Math.PI) * (bookSize.y * 0.18));
    }
    pageOverlayGeo.computeVertexNormals();

    pageOverlayMat = new THREE.MeshBasicMaterial({
      map: runePage.emissiveTexture,
      color: new THREE.Color(2.2, 2.2, 2.2),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pageOverlayMesh = new THREE.Mesh(pageOverlayGeo, pageOverlayMat);
    pageOverlayMesh.position.y = bookSize.y + 0.012;
    model.add(pageOverlayMesh);

    const circleSize = Math.min(pageWidth * 0.42, pageDepth * 0.65);
    const circleGeo = new THREE.PlaneGeometry(circleSize, circleSize);
    circleGeo.rotateX(-Math.PI / 2);

    magicCircleMat = new THREE.MeshBasicMaterial({
      map: runePage.circleTexture,
      color: new THREE.Color(2.2, 2.2, 2.2),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    magicCircleMesh = new THREE.Mesh(circleGeo, magicCircleMat);
    magicCircleMesh.position.set(pageWidth * 0.25, bookSize.y + 0.032, 0);
    model.add(magicCircleMesh);

    model.add(createSilkBookmark(bookSize));

    // Lock X tilt to lectern slope (0.18) and pivot Y in the lectern's tilted plane so it never clips
    model.position.copy(anchor);
    model.rotation.x = 0.18;
    model.rotation.y = 0.18;
    scene.add(model);
  });

  function raycast(raycaster) {
    return model ? raycaster.intersectObject(model, true).length > 0 : false;
  }

  function applyDrag(dx) {
    if (!model) return;
    spinVelY = dx * 0.008;
    model.rotation.y = THREE.MathUtils.clamp(model.rotation.y + spinVelY, -0.45, 0.75);
  }

  function getPosition() {
    return model ? model.position : anchor;
  }

  function update(delta, elapsed, isHovered, isDragged) {
    if (magicCircleMesh) magicCircleMesh.rotation.y += 0.35 * delta;

    if (pageOverlayMat && magicCircleMat) {
      const hoverBoost = isHovered ? 2.6 : 2.1 + Math.sin(elapsed * 2.5) * 0.25;
      pageOverlayMat.color.setScalar(hoverBoost);
      magicCircleMat.color.setScalar(hoverBoost * 1.1);
    }

    if (model && !isDragged && Math.abs(spinVelY) > 0.0001) {
      model.rotation.y = THREE.MathUtils.clamp(model.rotation.y + spinVelY, -0.45, 0.75);
      spinVelY *= 0.92;
    }
  }

  return { raycast, applyDrag, getPosition, update };
}
