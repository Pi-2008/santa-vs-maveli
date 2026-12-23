import * as THREE from 'three';

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface ArenaTextureSet {
  snowGround: THREE.CanvasTexture;
  keralaGround: THREE.CanvasTexture;
  stoneCourtyard: THREE.CanvasTexture;
  pookalam: THREE.CanvasTexture;
  centerEmblem: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  mistWisp: THREE.CanvasTexture;
  snowFlake: THREE.CanvasTexture;
  sunGlow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createArenaTextures(maxAnisotropy: number): ArenaTextureSet {
  // 1. Crisp faceted snow albedo
  const [snowC, snowCtx] = makeCanvas(256);
  snowCtx.fillStyle = '#eaf4fc';
  snowCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const r = 14 + (i % 5) * 9;
    snowCtx.fillStyle = i % 2 === 0 ? 'rgba(205, 232, 252, 0.55)' : 'rgba(255, 255, 255, 0.72)';
    snowCtx.beginPath();
    snowCtx.arc(x, y, r, 0, Math.PI * 2);
    snowCtx.fill();
  }
  // Subtle sparkle speckles
  snowCtx.fillStyle = 'rgba(125, 211, 252, 0.45)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 71 + 19) % 256;
    const y = (i * 43 + 11) % 256;
    snowCtx.fillRect(x, y, 2, 2);
  }
  const snowGround = finalizeColorTexture(snowC, 5, 6, maxAnisotropy);

  // 2. Warm lush Kerala grass albedo
  const [grassC, grassCtx] = makeCanvas(256);
  grassCtx.fillStyle = '#5da43c';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    const x = (i * 47) % 256;
    const y = (i * 83) % 256;
    const r = 12 + (i % 4) * 10;
    grassCtx.fillStyle = i % 3 === 0 ? 'rgba(132, 189, 54, 0.42)' : 'rgba(56, 128, 42, 0.35)';
    grassCtx.beginPath();
    grassCtx.arc(x, y, r, 0, Math.PI * 2);
    grassCtx.fill();
  }
  // Scattered marigold petals
  for (let i = 0; i < 24; i++) {
    const x = (i * 91 + 13) % 256;
    const y = (i * 61 + 27) % 256;
    grassCtx.fillStyle = i % 2 === 0 ? '#facc15' : '#f97316';
    grassCtx.beginPath();
    grassCtx.arc(x, y, 2.2, 0, Math.PI * 2);
    grassCtx.fill();
  }
  const keralaGround = finalizeColorTexture(grassC, 5, 6, maxAnisotropy);

  // 3. Neutral flagstone courtyard
  const [stoneC, stoneCtx] = makeCanvas(256);
  stoneCtx.fillStyle = '#b9c2cf';
  stoneCtx.fillRect(0, 0, 256, 256);
  stoneCtx.strokeStyle = '#9aa5b5';
  stoneCtx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    const y = row * 64;
    const offset = row % 2 === 0 ? 0 : 32;
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + offset;
      stoneCtx.fillStyle = (row + col) % 2 === 0 ? '#cfd6e0' : '#c2cbd7';
      stoneCtx.fillRect(x + 3, y + 3, 58, 58);
      stoneCtx.strokeRect(x + 2, y + 2, 60, 60);
    }
  }
  const stoneCourtyard = finalizeColorTexture(stoneC, 2, 6, maxAnisotropy);

  // 4. Authentic Onam Pookalam floral carpet medallion
  const [pookC, pookCtx] = makeCanvas(512);
  pookCtx.clearRect(0, 0, 512, 512);
  const cx = 256;
  const cy = 256;
  const rings: Array<{ r: number; petals: number; color: string; inner: number }> = [
    { r: 236, petals: 24, color: '#15803d', inner: 210 },
    { r: 212, petals: 16, color: '#f97316', inner: 174 },
    { r: 176, petals: 16, color: '#facc15', inner: 138 },
    { r: 140, petals: 12, color: '#be123c', inner: 104 },
    { r: 106, petals: 12, color: '#fef9c3', inner: 72 },
    { r: 74, petals: 8, color: '#f97316', inner: 42 },
  ];
  // Base disk
  pookCtx.fillStyle = '#14532d';
  pookCtx.beginPath();
  pookCtx.arc(cx, cy, 240, 0, Math.PI * 2);
  pookCtx.fill();

  for (const ring of rings) {
    pookCtx.fillStyle = ring.color;
    for (let i = 0; i < ring.petals; i++) {
      const angle = (i / ring.petals) * Math.PI * 2;
      const nextAngle = ((i + 0.5) / ring.petals) * Math.PI * 2;
      const prevAngle = ((i - 0.5) / ring.petals) * Math.PI * 2;
      pookCtx.beginPath();
      pookCtx.moveTo(cx + Math.cos(prevAngle) * ring.inner, cy + Math.sin(prevAngle) * ring.inner);
      pookCtx.lineTo(cx + Math.cos(angle) * ring.r, cy + Math.sin(angle) * ring.r);
      pookCtx.lineTo(cx + Math.cos(nextAngle) * ring.inner, cy + Math.sin(nextAngle) * ring.inner);
      pookCtx.closePath();
      pookCtx.fill();
    }
    pookCtx.beginPath();
    pookCtx.arc(cx, cy, ring.inner + 4, 0, Math.PI * 2);
    pookCtx.fill();
  }
  pookCtx.fillStyle = '#facc15';
  pookCtx.beginPath();
  pookCtx.arc(cx, cy, 38, 0, Math.PI * 2);
  pookCtx.fill();
  const pookalam = finalizeColorTexture(pookC, 1, 1, maxAnisotropy);

  // 5. Center split emblem (icy snowflake vs golden Kerala floral swirl)
  const [embC, embCtx] = makeCanvas(512);
  embCtx.clearRect(0, 0, 512, 512);
  // Left icy semicircle
  embCtx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  embCtx.beginPath();
  embCtx.arc(256, 256, 232, Math.PI / 2, Math.PI * 1.5);
  embCtx.closePath();
  embCtx.fill();
  embCtx.strokeStyle = '#38bdf8';
  embCtx.lineWidth = 14;
  embCtx.beginPath();
  embCtx.arc(256, 256, 224, Math.PI / 2, Math.PI * 1.5);
  embCtx.stroke();

  // Right golden semicircle
  embCtx.fillStyle = 'rgba(250, 204, 21, 0.25)';
  embCtx.beginPath();
  embCtx.arc(256, 256, 232, -Math.PI / 2, Math.PI / 2);
  embCtx.closePath();
  embCtx.fill();
  embCtx.strokeStyle = '#f59e0b';
  embCtx.lineWidth = 14;
  embCtx.beginPath();
  embCtx.arc(256, 256, 224, -Math.PI / 2, Math.PI / 2);
  embCtx.stroke();

  // Center dividing bar
  embCtx.fillStyle = '#f8fafc';
  embCtx.fillRect(250, 24, 12, 464);

  // Snowflake arms on left
  embCtx.strokeStyle = '#e0f2fe';
  embCtx.lineWidth = 12;
  embCtx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = Math.PI * 0.68 + i * 0.56;
    embCtx.beginPath();
    embCtx.moveTo(240, 256);
    embCtx.lineTo(240 + Math.cos(a) * 145, 256 + Math.sin(a) * 145);
    embCtx.stroke();
  }

  // Golden sun rays on right
  embCtx.strokeStyle = '#fde047';
  embCtx.lineWidth = 12;
  for (let i = 0; i < 3; i++) {
    const a = -0.56 + i * 0.56;
    embCtx.beginPath();
    embCtx.moveTo(272, 256);
    embCtx.lineTo(272 + Math.cos(a) * 145, 256 + Math.sin(a) * 145);
    embCtx.stroke();
  }
  const centerEmblem = finalizeColorTexture(embC, 1, 1, maxAnisotropy);

  // 6. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 18, 28, 0.52)');
  grad.addColorStop(0.55, 'rgba(12, 18, 28, 0.24)');
  grad.addColorStop(1, 'rgba(12, 18, 28, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeColorTexture(shC, 1, 1, maxAnisotropy);

  // 7. Soft drifting frost mist wisp (for low-lying winter atmosphere)
  const [mistC, mistCtx] = makeCanvas(128);
  const mistGrad = mistCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  mistGrad.addColorStop(0, 'rgba(226, 244, 255, 0.55)');
  mistGrad.addColorStop(0.45, 'rgba(186, 230, 253, 0.28)');
  mistGrad.addColorStop(1, 'rgba(186, 230, 253, 0)');
  mistCtx.fillStyle = mistGrad;
  mistCtx.fillRect(0, 0, 128, 128);
  const mistWisp = finalizeColorTexture(mistC, 1, 1, maxAnisotropy);

  // 8. Soft glowing snowflake particle sprite
  const [flakeC, flakeCtx] = makeCanvas(64);
  const flakeGrad = flakeCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  flakeGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  flakeGrad.addColorStop(0.45, 'rgba(224, 242, 254, 0.8)');
  flakeGrad.addColorStop(1, 'rgba(224, 242, 254, 0)');
  flakeCtx.fillStyle = flakeGrad;
  flakeCtx.fillRect(0, 0, 64, 64);
  const snowFlake = finalizeColorTexture(flakeC, 1, 1, maxAnisotropy);

  // 9. Warm golden sun/lantern/pollen glow sprite
  const [glowC, glowCtx] = makeCanvas(128);
  const glowGrad = glowCtx.createRadialGradient(64, 64, 3, 64, 64, 62);
  glowGrad.addColorStop(0, 'rgba(255, 248, 200, 0.95)');
  glowGrad.addColorStop(0.35, 'rgba(251, 191, 36, 0.45)');
  glowGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  glowCtx.fillStyle = glowGrad;
  glowCtx.fillRect(0, 0, 128, 128);
  const sunGlow = finalizeColorTexture(glowC, 1, 1, maxAnisotropy);

  return {
    snowGround,
    keralaGround,
    stoneCourtyard,
    pookalam,
    centerEmblem,
    contactShadow,
    mistWisp,
    snowFlake,
    sunGlow,
    dispose: () => {
      snowGround.dispose();
      keralaGround.dispose();
      stoneCourtyard.dispose();
      pookalam.dispose();
      centerEmblem.dispose();
      contactShadow.dispose();
      mistWisp.dispose();
      snowFlake.dispose();
      sunGlow.dispose();
    },
  };
}
