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
  SacredWatersOverlay,
  TimelineHUD,
} from './ui';
import {
  ArtworkTexture,
  Chambers,
  ExhibitionHall,
  SacredWaters,
} from './world';

function bootstrap(): void {
  const canvas = document.getElementById('itihasa-canvas');
  const scrollContainer = document.getElementById('scroll-container');
  const uiOverlay = document.getElementById('ui-overlay');
  const navGalleryBtn = document.getElementById('nav-gallery');
  const navWatersBtn = document.getElementById('nav-waters');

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
  let exhibitionHall: ExhibitionHall | null = null;
  let sacredWaters: SacredWaters | null = null;
  let splineCamera: SplineCamera | null = null;
  let audio: SpatialAudioDirector | null = null;
  let scrollManager: ScrollManager | null = null;
  let timelineHud: TimelineHUD | null = null;
  let debugGui: DebugGUI | null = null;
  let preloader: Preloader | null = null;

  let activeMode: 'gallery' | 'sacred-waters' = 'gallery';

  const sacredWatersOverlay = new SacredWatersOverlay();

  const beginInspection = (artifactId: string): void => {
    if (activeMode === 'sacred-waters') {
      enterGallery(false);
    }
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
    if (activeMode === 'gallery') {
      scrollManager?.start();
    }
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

  const enterSacredWaters = (): void => {
    if (!preloader?.entered || activeMode === 'sacred-waters') {
      return;
    }
    activeMode = 'sacred-waters';
    endInspection();
    allWorksOverlay.close();

    navGalleryBtn?.classList.remove('is-active');
    navWatersBtn?.classList.add('is-active');
    uiOverlay?.classList.add('in-sacred-waters');

    scrollManager?.stop();
    if (chambers) {
      chambers.root.visible = false;
    }
    if (exhibitionHall) {
      exhibitionHall.root.visible = false;
    }
    if (sacredWaters && engine) {
      sacredWaters.root.visible = true;
      const surface = sacredWaters.getWaterSurface();
      engine.registerWaterSurface(surface.mesh, surface.material, surface.height);
      engine.setSanctuaryMode(true);
      sacredWaters.spawnRipple(0, 0, 0.055);
    }

    splineCamera?.enterSanctuary();
    audio?.setMode('sacred-waters');
    sacredWatersOverlay.show();
    customCursor?.setContext(null);
  };

  const enterGallery = (scrollToFirstEpoch = false): void => {
    if (!preloader?.entered) {
      return;
    }
    if (activeMode !== 'gallery') {
      activeMode = 'gallery';
      navWatersBtn?.classList.remove('is-active');
      navGalleryBtn?.classList.add('is-active');
      uiOverlay?.classList.remove('in-sacred-waters');

      sacredWatersOverlay.hide();
      if (sacredWaters) {
        sacredWaters.root.visible = false;
      }
      if (exhibitionHall) {
        exhibitionHall.root.visible = true;
      }
      if (chambers && engine) {
        chambers.root.visible = true;
        const waterSurface = chambers.getWaterSurface();
        if (waterSurface) {
          engine.registerWaterSurface(
            waterSurface.mesh,
            waterSurface.material,
            waterSurface.height
          );
        }
        engine.setSanctuaryMode(false);
      }

      splineCamera?.exitSanctuary();
      audio?.setMode('gallery');
      scrollManager?.start();
      scrollManager?.refresh();
    }

    if (scrollToFirstEpoch) {
      const firstSection = editorialOverlay.getSectionForEpoch('indus-valley');
      if (firstSection && scrollManager) {
        scrollManager.scrollTo(firstSection);
      } else {
        firstSection?.scrollIntoView({ behavior: 'smooth' });
      }
    }
  };

  const jumpToEpoch = (epochId: EpochId): void => {
    if (!preloader?.entered) {
      return;
    }
    if (activeMode === 'sacred-waters') {
      enterGallery(false);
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
    onSelectEpoch: jumpToEpoch,
    onOpenChange: (isOpen) => {
      if (isOpen) {
        scrollManager?.stop();
      } else if (activeMode === 'gallery' && !artifactDrawer.isOpen && preloader?.entered) {
        scrollManager?.start();
      }
    },
  });

  const epilogueOpenWorks = document.getElementById('epilogue-open-works');
  const epilogueReturn = document.getElementById('epilogue-return');
  const epilogueWaters = document.getElementById('epilogue-waters-link');
  const epilogueEpochButtons = Array.from(
    document.querySelectorAll<HTMLButtonElement>('[data-jump-epoch]')
  );

  const handleOpenWorksClick = (event: Event): void => {
    event.stopPropagation();
    allWorksOverlay.open();
  };
  const handleReturnToEntrance = (event: Event): void => {
    event.stopPropagation();
    if (activeMode === 'sacred-waters') {
      enterGallery(false);
    }
    allWorksOverlay.close();
    if (scrollManager) {
      scrollManager.scrollTo(0);
    } else {
      window.scrollTo({ top: 0, behavior: accessibility.reducedMotion ? 'auto' : 'smooth' });
    }
  };
  const handleEpilogueWaters = (event: Event): void => {
    event.stopPropagation();
    enterSacredWaters();
  };

  epilogueOpenWorks?.addEventListener('click', handleOpenWorksClick);
  epilogueReturn?.addEventListener('click', handleReturnToEntrance);
  epilogueWaters?.addEventListener('click', handleEpilogueWaters);
  for (const btn of epilogueEpochButtons) {
    btn.addEventListener('click', (event: Event) => {
      event.stopPropagation();
      const epochId = btn.dataset['jumpEpoch'] as EpochId | undefined;
      if (epochId) {
        jumpToEpoch(epochId);
      }
    });
  }

  timelineHud = new TimelineHUD({
    epochs: EPOCHS,
    onSelectEpoch: jumpToEpoch,
    onSelectGallery: () => {
      enterGallery(activeMode === 'gallery');
    },
    onSelectSacredWaters: () => {
      enterSacredWaters();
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
      exhibitionHall = new ExhibitionHall(engine.scene);
      sacredWaters = new SacredWaters(engine.scene, engine.dpr);

      const textureMap = new Map<string, ArtworkTexture>();
      for (const workHandle of exhibitionHall.getAllWorkHandles()) {
        textureMap.set(workHandle.work.id, workHandle.texture);
      }
      allWorksOverlay.bindArtworkTextures(textureMap);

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
    exhibitionHall = null;
    sacredWaters = null;
    splineCamera = null;
  }

  try {
    scrollManager = new ScrollManager({
      onScroll: ({ progress, velocity }) => {
        if (activeMode !== 'gallery') {
          return;
        }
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
      splineCamera?.setProgress(0.02);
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

    if (activeMode === 'sacred-waters' && sacredWaters) {
      const hitPoint = sacredWaters.raycastWater(ndc, engine.camera);
      if (hitPoint) {
        const nowMs = performance.now();
        if (nowMs - lastRippleTime > 75) {
          lastRippleTime = nowMs;
          sacredWaters.spawnRipple(hitPoint.x, hitPoint.z, 0.036);
          sacredWatersOverlay.notifyRipple();
          audio?.triggerWaterRippleChime(hitPoint);
        }
      }
      customCursor?.setContext(null);
      return;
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

    if (activeMode === 'sacred-waters' && sacredWaters) {
      const hitPoint = sacredWaters.raycastWater(ndc, engine.camera);
      if (hitPoint) {
        sacredWaters.spawnRipple(hitPoint.x, hitPoint.z, 0.068);
        sacredWatersOverlay.notifyRipple();
        audio?.triggerWaterRippleChime(hitPoint);
      }
      return;
    }

    const workHit = exhibitionHall?.raycastWork(ndc, engine.camera) ?? null;
    if (workHit) {
      allWorksOverlay.openZoom(workHit.work, workHit.texture);
      return;
    }

    if (!chambers) {
      return;
    }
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
        if (activeMode === 'sacred-waters') {
          sacredWaters?.update(elapsed);
        } else {
          chambers?.update(delta, elapsed, velocity, engine.camera.position.z);
        }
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
      epilogueOpenWorks?.removeEventListener('click', handleOpenWorksClick);
      epilogueReturn?.removeEventListener('click', handleReturnToEntrance);
      epilogueWaters?.removeEventListener('click', handleEpilogueWaters);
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
