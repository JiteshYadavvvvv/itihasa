import type { AudioUnlockState } from '../audio/SpatialAudioDirector';
import { EPOCHS, getEpochAtProgress, type EpochId, type EpochSpec } from '../data/epochs';

export type ChapterKey = 'prologue' | 'gallery' | 'sacred-waters' | 'exhibition';

export interface TimelineHUDOptions {
  epochs?: readonly EpochSpec[];
  onSelectEpoch: (epochId: EpochId) => void;
  onSelectChapter: (chapter: ChapterKey) => void;
  onToggleAllWorks: () => void;
  onSkipPrologue: () => void;
  onToggleAudio: () => void;
  onEscape: () => void;
}

const EPOCH_YEAR_ANCHORS: readonly number[] = [-2600, 100, 1475, 1902, 1995];

function formatHistoricalYear(progress: number): string {
  if (progress >= 0.78) {
    return '2600 BCE — 2023 CE';
  }
  const galleryNorm = Math.min(Math.max((progress - 0.16) / 0.62, 0), 1);
  const segments = EPOCH_YEAR_ANCHORS.length - 1;
  const scaled = galleryNorm * segments;
  const index = Math.min(Math.floor(scaled), segments - 1);
  const localT = scaled - index;

  const y0 = EPOCH_YEAR_ANCHORS[index] ?? -2600;
  const y1 = EPOCH_YEAR_ANCHORS[index + 1] ?? 1995;
  const year = Math.round(y0 + (y1 - y0) * localT);

  if (year < 0) {
    return `${Math.abs(year)} BCE`;
  }
  return `${year} CE`;
}

export class TimelineHUD {
  private readonly epochs: readonly EpochSpec[];
  private readonly onSelectEpoch: (epochId: EpochId) => void;
  private readonly onSelectChapter: (chapter: ChapterKey) => void;
  private readonly onToggleAllWorks: () => void;
  private readonly onSkipPrologue: () => void;
  private readonly onToggleAudio: () => void;
  private readonly onEscape: () => void;

  private readonly eyebrowEl: HTMLElement | null;
  private readonly yearEl: HTMLElement | null;
  private readonly progressFillEl: HTMLElement | null;
  private readonly counterEl: HTMLElement | null;
  private readonly scrollCueEl: HTMLElement | null;
  private readonly audioBtn: HTMLButtonElement | null;
  private readonly audioLabelEl: HTMLElement | null;
  private readonly prevBtn: HTMLButtonElement | null;
  private readonly nextBtn: HTMLButtonElement | null;
  private readonly prologueNavBtn: HTMLButtonElement | null;
  private readonly galleryNavBtn: HTMLButtonElement | null;
  private readonly watersNavBtn: HTMLButtonElement | null;
  private readonly exhibitionNavBtn: HTMLButtonElement | null;
  private readonly allWorksNavBtn: HTMLButtonElement | null;
  private readonly skipPrologueBtn: HTMLButtonElement | null;
  private readonly numeralButtons = new Map<EpochId, HTMLButtonElement>();

  private activeEpochIndex = 0;
  private isDisposed = false;

  private readonly handleAudioClickBound: (event: Event) => void;
  private readonly handlePrevClickBound: (event: Event) => void;
  private readonly handleNextClickBound: (event: Event) => void;
  private readonly handlePrologueClickBound: (event: Event) => void;
  private readonly handleGalleryClickBound: (event: Event) => void;
  private readonly handleWatersClickBound: (event: Event) => void;
  private readonly handleExhibitionClickBound: (event: Event) => void;
  private readonly handleAllWorksClickBound: (event: Event) => void;
  private readonly handleSkipClickBound: (event: Event) => void;
  private readonly handleKeyDownBound: (event: KeyboardEvent) => void;

  constructor(options: TimelineHUDOptions) {
    this.epochs = options.epochs ?? EPOCHS;
    this.onSelectEpoch = options.onSelectEpoch;
    this.onSelectChapter = options.onSelectChapter;
    this.onToggleAllWorks = options.onToggleAllWorks;
    this.onSkipPrologue = options.onSkipPrologue;
    this.onToggleAudio = options.onToggleAudio;
    this.onEscape = options.onEscape;

    this.eyebrowEl = document.getElementById('epoch-eyebrow');
    this.yearEl = document.getElementById('year-readout');
    this.progressFillEl = document.getElementById('hud-progress-fill');
    this.counterEl = document.getElementById('era-counter');
    this.scrollCueEl = document.getElementById('scroll-cue');

    const audio = document.getElementById('audio-toggle');
    this.audioBtn = audio instanceof HTMLButtonElement ? audio : null;
    this.audioLabelEl = this.audioBtn?.querySelector<HTMLElement>('.eq-label') ?? null;

    const prev = document.getElementById('era-prev');
    this.prevBtn = prev instanceof HTMLButtonElement ? prev : null;

    const next = document.getElementById('era-next');
    this.nextBtn = next instanceof HTMLButtonElement ? next : null;

    const navPrologue = document.getElementById('nav-prologue');
    this.prologueNavBtn = navPrologue instanceof HTMLButtonElement ? navPrologue : null;

    const navGallery = document.getElementById('nav-gallery');
    this.galleryNavBtn = navGallery instanceof HTMLButtonElement ? navGallery : null;

    const navWaters = document.getElementById('nav-waters');
    this.watersNavBtn = navWaters instanceof HTMLButtonElement ? navWaters : null;

    const navExhibition = document.getElementById('nav-exhibition');
    this.exhibitionNavBtn = navExhibition instanceof HTMLButtonElement ? navExhibition : null;

    const navWorks = document.getElementById('nav-all-works');
    this.allWorksNavBtn = navWorks instanceof HTMLButtonElement ? navWorks : null;

    const skipBtn = document.getElementById('prologue-skip');
    this.skipPrologueBtn = skipBtn instanceof HTMLButtonElement ? skipBtn : null;

    this.buildRomanNumeralRail();

    this.handleAudioClickBound = (event: Event) => {
      event.stopPropagation();
      this.onToggleAudio();
    };
    this.handlePrevClickBound = (event: Event) => {
      event.stopPropagation();
      this.stepEra(-1);
    };
    this.handleNextClickBound = (event: Event) => {
      event.stopPropagation();
      this.stepEra(1);
    };
    this.handlePrologueClickBound = (event: Event) => {
      event.stopPropagation();
      this.onSelectChapter('prologue');
    };
    this.handleGalleryClickBound = (event: Event) => {
      event.stopPropagation();
      this.onSelectChapter('gallery');
    };
    this.handleWatersClickBound = (event: Event) => {
      event.stopPropagation();
      this.onSelectChapter('sacred-waters');
    };
    this.handleExhibitionClickBound = (event: Event) => {
      event.stopPropagation();
      this.onSelectChapter('exhibition');
    };
    this.handleAllWorksClickBound = (event: Event) => {
      event.stopPropagation();
      this.onToggleAllWorks();
    };
    this.handleSkipClickBound = (event: Event) => {
      event.stopPropagation();
      this.onSkipPrologue();
    };
    this.handleKeyDownBound = this.handleKeyDown.bind(this);

    this.audioBtn?.addEventListener('click', this.handleAudioClickBound);
    this.prevBtn?.addEventListener('click', this.handlePrevClickBound);
    this.nextBtn?.addEventListener('click', this.handleNextClickBound);
    this.prologueNavBtn?.addEventListener('click', this.handlePrologueClickBound);
    this.galleryNavBtn?.addEventListener('click', this.handleGalleryClickBound);
    this.watersNavBtn?.addEventListener('click', this.handleWatersClickBound);
    this.exhibitionNavBtn?.addEventListener('click', this.handleExhibitionClickBound);
    this.allWorksNavBtn?.addEventListener('click', this.handleAllWorksClickBound);
    this.skipPrologueBtn?.addEventListener('click', this.handleSkipClickBound);
    window.addEventListener('keydown', this.handleKeyDownBound);

    this.updateProgress(0);
  }

  public updateProgress(progress: number): void {
    const clamped = Math.min(Math.max(progress, 0), 1);
    const inPrologue = clamped < 0.18;
    const inSacredWaters = clamped >= 0.52 && clamped < 0.78;
    const inExhibition = clamped >= 0.78;

    const epoch = getEpochAtProgress(clamped);
    const idx = this.epochs.indexOf(epoch);
    if (idx !== -1) {
      this.activeEpochIndex = idx;
    }

    if (this.eyebrowEl) {
      if (inExhibition) {
        this.eyebrowEl.textContent = 'CHAPTER IV · THE LIVING ARCHIVE EXHIBITION';
      } else if (inSacredWaters && clamped < 0.66) {
        this.eyebrowEl.textContent = 'CHAPTER III · SACRED STEPWELL & CASCADE';
      } else {
        this.eyebrowEl.textContent = `EPOCH ${epoch.numeral} · ${epoch.title.toUpperCase()}`;
      }
    }
    if (this.yearEl) {
      this.yearEl.textContent = formatHistoricalYear(clamped);
    }
    if (this.progressFillEl) {
      this.progressFillEl.style.transform = `scaleX(${clamped})`;
    }
    if (this.scrollCueEl) {
      this.scrollCueEl.classList.toggle('is-hidden', inPrologue || clamped > 0.24);
    }
    if (this.counterEl) {
      this.counterEl.textContent = `${String(this.activeEpochIndex + 1).padStart(2, '0')} / ${String(this.epochs.length).padStart(2, '0')}`;
    }
    if (this.prevBtn) {
      this.prevBtn.disabled = this.activeEpochIndex <= 0;
    }
    if (this.nextBtn) {
      this.nextBtn.disabled = this.activeEpochIndex >= this.epochs.length - 1;
    }

    const activeChapter: ChapterKey = inPrologue
      ? 'prologue'
      : inSacredWaters
        ? 'sacred-waters'
        : inExhibition
          ? 'exhibition'
          : 'gallery';

    this.prologueNavBtn?.classList.toggle('is-active', activeChapter === 'prologue');
    this.galleryNavBtn?.classList.toggle('is-active', activeChapter === 'gallery');
    this.watersNavBtn?.classList.toggle('is-active', activeChapter === 'sacred-waters');
    this.exhibitionNavBtn?.classList.toggle('is-active', activeChapter === 'exhibition');

    const uiOverlay = document.getElementById('ui-overlay');
    uiOverlay?.classList.toggle('in-prologue', inPrologue);

    for (const [id, btn] of this.numeralButtons) {
      const isActive = !inPrologue && !inExhibition && id === epoch.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-current', isActive ? 'step' : 'false');
    }
  }

  public syncAudioState(state: AudioUnlockState): void {
    if (!this.audioBtn) {
      return;
    }
    const isOn = state === 'unlocked';
    this.audioBtn.classList.toggle('is-on', isOn);
    this.audioBtn.classList.toggle('is-off', !isOn);
    this.audioBtn.setAttribute('aria-pressed', String(isOn));

    if (this.audioLabelEl) {
      this.audioLabelEl.textContent = isOn ? 'Sound on' : 'Sound off';
    }
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.audioBtn?.removeEventListener('click', this.handleAudioClickBound);
    this.prevBtn?.removeEventListener('click', this.handlePrevClickBound);
    this.nextBtn?.removeEventListener('click', this.handleNextClickBound);
    this.prologueNavBtn?.removeEventListener('click', this.handlePrologueClickBound);
    this.galleryNavBtn?.removeEventListener('click', this.handleGalleryClickBound);
    this.watersNavBtn?.removeEventListener('click', this.handleWatersClickBound);
    this.exhibitionNavBtn?.removeEventListener('click', this.handleExhibitionClickBound);
    this.allWorksNavBtn?.removeEventListener('click', this.handleAllWorksClickBound);
    this.skipPrologueBtn?.removeEventListener('click', this.handleSkipClickBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.numeralButtons.clear();
  }

  private stepEra(delta: -1 | 1): void {
    const targetIdx = Math.min(
      Math.max(this.activeEpochIndex + delta, 0),
      this.epochs.length - 1
    );
    const targetEpoch = this.epochs[targetIdx];
    if (targetEpoch && targetIdx !== this.activeEpochIndex) {
      this.onSelectEpoch(targetEpoch.id);
    }
  }

  private buildRomanNumeralRail(): void {
    const rail = document.getElementById('timeline-rail');
    if (!rail) {
      return;
    }
    rail.replaceChildren();

    for (const epoch of this.epochs) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'timeline-numeral';
      btn.dataset['epoch'] = epoch.id;
      btn.dataset['cursor'] = 'SCROLL';
      btn.setAttribute(
        'aria-label',
        `Jump to Epoch ${epoch.numeral}: ${epoch.title} (${epoch.era})`
      );

      const numeral = document.createElement('span');
      numeral.className = 'timeline-numeral-roman';
      numeral.textContent = epoch.numeral;

      const label = document.createElement('span');
      label.className = 'timeline-numeral-era';
      label.textContent = epoch.era;

      btn.append(numeral, label);
      btn.addEventListener('click', (event: Event) => {
        event.stopPropagation();
        this.onSelectEpoch(epoch.id);
      });

      rail.appendChild(btn);
      this.numeralButtons.set(epoch.id, btn);
    }
  }

  private handleKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented) {
      return;
    }
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement
    ) {
      return;
    }

    if (event.key === 'Escape') {
      this.onEscape();
      return;
    }

    const panel = document.getElementById('all-works-panel');
    if (panel && !panel.hidden) {
      return;
    }

    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.stepEra(1);
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      this.stepEra(-1);
    }
  }
}
