import { EPOCHS, type EpochId, type EpochSpec } from '../data/epochs';

export interface AllWorksOverlayOptions {
  epochs?: readonly EpochSpec[];
  onSelectEpoch: (epochId: EpochId) => void;
  onInspectArtifact: (artifactId: string) => void;
  onClose?: () => void;
}

export class AllWorksOverlay {
  private readonly panel: HTMLElement | null;
  private readonly gridEl: HTMLElement | null;
  private readonly closeBtn: HTMLButtonElement | null;
  private readonly epochs: readonly EpochSpec[];
  private readonly onSelectEpoch: (epochId: EpochId) => void;
  private readonly onInspectArtifact: (artifactId: string) => void;
  private readonly onClose: (() => void) | undefined;

  private isDisposed = false;
  private readonly handleCloseBound: (event: Event) => void;

  constructor(options: AllWorksOverlayOptions) {
    this.epochs = options.epochs ?? EPOCHS;
    this.onSelectEpoch = options.onSelectEpoch;
    this.onInspectArtifact = options.onInspectArtifact;
    this.onClose = options.onClose;

    this.panel = document.getElementById('all-works-panel');
    this.gridEl = document.getElementById('all-works-grid');
    const close = document.getElementById('all-works-close');
    this.closeBtn = close instanceof HTMLButtonElement ? close : null;

    this.handleCloseBound = (event: Event) => {
      event.stopPropagation();
      this.close();
      this.onClose?.();
    };
    this.closeBtn?.addEventListener('click', this.handleCloseBound);

    this.renderGrid();
  }

  public get isOpen(): boolean {
    return this.panel ? !this.panel.hidden : false;
  }

  public open(): void {
    if (!this.panel) {
      return;
    }
    this.panel.hidden = false;
    window.requestAnimationFrame(() => {
      this.panel?.classList.add('is-open');
    });
    this.closeBtn?.focus();
  }

  public close(): void {
    if (!this.panel || this.panel.hidden) {
      return;
    }
    this.panel.classList.remove('is-open');
    this.panel.hidden = true;
  }

  public toggle(): void {
    if (this.isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.closeBtn?.removeEventListener('click', this.handleCloseBound);
    this.gridEl?.replaceChildren();
  }

  private renderGrid(): void {
    if (!this.gridEl) {
      return;
    }
    this.gridEl.replaceChildren();

    for (const epoch of this.epochs) {
      const item = document.createElement('div');
      item.className = 'works-row';

      const meta = document.createElement('div');
      meta.className = 'works-meta';

      const numeral = document.createElement('span');
      numeral.className = 'works-numeral';
      numeral.textContent = `${epoch.numeral} · ${epoch.era}`;

      const title = document.createElement('h3');
      title.className = 'works-title';
      title.textContent = epoch.artifact.name;

      const epochName = document.createElement('p');
      epochName.className = 'works-epoch';
      epochName.textContent = `${epoch.title} — ${epoch.artifact.material}`;

      meta.append(numeral, title, epochName);

      const actions = document.createElement('div');
      actions.className = 'works-actions';

      const visitBtn = document.createElement('button');
      visitBtn.type = 'button';
      visitBtn.className = 'works-btn';
      visitBtn.dataset['cursor'] = 'SCROLL';
      visitBtn.textContent = 'Visit Era';
      visitBtn.addEventListener('click', (event: Event) => {
        event.stopPropagation();
        this.close();
        this.onSelectEpoch(epoch.id);
      });

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'works-btn works-btn-accent';
      inspectBtn.dataset['cursor'] = 'INSPECT';
      inspectBtn.textContent = 'Inspect';
      inspectBtn.addEventListener('click', (event: Event) => {
        event.stopPropagation();
        this.close();
        this.onInspectArtifact(epoch.artifact.id);
      });

      actions.append(visitBtn, inspectBtn);
      item.append(meta, actions);
      this.gridEl.appendChild(item);
    }
  }
}

