import * as THREE from 'three';
import { EPOCHS, type ArtifactSpec, type EpochSpec } from '../data/epochs';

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

function buildDefaultPositionPoints(epochs: readonly EpochSpec[]): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const first = epochs[0];
  if (first) {
    points.push(new THREE.Vector3(0, 2.35, first.chamberZ + 9.5));
  }

  epochs.forEach((epoch, idx) => {
    const swayX = idx % 2 === 0 ? -1.15 : 1.15;
    const heightY = 1.9 + (idx % 3) * 0.25;
    // Approach & hero framing inside each chamber
    points.push(new THREE.Vector3(swayX * 0.45, heightY + 0.15, epoch.chamberZ + 4.8));
    points.push(new THREE.Vector3(swayX, heightY, epoch.chamberZ + 2.2));
  });

  const last = epochs[epochs.length - 1];
  if (last) {
    points.push(new THREE.Vector3(0, 2.5, last.chamberZ - 2.6));
  }

  return points;
}

function buildDefaultLookAtPoints(epochs: readonly EpochSpec[]): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const first = epochs[0];
  if (first) {
    points.push(new THREE.Vector3(0, 1.5, first.chamberZ));
  }

  epochs.forEach((epoch) => {
    const [, ay, az] = epoch.artifact.localPosition;
    points.push(new THREE.Vector3(0, ay, epoch.chamberZ + az));
    points.push(new THREE.Vector3(0, ay + 0.05, epoch.chamberZ + az - 2.4));
  });

  const last = epochs[epochs.length - 1];
  if (last) {
    points.push(new THREE.Vector3(0, 2.1, last.chamberZ - 9));
  }

  return points;
}

/**
 * Scroll-driven CatmullRomCurve3 camera rig with frame-rate-independent damping,
 * pointer parallax, and smooth camera takeover/return for artifact inspection.
 */
export class SplineCamera {
  public readonly camera: THREE.PerspectiveCamera;
  public readonly positionCurve: THREE.CatmullRomCurve3;
  public readonly lookAtCurve: THREE.CatmullRomCurve3;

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
  private isDisposed = false;

  private readonly handlePointerMoveBound: (event: PointerEvent) => void;

  constructor(options: SplineCameraOptions) {
    this.camera = options.camera;
    this.progressDamping = options.progressDamping ?? 6.5;
    this.transformDamping = options.transformDamping ?? 8.0;
    this.takeoverDamping = options.takeoverDamping ?? 5.5;
    this.parallaxStrength = options.parallaxStrength ?? { x: 0.55, y: 0.32 };

    const posPoints = options.positionPoints ?? buildDefaultPositionPoints(EPOCHS);
    const lookPoints = options.lookAtPoints ?? buildDefaultLookAtPoints(EPOCHS);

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

    // Evaluate spline at damped scroll progress
    const u = THREE.MathUtils.clamp(this.smoothedProgress, 0, 1);
    this.positionCurve.getPointAt(u, this.splinePosScratch);
    this.lookAtCurve.getPointAt(u, this.splineLookScratch);

    // Compute camera-relative parallax basis along the spline
    this.forwardScratch
      .subVectors(this.splineLookScratch, this.splinePosScratch)
      .normalize();
    this.rightScratch.crossVectors(this.forwardScratch, this.upScratch).normalize();

    const parallaxFade = this.reducedMotion ? 0 : 1 - this.takeoverWeight * 0.75;
    const offsetX = this.pointerSmoothed.x * this.parallaxStrength.x * parallaxFade;
    const offsetY = this.pointerSmoothed.y * this.parallaxStrength.y * parallaxFade;

    this.splinePosScratch.addScaledVector(this.rightScratch, offsetX);
    this.splinePosScratch.y += offsetY;
    this.splineLookScratch.addScaledVector(this.rightScratch, offsetX * 0.25);
    this.splineLookScratch.y += offsetY * 0.25;

    if (this.inspectionTarget) {
      // Subtle micro-parallax even when inspecting
      const inspectScale = this.reducedMotion ? 0 : 1;
      const inspectParallaxX = this.pointerSmoothed.x * 0.16 * inspectScale;
      const inspectParallaxY = this.pointerSmoothed.y * 0.1 * inspectScale;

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

