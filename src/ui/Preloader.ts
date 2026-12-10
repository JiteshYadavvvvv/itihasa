export interface PreloaderOptions {
  onEnter: (withSound: boolean) => void;
  reducedMotion?: boolean;
}

export class Preloader {
  private readonly root: HTMLElement;
  private readonly enterBtn: HTMLButtonElement;
  private readonly soundOnBtn: HTMLButtonElement | null;
  private readonly soundOffBtn: HTMLButtonElement | null;
  private readonly counterEl: HTMLElement | null;
  private readonly progressFill: HTMLElement | null;
  private readonly onEnter: (withSound: boolean) => void;

  private soundEnabled = true;
  private isEntered = false;
  private isDisposed = false;
  private hideTimer: number | null = null;
  private progressRafId: number | null = null;

  private readonly handleEnterClickBound: (event: Event) => void;
  private readonly handleSoundOnBound: (event: Event) => void;
  private readonly handleSoundOffBound: (event: Event) => void;

  constructor(options: PreloaderOptions) {
    this.onEnter = options.onEnter;

    const existing = document.getElementById('preloader-gate');
    if (existing) {
      this.root = existing;
    } else {
      this.root = this.createDom();
      document.body.appendChild(this.root);
    }

    const enter = this.root.querySelector<HTMLButtonElement>('[data-enter="primary"]');
    if (!enter) {
      throw new Error('ITIHASA: Preloader ENTER button not found.');
    }

    this.enterBtn = enter;
    this.soundOnBtn = this.root.querySelector<HTMLButtonElement>('[data-sound="on"]');
    this.soundOffBtn = this.root.querySelector<HTMLButtonElement>('[data-sound="off"]');
    this.counterEl = this.root.querySelector<HTMLElement>('.preloader-counter');
    this.progressFill = this.root.querySelector<HTMLElement>('.preloader-progress-fill');

    this.handleEnterClickBound = (event: Event) => {
      event.stopPropagation();
      this.enter(this.soundEnabled);
    };
    this.handleSoundOnBound = (event: Event) => {
      event.stopPropagation();
      this.setSoundEnabled(true);
    };
    this.handleSoundOffBound = (event: Event) => {
      event.stopPropagation();
      this.setSoundEnabled(false);
    };

    this.enterBtn.addEventListener('click', this.handleEnterClickBound);
    this.soundOnBtn?.addEventListener('click', this.handleSoundOnBound);
    this.soundOffBtn?.addEventListener('click', this.handleSoundOffBound);

    this.setSoundEnabled(true);
    this.animateLoadProgress(options.reducedMotion ?? false);
  }

  public get entered(): boolean {
    return this.isEntered;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    this.soundOnBtn?.classList.toggle('is-selected', enabled);
    this.soundOffBtn?.classList.toggle('is-selected', !enabled);
    this.soundOnBtn?.setAttribute('aria-pressed', String(enabled));
    this.soundOffBtn?.setAttribute('aria-pressed', String(!enabled));
  }

  public setProgress(normalized: number): void {
    const clamped = Math.min(Math.max(normalized, 0), 1);
    if (this.progressFill) {
      this.progressFill.style.transform = `scaleX(${clamped})`;
    }
    if (this.counterEl) {
      this.counterEl.textContent = String(Math.round(clamped * 100)).padStart(2, '0');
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
    }, 680);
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
    if (this.progressRafId !== null) {
      window.cancelAnimationFrame(this.progressRafId);
      this.progressRafId = null;
    }
    this.enterBtn.removeEventListener('click', this.handleEnterClickBound);
    this.soundOnBtn?.removeEventListener('click', this.handleSoundOnBound);
    this.soundOffBtn?.removeEventListener('click', this.handleSoundOffBound);
  }

  private animateLoadProgress(instant: boolean): void {
    if (instant) {
      this.setProgress(1);
      this.root.classList.add('is-ready');
      return;
    }

    const durationMs = 950;
    const startTime = performance.now();

    const step = (now: number): void => {
      if (this.isDisposed) {
        return;
      }
      const raw = Math.min((now - startTime) / durationMs, 1);
      const eased = 1 - Math.pow(1 - raw, 3);
      this.setProgress(eased);

      if (raw < 1) {
        this.progressRafId = window.requestAnimationFrame(step);
      } else {
        this.progressRafId = null;
        this.root.classList.add('is-ready');
      }
    };

    this.progressRafId = window.requestAnimationFrame(step);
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
        <span class="preloader-counter-wrap" aria-live="polite">
          <span class="preloader-counter-label">ARCHIVE</span>
          <span class="preloader-counter">00</span>
        </span>
      </header>
      <div class="preloader-center">
        <p class="preloader-kicker">SPATIAL MONOGRAPH · FIVE ERAS</p>
        <h1 class="preloader-title">ITIHASA</h1>
        <p class="preloader-subtitle">
          Five Millennia of Indian Architecture, People &amp; Material Memory
        </p>
        <div class="preloader-actions">
          <button type="button" class="preloader-enter-circle" data-enter="primary" data-cursor="OPEN">
            <span class="preloader-enter-ring" aria-hidden="true"></span>
            <span class="preloader-enter-label">ENTER</span>
          </button>
          <div class="preloader-sound-toggle" role="group" aria-label="Entry Sound Preference">
            <button type="button" class="preloader-sound-btn is-selected" data-sound="on" data-cursor="OPEN" aria-pressed="true">
              Sound on
            </button>
            <span class="preloader-sound-divider" aria-hidden="true">/</span>
            <button type="button" class="preloader-sound-btn" data-sound="off" data-cursor="OPEN" aria-pressed="false">
              Sound off
            </button>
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
