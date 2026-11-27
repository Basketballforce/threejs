import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { playTransmuteSound, toggleMute } from './soundEffects.js';
import { createAlchemistWorkbench } from './workbench.js';
import { createRunePageTexture } from './runePage.js';
import { createSanctumBackdrop } from './sanctumBackdrop.js';

import './style.css';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121216);
scene.fog = new THREE.FogExp2(0x121216, 0.055);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);

const pixelRatio = Math.min(window.devicePixelRatio, 1.5);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;
pmremGenerator.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.54;

const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(3, 6, 4);
scene.add(dirLight);

const composer = new EffectComposer(renderer);
composer.setPixelRatio(pixelRatio);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.26,
  0.35,
  0.72
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Themes shared across Potion, Spellbook & Astrolabe
const potionThemes = [
  {
    name: 'Draught of Verdant Life',
    subtitle: 'Restores vitality & mends mortal wounds',
    bookTitle: 'Codex of Sylvan Renewal',
    bookSubtitle: 'Chapter I • Rites of Growth & Vitality',
    astroTitle: 'Conjunction of the Verdant Sphere',
    astroSubtitle: 'Celestial Alignment • Vernal Equinox Ascendant',
    cssColor: '#00ff88',
    liquid: 0x00ff88,
    intensity: 0.42,
    outerIntensity: 0.92,
    lightIntensity: 0.13,
    particle: [0.39, 0.72, 0.50],
    chimeNotes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    name: 'Essence of the Void',
    subtitle: 'Awakens forbidden arcane sight',
    bookTitle: 'Grimoire of the Astral Rift',
    bookSubtitle: 'Chapter II • Glyphs of Starlight & Scrying',
    astroTitle: 'Orrery of the Abyssal Eclipse',
    astroSubtitle: 'Celestial Alignment • Umbral Zenith in Retrograde',
    cssColor: '#d05ce3',
    liquid: 0xd05ce3,
    intensity: 1.25,
    outerIntensity: 2.50,
    lightIntensity: 1.76,
    particle: [3.6, 1.84, 4.16],
    chimeNotes: [440.0, 523.25, 659.25, 830.61],
  },
  {
    name: 'Crimson Dragon’s Blood',
    subtitle: 'Grants fury & unyielding strength',
    bookTitle: 'Tome of Draconic Pyromancy',
    bookSubtitle: 'Chapter III • Incantations of Wyrmfire',
    astroTitle: 'Armillary of the Wyrm Star',
    astroSubtitle: 'Celestial Alignment • Crimson Perihelion Surge',
    cssColor: '#ff2a5f',
    liquid: 0xff2a5f,
    intensity: 1.75,
    outerIntensity: 2.72,
    lightIntensity: 2.40,
    particle: [5.2, 1.76, 2.4],
    chimeNotes: [392.0, 466.16, 587.33, 783.99],
  },
  {
    name: 'Sunfire Elixir',
    subtitle: 'Wards against shadow & frost',
    bookTitle: 'Scrolls of the Solar Dawn',
    bookSubtitle: 'Chapter IV • Wards of Radiant Aegis',
    astroTitle: 'Astrolabe of the Golden Solstice',
    astroSubtitle: 'Celestial Alignment • Solar Meridian at High Noon',
    cssColor: '#ffb830',
    liquid: 0xffb830,
    intensity: 0.55,
    outerIntensity: 1.04,
    lightIntensity: 0.65,
    particle: [2.1, 1.6, 0.9],
    chimeNotes: [587.33, 739.99, 880.0, 1174.66],
  },
];

let currentThemeIndex = 0;
let activeFocus = 'overview'; // 'overview' | 'potion' | 'book' | 'astrolabe'
const initialTheme = potionThemes.at(0);

// Workbench Setup
const workbench = createAlchemistWorkbench(
  initialTheme.liquid,
  initialTheme.intensity,
  initialTheme.outerIntensity
);
scene.add(workbench.group);

// Procedural Glowing Runic Page Texture
const runePage = createRunePageTexture(initialTheme.cssColor, 0);

// HUD Elements
const hudBox = document.getElementById('potion-hud');
const hudTitle = document.getElementById('potion-title');
const hudSubtitle = document.getElementById('potion-subtitle');
const hudHint = document.getElementById('potion-hint');
const runeButtons = document.querySelectorAll('.rune-btn');
const muteBtn = document.getElementById('mute-btn');
const resetBtn = document.getElementById('reset-btn');

function handleMuteToggle() {
  const muted = toggleMute();
  if (muteBtn) {
    muteBtn.textContent = muted ? 'Sound: Off [M]' : 'Sound: On [M]';
    muteBtn.classList.toggle('muted', muted);
  }
}

if (muteBtn) {
  muteBtn.addEventListener('click', handleMuteToggle);
}

function updateHud(theme, index) {
  if (!hudBox || !hudTitle || !hudSubtitle) return;

  const isBook = activeFocus === 'book';
  const isAstro = activeFocus === 'astrolabe';
  hudTitle.textContent = isBook
    ? theme.bookTitle
    : isAstro
    ? theme.astroTitle
    : theme.name;
  hudSubtitle.textContent = isBook
    ? theme.bookSubtitle
    : isAstro
    ? theme.astroSubtitle
    : theme.subtitle;
  if (hudHint) {
    hudHint.textContent =
      activeFocus !== 'overview'
        ? 'Click Prop to Transmute • Press [R] for Overview'
        : 'Click Flask, Tome, or Astrolabe to Inspect';
  }

  hudTitle.style.color = theme.cssColor;
  hudTitle.style.textShadow = `0 0 14px ${theme.cssColor}aa`;
  hudBox.style.setProperty('--accent-color', theme.cssColor);
  hudBox.style.borderColor = `${theme.cssColor}66`;
  hudBox.style.boxShadow = `0 0 24px ${theme.cssColor}40, inset 0 0 12px rgba(255, 255, 255, 0.05)`;

  runeButtons.forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
  });

  hudBox.classList.remove('transmute');
  void hudBox.offsetWidth;
  hudBox.classList.add('transmute');
}

updateHud(initialTheme, 0);

// Camera Presets for Smooth Gliding Focus
const cameraViews = {
  overview: {
    pos: new THREE.Vector3(0, 2.25, 5.3),
    target: new THREE.Vector3(0, 0.35, 0),
  },
  potion: {
    pos: new THREE.Vector3(1.2, 1.15, 4.15),
    target: new THREE.Vector3(1.2, 0.52, 0),
  },
  book: {
    pos: new THREE.Vector3(-1.25, 1.65, 2.2),
    target: new THREE.Vector3(-1.25, -0.22, 0.05),
  },
  astrolabe: {
    pos: new THREE.Vector3(0, 1.35, 1.85),
    target: new THREE.Vector3(0, 0.65, -0.58),
  },
};

let desiredCameraPos = cameraViews.overview.pos.clone();
let desiredControlsTarget = cameraViews.overview.target.clone();
let isCameraGliding = false;

camera.position.copy(desiredCameraPos);
controls.target.copy(desiredControlsTarget);
controls.update();

function focusCameraOn(viewKey) {
  activeFocus = viewKey;
  const view = cameraViews[viewKey] || cameraViews.overview;
  desiredCameraPos.copy(view.pos);
  desiredControlsTarget.copy(view.target);
  isCameraGliding = true;
  pointerDirty = true;
  updateHud(potionThemes.at(currentThemeIndex), currentThemeIndex);
}

if (resetBtn) {
  resetBtn.addEventListener('click', () => focusCameraOn('overview'));
}

controls.addEventListener('start', () => {
  isCameraGliding = false;
});

// Shared Particle Texture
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
const particleTexture = new THREE.CanvasTexture(canvas);
const sanctum = createSanctumBackdrop(initialTheme.liquid, particleTexture);
scene.add(sanctum.group);


// Load Models: 1) Potion Flask (Right), 2) Spellbook (Left), 3) Brass Astrolabe (Center-Back)
const loader = new GLTFLoader();

let potionModel = null;
let liquidMesh = null;
let liquidMaterial = null;
const liquidUniforms = {
  uTime: { value: 0 },
  uSlosh: { value: 0.22 },
};
let potionBaseY = 0.05;

// Internal Rising Bubbles
const bubbleCount = 24;
const bubblePositions = new Float32Array(bubbleCount * 3);
const bubbleData = [];
let bubbleBounds = { minY: 0.15, maxY: 0.85, maxR: 0.45 };

const bubbleGeometry = new THREE.BufferGeometry();
bubbleGeometry.setAttribute('position', new THREE.BufferAttribute(bubblePositions, 3));
const bubbleMaterial = new THREE.PointsMaterial({
  size: 0.045,
  map: particleTexture,
  color: new THREE.Color(1.8, 1.8, 1.8),
  transparent: true,
  opacity: 0.85,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});
const bubblePoints = new THREE.Points(bubbleGeometry, bubbleMaterial);

loader.load('./potion.glb', (gltf) => {
  potionModel = gltf.scene;

  potionModel.traverse((child) => {
    if (!child.isMesh || !child.material) return;

    if (child.material.metalness > 0.5) {
      child.material.roughness = 0.45;
      child.material.envMapIntensity = 0.65;
    }

    if (child.material.emissive.getHex() !== 0x000000) {
      liquidMesh = child;
      liquidMaterial = child.material;
      liquidMaterial.color.setHex(initialTheme.liquid);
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
          float wave = sin(position.x * 6.0 + uTime * 4.5) * cos(position.z * 6.0 + uTime * 3.8) * 0.035 * uSlosh;
          float tilt = sin(uTime * 2.5) * position.x * 0.045 * uSlosh;
          transformed.y += wave + tilt;
          `
        );
      };

liquidMesh.geometry.computeBoundingBox();
const lBox = liquidMesh.geometry.boundingBox;
bubbleBounds = {
minY: lBox.min.y + (lBox.max.y - lBox.min.y) * 0.12,
maxY: lBox.max.y - (lBox.max.y - lBox.min.y) * 0.08,
maxR: Math.max(lBox.max.x, lBox.max.z) * 0.65,
};
}
});
const rawBox = new THREE.Box3().setFromObject(potionModel);
const rawSize = rawBox.getSize(new THREE.Vector3());
const flaskScale = 1.15 / (rawSize.y || 1);
potionModel.scale.setScalar(flaskScale);
const box = new THREE.Box3().setFromObject(potionModel);
const center = box.getCenter(new THREE.Vector3());
potionModel.position.set(
workbench.potionAnchor.x - center.x,
workbench.potionAnchor.y - box.min.y + 0.06,
workbench.potionAnchor.z - center.z
);
potionBaseY = potionModel.position.y;
for (let i = 0; i < bubbleCount; i++) {
const r = Math.random() * bubbleBounds.maxR;
const theta = Math.random() * Math.PI * 2;
const y = bubbleBounds.minY + Math.random() * (bubbleBounds.maxY - bubbleBounds.minY);
bubblePositions[i * 3] = Math.cos(theta) * r;
bubblePositions[i * 3 + 1] = y;
bubblePositions[i * 3 + 2] = Math.sin(theta) * r;
bubbleData.push({
r,
theta,
speed: 0.25 + Math.random() * 0.35,
wobblePhase: Math.random() * Math.PI * 2,
});
}
bubbleGeometry.attributes.position.needsUpdate = true;
(liquidMesh || potionModel).add(bubblePoints);
scene.add(potionModel);
});
// Helper to build a single ornate 3D gold corner bracket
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
const extrudeSettings = {
depth: 0.035,
bevelEnabled: true,
bevelSegments: 2,
steps: 1,
bevelSize: 0.003,
bevelThickness: 0.003,
};
const geo = new THREE.ExtrudeGeometry(shape, extrudeSettings);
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
const ribbonMat = new THREE.MeshStandardMaterial({
color: 0x8b1e3f,
roughness: 0.48,
metalness: 0.12,
});
return new THREE.Mesh(ribbonGeo, ribbonMat);
}
// Load Spellbook on the Left Lectern + Add Procedural Gold Corners, Runic Pages & Rotating Circle
let spellbookModel = null;
let pageOverlayMat = null;
let magicCircleMesh = null;
let magicCircleMat = null;
loader.load('./spellbook.glb', (gltf) => {
const rawBook = gltf.scene;
rawBook.traverse((child) => {
if (!child.isMesh || !child.material) return;
if (child.material.metalness < 0.5) {
const isLightPage =
child.material.color.r > 0.25 ||
child.material.color.g > 0.25 ||
child.material.color.b > 0.25;
if (isLightPage) {
child.material.color.setHex(0x6e5a3e);
}
child.material.emissive.setHex(0x000000);
child.material.emissiveIntensity = 0;
child.material.roughness = 0.95;
child.material.envMapIntensity = 0.15;
}
});
const rawBox = new THREE.Box3().setFromObject(rawBook);
const rawSize = rawBox.getSize(new THREE.Vector3());
const maxDim = Math.max(rawSize.x, rawSize.z);
const scaleFactor = 1.45 / (maxDim || 1);
rawBook.scale.setScalar(scaleFactor);
rawBook.rotation.y = Math.PI / 2;
const scaledBox = new THREE.Box3().setFromObject(rawBook);
const scaledCenter = scaledBox.getCenter(new THREE.Vector3());
const bookSize = scaledBox.getSize(new THREE.Vector3());
rawBook.position.set(
-scaledCenter.x,
-scaledBox.min.y,
-scaledCenter.z
);
spellbookModel = new THREE.Group();
spellbookModel.add(rawBook);
// 1. 4 Metallic Gold Corner Brackets
const goldCornerMat = new THREE.MeshStandardMaterial({
color: 0xffc845,
metalness: 0.92,
roughness: 0.36,
envMapIntensity: 0.85,
});
const halfW = bookSize.x * 0.488;
const halfD = bookSize.z * 0.488;
const cornerY = bookSize.y * 0.68;
const corners = [
{ x: -halfW, z: halfD, rotY: 0 },
{ x: halfW, z: halfD, rotY: Math.PI / 2 },
{ x: halfW, z: -halfD, rotY: Math.PI },
{ x: -halfW, z: -halfD, rotY: -Math.PI / 2 },
];
corners.forEach((c) => {
const bracket = createGoldCornerBracket(goldCornerMat);
bracket.position.set(c.x, cornerY, c.z);
bracket.rotation.y = c.rotY;
spellbookModel.add(bracket);
});
// 2. Static Glowing Runes & Borders Overlay
const pageWidth = bookSize.x * 0.86;
const pageDepth = bookSize.z * 0.86;
const pageOverlayGeo = new THREE.PlaneGeometry(pageWidth, pageDepth, 16, 2);
pageOverlayGeo.rotateX(-Math.PI / 2);
const posAttr = pageOverlayGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
const vx = posAttr.getX(i);
const normX = Math.abs(vx) / (pageWidth * 0.5);
const archY = Math.sin(normX * Math.PI) * (bookSize.y * 0.18);
posAttr.setY(i, archY);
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
spellbookModel.add(pageOverlayMesh);
// 3. GPU-Rotated Arcane Magic Circle Disc over the Right Page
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
spellbookModel.add(magicCircleMesh);
// 4. Flowing Silk Ribbon Bookmark
const silkBookmark = createSilkBookmark(bookSize);
spellbookModel.add(silkBookmark);
spellbookModel.position.copy(workbench.bookAnchor);
spellbookModel.rotation.x = 0.18;
spellbookModel.rotation.y = 0.18;
scene.add(spellbookModel);
});

// Load Brass Astrolabe / Armillary in the Center-Back
// Load Brass Astrolabe / Armillary in the Center-Back
let astrolabeModel = null;
let astroRingOuter = null;
let astroRingMiddle = null;
let astroRingInner = null;
let astroCoreMesh = null;
let astroCoreMat = null;

// Sporadic, Subtle Static Arcs inside the Astrolabe (1 LineSegments draw call)
const boltCount = 2;
const boltSegments = 7;
const totalArcVerts = boltCount * boltSegments * 2;
const arcPositions = new Float32Array(totalArcVerts * 3);
const arcGeometry = new THREE.BufferGeometry();
arcGeometry.setAttribute('position', new THREE.BufferAttribute(arcPositions, 3));

const arcMaterial = new THREE.LineBasicMaterial({
  color: new THREE.Color(initialTheme.liquid).multiplyScalar(1.25),
  transparent: true,
  opacity: 0,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
});

const astroLightning = new THREE.LineSegments(arcGeometry, arcMaterial);
astroLightning.frustumCulled = false;
astroLightning.visible = false;
let arcNextBurstTimer = 1.2;
let arcBurstRemaining = 0;
let arcFlickerTimer = 0;
let arcSurge = 0;


function updateAstroLightning(radius = 0.34) {
  const posAttr = arcGeometry.attributes.position;
  let ptr = 0;

  for (let b = 0; b < boltCount; b++) {
    // Random 3D direction from Core_Star outward to the gimbal rings
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const dirX = Math.sin(phi) * Math.cos(theta);
    const dirY = Math.cos(phi);
    const dirZ = Math.sin(phi) * Math.sin(theta);

    // Random bolt reach (some hit inner ring, some reach outer ring)
    const reach = radius * (0.65 + Math.random() * 0.45);
    const endX = dirX * reach;
    const endY = dirY * reach;
    const endZ = dirZ * reach;

    let prevX = 0;
    let prevY = 0;
    let prevZ = 0;

    for (let s = 1; s <= boltSegments; s++) {
      const t = s / boltSegments;
      // Taper jaggedness to 0 at the core and tip so ends stay anchored
      const jitter = Math.sin(t * Math.PI) * 0.048;
      const nx = endX * t + (Math.random() - 0.5) * jitter;
      const ny = endY * t + (Math.random() - 0.5) * jitter;
      const nz = endZ * t + (Math.random() - 0.5) * jitter;

      posAttr.setXYZ(ptr++, prevX, prevY, prevZ);
      posAttr.setXYZ(ptr++, nx, ny, nz);

      prevX = nx;
      prevY = ny;
      prevZ = nz;
    }
  }
  posAttr.needsUpdate = true;
}


loader.load('./astrolabe.glb', (gltf) => {
  astrolabeModel = gltf.scene;
  astrolabeModel.traverse((child) => {
    const cleanName = child.name.toLowerCase().replace(/\.\d+$/, '');
    if (cleanName === 'ring_outer') astroRingOuter = child;
    else if (cleanName === 'ring_middle') astroRingMiddle = child;
    else if (cleanName === 'ring_inner') astroRingInner = child;
    else if (cleanName === 'core_star') astroCoreMesh = child;

    if (child.isMesh && child.material) {
      if (cleanName === 'core_star' || child.material.emissive.getHex() !== 0x000000) {
        astroCoreMesh = child;
        astroCoreMat = child.material;
        astroCoreMat.color.setHex(initialTheme.liquid);
        astroCoreMat.emissive.setHex(initialTheme.liquid);
        astroCoreMat.emissiveIntensity = initialTheme.intensity * 0.55;
        astroCoreMat.roughness = 0.25;
        astroCoreMat.metalness = 0.35;

        // Add subtle faceted wireframe cage to make rotation clearly visible
        const wireGeo = new THREE.WireframeGeometry(child.geometry);
        const wireMat = new THREE.LineBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.35,
        });
        const wireCage = new THREE.LineSegments(wireGeo, wireMat);
        wireCage.scale.setScalar(1.03);
        child.add(wireCage);
      }
 else if (child.material.metalness > 0.5) {
        child.material.envMapIntensity = 0.9;
      }
    }
  });

const rawBox = new THREE.Box3().setFromObject(astrolabeModel);
const rawSize = rawBox.getSize(new THREE.Vector3());
const astroScale = 1.35 / (rawSize.y || 1);
astrolabeModel.scale.setScalar(astroScale);


  const box = new THREE.Box3().setFromObject(astrolabeModel);
  const center = box.getCenter(new THREE.Vector3());

  astrolabeModel.position.set(
    workbench.astrolabeAnchor.x - center.x,
    workbench.astrolabeAnchor.y - box.min.y,
    workbench.astrolabeAnchor.z - center.z
  );

  // Attach lightning bolts to Core_Star's exact center in world/astrolabe space
  if (astroCoreMesh) {
    const coreWorldPos = new THREE.Vector3();
    astrolabeModel.updateMatrixWorld(true);
    new THREE.Box3().setFromObject(astroCoreMesh).getCenter(coreWorldPos);
    astroLightning.position.copy(coreWorldPos);
    updateAstroLightning(0.36);
    scene.add(astroLightning);
  }

  scene.add(astrolabeModel);
});

// Ambient Spiraling Particles around the Potion
const particleCount = 60;
const positions = new Float32Array(particleCount * 3);
const particleData = [];
for (let i = 0; i < particleCount; i++) {
const radius = 0.55 + Math.random() * 0.55;
const angle = Math.random() * Math.PI * 2;
const y = -0.05 + Math.random() * 1.45;
positions[i * 3] = workbench.potionAnchor.x + Math.cos(angle) * radius;
positions[i * 3 + 1] = y;
positions[i * 3 + 2] = workbench.potionAnchor.z + Math.sin(angle) * radius;
particleData.push({
radius,
angle,
speed: 0.3 + Math.random() * 0.5,
riseSpeed: 0.15 + Math.random() * 0.25,
phase: Math.random() * Math.PI * 2,
});
}
const particleGeometry = new THREE.BufferGeometry();
particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
const particleMaterial = new THREE.PointsMaterial({
size: 0.08,
map: particleTexture,
color: new THREE.Color(...initialTheme.particle),
transparent: true,
blending: THREE.AdditiveBlending,
depthWrite: false,
});
scene.add(new THREE.Points(particleGeometry, particleMaterial));
// Click Burst Particles
const burstCount = 80;
const burstPositions = new Float32Array(burstCount * 3);
const burstVelocities = [];
let burstLife = 0;
for (let i = 0; i < burstCount; i++) {
burstVelocities.push(new THREE.Vector3());
}
const burstGeometry = new THREE.BufferGeometry();
burstGeometry.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3));
const burstMaterial = new THREE.PointsMaterial({
size: 0.11,
map: particleTexture,
color: new THREE.Color(...initialTheme.particle),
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
// Rising Arcane Sparks off the Spellbook Pages
const bookSparkCount = 22;
const bookSparkPositions = new Float32Array(bookSparkCount * 3);
const bookSparkData = [];
for (let i = 0; i < bookSparkCount; i++) {
const ox = (Math.random() - 0.5) * 1.15;
const oz = (Math.random() - 0.5) * 0.85;
const y = 0.05 + Math.random() * 0.75;
bookSparkPositions[i * 3] = workbench.bookAnchor.x + ox;
bookSparkPositions[i * 3 + 1] = y;
bookSparkPositions[i * 3 + 2] = workbench.bookAnchor.z + oz;
bookSparkData.push({
ox,
oz,
riseSpeed: 0.14 + Math.random() * 0.2,
phase: Math.random() * Math.PI * 2,
});
}
const bookSparkGeo = new THREE.BufferGeometry();
bookSparkGeo.setAttribute('position', new THREE.BufferAttribute(bookSparkPositions, 3));
const bookSparkMat = new THREE.PointsMaterial({
size: 0.055,
map: particleTexture,
color: new THREE.Color(...initialTheme.particle),
transparent: true,
opacity: 0.85,
blending: THREE.AdditiveBlending,
depthWrite: false,
});
scene.add(new THREE.Points(bookSparkGeo, bookSparkMat));
// Unified Theme & Spell Selector
function selectPotion(index) {
currentThemeIndex = index % potionThemes.length;
const theme = potionThemes.at(currentThemeIndex);
if (liquidMaterial) {
liquidMaterial.color.setHex(theme.liquid);
liquidMaterial.emissive.setHex(theme.liquid);
}
if (astroCoreMat) {
astroCoreMat.color.setHex(theme.liquid);
astroCoreMat.emissive.setHex(theme.liquid);
astroCoreMat.emissiveIntensity = theme.intensity * 0.5;
}

  arcMaterial.color.setHex(theme.liquid).multiplyScalar(1.45);
  arcSurge = 0.65;
  arcBurstRemaining = 0.45;
  astroLightning.visible = true;
  updateAstroLightning(0.36);



workbench.setColor(theme.liquid, theme.intensity, theme.outerIntensity);
sanctum.setColor(theme.liquid);
// Redraw runic page & magic circle textures ONLY when chapter changes
runePage.draw(theme.cssColor, currentThemeIndex);
particleMaterial.color.setRGB(...theme.particle);
bookSparkMat.color.setRGB(...theme.particle);
workbench.setColor(theme.liquid, theme.intensity, theme.outerIntensity);
liquidUniforms.uSlosh.value = 3.0;
updateHud(theme, currentThemeIndex);
playTransmuteSound(theme.chimeNotes);
const burstOrigin =
activeFocus === 'book' && spellbookModel
? spellbookModel.position
: activeFocus === 'astrolabe' && astrolabeModel
? astrolabeModel.position
: potionModel
? potionModel.position
: workbench.potionAnchor;
triggerBurst(burstOrigin, theme.particle);
}
runeButtons.forEach((btn) => {
btn.addEventListener('click', (event) => {
event.stopPropagation();
selectPotion(Number(btn.dataset.index));
});
});
// Keyboard Shortcuts: R = Overview, M = Mute, 1-4 = Select Rune
window.addEventListener('keydown', (event) => {
if (event.metaKey || event.ctrlKey || event.altKey) return;
const key = event.key.toLowerCase();
if (key === 'r') focusCameraOn('overview');
else if (key === 'm') handleMuteToggle();
else if (['1', '2', '3', '4'].includes(key)) selectPotion(Number(key) - 1);
});
// Raycaster for Hover & Click Focus on All Three Props (throttled to pointer movement)
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(99, 99);
let pointerDirty = false;
let hoveredProp = null; // 'potion' | 'book' | 'astrolabe' | null
let pointerDownPos = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
pointerDirty = true;
});
window.addEventListener('pointerdown', (event) => {
pointerDownPos = { x: event.clientX, y: event.clientY };
});
window.addEventListener('pointerup', (event) => {
const dragDist = Math.hypot(
event.clientX - pointerDownPos.x,
event.clientY - pointerDownPos.y
);
if (dragDist > 5 || !hoveredProp) return;
if (hoveredProp === 'potion') {
if (activeFocus !== 'potion') {
focusCameraOn('potion');
} else {
selectPotion(currentThemeIndex + 1);
}
} else if (hoveredProp === 'book') {
if (activeFocus !== 'book') {
focusCameraOn('book');
playTransmuteSound(potionThemes.at(currentThemeIndex).chimeNotes);
} else {
selectPotion(currentThemeIndex + 1);
}
} else if (hoveredProp === 'astrolabe') {
if (activeFocus !== 'astrolabe') {
focusCameraOn('astrolabe');
playTransmuteSound(potionThemes.at(currentThemeIndex).chimeNotes);
} else {
selectPotion(currentThemeIndex + 1);
}
}
});
window.addEventListener('resize', () => {
const pr = Math.min(window.devicePixelRatio, 1.5);
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setPixelRatio(pr);
renderer.setSize(window.innerWidth, window.innerHeight);
composer.setPixelRatio(pr);
composer.setSize(window.innerWidth, window.innerHeight);
});
const timer = new THREE.Timer();
function animate(timestamp) {
requestAnimationFrame(animate);
timer.update(timestamp);
const delta = timer.getDelta();
const elapsed = timer.getElapsed();
// Smooth Camera Focus Glide
if (isCameraGliding) {
camera.position.lerp(desiredCameraPos, 0.07);
controls.target.lerp(desiredControlsTarget, 0.07);
pointerDirty = true;
if (
camera.position.distanceTo(desiredCameraPos) < 0.02 &&
controls.target.distanceTo(desiredControlsTarget) < 0.02
) {
camera.position.copy(desiredCameraPos);
controls.target.copy(desiredControlsTarget);
isCameraGliding = false;
}
}
// Raycast only when pointer moved or camera glided
if (pointerDirty) {
pointerDirty = false;
raycaster.setFromCamera(pointer, camera);
const potionHits = potionModel ? raycaster.intersectObject(potionModel, true) : [];
const bookHits = spellbookModel ? raycaster.intersectObject(spellbookModel, true) : [];
const astroHits = astrolabeModel ? raycaster.intersectObject(astrolabeModel, true) : [];
if (potionHits.length > 0) {
hoveredProp = 'potion';
} else if (bookHits.length > 0) {
hoveredProp = 'book';
} else if (astroHits.length > 0) {
hoveredProp = 'astrolabe';
} else {
hoveredProp = null;
}
document.body.style.cursor = hoveredProp ? 'pointer' : 'default';
if (hudBox) hudBox.classList.toggle('attuned', Boolean(hoveredProp));
}
// Animate Potion Flask
if (potionModel) {
potionModel.rotation.y += 0.5 * delta;
potionModel.position.y = potionBaseY + Math.sin(elapsed * 2) * 0.06;
if (liquidMaterial) {
const baseIntensity = potionThemes.at(currentThemeIndex).intensity;
const targetIntensity = hoveredProp === 'potion' ? baseIntensity * 1.2 : baseIntensity;
liquidMaterial.emissiveIntensity = THREE.MathUtils.lerp(
liquidMaterial.emissiveIntensity,
targetIntensity,
0.1
);
}
if (liquidMesh) {
liquidUniforms.uTime.value = elapsed;
const targetSlosh = hoveredProp === 'potion' ? 0.5 : 0.2;
liquidUniforms.uSlosh.value = THREE.MathUtils.lerp(
liquidUniforms.uSlosh.value,
targetSlosh,
0.04
);
}
const bAttr = bubbleGeometry.attributes.position;
for (let i = 0; i < bubbleCount; i++) {
const b = bubbleData[i];
let by = bAttr.getY(i) + b.speed * delta;
if (by > bubbleBounds.maxY) by = bubbleBounds.minY;
const sway = Math.sin(elapsed * 4 + b.wobblePhase) * 0.02;
bAttr.setXYZ(i, Math.cos(b.theta) * b.r + sway, by, Math.sin(b.theta) * b.r + sway);
}
bAttr.needsUpdate = true;
}
// GPU-Rotated Magic Circle & Zero-Cost Glow Pulse on the Spellbook
if (magicCircleMesh) {
magicCircleMesh.rotation.y += 0.35 * delta;
}
if (pageOverlayMat && magicCircleMat) {
const hoverBoost = hoveredProp === 'book' ? 2.6 : 2.1 + Math.sin(elapsed * 2.5) * 0.25;
pageOverlayMat.color.setScalar(hoverBoost);
magicCircleMat.color.setScalar(hoverBoost * 1.1);
}
// Animate Brass Astrolabe Rings & Glowing Core
  // Animate Brass Astrolabe Rings & Glowing Core
  // Animate Inner Gimbal Rings & Glowing Core (Outer meridian ring stays anchored to C-bracket)
  const astroSpeed = hoveredProp === 'astrolabe' ? 1.85 : 1.0;
  if (astroRingMiddle) {
    astroRingMiddle.rotation.x -= 0.65 * delta * astroSpeed;
    astroRingMiddle.rotation.y += 0.35 * delta * astroSpeed;
  }
  if (astroRingInner) {
    astroRingInner.rotation.z += 0.95 * delta * astroSpeed;
    astroRingInner.rotation.x += 0.55 * delta * astroSpeed;
  }


  if (astroCoreMesh) {
    astroCoreMesh.rotation.y -= 0.8 * delta * astroSpeed;
    astroCoreMesh.rotation.x += 0.4 * delta * astroSpeed;
  }
  if (astroCoreMat) {
    const baseAstro = potionThemes.at(currentThemeIndex).intensity * 0.55;
    const hoverAstro = hoveredProp === 'astrolabe' ? baseAstro * 1.3 : baseAstro;
    astroCoreMat.emissiveIntensity = THREE.MathUtils.lerp(
      astroCoreMat.emissiveIntensity,
      hoverAstro + Math.sin(elapsed * 3.0) * 0.08,
      0.1
    );
  }

    // Crackle & flicker Astrolabe core lightning bolts
  // Sporadic, subtle static arcs from Astrolabe core
  if (astroCoreMesh) {
    arcSurge = Math.max(0, arcSurge - delta * 1.6);
    const isAstroActive = hoveredProp === 'astrolabe' || activeFocus === 'astrolabe';

    if (arcBurstRemaining > 0) {
      arcBurstRemaining -= delta;
      arcFlickerTimer += delta;

      if (arcFlickerTimer >= 0.055) {
        arcFlickerTimer = 0;
        const reach = isAstroActive || arcSurge > 0 ? 0.35 : 0.28;
        updateAstroLightning(reach);
        // Brief, delicate flash with natural dark gaps
        if (Math.random() > 0.35) {
          astroLightning.visible = true;
          arcMaterial.opacity = isAstroActive ? 0.58 : 0.38;
        } else {
          astroLightning.visible = false;
        }
      }

      if (arcBurstRemaining <= 0) {
        astroLightning.visible = false;
        // Wait 1.4–3.6 seconds before next discharge (faster when inspecting)
        arcNextBurstTimer = isAstroActive
          ? 0.5 + Math.random() * 0.9
          : 1.4 + Math.random() * 2.2;
      }
    } else {
      arcNextBurstTimer -= delta;
      if (arcNextBurstTimer <= 0) {
        // Trigger a short 0.12–0.28 second micro-crackling burst
        arcBurstRemaining = 0.12 + Math.random() * 0.16;
        arcFlickerTimer = 0.06;
      }
    }
  }


// Update rising arcane sparks above the open spellbook
const bsAttr = bookSparkGeo.attributes.position;
for (let i = 0; i < bookSparkCount; i++) {
const s = bookSparkData[i];
let y = bsAttr.getY(i) + s.riseSpeed * delta;
if (y > 0.85) y = 0.04;
const driftX = Math.sin(elapsed * 2.2 + s.phase) * 0.04;
const driftZ = Math.cos(elapsed * 1.8 + s.phase) * 0.04;
bsAttr.setXYZ(
i,
workbench.bookAnchor.x + s.ox + driftX,
y,
workbench.bookAnchor.z + s.oz + driftZ
);
}
bsAttr.needsUpdate = true;
const baseLight = potionThemes.at(currentThemeIndex).lightIntensity;
workbench.glowLight.intensity = baseLight + Math.sin(elapsed * 2) * (baseLight * 0.14);
// Update Spiraling Particles around Potion Anchor
const posAttr = particleGeometry.attributes.position;
for (let i = 0; i < particleCount; i++) {
const p = particleData[i];
p.angle += p.speed * delta;
let y = posAttr.getY(i) + p.riseSpeed * delta;
if (y > 1.45) y = -0.05;
const wobble = Math.sin(elapsed * 2 + p.phase) * 0.08;
posAttr.setXYZ(
i,
workbench.potionAnchor.x + Math.cos(p.angle) * (p.radius + wobble),
y,
workbench.potionAnchor.z + Math.sin(p.angle) * (p.radius + wobble)
);
}
posAttr.needsUpdate = true;
// Update Click Burst Particles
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
sanctum.update(elapsed);
controls.update();
composer.render();
}
animate();