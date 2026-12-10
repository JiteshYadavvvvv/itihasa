import './styles/main.css';
import * as THREE from 'three';
import { SpatialAudioDirector, type AudioUnlockState } from './audio';
import { Engine, ScrollManager, SplineCamera } from './core';
import { EPOCHS, getEpochAtProgress } from './data';
import {
  hideArtifactPanel,
  queryHudElements,
  renderEpochChapters,
  showArtifactPanel,
} from './ui';
import { Chambers } from './world';

function bootstrap(): void {
  const canvas = document.getElementById('itihasa-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('ITIHASA: #itihasa-canvas element not found.');
  }

  const hud = queryHudElements();

  const engine = new Engine({
    canvas,
    maxDpr: 2,
    clearColor: 0x070709,
    onFpsUpdate: (fps) => {
      if (hud.fpsReadout) {
        hud.fpsReadout.textContent = String(fps);
      }
    },
  });

  const chambers = new Chambers(engine.scene);
  const splineCamera = new SplineCamera({
    camera: engine.camera,
  });

  const syncAudioButton = (state: AudioUnlockState): void => {
    if (!hud.audioToggle) {
      return;
    }
    const labels: Record<AudioUnlockState, string> = {
      locked: 'AUDIO // UNLOCK',
      unlocked: 'AUDIO // ON',
      muted: 'AUDIO // MUTED',
      disposed: 'AUDIO // OFF',
    };
    hud.audioToggle.textContent = labels[state];
    hud.audioToggle.setAttribute('aria-pressed', String(state === 'unlocked'));
  };

  const audio = new SpatialAudioDirector({
    masterVolume: 0.55,
    autoUnlockOnGesture: true,
    onStateChange: syncAudioButton,
  });

  const handleAudioToggle = (): void => {
    void audio.toggle();
  };
  hud.audioToggle?.addEventListener('click', handleAudioToggle);

  const scrollManager = new ScrollManager({
    onScroll: ({ progress }) => {
      splineCamera.setProgress(progress);

      if (hud.scrollReadout) {
        hud.scrollReadout.textContent = progress.toFixed(2);
      }
      if (hud.epochEyebrow) {
        const activeEpoch = getEpochAtProgress(progress);
        hud.epochEyebrow.textContent = `EPOCH ${activeEpoch.numeral} // ${activeEpoch.era}`;
      }
    },
  });

  const beginInspection = (artifactId: string): void => {
    const handle = chambers.getArtifactHandle(artifactId);
    if (!handle) {
      return;
    }
    const worldPos = handle.getWorldPosition();
    splineCamera.inspectArtifact(handle.spec, worldPos);
    chambers.setActiveArtifact(handle.spec.id);
    scrollManager.stop();
    showArtifactPanel(hud, handle.spec);
  };

  const endInspection = (): void => {
    if (!splineCamera.isInspecting) {
      return;
    }
    splineCamera.exitInspection();
    chambers.setActiveArtifact(null);
    scrollManager.start();
    hideArtifactPanel(hud);
  };

  if (hud.scrollContainer) {
    const sections = renderEpochChapters(
      hud.scrollContainer,
      EPOCHS,
      beginInspection
    );
    scrollManager.refresh();

    for (const section of sections) {
      scrollManager.createScrollTrigger({
        trigger: section,
        start: 'top 70%',
        end: 'bottom 30%',
        toggleClass: 'is-active',
      });
    }
  }

  hud.artifactExit?.addEventListener('click', endInspection);

  const ndc = new THREE.Vector2();
  let lastHoveredId: string | null = null;

  const updatePointerNdc = (event: PointerEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (event.clientX / w) * 2 - 1;
    ndc.y = -((event.clientY / h) * 2 - 1);
  };

  const handlePointerMove = (event: PointerEvent): void => {
    updatePointerNdc(event);
    const hit = chambers.raycastArtifact(ndc, engine.camera);
    const hoveredId = hit ? hit.spec.id : null;
    chambers.setHoveredArtifact(hoveredId);
    canvas.style.cursor = hit ? 'pointer' : 'default';

    if (hit && hoveredId !== lastHoveredId) {
      const epochIndex = EPOCHS.indexOf(hit.epoch);
      audio.triggerArtifactBell(hit.getWorldPosition(), Math.max(epochIndex, 0));
    }
    lastHoveredId = hoveredId;
  };

  const handleCanvasClick = (event: MouseEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (event.clientX / w) * 2 - 1;
    ndc.y = -((event.clientY / h) * 2 - 1);

    const hit = chambers.raycastArtifact(ndc, engine.camera);
    if (hit) {
      beginInspection(hit.spec.id);
    } else if (splineCamera.isInspecting) {
      endInspection();
    }
  };

  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      endInspection();
    }
  };

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  canvas.addEventListener('click', handleCanvasClick);
  window.addEventListener('keydown', handleKeyDown);

  engine.onFrame((delta, elapsed) => {
    splineCamera.update(delta);
    chambers.update(
      delta,
      elapsed,
      scrollManager.velocity,
      engine.camera.position.z
    );
    audio.update(engine.camera, scrollManager.velocity);
  });

  engine.start();

  window.addEventListener(
    'beforeunload',
    () => {
      window.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleCanvasClick);
      window.removeEventListener('keydown', handleKeyDown);
      hud.artifactExit?.removeEventListener('click', endInspection);
      hud.audioToggle?.removeEventListener('click', handleAudioToggle);
      audio.dispose();
      chambers.dispose();
      splineCamera.dispose();
      scrollManager.dispose();
      engine.dispose();
    },
    { once: true }
  );
}

bootstrap();
