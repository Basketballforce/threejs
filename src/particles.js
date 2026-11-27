import * as THREE from 'three';

export function createParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.7)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

export function createSanctumParticles(scene, workbench, initialParticleColor, particleTexture) {
  // 1. GPU-Driven Ambient Spiral & Spellbook Sparks (1 draw call, 0 CPU loops)
  const ambientUniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(...initialParticleColor) },
    uMap: { value: particleTexture },
  };

  const ambientMat = new THREE.ShaderMaterial({
    uniforms: ambientUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aParams; // [radius, angleOffset, speed, riseSpeed]
      attribute vec2 aBounds; // [minY, spanY]
      attribute float aSize;
      uniform float uTime;
      varying float vAlpha;

      void main() {
        vec3 anchor = position;
        float angle = aParams.y + uTime * aParams.z;
        float yProgress = mod(aParams.y + uTime * aParams.w, 1.0);
        float y = aBounds.x + yProgress * aBounds.y;
        float wobble = sin(uTime * 2.0 + aParams.y * 6.2831) * 0.06;

        vec3 worldPos = vec3(
          anchor.x + cos(angle) * (aParams.x + wobble),
          y,
          anchor.z + sin(angle) * (aParams.x + wobble)
        );

        vAlpha = sin(yProgress * 3.14159265) * 0.85;
        vec4 mvPosition = modelViewMatrix * vec4(worldPos, 1.0);
        gl_PointSize = aSize * (280.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform sampler2D uMap;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        gl_FragColor = vec4(uColor, tex.a * vAlpha);
      }
    `,
  });

  const totalAmbientCount = 82; // 60 potion spiral + 22 spellbook sparks
  const ambAnchors = new Float32Array(totalAmbientCount * 3);
  const ambParams = new Float32Array(totalAmbientCount * 4);
  const ambBounds = new Float32Array(totalAmbientCount * 2);
  const ambSizes = new Float32Array(totalAmbientCount);

  for (let i = 0; i < totalAmbientCount; i++) {
    const isPotion = i < 60;
    const anchor = isPotion ? workbench.potionAnchor : workbench.bookAnchor;
    ambAnchors[i * 3] = anchor.x;
    ambAnchors[i * 3 + 1] = anchor.y;
    ambAnchors[i * 3 + 2] = anchor.z;

    ambParams[i * 4] = isPotion ? 0.55 + Math.random() * 0.55 : 0.1 + Math.random() * 0.45;
    ambParams[i * 4 + 1] = Math.random() * Math.PI * 2;
    ambParams[i * 4 + 2] = isPotion ? 0.3 + Math.random() * 0.5 : (Math.random() - 0.5) * 0.3;
    ambParams[i * 4 + 3] = isPotion ? 0.12 + Math.random() * 0.18 : 0.18 + Math.random() * 0.22;

    ambBounds[i * 2] = isPotion ? -0.05 : 0.04;
    ambBounds[i * 2 + 1] = isPotion ? 1.5 : 0.82;
    ambSizes[i] = isPotion ? 0.08 : 0.055;
  }

  const ambientGeo = new THREE.BufferGeometry();
  ambientGeo.setAttribute('position', new THREE.BufferAttribute(ambAnchors, 3));
  ambientGeo.setAttribute('aParams', new THREE.BufferAttribute(ambParams, 4));
  ambientGeo.setAttribute('aBounds', new THREE.BufferAttribute(ambBounds, 2));
  ambientGeo.setAttribute('aSize', new THREE.BufferAttribute(ambSizes, 1));
  scene.add(new THREE.Points(ambientGeo, ambientMat));

  // 2. Click Burst Particles (culled when idle)
  const burstCount = 80;
  const burstPositions = new Float32Array(burstCount * 3);
  const burstVelocities = Array.from({ length: burstCount }, () => new THREE.Vector3());
  let burstLife = 0;

  const burstGeometry = new THREE.BufferGeometry();
  burstGeometry.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
  const burstMaterial = new THREE.PointsMaterial({
    size: 0.11,
    map: particleTexture,
    color: new THREE.Color(...initialParticleColor),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const burstPoints = new THREE.Points(burstGeometry, burstMaterial);
  burstPoints.visible = false;
  scene.add(burstPoints);

  function triggerBurst(origin, colorArray) {
    burstLife = 1.0;
    burstPoints.visible = true;
    burstMaterial.opacity = 1.0;
    burstMaterial.color.setRGB(...colorArray);

    const posAttr = burstGeometry.attributes.position;
    for (let i = 0; i < burstCount; i++) {
      posAttr.setXYZ(i, origin.x, origin.y + 0.5, origin.z);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.5 + Math.random() * 2.5;
      burstVelocities[i].set(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 0.8,
        Math.sin(phi) * Math.sin(theta) * speed
      );
    }
    posAttr.needsUpdate = true;
  }

  function setColor(colorArray) {
    ambientUniforms.uColor.value.setRGB(...colorArray);
  }

  function update(delta, elapsed) {
    ambientUniforms.uTime.value = elapsed;

    if (burstLife > 0) {
      burstLife = Math.max(0, burstLife - delta * 1.4);
      burstMaterial.opacity = burstLife;
      if (burstLife === 0) {
        burstPoints.visible = false;
      } else {
        const burstAttr = burstGeometry.attributes.position;
        for (let i = 0; i < burstCount; i++) {
          const v = burstVelocities[i];
          v.multiplyScalar(0.95);
          burstAttr.setXYZ(
            i,
            burstAttr.getX(i) + v.x * delta,
            burstAttr.getY(i) + v.y * delta,
            burstAttr.getZ(i) + v.z * delta
          );
        }
        burstAttr.needsUpdate = true;
      }
    }
  }

  return { setColor, triggerBurst, update };
}
