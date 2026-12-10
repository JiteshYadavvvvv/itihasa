import * as THREE from 'three';

export type SilhouettePose =
  | 'waterBearer'
  | 'kneelingAttendant'
  | 'seatedScholar'
  | 'courtierArchitect'
  | 'marchingFigure'
  | 'modernObserver';

export interface FigurePlacement {
  pose: SilhouettePose;
  position: readonly [number, number, number];
  rotationY: number;
  scale?: number;
  tint?: number;
}

function buildSilhouetteShape(pose: SilhouettePose): THREE.Shape {
  const s = new THREE.Shape();

  switch (pose) {
    case 'waterBearer': {
      s.moveTo(-0.14, 0);
      s.lineTo(0.14, 0);
      s.quadraticCurveTo(0.16, 0.45, 0.12, 0.92);
      s.quadraticCurveTo(0.22, 1.18, 0.14, 1.38);
      s.quadraticCurveTo(0.26, 1.48, 0.25, 1.62);
      s.quadraticCurveTo(0.19, 1.72, 0.09, 1.64);
      s.quadraticCurveTo(0.08, 1.76, 0, 1.78);
      s.quadraticCurveTo(-0.09, 1.76, -0.09, 1.56);
      s.quadraticCurveTo(-0.18, 1.38, -0.15, 0.96);
      s.quadraticCurveTo(-0.16, 0.45, -0.14, 0);
      break;
    }

    case 'kneelingAttendant': {
      s.moveTo(-0.34, 0);
      s.lineTo(0.28, 0);
      s.quadraticCurveTo(0.32, 0.28, 0.18, 0.56);
      s.quadraticCurveTo(0.24, 0.82, 0.14, 0.98);
      s.quadraticCurveTo(0.06, 1.12, -0.03, 1.08);
      s.quadraticCurveTo(-0.12, 1.02, -0.14, 0.78);
      s.quadraticCurveTo(-0.24, 0.44, -0.34, 0);
      break;
    }

    case 'seatedScholar': {
      s.moveTo(-0.42, 0);
      s.lineTo(0.42, 0);
      s.quadraticCurveTo(0.44, 0.18, 0.26, 0.34);
      s.quadraticCurveTo(0.22, 0.66, 0.15, 0.86);
      s.quadraticCurveTo(0.09, 1.04, 0, 1.06);
      s.quadraticCurveTo(-0.09, 1.04, -0.15, 0.86);
      s.quadraticCurveTo(-0.22, 0.66, -0.26, 0.34);
      s.quadraticCurveTo(-0.44, 0.18, -0.42, 0);
      break;
    }

    case 'courtierArchitect': {
      s.moveTo(-0.24, 0);
      s.lineTo(0.24, 0);
      s.quadraticCurveTo(0.22, 0.52, 0.14, 1.12);
      s.quadraticCurveTo(0.18, 1.38, 0.11, 1.54);
      s.quadraticCurveTo(0.12, 1.72, 0, 1.76);
      s.quadraticCurveTo(-0.12, 1.72, -0.11, 1.54);
      s.quadraticCurveTo(-0.18, 1.38, -0.14, 1.12);
      s.quadraticCurveTo(-0.22, 0.52, -0.24, 0);
      break;
    }

    case 'marchingFigure': {
      s.moveTo(-0.26, 0);
      s.lineTo(-0.08, 0);
      s.lineTo(0.02, 0.42);
      s.lineTo(0.14, 0);
      s.lineTo(0.28, 0);
      s.quadraticCurveTo(0.18, 0.54, 0.14, 1.02);
      s.quadraticCurveTo(0.2, 1.28, 0.1, 1.44);
      s.quadraticCurveTo(0.1, 1.62, 0, 1.65);
      s.quadraticCurveTo(-0.1, 1.62, -0.1, 1.44);
      s.quadraticCurveTo(-0.18, 1.24, -0.14, 0.88);
      s.quadraticCurveTo(-0.2, 0.44, -0.26, 0);
      break;
    }

    case 'modernObserver': {
      s.moveTo(-0.14, 0);
      s.lineTo(-0.03, 0);
      s.lineTo(0, 0.72);
      s.lineTo(0.04, 0);
      s.lineTo(0.15, 0);
      s.quadraticCurveTo(0.16, 0.74, 0.13, 1.36);
      s.quadraticCurveTo(0.09, 1.52, 0.08, 1.66);
      s.quadraticCurveTo(0, 1.76, -0.09, 1.66);
      s.quadraticCurveTo(-0.12, 1.46, -0.14, 1.28);
      s.quadraticCurveTo(-0.16, 0.72, -0.14, 0);
      break;
    }
  }

  s.closePath();
  return s;
}

export class HumanPresenceGroup {
  public readonly group = new THREE.Group();
  private readonly bumpMap: THREE.Texture;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly geometries = new Map<SilhouettePose, THREE.ExtrudeGeometry>();
  private readonly animatedFigures: Array<{
    mesh: THREE.Mesh;
    baseY: number;
    phase: number;
    amplitude: number;
  }> = [];

  constructor(bumpMap: THREE.Texture) {
    this.bumpMap = bumpMap;
  }

  public addFigures(
    parent: THREE.Group,
    placements: readonly FigurePlacement[],
    defaultColor = 0x877d6f
  ): void {
    placements.forEach((p, idx) => {
      const geo = this.getOrCreateGeometry(p.pose);
      const mat = new THREE.MeshStandardMaterial({
        color: p.tint ?? defaultColor,
        roughness: 0.88,
        metalness: 0.04,
        bumpMap: this.bumpMap,
        bumpScale: 0.015,
      });
      this.disposables.push(mat);

      const mesh = new THREE.Mesh(geo, mat);
      const s = p.scale ?? 1;
      mesh.scale.setScalar(s);
      mesh.position.set(p.position[0], p.position[1], p.position[2]);
      mesh.rotation.y = p.rotationY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;

      parent.add(mesh);

      this.animatedFigures.push({
        mesh,
        baseY: p.position[1],
        phase: idx * 1.15,
        amplitude: p.pose === 'marchingFigure' ? 0.012 : 0.004,
      });
    });
  }

  public update(elapsed: number, scrollVelocity: number): void {
    const marchBoost = 1 + Math.min(Math.abs(scrollVelocity) * 0.08, 1.2);
    for (const fig of this.animatedFigures) {
      fig.mesh.position.y =
        fig.baseY + Math.sin(elapsed * 1.4 * marchBoost + fig.phase) * fig.amplitude;
    }
  }

  public dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.geometries.clear();
    this.animatedFigures.length = 0;
  }

  private getOrCreateGeometry(pose: SilhouettePose): THREE.ExtrudeGeometry {
    const existing = this.geometries.get(pose);
    if (existing) {
      return existing;
    }

    const shape = buildSilhouetteShape(pose);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.09,
      bevelEnabled: true,
      bevelSize: 0.016,
      bevelThickness: 0.016,
      bevelSegments: 2,
      curveSegments: 16,
    });
    geo.translate(0, 0, -0.045);
    this.geometries.set(pose, geo);
    this.disposables.push(geo);
    return geo;
  }
}
