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
import { EPOCHS, getEpochById, type EpochId } from './data';
import {
  AllWorksOverlay,
  ArtifactDrawer,
  CustomCursor,
  EditorialOverlay,
  Preloader,
  SacredWatersOverlay,
  TimelineHUD,
  type ChapterKey,
} from './ui';
import {
  Chambers,
  ExhibitionHall,
  ProceduralMaterials,
  SacredWaters,
} from './world';

const CHAPTER_PROGRESS: Record<ChapterKey, number> = {
  prologue: 0.0,
  gallery: 0.22,
  'sacred-waters': 0.59,
  exhibition: 0.83,
};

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
  let materials: ProceduralMaterials | null = null;
  let chambers: Chambers | null = null;
  let sacredWaters: SacredWaters | null = null;
  let exhibitionHall: ExhibitionHall | null = null;
  let splineCamera: SplineCamera | null = null;
  let audio: SpatialAudioDirector | null = null;
  let scrollManager: ScrollManager | null = null;
  let timelineHud: TimelineHUD | null = null;
  let debugGui: DebugGUI | null = null;
  let preloader: Preloader | null = null;

  let watersOverlayVisible = false;

  const sacredWatersOverlay = new SacredWatersOverlay();

  const scrollToProgress = (targetProgress: number, immediate = false): void => {
    const clamped = Math.min(Math.max(targetProgress, 0), 1);
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      1
    );
    if (scrollManager) {
      scrollManager.scrollTo(clamped * maxScroll, immediate ? { immediate: true } : undefined);
    } else {
      window.scrollTo({
        top: clamped * maxScroll,
        behavior: immediate || accessibility.reducedMotion ? 'auto' : 'smooth',
      });
    }
  };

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
    if (allWorksOverlay.isZoomOpen) {
      allWorksOverlay.closeZoom();
      return;
    }
    if (allWorksOverlay.isModalOpen) {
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
    const epoch = getEpochById(epochId);
    if (epoch) {
      scrollToProgress(epoch.focusProgress);
    }
  };

  const jumpToChapter = (chapter: ChapterKey): void => {
    if (!preloader?.entered) {
      return;
    }
    if ((splineCamera?.isInspecting ?? false) || artifactDrawer.isOpen) {
      endInspection();
    }
    allWorksOverlay.close();
    scrollToProgress(CHAPTER_PROGRESS[chapter]);
  };

  const allWorksOverlay = new AllWorksOverlay({
    onSelectEpoch: jumpToEpoch,
    onReturnToEntrance: () => {
      allWorksOverlay.close();
      scrollToProgress(0);
    },
    onExitUp: () => {
      scrollToProgress(0.84);
    },
    onOpenChange: (isOpen, mode) => {
      if (mode === 'modal') {
        if (isOpen) {
          scrollManager?.stop();
        } else if (!artifactDrawer.isOpen && preloader?.entered) {
          scrollManager?.start();
        }
      }
    },
  });

  timelineHud = new TimelineHUD({
    epochs: EPOCHS,
    onSelectEpoch: jumpToEpoch,
    onSelectChapter: jumpToChapter,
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
      materials = new ProceduralMaterials(1024);
      chambers = new Chambers(engine.scene, materials, engine.dpr);

      const ripplesRef = chambers.waterMaterial.uniforms['uRipples']?.value as
        | THREE.Vector4[]
        | undefined;
      sacredWaters = new SacredWaters(
        engine.scene,
        materials,
        chambers.waterGroup,
        chambers.waterMaterial,
        ripplesRef ?? [],
        engine.dpr
      );
      chambers.registerWaterInteractionMesh(sacredWaters.waterMesh);

      exhibitionHall = new ExhibitionHall(engine.scene, materials);

      const waterSurface = chambers.getWaterSurface();
      engine.registerWaterSurface(
        waterSurface.object,
        waterSurface.material,
        waterSurface.height
      );
      splineCamera = new SplineCamera({
        camera: engine.camera,
      });
    }
  } catch {
    engine?.dispose();
    materials?.dispose();
    engine = null;
    materials = null;
    chambers = null;
    sacredWaters = null;
    exhibitionHall = null;
    splineCamera = null;
  }

  const syncWorldOverlays = (progress: number): void => {
    const showWatersPoetry = progress >= 0.53 && progress < 0.675;
    if (showWatersPoetry && !watersOverlayVisible) {
      watersOverlayVisible = true;
      sacredWatersOverlay.show();
    } else if (!showWatersPoetry && watersOverlayVisible) {
      watersOverlayVisible = false;
      sacredWatersOverlay.hide();
    }

    if (preloader?.entered && !allWorksOverlay.isModalOpen) {
      allWorksOverlay.setScrollEndActive(progress >= 0.905);
    }
  };

  try {
    scrollManager = new ScrollManager({
      onScroll: ({ progress, velocity }) => {
        splineCamera?.setProgress(progress);
        chambers?.setGateState(preloader?.entered ?? false, progress);
        timelineHud?.updateProgress(progress);
        editorialOverlay.syncProgress(progress);
        syncWorldOverlays(progress);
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
    onFormProgress: (formT) => {
      chambers?.setHeroReveal(formT);
      engine?.setPreloaderForm(formT, false);
      splineCamera?.setPreloaderPull(formT, false);
    },
    onEnter: (withSound) => {
      uiOverlay?.classList.add('is-entered');
      chambers?.setHeroReveal(1);
      chambers?.setGateState(true, scrollManager?.progress ?? 0);
      engine?.setPreloaderForm(1, true);
      splineCamera?.setPreloaderPull(1, true);
      if (audio) {
        try {
          if (withSound) {
            audio.setMuted(false);
            void audio
              .unlock()
              .then(() => {
                audio?.triggerGateUnlatchHarmonic();
              })
              .catch(() => {});
          } else {
            audio.setMuted(true);
          }
        } catch {
          audio.setMuted(true);
        }
      }
      scrollManager?.start();
      scrollManager?.refresh();
      splineCamera?.setProgress(scrollManager?.progress ?? 0);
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
  let lastRippleTime = 0;

  const updatePointerNdc = (event: PointerEvent | MouseEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (event.clientX / w) * 2 - 1;
    ndc.y = -((event.clientY / h) * 2 - 1);
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (!preloader?.entered || !engine || allWorksOverlay.isOpen) {
      return;
    }
    updatePointerNdc(event);

    const progress = scrollManager?.progress ?? 0;
    if (chambers && progress >= 0.48 && progress <= 0.78) {
      const hitWater = chambers.raycastWater(ndc, engine.camera);
      if (hitWater) {
        const nowMs = performance.now();
        if (nowMs - lastRippleTime > 85) {
          lastRippleTime = nowMs;
          chambers.spawnRipple(hitWater.x, hitWater.z, 0.036);
          sacredWatersOverlay.notifyRipple();
          audio?.triggerWaterRippleChime(hitWater);
        }
      }
    }

    if (!chambers) {
      return;
    }
    const workHit = exhibitionHall?.raycastWork(ndc, engine.camera) ?? null;
    const artifactHit = chambers.raycastArtifact(ndc, engine.camera);
    const hoveredId = artifactHit ? artifactHit.spec.id : null;
    chambers.setHoveredArtifact(hoveredId);
    customCursor?.setContext(artifactHit || workHit ? 'INSPECT' : null);

    if (artifactHit && hoveredId !== lastHoveredId && audio) {
      const epochIndex = EPOCHS.indexOf(artifactHit.epoch);
      audio.triggerArtifactBell(artifactHit.getWorldPosition(), Math.max(epochIndex, 0));
    }
    lastHoveredId = hoveredId;
  };

  const handleCanvasClick = (event: MouseEvent): void => {
    if (!preloader?.entered || !engine || allWorksOverlay.isOpen) {
      return;
    }
    updatePointerNdc(event);

    const workHit = exhibitionHall?.raycastWork(ndc, engine.camera) ?? null;
    if (workHit) {
      allWorksOverlay.openZoom(workHit.work);
      return;
    }

    if (!chambers) {
      return;
    }
    const hit = chambers.raycastArtifact(ndc, engine.camera);
    if (hit) {
      beginInspection(hit.spec.id);
      return;
    }

    const hitWater = chambers.raycastWater(ndc, engine.camera);
    if (hitWater) {
      chambers.spawnRipple(hitWater.x, hitWater.z, 0.068);
      sacredWatersOverlay.notifyRipple();
      audio?.triggerWaterRippleChime(hitWater);
    }

    if ((splineCamera?.isInspecting ?? false) || artifactDrawer.isOpen) {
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
        const formT = preloader.formingProgress;
        const idleBreath = Math.sin(elapsed * 0.28) * 0.003 + 0.003;
        splineCamera.setPreloaderPull(formT, false);
        splineCamera.setProgress(idleBreath);
        engine?.setPreloaderForm(formT, false);
        chambers?.setHeroReveal(formT);
      }
      splineCamera?.update(delta);
      const velocity = scrollManager?.velocity ?? 0;
      const progress = scrollManager?.progress ?? 0;
      const focusDist = splineCamera?.isInspecting ? 2.4 : 8.5;
      if (engine) {
        engine.setAtmosphere(progress, focusDist);
        chambers?.setGateState(preloader?.entered ?? false, progress);
        chambers?.update(delta, elapsed, velocity, engine.camera.position.z);
        sacredWaters?.update(elapsed, velocity);
        audio?.update(engine.camera, velocity, progress);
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
      sacredWatersOverlay.dispose();
      timelineHud?.dispose();
      allWorksOverlay.dispose();
      artifactDrawer.dispose();
      editorialOverlay.dispose();
      accessibility.dispose();
      audio?.dispose();
      sacredWaters?.dispose();
      exhibitionHall?.dispose();
      chambers?.dispose();
      materials?.dispose();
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
