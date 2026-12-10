import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis, { type LenisOptions } from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollState {
  scroll: number;
  limit: number;
  progress: number;
  velocity: number;
  direction: -1 | 0 | 1;
}

export type ScrollCallback = (state: ScrollState) => void;

export interface ScrollManagerOptions {
  lenis?: LenisOptions;
  onScroll?: ScrollCallback;
}

/**
 * Coordinates smooth scrolling via Lenis and synchronizes it with GSAP ScrollTrigger
 * on a shared GSAP ticker for deterministic frame updates.
 */
export class ScrollManager {
  public readonly lenis: Lenis;
  private readonly callbacks = new Set<ScrollCallback>();
  private readonly tickerCallback: (time: number) => void;
  private readonly handleLenisScrollBound: () => void;
  private readonly handleResizeBound: () => void;
  private readonly defaultLerp: number;
  private reducedMotion = false;
  private isDisposed = false;

  constructor(options: ScrollManagerOptions = {}) {
    this.defaultLerp = options.lenis?.lerp ?? 0.085;
    this.lenis = new Lenis({
      lerp: this.defaultLerp,
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      ...options.lenis,
    });

    if (options.onScroll) {
      this.callbacks.add(options.onScroll);
    }

    this.handleLenisScrollBound = this.handleLenisScroll.bind(this);
    this.handleResizeBound = this.refresh.bind(this);
    this.lenis.on('scroll', this.handleLenisScrollBound);
    window.addEventListener('resize', this.handleResizeBound, { passive: true });

    this.tickerCallback = (time: number): void => {
      this.lenis.raf(time * 1000);
    };

    gsap.ticker.add(this.tickerCallback);
    gsap.ticker.lagSmoothing(0);
    ScrollTrigger.refresh();
  }

  public get state(): ScrollState {
    return {
      scroll: this.lenis.scroll,
      limit: this.lenis.limit,
      progress: this.progress,
      velocity: this.velocity,
      direction: this.lenis.direction,
    };
  }

  public get progress(): number {
    const raw = this.lenis.progress;
    return Number.isFinite(raw) ? raw : 0;
  }

  public get velocity(): number {
    const raw = this.lenis.velocity;
    return Number.isFinite(raw) ? raw : 0;
  }

  public onScroll(callback: ScrollCallback): () => void {
    this.callbacks.add(callback);
    return () => {
      this.callbacks.delete(callback);
    };
  }

  public scrollTo(
    target: number | string | HTMLElement,
    options?: Parameters<Lenis['scrollTo']>[1]
  ): void {
    if (this.isDisposed) {
      return;
    }
    this.lenis.scrollTo(target, {
      ...(this.reducedMotion ? { immediate: true } : {}),
      ...options,
    });
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    this.lenis.options.lerp = enabled ? 1 : this.defaultLerp;
  }

  public start(): void {
    if (!this.isDisposed) {
      this.lenis.start();
    }
  }

  public stop(): void {
    if (!this.isDisposed) {
      this.lenis.stop();
    }
  }

  public refresh(): void {
    if (!this.isDisposed) {
      this.lenis.resize();
      ScrollTrigger.refresh();
    }
  }

  public createScrollTrigger(vars: ScrollTrigger.Vars): ScrollTrigger {
    return ScrollTrigger.create(vars);
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    window.removeEventListener('resize', this.handleResizeBound);
    gsap.ticker.remove(this.tickerCallback);
    this.lenis.off('scroll', this.handleLenisScrollBound);
    this.lenis.destroy();
    this.callbacks.clear();
  }

  private handleLenisScroll(): void {
    ScrollTrigger.update();

    const snapshot = this.state;
    for (const callback of this.callbacks) {
      callback(snapshot);
    }
  }
}

