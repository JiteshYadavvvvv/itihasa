import type { ArtifactSpec, EpochSpec } from '../data/epochs';

export interface ArtifactDrawerOptions {
  onClose: () => void;
}

/**
 * Architectural slide-in drawer displaying detailed historical provenance,
 * materiality, and inscriptions when inspecting a hero artifact.
 */
export class ArtifactDrawer {
  private readonly panel: HTMLElement | null;
  private readonly epochBadgeEl: HTMLElement | null;
  private readonly periodEl: HTMLElement | null;
  private readonly nameEl: HTMLElement | null;
  private readonly materialEl: HTMLElement | null;
  private readonly inscriptionEl: HTMLElement | null;
  private readonly descriptionEl: HTMLElement | null;
  private readonly exitBtn: HTMLButtonElement | null;
  private readonly onClose: () => void;

  private lastFocusedElement: HTMLElement | null = null;
  private isDisposed = false;
  private readonly handleExitClickBound: () => void;

  constructor(options: ArtifactDrawerOptions) {
    this.onClose = options.onClose;
    this.panel = document.getElementById('artifact-panel');
    this.epochBadgeEl = document.getElementById('artifact-epoch');
    this.periodEl = document.getElementById('artifact-period');
    this.nameEl = document.getElementById('artifact-name');
    this.materialEl = document.getElementById('artifact-material');
    this.inscriptionEl = document.getElementById('artifact-inscription');
    this.descriptionEl = document.getElementById('artifact-description');

    const exit = document.getElementById('artifact-exit');
    this.exitBtn = exit instanceof HTMLButtonElement ? exit : null;

    this.handleExitClickBound = () => this.onClose();
    this.exitBtn?.addEventListener('click', this.handleExitClickBound);
  }

  public get isOpen(): boolean {
    return this.panel ? !this.panel.hidden : false;
  }

  public open(artifact: ArtifactSpec, epoch?: EpochSpec): void {
    if (!this.panel) {
      return;
    }

    if (document.activeElement instanceof HTMLElement) {
      this.lastFocusedElement = document.activeElement;
    }

    if (this.epochBadgeEl) {
      this.epochBadgeEl.textContent = epoch
        ? `EPOCH ${epoch.numeral} // ${epoch.title.toUpperCase()}`
        : '';
    }
    if (this.periodEl) {
      this.periodEl.textContent = artifact.period;
    }
    if (this.nameEl) {
      this.nameEl.textContent = artifact.name;
    }
    if (this.materialEl) {
      this.materialEl.textContent = `MATERIAL // ${artifact.material}`;
    }
    if (this.inscriptionEl) {
      this.inscriptionEl.textContent = `INSCRIPTION // ${artifact.inscription}`;
    }
    if (this.descriptionEl) {
      this.descriptionEl.textContent = artifact.description;
    }

    this.panel.hidden = false;
    this.panel.classList.add('is-open');
    this.exitBtn?.focus();
  }

  public close(): void {
    if (!this.panel || this.panel.hidden) {
      return;
    }
    this.panel.classList.remove('is-open');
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

