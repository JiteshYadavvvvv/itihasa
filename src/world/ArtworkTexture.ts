import * as THREE from 'three';
import type { CuratedWork } from '../data/works';

export class ArtworkTexture {
  public readonly texture: THREE.CanvasTexture;
  public readonly work: CuratedWork;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly listeners = new Set<(src: string) => void>();
  private currentDataUrl: string;
  private isDisposed = false;

  constructor(work: CuratedWork, width = 768, height = 576) {
    this.work = work;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;

    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('ITIHASA: Failed to acquire 2D context for ArtworkTexture.');
    }
    this.ctx = context;

    this.drawFallbackPlate();
    this.currentDataUrl = this.canvas.toDataURL('image/jpeg', 0.9);

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    this.attemptRemoteUpgrade();
  }

  public get previewUrl(): string {
    return this.currentDataUrl;
  }

  public onUpdate(listener: (src: string) => void): () => void {
    this.listeners.add(listener);
    listener(this.currentDataUrl);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public dispose(): void {
    this.isDisposed = true;
    this.listeners.clear();
    this.texture.dispose();
  }

  private attemptRemoteUpgrade(): void {
    if (typeof Image === 'undefined') {
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.isDisposed || img.naturalWidth < 16 || img.naturalHeight < 16) {
        return;
      }
      try {
        this.drawLoadedPhotograph(img);
        this.texture.needsUpdate = true;
        this.currentDataUrl = this.canvas.toDataURL('image/jpeg', 0.92);
        for (const listener of this.listeners) {
          listener(this.currentDataUrl);
        }
      } catch {
        this.texture.needsUpdate = true;
      }
    };
    img.src = this.work.imageUrl;
  }

  private drawLoadedPhotograph(img: HTMLImageElement): void {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    const srcRatio = img.naturalWidth / img.naturalHeight;
    const dstRatio = w / h;

    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;

    if (srcRatio > dstRatio) {
      sw = img.naturalHeight * dstRatio;
      sx = (img.naturalWidth - sw) * 0.5;
    } else {
      sh = img.naturalWidth / dstRatio;
      sy = (img.naturalHeight - sh) * 0.5;
    }

    ctx.save();
    ctx.filter = 'sepia(14%) contrast(104%) brightness(96%)';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();

    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.22,
      w * 0.5,
      h * 0.5,
      w * 0.68
    );
    vignette.addColorStop(0, 'rgba(20, 16, 12, 0)');
    vignette.addColorStop(1, 'rgba(20, 16, 12, 0.26)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  private drawFallbackPlate(): void {
    const { ctx, canvas, work } = this;
    const w = canvas.width;
    const h = canvas.height;
    const { sky, mid, dark, accent } = work.palette;

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, sky);
    bgGrad.addColorStop(0.58, mid);
    bgGrad.addColorStop(1, dark);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    this.drawMotifArtwork(w, h);
    ctx.restore();

    for (let i = 0; i < 420; i++) {
      const gx = (Math.sin(i * 12.9898) * 43758.5453) % 1;
      const gy = (Math.cos(i * 78.233) * 19341.123) % 1;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,250,240,0.04)' : 'rgba(20,16,12,0.05)';
      ctx.fillRect(Math.abs(gx) * w, Math.abs(gy) * h, 2, 2);
    }

    const edgeFade = ctx.createRadialGradient(w * 0.5, h * 0.45, w * 0.18, w * 0.5, h * 0.5, w * 0.66);
    edgeFade.addColorStop(0, 'rgba(0,0,0,0)');
    edgeFade.addColorStop(1, 'rgba(18,14,10,0.34)');
    ctx.fillStyle = edgeFade;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(250, 246, 236, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    ctx.fillStyle = accent;
    ctx.fillRect(32, h - 54, 42, 2);
    ctx.fillStyle = 'rgba(250, 246, 236, 0.88)';
    ctx.font = '500 13px "Space Mono", monospace';
    ctx.fillText(`${work.year} · ${work.location.toUpperCase()}`, 32, h - 32);
  }

  private drawMotifArtwork(w: number, h: number): void {
    const { ctx, work } = this;
    const { sky, mid, dark, accent } = work.palette;

    switch (work.motif) {
      case 'mohenjo-daro': {
        ctx.fillStyle = dark;
        for (let t = 0; t < 5; t++) {
          const inset = 90 + t * 38;
          ctx.fillRect(inset, h * 0.46 + t * 24, w - inset * 2, 20);
        }
        ctx.fillStyle = 'rgba(40, 56, 60, 0.72)';
        ctx.fillRect(w * 0.28, h * 0.62, w * 0.44, h * 0.16);
        ctx.fillStyle = mid;
        ctx.fillRect(w * 0.62, h * 0.24, w * 0.18, h * 0.26);
        break;
      }

      case 'sarnath-capital': {
        ctx.fillStyle = dark;
        ctx.fillRect(w * 0.43, h * 0.56, w * 0.14, h * 0.34);
        ctx.fillStyle = mid;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.44, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = dark;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.62, 34, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'ajanta-fresco': {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.4, 130, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.52, 74, 128, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = sky;
        ctx.beginPath();
        ctx.arc(w * 0.48, h * 0.34, 34, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'brihadisvara': {
        ctx.fillStyle = dark;
        for (let tier = 0; tier < 9; tier++) {
          const tw = 240 - tier * 20;
          ctx.fillRect(w * 0.5 - tw * 0.5, h * 0.76 - tier * 28, tw, 24);
        }
        ctx.fillStyle = accent;
        ctx.fillRect(w * 0.485, h * 0.18, w * 0.03, 36);
        break;
      }

      case 'taj-pietra-dura': {
        ctx.fillStyle = sky;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.4, 92, Math.PI, 0);
        ctx.fill();
        ctx.fillRect(w * 0.3, h * 0.4, w * 0.4, h * 0.32);
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.moveTo(w * 0.42, h * 0.72);
        ctx.lineTo(w * 0.42, h * 0.52);
        ctx.quadraticCurveTo(w * 0.5, h * 0.42, w * 0.58, h * 0.52);
        ctx.lineTo(w * 0.58, h * 0.72);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.fillRect(w * 0.34, h * 0.46, 14, 14);
        ctx.fillRect(w * 0.64, h * 0.46, 14, 14);
        break;
      }

      case 'dandi-march': {
        ctx.fillStyle = dark;
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        for (let i = 0; i < 7; i++) {
          const x = 140 + i * 74;
          const figH = 110 + (i % 3) * 14;
          ctx.fillRect(x, h * 0.72 - figH, 24, figH);
          ctx.beginPath();
          ctx.arc(x + 12, h * 0.72 - figH - 14, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }

      case 'aryabhata': {
        ctx.strokeStyle = sky;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.46, 150, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = mid;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          const px = w * 0.5 + Math.cos(a) * 86;
          const py = h * 0.46 + Math.sin(a) * 86;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.strokeRect(w * 0.42, h * 0.42, w * 0.16, 16);
        break;
      }

      case 'chandrayaan': {
        ctx.fillStyle = dark;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 1.15, w * 0.58, Math.PI * 1.15, Math.PI * 1.85);
        ctx.fill();
        ctx.fillStyle = mid;
        ctx.fillRect(w * 0.42, h * 0.38, w * 0.16, h * 0.18);
        ctx.fillStyle = accent;
        ctx.fillRect(w * 0.46, h * 0.34, w * 0.08, 18);
        break;
      }
    }
  }
}

