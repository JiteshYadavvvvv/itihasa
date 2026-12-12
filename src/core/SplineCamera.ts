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
    new THREE.Vector3(0.35, 1.9, -9.0),

    new THREE.Vector3(-0.35, 1.9, -19.5),
    new THREE.Vector3(0.35, 1.9, -30.5),
    new THREE.Vector3(-0.35, 1.9, -41.0),
    new THREE.Vector3(0.35, 1.9, -51.5),
    new THREE.Vector3(-0.35, 1.9, -62.0),
    new THREE.Vector3(0.35, 1.9, -72.5),
    new THREE.Vector3(-0.3, 1.9, -83.5),
    new THREE.Vector3(0.0, 1.95, -94.0),

    new THREE.Vector3(-0.35, 2.35, -104.0),
    new THREE.Vector3(-1.35, 2.75, -116.5),
    new THREE.Vector3(0.45, 2.85, -128.5),
    new THREE.Vector3(2.45, 3.65, -141.0),
    new THREE.Vector3(0.65, 3.85, -148.0),

    new THREE.Vector3(0.45, 3.9, -155.0),
    new THREE.Vector3(-0.45, 3.92, -169.0),
    new THREE.Vector3(0.0, 3.98, -184.0),
  ];
}

function buildContinuousLookAtPoints(): THREE.Vector3[] {
  return [
    new THREE.Vector3(0, 2.4, 5.8),
    new THREE.Vector3(0, 2.1, 4.2),
    new THREE.Vector3(0, 1.88, 1.5),
    new THREE.Vector3(0, 1.72, -6.5),
    new THREE.Vector3(-2.35, 2.18, -13.5),

    new THREE.Vector3(2.35, 2.18, -23.8),
    new THREE.Vector3(-2.35, 2.18, -34.2),
    new THREE.Vector3(2.35, 2.18, -44.8),
    new THREE.Vector3(-2.35, 2.18, -55.5),
    new THREE.Vector3(2.35, 2.18, -66.0),
    new THREE.Vector3(-2.35, 2.18, -76.5),
    new THREE.Vector3(2.35, 2.18, -87.0),
    new THREE.Vector3(0.0, 1.75, -102.0),

    new THREE.Vector3(-0.8, 1.65, -122.0),
    new THREE.Vector3(-1.2, 2.45, -135.5),
    new THREE.Vector3(1.5, 2.4, -136.0),
    new THREE.Vector3(0.85, 3.65, -152.0),
    new THREE.Vector3(-1.4, 3.88, -158.0),

    new THREE.Vector3(-2.45, 3.95, -161.5),
    new THREE.Vector3(2.45, 3.98, -176.5),
    new THREE.Vector3(0.0, 4.15, -193.0),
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
  private lastInspectionTarget: InspectionTarget | null = null;
  private takeoverWeight = 0;
  private preloaderPull = 1;
  private isDisposed = false;

  private readonly handlePointerMoveBound: (event: PointerEvent) => void;

  constructor(options: SplineCameraOptions) {
    this.camera = options.camera;
    this.baseFov = options.camera.fov;
    this.inspectFov = Math.max(28, this.baseFov - 7);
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

    const target: InspectionTarget = {
      artifactId: artifact.id,
      cameraPosition,
      lookAt,
    };
    this.inspectionTarget = target;
    this.lastInspectionTarget = target;
  }

  public inspectFrame(
    workId: string,
    frameWorldPos: THREE.Vector3,
    frameForwardNormal: THREE.Vector3,
    distance = 2.6
  ): void {
    const cameraPosition = frameWorldPos
      .clone()
      .addScaledVector(frameForwardNormal, distance);
    cameraPosition.y = frameWorldPos.y + 0.04;

    const lookAt = frameWorldPos.clone();
    lookAt.y -= 0.04;

    const target: InspectionTarget = {
      artifactId: workId,
      cameraPosition,
      lookAt,
    };
    this.inspectionTarget = target;
    this.lastInspectionTarget = target;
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

    const activeTarget = this.inspectionTarget ?? (this.takeoverWeight > 0.01 ? this.lastInspectionTarget : null);
    if (activeTarget) {
      const inspectScale = this.reducedMotion ? 0 : 1;
      const inspectParallaxX = this.pointerSmoothed.x * 0.14 * inspectScale;
      const inspectParallaxY = this.pointerSmoothed.y * 0.08 * inspectScale;

      this.desiredPosScratch
        .copy(this.splinePosScratch)
        .lerp(activeTarget.cameraPosition, this.takeoverWeight);
      this.desiredPosScratch.x += inspectParallaxX * this.takeoverWeight;
      this.desiredPosScratch.y += inspectParallaxY * this.takeoverWeight;

      this.desiredLookScratch
        .copy(this.splineLookScratch)
        .lerp(activeTarget.lookAt, this.takeoverWeight);
    } else {
      this.lastInspectionTarget = null;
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
