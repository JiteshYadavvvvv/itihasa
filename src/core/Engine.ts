import * as THREE from 'three';

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  maxDpr?: number;
  clearColor?: number;
  fov?: number;
  near?: number;
  far?: number;
  onFpsUpdate?: (fps: number) => void;
}

export type FrameCallback = (delta: number, elapsed: number) => void;

export class Engine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.HemisphereLight;

  private readonly maxDpr: number;
  private readonly clock = new THREE.Clock();
  private readonly frameCallbacks = new Set<FrameCallback>();
  private readonly onFpsUpdate: ((fps: number) => void) | undefined;

  private rafId: number | null = null;
  private isDisposed = false;
  private currentDpr = 1;
  private width = 1;
  private height = 1;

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

    const groundColor = options.clearColor ?? 0xf5f1e8;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setClearColor(groundColor, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(groundColor);
    this.scene.fog = new THREE.FogExp2(groundColor, 0.019);

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 40,
      this.width / this.height,
      options.near ?? 0.1,
      options.far ?? 180
    );
    this.camera.position.set(0.4, 2.25, 9.4);

    this.fillLight = new THREE.HemisphereLight(0xfdfaf3, 0xd8cfbe, 1.3);
    this.scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.95);
    this.sunLight.position.set(9, 13, 10);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 48;
    const d = 14;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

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
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.stop();
    window.removeEventListener('resize', this.handleResizeBound);
    this.frameCallbacks.clear();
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
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = this.clock.elapsedTime;

    this.sunLight.position.set(8, 14, this.camera.position.z + 6);
    this.sunLight.target.position.set(0, 1, this.camera.position.z - 6);

    this.updateFps(rawDelta);

    for (const callback of this.frameCallbacks) {
      callback(delta, elapsed);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
