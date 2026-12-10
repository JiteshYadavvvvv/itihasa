import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { VignetteShader } from '../shaders/vignette';

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  maxDpr?: number;
  clearColor?: number;
  fov?: number;
  near?: number;
  far?: number;
  bloom?: {
    strength?: number;
    radius?: number;
    threshold?: number;
  };
  vignette?: {
    offset?: number;
    darkness?: number;
  };
  onFpsUpdate?: (fps: number) => void;
}

export type FrameCallback = (delta: number, elapsed: number) => void;

/**
 * Core Three.js WebGL rendering engine with DPR clamping, viewport resize handling,
 * FPS tracking, and an EffectComposer pipeline (UnrealBloom + Vignette + Output).
 */
export class Engine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly composer: EffectComposer;
  public readonly bloomPass: UnrealBloomPass;
  public readonly vignettePass: ShaderPass;

  private readonly maxDpr: number;
  private readonly clock = new THREE.Clock();
  private readonly frameCallbacks = new Set<FrameCallback>();
  private readonly onFpsUpdate: ((fps: number) => void) | undefined;

  private rafId: number | null = null;
  private isDisposed = false;
  private currentDpr = 1;
  private width = 1;
  private height = 1;

  // FPS tracking state
  private frameCount = 0;
  private fpsAccumulator = 0;
  private currentFps = 60;

  private readonly handleResizeBound: () => void;
  private readonly tickBound: () => void;

  constructor(options: EngineOptions) {
    this.canvas = options.canvas;
    this.maxDpr = options.maxDpr ?? 2;
    this.onFpsUpdate = options.onFpsUpdate;

    this.width = window.innerWidth || 1;
    this.height = window.innerHeight || 1;
    this.currentDpr = this.computeClampedDpr();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setClearColor(options.clearColor ?? 0x070709, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(options.clearColor ?? 0x070709);
    this.scene.fog = new THREE.FogExp2(options.clearColor ?? 0x070709, 0.035);

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 45,
      this.width / this.height,
      options.near ?? 0.1,
      options.far ?? 200
    );
    this.camera.position.set(0, 1.5, 9);

    // Post-processing pipeline
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.currentDpr);
    this.composer.setSize(this.width, this.height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.width, this.height),
      options.bloom?.strength ?? 0.48,
      options.bloom?.radius ?? 0.65,
      options.bloom?.threshold ?? 0.72
    );
    this.composer.addPass(this.bloomPass);

    this.vignettePass = new ShaderPass(VignetteShader);
    const offsetUniform = this.vignettePass.uniforms['uOffset'];
    const darknessUniform = this.vignettePass.uniforms['uDarkness'];
    if (offsetUniform) {
      offsetUniform.value = options.vignette?.offset ?? 1.05;
    }
    if (darknessUniform) {
      darknessUniform.value = options.vignette?.darkness ?? 1.18;
    }
    this.composer.addPass(this.vignettePass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    this.handleResizeBound = this.resize.bind(this);
    this.tickBound = this.tick.bind(this);

    window.addEventListener('resize', this.handleResizeBound, { passive: true });
  }

  public get fps(): number {
    return this.currentFps;
  }

  public get dpr(): number {
    return this.currentDpr;
  }

  public get viewport(): { width: number; height: number; aspect: number } {
    return {
      width: this.width,
      height: this.height,
      aspect: this.width / this.height,
    };
  }

  public onFrame(callback: FrameCallback): () => void {
    this.frameCallbacks.add(callback);
    return () => {
      this.frameCallbacks.delete(callback);
    };
  }

  public start(): void {
    if (this.isDisposed || this.rafId !== null) {
      return;
    }
    this.clock.start();
    this.rafId = window.requestAnimationFrame(this.tickBound);
  }

  public stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clock.stop();
  }

  public resize(): void {
    if (this.isDisposed) {
      return;
    }

    this.width = Math.max(window.innerWidth, 1);
    this.height = Math.max(window.innerHeight, 1);
    this.currentDpr = this.computeClampedDpr();

    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(this.width, this.height, false);

    this.composer.setPixelRatio(this.currentDpr);
    this.composer.setSize(this.width, this.height);
    this.bloomPass.resolution.set(this.width, this.height);
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.stop();
    window.removeEventListener('resize', this.handleResizeBound);
    this.frameCallbacks.clear();
    this.bloomPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }

  private computeClampedDpr(): number {
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    return Math.min(Math.max(rawDpr, 1), this.maxDpr);
  }

  private updateFps(rawDelta: number): void {
    this.frameCount += 1;
    this.fpsAccumulator += rawDelta;

    if (this.fpsAccumulator >= 0.5) {
      this.currentFps = Math.round(this.frameCount / this.fpsAccumulator);
      this.frameCount = 0;
      this.fpsAccumulator = 0;
      this.onFpsUpdate?.(this.currentFps);
    }
  }

  private tick(): void {
    if (this.isDisposed) {
      return;
    }

    this.rafId = window.requestAnimationFrame(this.tickBound);

    const rawDelta = this.clock.getDelta();
    // Clamp simulation delta to guard against tab-switch spikes
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = this.clock.elapsedTime;

    this.updateFps(rawDelta);

    for (const callback of this.frameCallbacks) {
      callback(delta, elapsed);
    }

    this.composer.render(delta);
  }
}

