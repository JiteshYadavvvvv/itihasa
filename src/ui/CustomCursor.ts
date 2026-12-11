export type CursorLabel = 'SCROLL' | 'INSPECT' | 'DRAG' | 'OPEN' | null;

export class CustomCursor {
  private readonly enabled: boolean;
  private readonly root: HTMLElement;
  private readonly dot: HTMLElement;

  private targetX = -100;
  private targetY = -100;
  private dotX = -100;
  private dotY = -100;
  private currentScale = 1;
  private targetScale = 1;

  private isVisible = false;
  private isOverInteractive = false;
  private externalActive = false;
  private rafId: number | null = null;
  private isDisposed = false;

  private readonly handlePointerMoveBound: (e: PointerEvent) => void;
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
    this.root.appendChild(this.dot);

    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    this.handlePointerLeaveBound = this.handlePointerLeave.bind(this);
    this.handleTouchStartBound = this.disableOnTouch.bind(this);
    this.tickBound = this.tick.bind(this);

    if (!this.enabled) {
      return;
    }

    document.body.appendChild(this.root);

    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
    document.addEventListener('mouseleave', this.handlePointerLeaveBound);
    window.addEventListener('touchstart', this.handleTouchStartBound, {
      passive: true,
      once: true,
    });

    this.rafId = window.requestAnimationFrame(this.tickBound);
  }

  public setContext(label: CursorLabel): void {
    this.externalActive = label !== null;
    this.syncScaleTarget();
  }

  public notifyScroll(_velocity: number): void {}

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
      this.root.classList.add('is-visible');
      document.documentElement.classList.add('has-custom-cursor');
    }

    const interactiveEl = this.findInteractiveTarget(event.target);
    this.isOverInteractive = interactiveEl !== null;
    this.syncScaleTarget();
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
      '[data-cursor], button, a, [role="button"], [role="slider"]'
    );
  }

  private syncScaleTarget(): void {
    const active = this.isOverInteractive || this.externalActive;
    this.targetScale = active ? 1.7 : 1.0;
    this.root.classList.toggle('is-interactive', active);
  }

  private tick(): void {
    if (this.isDisposed) {
      return;
    }
    this.rafId = window.requestAnimationFrame(this.tickBound);

    this.dotX += (this.targetX - this.dotX) * 0.34;
    this.dotY += (this.targetY - this.dotY) * 0.34;
    this.currentScale += (this.targetScale - this.currentScale) * 0.22;

    this.dot.style.transform = `translate3d(${this.dotX}px, ${this.dotY}px, 0) translate(-50%, -50%) scale(${this.currentScale.toFixed(3)})`;
  }
}
