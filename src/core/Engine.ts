import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { DepthOfFieldShader } from '../shaders/dof';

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

interface AtmosphereStop {
  sunColor: THREE.Color;
  fogColor: THREE.Color;
  skyTop: THREE.Color;
  groundBounce: THREE.Color;
}

const ATMOSPHERE_STOPS: readonly AtmosphereStop[] = [
  {
    sunColor: new THREE.Color(0xfff4dd),
    fogColor: new THREE.Color(0xf3ede0),
    skyTop: new THREE.Color(0xfbf7ee),
    groundBounce: new THREE.Color(0xd9cfbd),
  },
  {
    sunColor: new THREE.Color(0xffefc8),
    fogColor: new THREE.Color(0xf0e7d5),
    skyTop: new THREE.Color(0xfdf6e8),
    groundBounce: new THREE.Color(0xd4c8b2),
  },
  {
    sunColor: new THREE.Color(0xffe0b2),
    fogColor: new THREE.Color(0xede0cb),
    skyTop: new THREE.Color(0xfbeed9),
    groundBounce: new THREE.Color(0xcab99f),
  },
  {
    sunColor: new THREE.Color(0xfce7cd),
    fogColor: new THREE.Color(0xebe3d4),
    skyTop: new THREE.Color(0xf9f2e6),
    groundBounce: new THREE.Color(0xd2c8b8),
  },
  {
    sunColor: new THREE.Color(0xfff5e7),
    fogColor: new THREE.Color(0xefebe0),
    skyTop: new THREE.Color(0xfaf7ef),
    groundBounce: new THREE.Color(0xd6d0c4),
  },
];

export class Engine {
  public readonly canvas: HTMLCanvasElement;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly fillLight: THREE.HemisphereLight;
  public readonly dofMaterial: THREE.ShaderMaterial;

  private readonly sceneTarget: THREE.WebGLRenderTarget;
  private readonly depthTexture: THREE.DepthTexture;
  private readonly fsQuad: FullScreenQuad;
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

    const groundColor = options.clearColor ?? 0xf3ede0;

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
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(groundColor);
    this.scene.fog = new THREE.FogExp2(groundColor, 0.021);

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 40,
      this.width / this.height,
      options.near ?? 0.1,
      options.far ?? 180
    );
    this.camera.position.set(0.35, 2.15, 9.6);

    this.fillLight = new THREE.HemisphereLight(0xfbf7ee, 0xd9cfbd, 1.32);
    this.scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4dd, 2.05);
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
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.024;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const targetW = Math.max(Math.floor(this.width * this.currentDpr), 1);
    const targetH = Math.max(Math.floor(this.height * this.currentDpr), 1);
    this.depthTexture = new THREE.DepthTexture(targetW, targetH, THREE.UnsignedIntType);
    this.sceneTarget = new THREE.WebGLRenderTarget(targetW, targetH, {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthTexture: this.depthTexture,
    });

    this.dofMaterial = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(DepthOfFieldShader.uniforms),
      vertexShader: DepthOfFieldShader.vertexShader,
      fragmentShader: DepthOfFieldShader.fragmentShader,
      depthWrite: false,
      depthTest: false,
    });
    const uNear = this.dofMaterial.uniforms['uNear'];
    const uFar = this.dofMaterial.uniforms['uFar'];
    const uTexel = this.dofMaterial.uniforms['uTexelSize'];
    if (uNear) uNear.value = this.camera.near;
    if (uFar) uFar.value = this.camera.far;
    if (uTexel && uTexel.value instanceof THREE.Vector2) {
      uTexel.value.set(1 / targetW, 1 / targetH);
    }

    this.fsQuad = new FullScreenQuad(this.dofMaterial);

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

  public setAtmosphere(progress: number, focusDistance = 8.5): void {
    const clamped = Math.min(Math.max(progress, 0), 1);
    const segments = ATMOSPHERE_STOPS.length - 1;
    const scaled = clamped * segments;
    const idx = Math.min(Math.floor(scaled), segments - 1);
    const t = scaled - idx;

    const a = ATMOSPHERE_STOPS[idx];
    const b = ATMOSPHERE_STOPS[idx + 1];
    if (a && b) {
      this.sunLight.color.copy(a.sunColor).lerp(b.sunColor, t);
      this.fillLight.color.copy(a.skyTop).lerp(b.skyTop, t);
      this.fillLight.groundColor.copy(a.groundBounce).lerp(b.groundBounce, t);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(a.fogColor).lerp(b.fogColor, t);
      }
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.copy(a.fogColor).lerp(b.fogColor, t);
      }
    }

    const uFocus = this.dofMaterial.uniforms['uFocusDist'];
    if (uFocus && typeof uFocus.value === 'number') {
      uFocus.value = THREE.MathUtils.lerp(uFocus.value, focusDistance, 0.08);
    }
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

    const targetW = Math.max(Math.floor(this.width * this.currentDpr), 1);
    const targetH = Math.max(Math.floor(this.height * this.currentDpr), 1);
    this.sceneTarget.setSize(targetW, targetH);

    const uTexel = this.dofMaterial.uniforms['uTexelSize'];
    if (uTexel && uTexel.value instanceof THREE.Vector2) {
      uTexel.value.set(1 / targetW, 1 / targetH);
    }
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.stop();
    window.removeEventListener('resize', this.handleResizeBound);
    this.frameCallbacks.clear();
    this.fsQuad.dispose();
    this.dofMaterial.dispose();
    this.depthTexture.dispose();
    this.sceneTarget.dispose();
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

    this.sunLight.position.set(9, 13, this.camera.position.z + 6);
    this.sunLight.target.position.set(0, 1, this.camera.position.z - 6);

    this.updateFps(rawDelta);

    for (const callback of this.frameCallbacks) {
      callback(delta, elapsed);
    }

    this.renderer.setRenderTarget(this.sceneTarget);
    this.renderer.render(this.scene, this.camera);

    const uDiff = this.dofMaterial.uniforms['tDiffuse'];
    const uDepth = this.dofMaterial.uniforms['tDepth'];
    if (uDiff) uDiff.value = this.sceneTarget.texture;
    if (uDepth) uDepth.value = this.sceneTarget.depthTexture;

    this.renderer.setRenderTarget(null);
    this.fsQuad.render(this.renderer);
  }
}
