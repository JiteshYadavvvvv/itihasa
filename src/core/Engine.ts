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
  sunIntensity: number;
  fogColor: THREE.Color;
  fogDensity: number;
  skyTop: THREE.Color;
  groundBounce: THREE.Color;
  fillIntensity: number;
}

const ATMOSPHERE_STOPS: readonly AtmosphereStop[] = [
  {
    sunColor: new THREE.Color(0xffe1b0),
    sunIntensity: 2.35,
    fogColor: new THREE.Color(0x2a2219),
    fogDensity: 0.022,
    skyTop: new THREE.Color(0x6e5a44),
    groundBounce: new THREE.Color(0x1f1914),
    fillIntensity: 0.9,
  },
  {
    sunColor: new THREE.Color(0xffd79e),
    sunIntensity: 1.55,
    fogColor: new THREE.Color(0x171411),
    fogDensity: 0.026,
    skyTop: new THREE.Color(0x3a3026),
    groundBounce: new THREE.Color(0x120f0c),
    fillIntensity: 0.55,
  },
  {
    sunColor: new THREE.Color(0xffd291),
    sunIntensity: 1.65,
    fogColor: new THREE.Color(0x191410),
    fogDensity: 0.025,
    skyTop: new THREE.Color(0x433528),
    groundBounce: new THREE.Color(0x14100d),
    fillIntensity: 0.6,
  },
  {
    sunColor: new THREE.Color(0xf6cfa2),
    sunIntensity: 1.45,
    fogColor: new THREE.Color(0x161412),
    fogDensity: 0.025,
    skyTop: new THREE.Color(0x3b332c),
    groundBounce: new THREE.Color(0x110f0d),
    fillIntensity: 0.58,
  },
  {
    sunColor: new THREE.Color(0xffe2be),
    sunIntensity: 1.75,
    fogColor: new THREE.Color(0x181715),
    fogDensity: 0.022,
    skyTop: new THREE.Color(0x48423b),
    groundBounce: new THREE.Color(0x141311),
    fillIntensity: 0.68,
  },
  {
    sunColor: new THREE.Color(0xfff4df),
    sunIntensity: 1.95,
    fogColor: new THREE.Color(0xd9cfc0),
    fogDensity: 0.015,
    skyTop: new THREE.Color(0xf4eee2),
    groundBounce: new THREE.Color(0xb8ae9f),
    fillIntensity: 1.25,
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
  private readonly reflectionTarget: THREE.WebGLRenderTarget;
  private readonly reflectionCamera = new THREE.PerspectiveCamera();
  private readonly reflectionMatrix = new THREE.Matrix4();
  private readonly forwardScratch = new THREE.Vector3();
  private readonly targetScratch = new THREE.Vector3();
  private readonly depthTexture: THREE.DepthTexture;
  private readonly fsQuad: FullScreenQuad;
  private readonly maxDpr: number;
  private readonly clock = new THREE.Clock();
  private readonly frameCallbacks = new Set<FrameCallback>();
  private readonly onFpsUpdate: ((fps: number) => void) | undefined;

  private waterMesh: THREE.Mesh | null = null;
  private waterHeight = 0.04;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private sanctuaryMode = false;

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

    const groundColor = options.clearColor ?? 0x221c15;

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
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(groundColor);
    this.scene.fog = new THREE.FogExp2(groundColor, 0.022);

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 40,
      this.width / this.height,
      options.near ?? 0.1,
      options.far ?? 180
    );
    this.camera.position.set(0.15, 2.05, 9.8);

    this.fillLight = new THREE.HemisphereLight(0x6e5a44, 0x1f1914, 0.9);
    this.scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1b0, 2.35);
    this.sunLight.position.set(8, 13, 10);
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

    const reflW = Math.max(Math.floor(targetW * 0.5), 1);
    const reflH = Math.max(Math.floor(targetH * 0.5), 1);
    this.reflectionTarget = new THREE.WebGLRenderTarget(reflW, reflH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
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
    const uVig = this.dofMaterial.uniforms['uVignetteStrength'];
    if (uNear) uNear.value = this.camera.near;
    if (uFar) uFar.value = this.camera.far;
    if (uVig) uVig.value = 0.16;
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

  public registerWaterSurface(
    mesh: THREE.Mesh,
    material: THREE.ShaderMaterial,
    height = 0.04
  ): void {
    this.waterMesh = mesh;
    this.waterMaterial = material;
    this.waterHeight = height;

    const uMap = material.uniforms['uReflectionMap'];
    const uHas = material.uniforms['uHasReflection'];
    if (uMap) uMap.value = this.reflectionTarget.texture;
    if (uHas) uHas.value = 1.0;
  }

  public setSanctuaryMode(enabled: boolean): void {
    this.sanctuaryMode = enabled;
  }

  public setAtmosphere(progress: number, focusDistance = 8.5): void {
    if (this.sanctuaryMode) {
      this.sunLight.color.setHex(0xe29f6c);
      this.sunLight.intensity = 1.25;
      this.fillLight.color.setHex(0x3a405b);
      this.fillLight.groundColor.setHex(0x1b171b);
      this.fillLight.intensity = 0.78;
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.setHex(0x181924);
        this.scene.fog.density = 0.016;
      }
      if (this.scene.background instanceof THREE.Color) {
        this.scene.background.setHex(0x181924);
      }
      const uFocus = this.dofMaterial.uniforms['uFocusDist'];
      if (uFocus && typeof uFocus.value === 'number') {
        uFocus.value = THREE.MathUtils.lerp(uFocus.value, 11.5, 0.08);
      }
      return;
    }
    const clamped = Math.min(Math.max(progress, 0), 1);
    const segments = ATMOSPHERE_STOPS.length - 1;
    const scaled = clamped * segments;
    const idx = Math.min(Math.floor(scaled), segments - 1);
    const t = scaled - idx;

    const a = ATMOSPHERE_STOPS[idx];
    const b = ATMOSPHERE_STOPS[idx + 1];
    if (a && b) {
      this.sunLight.color.copy(a.sunColor).lerp(b.sunColor, t);
      this.sunLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
      this.fillLight.color.copy(a.skyTop).lerp(b.skyTop, t);
      this.fillLight.groundColor.copy(a.groundBounce).lerp(b.groundBounce, t);
      this.fillLight.intensity = THREE.MathUtils.lerp(a.fillIntensity, b.fillIntensity, t);

      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(a.fogColor).lerp(b.fogColor, t);
        this.scene.fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);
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
    this.reflectionTarget.setSize(
      Math.max(Math.floor(targetW * 0.5), 1),
      Math.max(Math.floor(targetH * 0.5), 1)
    );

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
    this.reflectionTarget.dispose();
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

  private renderWaterReflection(): void {
    if (!this.waterMesh || !this.waterMaterial) {
      return;
    }

    this.reflectionCamera.fov = this.camera.fov;
    this.reflectionCamera.aspect = this.camera.aspect;
    this.reflectionCamera.near = this.camera.near;
    this.reflectionCamera.far = this.camera.far;
    this.reflectionCamera.updateProjectionMatrix();

    this.reflectionCamera.position.copy(this.camera.position);
    this.reflectionCamera.position.y = 2 * this.waterHeight - this.camera.position.y;

    this.camera.getWorldDirection(this.forwardScratch);
    this.targetScratch
      .copy(this.camera.position)
      .addScaledVector(this.forwardScratch, 12);
    this.targetScratch.y = 2 * this.waterHeight - this.targetScratch.y;

    this.reflectionCamera.up.set(0, 1, 0);
    this.reflectionCamera.lookAt(this.targetScratch);
    this.reflectionCamera.updateMatrixWorld();

    this.reflectionMatrix.multiplyMatrices(
      this.reflectionCamera.projectionMatrix,
      this.reflectionCamera.matrixWorldInverse
    );
    const uReflMat = this.waterMaterial.uniforms['uReflectionMatrix'];
    if (uReflMat && uReflMat.value instanceof THREE.Matrix4) {
      uReflMat.value.copy(this.reflectionMatrix);
    }

    this.waterMesh.visible = false;
    this.renderer.setRenderTarget(this.reflectionTarget);
    this.renderer.render(this.scene, this.reflectionCamera);
    this.waterMesh.visible = true;
  }

  private tick(): void {
    if (this.isDisposed) {
      return;
    }

    this.rafId = window.requestAnimationFrame(this.tickBound);

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = this.clock.elapsedTime;

    if (this.sanctuaryMode) {
      this.sunLight.position.set(6, 7.5, -10);
      this.sunLight.target.position.set(0, 0.5, 0);
    } else {
      this.sunLight.position.set(8, 13, this.camera.position.z + 6);
      this.sunLight.target.position.set(0, 1, this.camera.position.z - 6);
    }

    this.updateFps(rawDelta);

    for (const callback of this.frameCallbacks) {
      callback(delta, elapsed);
    }

    this.renderWaterReflection();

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
