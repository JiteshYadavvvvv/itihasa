import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { DepthOfFieldShader } from '../shaders/dof';
import { createGalleryEnvironment } from '../world/ProceduralMaterials';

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
  at: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunPosOffset: readonly [number, number, number];
  fogColor: THREE.Color;
  fogDensity: number;
  skyTop: THREE.Color;
  groundBounce: THREE.Color;
  fillIntensity: number;
  blurVeil: number;
}

const PRELOADER_TWILIGHT_COLOR = new THREE.Color(0x6d647d);
const PRELOADER_GOLD_COLOR = new THREE.Color(0xffe1b0);

const ATMOSPHERE_STOPS: readonly AtmosphereStop[] = [
  {
    at: 0.0,
    sunColor: new THREE.Color(0xffe1b0),
    sunIntensity: 2.35,
    sunPosOffset: [8, 13, 6],
    fogColor: new THREE.Color(0x2a2219),
    fogDensity: 0.018,
    skyTop: new THREE.Color(0x745f47),
    groundBounce: new THREE.Color(0x1f1914),
    fillIntensity: 0.95,
    blurVeil: 2.1,
  },
  {
    at: 0.22,
    sunColor: new THREE.Color(0xffd28d),
    sunIntensity: 2.15,
    sunPosOffset: [12, 8.5, 4],
    fogColor: new THREE.Color(0x0a101d),
    fogDensity: 0.016,
    skyTop: new THREE.Color(0x162542),
    groundBounce: new THREE.Color(0x080f1b),
    fillIntensity: 0.88,
    blurVeil: 2.25,
  },
  {
    at: 0.34,
    sunColor: new THREE.Color(0xffc675),
    sunIntensity: 1.9,
    sunPosOffset: [-10, 10.5, 5],
    fogColor: new THREE.Color(0x0b1222),
    fogDensity: 0.017,
    skyTop: new THREE.Color(0x1b2b4a),
    groundBounce: new THREE.Color(0x080f1c),
    fillIntensity: 0.84,
    blurVeil: 2.2,
  },
  {
    at: 0.45,
    sunColor: new THREE.Color(0xc2eadf),
    sunIntensity: 1.78,
    sunPosOffset: [7, 15, 7],
    fogColor: new THREE.Color(0x081424),
    fogDensity: 0.016,
    skyTop: new THREE.Color(0x16314c),
    groundBounce: new THREE.Color(0x07101c),
    fillIntensity: 0.88,
    blurVeil: 2.25,
  },
  {
    at: 0.56,
    sunColor: new THREE.Color(0xf7ebd2),
    sunIntensity: 2.2,
    sunPosOffset: [-12, 13, 4],
    fogColor: new THREE.Color(0x0d1522),
    fogDensity: 0.017,
    skyTop: new THREE.Color(0x223048),
    groundBounce: new THREE.Color(0x0a101b),
    fillIntensity: 0.82,
    blurVeil: 2.15,
  },
  {
    at: 0.67,
    sunColor: new THREE.Color(0xffcd85),
    sunIntensity: 1.95,
    sunPosOffset: [-8, 16, 6],
    fogColor: new THREE.Color(0x102448),
    fogDensity: 0.011,
    skyTop: new THREE.Color(0x26447a),
    groundBounce: new THREE.Color(0x0e1d36),
    fillIntensity: 1.12,
    blurVeil: 2.05,
  },
  {
    at: 0.85,
    sunColor: new THREE.Color(0xfff4df),
    sunIntensity: 2.15,
    sunPosOffset: [9, 15, 7],
    fogColor: new THREE.Color(0xeadfce),
    fogDensity: 0.011,
    skyTop: new THREE.Color(0xf5efe4),
    groundBounce: new THREE.Color(0xbcb1a1),
    fillIntensity: 1.38,
    blurVeil: 1.85,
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

  private readonly envTexture: THREE.Texture;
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

  private waterObject: THREE.Object3D | null = null;
  private waterHeight = 0.04;
  private waterMaterial: THREE.ShaderMaterial | null = null;
  private preloaderFormT = 0;
  private isEnteredState = false;
  private currentSunOffset = new THREE.Vector3(8, 13, 6);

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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(groundColor);
    this.scene.fog = new THREE.FogExp2(groundColor, 0.018);

    this.envTexture = createGalleryEnvironment(this.renderer);
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.92;

    this.camera = new THREE.PerspectiveCamera(
      options.fov ?? 40,
      this.width / this.height,
      options.near ?? 0.1,
      options.far ?? 260
    );
    this.camera.position.set(0.0, 2.15, 13.6);

    this.fillLight = new THREE.HemisphereLight(0x745f47, 0x1f1914, 0.95);
    this.scene.add(this.fillLight);

    this.sunLight = new THREE.DirectionalLight(0xffe1b0, 2.35);
    this.sunLight.position.set(8, 13, 10);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 1;
    this.sunLight.shadow.camera.far = 52;
    const d = 16;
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
    if (uVig) uVig.value = 0.15;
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
    waterObject: THREE.Object3D,
    material: THREE.ShaderMaterial,
    height = 0.04
  ): void {
    this.waterObject = waterObject;
    this.waterMaterial = material;
    this.waterHeight = height;

    const uMap = material.uniforms['uReflectionMap'];
    const uHas = material.uniforms['uHasReflection'];
    if (uMap) uMap.value = this.reflectionTarget.texture;
    if (uHas) uHas.value = 1.0;
  }

  public setPreloaderForm(formT: number, entered: boolean): void {
    this.preloaderFormT = Math.min(Math.max(formT, 0), 1);
    this.isEnteredState = entered;
  }

  public setAtmosphere(progress: number, focusDistance = 8.5): void {
    const clamped = Math.min(Math.max(progress, 0), 1);

    let a = ATMOSPHERE_STOPS[0]!;
    let b = ATMOSPHERE_STOPS[ATMOSPHERE_STOPS.length - 1]!;
    let t = 0;

    for (let i = 0; i < ATMOSPHERE_STOPS.length - 1; i++) {
      const curr = ATMOSPHERE_STOPS[i]!;
      const next = ATMOSPHERE_STOPS[i + 1]!;
      if (clamped >= curr.at && clamped <= next.at) {
        a = curr;
        b = next;
        const span = Math.max(next.at - curr.at, 0.0001);
        t = (clamped - curr.at) / span;
        break;
      }
    }
    if (clamped > b.at) {
      a = b;
      t = 0;
    }

    const smoothT = t * t * (3 - 2 * t);

    this.sunLight.color.copy(a.sunColor).lerp(b.sunColor, smoothT);
    this.sunLight.intensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, smoothT);
    this.currentSunOffset.set(
      THREE.MathUtils.lerp(a.sunPosOffset[0], b.sunPosOffset[0], smoothT),
      THREE.MathUtils.lerp(a.sunPosOffset[1], b.sunPosOffset[1], smoothT),
      THREE.MathUtils.lerp(a.sunPosOffset[2], b.sunPosOffset[2], smoothT)
    );

    this.fillLight.color.copy(a.skyTop).lerp(b.skyTop, smoothT);
    this.fillLight.groundColor.copy(a.groundBounce).lerp(b.groundBounce, smoothT);
    this.fillLight.intensity = THREE.MathUtils.lerp(a.fillIntensity, b.fillIntensity, smoothT);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(a.fogColor).lerp(b.fogColor, smoothT);
      this.scene.fog.density = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, smoothT);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(a.fogColor).lerp(b.fogColor, smoothT);
    }

    const uFocus = this.dofMaterial.uniforms['uFocusDist'];
    if (uFocus && typeof uFocus.value === 'number') {
      uFocus.value = THREE.MathUtils.lerp(uFocus.value, focusDistance, 0.08);
    }

    const uMaxBlur = this.dofMaterial.uniforms['uMaxBlur'];
    const uAperture = this.dofMaterial.uniforms['uAperture'];

    if (!this.isEnteredState) {
      const e = this.preloaderFormT * this.preloaderFormT * (3 - 2 * this.preloaderFormT);
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.56, 1.08, e);
      this.sunLight.intensity = THREE.MathUtils.lerp(0.62, 2.45, e);
      this.sunLight.color.lerpColors(PRELOADER_TWILIGHT_COLOR, PRELOADER_GOLD_COLOR, e);
      this.fillLight.intensity = THREE.MathUtils.lerp(0.45, 1.0, e);

      if (uMaxBlur && typeof uMaxBlur.value === 'number') {
        uMaxBlur.value = THREE.MathUtils.lerp(4.6, 2.1, e);
      }
      if (uAperture && typeof uAperture.value === 'number') {
        uAperture.value = THREE.MathUtils.lerp(0.082, 0.042, e);
      }
    } else {
      const targetBlur = THREE.MathUtils.lerp(a.blurVeil, b.blurVeil, smoothT);
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
        this.renderer.toneMappingExposure,
        1.07,
        0.08
      );
      if (uMaxBlur && typeof uMaxBlur.value === 'number') {
        uMaxBlur.value = THREE.MathUtils.lerp(uMaxBlur.value, targetBlur, 0.08);
      }
      if (uAperture && typeof uAperture.value === 'number') {
        uAperture.value = THREE.MathUtils.lerp(uAperture.value, 0.042, 0.08);
      }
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
    this.envTexture.dispose();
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
    if (!this.waterObject || !this.waterMaterial) {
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

    this.waterObject.visible = false;
    this.renderer.setRenderTarget(this.reflectionTarget);
    this.renderer.render(this.scene, this.reflectionCamera);
    this.waterObject.visible = true;
  }

  private tick(): void {
    if (this.isDisposed) {
      return;
    }

    this.rafId = window.requestAnimationFrame(this.tickBound);

    const rawDelta = this.clock.getDelta();
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = this.clock.elapsedTime;

    this.sunLight.position.set(
      this.currentSunOffset.x,
      this.currentSunOffset.y,
      this.camera.position.z + this.currentSunOffset.z
    );
    this.sunLight.target.position.set(0, 1.5, this.camera.position.z - 8);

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
