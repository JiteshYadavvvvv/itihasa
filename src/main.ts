import './styles/main.css';
import * as THREE from 'three';
import { SpatialAudioDirector } from './audio';
import {
  Accessibility,
  DebugGUI,
  Engine,
  ScrollManager,
  SplineCamera,
} from './core';
import { EPOCHS, type EpochId } from './data';
import {
  ArtifactDrawer,
  CustomCursor,
  EditorialOverlay,
  Preloader,
  TimelineHUD,
} from './ui';
import { Chambers } from './world';

function bootstrap(): void {
  const canvas = document.getElementById('itihasa-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('ITIHASA: #itihasa-canvas element not found.');
  }

  const scrollContainer = document.getElementById('scroll-container');
  if (!scrollContainer) {
    throw new Error('ITIHASA: #scroll-container element not found.');
  }

  const accessibility = new Accessibility();
  const customCursor = new CustomCursor();

  let timelineHud: TimelineHUD | null = null;
  let debugGui: DebugGUI | null = null;

  const engine = new Engine({
    canvas,
    maxDpr: 2,
    clearColor: 0xf5f1e8,
  });

  const chambers = new Chambers(engine.scene, engine.dpr);
  const splineCamera = new SplineCamera({
    camera: engine.camera,
  });

  const audio = new SpatialAudioDirector({
    masterVolume: 0.55,
    autoUnlockOnGesture: false,
    onStateChange: (state) => {
      timelineHud?.syncAudioState(state);
    },
  });

  const scrollManager = new ScrollManager({
    onScroll: ({ progress, velocity }) => {
      splineCamera.setProgress(progress);
      timelineHud?.updateProgress(progress);
      editorialOverlay.syncProgress(progress);
      customCursor.notifyScroll(velocity);
    },
  });

  scrollManager.stop();

  const unsubscribeA11y = accessibility.onChange((reduced) => {
    splineCamera.setReducedMotion(reduced);
    scrollManager.setReducedMotion(reduced);
  });

  const artifactDrawer = new ArtifactDrawer({
    onClose: () => {
      endInspection();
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
    artifactDrawer.open(handle.spec, handle.epoch);
    editorialOverlay.announceInspection(handle.spec);
  };

  const endInspection = (): void => {
    if (!splineCamera.isInspecting) {
      return;
    }
    splineCamera.exitInspection();
    chambers.setActiveArtifact(null);
    scrollManager.start();
    artifactDrawer.close();
    editorialOverlay.announceInspection(null);
  };

  const editorialOverlay = new EditorialOverlay({
    container: scrollContainer,
    epochs: EPOCHS,
    onInspectRequest: beginInspection,
  });
  scrollManager.refresh();

  let preloader: Preloader | null = null;

  const jumpToEpoch = (epochId: EpochId): void => {
    if (!preloader?.entered) {
      return;
    }
    if (splineCamera.isInspecting) {
      endInspection();
    }
    const section = editorialOverlay.getSectionForEpoch(epochId);
    if (section) {
      scrollManager.scrollTo(section);
    }
  };

  timelineHud = new TimelineHUD({
    epochs: EPOCHS,
    onSelectEpoch: jumpToEpoch,
    onToggleAudio: () => {
      void audio.toggle();
    },
    onEscape: endInspection,
  });
  timelineHud.syncAudioState(audio.state);
  timelineHud.updateProgress(0);
  editorialOverlay.syncProgress(0);

  preloader = new Preloader({
    onEnter: (withSound) => {
      if (withSound) {
        audio.setMuted(false);
        void audio.unlock();
      } else {
        audio.setMuted(true);
      }
      scrollManager.start();
      scrollManager.refresh();
    },
  });

  if (DebugGUI.isEnabled()) {
    debugGui = new DebugGUI({
      engine,
      splineCamera,
      scrollManager,
      audio,
      accessibility,
      onJumpToEpoch: jumpToEpoch,
    });
  }

  const ndc = new THREE.Vector2();
  let lastHoveredId: string | null = null;

  const updatePointerNdc = (event: PointerEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (event.clientX / w) * 2 - 1;
    ndc.y = -((event.clientY / h) * 2 - 1);
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (!preloader?.entered) {
      return;
    }
    updatePointerNdc(event);
    const hit = chambers.raycastArtifact(ndc, engine.camera);
    const hoveredId = hit ? hit.spec.id : null;
    chambers.setHoveredArtifact(hoveredId);
    customCursor.setContext(hit ? 'INSPECT' : null);

    if (hit && hoveredId !== lastHoveredId) {
      const epochIndex = EPOCHS.indexOf(hit.epoch);
      audio.triggerArtifactBell(hit.getWorldPosition(), Math.max(epochIndex, 0));
    }
    lastHoveredId = hoveredId;
  };

  const handleCanvasClick = (event: MouseEvent): void => {
    if (!preloader?.entered) {
      return;
    }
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

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  canvas.addEventListener('click', handleCanvasClick);

  engine.onFrame((delta, elapsed) => {
    splineCamera.update(delta);
    chambers.update(
      delta,
      elapsed,
      scrollManager.velocity,
      engine.camera.position.z
    );
    audio.update(engine.camera, scrollManager.velocity);
    debugGui?.update(scrollManager.progress);
  });

  engine.start();

  window.addEventListener(
    'beforeunload',
    () => {
      window.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleCanvasClick);
      unsubscribeA11y();
      debugGui?.dispose();
      customCursor.dispose();
      preloader?.dispose();
      timelineHud?.dispose();
      artifactDrawer.dispose();
      editorialOverlay.dispose();
      accessibility.dispose();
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
