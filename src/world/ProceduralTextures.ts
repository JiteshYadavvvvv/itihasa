import * as THREE from 'three';

export function createStoneNormalTexture(size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ITIHASA: Failed to acquire 2D context for stone normal map.');
  }

  const heights = new Float32Array(size * size);
  const rows = 8;
  const rowH = size / rows;

  for (let y = 0; y < size; y++) {
    const rowIdx = Math.floor(y / rowH);
    const localY = (y % rowH) / rowH;
    const cols = 4;
    const colW = size / cols;
    const stagger = (rowIdx % 2) * (colW * 0.5);

    for (let x = 0; x < size; x++) {
      const sx = (x + stagger) % size;
      const localX = (sx % colW) / colW;

      const seamY = Math.min(localY, 1 - localY);
      const seamX = Math.min(localX, 1 - localX);
      const mortar = Math.min(
        THREE.MathUtils.smoothstep(seamY, 0, 0.045),
        THREE.MathUtils.smoothstep(seamX, 0, 0.028)
      );

      const grain =
        Math.sin(x * 0.11 + Math.cos(y * 0.07) * 2.1) * 0.14 +
        Math.cos(y * 0.19 - Math.sin(x * 0.09) * 1.7) * 0.1 +
        Math.sin((x + y) * 0.37) * 0.05;

      heights[y * size + x] = mortar * (0.68 + grain);
    }
  }

  const img = ctx.createImageData(size, size);
  const strength = 2.6;

  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;

      const dx = ((heights[y * size + xp] ?? 0) - (heights[y * size + xm] ?? 0)) * strength;
      const dy = ((heights[yp * size + x] ?? 0) - (heights[ym * size + x] ?? 0)) * strength;

      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;

      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

export function createFoliageSilhouetteTexture(variant: 'left' | 'right', size = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ITIHASA: Failed to acquire 2D context for foliage texture.');
  }

  ctx.clearRect(0, 0, size, size);

  const drawLeaf = (x: number, y: number, len: number, width: number, angle: number, alpha: number): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(width, len * 0.28, width * 0.85, len * 0.72, 0, len);
    ctx.bezierCurveTo(-width * 0.85, len * 0.72, -width, len * 0.28, 0, 0);
    ctx.fill();
    ctx.restore();
  };

  const drawTendril = (startX: number, dropLen: number, curveBias: number, leafCount: number, seed: number): void => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(startX, -8);

    const steps = 28;
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x =
        startX +
        Math.sin(t * Math.PI * 1.4 + seed) * 26 * t +
        curveBias * t * t * 48;
      const y = t * dropLen;
      pts.push({ x, y });
      if (i > 0) ctx.lineTo(x, y);
    }
    ctx.stroke();

    for (let l = 1; l <= leafCount; l++) {
      const t = l / (leafCount + 1);
      const p = pts[Math.min(Math.floor(t * steps), steps)];
      if (!p) continue;
      const side = l % 2 === 0 ? 1 : -1;
      const leafLen = (34 - t * 14) * (0.85 + Math.sin(l * 2.1 + seed) * 0.2);
      const leafW = leafLen * 0.42;
      const angle = side * (0.65 + t * 0.35) + curveBias * 0.2;
      drawLeaf(p.x, p.y, leafLen, leafW, angle, 0.85 - t * 0.22);
    }
  };

  const dir = variant === 'left' ? 1 : -1;
  const bases =
    variant === 'left'
      ? [36, 78, 128, 184, 245, 310]
      : [476, 434, 384, 328, 267, 202];

  bases.forEach((bx, idx) => {
    const drop = size * (0.88 - idx * 0.095);
    const leaves = Math.max(7, 15 - idx * 2);
    drawTendril(bx, drop, dir * (0.35 + idx * 0.12), leaves, idx * 1.7);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

