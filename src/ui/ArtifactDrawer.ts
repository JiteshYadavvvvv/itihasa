import type { ArchiveWork } from '../data/archiveWorks';
import type { ArtifactSpec, EpochSpec } from '../data/epochs';

export interface ArtifactDrawerOptions {
  onClose: () => void;
}

export class ArtifactDrawer {
  private readonly panel: HTMLElement | null;
  private readonly epochBadgeEl: HTMLElement | null;
  private readonly periodEl: HTMLElement | null;
  private readonly nameEl: HTMLElement | null;
  private readonly materialEl: HTMLElement | null;
  private readonly inscriptionEl: HTMLElement | null;
  private readonly descriptionEl: HTMLElement | null;
  private readonly essayEl: HTMLElement | null;
  private readonly exitBtn: HTMLButtonElement | null;
  private readonly onClose: () => void;

  private lastFocusedElement: HTMLElement | null = null;
  private isDisposed = false;
  private readonly handleExitClickBound: (event: Event) => void;

  constructor(options: ArtifactDrawerOptions) {
    this.onClose = options.onClose;
    this.panel = document.getElementById('artifact-panel');
    this.epochBadgeEl = document.getElementById('artifact-epoch');
    this.periodEl = document.getElementById('artifact-period');
    this.nameEl = document.getElementById('artifact-name');
    this.materialEl = document.getElementById('artifact-material');
    this.inscriptionEl = document.getElementById('artifact-inscription');
    this.descriptionEl = document.getElementById('artifact-description');
    this.essayEl = document.getElementById('artifact-essay');

    const exit = document.getElementById('artifact-exit');
    this.exitBtn = exit instanceof HTMLButtonElement ? exit : null;

    this.handleExitClickBound = (event: Event) => {
      event.stopPropagation();
      this.onClose();
    };
    this.exitBtn?.addEventListener('click', this.handleExitClickBound);
  }

  public get isOpen(): boolean {
    return this.panel ? !this.panel.hidden : false;
  }

  public openWorkPlaque(work: ArchiveWork): void {
    if (!this.panel) {
      return;
    }

    if (document.activeElement instanceof HTMLElement) {
      this.lastFocusedElement = document.activeElement;
    }

    this.panel.classList.add('is-plaque');
    if (this.epochBadgeEl) {
      this.epochBadgeEl.textContent = `${work.number} · ${work.year}`;
    }
    if (this.periodEl) {
      this.periodEl.textContent = work.location;
    }
    if (this.nameEl) {
      this.nameEl.textContent = work.title;
    }
    if (this.materialEl) {
      this.materialEl.textContent = work.era;
    }
    if (this.inscriptionEl) {
      this.inscriptionEl.textContent = work.medium;
    }
    if (this.descriptionEl) {
      this.descriptionEl.textContent = work.description;
    }
    if (this.essayEl) {
      this.essayEl.textContent = '';
    }

    this.panel.hidden = false;
    window.requestAnimationFrame(() => {
      this.panel?.classList.add('is-open');
    });
    this.exitBtn?.focus();
  }

  public open(artifact: ArtifactSpec, epoch?: EpochSpec): void {
    if (!this.panel) {
      return;
    }

    this.panel.classList.remove('is-plaque');

    if (document.activeElement instanceof HTMLElement) {
      this.lastFocusedElement = document.activeElement;
    }

    if (this.epochBadgeEl) {
      this.epochBadgeEl.textContent = epoch
        ? `EPOCH ${epoch.numeral} · ${epoch.title.toUpperCase()}`
        : '';
    }
    if (this.periodEl) {
      this.periodEl.textContent = artifact.period;
    }
    if (this.nameEl) {
      this.nameEl.textContent = artifact.name;
    }
    if (this.materialEl) {
      this.materialEl.textContent = `MATERIAL · ${artifact.material}`;
    }
    if (this.inscriptionEl) {
      this.inscriptionEl.textContent = `PROVENANCE · ${artifact.inscription}`;
    }
    if (this.descriptionEl) {
      this.descriptionEl.textContent = artifact.description;
    }
    if (this.essayEl) {
      this.essayEl.textContent = artifact.essay;
    }

    this.panel.hidden = false;
    window.requestAnimationFrame(() => {
      this.panel?.classList.add('is-open');
    });
    this.exitBtn?.focus();
  }

  public close(): void {
    if (!this.panel || this.panel.hidden) {
      return;
    }
    this.panel.classList.remove('is-open', 'is-plaque');
    this.panel.hidden = true;
    this.lastFocusedElement?.focus();
    this.lastFocusedElement = null;
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.exitBtn?.removeEventListener('click', this.handleExitClickBound);
  }
}
