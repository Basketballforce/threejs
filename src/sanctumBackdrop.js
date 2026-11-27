import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 1. Procedural Carved Stone Flagstone & Ritual Floor Texture (generated once)
function createSanctumFloorTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = '#15161c';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(8, 9, 12, 0.75)';
  ctx.lineWidth = 2;

  const ringRadii = new Array(60, 110, 165, 220, 250);
  ringRadii.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    const segments = 12 + idx * 4;
    for (let s = 0; s < segments; s++) {
      const a = (s / segments) * Math.PI * 2 + idx * 0.25;
      const rIn = idx === 0 ? 20 : ringRadii[idx - 1];
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rIn, cy + Math.sin(a) * rIn);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();
    }
  });

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.lineWidth = 1;
  ringRadii.forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 2. White-on-Black Stained-Glass Rose Seal Texture (tinted on GPU via material.color)
function createRoseWindowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);

  const bgGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 240);
  bgGrad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
  bgGrad.addColorStop(0.55, 'rgba(255, 255, 255, 0.1)');
  bgGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 240, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  const traceryRings = new Array(234, 212, 165, 112, 52);
  traceryRings.forEach((r, i) => {
    ctx.lineWidth = i === 0 ? 5 : 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  const spokes = 12;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    const nextA = ((i + 1) / spokes) * Math.PI * 2;
    const midA = (a + nextA) * 0.5;

    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52);
    ctx.lineTo(cx + Math.cos(a) * 234, cy + Math.sin(a) * 234);
    ctx.stroke();

    const archX = cx + Math.cos(midA) * 188;
    const archY = cy + Math.sin(midA) * 188;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(archX, archY, 22, 0, Math.PI * 2);
    ctx.stroke();

    const innerX = cx + Math.cos(midA) * 138;
    const innerY = cy + Math.sin(midA) * 138;
    ctx.beginPath();
    ctx.arc(innerX, innerY, 15, 0, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSanctumBackdrop(initialHexColor, particleTexture) {
  const group = new THREE.Group();

  // 1. Carved Flagstone Chamber Floor (sits just below the outer floor torus at y = -1.72)
  const floorTexture = createSanctumFloorTexture();
  const floorGeo = new THREE.CircleGeometry(18, 48);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshStandardMaterial({
    map: floorTexture,
    roughness: 0.9,
    metalness: 0.08,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = -1.735;
  group.add(floorMesh);

  // 2. Open-Air Gothic Stone Colonnade & Pointed Arch Ribs (no solid wall—preserves deep fog openness)
  const archParts = [];
  const pillarCount = 7;
  const arcRadius = 7.8;

  for (let i = 0; i < pillarCount; i++) {
    const angle = Math.PI + (i / (pillarCount - 1)) * Math.PI;
    const px = Math.cos(angle) * arcRadius;
    const pz = Math.sin(angle) * arcRadius;

    // Octagonal stone column
    const colGeo = new THREE.CylinderGeometry(0.28, 0.34, 7.2, 8);
    colGeo.translate(px, 1.85, pz);
    archParts.push(colGeo);

    // Column plinth base
    const baseGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.45, 8);
    baseGeo.translate(px, -1.5, pz);
    archParts.push(baseGeo);

    // Capital crown
    const capGeo = new THREE.CylinderGeometry(0.46, 0.3, 0.35, 8);
    capGeo.translate(px, 5.4, pz);
    archParts.push(capGeo);

    // Pointed Gothic Arch Ribs spanning between adjacent columns
    if (i < pillarCount - 1) {
      const nextAngle = Math.PI + ((i + 1) / (pillarCount - 1)) * Math.PI;
      const nx = Math.cos(nextAngle) * arcRadius;
      const nz = Math.sin(nextAngle) * arcRadius;

      const midX = (px + nx) * 0.5;
      const midZ = (pz + nz) * 0.5;
      const span = Math.hypot(nx - px, nz - pz);
      const yaw = Math.atan2(nz - pz, nx - px);

      const halfSpan = span * 0.54;
      const leftRib = new THREE.BoxGeometry(halfSpan, 0.24, 0.3);
      leftRib.rotateZ(0.3);
      leftRib.rotateY(-yaw);
      leftRib.translate(
        THREE.MathUtils.lerp(px, midX, 0.5),
        5.8,
        THREE.MathUtils.lerp(pz, midZ, 0.5)
      );
      archParts.push(leftRib);

      const rightRib = new THREE.BoxGeometry(halfSpan, 0.24, 0.3);
      rightRib.rotateZ(-0.3);
      rightRib.rotateY(-yaw);
      rightRib.translate(
        THREE.MathUtils.lerp(nx, midX, 0.5),
        5.8,
        THREE.MathUtils.lerp(nz, midZ, 0.5)
      );
      archParts.push(rightRib);
    }
  }

  const mergedArchGeo = mergeGeometries(archParts);
  const stoneBackdropMat = new THREE.MeshStandardMaterial({
    color: 0x1d1f28,
    roughness: 0.9,
    metalness: 0.1,
  });
  group.add(new THREE.Mesh(mergedArchGeo, stoneBackdropMat));
  archParts.forEach((g) => g.dispose());

  // 3. Ethereal Floating Celestial Rose Seal in the open space behind the Astrolabe
  const roseTexture = createRoseWindowTexture();
  const roseMat = new THREE.MeshBasicMaterial({
    map: roseTexture,
    color: new THREE.Color(initialHexColor).multiplyScalar(0.55),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const roseGeo = new THREE.CircleGeometry(2.1, 48);
  const roseMesh = new THREE.Mesh(roseGeo, roseMat);
  roseMesh.position.set(0, 2.4, -7.6);
  group.add(roseMesh);

  // 4. GPU-Animated Drifting Sanctum Dust & Embers (0 CPU loop overhead)
  const moteCount = 140;
  const positions = new Float32Array(moteCount * 3);
  const seeds = new Float32Array(moteCount * 3);

  for (let i = 0; i < moteCount; i++) {
    const r = 2.6 + Math.random() * 6.5;
    const theta = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = -1.4 + Math.random() * 5.8;
    positions[i * 3 + 2] = Math.sin(theta) * r - 1.0;

    seeds[i * 3] = 0.08 + Math.random() * 0.16;
    seeds[i * 3 + 1] = Math.random() * Math.PI * 2;
    seeds[i * 3 + 2] = 0.15 + Math.random() * 0.35;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));

  const uniforms = {
    uTime: { value: 0 },
    uColor: { value: new THREE.Color(initialHexColor) },
    uMap: { value: particleTexture },
  };

  const moteMat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aSeed;
      uniform float uTime;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        float span = 5.8;
        float yOffset = mod(pos.y + 1.4 + uTime * aSeed.x, span);
        pos.y = -1.4 + yOffset;

        pos.x += sin(uTime * 0.6 + aSeed.y) * aSeed.z;
        pos.z += cos(uTime * 0.5 + aSeed.y) * aSeed.z;

        float normY = yOffset / span;
        vAlpha = sin(normY * 3.14159265) * 0.48;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp(24.0 / -mvPosition.z, 1.5, 6.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform sampler2D uMap;
      varying float vAlpha;

      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        vec3 tint = mix(vec3(0.85, 0.78, 0.65), uColor, 0.55);
        gl_FragColor = vec4(tint, tex.a * vAlpha);
      }
    `,
  });

  group.add(new THREE.Points(moteGeo, moteMat));

  // Subtle rim backlight behind the Astrolabe so the open pillars catch a faint silhouette halo
  const rimLight = new THREE.PointLight(initialHexColor, 1.8, 12);
  rimLight.position.set(0, 2.4, -4.8);
  group.add(rimLight);

  function setColor(hexColor) {
    uniforms.uColor.value.setHex(hexColor);
    roseMat.color.setHex(hexColor).multiplyScalar(0.55);
    rimLight.color.setHex(hexColor);
  }

  function update(elapsed) {
    uniforms.uTime.value = elapsed;
    roseMesh.rotation.z = elapsed * 0.035;
  }

  return { group, setColor, update };
}
