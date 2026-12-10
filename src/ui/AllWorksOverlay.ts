import type { EpochId } from '../data/epochs';
import { CURATED_WORKS, type CuratedWork } from '../data/works';
import { ArtworkTexture } from '../world/ArtworkTexture';

export interface AllWorksOverlayOptions {
  works?: readonly CuratedWork[];
  onSelectEpoch: (epochId: EpochId) => void;
  onOpenChange?: (isOpen: boolean) => void;
}

export class AllWorksOverlay {
  private readonly panel: HTMLElement | null;
  private readonly gridEl: HTMLElement | null;
  private readonly closeBtn: HTMLButtonElement | null;
  private readonly zoomModalEl: HTMLElement | null;
  private readonly zoomImgEl: HTMLImageElement | null;
  private readonly zoomYearEl: HTMLElement | null;
  private readonly zoomTitleEl: HTMLElement | null;
  private readonly zoomMetaEl: HTMLElement | null;
  private readonly zoomCaptionEl: HTMLElement | null;
  private readonly zoomProvenanceEl: HTMLElement | null;
  private readonly zoomVisitBtn: HTMLButtonElement | null;
  private readonly zoomCloseBtn: HTMLButtonElement | null;

  private readonly works: readonly CuratedWork[];
  private readonly onSelectEpoch: (epochId: EpochId) => void;
  private readonly onOpenChange: ((isOpen: boolean) => void) | undefined;

  private readonly localTextures: ArtworkTexture[] = [];
  private readonly imgElements = new Map<string, HTMLImageElement>();
  private readonly unsubscribes: Array<() => void> = [];
  private activeZoomWork: CuratedWork | null = null;
  private isDisposed = false;

  private readonly handleCloseBound: (event: Event) => void;
  private readonly handleZoomCloseBound: (event: Event) => void;
  private readonly handleZoomVisitBound: (event: Event) => void;
  private readonly handleZoomBackdropBound: (event: MouseEvent) => void;

  constructor(options: AllWorksOverlayOptions) {
    this.works = options.works ?? CURATED_WORKS;
    this.onSelectEpoch = options.onSelectEpoch;
    this.onOpenChange = options.onOpenChange;

    this.panel = document.getElementById('all-works-panel');
    this.gridEl = document.getElementById('all-works-grid');
    const close = document.getElementById('all-works-close');
    this.closeBtn = close instanceof HTMLButtonElement ? close : null;

    this.zoomModalEl = document.getElementById('work-zoom-modal');
    const zImg = document.getElementById('zoom-image');
    this.zoomImgEl = zImg instanceof HTMLImageElement ? zImg : null;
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
      this.close();
    };
    this.handleZoomCloseBound = (event: Event) => {
      event.stopPropagation();
      this.closeZoom();
    };
    this.handleZoomVisitBound = (event: Event) => {
      event.stopPropagation();
      const target = this.activeZoomWork;
      this.closeZoom();
      this.close();
      if (target) {
        this.onSelectEpoch(target.epochId);
      }
    };
    this.handleZoomBackdropBound = (event: MouseEvent) => {
      if (event.target === this.zoomModalEl) {
        this.closeZoom();
      }
    };

    this.closeBtn?.addEventListener('click', this.handleCloseBound);
    this.zoomCloseBtn?.addEventListener('click', this.handleZoomCloseBound);
    this.zoomVisitBtn?.addEventListener('click', this.handleZoomVisitBound);
    this.zoomModalEl?.addEventListener('click', this.handleZoomBackdropBound);

    this.renderGrid();
  }

  public get isOpen(): boolean {
    return this.panel ? !this.panel.hidden : false;
  }

  public get isZoomOpen(): boolean {
    return this.zoomModalEl ? !this.zoomModalEl.hidden : false;
  }

  public bindArtworkTextures(textureMap: ReadonlyMap<string, ArtworkTexture>): void {
    for (const unsub of this.unsubscribes) {
      unsub();
    }
    this.unsubscribes.length = 0;

    for (const work of this.works) {
      const tex = textureMap.get(work.id) ?? this.getOrCreateLocalTexture(work);
      const unsub = tex.onUpdate((src) => {
        const img = this.imgElements.get(work.id);
        if (img) {
          img.src = src;
        }
        if (this.activeZoomWork?.id === work.id && this.zoomImgEl) {
          this.zoomImgEl.src = src;
        }
      });
      this.unsubscribes.push(unsub);
    }
  }

  public open(): void {
    if (!this.panel) {
      return;
    }
    this.panel.hidden = false;
    this.panel.scrollTop = 0;
    window.requestAnimationFrame(() => {
      this.panel?.classList.add('is-open');
    });
    this.onOpenChange?.(true);
    this.closeBtn?.focus();
  }

  public close(): void {
    if (!this.panel || this.panel.hidden) {
      return;
    }
    this.closeZoom();
    this.panel.classList.remove('is-open');
    this.panel.hidden = true;
    this.onOpenChange?.(false);
  }

  public toggle(): void {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  public openZoom(work: CuratedWork, texture?: ArtworkTexture): void {
    if (!this.zoomModalEl) {
      return;
    }
    this.activeZoomWork = work;

    const previewSrc =
      texture?.previewUrl ??
      this.imgElements.get(work.id)?.src ??
      work.imageUrl;

    if (this.zoomImgEl) {
      this.zoomImgEl.src = previewSrc;
      this.zoomImgEl.alt = work.title;
    }
    if (this.zoomYearEl) {
      this.zoomYearEl.textContent = `${work.year} · ${work.epochLabel.toUpperCase()}`;
    }
    if (this.zoomTitleEl) {
      this.zoomTitleEl.textContent = work.title;
    }
    if (this.zoomMetaEl) {
      this.zoomMetaEl.textContent = `${work.location} — ${work.medium}`;
    }
    if (this.zoomCaptionEl) {
      this.zoomCaptionEl.textContent = work.caption;
    }
    if (this.zoomProvenanceEl) {
      this.zoomProvenanceEl.textContent = work.provenance;
    }

    this.zoomModalEl.hidden = false;
    window.requestAnimationFrame(() => {
      this.zoomModalEl?.classList.add('is-open');
    });
    this.zoomCloseBtn?.focus();
  }

  public closeZoom(): void {
    if (!this.zoomModalEl || this.zoomModalEl.hidden) {
      return;
    }
    this.activeZoomWork = null;
    this.zoomModalEl.classList.remove('is-open');
    this.zoomModalEl.hidden = true;
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    for (const unsub of this.unsubscribes) {
      unsub();
    }
    this.unsubscribes.length = 0;
    for (const tex of this.localTextures) {
      tex.dispose();
    }
    this.localTextures.length = 0;
    this.imgElements.clear();
    this.closeBtn?.removeEventListener('click', this.handleCloseBound);
    this.zoomCloseBtn?.removeEventListener('click', this.handleZoomCloseBound);
    this.zoomVisitBtn?.removeEventListener('click', this.handleZoomVisitBound);
    this.zoomModalEl?.removeEventListener('click', this.handleZoomBackdropBound);
    this.gridEl?.replaceChildren();
  }

  private getOrCreateLocalTexture(work: CuratedWork): ArtworkTexture {
    const tex = new ArtworkTexture(work);
    this.localTextures.push(tex);
    return tex;
  }

  private renderGrid(): void {
    if (!this.gridEl) {
      return;
    }
    this.gridEl.replaceChildren();
    this.imgElements.clear();

    for (const work of this.works) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'curated-card';
      card.dataset['cursor'] = 'INSPECT';
      card.setAttribute('aria-label', `Inspect ${work.title} (${work.year})`);

      const lightHood = document.createElement('span');
      lightHood.className = 'curated-spotlight';
      lightHood.setAttribute('aria-hidden', 'true');

      const frame = document.createElement('span');
      frame.className = 'curated-frame';

      const mat = document.createElement('span');
      mat.className = 'curated-mat';

      const img = document.createElement('img');
      img.className = 'curated-image';
      img.alt = work.title;
      img.loading = 'lazy';
      this.imgElements.set(work.id, img);

      mat.appendChild(img);
      frame.appendChild(mat);

      const meta = document.createElement('span');
      meta.className = 'curated-meta';

      const badge = document.createElement('span');
      badge.className = 'curated-year-badge';
      badge.textContent = work.year;

      const title = document.createElement('span');
      title.className = 'curated-title';
      title.textContent = work.title;

      const caption = document.createElement('span');
      caption.className = 'curated-caption';
      caption.textContent = work.caption;

      meta.append(badge, title, caption);
      card.append(lightHood, frame, meta);

      card.addEventListener('click', (event: Event) => {
        event.stopPropagation();
        this.openZoom(work);
      });

      this.gridEl.appendChild(card);
    }

    if (this.unsubscribes.length === 0) {
      this.bindArtworkTextures(new Map());
    }
  }
}
