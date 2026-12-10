import type { ArtifactSpec, EpochSpec } from '../data/epochs';

export interface HudElements {
  epochEyebrow: HTMLElement | null;
  fpsReadout: HTMLElement | null;
  scrollReadout: HTMLElement | null;
  audioToggle: HTMLButtonElement | null;
  scrollContainer: HTMLElement | null;
  artifactPanel: HTMLElement | null;
  artifactPeriod: HTMLElement | null;
  artifactName: HTMLElement | null;
  artifactMaterial: HTMLElement | null;
  artifactInscription: HTMLElement | null;
  artifactDescription: HTMLElement | null;
  artifactExit: HTMLButtonElement | null;
}

export function queryHudElements(): HudElements {
  const exitBtn = document.getElementById('artifact-exit');
  const audioBtn = document.getElementById('audio-toggle');
  return {
    epochEyebrow: document.getElementById('epoch-eyebrow'),
    fpsReadout: document.getElementById('fps-readout'),
    scrollReadout: document.getElementById('scroll-readout'),
    audioToggle: audioBtn instanceof HTMLButtonElement ? audioBtn : null,
    scrollContainer: document.getElementById('scroll-container'),
    artifactPanel: document.getElementById('artifact-panel'),
    artifactPeriod: document.getElementById('artifact-period'),
    artifactName: document.getElementById('artifact-name'),
    artifactMaterial: document.getElementById('artifact-material'),
    artifactInscription: document.getElementById('artifact-inscription'),
    artifactDescription: document.getElementById('artifact-description'),
    artifactExit: exitBtn instanceof HTMLButtonElement ? exitBtn : null,
  };
}

export function renderEpochChapters(
  container: HTMLElement,
  epochs: readonly EpochSpec[],
  onInspectRequest: (artifactId: string) => void
): HTMLElement[] {
  container.replaceChildren();
  const sections: HTMLElement[] = [];

  for (const epoch of epochs) {
    const section = document.createElement('section');
    section.className = 'chapter';
    section.dataset['epoch'] = epoch.id;

    const inner = document.createElement('div');
    inner.className = 'chapter-inner';

    const indexEl = document.createElement('p');
    indexEl.className = 'chapter-index';
    indexEl.textContent = `EPOCH ${epoch.numeral} // ${epoch.era}`;

    const heading = document.createElement('h2');
    heading.className = 'chapter-heading';
    heading.textContent = epoch.title;

    const subtitle = document.createElement('p');
    subtitle.className = 'chapter-subtitle';
    subtitle.textContent = epoch.subtitle;

    const copy = document.createElement('p');
    copy.className = 'chapter-copy';
    copy.textContent = epoch.description;

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.className = 'chapter-inspect-hint';
    inspectBtn.textContent = `INSPECT: ${epoch.artifact.name.toUpperCase()}`;
    inspectBtn.addEventListener('click', () => {
      onInspectRequest(epoch.artifact.id);
    });

    inner.append(indexEl, heading, subtitle, copy, inspectBtn);
    section.appendChild(inner);
    container.appendChild(section);
    sections.push(section);
  }

  return sections;
}

export function showArtifactPanel(hud: HudElements, artifact: ArtifactSpec): void {
  if (!hud.artifactPanel) {
    return;
  }
  if (hud.artifactPeriod) {
    hud.artifactPeriod.textContent = artifact.period;
  }
  if (hud.artifactName) {
    hud.artifactName.textContent = artifact.name;
  }
  if (hud.artifactMaterial) {
    hud.artifactMaterial.textContent = `MATERIAL // ${artifact.material}`;
  }
  if (hud.artifactInscription) {
    hud.artifactInscription.textContent = `INSCRIPTION // ${artifact.inscription}`;
  }
  if (hud.artifactDescription) {
    hud.artifactDescription.textContent = artifact.description;
  }
  hud.artifactPanel.hidden = false;
}

export function hideArtifactPanel(hud: HudElements): void {
  if (hud.artifactPanel) {
    hud.artifactPanel.hidden = true;
  }
}
