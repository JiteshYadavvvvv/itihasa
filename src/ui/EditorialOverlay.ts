import gsap from 'gsap';
import {
  EPOCHS,
  getEpochAtProgress,
  type ArtifactSpec,
  type EpochId,
  type EpochSpec,
} from '../data/epochs';

export interface EditorialOverlayOptions {
  container: HTMLElement;
  epochs?: readonly EpochSpec[];
  onInspectRequest: (artifactId: string) => void;
}

interface MonumentalStatement {
  center: number;
  halfWidth: number;
  text: string;
}

const STATEMENTS: readonly MonumentalStatement[] = [
  { center: 0.22, halfWidth: 0.045, text: 'STONE, NOT SILENCE.' },
  { center: 0.34, halfWidth: 0.045, text: 'LAMPS OF THE GOLDEN AGE.' },
  { center: 0.45, halfWidth: 0.045, text: 'GEOMETRY OF LIGHT.' },
  { center: 0.56, halfWidth: 0.045, text: 'THREAD OF DEFIANCE.' },
  { center: 0.81, halfWidth: 0.045, text: 'DAWN OF THE REPUBLIC.' },
];

const PROLOGUE_LINES: readonly string[] = [
  'Before paper or ink, memory was laid in kiln-fired brick and river silt.',
  'Across five millennia, stone colonnades caught the shifting Indian sun—',
  'measuring stars in bronze, filtering afternoon light through carved jaali,',
  'and carrying quiet waters down the long corridor of time.',
];

export class EditorialOverlay {
  public readonly sections: HTMLElement[] = [];
  private readonly articles = new Map<EpochId, HTMLElement>();
  private readonly container: HTMLElement;
  private readonly epochs: readonly EpochSpec[];
  private readonly onInspectRequest: (artifactId: string) => void;
  private readonly liveRegion: HTMLElement;

  private readonly prologueOverlayEl: HTMLElement | null;
  private readonly prologueLineEls: HTMLElement[];
  private readonly monumentalStageEl: HTMLElement | null;
  private readonly monumentalPrimaryEl: HTMLElement | null;
  private readonly monumentalMirrorEl: HTMLElement | null;
  private prologueSectionEl: HTMLElement | null = null;

  private lastAnnouncedEpochId: EpochId | null = null;
  private lastStatementText = '';
  private reducedMotion = false;

  constructor(options: EditorialOverlayOptions) {
    this.container = options.container;
    this.epochs = options.epochs ?? EPOCHS;
    this.onInspectRequest = options.onInspectRequest;

    this.prologueOverlayEl = document.getElementById('prologue-overlay');
    this.prologueLineEls = Array.from(
      document.querySelectorAll<HTMLElement>('.prologue-line')
    );
    this.monumentalStageEl = document.getElementById('monumental-stage');
    this.monumentalPrimaryEl = document.getElementById('monumental-primary');
    this.monumentalMirrorEl = document.getElementById('monumental-mirror');

    this.liveRegion = this.ensureLiveRegion();
    this.populatePrologueLines();
    this.render();
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
  }

  public syncProgress(progress: number): void {
    const clamped = Math.min(Math.max(progress, 0), 1);
    const inPrologue = clamped < 0.165;
    const inExhibitionEnd = clamped >= 0.905;

    if (this.prologueOverlayEl) {
      this.prologueOverlayEl.classList.toggle('is-active', inPrologue);
      this.prologueOverlayEl.setAttribute('aria-hidden', String(!inPrologue));
    }

    const uiOverlay = document.getElementById('ui-overlay');
    uiOverlay?.classList.toggle('in-epilogue', inExhibitionEnd);

    const prologueNorm = Math.min(Math.max(clamped / 0.14, 0), 1);
    const count = this.prologueLineEls.length;
    this.prologueLineEls.forEach((lineEl, idx) => {
      const threshold = idx / Math.max(count, 1);
      const lit = prologueNorm >= threshold * 0.85;
      lineEl.classList.toggle('is-lit', lit);
    });

    this.syncMonumentalStatement(clamped, inExhibitionEnd);

    const active = getEpochAtProgress(clamped);
    const isTransition = active.id !== this.lastAnnouncedEpochId;
    const inStepwellMeditation = clamped >= 0.54 && clamped < 0.66;

    for (const section of this.sections) {
      const epochId = section.dataset['epoch'] as EpochId | undefined;
      const isMatch =
        !inPrologue &&
        !inExhibitionEnd &&
        !inStepwellMeditation &&
        clamped < 0.78 &&
        epochId === active.id;

      section.classList.toggle('is-active', isMatch);
      section.setAttribute('aria-current', isMatch ? 'location' : 'false');

      if (epochId) {
        const article = this.articles.get(epochId);
        if (article) {
          gsap.to(article, {
            opacity: isMatch ? 1 : 0,
            y: isMatch ? 0 : 12,
            duration: this.reducedMotion ? 0 : 0.6,
            ease: 'power3.out',
            overwrite: 'auto',
          });
        }
      }
    }

    if (isTransition && !inPrologue && !inExhibitionEnd) {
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
      this.announce('Returned to gallery corridor.');
    }
  }

  public getSectionForEpoch(epochId: EpochId): HTMLElement | undefined {
    return this.sections.find((s) => s.dataset['epoch'] === epochId);
  }

  public getPrologueSection(): HTMLElement | null {
    return this.prologueSectionEl;
  }

  public dispose(): void {
    for (const article of this.articles.values()) {
      gsap.killTweensOf(article);
    }
    this.articles.clear();
    this.sections.length = 0;
    this.container.replaceChildren();
  }

  private populatePrologueLines(): void {
    this.prologueLineEls.forEach((el, idx) => {
      const text = PROLOGUE_LINES[idx];
      if (text) {
        el.textContent = text;
      }
    });
  }

  private syncMonumentalStatement(progress: number, suppressed: boolean): void {
    if (!this.monumentalStageEl || !this.monumentalPrimaryEl || !this.monumentalMirrorEl) {
      return;
    }
    if (suppressed) {
      this.monumentalStageEl.style.opacity = '0';
      return;
    }

    let best: MonumentalStatement | null = null;
    let bestWeight = 0;

    for (const stmt of STATEMENTS) {
      const dist = Math.abs(progress - stmt.center);
      if (dist < stmt.halfWidth) {
        const norm = 1 - dist / stmt.halfWidth;
        const weight = norm * norm * (3 - 2 * norm);
        if (weight > bestWeight) {
          bestWeight = weight;
          best = stmt;
        }
      }
    }

    if (best && bestWeight > 0.02) {
      if (this.lastStatementText !== best.text) {
        this.lastStatementText = best.text;
        this.monumentalPrimaryEl.textContent = best.text;
        this.monumentalMirrorEl.textContent = best.text;
      }
      this.monumentalStageEl.style.opacity = String(bestWeight);
      const scale = 0.96 + bestWeight * 0.04;
      this.monumentalStageEl.style.transform = `translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    } else {
      this.monumentalStageEl.style.opacity = '0';
    }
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
    this.articles.clear();

    const prologueSpacer = document.createElement('section');
    prologueSpacer.id = 'prologue-section';
    prologueSpacer.className = 'prologue-spacer';
    prologueSpacer.setAttribute('aria-label', 'Narrative Prologue');
    this.container.appendChild(prologueSpacer);
    this.prologueSectionEl = prologueSpacer;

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
      indexEl.textContent = `EPOCH ${epoch.numeral} · ${epoch.era}`;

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
      inspectBtn.dataset['cursor'] = 'OPEN';
      inspectBtn.textContent = 'View Plates in Archive →';
      inspectBtn.setAttribute(
        'aria-label',
        `Open archival plates from ${epoch.title}`
      );
      inspectBtn.addEventListener('click', (event: Event) => {
        event.stopPropagation();
        this.onInspectRequest(epoch.id);
      });

      article.append(indexEl, heading, subtitle, archEl, copy, inspectBtn);
      section.appendChild(article);
      this.container.appendChild(section);
      this.sections.push(section);
      this.articles.set(epoch.id, article);
    }

    const watersSpacer = document.createElement('section');
    watersSpacer.id = 'sacred-waters-spacer';
    watersSpacer.className = 'waters-spacer';
    watersSpacer.setAttribute('aria-label', 'Sacred Waters & Stepwell Cascade');
    this.container.appendChild(watersSpacer);

    const exhibitionSpacer = document.createElement('section');
    exhibitionSpacer.id = 'exhibition-spacer';
    exhibitionSpacer.className = 'epilogue-spacer';
    exhibitionSpacer.setAttribute('aria-label', 'Living Archive Exhibition');
    this.container.appendChild(exhibitionSpacer);
  }
}
