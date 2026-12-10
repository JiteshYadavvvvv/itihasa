import gsap from 'gsap';

interface Stanza {
  tag: string;
  lines: readonly [string, string];
}

const STANZAS: readonly Stanza[] = [
  {
    tag: 'RANI KI VAV · PATAN',
    lines: [
      'To descend a stepwell is to enter',
      'the earth’s quiet memory of monsoon rain.',
    ],
  },
  {
    tag: 'GHATS AT DUSK',
    lines: [
      'Carved stone steps measure the river;',
      'still water holds the twilight sky.',
    ],
  },
  {
    tag: 'ACOUSTIC RESONANCE',
    lines: [
      'Beneath sandstone pavilions, every drop',
      'answers in echoing bronze and breath.',
    ],
  },
  {
    tag: 'PADMA & DIYA',
    lines: [
      'A single ripple carries dusk light',
      'from one earthen lamp to another.',
    ],
  },
];

export class SacredWatersOverlay {
  private readonly root: HTMLElement | null;
  private readonly tagEl: HTMLElement | null;
  private readonly line1El: HTMLElement | null;
  private readonly line2El: HTMLElement | null;
  private readonly poemBoxEl: HTMLElement | null;
  private readonly cueEl: HTMLElement | null;
  private readonly nextBtn: HTMLButtonElement | null;

  private activeIdx = 0;
  private isVisible = false;
  private isDisposed = false;
  private cycleTimer: number | null = null;
  private hasInteracted = false;

  private readonly handleNextBound: (event: Event) => void;

  constructor() {
    this.root = document.getElementById('sacred-waters-overlay');
    this.tagEl = document.getElementById('waters-poem-tag');
    this.line1El = document.getElementById('waters-poem-line1');
    this.line2El = document.getElementById('waters-poem-line2');
    this.poemBoxEl = document.getElementById('waters-poem-box');
    this.cueEl = document.getElementById('waters-ripple-cue');

    const next = document.getElementById('waters-next-verse');
    this.nextBtn = next instanceof HTMLButtonElement ? next : null;

    this.handleNextBound = (event: Event) => {
      event.stopPropagation();
      this.advanceStanza();
    };
    this.nextBtn?.addEventListener('click', this.handleNextBound);

    this.renderStanza(0, true);
  }

  public show(): void {
    if (!this.root || this.isDisposed) {
      return;
    }
    this.isVisible = true;
    this.root.hidden = false;
    window.requestAnimationFrame(() => {
      this.root?.classList.add('is-active');
    });
    this.startCycle();
  }

  public hide(): void {
    if (!this.root || this.isDisposed) {
      return;
    }
    this.isVisible = false;
    this.stopCycle();
    this.root.classList.remove('is-active');
    this.root.hidden = true;
  }

  public notifyRipple(): void {
    if (!this.hasInteracted && this.cueEl) {
      this.hasInteracted = true;
      this.cueEl.classList.add('is-hidden');
    }
  }

  public advanceStanza(): void {
    if (!this.isVisible || this.isDisposed) {
      return;
    }
    this.activeIdx = (this.activeIdx + 1) % STANZAS.length;
    this.renderStanza(this.activeIdx, false);
    this.restartCycle();
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.stopCycle();
    this.nextBtn?.removeEventListener('click', this.handleNextBound);
  }

  private startCycle(): void {
    this.stopCycle();
    this.cycleTimer = window.setInterval(() => {
      this.advanceStanza();
    }, 7600);
  }

  private restartCycle(): void {
    if (this.isVisible) {
      this.startCycle();
    }
  }

  private stopCycle(): void {
    if (this.cycleTimer !== null) {
      window.clearInterval(this.cycleTimer);
      this.cycleTimer = null;
    }
  }

  private renderStanza(index: number, immediate: boolean): void {
    const stanza = STANZAS[index];
    if (!stanza) {
      return;
    }

    const applyText = (): void => {
      if (this.tagEl) this.tagEl.textContent = stanza.tag;
      if (this.line1El) this.line1El.textContent = stanza.lines[0];
      if (this.line2El) this.line2El.textContent = stanza.lines[1];
    };

    if (immediate || !this.poemBoxEl) {
      applyText();
      return;
    }

    gsap.to(this.poemBoxEl, {
      opacity: 0,
      y: -6,
      duration: 0.42,
      ease: 'power2.out',
      onComplete: () => {
        if (this.isDisposed) return;
        applyText();
        gsap.fromTo(
          this.poemBoxEl,
          { opacity: 0, y: 8 },
          { opacity: 1, y: 0, duration: 0.65, ease: 'power3.out' }
        );
      },
    });
  }
}

