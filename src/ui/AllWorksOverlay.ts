import { ARCHIVE_WORKS, type ArchiveWork } from '../data/archiveWorks';
import type { EpochId } from '../data/epochs';
import type { CuratedWork } from '../data/works';

export interface AllWorksOverlayOptions {
  works?: readonly ArchiveWork[];
  onSelectEpoch: (epochId: EpochId) => void;
  onReturnToEntrance?: () => void;
  onExitUp?: () => void;
  onInspectWork?: (work: ArchiveWork, index: number) => void;
  onOpenChange?: (isOpen: boolean, mode: 'modal' | 'scroll-end') => void;
}

interface FrameNode {
  index: number;
  work: ArchiveWork;
  card: HTMLButtonElement;
}

export class AllWorksOverlay {
  private readonly works: readonly ArchiveWork[];
  private readonly onSelectEpoch: (epochId: EpochId) => void;
  private readonly onReturnToEntrance: (() => void) | undefined;
  private readonly onExitUp: (() => void) | undefined;
  private readonly onInspectWork: ((work: ArchiveWork, index: number) => void) | undefined;
  private readonly onOpenChange:
    | ((isOpen: boolean, mode: 'modal' | 'scroll-end') => void)
    | undefined;

  private readonly stageEl: HTMLElement | null;
  private readonly trackEl: HTMLElement | null;
  private readonly yearEl: HTMLElement | null;
  private readonly titleEl: HTMLElement | null;
  private readonly metaEl: HTMLElement | null;
  private readonly noteEl: HTMLElement | null;
  private readonly counterEl: HTMLElement | null;
  private readonly closeBtn: HTMLButtonElement | null;
  private readonly returnBtn: HTMLButtonElement | null;
  private readonly prevBtn: HTMLButtonElement | null;
  private readonly nextBtn: HTMLButtonElement | null;
  private readonly rulerEl: HTMLElement | null;
  private readonly rulerNeedleEl: HTMLElement | null;

  private readonly zoomModalEl: HTMLElement | null;
  private readonly zoomImgEl: HTMLImageElement | null;
  private readonly zoomCanvasEl: HTMLCanvasElement | null;
  private readonly zoomCtx: CanvasRenderingContext2D | null;
  private readonly zoomYearEl: HTMLElement | null;
  private readonly zoomTitleEl: HTMLElement | null;
  private readonly zoomMetaEl: HTMLElement | null;
  private readonly zoomCaptionEl: HTMLElement | null;
  private readonly zoomProvenanceEl: HTMLElement | null;
  private readonly zoomVisitBtn: HTMLButtonElement | null;
  private readonly zoomCloseBtn: HTMLButtonElement | null;

  private readonly frames: FrameNode[] = [];
  private readonly tickBtns: HTMLButtonElement[] = [];

  private targetIndex = 0;
  private currentIndex = 0;
  private activeRoundedIndex = -1;
  private mode: 'closed' | 'modal' | 'scroll-end' = 'closed';
  private activeZoomEpochId: EpochId | null = null;
  private rafId: number | null = null;
  private lastTickTime = 0;
  private isDisposed = false;

  private isDraggingTrack = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragStartIndex = 0;
  private dragMoved = false;
  private isDraggingRuler = false;

  private zoomRafId: number | null = null;
  private zoomStartTime = 0;
  private zoomPointerX = 0;
  private zoomPointerY = 0;
  private zoomSmoothX = 0;
  private zoomSmoothY = 0;
  private readonly zoomMotes = Array.from({ length: 24 }, (_, idx) => ({
    x: ((idx * 37) % 100) / 100,
    y: ((idx * 61) % 100) / 100,
    r: 0.9 + (idx % 3) * 0.7,
    speed: 0.014 + (idx % 4) * 0.006,
    phase: idx * 0.85,
  }));

  private readonly handleCloseBound: (event: Event) => void;
  private readonly handleReturnBound: (event: Event) => void;
  private readonly handlePrevBound: (event: Event) => void;
  private readonly handleNextBound: (event: Event) => void;
  private readonly handleWheelBound: (event: WheelEvent) => void;
  private readonly handleTrackPointerDownBound: (event: PointerEvent) => void;
  private readonly handlePointerMoveBound: (event: PointerEvent) => void;
  private readonly handlePointerUpBound: () => void;
  private readonly handleRulerPointerDownBound: (event: PointerEvent) => void;
  private readonly handleKeyDownBound: (event: KeyboardEvent) => void;
  private readonly handleZoomCloseBound: (event: Event) => void;
  private readonly handleZoomVisitBound: (event: Event) => void;
  private readonly handleZoomBackdropBound: (event: MouseEvent) => void;

  constructor(options: AllWorksOverlayOptions) {
    this.works = options.works ?? ARCHIVE_WORKS;
    this.onSelectEpoch = options.onSelectEpoch;
    this.onReturnToEntrance = options.onReturnToEntrance;
    this.onExitUp = options.onExitUp;
    this.onInspectWork = options.onInspectWork;
    this.onOpenChange = options.onOpenChange;

    this.stageEl = document.getElementById('all-works-panel');
    this.trackEl = document.getElementById('archive-perspective-track');
    this.yearEl = document.getElementById('archive-year');
    this.titleEl = document.getElementById('archive-title');
    this.metaEl = document.getElementById('archive-meta');
    this.noteEl = document.getElementById('archive-note');
    this.counterEl = document.getElementById('archive-counter');

    const close = document.getElementById('all-works-close');
    this.closeBtn = close instanceof HTMLButtonElement ? close : null;
    const ret = document.getElementById('archive-return-btn');
    this.returnBtn = ret instanceof HTMLButtonElement ? ret : null;
    const prev = document.getElementById('archive-prev-btn');
    this.prevBtn = prev instanceof HTMLButtonElement ? prev : null;
    const next = document.getElementById('archive-next-btn');
    this.nextBtn = next instanceof HTMLButtonElement ? next : null;
    this.rulerEl = document.getElementById('archive-ruler');
    this.rulerNeedleEl = document.getElementById('archive-ruler-needle');

    this.zoomModalEl = document.getElementById('work-zoom-modal');
    const zImg = document.getElementById('zoom-image');
    this.zoomImgEl = zImg instanceof HTMLImageElement ? zImg : null;
    const zCanvas = document.getElementById('zoom-living-canvas');
    this.zoomCanvasEl = zCanvas instanceof HTMLCanvasElement ? zCanvas : null;
    this.zoomCtx = this.zoomCanvasEl ? this.zoomCanvasEl.getContext('2d') : null;
    this.zoomYearEl = document.getElementById('zoom-year');
    this.zoomTitleEl = document.getElementById('zoom-title');
    this.zoomMetaEl = document.getElementById('zoom-meta');
    this.zoomCaptionEl = document.getElementById('zoom-caption');
    this.zoomProvenanceEl = document.getElementById('zoom-provenance');
    const zVisit = document.getElementById('zoom-visit-era');
    this.zoomVisitBtn = zVisit instanceof HTMLButtonElement ? zVisit : null;
    const zClose = document.getElementById('zoom-close');
    this.zoomCloseBtn = zClose instanceof HTMLButtonElement ? zClose : null;

    this.handleCloseBound = (event: Event) => {
      event.stopPropagation();
      if (this.mode === 'scroll-end') {
        this.close();
        this.onExitUp?.();
      } else {
        this.close();
      }
    };
    this.handleReturnBound = (event: Event) => {
      event.stopPropagation();
      this.close();
      this.onReturnToEntrance?.();
    };
    this.handlePrevBound = (event: Event) => {
      event.stopPropagation();
      this.stepIndex(-1);
    };
    this.handleNextBound = (event: Event) => {
      event.stopPropagation();
      this.stepIndex(1);
    };
    this.handleWheelBound = this.onStageWheel.bind(this);
    this.handleTrackPointerDownBound = this.onTrackPointerDown.bind(this);
    this.handlePointerMoveBound = this.onWindowPointerMove.bind(this);
    this.handlePointerUpBound = this.onWindowPointerUp.bind(this);
    this.handleRulerPointerDownBound = this.onRulerPointerDown.bind(this);
    this.handleKeyDownBound = this.onKeyDown.bind(this);

    this.handleZoomCloseBound = (event: Event) => {
      event.stopPropagation();
      this.closeZoom();
    };
    this.handleZoomVisitBound = (event: Event) => {
      event.stopPropagation();
      const epochId = this.activeZoomEpochId;
      this.closeZoom();
      this.close();
      if (epochId) {
        this.onSelectEpoch(epochId);
      }
    };
    this.handleZoomBackdropBound = (event: MouseEvent) => {
      if (event.target === this.zoomModalEl) {
        this.closeZoom();
      }
    };

    this.closeBtn?.addEventListener('click', this.handleCloseBound);
    this.returnBtn?.addEventListener('click', this.handleReturnBound);
    this.prevBtn?.addEventListener('click', this.handlePrevBound);
    this.nextBtn?.addEventListener('click', this.handleNextBound);
    this.stageEl?.addEventListener('wheel', this.handleWheelBound, { passive: false });
    this.trackEl?.addEventListener('pointerdown', this.handleTrackPointerDownBound);
    this.rulerEl?.addEventListener('pointerdown', this.handleRulerPointerDownBound);
    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
    window.addEventListener('pointerup', this.handlePointerUpBound, { passive: true });
    window.addEventListener('keydown', this.handleKeyDownBound);

    this.zoomCloseBtn?.addEventListener('click', this.handleZoomCloseBound);
    this.zoomVisitBtn?.addEventListener('click', this.handleZoomVisitBound);
    this.zoomModalEl?.addEventListener('click', this.handleZoomBackdropBound);

    this.buildStage();
    this.buildRuler();
    this.syncMetadata(0);
  }

  public get isOpen(): boolean {
    return this.mode !== 'closed';
  }

  public get isModalOpen(): boolean {
    return this.mode === 'modal';
  }

  public get isScrollAttached(): boolean {
    return this.mode === 'scroll-end';
  }

  public get isZoomOpen(): boolean {
    return this.zoomModalEl ? !this.zoomModalEl.hidden : false;
  }

  public open(focusWorkId?: string): void {
    this.activate('modal', focusWorkId);
  }

  public setScrollEndActive(active: boolean): void {
    if (active) {
      if (this.mode === 'closed') {
        this.activate('scroll-end');
      }
    } else if (this.mode === 'scroll-end') {
      this.close();
    }
  }

  public close(): void {
    if (!this.stageEl || this.mode === 'closed') {
      return;
    }
    const prevMode = this.mode;
    this.closeZoom();
    this.mode = 'closed';
    this.stageEl.classList.remove('is-open', 'is-scroll-end');
    this.stageEl.hidden = true;
    this.stopAnimation();
    this.onOpenChange?.(false, prevMode);
  }

  public toggle(): void {
    if (this.mode === 'modal') {
      this.close();
    } else {
      this.open();
    }
  }

  public openZoomArchiveWork(work: ArchiveWork): void {
    if (!this.zoomModalEl) {
      return;
    }
    this.activeZoomEpochId = work.epochId;
    if (this.zoomImgEl) {
      this.zoomImgEl.src = work.imagePath;
      this.zoomImgEl.alt = `${work.title} (${work.year})`;
    }
    if (this.zoomYearEl) this.zoomYearEl.textContent = `${work.number} · ${work.year}`;
    if (this.zoomTitleEl) this.zoomTitleEl.textContent = work.title;
    if (this.zoomMetaEl) {
      this.zoomMetaEl.textContent = `${work.location} · ${work.medium}`;
    }
    if (this.zoomCaptionEl) this.zoomCaptionEl.textContent = work.description;
    if (this.zoomProvenanceEl) this.zoomProvenanceEl.textContent = work.era;

    const workIdx = this.works.findIndex((w) => w.id === work.id);
    if (workIdx !== -1) {
      this.targetIndex = workIdx;
      this.onInspectWork?.(work, workIdx);
    }

    this.zoomModalEl.hidden = false;
    window.requestAnimationFrame(() => {
      this.zoomModalEl?.classList.add('is-open');
      this.startZoomLiving();
    });
    this.zoomCloseBtn?.focus();
  }

  public openZoom(work: CuratedWork): void {
    if (!this.zoomModalEl) {
      return;
    }
    this.activeZoomEpochId = work.epochId;
    if (this.zoomImgEl) {
      this.zoomImgEl.src = work.imageUrl;
      this.zoomImgEl.alt = `${work.title} (${work.year})`;
    }
    if (this.zoomYearEl) this.zoomYearEl.textContent = `${work.year} · ${work.epochLabel}`;
    if (this.zoomTitleEl) this.zoomTitleEl.textContent = work.title;
    if (this.zoomMetaEl) {
      this.zoomMetaEl.textContent = `${work.location} · ${work.medium}`;
    }
    if (this.zoomCaptionEl) this.zoomCaptionEl.textContent = work.caption;
    if (this.zoomProvenanceEl) this.zoomProvenanceEl.textContent = work.provenance;

    this.zoomModalEl.hidden = false;
    window.requestAnimationFrame(() => {
      this.zoomModalEl?.classList.add('is-open');
      this.startZoomLiving();
    });
    this.zoomCloseBtn?.focus();
  }

  public closeZoom(): void {
    if (!this.zoomModalEl || this.zoomModalEl.hidden) {
      return;
    }
    this.stopZoomLiving();
    this.activeZoomEpochId = null;
    this.zoomModalEl.classList.remove('is-open');
    this.zoomModalEl.hidden = true;
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.stopAnimation();
    this.stopZoomLiving();
    this.closeBtn?.removeEventListener('click', this.handleCloseBound);
    this.returnBtn?.removeEventListener('click', this.handleReturnBound);
    this.prevBtn?.removeEventListener('click', this.handlePrevBound);
    this.nextBtn?.removeEventListener('click', this.handleNextBound);
    this.stageEl?.removeEventListener('wheel', this.handleWheelBound);
    this.trackEl?.removeEventListener('pointerdown', this.handleTrackPointerDownBound);
    this.rulerEl?.removeEventListener('pointerdown', this.handleRulerPointerDownBound);
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
    window.removeEventListener('pointerup', this.handlePointerUpBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.zoomCloseBtn?.removeEventListener('click', this.handleZoomCloseBound);
    this.zoomVisitBtn?.removeEventListener('click', this.handleZoomVisitBound);
    this.zoomModalEl?.removeEventListener('click', this.handleZoomBackdropBound);
    this.frames.length = 0;
    this.tickBtns.length = 0;
    this.trackEl?.replaceChildren();
    this.rulerEl?.replaceChildren();
  }

  private activate(nextMode: 'modal' | 'scroll-end', focusWorkId?: string): void {
    if (!this.stageEl || this.isDisposed) {
      return;
    }
    this.mode = nextMode;
    if (focusWorkId) {
      const idx = this.works.findIndex((w) => w.id === focusWorkId);
      if (idx !== -1) {
        this.targetIndex = idx;
        this.currentIndex = idx;
      }
    }

    if (this.closeBtn) {
      this.closeBtn.textContent =
        nextMode === 'scroll-end' ? 'Back to Gallery ↑' : 'Back to Gallery [ESC]';
    }

    this.stageEl.hidden = false;
    this.stageEl.classList.toggle('is-scroll-end', nextMode === 'scroll-end');
    window.requestAnimationFrame(() => {
      this.stageEl?.classList.add('is-open');
    });

    this.startAnimation();
    this.onOpenChange?.(true, nextMode);
  }

  private stepIndex(delta: number): void {
    const nextIdx = Math.min(
      Math.max(Math.round(this.targetIndex + delta), 0),
      this.works.length - 1
    );
    this.targetIndex = nextIdx;
    if (this.isZoomOpen) {
      const work = this.works[nextIdx];
      if (work) {
        this.openZoomArchiveWork(work);
      }
    }
  }

  private onStageWheel(event: WheelEvent): void {
    if (this.mode === 'closed' || this.isZoomOpen) {
      return;
    }

    const dominant =
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;

    if (
      this.mode === 'scroll-end' &&
      dominant < -8 &&
      this.targetIndex <= 0.05 &&
      Math.abs(event.deltaY) >= Math.abs(event.deltaX)
    ) {
      this.close();
      this.onExitUp?.();
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    const maxIdx = this.works.length - 1;
    this.targetIndex = Math.min(Math.max(this.targetIndex + dominant * 0.0028, 0), maxIdx);
  }

  private onTrackPointerDown(event: PointerEvent): void {
    if (this.mode === 'closed' || this.isZoomOpen) {
      return;
    }
    this.isDraggingTrack = true;
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragStartIndex = this.targetIndex;
    this.dragMoved = false;
  }

  private onRulerPointerDown(event: PointerEvent): void {
    if (this.mode === 'closed') {
      return;
    }
    this.isDraggingRuler = true;
    this.updateFromRulerPointer(event.clientX);
  }

  private onWindowPointerMove(event: PointerEvent): void {
    if (this.isZoomOpen) {
      const vw = window.innerWidth || 1;
      const vh = window.innerHeight || 1;
      this.zoomPointerX = (event.clientX / vw) * 2 - 1;
      this.zoomPointerY = (event.clientY / vh) * 2 - 1;
    }
    if (this.isDraggingTrack) {
      const dx = event.clientX - this.dragStartX;
      const dy = event.clientY - this.dragStartY;
      if (Math.hypot(dx, dy) >= 6) {
        this.dragMoved = true;
      }
      const maxIdx = this.works.length - 1;
      this.targetIndex = Math.min(
        Math.max(this.dragStartIndex - dx / 260, 0),
        maxIdx
      );
    } else if (this.isDraggingRuler) {
      this.updateFromRulerPointer(event.clientX);
    }
  }

  private onWindowPointerUp(): void {
    if (this.isDraggingTrack) {
      this.isDraggingTrack = false;
      this.targetIndex = Math.round(this.targetIndex);
    }
    if (this.isDraggingRuler) {
      this.isDraggingRuler = false;
      this.targetIndex = Math.round(this.targetIndex);
    }
  }

  private updateFromRulerPointer(clientX: number): void {
    if (!this.rulerEl) {
      return;
    }
    const rect = this.rulerEl.getBoundingClientRect();
    const frac = Math.min(Math.max((clientX - rect.left) / Math.max(rect.width, 1), 0), 1);
    this.targetIndex = frac * (this.works.length - 1);
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (this.mode === 'closed' && !this.isZoomOpen) {
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      this.stepIndex(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.stepIndex(-1);
    } else if (!this.isZoomOpen && event.key === 'Home') {
      event.preventDefault();
      this.targetIndex = 0;
    } else if (!this.isZoomOpen && event.key === 'End') {
      event.preventDefault();
      this.targetIndex = Math.max(this.works.length - 1, 0);
    }
  }

  private startAnimation(): void {
    if (this.rafId !== null) {
      return;
    }
    this.lastTickTime = performance.now();
    const tick = (now: number): void => {
      if (this.mode === 'closed' || this.isDisposed) {
        this.rafId = null;
        return;
      }
      const dt = Math.min(Math.max((now - this.lastTickTime) / 1000, 0.001), 0.05);
      this.lastTickTime = now;
      const damp = 1 - Math.exp(-9.5 * dt);
      this.currentIndex += (this.targetIndex - this.currentIndex) * damp;
      this.applyPerspectiveLayout();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopAnimation(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private startZoomLiving(): void {
    this.stopZoomLiving();
    this.zoomStartTime = performance.now();
    const step = (now: number): void => {
      if (!this.isZoomOpen || this.isDisposed) {
        this.zoomRafId = null;
        return;
      }
      const elapsed = (now - this.zoomStartTime) * 0.001;
      this.zoomSmoothX += (this.zoomPointerX - this.zoomSmoothX) * 0.08;
      this.zoomSmoothY += (this.zoomPointerY - this.zoomSmoothY) * 0.08;

      if (this.zoomImgEl) {
        const breathe = Math.sin(elapsed * 0.55) * 0.012;
        const scale = 1.055 + breathe;
        const tx = -this.zoomSmoothX * 10 + Math.sin(elapsed * 0.35) * 4;
        const ty = -this.zoomSmoothY * 7 + Math.cos(elapsed * 0.28) * 3;
        this.zoomImgEl.style.transform = `scale(${scale.toFixed(4)}) translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
      }

      if (this.zoomCanvasEl && this.zoomCtx) {
        const rect = this.zoomCanvasEl.getBoundingClientRect();
        const w = Math.max(Math.round(rect.width), 320);
        const h = Math.max(Math.round(rect.height), 240);
        if (this.zoomCanvasEl.width !== w || this.zoomCanvasEl.height !== h) {
          this.zoomCanvasEl.width = w;
          this.zoomCanvasEl.height = h;
        }
        const ctx = this.zoomCtx;
        ctx.clearRect(0, 0, w, h);

        const rayX = w * (0.28 + Math.sin(elapsed * 0.22) * 0.14);
        const grad = ctx.createLinearGradient(rayX - w * 0.22, 0, rayX + w * 0.34, h);
        grad.addColorStop(0, 'rgba(255, 224, 168, 0.14)');
        grad.addColorStop(0.55, 'rgba(230, 199, 146, 0.05)');
        grad.addColorStop(1, 'rgba(230, 199, 146, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(rayX - w * 0.18, 0);
        ctx.lineTo(rayX + w * 0.12, 0);
        ctx.lineTo(rayX + w * 0.48, h);
        ctx.lineTo(rayX + w * 0.06, h);
        ctx.closePath();
        ctx.fill();

        for (const m of this.zoomMotes) {
          const mx = ((m.x + Math.sin(elapsed * 0.4 + m.phase) * 0.03) % 1) * w;
          const my = ((((m.y - elapsed * m.speed) % 1) + 1) % 1) * h;
          const alpha = 0.28 + (Math.sin(elapsed * 1.4 + m.phase) * 0.5 + 0.5) * 0.38;
          ctx.fillStyle = `rgba(255, 232, 188, ${alpha.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(mx, my, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      this.zoomRafId = window.requestAnimationFrame(step);
    };
    this.zoomRafId = window.requestAnimationFrame(step);
  }

  private stopZoomLiving(): void {
    if (this.zoomRafId !== null) {
      window.cancelAnimationFrame(this.zoomRafId);
      this.zoomRafId = null;
    }
    if (this.zoomImgEl) {
      this.zoomImgEl.style.transform = '';
    }
  }

  private applyPerspectiveLayout(): void {
    const rounded = Math.round(this.currentIndex);
    if (rounded !== this.activeRoundedIndex) {
      this.activeRoundedIndex = rounded;
      this.syncMetadata(rounded);
    }

    const totalSpan = Math.max(this.works.length - 1, 1);
    const rulerFrac = Math.min(Math.max(this.currentIndex / totalSpan, 0), 1);
    if (this.rulerNeedleEl) {
      this.rulerNeedleEl.style.left = `${(rulerFrac * 100).toFixed(3)}%`;
    }

    const vw = window.innerWidth || 1200;
    const spacing = vw < 768 ? 250 : 380;

    for (const node of this.frames) {
      const offset = node.index - this.currentIndex;
      const absOff = Math.abs(offset);

      if (absOff > 3.6) {
        node.card.style.opacity = '0';
        node.card.style.pointerEvents = 'none';
        continue;
      }

      const tx = offset * spacing;
      const ty = absOff * 10;
      const tz = -absOff * 185;
      const rotY = Math.max(-44, Math.min(44, -offset * 22));
      const scale = Math.max(0.64, 1 - absOff * 0.14);
      const opacity = Math.max(0, 1 - absOff * 0.28);

      node.card.style.transform =
        `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) ` +
        `rotateY(${rotY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      node.card.style.opacity = opacity.toFixed(3);
      node.card.style.zIndex = String(Math.round(100 - absOff * 10));
      node.card.style.pointerEvents = opacity > 0.12 ? 'auto' : 'none';
      node.card.classList.toggle('is-centered', absOff < 0.35);
    }
  }

  private syncMetadata(index: number): void {
    const work = this.works[index] ?? this.works[0];
    if (!work) {
      return;
    }
    if (this.yearEl) this.yearEl.textContent = work.year;
    if (this.titleEl) this.titleEl.textContent = work.title;
    if (this.metaEl) this.metaEl.textContent = `${work.location} · ${work.era}`;
    if (this.noteEl) this.noteEl.textContent = work.description;
    if (this.counterEl) {
      this.counterEl.textContent = `${work.number} of ${String(this.works.length).padStart(2, '0')}`;
    }

    if (this.prevBtn) this.prevBtn.disabled = index <= 0;
    if (this.nextBtn) this.nextBtn.disabled = index >= this.works.length - 1;

    this.tickBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === index);
    });
  }

  private buildStage(): void {
    if (!this.trackEl) {
      return;
    }
    this.trackEl.replaceChildren();
    this.frames.length = 0;

    this.works.forEach((work, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'archive-frame-card';
      card.dataset['cursor'] = 'INSPECT';
      card.setAttribute('aria-label', `${work.number}: ${work.title}, ${work.year}`);

      const walnutFrame = document.createElement('div');
      walnutFrame.className = 'archive-walnut-frame';

      const brassFillet = document.createElement('div');
      brassFillet.className = 'archive-brass-fillet';

      const mat = document.createElement('div');
      mat.className = 'archive-dark-mat';

      const img = document.createElement('img');
      img.className = 'archive-photo';
      img.src = work.imagePath;
      img.alt = `${work.title} (${work.year})`;
      img.loading = 'eager';
      img.draggable = false;

      const glass = document.createElement('div');
      glass.className = 'archive-glass-sheen';

      mat.appendChild(img);
      mat.appendChild(glass);
      brassFillet.appendChild(mat);
      walnutFrame.appendChild(brassFillet);

      const plate = document.createElement('div');
      plate.className = 'archive-brass-plaque';
      plate.textContent = `${work.number} · ${work.year}`;

      card.appendChild(walnutFrame);
      card.appendChild(plate);

      card.addEventListener('click', (event) => {
        event.stopPropagation();
        if (this.dragMoved) {
          return;
        }
        if (Math.abs(this.currentIndex - index) < 0.35) {
          this.openZoomArchiveWork(work);
        } else {
          this.targetIndex = index;
        }
      });

      this.trackEl?.appendChild(card);
      this.frames.push({ index, work, card });
    });
  }

  private buildRuler(): void {
    if (!this.rulerEl) {
      return;
    }
    const existingTicks = this.rulerEl.querySelector('.archive-ruler-ticks');
    if (existingTicks) {
      existingTicks.remove();
    }
    this.tickBtns.length = 0;

    const ticksRow = document.createElement('div');
    ticksRow.className = 'archive-ruler-ticks';

    const milestoneIndices = new Set<number>([0, 4, 9, 14, 18, 22, this.works.length - 1]);

    this.works.forEach((work, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = milestoneIndices.has(index)
        ? 'archive-ruler-tick is-milestone'
        : 'archive-ruler-tick';
      btn.dataset['cursor'] = 'SCROLL';
      btn.setAttribute('aria-label', `Jump to ${work.year}: ${work.title}`);

      const mark = document.createElement('span');
      mark.className = 'archive-ruler-mark';

      const yearTag = document.createElement('span');
      yearTag.className = 'archive-ruler-year';
      yearTag.textContent = work.year;

      btn.appendChild(mark);
      btn.appendChild(yearTag);
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        this.targetIndex = index;
      });

      ticksRow.appendChild(btn);
      this.tickBtns.push(btn);
    });

    this.rulerEl.appendChild(ticksRow);
  }
}
