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
import { ARCHIVE_WORKS, EPOCHS, getEpochById, type EpochId } from './data';
import {
  AllWorksOverlay,
  ArtifactDrawer,
  CustomCursor,
  EditorialOverlay,
  OverviewFilm,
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
  'sacred-waters': 0.67,
  exhibition: 0.82,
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
  let enterFilmTimer: number | null = null;
  let activeInspectWorkId: string | null = null;

  const sacredWatersOverlay = new SacredWatersOverlay();
  let artifactDrawer: ArtifactDrawer | null = null;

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

  const openArchiveForEpoch = (epochId: string): void => {
    const firstMatch = ARCHIVE_WORKS.find((w) => w.epochId === epochId);
    allWorksOverlay.open(firstMatch?.id);
  };

  const exitFrameInspection = (): void => {
    if (!activeInspectWorkId && !artifactDrawer?.isOpen && !splineCamera?.isInspecting) {
      return;
    }
    activeInspectWorkId = null;
    artifactDrawer?.close();
    splineCamera?.exitInspection();
    uiOverlay?.classList.remove('is-inspecting');
    if (preloader?.entered && !allWorksOverlay.isModalOpen) {
      scrollManager?.start();
    }
  };

  artifactDrawer = new ArtifactDrawer({
    onClose: exitFrameInspection,
  });

  const handleEscape = (): void => {
    if (allWorksOverlay.isZoomOpen) {
      allWorksOverlay.closeZoom();
      return;
    }
    if (activeInspectWorkId || artifactDrawer?.isOpen || splineCamera?.isInspecting) {
      exitFrameInspection();
      return;
    }
    if (allWorksOverlay.isModalOpen) {
      allWorksOverlay.close();
    }
  };

  const overviewFilm = new OverviewFilm({
    reducedMotion: accessibility.reducedMotion,
    onComplete: () => {
      chambers?.setGateState(true, 0.185);
      chambers?.setEraAtmosphere(0.185);
      engine?.setAtmosphere(0.185, 8.5);
      scrollToProgress(0.185, true);
      splineCamera?.setProgress(0.185);
      timelineHud?.updateProgress(0.185);
      editorialOverlay.syncProgress(0.185);
    },
  });

  const editorialOverlay = new EditorialOverlay({
    container: scrollContainer,
    epochs: EPOCHS,
    onInspectRequest: openArchiveForEpoch,
  });

  const jumpToEpoch = (epochId: EpochId): void => {
    if (!preloader?.entered) {
      return;
    }
    exitFrameInspection();
    overviewFilm.forceStopImmediate();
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
    exitFrameInspection();
    allWorksOverlay.close();
    if (chapter === 'prologue') {
      scrollToProgress(0, true);
      overviewFilm.start();
      return;
    }
    overviewFilm.forceStopImmediate();
    scrollToProgress(CHAPTER_PROGRESS[chapter]);
  };

  const allWorksOverlay = new AllWorksOverlay({
    onSelectEpoch: jumpToEpoch,
    onReturnToEntrance: () => {
      overviewFilm.forceStopImmediate();
      allWorksOverlay.close();
      scrollToProgress(0);
    },
    onExitUp: () => {
      scrollToProgress(0.84);
    },
    onInspectWork: (work) => {
      const epochIdx = EPOCHS.findIndex((e) => e.id === work.epochId);
      audio?.triggerArchiveWorkCue(epochIdx >= 0 ? epochIdx : 0);
    },
    onOpenChange: (isOpen, mode) => {
      if (mode === 'modal') {
        if (isOpen) {
          scrollManager?.stop();
        } else if (preloader?.entered) {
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
      overviewFilm.forceStopImmediate();
      allWorksOverlay.toggle();
    },
    onToggleAudio: () => {
      if (audio) {
        void audio.toggle().catch(() => {});
      }
    },
    onEscape: handleEscape,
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

      if (accessibility.reducedMotion) {
        overviewFilm.start();
      } else {
        enterFilmTimer = window.setTimeout(() => {
          enterFilmTimer = null;
          if (!allWorksOverlay.isOpen && (scrollManager?.progress ?? 0) < 0.12) {
            overviewFilm.start();
          }
        }, 380);
      }
    },
  });
  preloader.setMilestone(10);

  try {
    if (canvas instanceof HTMLCanvasElement) {
      engine = new Engine({
        canvas,
        maxDpr: 2,
        clearColor: 0x221c15,
      });
      preloader.setMilestone(18);

      materials = new ProceduralMaterials(1024);
      preloader.setMilestone(27);

      chambers = new Chambers(engine.scene, materials, engine.dpr);
      preloader.setMilestone(41);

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
      preloader.setMilestone(58);

      exhibitionHall = new ExhibitionHall(engine.scene, materials);
      splineCamera = new SplineCamera({
        camera: engine.camera,
      });
      preloader.setMilestone(74);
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
    const showWatersPoetry = progress >= 0.62 && progress < 0.77;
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
        if (overviewFilm.active) {
          overviewFilm.notifyScrollProgress(progress);
        }
        splineCamera?.setProgress(progress);
        chambers?.setGateState(preloader?.entered ?? false, progress);
        chambers?.setEraAtmosphere(progress);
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
  const frameWorldPosScratch = new THREE.Vector3();
  const frameForwardScratch = new THREE.Vector3();
  const frameQuatScratch = new THREE.Quaternion();
  let lastRippleTime = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let pointerDownValid = false;

  const updatePointerNdc = (event: PointerEvent | MouseEvent): void => {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    ndc.x = (event.clientX / w) * 2 - 1;
    ndc.y = -((event.clientY / h) * 2 - 1);
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (!preloader?.entered || !engine || allWorksOverlay.isOpen || overviewFilm.active) {
      return;
    }
    updatePointerNdc(event);

    const progress = scrollManager?.progress ?? 0;
    if (chambers && progress >= 0.12 && progress <= 0.78 && !splineCamera?.isInspecting) {
      const hitWater = chambers.raycastWater(ndc, engine.camera);
      chambers.setWaterCursor(hitWater);
      sacredWaters?.setWaterCursor(hitWater);
      if (hitWater) {
        const nowMs = performance.now();
        if (nowMs - lastRippleTime > 75) {
          lastRippleTime = nowMs;
          chambers.spawnRipple(hitWater.x, hitWater.z, 0.04);
          sacredWatersOverlay.notifyRipple();
          audio?.triggerWaterRippleChime(hitWater);
        }
      }
    } else {
      chambers?.setWaterCursor(null);
      sacredWaters?.setWaterCursor(null);
    }

    const workHit =
      exhibitionHall?.raycastWork(ndc, engine.camera) ??
      chambers?.raycastWork(ndc, engine.camera) ??
      null;
    customCursor?.setContext(workHit ? 'INSPECT' : null);
  };

  const handleCanvasPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) {
      pointerDownValid = false;
      return;
    }
    pointerDownX = event.clientX;
    pointerDownY = event.clientY;
    pointerDownValid = true;
  };

  const handleCanvasPointerUp = (event: PointerEvent): void => {
    if (!pointerDownValid) {
      return;
    }
    pointerDownValid = false;

    const pointerDelta = Math.hypot(
      event.clientX - pointerDownX,
      event.clientY - pointerDownY
    );
    if (pointerDelta >= 6) {
      return;
    }

    if (!preloader?.entered || !engine || allWorksOverlay.isOpen || overviewFilm.active) {
      return;
    }
    updatePointerNdc(event);

    const workHit =
      exhibitionHall?.raycastWork(ndc, engine.camera) ??
      chambers?.raycastWork(ndc, engine.camera) ??
      null;
    if (workHit) {
      workHit.frameGroup.getWorldPosition(frameWorldPosScratch);
      workHit.frameGroup.getWorldQuaternion(frameQuatScratch);
      frameForwardScratch.set(0, 0, 1).applyQuaternion(frameQuatScratch).normalize();

      activeInspectWorkId = workHit.work.id;
      splineCamera?.inspectFrame(
        workHit.work.id,
        frameWorldPosScratch,
        frameForwardScratch,
        2.6
      );
      artifactDrawer?.openWorkPlaque(workHit.work);
      uiOverlay?.classList.add('is-inspecting');
      scrollManager?.stop();

      const epochIdx = EPOCHS.findIndex((e) => e.id === workHit.work.epochId);
      audio?.triggerArtifactBell(frameWorldPosScratch, epochIdx >= 0 ? epochIdx : 0);
      return;
    }

    if (activeInspectWorkId || splineCamera?.isInspecting) {
      exitFrameInspection();
      return;
    }

    if (!chambers) {
      return;
    }
    const hitWater = chambers.raycastWater(ndc, engine.camera);
    if (hitWater) {
      chambers.spawnRipple(hitWater.x, hitWater.z, 0.068);
      sacredWatersOverlay.notifyRipple();
      audio?.triggerWaterRippleChime(hitWater);
    }
  };

  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  if (canvas instanceof HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', handleCanvasPointerDown, { passive: true });
    canvas.addEventListener('pointerup', handleCanvasPointerUp, { passive: true });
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
      const inspectionBlend = splineCamera?.inspectionBlend ?? 0;
      if (engine) {
        engine.setAtmosphere(progress, 8.5, inspectionBlend);
        chambers?.setGateState(preloader?.entered ?? false, progress);
        chambers?.setEraAtmosphere(progress);
        chambers?.update(
          delta,
          elapsed,
          velocity,
          engine.camera.position.z,
          activeInspectWorkId,
          ndc.x,
          ndc.y
        );
        sacredWaters?.update(delta, elapsed, velocity);
        exhibitionHall?.update(delta, elapsed, activeInspectWorkId, ndc.x, ndc.y);
        audio?.update(engine.camera, velocity, progress, {
          overviewActive: overviewFilm.active,
          overviewProgress: overviewFilm.progress,
          exhibitionActive: allWorksOverlay.isOpen || progress >= 0.8,
        });
      }
      debugGui?.update(progress);
      if (!signaledReady) {
        signaledReady = true;
        preloader?.setMilestone(89);
        if (document.fonts && typeof document.fonts.ready?.then === 'function') {
          void document.fonts.ready
            .then(() => {
              preloader?.markReady();
            })
            .catch(() => {
              preloader?.markReady();
            });
        } else {
          preloader?.markReady();
        }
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
        canvas.removeEventListener('pointerdown', handleCanvasPointerDown);
        canvas.removeEventListener('pointerup', handleCanvasPointerUp);
      }
      if (enterFilmTimer !== null) {
        window.clearTimeout(enterFilmTimer);
        enterFilmTimer = null;
      }
      unsubscribeA11y();
      debugGui?.dispose();
      customCursor?.dispose();
      overviewFilm.dispose();
      preloader?.dispose();
      sacredWatersOverlay.dispose();
      artifactDrawer?.dispose();
      timelineHud?.dispose();
      allWorksOverlay.dispose();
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
