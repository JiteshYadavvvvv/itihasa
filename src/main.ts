import './styles/main.css';
import { Engine, ScrollManager } from './core';
import { queryHudElements } from './ui';
import { MonolithScene } from './world';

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

  const scrollManager = new ScrollManager({
    onScroll: ({ progress }) => {
      if (hud.scrollReadout) {
        hud.scrollReadout.textContent = progress.toFixed(2);
      }
    },
  });

  const world = new MonolithScene(engine.scene);

  // Subtle chapter scroll triggers via GSAP ScrollTrigger
  const chapters = document.querySelectorAll<HTMLElement>('.chapter');
  for (const chapter of chapters) {
    scrollManager.createScrollTrigger({
      trigger: chapter,
      start: 'top 75%',
      end: 'bottom 25%',
      toggleClass: 'is-active',
    });
  }

  engine.onFrame((_delta, elapsed) => {
    const progress = scrollManager.progress;
    world.update(elapsed, progress);
    engine.camera.position.z = 9 - progress * 3.5;
    engine.camera.position.y = 1.6 + progress * 1.4;
    engine.camera.lookAt(0, 1.5, 0);
  });

  engine.start();

  window.addEventListener(
    'beforeunload',
    () => {
      world.dispose();
      scrollManager.dispose();
      engine.dispose();
    },
    { once: true }
  );
}

bootstrap();

