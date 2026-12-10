import type { AudioUnlockState } from '../audio/SpatialAudioDirector';
import { EPOCHS, getEpochAtProgress, type EpochId, type EpochSpec } from '../data/epochs';

export interface TimelineHUDOptions {
  epochs?: readonly EpochSpec[];
  onSelectEpoch: (epochId: EpochId) => void;
  onToggleAudio: () => void;
  onEscape: () => void;
}

const EPOCH_YEAR_ANCHORS: readonly number[] = [-2600, 100, 1475, 1902, 1995];

function formatHistoricalYear(progress: number): string {
  const clamped = Math.min(Math.max(progress, 0), 1);
  const segments = EPOCH_YEAR_ANCHORS.length - 1;
  const scaled = clamped * segments;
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

/**
 * Persistent spatial HUD displaying Roman numerals (I–V), live BCE/CE year readout,
 * audio toggle state, FPS/scroll telemetry, and ArrowUp/ArrowDown/Escape keyboard navigation.
 */
export class TimelineHUD {
  private readonly epochs: readonly EpochSpec[];
  private readonly onSelectEpoch: (epochId: EpochId) => void;
  private readonly onToggleAudio: () => void;
  private readonly onEscape: () => void;

  private readonly eyebrowEl: HTMLElement | null;
  private readonly yearEl: HTMLElement | null;
  private readonly fpsEl: HTMLElement | null;
  private readonly scrollEl: HTMLElement | null;
  private readonly audioBtn: HTMLButtonElement | null;
  private readonly numeralButtons = new Map<EpochId, HTMLButtonElement>();

  private activeEpochIndex = 0;
  private isDisposed = false;

  private readonly handleAudioClickBound: () => void;
  private readonly handleKeyDownBound: (event: KeyboardEvent) => void;

  constructor(options: TimelineHUDOptions) {
    this.epochs = options.epochs ?? EPOCHS;
    this.onSelectEpoch = options.onSelectEpoch;
    this.onToggleAudio = options.onToggleAudio;
    this.onEscape = options.onEscape;

    this.eyebrowEl = document.getElementById('epoch-eyebrow');
    this.yearEl = document.getElementById('year-readout');
    this.fpsEl = document.getElementById('fps-readout');
    this.scrollEl = document.getElementById('scroll-readout');

    const audio = document.getElementById('audio-toggle');
    this.audioBtn = audio instanceof HTMLButtonElement ? audio : null;

    this.buildRomanNumeralRail();

    this.handleAudioClickBound = () => this.onToggleAudio();
    this.handleKeyDownBound = this.handleKeyDown.bind(this);

    this.audioBtn?.addEventListener('click', this.handleAudioClickBound);
    window.addEventListener('keydown', this.handleKeyDownBound);

    this.updateProgress(0);
  }

  public updateFps(fps: number): void {
    if (this.fpsEl) {
      this.fpsEl.textContent = String(fps);
    }
  }

  public updateProgress(progress: number): void {
    const epoch = getEpochAtProgress(progress);
    const idx = this.epochs.indexOf(epoch);
    if (idx !== -1) {
      this.activeEpochIndex = idx;
    }

    if (this.scrollEl) {
      this.scrollEl.textContent = progress.toFixed(2);
    }
    if (this.eyebrowEl) {
      this.eyebrowEl.textContent = `EPOCH ${epoch.numeral} // ${epoch.era}`;
    }
    if (this.yearEl) {
      this.yearEl.textContent = formatHistoricalYear(progress);
    }

    for (const [id, btn] of this.numeralButtons) {
      const isActive = id === epoch.id;
      btn.classList.toggle('is-active', isActive);
      btn.setAttribute('aria-current', isActive ? 'step' : 'false');
    }
  }

  public syncAudioState(state: AudioUnlockState): void {
    if (!this.audioBtn) {
      return;
    }
    const labels: Record<AudioUnlockState, string> = {
      locked: 'AUDIO // UNLOCK',
      unlocked: 'AUDIO // ON',
      muted: 'AUDIO // MUTED',
      disposed: 'AUDIO // OFF',
    };
    this.audioBtn.textContent = labels[state];
    this.audioBtn.setAttribute('aria-pressed', String(state === 'unlocked'));
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.audioBtn?.removeEventListener('click', this.handleAudioClickBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    this.numeralButtons.clear();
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
      btn.setAttribute('aria-label', `Jump to Epoch ${epoch.numeral}: ${epoch.title} (${epoch.era})`);

      const numeral = document.createElement('span');
      numeral.className = 'timeline-numeral-roman';
      numeral.textContent = epoch.numeral;

      const label = document.createElement('span');
      label.className = 'timeline-numeral-era';
      label.textContent = epoch.era;

      btn.append(numeral, label);
      btn.addEventListener('click', () => {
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

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIdx = Math.min(this.activeEpochIndex + 1, this.epochs.length - 1);
      const nextEpoch = this.epochs[nextIdx];
      if (nextEpoch) {
        this.onSelectEpoch(nextEpoch.id);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIdx = Math.max(this.activeEpochIndex - 1, 0);
      const prevEpoch = this.epochs[prevIdx];
      if (prevEpoch) {
        this.onSelectEpoch(prevEpoch.id);
      }
    }
  }
}

