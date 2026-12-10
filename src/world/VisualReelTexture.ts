import * as THREE from 'three';
import type { EpochSpec } from '../data/epochs';

export class VisualReelTexture {
  public readonly texture: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly epoch: EpochSpec;
  private lastDrawTime = -1;
  private readonly frameInterval = 1 / 20;

  constructor(epoch: EpochSpec, width = 512, height = 320) {
    this.epoch = epoch;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;

    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('ITIHASA: Failed to acquire 2D context for VisualReelTexture.');
    }
    this.ctx = context;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;

    this.draw(0);
  }

  public update(elapsed: number, force = false): void {
    if (!force && elapsed - this.lastDrawTime < this.frameInterval) {
      return;
    }
    this.lastDrawTime = elapsed;
    this.draw(elapsed);
  }

  public dispose(): void {
    this.texture.dispose();
  }

  private draw(t: number): void {
    const { ctx, canvas, epoch } = this;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#F5F1E8';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#EAE4D7';
    ctx.fillRect(16, 16, w - 32, h - 32);

    ctx.strokeStyle = 'rgba(22, 21, 19, 0.1)';
    ctx.lineWidth = 1;
    const step = 32;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 16);
      ctx.lineTo(x, h - 16);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(16, y);
      ctx.lineTo(w - 16, y);
    }
    ctx.stroke();

    ctx.save();
    this.drawEpochMotif(t, w, h);
    ctx.restore();

    ctx.strokeStyle = 'rgba(22, 21, 19, 0.28)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.fillStyle = '#B84A27';
    ctx.font = '600 11px "Space Mono", monospace';
    ctx.fillText(`PLATE ${epoch.numeral} · ${epoch.era.toUpperCase()}`, 28, 38);

    ctx.fillStyle = '#6A655C';
    ctx.font = '400 11px "Space Mono", monospace';
    ctx.fillText(`FOLIO ${String(Math.floor(t * 2) % 99 + 1).padStart(2, '0')}`, w - 88, 38);

    ctx.fillStyle = '#161513';
    ctx.font = '500 24px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(epoch.title, 28, h - 46);

    ctx.fillStyle = '#6A655C';
    ctx.font = '400 11px "Space Mono", monospace';
    ctx.fillText(epoch.subtitle.slice(0, 50), 28, h - 26);

    this.texture.needsUpdate = true;
  }

  private drawEpochMotif(t: number, w: number, h: number): void {
    const { ctx, epoch } = this;
    const cx = w * 0.65;
    const cy = h * 0.48;

    switch (epoch.id) {
      case 'indus-valley': {
        for (let i = 0; i < 6; i++) {
          const breathe = Math.sin(t * 0.9 - i * 0.4) * 2;
          const size = 136 - i * 18 + breathe;
          ctx.strokeStyle = i === 3 ? '#B84A27' : 'rgba(22, 21, 19, 0.55)';
          ctx.lineWidth = i === 3 ? 1.8 : 1.1;
          ctx.strokeRect(cx - size * 0.6, cy - size * 0.42, size * 1.2, size * 0.84);
        }
        ctx.fillStyle = 'rgba(22, 21, 19, 0.75)';
        for (let k = 0; k < 6; k++) {
          const barH = 14 + Math.sin(t * 1.4 + k) * 4;
          ctx.fillRect(36 + k * 20, cy - barH * 0.5, 9, barH);
        }
        break;
      }

      case 'classical-golden-age': {
        const radii = [66, 44, 24];
        let ox = cx;
        let oy = cy;
        radii.forEach((r, idx) => {
          ctx.strokeStyle = idx === 1 ? '#B84A27' : 'rgba(22, 21, 19, 0.52)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.stroke();
          const angle = t * (0.45 + idx * 0.35) * (idx % 2 === 0 ? 1 : -1);
          const nx = ox + Math.cos(angle) * r;
          const ny = oy + Math.sin(angle) * r;
          ctx.fillStyle = idx === radii.length - 1 ? '#B84A27' : '#161513';
          ctx.beginPath();
          ctx.arc(nx, ny, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ox = nx;
          oy = ny;
        });
        break;
      }

      case 'sultanate-mughal': {
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.08);
        for (let layer = 0; layer < 2; layer++) {
          ctx.rotate(Math.PI / 8);
          ctx.strokeStyle = layer === 0 ? 'rgba(22, 21, 19, 0.65)' : '#B84A27';
          ctx.lineWidth = 1.3;
          const r = 60 - layer * 10;
          ctx.strokeRect(-r, -r, r * 2, r * 2);
        }
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(22, 21, 19, 0.45)';
        ctx.stroke();
        break;
      }

      case 'resistance-swaraj': {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.55);
        ctx.strokeStyle = '#161513';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 54, 0, Math.PI * 2);
        ctx.stroke();
        for (let s = 0; s < 10; s++) {
          const a = (s / 10) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 54, Math.sin(a) * 54);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = '#B84A27';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 28; x < cx - 64; x += 4) {
          const y = cy + Math.sin(x * 0.07 - t * 2.2) * 10;
          if (x === 28) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        break;
      }

      case 'republic-cosmos': {
        ctx.strokeStyle = 'rgba(22, 21, 19, 0.65)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let x = 28; x < w - 28; x += 6) {
          const y = cy + Math.sin(x * 0.032 - t * 1.1) * 38;
          if (x === 28) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        const markerX = 28 + ((t * 48) % (w - 56));
        const markerY = cy + Math.sin(markerX * 0.032 - t * 1.1) * 38;
        ctx.fillStyle = '#B84A27';
        ctx.fillRect(markerX - 4, markerY - 4, 8, 8);
        break;
      }
    }
  }
}
