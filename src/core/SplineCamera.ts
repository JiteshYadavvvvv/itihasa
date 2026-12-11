import * as THREE from 'three';
import { type ArtifactSpec } from '../data/epochs';

export interface InspectionTarget {
  artifactId: string;
  cameraPosition: THREE.Vector3;
  lookAt: THREE.Vector3;
}

export interface SplineCameraOptions {
  camera: THREE.PerspectiveCamera;
  positionPoints?: THREE.Vector3[];
  lookAtPoints?: THREE.Vector3[];
  progressDamping?: number;
  transformDamping?: number;
  takeoverDamping?: number;
  parallaxStrength?: { x: number; y: number };
}

function dampFactor(lambda: number, delta: number): number {
  return 1 - Math.exp(-lambda * Math.max(delta, 0));
}

function buildContinuousPositionPoints(): THREE.Vector3[] {
  return [
    new THREE.Vector3(0.0, 2.15, 13.6),
    new THREE.Vector3(0.04, 2.02, 10.2),
    new THREE.Vector3(0.04, 1.94, 7.4),
    new THREE.Vector3(0.0, 1.9, 2.6),
    new THREE.Vector3(-0.04, 1.86, -9.0),

    new THREE.Vector3(0.45, 1.86, -21.5),
    new THREE.Vector3(-0.15, 1.88, -32.0),
    new THREE.Vector3(-0.45, 1.88, -41.5),
    new THREE.Vector3(0.12, 1.86, -52.0),
    new THREE.Vector3(0.45, 1.86, -61.5),
    new THREE.Vector3(-0.12, 1.88, -72.0),
    new THREE.Vector3(-0.45, 1.86, -81.5),
    new THREE.Vector3(0.0, 1.95, -93.0),

    new THREE.Vector3(-0.35, 2.35, -104.0),
    new THREE.Vector3(-1.35, 2.75, -116.5),
    new THREE.Vector3(0.45, 2.85, -128.5),
    new THREE.Vector3(2.45, 3.65, -141.0),
    new THREE.Vector3(0.65, 3.85, -148.0),

    new THREE.Vector3(-0.35, 3.9, -155.5),
    new THREE.Vector3(0.35, 3.92, -168.0),
    new THREE.Vector3(0.0, 3.98, -181.5),
  ];
}

function buildContinuousLookAtPoints(): THREE.Vector3[] {
  return [
    new THREE.Vector3(0, 2.4, 5.8),
    new THREE.Vector3(0, 2.1, 4.2),
    new THREE.Vector3(0, 1.88, 1.5),
    new THREE.Vector3(0, 1.72, -6.5),
    new THREE.Vector3(-0.6, 1.62, -22.0),

    new THREE.Vector3(-1.45, 1.52, -24.5),
    new THREE.Vector3(0.0, 1.56, -37.0),
    new THREE.Vector3(1.45, 1.56, -44.5),
    new THREE.Vector3(0.0, 1.56, -57.0),
    new THREE.Vector3(-1.45, 1.56, -64.5),
    new THREE.Vector3(0.0, 1.56, -77.0),
    new THREE.Vector3(1.45, 1.54, -84.5),
    new THREE.Vector3(0.0, 1.75, -106.0),

    new THREE.Vector3(-0.8, 1.65, -122.0),
    new THREE.Vector3(-1.2, 2.45, -135.5),
    new THREE.Vector3(1.85, 2.4, -135.0),
    new THREE.Vector3(0.85, 3.65, -152.0),
    new THREE.Vector3(0.0, 3.88, -158.0),

    new THREE.Vector3(-1.1, 3.95, -162.0),
    new THREE.Vector3(1.1, 3.98, -175.0),
    new THREE.Vector3(0.0, 4.15, -191.0),
  ];
}

export class SplineCamera {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly positionCurve: THREE.CatmullRomCurve3;
  public readonly lookAtCurve: THREE.CatmullRomCurve3;

  private readonly baseFov: number;
  private readonly inspectFov: number;
  private readonly progressDamping: number;
  private readonly transformDamping: number;
  private readonly takeoverDamping: number;
  public readonly parallaxStrength: { x: number; y: number };
  private reducedMotion = false;

  private targetProgress = 0;
  private smoothedProgress = 0;

  private readonly pointerTarget = new THREE.Vector2(0, 0);
  private readonly pointerSmoothed = new THREE.Vector2(0, 0);

  private readonly currentPosition = new THREE.Vector3();
  private readonly currentLookAt = new THREE.Vector3();
  private readonly splinePosScratch = new THREE.Vector3();
  private readonly splineLookScratch = new THREE.Vector3();
  private readonly desiredPosScratch = new THREE.Vector3();
  private readonly desiredLookScratch = new THREE.Vector3();
  private readonly rightScratch = new THREE.Vector3();
  private readonly forwardScratch = new THREE.Vector3();
  private readonly upScratch = new THREE.Vector3(0, 1, 0);

  private inspectionTarget: InspectionTarget | null = null;
  private takeoverWeight = 0;
  private preloaderPull = 1;
  private isDisposed = false;

  private readonly handlePointerMoveBound: (event: PointerEvent) => void;

  constructor(options: SplineCameraOptions) {
    this.camera = options.camera;
    this.baseFov = options.camera.fov;
    this.inspectFov = Math.max(28, this.baseFov - 6);
    this.progressDamping = options.progressDamping ?? 5.4;
    this.transformDamping = options.transformDamping ?? 7.0;
    this.takeoverDamping = options.takeoverDamping ?? 5.0;
    this.parallaxStrength = options.parallaxStrength ?? { x: 0.45, y: 0.24 };

    const posPoints = options.positionPoints ?? buildContinuousPositionPoints();
    const lookPoints = options.lookAtPoints ?? buildContinuousLookAtPoints();

    this.positionCurve = new THREE.CatmullRomCurve3(posPoints, false, 'catmullrom', 0.5);
    this.lookAtCurve = new THREE.CatmullRomCurve3(lookPoints, false, 'catmullrom', 0.5);

    this.positionCurve.getPointAt(0, this.currentPosition);
    this.lookAtCurve.getPointAt(0, this.currentLookAt);
    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);

    this.handlePointerMoveBound = this.handlePointerMove.bind(this);
    window.addEventListener('pointermove', this.handlePointerMoveBound, { passive: true });
  }

  public get isInspecting(): boolean {
    return this.inspectionTarget !== null;
  }

  public get activeArtifactId(): string | null {
    return this.inspectionTarget?.artifactId ?? null;
  }

  public get inspectionBlend(): number {
    return this.takeoverWeight;
  }

  public get progress(): number {
    return this.smoothedProgress;
  }

  public setProgress(progress: number): void {
    this.targetProgress = THREE.MathUtils.clamp(progress, 0, 1);
    if (this.reducedMotion) {
      this.smoothedProgress = this.targetProgress;
    }
  }

  public setPreloaderPull(formT: number, entered: boolean): void {
    if (entered) {
      this.preloaderPull = 1;
      return;
    }
    const clamped = THREE.MathUtils.clamp(formT, 0, 1);
    this.preloaderPull = 1 - Math.pow(1 - clamped, 2.4);
  }

  public setReducedMotion(enabled: boolean): void {
    this.reducedMotion = enabled;
    if (enabled) {
      this.smoothedProgress = this.targetProgress;
      this.pointerSmoothed.set(0, 0);
    }
  }

  public inspectArtifact(
    artifact: ArtifactSpec,
    worldPosition: THREE.Vector3
  ): void {
    const cameraPosition = new THREE.Vector3(
      worldPosition.x + artifact.inspectOffset[0],
      worldPosition.y + artifact.inspectOffset[1],
      worldPosition.z + artifact.inspectOffset[2]
    );
    const lookAt = new THREE.Vector3(
      worldPosition.x + artifact.inspectLookOffset[0],
      worldPosition.y + artifact.inspectLookOffset[1],
      worldPosition.z + artifact.inspectLookOffset[2]
    );

    this.inspectionTarget = {
      artifactId: artifact.id,
      cameraPosition,
      lookAt,
    };
  }

  public exitInspection(): void {
    this.inspectionTarget = null;
  }

  public update(delta: number): void {
    if (this.isDisposed) {
      return;
    }

    const pAlpha = this.reducedMotion ? 1 : dampFactor(this.progressDamping, delta);
    const tAlpha = this.reducedMotion ? 1 : dampFactor(this.transformDamping, delta);
    const kAlpha = this.reducedMotion ? 1 : dampFactor(this.takeoverDamping, delta);

    this.smoothedProgress = THREE.MathUtils.lerp(
      this.smoothedProgress,
      this.targetProgress,
      pAlpha
    );

    this.pointerSmoothed.lerp(this.pointerTarget, tAlpha);

    const targetTakeover = this.inspectionTarget ? 1 : 0;
    this.takeoverWeight = THREE.MathUtils.lerp(this.takeoverWeight, targetTakeover, kAlpha);

    const u = THREE.MathUtils.clamp(this.smoothedProgress, 0, 1);
    this.positionCurve.getPointAt(u, this.splinePosScratch);
    this.lookAtCurve.getPointAt(u, this.splineLookScratch);

    this.forwardScratch
      .subVectors(this.splineLookScratch, this.splinePosScratch)
      .normalize();
    this.rightScratch.crossVectors(this.forwardScratch, this.upScratch).normalize();

    const parallaxFade = this.reducedMotion ? 0 : 1 - this.takeoverWeight * 0.78;
    const offsetX = this.pointerSmoothed.x * this.parallaxStrength.x * parallaxFade;
    const offsetY = this.pointerSmoothed.y * this.parallaxStrength.y * parallaxFade;

    this.splinePosScratch.addScaledVector(this.rightScratch, offsetX);
    this.splinePosScratch.y += offsetY;
    this.splineLookScratch.addScaledVector(this.rightScratch, offsetX * 0.25);
    this.splineLookScratch.y += offsetY * 0.25;

    const pullRemaining = this.reducedMotion ? 0 : 1 - this.preloaderPull;
    if (pullRemaining > 0.001) {
      this.splinePosScratch.z += pullRemaining * 2.4;
      this.splinePosScratch.y += pullRemaining * 0.22;
    }

    if (this.inspectionTarget) {
      const inspectScale = this.reducedMotion ? 0 : 1;
      const inspectParallaxX = this.pointerSmoothed.x * 0.14 * inspectScale;
      const inspectParallaxY = this.pointerSmoothed.y * 0.08 * inspectScale;

      this.desiredPosScratch
        .copy(this.splinePosScratch)
        .lerp(this.inspectionTarget.cameraPosition, this.takeoverWeight);
      this.desiredPosScratch.x += inspectParallaxX * this.takeoverWeight;
      this.desiredPosScratch.y += inspectParallaxY * this.takeoverWeight;

      this.desiredLookScratch
        .copy(this.splineLookScratch)
        .lerp(this.inspectionTarget.lookAt, this.takeoverWeight);
    } else {
      this.desiredPosScratch.copy(this.splinePosScratch);
      this.desiredLookScratch.copy(this.splineLookScratch);
    }

    this.currentPosition.lerp(this.desiredPosScratch, tAlpha);
    this.currentLookAt.lerp(this.desiredLookScratch, tAlpha);

    const desiredFov = THREE.MathUtils.lerp(
      this.baseFov,
      this.inspectFov,
      this.takeoverWeight
    );
    if (Math.abs(this.camera.fov - desiredFov) > 0.01) {
      this.camera.fov = desiredFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    window.removeEventListener('pointermove', this.handlePointerMoveBound);
  }

  private handlePointerMove(event: PointerEvent): void {
    const w = window.innerWidth || 1;
    const h = window.innerHeight || 1;
    this.pointerTarget.x = (event.clientX / w) * 2 - 1;
    this.pointerTarget.y = -((event.clientY / h) * 2 - 1);
  }
}
