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
  AllWorksOverlay,
  ArtifactDrawer,
  CustomCursor,
  EditorialOverlay,
  Preloader,
  TimelineHUD,
} from './ui';
import { Chambers } from './world';

function bootstrap(): void {
  const canvas = document.getElementById('itihasa-canvas');
  const scrollContainer = document.getElementById('scroll-container');
  const uiOverlay = document.getElementById('ui-overlay');

  if (!scrollContainer) {
    throw new Error('ITIHASA: #scroll-container element not found.');
  }

  const accessibility = new Accessibility();

  let customCursor: CustomCursor | null = null;
  try {
    customCursor = new CustomCursor();
  } catch {
    customCursor = null;
  }

  let engine: Engine | null = null;
  let chambers: Chambers | null = null;
  let splineCamera: SplineCamera | null = null;
  let audio: SpatialAudioDirector | null = null;
  let scrollManager: ScrollManager | null = null;
  let timelineHud: TimelineHUD | null = null;
  let debugGui: DebugGUI | null = null;
  let preloader: Preloader | null = null;

  const beginInspection = (artifactId: string): void => {
    const handle = chambers?.getArtifactHandle(artifactId);
    const epoch = handle?.epoch ?? EPOCHS.find((e) => e.artifact.id === artifactId);
    const spec = handle?.spec ?? epoch?.artifact;
    if (!spec) {
      return;
    }

    allWorksOverlay.close();

    if (handle && splineCamera) {
      const worldPos = handle.getWorldPosition();
      splineCamera.inspectArtifact(spec, worldPos);
    }
    chambers?.setActiveArtifact(spec.id);
    scrollManager?.stop();
    uiOverlay?.classList.add('is-inspecting');
    artifactDrawer.open(spec, epoch);
    editorialOverlay.announceInspection(spec);
  };

  const endInspection = (): void => {
    if (allWorksOverlay.isOpen) {
      allWorksOverlay.close();
      return;
    }
    const isInspecting = (splineCamera?.isInspecting ?? false) || artifactDrawer.isOpen;
    if (!isInspecting) {
      return;
    }
    splineCamera?.exitInspection();
    chambers?.setActiveArtifact(null);
    scrollManager?.start();
    uiOverlay?.classList.remove('is-inspecting');
    artifactDrawer.close();
    editorialOverlay.announceInspection(null);
  };

  const artifactDrawer = new ArtifactDrawer({
    onClose: endInspection,
  });

  const editorialOverlay = new EditorialOverlay({
    container: scrollContainer,
    epochs: EPOCHS,
    onInspectRequest: beginInspection,
  });

  const jumpToEpoch = (epochId: EpochId): void => {
    if (!preloader?.entered) {
      return;
    }
    if ((splineCamera?.isInspecting ?? false) || artifactDrawer.isOpen) {
      endInspection();
    }
    allWorksOverlay.close();
    const section = editorialOverlay.getSectionForEpoch(epochId);
    if (!section) {
      return;
    }
    if (scrollManager) {
      scrollManager.scrollTo(section);
    } else {
      section.scrollIntoView({
        behavior: accessibility.reducedMotion ? 'auto' : 'smooth',
      });
    }
  };

  const allWorksOverlay = new AllWorksOverlay({
    epochs: EPOCHS,
    onSelectEpoch: jumpToEpoch,
    onInspectArtifact: beginInspection,
  });

  timelineHud = new TimelineHUD({
    epochs: EPOCHS,
    onSelectEpoch: jumpToEpoch,
    onSelectGallery: () => {
      if (!preloader?.entered) {
        return;
      }
      if ((splineCamera?.isInspecting ?? false) || artifactDrawer.isOpen) {
        endInspection();
      }
      allWorksOverlay.close();
      const firstSection = editorialOverlay.getSectionForEpoch('indus-valley');
      if (firstSection && scrollManager) {
        scrollManager.scrollTo(firstSection);
      } else {
        firstSection?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    onSelectSacredWaters: () => {
      jumpToEpoch('indus-valley');
    },
    onToggleAllWorks: () => {
      if (!preloader?.entered) {
        return;
      }
      allWorksOverlay.toggle();
    },
    onSkipPrologue: () => {
      jumpToEpoch('indus-valley');
    },
    onToggleAudio: () => {
      if (audio) {
        void audio.toggle().catch(() => {});
      }
    },
    onEscape: endInspection,
  });

  try {
    audio = new SpatialAudioDirector({
      masterVolume: 0.55,
      autoUnlockOnGesture: false,
      onStateChange: (state) => {
        timelineHud?.syncAudioState(state);
      },
    });
    timelineHud.syncAudioState(audio.state);
  } catch {
    audio = null;
  }

  try {
    if (canvas instanceof HTMLCanvasElement) {
      engine = new Engine({
        canvas,
        maxDpr: 2,
        clearColor: 0x221c15,
      });
      chambers = new Chambers(engine.scene, engine.dpr);
      const waterSurface = chambers.getWaterSurface();
      if (waterSurface) {
        engine.registerWaterSurface(
          waterSurface.mesh,
          waterSurface.material,
          waterSurface.height
        );
      }
      splineCamera = new SplineCamera({
        camera: engine.camera,
      });
    }
  } catch {
    engine?.dispose();
    engine = null;
    chambers = null;
    splineCamera = null;
  }

  try {
    scrollManager = new ScrollManager({
      onScroll: ({ progress, velocity }) => {
        splineCamera?.setProgress(progress);
        timelineHud?.updateProgress(progress);
        editorialOverlay.syncProgress(progress);
        customCursor?.notifyScroll(velocity);
      },
    });
    scrollManager.stop();
    scrollManager.refresh();
  } catch {
    scrollManager = null;
  }

  const unsubscribeA11y = accessibility.onChange((reduced) => {
    splineCamera?.setReducedMotion(reduced);
    scrollManager?.setReducedMotion(reduced);
    editorialOverlay.setReducedMotion(reduced);
  });

  timelineHud.updateProgress(0);
  editorialOverlay.syncProgress(0);

  preloader = new Preloader({
    reducedMotion: accessibility.reducedMotion,
    onEnter: (withSound) => {
      uiOverlay?.classList.add('is-entered');
      if (audio) {
        try {
          if (withSound) {
            audio.setMuted(false);
            void audio.unlock().catch(() => {});
          } else {
            audio.setMuted(true);
          }
        } catch {
          audio.setMuted(true);
        }
      }
      scrollManager?.start();
      scrollManager?.refresh();
      splineCamera?.setProgress(0.025);
    },
  });

  if (DebugGUI.isEnabled() && engine && splineCamera && scrollManager && audio) {
    try {
      debugGui = new DebugGUI({
        engine,
        splineCamera,
        scrollManager,
        audio,
        accessibility,
        onJumpToEpoch: jumpToEpoch,
      });
    } catch {
      debugGui = null;
    }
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
    if (!preloader?.entered || !chambers || !engine) {
      return;
    }
    updatePointerNdc(event);
    const hit = chambers.raycastArtifact(ndc, engine.camera);
    const hoveredId = hit ? hit.spec.id : null;
    chambers.setHoveredArtifact(hoveredId);
    customCursor?.setContext(hit ? 'INSPECT' : null);

    if (hit && hoveredId !== lastHoveredId && audio) {
      const epochIndex = EPOCHS.indexOf(hit.epoch);
      audio.triggerArtifactBell(hit.getWorldPosition(), Math.max(epochIndex, 0));
    }
    lastHoveredId = hoveredId;
  };

  const handleCanvasClick = (event: MouseEvent): void => {
    if (!preloader?.entered || !chambers || !engine) {
      return;
    }
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (event.clientX / w) * 2 - 1;
    ndc.y = -((event.clientY / h) * 2 - 1);

    const hit = chambers.raycastArtifact(ndc, engine.camera);
    if (hit) {
      beginInspection(hit.spec.id);
    } else if ((splineCamera?.isInspecting ?? false) || artifactDrawer.isOpen) {
      endInspection();
    }
  };

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  if (canvas instanceof HTMLCanvasElement) {
    canvas.addEventListener('click', handleCanvasClick);
  }

  if (engine) {
    let signaledReady = false;
    engine.onFrame((delta, elapsed) => {
      if (preloader && !preloader.entered && splineCamera) {
        const idleBreath = Math.sin(elapsed * 0.28) * 0.004 + 0.004;
        splineCamera.setProgress(idleBreath);
      }
      splineCamera?.update(delta);
      const velocity = scrollManager?.velocity ?? 0;
      const progress = scrollManager?.progress ?? 0;
      const focusDist = splineCamera?.isInspecting ? 2.6 : 8.5;
      if (engine) {
        engine.setAtmosphere(progress, focusDist);
        chambers?.update(delta, elapsed, velocity, engine.camera.position.z);
        audio?.update(engine.camera, velocity);
      }
      debugGui?.update(progress);
      if (!signaledReady) {
        signaledReady = true;
        preloader?.markReady();
      }
    });

    engine.start();
  } else {
    preloader.markReady();
  }

  window.addEventListener(
    'beforeunload',
    () => {
      window.removeEventListener('pointermove', handlePointerMove);
      if (canvas instanceof HTMLCanvasElement) {
        canvas.removeEventListener('click', handleCanvasClick);
      }
      unsubscribeA11y();
      debugGui?.dispose();
      customCursor?.dispose();
      preloader?.dispose();
      timelineHud?.dispose();
      allWorksOverlay.dispose();
      artifactDrawer.dispose();
      editorialOverlay.dispose();
      accessibility.dispose();
      audio?.dispose();
      chambers?.dispose();
      splineCamera?.dispose();
      scrollManager?.dispose();
      engine?.dispose();
    },
    { once: true }
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap, { once: true });
} else {
  bootstrap();
}
