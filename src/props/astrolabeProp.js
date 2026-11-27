import * as THREE from 'three';
import { gltfLoader, fitModelToAnchor } from './propUtils.js';

export function createAstrolabeProp(scene, anchor, initialTheme) {
  let model = null;
  let ringMiddle = null;
  let ringInner = null;
  let coreMesh = null;
  let coreMat = null;
  const spinVel = { x: 0, y: 0 };

  // Build 1 reusable static unit tube along +Y (0 -> 1) and deform on GPU with zero allocations
  const unitCurve = new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0));
  const sharedTubeGeo = new THREE.TubeGeometry(unitCurve, 12, 0.0045, 5, false);

  const boltCount = 2;
  const lightningGroup = new THREE.Group();
  lightningGroup.visible = false;

  const bolts = Array.from({ length: boltCount }, () => {
    const uniforms = {
      uColor: { value: new THREE.Color(initialTheme.liquid).multiplyScalar(1.3) },
      uOpacity: { value: 0 },
      uSeed: { value: new THREE.Vector3(1.2, 3.4, 5.6) },
      uReach: { value: 0.18 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform vec3 uSeed;
        uniform float uReach;

        void main() {
          vec3 pos = position;
          float t = clamp(pos.y, 0.0, 1.0);
          pos.y *= uReach;

          // Jagged procedural bolt displacement anchored at t=0 and t=1
          float env = sin(t * 3.14159265);
          float jx = sin(t * 19.0 + uSeed.x) * cos(t * 11.0 + uSeed.y);
          float jz = cos(t * 17.0 + uSeed.y) * sin(t * 13.0 + uSeed.z);
          pos.x += jx * env * 0.022;
          pos.z += jz * env * 0.022;

          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;

        void main() {
          gl_FragColor = vec4(uColor, uOpacity);
        }
      `,
    });

    const mesh = new THREE.Mesh(sharedTubeGeo, mat);
    mesh.frustumCulled = false;
    lightningGroup.add(mesh);
    return { mesh, uniforms };
  });

  let nextBurstTimer = 1.4;
  let burstRemaining = 0;
  let flickerTimer = 0;
  let arcSurge = 0;

  function updateLightning(radius = 0.18, opacity = 0.42) {
    for (let b = 0; b < boltCount; b++) {
      const { mesh, uniforms } = bolts[b];
      mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      );
      uniforms.uSeed.value.set(Math.random() * 50, Math.random() * 50, Math.random() * 50);
      uniforms.uReach.value = radius * (0.7 + Math.random() * 0.35);
      uniforms.uOpacity.value = opacity;
    }
  }

  gltfLoader.load('./astrolabe.glb', (gltf) => {
    model = gltf.scene;
    model.traverse((child) => {
      const cleanName = child.name.toLowerCase().replace(/\.\d+$/, '');
      if (cleanName === 'ring_middle') ringMiddle = child;
      else if (cleanName === 'ring_inner') ringInner = child;
      else if (cleanName === 'core_star') coreMesh = child;

      if (child.isMesh && child.material) {
        if (cleanName === 'core_star' || child.material.emissive.getHex() !== 0x000000) {
          coreMesh = child;
          coreMat = child.material;
          coreMat.color.setHex(initialTheme.liquid);
          coreMat.emissive.setHex(initialTheme.liquid);
          coreMat.emissiveIntensity = initialTheme.intensity * 0.55;
          coreMat.roughness = 0.25;
          coreMat.metalness = 0.35;

          const wireCage = new THREE.LineSegments(
            new THREE.WireframeGeometry(child.geometry),
            new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
          );
          wireCage.scale.setScalar(1.03);
          child.add(wireCage);
        } else if (child.material.metalness > 0.5) {
          child.material.envMapIntensity = 0.9;
        }
      }
    });

    fitModelToAnchor(model, anchor, 1.35);

    if (coreMesh) {
      const coreWorldPos = new THREE.Vector3();
      model.updateMatrixWorld(true);
      new THREE.Box3().setFromObject(coreMesh).getCenter(coreWorldPos);
      lightningGroup.position.copy(coreWorldPos);
      updateLightning(0.18, 0.42);
      scene.add(lightningGroup);
    }

    scene.add(model);
  });

  function raycast(raycaster) {
    return model ? raycaster.intersectObject(model, true).length > 0 : false;
  }

  function applyDrag(dx, dy) {
    spinVel.y = dx * 0.016;
    spinVel.x = dy * 0.016;
    if (ringMiddle) {
      ringMiddle.rotation.y += spinVel.y;
      ringMiddle.rotation.x += spinVel.x * 0.7;
    }
    if (ringInner) {
      ringInner.rotation.z -= spinVel.y * 1.3;
      ringInner.rotation.x += spinVel.x * 1.2;
    }
    if (Math.hypot(dx, dy) > 2 && burstRemaining <= 0) {
      burstRemaining = 0.25;
      flickerTimer = 0.12;
    }
  }

  function setTheme(theme) {
    if (coreMat) {
      coreMat.color.setHex(theme.liquid);
      coreMat.emissive.setHex(theme.liquid);
      coreMat.emissiveIntensity = theme.intensity * 0.55;
    }
    bolts.forEach(({ uniforms }) => {
      uniforms.uColor.value.setHex(theme.liquid).multiplyScalar(1.45);
    });
    arcSurge = 0.65;
    burstRemaining = 0.55;
    lightningGroup.visible = true;
    updateLightning(0.24, 0.62);
  }

  function getPosition() {
    return model ? model.position : anchor;
  }

  function update(delta, elapsed, theme, isHovered, isFocused, isDragged) {
    const speed = isHovered ? 1.85 : 1.0;

    if (!isDragged) {
      if (ringMiddle) {
        ringMiddle.rotation.x -= 0.65 * delta * speed - spinVel.x * 0.7;
        ringMiddle.rotation.y += 0.35 * delta * speed + spinVel.y;
      }
      if (ringInner) {
        ringInner.rotation.z += 0.95 * delta * speed - spinVel.y * 1.3;
        ringInner.rotation.x += 0.55 * delta * speed + spinVel.x * 1.2;
      }
      spinVel.x *= 0.92;
      spinVel.y *= 0.92;
    }

    if (coreMesh) {
      coreMesh.rotation.y -= 0.8 * delta * speed;
      coreMesh.rotation.x += 0.4 * delta * speed;

      arcSurge = Math.max(0, arcSurge - delta * 1.4);
      const isActive = isHovered || isFocused;

      if (burstRemaining > 0) {
        burstRemaining -= delta;
        flickerTimer += delta;
        if (flickerTimer >= 0.11) {
          flickerTimer = 0;
          if (Math.random() > 0.3) {
            lightningGroup.visible = true;
            updateLightning(isActive || arcSurge > 0 ? 0.23 : 0.18, isActive ? 0.62 : 0.42);
          } else {
            lightningGroup.visible = false;
          }
        }
        if (burstRemaining <= 0) {
          lightningGroup.visible = false;
          nextBurstTimer = isActive ? 0.8 + Math.random() * 1.2 : 1.8 + Math.random() * 2.6;
        }
      } else {
        nextBurstTimer -= delta;
        if (nextBurstTimer <= 0) {
          burstRemaining = 0.22 + Math.random() * 0.22;
          flickerTimer = 0.12;
        }
      }
    }

    if (coreMat) {
      const baseAstro = theme.intensity * 0.55;
      const hoverAstro = isHovered ? baseAstro * 1.3 : baseAstro;
      coreMat.emissiveIntensity = THREE.MathUtils.lerp(
        coreMat.emissiveIntensity,
        hoverAstro + Math.sin(elapsed * 3.0) * 0.08,
        0.1
      );
    }
  }

  return { raycast, applyDrag, setTheme, getPosition, update };
}
