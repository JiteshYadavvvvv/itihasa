export interface PreloaderOptions {
  onEnter: (withSound: boolean) => void;
}

/**
 * Full-screen monograph entry gate offering "ENTER WITH SOUND" and "ENTER SILENT"
 * to satisfy browser Web Audio autoplay policies gracefully.
 */
export class Preloader {
  private readonly root: HTMLElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly silentBtn: HTMLButtonElement;
  private readonly progressFill: HTMLElement | null;
  private readonly onEnter: (withSound: boolean) => void;
  private isEntered = false;
  private isDisposed = false;

  private readonly handleSoundClickBound: () => void;
  private readonly handleSilentClickBound: () => void;

  constructor(options: PreloaderOptions) {
    this.onEnter = options.onEnter;

    const existing = document.getElementById('preloader-gate');
    if (existing) {
      this.root = existing;
    } else {
      this.root = this.createDom();
      document.body.appendChild(this.root);
    }

    const sound = this.root.querySelector<HTMLButtonElement>('[data-enter="sound"]');
    const silent = this.root.querySelector<HTMLButtonElement>('[data-enter="silent"]');
    if (!sound || !silent) {
      throw new Error('ITIHASA: Preloader entry buttons not found.');
    }

    this.soundBtn = sound;
    this.silentBtn = silent;
    this.progressFill = this.root.querySelector<HTMLElement>('.preloader-progress-fill');

    this.handleSoundClickBound = () => this.enter(true);
    this.handleSilentClickBound = () => this.enter(false);

    this.soundBtn.addEventListener('click', this.handleSoundClickBound);
    this.silentBtn.addEventListener('click', this.handleSilentClickBound);

    this.setProgress(1);
  }

  public get entered(): boolean {
    return this.isEntered;
  }

  public setProgress(normalized: number): void {
    if (this.progressFill) {
      const clamped = Math.min(Math.max(normalized, 0), 1);
      this.progressFill.style.transform = `scaleX(${clamped})`;
    }
  }

  public enter(withSound: boolean): void {
    if (this.isEntered || this.isDisposed) {
      return;
    }
    this.isEntered = true;
    this.root.classList.add('is-dismissed');
    this.root.setAttribute('aria-hidden', 'true');
    this.onEnter(withSound);

    window.setTimeout(() => {
      if (!this.isDisposed) {
        this.root.hidden = true;
      }
    }, 500);
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.soundBtn.removeEventListener('click', this.handleSoundClickBound);
    this.silentBtn.removeEventListener('click', this.handleSilentClickBound);
  }

  private createDom(): HTMLElement {
    const overlay = document.createElement('section');
    overlay.id = 'preloader-gate';
    overlay.className = 'preloader-gate';
    overlay.setAttribute('aria-label', 'ITIHASA Entry Gate');
    overlay.innerHTML = `
      <div class="preloader-card">
        <p class="preloader-eyebrow">ARCHIVAL SPATIAL MONOGRAPH // I–V</p>
        <h1 class="preloader-title">ITIHASA</h1>
        <p class="preloader-subtitle">
          Five Millennia of Indian Architecture, Science &amp; Material Memory
        </p>
        <div class="preloader-progress-track" aria-hidden="true">
          <div class="preloader-progress-fill"></div>
        </div>
        <div class="preloader-actions">
          <button type="button" class="preloader-btn preloader-btn-primary" data-enter="sound">
            ENTER WITH SOUND
          </button>
          <button type="button" class="preloader-btn preloader-btn-secondary" data-enter="silent">
            ENTER SILENT
          </button>
        </div>
      </div>
    `;
    return overlay;
  }
}

