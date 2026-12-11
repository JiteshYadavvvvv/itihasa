import gsap from 'gsap';

const MILESTONE_STEPS = [0, 10, 18, 27, 41, 58, 74, 89, 100] as const;

export interface PreloaderOptions {
  onEnter: (withSound: boolean) => void;
  onFormProgress?: (progress: number) => void;
  reducedMotion?: boolean;
}

export class Preloader {
  private readonly root: HTMLElement;
  private readonly veilEl: HTMLElement | null;
  private readonly digitsStageEl: HTMLElement | null;
  private readonly heroCenterEl: HTMLElement | null;
  private readonly bottomBarEl: HTMLElement | null;
  private readonly enterBtn: HTMLButtonElement;
  private readonly soundToggleBtn: HTMLButtonElement | null;
  private readonly soundLabelEl: HTMLElement | null;
  private readonly digitEls: HTMLElement[];
  private readonly progressFill: HTMLElement | null;
  private readonly onEnter: (withSound: boolean) => void;
  private readonly onFormProgress: ((progress: number) => void) | undefined;
  private readonly reducedMotion: boolean;

  private soundEnabled = true;
  private isEntered = false;
  private isDisposed = false;
  private assetsReady = false;
  private finishedTo100 = false;
  private lastDigits = '000';
  private maxUnlockedMilestone = 18;
  private currentStepIndex = 0;

  private readonly countState = { value: 0 };
  private formTween: gsap.core.Tween | null = null;
  private stepTimer: number | null = null;
  private revealTimeline: gsap.core.Timeline | null = null;
  private exitTween: gsap.core.Tween | null = null;
  private safetyTimer: number | null = null;

  private readonly handleEnterClickBound: (event: Event) => void;
  private readonly handleSoundToggleBound: (event: Event) => void;

  constructor(options: PreloaderOptions) {
    this.onEnter = options.onEnter;
    this.onFormProgress = options.onFormProgress;
    this.reducedMotion = options.reducedMotion ?? false;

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

    this.veilEl = this.root.querySelector<HTMLElement>('.preloader-veil');
    this.digitsStageEl = this.root.querySelector<HTMLElement>('.preloader-digits-stage');
    this.heroCenterEl = this.root.querySelector<HTMLElement>('.preloader-center');
    this.bottomBarEl = this.root.querySelector<HTMLElement>('.preloader-bottom-bar');
    this.enterBtn = enter;
    this.soundToggleBtn = this.root.querySelector<HTMLButtonElement>('[data-sound-toggle="true"]');
    this.soundLabelEl = this.soundToggleBtn?.querySelector<HTMLElement>('.eq-label') ?? null;
    this.digitEls = Array.from(this.root.querySelectorAll<HTMLElement>('.preloader-digit'));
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
    this.renderCounter(0);
    this.startCountingSequence();
  }

  public get entered(): boolean {
    return this.isEntered;
  }

  public get formingProgress(): number {
    return Math.min(Math.max(this.countState.value / 100, 0), 1);
  }

  public setMilestone(value: number): void {
    if (this.isDisposed) {
      return;
    }
    const clamped = Math.min(Math.max(Math.round(value), 0), 100);
    if (clamped > this.maxUnlockedMilestone) {
      this.maxUnlockedMilestone = clamped;
    }
    if (clamped >= 100) {
      this.assetsReady = true;
    }
  }

  public markReady(): void {
    if (this.assetsReady || this.isDisposed) {
      return;
    }
    this.assetsReady = true;
    this.maxUnlockedMilestone = 100;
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

  public enter(withSound: boolean): void {
    if (this.isEntered || this.isDisposed) {
      return;
    }
    this.isEntered = true;
    this.root.style.pointerEvents = 'none';
    this.root.classList.add('is-dismissed');
    this.root.setAttribute('aria-hidden', 'true');
    this.onEnter(withSound);

    if (this.reducedMotion) {
      this.root.style.opacity = '0';
      this.root.style.display = 'none';
      this.root.hidden = true;
      return;
    }

    this.exitTween = gsap.to(this.root, {
      opacity: 0,
      duration: 0.68,
      ease: 'power2.out',
      onComplete: () => {
        if (!this.isDisposed) {
          this.root.style.display = 'none';
          this.root.hidden = true;
        }
      },
    });
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    if (this.safetyTimer !== null) {
      window.clearTimeout(this.safetyTimer);
      this.safetyTimer = null;
    }
    if (this.stepTimer !== null) {
      window.clearTimeout(this.stepTimer);
      this.stepTimer = null;
    }
    this.formTween?.kill();
    this.revealTimeline?.kill();
    this.exitTween?.kill();
    this.enterBtn.removeEventListener('click', this.handleEnterClickBound);
    this.soundToggleBtn?.removeEventListener('click', this.handleSoundToggleBound);
  }

  private startCountingSequence(): void {
    if (this.heroCenterEl) {
      gsap.set(this.heroCenterEl, { opacity: 0, y: 16 });
    }

    if (this.reducedMotion) {
      this.maxUnlockedMilestone = 100;
      this.assetsReady = true;
      this.countState.value = 100;
      this.renderCounter(100);
      this.finishedTo100 = true;
      this.revealHero();
      return;
    }

    this.safetyTimer = window.setTimeout(() => {
      this.markReady();
    }, 3600);

    const advanceNextStep = (): void => {
      if (this.isDisposed || this.finishedTo100) {
        return;
      }

      const nextIndex = this.currentStepIndex + 1;
      const nextMilestone = MILESTONE_STEPS[nextIndex];
      if (nextMilestone === undefined) {
        return;
      }

      if (nextMilestone > this.maxUnlockedMilestone) {
        this.stepTimer = window.setTimeout(advanceNextStep, 75);
        return;
      }

      this.currentStepIndex = nextIndex;
      this.renderCounter(nextMilestone);

      this.formTween?.kill();
      this.formTween = gsap.to(this.countState, {
        value: nextMilestone,
        duration: nextMilestone === 100 ? 0.42 : 0.3,
        ease: 'power3.out',
        onUpdate: () => {
          this.syncSceneVeil(this.countState.value);
        },
        onComplete: () => {
          this.syncSceneVeil(nextMilestone);
          if (nextMilestone === 100) {
            this.finishedTo100 = true;
            if (this.safetyTimer !== null) {
              window.clearTimeout(this.safetyTimer);
              this.safetyTimer = null;
            }
            this.revealHero();
          }
        },
      });

      if (nextIndex < MILESTONE_STEPS.length - 1) {
        const stepDelay = nextMilestone >= 74 ? 320 : 250;
        this.stepTimer = window.setTimeout(advanceNextStep, stepDelay);
      }
    };

    this.stepTimer = window.setTimeout(advanceNextStep, 180);
  }

  private revealHero(): void {
    if (this.isDisposed) {
      return;
    }
    this.root.classList.add('is-hero-revealed');

    if (this.reducedMotion) {
      if (this.digitsStageEl) {
        this.digitsStageEl.style.opacity = '0';
        this.digitsStageEl.style.display = 'none';
      }
      if (this.bottomBarEl) {
        this.bottomBarEl.style.opacity = '0';
      }
      if (this.veilEl) {
        this.veilEl.style.opacity = '0.38';
      }
      if (this.heroCenterEl) {
        this.heroCenterEl.style.opacity = '1';
        this.heroCenterEl.style.transform = 'none';
      }
      return;
    }

    this.revealTimeline = gsap.timeline({ delay: 0.16 });

    if (this.digitsStageEl) {
      this.revealTimeline.to(
        this.digitsStageEl,
        {
          opacity: 0,
          scale: 1.07,
          duration: 0.72,
          ease: 'power3.out',
          onComplete: () => {
            if (this.digitsStageEl) {
              this.digitsStageEl.style.display = 'none';
            }
          },
        },
        0
      );
    }

    if (this.bottomBarEl) {
      this.revealTimeline.to(
        this.bottomBarEl,
        {
          opacity: 0,
          duration: 0.5,
          ease: 'power2.out',
        },
        0
      );
    }

    if (this.veilEl) {
      this.revealTimeline.to(
        this.veilEl,
        {
          opacity: 0.36,
          duration: 1.05,
          ease: 'power2.out',
        },
        0.12
      );
    }

    if (this.heroCenterEl) {
      this.revealTimeline.to(
        this.heroCenterEl,
        {
          opacity: 1,
          y: 0,
          duration: 0.85,
          ease: 'power3.out',
        },
        0.28
      );
    }
  }

  private syncSceneVeil(rawValue: number): void {
    const formNorm = Math.min(Math.max(rawValue / 100, 0), 1);
    if (this.veilEl && !this.root.classList.contains('is-hero-revealed')) {
      const veilAlpha = 0.92 - formNorm * 0.56;
      this.veilEl.style.opacity = veilAlpha.toFixed(3);
    }
    this.onFormProgress?.(formNorm);
  }

  private renderCounter(rawValue: number): void {
    const clamped = Math.min(Math.max(Math.round(rawValue), 0), 100);
    const str = String(clamped).padStart(3, '0');

    if (this.progressFill) {
      this.progressFill.style.transform = `scaleX(${clamped / 100})`;
    }

    this.syncSceneVeil(rawValue);

    if (str === this.lastDigits) {
      return;
    }

    this.digitEls.forEach((el, idx) => {
      const char = str[idx] ?? '0';
      const glyph = el.querySelector<HTMLElement>('.preloader-digit-glyph') ?? el;
      if (glyph.textContent !== char) {
        glyph.textContent = char;
        if (!this.reducedMotion) {
          gsap.fromTo(
            glyph,
            { y: 12, opacity: 0.42 },
            { y: 0, opacity: 1, duration: 0.24, ease: 'power3.out', overwrite: true }
          );
        }
      }
    });
    this.lastDigits = str;
  }

  private createDom(): HTMLElement {
    const overlay = document.createElement('section');
    overlay.id = 'preloader-gate';
    overlay.className = 'preloader-gate';
    overlay.setAttribute('aria-label', 'ITIHASA Entry');
    overlay.innerHTML = `
      <div class="preloader-veil" aria-hidden="true"></div>
      <div class="preloader-digits-stage" aria-live="polite" aria-label="Loading progress">
        <div class="preloader-digits-cluster">
          <span class="preloader-digit preloader-digit-hundreds" data-digit="0"><span class="preloader-digit-glyph">0</span></span>
          <span class="preloader-digit preloader-digit-tens" data-digit="1"><span class="preloader-digit-glyph">0</span></span>
          <span class="preloader-digit preloader-digit-ones" data-digit="2"><span class="preloader-digit-glyph">0</span></span>
        </div>
      </div>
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
      <div class="preloader-bottom-bar">
        <div class="preloader-progress-track" aria-hidden="true">
          <div class="preloader-progress-fill"></div>
        </div>
        <p class="preloader-caption">ITIHASA — Five Millennia of Living Memory</p>
      </div>
    `;
    return overlay;
  }
}
