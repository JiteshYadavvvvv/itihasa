export interface PreloaderOptions {
  onEnter: (withSound: boolean) => void;
}

export class Preloader {
  private readonly root: HTMLElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly silentBtn: HTMLButtonElement;
  private readonly progressFill: HTMLElement | null;
  private readonly onEnter: (withSound: boolean) => void;
  private isEntered = false;
  private isDisposed = false;
  private hideTimer: number | null = null;

  private readonly handleSoundClickBound: (event: Event) => void;
  private readonly handleSilentClickBound: (event: Event) => void;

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

    this.handleSoundClickBound = (event: Event) => {
      event.stopPropagation();
      this.enter(true);
    };
    this.handleSilentClickBound = (event: Event) => {
      event.stopPropagation();
      this.enter(false);
    };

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
    this.root.style.pointerEvents = 'none';
    this.root.classList.add('is-dismissed');
    this.root.setAttribute('aria-hidden', 'true');
    this.onEnter(withSound);

    this.hideTimer = window.setTimeout(() => {
      if (!this.isDisposed) {
        this.root.hidden = true;
      }
    }, 650);
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    this.soundBtn.removeEventListener('click', this.handleSoundClickBound);
    this.silentBtn.removeEventListener('click', this.handleSilentClickBound);
  }

  private createDom(): HTMLElement {
    const overlay = document.createElement('section');
    overlay.id = 'preloader-gate';
    overlay.className = 'preloader-gate';
    overlay.setAttribute('aria-label', 'ITIHASA Entry Gate');
    overlay.innerHTML = `
      <div class="preloader-scrim" aria-hidden="true"></div>
      <header class="preloader-topbar">
        <span class="preloader-era-span">2600 BCE — PRESENT</span>
        <span class="preloader-folio-tag">SPATIAL MONOGRAPH · I–V</span>
      </header>
      <div class="preloader-center">
        <p class="preloader-kicker">ARCHITECTURAL &amp; MATERIAL ARCHIVE</p>
        <h1 class="preloader-title">ITIHASA</h1>
        <p class="preloader-subtitle">
          Five Millennia of Indian Architecture, Science &amp; Material Memory
        </p>
        <div class="preloader-actions">
          <button type="button" class="preloader-enter-btn" data-enter="sound" data-cursor="OPEN">
            <span class="preloader-enter-label">ENTER WITH SOUND</span>
          </button>
          <div class="preloader-sound-row">
            <button type="button" class="preloader-silent-btn" data-enter="silent" data-cursor="OPEN">
              ENTER SILENT
            </button>
            <span class="preloader-sound-divider" aria-hidden="true">·</span>
            <span class="preloader-sound-note">Sound on / Sound off</span>
          </div>
        </div>
      </div>
      <footer class="preloader-footer">
        <div class="preloader-progress-track" aria-hidden="true">
          <div class="preloader-progress-fill"></div>
        </div>
        <span class="preloader-scroll-hint">INDUS VALLEY · GUPTA · MUGHAL · SWARAJ · REPUBLIC</span>
      </footer>
    `;
    return overlay;
  }
}
