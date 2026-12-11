import * as THREE from 'three';
import type { ArchiveWork } from '../data/archiveWorks';

export class ArtworkTexture {
  public readonly texture: THREE.CanvasTexture;
  public readonly work: ArchiveWork;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly listeners = new Set<(src: string) => void>();
  private currentDataUrl: string;
  private isDisposed = false;

  constructor(work: ArchiveWork, width = 768, height = 576) {
    this.work = work;
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;

    const context = this.canvas.getContext('2d');
    if (!context) {
      throw new Error('ITIHASA: Failed to acquire 2D context for ArtworkTexture.');
    }
    this.ctx = context;

    this.drawInitialMountPlate();
    this.currentDataUrl = work.imagePath;

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;

    this.loadLocalPhotograph();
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

  private loadLocalPhotograph(): void {
    if (typeof Image === 'undefined') {
      return;
    }
    const img = new Image();
    img.onload = () => {
      if (this.isDisposed || img.naturalWidth < 16 || img.naturalHeight < 16) {
        return;
      }
      this.drawLoadedPhotograph(img);
      this.texture.needsUpdate = true;
      for (const listener of this.listeners) {
        listener(this.currentDataUrl);
      }
    };
    img.src = this.work.imagePath;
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
    ctx.filter = 'contrast(105%) brightness(97%)';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    ctx.restore();

    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.24,
      w * 0.5,
      h * 0.5,
      w * 0.7
    );
    vignette.addColorStop(0, 'rgba(10, 9, 8, 0)');
    vignette.addColorStop(1, 'rgba(10, 9, 8, 0.24)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  private drawInitialMountPlate(): void {
    const { ctx, canvas, work } = this;
    const w = canvas.width;
    const h = canvas.height;

    ctx.fillStyle = '#141210';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(217, 168, 108, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, w - 40, h - 40);

    ctx.fillStyle = '#E6C792';
    ctx.font = '500 22px "Space Mono", monospace';
    ctx.fillText(work.year, 42, 64);

    ctx.fillStyle = '#FAF6EC';
    ctx.font = '500 30px "Cormorant Garamond", serif';
    ctx.fillText(work.title, 42, h - 48);
  }
}
