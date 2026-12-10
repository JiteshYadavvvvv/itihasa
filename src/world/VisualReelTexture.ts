import * as THREE from 'three';
import type { EpochSpec } from '../data/epochs';

/**
 * Generates and animates an offscreen 2D canvas-backed Three.js CanvasTexture
 * depicting procedural historical iconography and architectural telemetry for an epoch.
 */
export class VisualReelTexture {
  public readonly texture: THREE.CanvasTexture;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly epoch: EpochSpec;
  private lastDrawTime = -1;
  private readonly frameInterval = 1 / 24;

  constructor(epoch: EpochSpec, width = 512, height = 288) {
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

    // Obsidian ground
    ctx.fillStyle = '#070709';
    ctx.fillRect(0, 0, w, h);

    // Subtle blueprint coordinate grid
    ctx.strokeStyle = 'rgba(76, 201, 240, 0.12)';
    ctx.lineWidth = 1;
    const step = 32;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Era-specific animated procedural illustration
    ctx.save();
    this.drawEpochMotif(t, w, h);
    ctx.restore();

    // Animated scanline sweep
    const scanY = ((t * 48) % (h + 40)) - 20;
    const grad = ctx.createLinearGradient(0, scanY - 16, 0, scanY + 16);
    grad.addColorStop(0, 'rgba(76, 201, 240, 0)');
    grad.addColorStop(0.5, 'rgba(76, 201, 240, 0.16)');
    grad.addColorStop(1, 'rgba(76, 201, 240, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, scanY - 16, w, 32);

    // Architectural reel frame & corner reticles
    ctx.strokeStyle = 'rgba(200, 150, 86, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Header telemetry bar
    ctx.fillStyle = '#4CC9F0';
    ctx.font = '600 12px "Space Mono", monospace';
    ctx.fillText(`REEL // EPOCH ${epoch.numeral} — ${epoch.era.toUpperCase()}`, 22, 32);

    ctx.fillStyle = '#E6B86A';
    ctx.font = '500 22px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(epoch.title, 22, h - 42);

    ctx.fillStyle = 'rgba(237, 230, 214, 0.72)';
    ctx.font = '400 11px "Space Mono", monospace';
    ctx.fillText(epoch.subtitle.slice(0, 52), 22, h - 22);

    // Timecode indicator
    const timecode = `T+${t.toFixed(1).padStart(6, '0')}`;
    ctx.fillStyle = '#C89656';
    ctx.fillText(timecode, w - 98, 32);

    this.texture.needsUpdate = true;
  }

  private drawEpochMotif(t: number, w: number, h: number): void {
    const { ctx, epoch } = this;
    const cx = w * 0.64;
    const cy = h * 0.48;

    switch (epoch.id) {
      case 'indus-valley': {
        // Concentric stepwell terraces + hydraulic flow pulse
        for (let i = 0; i < 6; i++) {
          const pulse = Math.sin(t * 2 - i * 0.6) * 4;
          const size = 140 - i * 20 + pulse;
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(200, 150, 86, 0.75)' : 'rgba(76, 201, 240, 0.5)';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(cx - size * 0.6, cy - size * 0.42, size * 1.2, size * 0.84);
        }
        // Harappan grid bars
        ctx.fillStyle = 'rgba(230, 184, 106, 0.75)';
        for (let k = 0; k < 5; k++) {
          const barH = 14 + Math.sin(t * 2.5 + k) * 6;
          ctx.fillRect(40 + k * 22, cy - barH * 0.5, 10, barH);
        }
        break;
      }

      case 'classical-golden-age': {
        // Epicycles & Siddhantic planetary orbits
        const radii = [68, 46, 26];
        ctx.strokeStyle = 'rgba(230, 184, 106, 0.55)';
        ctx.lineWidth = 1.25;
        let ox = cx;
        let oy = cy;
        radii.forEach((r, idx) => {
          ctx.beginPath();
          ctx.arc(ox, oy, r, 0, Math.PI * 2);
          ctx.stroke();
          const angle = t * (0.7 + idx * 0.55) * (idx % 2 === 0 ? 1 : -1);
          const nx = ox + Math.cos(angle) * r;
          const ny = oy + Math.sin(angle) * r;
          ctx.fillStyle = idx === radii.length - 1 ? '#4CC9F0' : '#E6B86A';
          ctx.beginPath();
          ctx.arc(nx, ny, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ox = nx;
          oy = ny;
        });
        break;
      }

      case 'sultanate-mughal': {
        // Rotating 8-fold Girih / Jaali star geometry
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.15);
        for (let layer = 0; layer < 2; layer++) {
          ctx.rotate(Math.PI / 8);
          ctx.strokeStyle = layer === 0 ? 'rgba(230, 184, 106, 0.75)' : 'rgba(76, 201, 240, 0.55)';
          ctx.lineWidth = 1.4;
          const r = 64 - layer * 10;
          ctx.strokeRect(-r, -r, r * 2, r * 2);
        }
        ctx.beginPath();
        ctx.arc(0, 0, 28 + Math.sin(t * 2) * 3, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(237, 230, 214, 0.65)';
        ctx.stroke();
        break;
      }

      case 'resistance-swaraj': {
        // Rotating Charkha spokes + continuous thread waveform
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.9);
        ctx.strokeStyle = 'rgba(237, 230, 214, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.stroke();
        for (let s = 0; s < 12; s++) {
          const a = (s / 12) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 56, Math.sin(a) * 56);
          ctx.stroke();
        }
        ctx.restore();

        // Thread tension wave
        ctx.strokeStyle = '#E6B86A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let x = 28; x < cx - 64; x += 4) {
          const y = cy + Math.sin(x * 0.08 - t * 4) * 14;
          if (x === 28) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        break;
      }

      case 'republic-cosmos': {
        // Orbital ground track sinusoid + Aryabhata polyhedral reticle
        ctx.strokeStyle = 'rgba(76, 201, 240, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let x = 24; x < w - 24; x += 6) {
          const y = cy + Math.sin(x * 0.035 - t * 1.8) * 44;
          if (x === 24) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Orbital beacon dot
        const satX = 24 + ((t * 75) % (w - 48));
        const satY = cy + Math.sin(satX * 0.035 - t * 1.8) * 44;
        ctx.fillStyle = '#E6B86A';
        ctx.beginPath();
        ctx.arc(satX, satY, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(230, 184, 106, 0.65)';
        ctx.beginPath();
        ctx.arc(satX, satY, 13 + Math.sin(t * 4) * 3, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
    }
  }
}

