import * as THREE from 'three';
import { gltfLoader, fitModelToAnchor } from './propUtils.js';

export function createPotionProp(scene, anchor, initialTheme, particleTexture) {
  let model = null;
  let liquidMesh = null;
  let liquidMaterial = null;
  let baseY = 0.05;

  const liquidUniforms = { uTime: { value: 0 }, uSlosh: { value: 0.22 } };
  const bubbleUniforms = {
    uTime: { value: 0 },
    uMap: { value: particleTexture },
    uMinY: { value: 0.15 },
    uSpanY: { value: 0.7 },
  };

  const bubbleCount = 24;
  const bubbleSeeds = new Float32Array(bubbleCount * 4); // [r, theta, speed, phase]
  const bubbleDummyPos = new Float32Array(bubbleCount * 3);

  const bubbleGeometry = new THREE.BufferGeometry();
  bubbleGeometry.setAttribute('position', new THREE.BufferAttribute(bubbleDummyPos, 3));
  bubbleGeometry.setAttribute('aSeed', new THREE.BufferAttribute(bubbleSeeds, 4));

  const bubbleMaterial = new THREE.ShaderMaterial({
    uniforms: bubbleUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uMinY;
      uniform float uSpanY;
      varying float vAlpha;

      void main() {
        float progress = fract(aSeed.w + uTime * aSeed.z);
        float y = uMinY + progress * uSpanY;
        float sway = sin(uTime * 4.0 + aSeed.w * 6.2831) * 0.02;
        vec3 pos = vec3(
          cos(aSeed.y) * aSeed.x + sway,
          y,
          sin(aSeed.y) * aSeed.x + sway
        );
        vAlpha = sin(progress * 3.14159265) * 0.85;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = 0.045 * (280.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(vec3(1.8), tex.a * vAlpha);
      }
    `,
  });

  const bubblePoints = new THREE.Points(bubbleGeometry, bubbleMaterial);

  gltfLoader.load('./potion.glb', (gltf) => {
    model = gltf.scene;
    let maxR = 0.45;

    model.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      if (child.material.metalness > 0.5) {
        child.material.roughness = 0.45;
        child.material.envMapIntensity = 0.65;
      }
      if (child.material.emissive.getHex() !== 0x000000) {
        liquidMesh = child;
        liquidMaterial = child.material;
        liquidMaterial.color.setHex(initialTheme.liquid).multiplyScalar(0.25);
        liquidMaterial.emissive.setHex(initialTheme.liquid);
        liquidMaterial.emissiveIntensity = initialTheme.intensity;

        liquidMaterial.onBeforeCompile = (shader) => {
          shader.uniforms.uTime = liquidUniforms.uTime;
          shader.uniforms.uSlosh = liquidUniforms.uSlosh;
          shader.vertexShader = `
            uniform float uTime;
            uniform float uSlosh;
            ${shader.vertexShader}
          `.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            float wave = sin(position.x * 6.0 + uTime * 4.5) * cos(position.z * 6.0 + uTime * 3.8) * 0.03 * uSlosh;
            float tilt = sin(uTime * 2.5) * position.x * 0.045 * uSlosh;
            transformed.y += wave + tilt;
            `
          );
        };

        liquidMesh.geometry.computeBoundingBox();
        const lBox = liquidMesh.geometry.boundingBox;
        const minY = lBox.min.y + (lBox.max.y - lBox.min.y) * 0.12;
        const maxY = lBox.max.y - (lBox.max.y - lBox.min.y) * 0.08;
        bubbleUniforms.uMinY.value = minY;
        bubbleUniforms.uSpanY.value = maxY - minY;
        maxR = Math.max(lBox.max.x, lBox.max.z) * 0.65;
      }
    });

    fitModelToAnchor(model, anchor, 1.15, 0.06);
    baseY = model.position.y;

    for (let i = 0; i < bubbleCount; i++) {
      bubbleSeeds[i * 4] = Math.random() * maxR;
      bubbleSeeds[i * 4 + 1] = Math.random() * Math.PI * 2;
      bubbleSeeds[i * 4 + 2] = 0.35 + Math.random() * 0.45;
      bubbleSeeds[i * 4 + 3] = Math.random();
    }
    bubbleGeometry.attributes.aSeed.needsUpdate = true;

    (liquidMesh || model).add(bubblePoints);
    scene.add(model);
  });

  function raycast(raycaster) {
    return model ? raycaster.intersectObject(model, true).length > 0 : false;
  }

  function setTheme(theme) {
    if (liquidMaterial) {
      liquidMaterial.color.setHex(theme.liquid).multiplyScalar(0.25);
      liquidMaterial.emissive.setHex(theme.liquid);
    }
    liquidUniforms.uSlosh.value = 4;
  }

  function getPosition() {
    return model ? model.position : anchor;
  }

  function update(delta, elapsed, theme, isHovered) {
    if (!model) return;

    model.rotation.y += 0.5 * delta;
    model.position.y = baseY + Math.sin(elapsed * 2) * 0.06;
    bubbleUniforms.uTime.value = elapsed;

    if (liquidMaterial) {
      const target = isHovered ? theme.intensity * 1.2 : theme.intensity;
      liquidMaterial.emissiveIntensity = THREE.MathUtils.lerp(liquidMaterial.emissiveIntensity, target, 0.1);
    }
    if (liquidMesh) {
      liquidUniforms.uTime.value = elapsed;
      const targetSlosh = isHovered ? 0.85 : 0.6;
      liquidUniforms.uSlosh.value = THREE.MathUtils.lerp(liquidUniforms.uSlosh.value, targetSlosh, 0.04);
    }
  }

  return { raycast, setTheme, getPosition, update };
}
