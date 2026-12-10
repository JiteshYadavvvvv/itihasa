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
    points.push(new THREE.Vector3(0.05, 2.05, 10.6));
    points.push(new THREE.Vector3(0.2, 1.95, 6.8));
  }

  epochs.forEach((epoch, idx) => {
    const swayX = idx % 2 === 0 ? 0.45 : -0.45;
    const heightY = 1.82 + (idx % 2) * 0.14;
    points.push(new THREE.Vector3(swayX * 0.4, heightY + 0.08, epoch.chamberZ + 4.4));
    points.push(new THREE.Vector3(swayX, heightY, epoch.chamberZ + 1.9));
  });

  const last = epochs[epochs.length - 1];
  if (last) {
    points.push(new THREE.Vector3(0.15, 2.05, last.chamberZ - 11));
    points.push(new THREE.Vector3(-0.35, 2.1, -124));
    points.push(new THREE.Vector3(0.35, 2.1, -135));
    points.push(new THREE.Vector3(0, 2.25, -142));
  }

  return points;
}

function buildDefaultLookAtPoints(epochs: readonly EpochSpec[]): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const first = epochs[0];
  if (first) {
    points.push(new THREE.Vector3(0, 1.85, 2.0));
    points.push(new THREE.Vector3(0, 1.55, -0.5));
  }

  epochs.forEach((epoch) => {
    const [, ay, az] = epoch.artifact.localPosition;
    points.push(new THREE.Vector3(0, ay, epoch.chamberZ + az));
    points.push(new THREE.Vector3(0, ay + 0.04, epoch.chamberZ + az - 3.2));
  });

  const last = epochs[epochs.length - 1];
  if (last) {
    points.push(new THREE.Vector3(0, 2.0, -122));
    points.push(new THREE.Vector3(-1.4, 2.15, -130));
    points.push(new THREE.Vector3(1.4, 2.15, -139));
    points.push(new THREE.Vector3(0, 2.2, -150));
  }

  return points;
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
  private sanctuaryActive = false;
  private sanctuaryBlend = 0;
  private readonly sanctuaryPos = new THREE.Vector3(0, 3.65, 11.2);
  private readonly sanctuaryLook = new THREE.Vector3(0, 0.45, -1.6);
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
      worldPosition.x + artifact.inspectOffset[0] + 0.35,
      worldPosition.y + artifact.inspectOffset[1],
      worldPosition.z + artifact.inspectOffset[2]
    );
    const lookAt = new THREE.Vector3(
      worldPosition.x + artifact.inspectLookOffset[0] + 0.36,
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

  public enterSanctuary(): void {
    this.inspectionTarget = null;
    this.sanctuaryActive = true;
  }

  public exitSanctuary(): void {
    this.sanctuaryActive = false;
  }

  public get isInSanctuary(): boolean {
    return this.sanctuaryActive;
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

    const targetSanctuary = this.sanctuaryActive ? 1 : 0;
    this.sanctuaryBlend = THREE.MathUtils.lerp(this.sanctuaryBlend, targetSanctuary, kAlpha);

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

    if (this.sanctuaryBlend > 0.01) {
      const sScale = this.reducedMotion ? 0 : 1;
      const sx = this.sanctuaryPos.x + this.pointerSmoothed.x * 0.75 * sScale;
      const sy = this.sanctuaryPos.y + this.pointerSmoothed.y * 0.35 * sScale;
      this.desiredPosScratch.set(sx, sy, this.sanctuaryPos.z);
      this.desiredLookScratch.set(
        this.sanctuaryLook.x + this.pointerSmoothed.x * 0.25 * sScale,
        this.sanctuaryLook.y + this.pointerSmoothed.y * 0.15 * sScale,
        this.sanctuaryLook.z
      );
    } else if (this.inspectionTarget) {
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
