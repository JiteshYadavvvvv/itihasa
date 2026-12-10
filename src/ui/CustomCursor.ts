export type CursorLabel = 'SCROLL' | 'INSPECT' | 'DRAG' | 'OPEN' | null;

export class CustomCursor {
  private readonly enabled: boolean;
  private readonly root: HTMLElement;
  private readonly dot: HTMLElement;
  private readonly ring: HTMLElement;
  private readonly pill: HTMLElement;

  private targetX = -100;
  private targetY = -100;
  private dotX = -100;
  private dotY = -100;
  private ringX = -100;
  private ringY = -100;

  private prevTargetX = -100;
  private prevTargetY = -100;
  private velX = 0;
  private velY = 0;
  private scrollPulse = 0;

  private isVisible = false;
  private isDragging = false;
  private isOverInteractive = false;
  private externalContext: CursorLabel = null;
  private domContext: CursorLabel = null;
  private snapElement: HTMLElement | null = null;
  private rafId: number | null = null;
  private isDisposed = false;

  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
  private readonly handlePointerDownBound: (e: PointerEvent) => void;
  private readonly handlePointerUpBound: () => void;
  private readonly handlePointerLeaveBound: () => void;
  private readonly handleTouchStartBound: () => void;
  private readonly tickBound: () => void;

  constructor() {
    const finePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches &&
      window.matchMedia('(hover: hover)').matches;

    this.enabled = finePointer;

    this.root = document.createElement('div');
    this.root.className = 'itihasa-cursor';
    this.root.setAttribute('aria-hidden', 'true');

    this.dot = document.createElement('div');
    this.dot.className = 'itihasa-cursor-dot';

    this.ring = document.createElement('div');
    this.ring.className = 'itihasa-cursor-ring';

    this.pill = document.createElement('div');
    this.pill.className = 'itihasa-cursor-pill';

    this.root.append(this.ring, this.dot, this.pill);

    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerDownBound = this.handlePointerDown.bind(this);
    this.handlePointerUpBound = this.handlePointerUp.bind(this);
    this.handlePointerLeaveBound = this.handlePointerLeave.bind(this);
    this.handleTouchStartBound = this.disableOnTouch.bind(this);
    this.tickBound = this.tick.bind(this);

    if (!this.enabled) {
      return;
    }

    document.body.appendChild(this.root);

    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
    window.addEventListener('pointerdown', this.handlePointerDownBound, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUpBound, { passive: true });
    document.addEventListener('mouseleave', this.handlePointerLeaveBound);
    window.addEventListener('touchstart', this.handleTouchStartBound, {
      passive: true,
      once: true,
    });

    this.rafId = window.requestAnimationFrame(this.tickBound);
  }

  public setContext(label: CursorLabel): void {
    this.externalContext = label;
    this.syncPill();
  }

  public notifyScroll(velocity: number): void {
    if (!this.enabled || this.isDisposed) {
      return;
    }
    this.scrollPulse = Math.min(Math.abs(velocity) * 0.08, 0.35);
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    document.documentElement.classList.remove('has-custom-cursor');
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerdown', this.handlePointerDownBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    document.removeEventListener('mouseleave', this.handlePointerLeaveBound);
    window.removeEventListener('touchstart', this.handleTouchStartBound);
    this.root.remove();
  }

  private disableOnTouch(): void {
    this.dispose();
  }

  private handlePointerMove(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      this.disableOnTouch();
      return;
    }

    this.targetX = event.clientX;
    this.targetY = event.clientY;

    if (!this.isVisible) {
      this.isVisible = true;
      this.dotX = this.targetX;
      this.dotY = this.targetY;
      this.ringX = this.targetX;
      this.ringY = this.targetY;
      this.prevTargetX = this.targetX;
      this.prevTargetY = this.targetY;
      this.root.classList.add('is-visible');
      document.documentElement.classList.add('has-custom-cursor');
    }

    const interactiveEl = this.findInteractiveTarget(event.target);
    this.isOverInteractive = interactiveEl !== null;
    this.snapElement = interactiveEl;
    this.domContext = this.resolveLabelFromElement(interactiveEl);
    this.syncPill();
  }

  private handlePointerDown(event: PointerEvent): void {
    if (event.pointerType === 'touch') {
      return;
    }
    this.isDragging = true;
    this.root.classList.add('is-pressed');
    this.syncPill();
  }

  private handlePointerUp(): void {
    this.isDragging = false;
    this.root.classList.remove('is-pressed');
    this.syncPill();
  }

  private handlePointerLeave(): void {
    this.isVisible = false;
    this.root.classList.remove('is-visible');
    document.documentElement.classList.remove('has-custom-cursor');
  }

  private findInteractiveTarget(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) {
      return null;
    }
    return target.closest<HTMLElement>(
      '[data-cursor], button, a, [role="button"]'
    );
  }

  private resolveLabelFromElement(el: HTMLElement | null): CursorLabel {
    if (!el) {
      return null;
    }
    const raw = el.dataset['cursor'];
    if (raw === 'SCROLL' || raw === 'INSPECT' || raw === 'DRAG' || raw === 'OPEN') {
      return raw;
    }
    if (el.classList.contains('timeline-numeral')) {
      return 'SCROLL';
    }
    if (el.classList.contains('chapter-inspect-hint')) {
      return 'INSPECT';
    }
    return 'OPEN';
  }

  private syncPill(): void {
    let activeLabel: CursorLabel = null;
    if (this.isDragging && !this.isOverInteractive && !this.externalContext) {
      activeLabel = 'DRAG';
    } else if (this.domContext) {
      activeLabel = this.domContext;
    } else if (this.externalContext) {
      activeLabel = this.externalContext;
    }

    if (activeLabel) {
      this.pill.textContent = activeLabel;
      this.root.classList.add('has-pill');
    } else {
      this.root.classList.remove('has-pill');
    }

    this.root.classList.toggle(
      'is-interactive',
      this.isOverInteractive || this.externalContext !== null
    );
  }

  private tick(): void {
    if (this.isDisposed) {
      return;
    }
    this.rafId = window.requestAnimationFrame(this.tickBound);

    const dx = this.targetX - this.prevTargetX;
    const dy = this.targetY - this.prevTargetY;
    this.prevTargetX = this.targetX;
    this.prevTargetY = this.targetY;

    this.velX = this.velX * 0.72 + dx * 0.28;
    this.velY = this.velY * 0.72 + dy * 0.28;
    this.scrollPulse *= 0.86;

    this.dotX += (this.targetX - this.dotX) * 0.42;
    this.dotY += (this.targetY - this.dotY) * 0.42;

    let ringTargetX = this.targetX;
    let ringTargetY = this.targetY;
    let ringWidth = 34;
    let ringHeight = 34;
    let ringRadius = 999;

    if (this.snapElement && this.snapElement.isConnected) {
      const rect = this.snapElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.width < 260) {
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        ringTargetX = cx + (this.targetX - cx) * 0.18;
        ringTargetY = cy + (this.targetY - cy) * 0.18;
        ringWidth = Math.min(rect.width + 12, 240);
        ringHeight = Math.min(rect.height + 10, 64);
        ringRadius = 4;
      } else {
        ringWidth = 46;
        ringHeight = 46;
      }
    } else if (this.externalContext) {
      ringWidth = 48;
      ringHeight = 48;
    }

    this.ringX += (ringTargetX - this.ringX) * 0.18;
    this.ringY += (ringTargetY - this.ringY) * 0.18;

    const speed = Math.hypot(this.velX, this.velY);
    const stretch = Math.min(speed * 0.016 + this.scrollPulse, 0.42);
    const angle = speed > 0.2 ? (Math.atan2(this.velY, this.velX) * 180) / Math.PI : 0;
    const scaleX = this.snapElement ? 1 : 1 + stretch;
    const scaleY = this.snapElement ? 1 : 1 - stretch * 0.45;

    this.dot.style.transform = `translate3d(${this.dotX}px, ${this.dotY}px, 0) translate(-50%, -50%)`;

    this.ring.style.width = `${ringWidth}px`;
    this.ring.style.height = `${ringHeight}px`;
    this.ring.style.borderRadius = `${ringRadius}px`;
    this.ring.style.transform = `translate3d(${this.ringX}px, ${this.ringY}px, 0) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;

    this.pill.style.transform = `translate3d(${this.ringX}px, ${this.ringY + ringHeight * 0.5 + 14}px, 0) translate(-50%, 0)`;
  }
}

