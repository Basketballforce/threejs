import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { POTION_THEMES, CAMERA_VIEWS } from './themes.js';
import { playTransmuteSound, toggleMute } from './soundEffects.js';
import { createAlchemistWorkbench } from './workbench.js';
import { createRunePageTexture } from './runePage.js';
import { createSanctumBackdrop } from './sanctumBackdrop.js';
import { createParticleTexture, createSanctumParticles } from './particles.js';
import { createSanctumProps } from './props.js';
import './style.css';

// --- Renderer, Scene & Post-Processing ---
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x121216);
scene.fog = new THREE.FogExp2(0x121216, 0.055);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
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
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.26, 0.35, 0.72);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// --- Initialize Modules ---
let currentThemeIndex = 0;
let activeFocus = 'overview';
const initialTheme = POTION_THEMES[0];

const particleTexture = createParticleTexture();
const workbench = createAlchemistWorkbench(initialTheme.liquid, initialTheme.intensity, initialTheme.outerIntensity);
scene.add(workbench.group);

const sanctum = createSanctumBackdrop(initialTheme.liquid, particleTexture);
scene.add(sanctum.group);

const runePage = createRunePageTexture(initialTheme.cssColor, 0);
const particles = createSanctumParticles(scene, workbench, initialTheme.particle, particleTexture);
const props = createSanctumProps(scene, workbench, runePage, initialTheme, particleTexture);

// --- HUD & Audio ---
const hudBox = document.getElementById('potion-hud');
const hudTitle = document.getElementById('potion-title');
const hudSubtitle = document.getElementById('potion-subtitle');
const hudHint = document.getElementById('potion-hint');
const runeButtons = document.querySelectorAll('.rune-btn');
const muteBtn = document.getElementById('mute-btn');
const resetBtn = document.getElementById('reset-btn');

const hudToggleBtn = document.getElementById('hud-toggle');

function toggleCompactHud() {
  if (!hudBox || !hudToggleBtn) return;
  const isCompact = hudBox.classList.toggle('compact');
  hudToggleBtn.textContent = isCompact ? '+' : '−';
  hudToggleBtn.title = isCompact ? 'Expand HUD [H]' : 'Minimize HUD [H]';
}

if (hudToggleBtn) {
  hudToggleBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    toggleCompactHud();
  });
}

function handleMuteToggle() {
  const muted = toggleMute();
  if (muteBtn) {
    muteBtn.textContent = muted ? 'Sound: Off [M]' : 'Sound: On [M]';
    muteBtn.classList.toggle('muted', muted);
  }
}

if (muteBtn) muteBtn.addEventListener('click', handleMuteToggle);

function updateHud(theme, index) {
  if (!hudBox || !hudTitle || !hudSubtitle) return;

  const isBook = activeFocus === 'book';
  const isAstro = activeFocus === 'astrolabe';
  hudTitle.textContent = isBook ? theme.bookTitle : isAstro ? theme.astroTitle : theme.name;
  hudSubtitle.textContent = isBook ? theme.bookSubtitle : isAstro ? theme.astroSubtitle : theme.subtitle;

  if (hudHint) {
    hudHint.textContent =
      activeFocus === 'potion'
        ? 'Click Flask to Transmute • [R] for Overview'
        : activeFocus !== 'overview'
        ? 'Drag to Spin • Click to Transmute • [R] for Overview'
        : 'Click Flask, Tome, or Astrolabe to Inspect';
  }

  hudTitle.style.color = theme.cssColor;
  hudTitle.style.textShadow = `0 0 14px ${theme.cssColor}aa`;
  hudBox.style.setProperty('--accent-color', theme.cssColor);
  hudBox.style.borderColor = `${theme.cssColor}66`;
  hudBox.style.boxShadow = `0 0 24px ${theme.cssColor}40, inset 0 0 12px rgba(255, 255, 255, 0.05)`;

  runeButtons.forEach((btn, i) => btn.classList.toggle('active', i === index));
  hudBox.classList.remove('transmute');
  void hudBox.offsetWidth;
  hudBox.classList.add('transmute');
}

updateHud(initialTheme, 0);

// --- Camera Gliding & Theme Transmutation ---
const desiredCameraPos = CAMERA_VIEWS.overview.pos.clone();
const desiredControlsTarget = CAMERA_VIEWS.overview.target.clone();
let isCameraGliding = false;
let pointerDirty = false;

camera.position.copy(desiredCameraPos);
controls.target.copy(desiredControlsTarget);
controls.update();

function focusCameraOn(viewKey) {
  activeFocus = viewKey;
  const view = CAMERA_VIEWS[viewKey] || CAMERA_VIEWS.overview;
  desiredCameraPos.copy(view.pos);
  desiredControlsTarget.copy(view.target);
  isCameraGliding = true;
  pointerDirty = true;
  updateHud(POTION_THEMES[currentThemeIndex], currentThemeIndex);
}

if (resetBtn) resetBtn.addEventListener('click', () => focusCameraOn('overview'));
controls.addEventListener('start', () => { isCameraGliding = false; });

function selectPotion(index) {
  currentThemeIndex = index % POTION_THEMES.length;
  const theme = POTION_THEMES[currentThemeIndex];

  props.setTheme(theme);
  runePage.draw(theme.cssColor, currentThemeIndex);
  particles.setColor(theme.particle);
  workbench.setColor(theme.liquid, theme.intensity, theme.outerIntensity);
  sanctum.setColor(theme.liquid);

  updateHud(theme, currentThemeIndex);
  playTransmuteSound(theme.chimeNotes);
  particles.triggerBurst(props.getAnchorForFocus(activeFocus), theme.particle);
}

runeButtons.forEach((btn) => {
  btn.addEventListener('click', (event) => {
    event.stopPropagation();
    selectPotion(Number(btn.dataset.index));
  });
});

window.addEventListener('keydown', (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (key === 'r') focusCameraOn('overview');
  else if (key === 'm') handleMuteToggle();
  else if (['1', '2', '3', '4'].includes(key)) selectPotion(Number(key) - 1);
  else if (key === 'h') toggleCompactHud();
});

// --- Pointer Interaction (Hover, Focus & Drag-to-Spin) ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(99, 99);
let hoveredProp = null;
let pointerDownPos = { x: 0, y: 0 };
let lastPointerPos = { x: 0, y: 0 };
let draggedProp = null;

window.addEventListener('pointermove', (event) => {
  pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  pointerDirty = true;

  if (!draggedProp) return;
  props.applyDrag(draggedProp, event.clientX - lastPointerPos.x, event.clientY - lastPointerPos.y);
  lastPointerPos = { x: event.clientX, y: event.clientY };
});

window.addEventListener('pointerdown', (event) => {
  pointerDownPos = { x: event.clientX, y: event.clientY };
  lastPointerPos = { x: event.clientX, y: event.clientY };
  if (activeFocus !== 'overview' && activeFocus !== 'potion' && hoveredProp === activeFocus) {
    draggedProp = hoveredProp;
    controls.enabled = false;
    document.body.style.cursor = 'grabbing';
  }
});

window.addEventListener('pointerup', (event) => {
  if (draggedProp) {
    draggedProp = null;
    controls.enabled = true;
    document.body.style.cursor = hoveredProp ? 'grab' : 'default';
  }

  const dragDist = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y);
  if (dragDist > 5 || !hoveredProp) return;

  if (activeFocus !== hoveredProp) {
    focusCameraOn(hoveredProp);
    if (hoveredProp !== 'potion') playTransmuteSound(POTION_THEMES[currentThemeIndex].chimeNotes);
  } else {
    selectPotion(currentThemeIndex + 1);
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
  bloomPass.setSize(window.innerWidth, window.innerHeight);
});

// --- Main Render Loop ---
const timer = new THREE.Timer();

function animate(timestamp) {
  requestAnimationFrame(animate);
  timer.update(timestamp);
  const delta = timer.getDelta();
  const elapsed = timer.getElapsed();
  const theme = POTION_THEMES[currentThemeIndex];

  if (isCameraGliding) {
    camera.position.lerp(desiredCameraPos, 0.07);
    controls.target.lerp(desiredControlsTarget, 0.07);
    pointerDirty = true;
    if (camera.position.distanceTo(desiredCameraPos) < 0.02 && controls.target.distanceTo(desiredControlsTarget) < 0.02) {
      camera.position.copy(desiredCameraPos);
      controls.target.copy(desiredControlsTarget);
      isCameraGliding = false;
    }
  }

  if (pointerDirty) {
    pointerDirty = false;
    raycaster.setFromCamera(pointer, camera);
    hoveredProp = props.raycast(raycaster);
    if (!draggedProp) {
      document.body.style.cursor = !hoveredProp
        ? 'default'
        : activeFocus === hoveredProp && hoveredProp !== 'potion'
        ? 'grab'
        : 'pointer';
    }
    if (hudBox) hudBox.classList.toggle('attuned', Boolean(hoveredProp));
  }

  props.update(delta, elapsed, theme, hoveredProp, activeFocus, draggedProp);
  particles.update(delta, elapsed);
sanctum.update(elapsed);
workbench.glowLight.intensity = theme.lightIntensity + Math.sin(elapsed * 2) * (theme.lightIntensity * 0.14);
controls.update();
composer.render();
}
animate();