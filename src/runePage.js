import * as THREE from 'three';

const SPELL_GLYPHS = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᛁ', 'ᛃ', 'ᛇ', 'ᛈ', 'ᛉ', 'ᛊ', 'ᛏ'];

export function createRunePageTexture(initialCssColor = '#00ff88', chapterIndex = 0) {
  // 1. Static Page Borders & Left-Page Runes (512x512, drawn only on rune change)
  const pageCanvas = document.createElement('canvas');
  pageCanvas.width = 512;
  pageCanvas.height = 512;
  const pCtx = pageCanvas.getContext('2d');
  const emissiveTexture = new THREE.CanvasTexture(pageCanvas);
  emissiveTexture.colorSpace = THREE.SRGBColorSpace;
  emissiveTexture.flipY = false;

  // 2. Separate Magic Circle Texture (256x256, rotated on GPU via mesh.rotation.y)
  const circleCanvas = document.createElement('canvas');
  circleCanvas.width = 256;
  circleCanvas.height = 256;
  const cCtx = circleCanvas.getContext('2d');
  const circleTexture = new THREE.CanvasTexture(circleCanvas);
  circleTexture.colorSpace = THREE.SRGBColorSpace;

  function draw(cssColor, index) {
    const w = pageCanvas.width;
    const h = pageCanvas.height;

    pCtx.fillStyle = '#000000';
    pCtx.fillRect(0, 0, w, h);

    pCtx.save();
    pCtx.strokeStyle = cssColor;
    pCtx.fillStyle = cssColor;
    pCtx.lineWidth = 2.5;

    // Left & Right Page Frames
    pCtx.strokeRect(28, 35, w * 0.39, h - 70);
    pCtx.strokeRect(w * 0.555, 35, w * 0.39, h - 70);

    // Left Page: Vertical Runic Inscriptions
    pCtx.font = 'bold 18px serif';
    pCtx.textAlign = 'center';

    for (let row = 0; row < 8; row++) {
      const y = 78 + row * 47;
      const g1 = SPELL_GLYPHS[(row + index * 3) % SPELL_GLYPHS.length];
      const g2 = SPELL_GLYPHS[(row * 2 + index + 5) % SPELL_GLYPHS.length];
      const g3 = SPELL_GLYPHS[(row + index * 5 + 9) % SPELL_GLYPHS.length];
      pCtx.fillText(`${g1}   ${g2}   ${g3}`, w * 0.255, y);

      if (row % 2 === 1 && row < 7) {
        pCtx.beginPath();
        pCtx.moveTo(48, y + 18);
        pCtx.lineTo(w * 0.415, y + 18);
        pCtx.stroke();
      }
    }
    pCtx.restore();
    emissiveTexture.needsUpdate = true;

    // Right Page: Concentric Arcane Magic Circle
    const cw = circleCanvas.width;
    const ch = circleCanvas.height;
    cCtx.fillStyle = '#000000';
    cCtx.fillRect(0, 0, cw, ch);

    cCtx.save();
    cCtx.strokeStyle = cssColor;
    cCtx.fillStyle = cssColor;
    cCtx.lineWidth = 2.5;

    const cx = cw * 0.5;
    const cy = ch * 0.5;
    const outerR = 112;
    const innerR = 78;

    cCtx.beginPath();
    cCtx.arc(cx, cy, outerR, 0, Math.PI * 2);
    cCtx.stroke();

    cCtx.beginPath();
    cCtx.arc(cx, cy, innerR, 0, Math.PI * 2);
    cCtx.stroke();

    const sides = 3 + (index % 4);
    cCtx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const angle = (i / sides) * Math.PI * 2 - Math.PI / 2;
      const px = cx + Math.cos(angle) * innerR;
      const py = cy + Math.sin(angle) * innerR;
      if (i === 0) cCtx.moveTo(px, py);
      else cCtx.lineTo(px, py);
    }
    cCtx.stroke();

    cCtx.font = 'bold 16px serif';
    cCtx.textAlign = 'center';
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + index * 0.4;
      const rx = cx + Math.cos(angle) * ((outerR + innerR) * 0.5);
      const ry = cy + Math.sin(angle) * ((outerR + innerR) * 0.5) + 6;
      cCtx.fillText(SPELL_GLYPHS[(i + index * 2) % SPELL_GLYPHS.length], rx, ry);
    }
    cCtx.restore();
    circleTexture.needsUpdate = true;
  }

  draw(initialCssColor, chapterIndex);
  return { emissiveTexture, circleTexture, draw };
}
