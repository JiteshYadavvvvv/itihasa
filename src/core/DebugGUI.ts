import GUI from 'lil-gui';
import * as THREE from 'three';
import type { SpatialAudioDirector } from '../audio/SpatialAudioDirector';
import { EPOCHS, type EpochId } from '../data/epochs';
import type { Accessibility } from './Accessibility';
import type { Engine } from './Engine';
import type { ScrollManager } from './ScrollManager';
import type { SplineCamera } from './SplineCamera';

export interface DebugGUIOptions {
  engine: Engine;
  splineCamera: SplineCamera;
  scrollManager: ScrollManager;
  audio: SpatialAudioDirector;
  accessibility: Accessibility;
  onJumpToEpoch?: (epochId: EpochId) => void;
}

/**
 * Interactive lil-gui debug panel enabled only when `?debug=true` is present in the URL.
 */
export class DebugGUI {
  private readonly gui: GUI;
  private readonly engine: Engine;
  private readonly splineCamera: SplineCamera;
  private readonly state = {
    fps: 60,
    dpr: 1,
    cameraZ: 0,
    scrollProgress: 0,
    exposure: 1.05,
    bloomStrength: 0.48,
    bloomRadius: 0.65,
    bloomThreshold: 0.72,
    vignetteOffset: 1.05,
    vignetteDarkness: 1.18,
    fogDensity: 0.035,
    parallaxX: 0.55,
    parallaxY: 0.32,
    reducedMotion: false,
    audioMuted: false,
    jumpEpoch: EPOCHS[0]?.id ?? 'indus-valley',
  };

  public static isEnabled(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    return new URLSearchParams(window.location.search).get('debug') === 'true';
  }

  constructor(options: DebugGUIOptions) {
    this.engine = options.engine;
    this.splineCamera = options.splineCamera;

    this.state.dpr = options.engine.dpr;
    this.state.exposure = options.engine.renderer.toneMappingExposure;
    this.state.bloomStrength = options.engine.bloomPass.strength;
    this.state.bloomRadius = options.engine.bloomPass.radius;
    this.state.bloomThreshold = options.engine.bloomPass.threshold;
    this.state.parallaxX = options.splineCamera.parallaxStrength.x;
    this.state.parallaxY = options.splineCamera.parallaxStrength.y;
    this.state.reducedMotion = options.accessibility.reducedMotion;
    this.state.audioMuted = options.audio.muted;

    if (options.engine.scene.fog instanceof THREE.FogExp2) {
      this.state.fogDensity = options.engine.scene.fog.density;
    }

    this.gui = new GUI({ title: 'ITIHASA // DEBUG' });

    const telemetry = this.gui.addFolder('Telemetry');
    telemetry.add(this.state, 'fps').listen().disable();
    telemetry.add(this.state, 'dpr').listen().disable();
    telemetry.add(this.state, 'cameraZ').listen().disable();

    const postFx = this.gui.addFolder('Post-Processing & Fog');
    postFx
      .add(this.state, 'exposure', 0.4, 2.2, 0.02)
      .onChange((val: number) => {
        this.engine.renderer.toneMappingExposure = val;
      });
    postFx
      .add(this.state, 'bloomStrength', 0, 2.0, 0.02)
      .onChange((val: number) => {
        this.engine.bloomPass.strength = val;
      });
    postFx
      .add(this.state, 'bloomRadius', 0, 1.5, 0.02)
      .onChange((val: number) => {
        this.engine.bloomPass.radius = val;
      });
    postFx
      .add(this.state, 'bloomThreshold', 0, 1.2, 0.02)
      .onChange((val: number) => {
        this.engine.bloomPass.threshold = val;
      });
    postFx
      .add(this.state, 'vignetteOffset', 0.5, 1.8, 0.02)
      .onChange((val: number) => {
        const u = this.engine.vignettePass.uniforms['uOffset'];
        if (u) u.value = val;
      });
    postFx
      .add(this.state, 'vignetteDarkness', 0.5, 2.2, 0.02)
      .onChange((val: number) => {
        const u = this.engine.vignettePass.uniforms['uDarkness'];
        if (u) u.value = val;
      });
    postFx
      .add(this.state, 'fogDensity', 0, 0.08, 0.002)
      .onChange((val: number) => {
        if (this.engine.scene.fog instanceof THREE.FogExp2) {
          this.engine.scene.fog.density = val;
        }
      });

    const nav = this.gui.addFolder('Spline Camera');
    nav
      .add(this.state, 'scrollProgress', 0, 1, 0.005)
      .listen()
      .onChange((val: number) => {
        const maxScroll =
          document.documentElement.scrollHeight - window.innerHeight;
        options.scrollManager.scrollTo(val * Math.max(maxScroll, 0), {
          immediate: true,
        });
      });
    nav
      .add(this.state, 'parallaxX', 0, 1.5, 0.05)
      .onChange((val: number) => {
        this.splineCamera.parallaxStrength.x = val;
      });
    nav
      .add(this.state, 'parallaxY', 0, 1.5, 0.05)
      .onChange((val: number) => {
        this.splineCamera.parallaxStrength.y = val;
      });

    const epochMap: Record<string, EpochId> = {};
    for (const ep of EPOCHS) {
      epochMap[`${ep.numeral}. ${ep.title}`] = ep.id;
    }
    nav
      .add(this.state, 'jumpEpoch', epochMap)
      .name('Jump to Epoch')
      .onChange((id: EpochId) => {
        options.onJumpToEpoch?.(id);
      });

    const sys = this.gui.addFolder('System');
    sys.add(this.state, 'reducedMotion').onChange((val: boolean) => {
      options.accessibility.setOverride(val);
    });
    sys.add(this.state, 'audioMuted').onChange((val: boolean) => {
      options.audio.setMuted(val);
    });
  }

  public update(scrollProgress: number): void {
    this.state.fps = this.engine.fps;
    this.state.dpr = this.engine.dpr;
    this.state.cameraZ = Number(this.engine.camera.position.z.toFixed(2));
    this.state.scrollProgress = Number(scrollProgress.toFixed(3));
  }

  public dispose(): void {
    this.gui.destroy();
  }
}

