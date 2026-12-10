export type ReducedMotionListener = (reduced: boolean) => void;

/**
 * Monitors `prefers-reduced-motion` media query, supports manual overrides,
 * and propagates accessibility motion state to DOM attributes and 3D/scroll systems.
 */
export class Accessibility {
  private readonly mediaQuery: MediaQueryList | null;
  private readonly listeners = new Set<ReducedMotionListener>();
  private manualOverride: boolean | null = null;
  private isDisposed = false;

  private readonly handleChangeBound: () => void;

  constructor() {
    this.mediaQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;

    this.handleChangeBound = () => {
      this.syncDomAttribute();
      this.notifyListeners();
    };

    this.mediaQuery?.addEventListener('change', this.handleChangeBound);
    this.syncDomAttribute();
  }

  public get reducedMotion(): boolean {
    if (this.manualOverride !== null) {
      return this.manualOverride;
    }
    return this.mediaQuery?.matches ?? false;
  }

  public setOverride(override: boolean | null): void {
    this.manualOverride = override;
    this.syncDomAttribute();
    this.notifyListeners();
  }

  public onChange(listener: ReducedMotionListener): () => void {
    this.listeners.add(listener);
    listener(this.reducedMotion);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.mediaQuery?.removeEventListener('change', this.handleChangeBound);
    this.listeners.clear();
  }

  private syncDomAttribute(): void {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset['reducedMotion'] = String(this.reducedMotion);
    }
  }

  private notifyListeners(): void {
    const value = this.reducedMotion;
    for (const listener of this.listeners) {
      listener(value);
    }
  }
}

