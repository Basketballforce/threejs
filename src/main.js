import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { playTransmuteSound, toggleMute } from './soundEffects.js';
import { createStonePedestal } from './pedestal.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121216);
scene.fog = new THREE.FogExp2(0x121216, 0.08);

const camera = new THREE.PerspectiveCamera(
  50,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 1.5, 5.5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

// Environment reflections for the metallic gold collar and glass
const pmremGenerator = new THREE.PMREMGenerator(renderer);
scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.56; // prevent camera from clipping under the floor

// Key light
const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
dirLight.position.set(3, 5, 4);
scene.add(dirLight);

// Post-processing with balanced bloom
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.26,
  0.35,
  0.72
);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Medieval Potion Themes
const potionThemes = [
  {
    name: 'Draught of Verdant Life',
    subtitle: 'Restores vitality & mends mortal wounds',
    cssColor: '#00ff88',
    liquid: 0x00ff88,
    intensity: 0.72,              
    outerIntensity: 0.92,
    particle: [0.39, 0.72, 0.50], 
    chimeNotes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    name: 'Essence of the Void',
    subtitle: 'Awakens forbidden arcane sight',
    cssColor: '#d05ce3',
    liquid: 0xd05ce3,
    intensity: 2.60,
    outerIntensity: 2.25,
    particle: [2.5, 1.3, 3.0],
    chimeNotes: [440.0, 523.25, 659.25, 830.61],
  },
  {
    name: 'Crimson Dragon’s Blood',
    subtitle: 'Grants fury & unyielding strength',
    cssColor: '#ff2a5f',
    liquid: 0xff2a5f,
    intensity: 2.85,
    outerIntensity: 2.45,
    particle: [3.0, 1.1, 1.5],
    chimeNotes: [392.0, 466.16, 587.33, 783.99],
  },
  {
    name: 'Sunfire Elixir',
    subtitle: 'Wards against shadow & frost',
    cssColor: '#ffb830',
    liquid: 0xffb830,
    intensity: 1.15,
    outerIntensity: 0.92,
    particle: [2.1, 1.6, 0.9],
    chimeNotes: [587.33, 739.99, 880.0, 1174.66],
  },
];

let currentThemeIndex = 0;
const initialTheme = potionThemes.at(0);

// Stone Pedestal & Ground Glow
const pedestal = createStonePedestal(
  initialTheme.liquid,
  initialTheme.intensity,
  initialTheme.outerIntensity
);
scene.add(pedestal.group);

// HUD & Controls Elements
const hudBox = document.getElementById('potion-hud');
const hudTitle = document.getElementById('potion-title');
const hudSubtitle = document.getElementById('potion-subtitle');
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
  hudTitle.textContent = theme.name;
  hudSubtitle.textContent = theme.subtitle;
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

// Shared soft circular glow texture for particles & bubbles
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

// Load Blender model, setup sloshing liquid vertex data & internal bubbles
let potionModel = null;
let liquidMesh = null;
let liquidMaterial = null;
let liquidBasePositions = null;
let sloshEnergy = 1.25;
let potionBaseY = 0.08;

// Camera framing state for smooth reset
const defaultCameraPos = new THREE.Vector3(0, 1.5, 5.5);
const defaultControlsTarget = new THREE.Vector3(0, 0.7, 0);
let isResettingCamera = false;

// Internal Rising Bubbles (attached inside the potion model)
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

const loader = new GLTFLoader();
loader.load('./potion.glb', (gltf) => {
  potionModel = gltf.scene;

  potionModel.traverse((child) => {
    if (child.isMesh && child.material && child.material.emissive.getHex() !== 0x000000) {
      liquidMesh = child;
      liquidMaterial = child.material;
      liquidMaterial.color.setHex(initialTheme.liquid);
      liquidMaterial.emissive.setHex(initialTheme.liquid);
      liquidMaterial.emissiveIntensity = initialTheme.intensity;

      // Save original vertex positions so we can animate liquid sloshing
      const posAttr = liquidMesh.geometry.attributes.position;
      liquidBasePositions = new Float32Array(posAttr.array);

      // Compute local liquid bounds for rising bubbles
      liquidMesh.geometry.computeBoundingBox();
      const lBox = liquidMesh.geometry.boundingBox;
      bubbleBounds = {
        minY: lBox.min.y + (lBox.max.y - lBox.min.y) * 0.12,
        maxY: lBox.max.y - (lBox.max.y - lBox.min.y) * 0.08,
        maxR: Math.max(lBox.max.x, lBox.max.z) * 0.65,
      };
    }
  });

  // Center bottle horizontally & float slightly above the stone pedestal (y = -0.15)
  const box = new THREE.Box3().setFromObject(potionModel);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  potionModel.position.x -= center.x;
  potionModel.position.z -= center.z;
  potionModel.position.y = -box.min.y + 0.08;
  potionBaseY = potionModel.position.y;

  // Initialize internal bubbles inside the liquid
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
  if (liquidMesh) {
    liquidMesh.add(bubblePoints);
  } else {
    potionModel.add(bubblePoints);
  }

  // Frame camera to show both the full bottle and the stone pedestal
  const fovRad = THREE.MathUtils.degToRad(camera.fov);
  const fitDistance = ((size.y + 0.8) * 1.65) / (2 * Math.tan(fovRad / 2));
  const targetY = size.y * 0.36;

  defaultControlsTarget.set(0, targetY, 0);
  defaultCameraPos.set(0, targetY + size.y * 0.18, fitDistance);

  controls.target.copy(defaultControlsTarget);
  camera.position.copy(defaultCameraPos);
  controls.update();

  scene.add(potionModel);
});

// Camera Reset Triggers (Button + 'R' Key)
function triggerCameraReset() {
  isResettingCamera = true;
}

if (resetBtn) {
  resetBtn.addEventListener('click', triggerCameraReset);
}

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  const key = event.key.toLowerCase();
  if (key === 'r') {
    triggerCameraReset();
  } else if (key === 'm') {
    handleMuteToggle();
  }
});

// Stop auto-reset immediately if user grabs the camera manually
controls.addEventListener('start', () => {
  isResettingCamera = false;
});

// 1. Ambient Spiraling Magic Particles
const particleCount = 60;
const positions = new Float32Array(particleCount * 3);
const particleData = [];

for (let i = 0; i < particleCount; i++) {
  const radius = 0.9 + Math.random() * 0.9;
  const angle = Math.random() * Math.PI * 2;
  const y = -0.1 + Math.random() * 2.2;

  positions[i * 3] = Math.cos(angle) * radius;
  positions[i * 3 + 1] = y;
  positions[i * 3 + 2] = Math.sin(angle) * radius;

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
// 2. Click Burst Particle System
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
scene.add(new THREE.Points(burstGeometry, burstMaterial));
function triggerBurst(origin, colorArray) {
burstLife = 1.0;
burstMaterial.opacity = 1.0;
burstMaterial.color.setRGB(...colorArray);
const posAttr = burstGeometry.attributes.position;
for (let i = 0; i < burstCount; i++) {
posAttr.setXYZ(i, origin.x, origin.y + 0.8, origin.z);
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
function selectPotion(index) {
  currentThemeIndex = index % potionThemes.length;
  const theme = potionThemes.at(currentThemeIndex);

  if (liquidMaterial) {
    liquidMaterial.color.setHex(theme.liquid);
    liquidMaterial.emissive.setHex(theme.liquid);
  }
  particleMaterial.color.setRGB(...theme.particle);
  pedestal.setColor(theme.liquid, theme.intensity, theme.outerIntensity);
  sloshEnergy = 4.5;

  updateHud(theme, currentThemeIndex);
  playTransmuteSound(theme.chimeNotes);
  if (potionModel) {
    triggerBurst(potionModel.position, theme.particle);
  }
}

runeButtons.forEach((btn) => {
btn.addEventListener('click', (event) => {
event.stopPropagation();
const index = Number(btn.dataset.index);
selectPotion(index);
});
});
// 3. Raycaster for Hover & Click Interaction
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(99, 99);
let isHovered = false;
let pointerDownPos = { x: 0, y: 0 };
window.addEventListener('pointermove', (event) => {
pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
});
window.addEventListener('pointerdown', (event) => {
pointerDownPos = { x: event.clientX, y: event.clientY };
});
window.addEventListener('pointerup', (event) => {
const dragDist = Math.hypot(
event.clientX - pointerDownPos.x,
event.clientY - pointerDownPos.y
);
if (dragDist > 5 || !isHovered || !potionModel) return;
selectPotion(currentThemeIndex + 1);
});
window.addEventListener('resize', () => {
camera.aspect = window.innerWidth / window.innerHeight;
camera.updateProjectionMatrix();
renderer.setSize(window.innerWidth, window.innerHeight);
composer.setSize(window.innerWidth, window.innerHeight);
});
const timer = new THREE.Timer();
function animate(timestamp) {
requestAnimationFrame(animate);
timer.update(timestamp);
const delta = timer.getDelta();
const elapsed = timer.getElapsed();
// Smooth camera reset glide
if (isResettingCamera) {
camera.position.lerp(defaultCameraPos, 0.08);
controls.target.lerp(defaultControlsTarget, 0.08);
if (
camera.position.distanceTo(defaultCameraPos) < 0.02 &&
controls.target.distanceTo(defaultControlsTarget) < 0.02
) {
camera.position.copy(defaultCameraPos);
controls.target.copy(defaultControlsTarget);
isResettingCamera = false;
}
}
if (potionModel) {
raycaster.setFromCamera(pointer, camera);
const hits = raycaster.intersectObject(potionModel, true);
isHovered = hits.length > 0;
document.body.style.cursor = isHovered ? 'pointer' : 'default';
if (hudBox) hudBox.classList.toggle('attuned', isHovered);
// Smoothly adjust spin speed and float height
// const targetSpin = isHovered ? 2.2 : 0.5;
potionModel.rotation.y += 0.5 * delta; // targetSpin replaced with 0.5
potionModel.position.y = potionBaseY + Math.sin(elapsed * 2) * 0.07;
if (liquidMaterial) {
const baseIntensity = potionThemes.at(currentThemeIndex).intensity;
const targetIntensity = isHovered ? baseIntensity * 1.2 : baseIntensity;
liquidMaterial.emissiveIntensity = THREE.MathUtils.lerp(
liquidMaterial.emissiveIntensity,
targetIntensity,
0.1
);
}
// Sloshing liquid wave displacement
if (liquidMesh && liquidBasePositions) {
const targetSlosh = isHovered ? 0.80 : 0.50;
sloshEnergy = THREE.MathUtils.lerp(sloshEnergy, targetSlosh, 0.04);
const posAttr = liquidMesh.geometry.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
const bx = liquidBasePositions[i * 3];
const by = liquidBasePositions[i * 3 + 1];
const bz = liquidBasePositions[i * 3 + 2];
// Tilt + ripple wave across the upper liquid surface
const wave =
Math.sin(bx * 6.0 + elapsed * 4.5) *
Math.cos(bz * 6.0 + elapsed * 3.8) *
0.025 *
sloshEnergy;
const tilt = Math.sin(elapsed * 2.5) * bx * 0.045 * sloshEnergy;
posAttr.setY(i, by + wave + tilt);
}
posAttr.needsUpdate = true;
}
// Rising bubbles inside the flask
const bAttr = bubbleGeometry.attributes.position;
for (let i = 0; i < bubbleCount; i++) {
const b = bubbleData[i];
let by = bAttr.getY(i) + b.speed * (isHovered ? 1.6 : 1.0) * delta;
if (by > bubbleBounds.maxY) {
by = bubbleBounds.minY;
}
const sway = Math.sin(elapsed * 4 + b.wobblePhase) * 0.02;
bAttr.setXYZ(
i,
Math.cos(b.theta) * b.r + sway,
by,
Math.sin(b.theta) * b.r + sway
);
}
bAttr.needsUpdate = true;
}
// Pulse pedestal light subtly
pedestal.glowLight.intensity = 2.1 + Math.sin(elapsed * 2) * 0.3;
// Update ambient spiraling particles
const posAttr = particleGeometry.attributes.position;
for (let i = 0; i < particleCount; i++) {
const p = particleData[i];
p.angle += p.speed * (isHovered ? 2.0 : 1.0) * delta;
let y = posAttr.getY(i) + p.riseSpeed * delta;
if (y > 2.2) y = -0.1;
const wobble = Math.sin(elapsed * 2 + p.phase) * 0.08;
posAttr.setXYZ(
i,
Math.cos(p.angle) * (p.radius + wobble),
y,
Math.sin(p.angle) * (p.radius + wobble)
);
}
posAttr.needsUpdate = true;
// Update click burst particles
if (burstLife > 0) {
burstLife = Math.max(0, burstLife - delta * 1.4);
burstMaterial.opacity = burstLife;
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
controls.update();
composer.render();
}
animate();