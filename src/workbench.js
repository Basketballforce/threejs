import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TABLE_RUNES = [
  'ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ',
  'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛏ', 'ᛒ', 'ᛖ', 'ᛗ', 'ᛚ', 'ᛜ', 'ᛞ', 'ᛟ',
];

const SPELL_INSCRIPTIONS = [
  'IGNIS • AQUA • TERRA • AER • AETHER',
  'TRANSMUTATIO SUBSTANTIAE PER IGNEM',
  'SOLVE ET COAGULA • ARCANUM VITAE',
  'CONIUNCTIO ASTRORUM ET ELEMENTORUM',
];

// 1. Procedural Aged Wood Plank & Grain Texture (generated once on startup)
function createAgedWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#261811';
  ctx.fillRect(0, 0, 512, 256);

  const plankCount = 5;
  const plankH = 256 / plankCount;

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const shade = 22 + ((p * 7) % 10);
    ctx.fillStyle = `rgb(${shade + 14}, ${shade + 2}, ${shade - 4})`;
    ctx.fillRect(0, y0 + 2, 512, plankH - 4);

    for (let i = 0; i < 45; i++) {
      const gy = y0 + 3 + Math.random() * (plankH - 6);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(10, 5, 3, 0.28)' : 'rgba(65, 42, 28, 0.18)';
      ctx.lineWidth = 0.8 + Math.random() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        170, gy + (Math.random() - 0.5) * 6,
        340, gy + (Math.random() - 0.5) * 6,
        512, gy
      );
      ctx.stroke();
    }

    ctx.fillStyle = '#0e0806';
    ctx.fillRect(0, y0, 512, 2.5);
  }

  const grad = ctx.createRadialGradient(256, 128, 60, 256, 128, 280);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// 2. White-on-Black Emissive Engraving Texture (tinted by material.emissive at zero CPU cost)
function createTableEngravingTexture() {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Helper: map workbench world (x, z) onto canvas (px, py)
  // Tabletop spans x: [-2.8, 2.8] (5.6 units), z: [-1.35, 1.35] (2.7 units)
  const toX = (wx) => ((wx + 2.8) / 5.6) * w;
  const toY = (wz) => ((wz + 1.35) / 2.7) * h;
  const scaleX = w / 5.6;

  // A. Double Outer Ritual Border Frame
  ctx.lineWidth = 2.5;
  ctx.strokeRect(22, 20, w - 44, h - 40);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(32, 30, w - 64, h - 60);

  // Corner Starburst Sigils
  [,
    [w - 54, 52],
    [54, h - 52],
    [w - 54, h - 52],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
      ctx.lineTo(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22);
      ctx.stroke();
    }
  });

  // B. Sacred Geometric Conduits Linking Book (-1.25, 0.05) <-> Astrolabe (0, -0.58) <-> Potion (1.2, 0)
  const bx = toX(-1.25);
  const by = toY(0.05);
  const ax = toX(0);
  const ay = toY(-0.58);
  const px = toX(1.2);
  const py = toY(0);

  // Triangle circuit lines connecting the 3 prop centers
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(ax, ay);
  ctx.lineTo(px, py);
  ctx.closePath();
  ctx.stroke();

  // Parallel inner thin circuit lines
  ctx.lineWidth = 1.0;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(bx, by + 12);
  ctx.lineTo(ax, ay + 14);
  ctx.lineTo(px, py + 12);
  ctx.stroke();
  ctx.setLineDash([]);

  // C. Engraved Transmutation Circle & Rune Ring around the Potion Plinth (Right)
  const pOuterR = 1.16 * scaleX;
  const pMidR = 1.04 * scaleX;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(px, py, pOuterR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(px, py, pMidR, 0, Math.PI * 2);
  ctx.stroke();

  // 24 Runes engraved around the Potion Plinth perimeter
  ctx.font = 'bold 14px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const runeRingR = (pOuterR + pMidR) * 0.5;
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const rx = px + Math.cos(angle) * runeRingR;
    const ry = py + Math.sin(angle) * runeRingR;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(TABLE_RUNES[i % TABLE_RUNES.length], 0, 0);
    ctx.restore();
  }

  // D. Celestial Astrolabe Compass Rose & Zodiac Ring (Center-Back)
  const aOuterR = 0.74 * scaleX;
  const aInnerR = 0.63 * scaleX;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(ax, ay, aOuterR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(ax, ay, aInnerR, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2;
    const r1 = i % 2 === 0 ? aInnerR * 0.88 : aInnerR;
    const r2 = aOuterR * 1.06;
    ctx.beginPath();
    ctx.moveTo(ax + Math.cos(angle) * r1, ay + Math.sin(angle) * r1);
    ctx.lineTo(ax + Math.cos(angle) * r2, ay + Math.sin(angle) * r2);
    ctx.stroke();

    if (i % 2 === 0) {
      const gx = ax + Math.cos(angle) * ((aOuterR + aInnerR) * 0.5);
      const gy = ay + Math.sin(angle) * ((aOuterR + aInnerR) * 0.5);
      ctx.fillText(TABLE_RUNES[(i + 5) % TABLE_RUNES.length], gx, gy);
    }
  }

  // E. Center Focal Alchemical Sigil (Hexagram + Concentric Circles between the 3 Props)
  const cx = toX(0);
  const cy = toY(0.38);
  const sigilR = 46;

  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy, sigilR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(cx, cy, sigilR * 0.76, 0, Math.PI * 2);
  ctx.stroke();

  // Interlocking Upward & Downward Triangles (Alchemical Fire + Water = Harmony)
  for (let t = 0; t < 2; t++) {
    const offset = t === 0 ? -Math.PI / 2 : Math.PI / 2;
    ctx.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = offset + (k / 3) * Math.PI * 2;
      const tx = cx + Math.cos(a) * (sigilR * 0.74);
      const ty = cy + Math.sin(a) * (sigilR * 0.74);
      if (k === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    }
    ctx.stroke();
  }

  // F. Glowing Arcane Spell Inscriptions & Runic Formulas along the Tabletop
  ctx.font = 'bold 11px Cinzel, Georgia, serif';
  ctx.fillText(SPELL_INSCRIPTIONS[2], w * 0.5, h - 42);
  ctx.fillText(SPELL_INSCRIPTIONS[3], w * 0.5, 42);

  // Side vertical spell columns flanking the table
  ctx.font = 'bold 13px serif';
  for (let row = 0; row < 6; row++) {
    const ry = 115 + row * 46;
    const leftGlyphs = `${TABLE_RUNES[row]}  ${TABLE_RUNES[row + 6]}  ${TABLE_RUNES[row + 12]}`;
    const rightGlyphs = `${TABLE_RUNES[row + 3]}  ${TABLE_RUNES[row + 9]}  ${TABLE_RUNES[row + 15]}`;
    ctx.fillText(leftGlyphs, 68, ry);
    ctx.fillText(rightGlyphs, w - 68, ry);
  }

  // Horizontal latin-runic formula lines beneath the center sigil
  ctx.font = 'italic 10px Georgia, serif';
  ctx.fillText(SPELL_INSCRIPTIONS[0], cx, cy + sigilR + 18);
  ctx.fillText(SPELL_INSCRIPTIONS[1], cx, cy + sigilR + 33);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createAlchemistWorkbench(
  initialHexColor,
  initialIntensity = 0.72,
  initialOuterIntensity = 0.92
) {
  const group = new THREE.Group();

  const woodTexture = createAgedWoodTexture();
  const woodMat = new THREE.MeshStandardMaterial({
    map: woodTexture,
    roughnessMap: woodTexture,
    roughness: 0.78,
    metalness: 0.06,
  });

  const stoneTrimMat = new THREE.MeshStandardMaterial({
    color: 0x262830,
    roughness: 0.86,
    metalness: 0.14,
  });

  const brassTrimMat = new THREE.MeshStandardMaterial({
    color: 0xc89632,
    roughness: 0.34,
    metalness: 0.9,
    envMapIntensity: 0.85,
  });

  const potionX = 1.2;
  const bookX = -1.25;
  const astrolabeX = 0;
  const astrolabeZ = -0.58;

  // 1. Aged Oak Plank Tabletop (top surface sits at y = -0.15)
  const tableTopGeo = new THREE.BoxGeometry(5.6, 0.22, 2.7);
  const tableTop = new THREE.Mesh(tableTopGeo, woodMat);
  tableTop.position.set(0, -0.26, 0);
  group.add(tableTop);

  // 2. Merged Carved Stone Trim, Stepped Pedestal Legs & 3 Prop Plinths (1 draw call)
  const stoneParts = [];

  const rimGeo = new THREE.BoxGeometry(5.78, 0.15, 2.88);
  rimGeo.translate(0, -0.28, 0);
  stoneParts.push(rimGeo);

  [-2.15, 2.15].forEach((lx) => {
    const col = new THREE.BoxGeometry(0.42, 1.32, 2.05);
    col.translate(lx, -1.02, 0);
    stoneParts.push(col);

    const foot = new THREE.BoxGeometry(0.58, 0.14, 2.25);
    foot.translate(lx, -1.66, 0);
    stoneParts.push(foot);
  });

  const plinthGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.08, 32);
  plinthGeo.translate(potionX, -0.11, 0);
  stoneParts.push(plinthGeo);

  const lecternGeo = new THREE.BoxGeometry(1.75, 0.1, 1.35);
  lecternGeo.rotateX(0.18);
  lecternGeo.translate(bookX, -0.11, 0.05);
  stoneParts.push(lecternGeo);

  const astroPlinthGeo = new THREE.CylinderGeometry(0.56, 0.64, 0.06, 32);
  astroPlinthGeo.translate(astrolabeX, -0.12, astrolabeZ);
  stoneParts.push(astroPlinthGeo);

  const mergedStoneGeo = mergeGeometries(stoneParts);
  group.add(new THREE.Mesh(mergedStoneGeo, stoneTrimMat));
  stoneParts.forEach((g) => g.dispose());

  // 3. Merged Forged Brass Corner Brackets & Plinth Trim Rings (1 draw call)
  const brassParts = [];

  [
    [-2.86, -1.41],
    [2.86, -1.41],
    [-2.86, 1.41],
    [2.86, 1.41],
  ].forEach(([cx, cz]) => {
const corner = new THREE.BoxGeometry(0.18, 0.17, 0.18);
corner.translate(cx, -0.275, cz);
brassParts.push(corner);
});
const potionBrassRim = new THREE.TorusGeometry(0.96, 0.016, 10, 48);
potionBrassRim.rotateX(Math.PI / 2);
potionBrassRim.translate(potionX, -0.075, 0);
brassParts.push(potionBrassRim);
const astroBrassRim = new THREE.TorusGeometry(0.57, 0.014, 10, 48);
astroBrassRim.rotateX(Math.PI / 2);
astroBrassRim.translate(astrolabeX, -0.092, astrolabeZ);
brassParts.push(astroBrassRim);
const mergedBrassGeo = mergeGeometries(brassParts);
group.add(new THREE.Mesh(mergedBrassGeo, brassTrimMat));
brassParts.forEach((g) => g.dispose());
// 4. Engraved Runic Tabletop Overlay (1 draw call, zero-cost GPU tinting)
const engravingTexture = createTableEngravingTexture();
const engravingMat = new THREE.MeshBasicMaterial({
map: engravingTexture,
color: new THREE.Color(initialHexColor).multiplyScalar(1.35),
transparent: true,
blending: THREE.AdditiveBlending,
depthWrite: false,
});
const engravingGeo = new THREE.PlaneGeometry(5.56, 2.66);
engravingGeo.rotateX(-Math.PI / 2);
const engravingMesh = new THREE.Mesh(engravingGeo, engravingMat);
engravingMesh.position.set(0, -0.148, 0);
group.add(engravingMesh);
// 5. Merged 3D Glowing Plinth Rings on Potion & Astrolabe Pedestals (1 draw call)
const glowRingMat = new THREE.MeshStandardMaterial({
color: new THREE.Color(initialHexColor),
emissive: new THREE.Color(initialHexColor),
emissiveIntensity: initialIntensity * 1.15,
roughness: 0.35,
metalness: 0.2,
side: THREE.DoubleSide,
});
const innerRingGeo = new THREE.RingGeometry(0.64, 0.71, 48);
innerRingGeo.rotateX(-Math.PI / 2);
innerRingGeo.translate(potionX, -0.068, 0);
const astroRingGeo = new THREE.RingGeometry(0.41, 0.46, 48);
astroRingGeo.rotateX(-Math.PI / 2);
astroRingGeo.translate(astrolabeX, -0.088, astrolabeZ);
const mergedPlinthRings = mergeGeometries([innerRingGeo, astroRingGeo]);
group.add(new THREE.Mesh(mergedPlinthRings, glowRingMat));
innerRingGeo.dispose();
astroRingGeo.dispose();
// 6. Colored PointLights for Each Prop
const glowLight = new THREE.PointLight(initialHexColor, 0.35, 3.2);
glowLight.position.set(potionX, 0.2, 0);
group.add(glowLight);
const bookLight = new THREE.PointLight(initialHexColor, 0.25, 2.5);
bookLight.position.set(bookX, 0.45, 0.25);
group.add(bookLight);
const astrolabeLight = new THREE.PointLight(initialHexColor, 0.45, 2.8);
astrolabeLight.position.set(astrolabeX, 0.75, astrolabeZ);
group.add(astrolabeLight);
// 7. Outer Ambient Floor Ring framing the Workbench
const outerRingMat = glowRingMat.clone();
outerRingMat.emissiveIntensity = initialOuterIntensity;
const outerTorusGeo = new THREE.TorusGeometry(3.4, 0.02, 12, 96);
outerTorusGeo.rotateX(Math.PI / 2);
const outerTorusMesh = new THREE.Mesh(outerTorusGeo, outerRingMat);
outerTorusMesh.position.y = -1.72;
group.add(outerTorusMesh);
function setColor(hexColor, intensity = 0.72, outerIntensity = 0.92) {
glowRingMat.color.setHex(hexColor);
glowRingMat.emissive.setHex(hexColor);
glowRingMat.emissiveIntensity = intensity * 1.15;
engravingMat.color.setHex(hexColor).multiplyScalar(1.15 + intensity * 0.35);
outerRingMat.color.setHex(hexColor);
outerRingMat.emissive.setHex(hexColor);
outerRingMat.emissiveIntensity = outerIntensity;
glowLight.color.setHex(hexColor);
bookLight.color.setHex(hexColor);
astrolabeLight.color.setHex(hexColor);
}
return {
group,
setColor,
glowLight,
bookLight,
astrolabeLight,
potionAnchor: new THREE.Vector3(potionX, -0.07, 0),
bookAnchor: new THREE.Vector3(bookX, -0.04, 0.05),
astrolabeAnchor: new THREE.Vector3(astrolabeX, -0.09, astrolabeZ),
};
}