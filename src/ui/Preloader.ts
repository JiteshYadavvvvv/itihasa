export interface PreloaderOptions {
  onEnter: (withSound: boolean) => void;
  reducedMotion?: boolean;
}

export class Preloader {
  private readonly root: HTMLElement;
  private readonly enterBtn: HTMLButtonElement;
  private readonly soundToggleBtn: HTMLButtonElement | null;
  private readonly soundLabelEl: HTMLElement | null;
  private readonly counterEl: HTMLElement | null;
  private readonly progressFill: HTMLElement | null;
  private readonly onEnter: (withSound: boolean) => void;

  private soundEnabled = true;
  private isEntered = false;
  private isDisposed = false;
  private hideTimer: number | null = null;
  private progressRafId: number | null = null;

  private readonly handleEnterClickBound: (event: Event) => void;
  private readonly handleSoundToggleBound: (event: Event) => void;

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
    this.soundToggleBtn = this.root.querySelector<HTMLButtonElement>('[data-sound-toggle="true"]');
    this.soundLabelEl = this.soundToggleBtn?.querySelector<HTMLElement>('.eq-label') ?? null;
    this.counterEl = this.root.querySelector<HTMLElement>('.preloader-counter');
    this.progressFill = this.root.querySelector<HTMLElement>('.preloader-progress-fill');

    this.handleEnterClickBound = (event: Event) => {
      event.stopPropagation();
      this.enter(this.soundEnabled);
    };
    this.handleSoundToggleBound = (event: Event) => {
      event.stopPropagation();
      this.setSoundEnabled(!this.soundEnabled);
    };

    this.enterBtn.addEventListener('click', this.handleEnterClickBound);
    this.soundToggleBtn?.addEventListener('click', this.handleSoundToggleBound);

    this.setSoundEnabled(true);
    this.animateLoadProgress(options.reducedMotion ?? false);
  }

  public get entered(): boolean {
    return this.isEntered;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (this.soundToggleBtn) {
      this.soundToggleBtn.classList.toggle('is-on', enabled);
      this.soundToggleBtn.classList.toggle('is-off', !enabled);
      this.soundToggleBtn.setAttribute('aria-pressed', String(enabled));
    }
    if (this.soundLabelEl) {
      this.soundLabelEl.textContent = enabled ? 'Sound on' : 'Sound off';
    }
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
    this.soundToggleBtn?.removeEventListener('click', this.handleSoundToggleBound);
  }

  private animateLoadProgress(instant: boolean): void {
    if (instant) {
      this.setProgress(1);
      this.root.classList.add('is-ready');
      return;
    }

    const durationMs = 900;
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
    overlay.setAttribute('aria-label', 'ITIHASA Entry');
    overlay.innerHTML = `
      <div class="preloader-veil" aria-hidden="true"></div>
      <div class="preloader-center">
        <p class="preloader-years">5,000 Years</p>
        <h1 class="preloader-title">ITIHASA</h1>
        <p class="preloader-subtitle">OF LIVING MEMORY</p>
        <div class="preloader-actions">
          <button type="button" class="preloader-enter-circle" data-enter="primary" data-cursor="OPEN">
            <span class="preloader-enter-label">ENTER</span>
          </button>
          <button type="button" id="preloader-sound-toggle" class="eq-toggle eq-toggle-light is-on" data-sound-toggle="true" data-cursor="OPEN" aria-pressed="true">
            <span class="eq-bars" aria-hidden="true">
              <span class="eq-bar"></span>
              <span class="eq-bar"></span>
              <span class="eq-bar"></span>
              <span class="eq-bar"></span>
            </span>
            <span class="eq-label">Sound on</span>
          </button>
        </div>
      </div>
      <div class="preloader-counter-row" aria-live="polite">
        <span class="preloader-counter">00</span>
        <div class="preloader-progress-track" aria-hidden="true">
          <div class="preloader-progress-fill"></div>
        </div>
      </div>
    `;
    return overlay;
  }
}
