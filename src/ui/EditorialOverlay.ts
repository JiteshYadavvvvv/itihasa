import { EPOCHS, getEpochAtProgress, type ArtifactSpec, type EpochId, type EpochSpec } from '../data/epochs';

export interface EditorialOverlayOptions {
  container: HTMLElement;
  epochs?: readonly EpochSpec[];
  onInspectRequest: (artifactId: string) => void;
}

/**
 * Synchronized semantic HTML accessibility mirror & editorial chapter overlay
 * with an aria-live polite region announcing epoch transitions and artifact inspection.
 */
export class EditorialOverlay {
  public readonly sections: HTMLElement[] = [];
  private readonly container: HTMLElement;
  private readonly epochs: readonly EpochSpec[];
  private readonly onInspectRequest: (artifactId: string) => void;
  private readonly liveRegion: HTMLElement;
  private lastAnnouncedEpochId: EpochId | null = null;

  constructor(options: EditorialOverlayOptions) {
    this.container = options.container;
    this.epochs = options.epochs ?? EPOCHS;
    this.onInspectRequest = options.onInspectRequest;

    this.liveRegion = this.ensureLiveRegion();
    this.render();
  }

  public syncProgress(progress: number): void {
    const active = getEpochAtProgress(progress);
    for (const section of this.sections) {
      const isMatch = section.dataset['epoch'] === active.id;
      section.classList.toggle('is-active', isMatch);
      section.setAttribute('aria-current', isMatch ? 'location' : 'false');
    }

    if (active.id !== this.lastAnnouncedEpochId) {
      this.lastAnnouncedEpochId = active.id;
      this.announce(
        `Entered Epoch ${active.numeral}: ${active.title}, ${active.era}. ${active.subtitle}.`
      );
    }
  }

  public announceInspection(artifact: ArtifactSpec | null): void {
    if (artifact) {
      this.announce(`Inspecting artifact: ${artifact.name}, ${artifact.period}.`);
    } else {
      this.announce('Returned to historical corridor.');
    }
  }

  public getSectionForEpoch(epochId: EpochId): HTMLElement | undefined {
    return this.sections.find((s) => s.dataset['epoch'] === epochId);
  }

  public dispose(): void {
    this.sections.length = 0;
    this.container.replaceChildren();
  }

  private announce(message: string): void {
    this.liveRegion.textContent = message;
  }

  private ensureLiveRegion(): HTMLElement {
    const existing = document.getElementById('sr-epoch-announcer');
    if (existing) {
      return existing;
    }
    const region = document.createElement('div');
    region.id = 'sr-epoch-announcer';
    region.className = 'sr-only';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'true');
    document.body.appendChild(region);
    return region;
  }

  private render(): void {
    this.container.replaceChildren();
    this.sections.length = 0;

    for (const epoch of this.epochs) {
      const section = document.createElement('section');
      section.className = 'chapter';
      section.id = `epoch-${epoch.id}`;
      section.dataset['epoch'] = epoch.id;
      section.setAttribute('aria-labelledby', `heading-${epoch.id}`);

      const article = document.createElement('article');
      article.className = 'chapter-inner';

      const indexEl = document.createElement('p');
      indexEl.className = 'chapter-index';
      indexEl.textContent = `EPOCH ${epoch.numeral} // ${epoch.era}`;

      const heading = document.createElement('h2');
      heading.className = 'chapter-heading';
      heading.id = `heading-${epoch.id}`;
      heading.textContent = epoch.title;

      const subtitle = document.createElement('p');
      subtitle.className = 'chapter-subtitle';
      subtitle.textContent = epoch.subtitle;

      const archEl = document.createElement('p');
      archEl.className = 'sr-only';
      archEl.textContent = `Architecture: ${epoch.architectureSummary}.`;

      const copy = document.createElement('p');
      copy.className = 'chapter-copy';
      copy.textContent = epoch.description;

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'chapter-inspect-hint';
      inspectBtn.textContent = `INSPECT: ${epoch.artifact.name.toUpperCase()}`;
      inspectBtn.setAttribute(
        'aria-label',
        `Inspect ${epoch.artifact.name} from ${epoch.title}`
      );
      inspectBtn.addEventListener('click', () => {
        this.onInspectRequest(epoch.artifact.id);
      });

      article.append(indexEl, heading, subtitle, archEl, copy, inspectBtn);
      section.appendChild(article);
      this.container.appendChild(section);
      this.sections.push(section);
    }
  }
}

