import * as THREE from 'three';

/**
 * Minimal architectural scene anchored to the ITIHASA color tokens:
 * obsidian ground, sandstone/antique-gold monolith, and blueprint meridian grid.
 */
export class MonolithScene {
  public readonly group = new THREE.Group();
  private readonly monolith: THREE.Mesh;
  private readonly wireframe: THREE.LineSegments;
  private readonly grid: THREE.GridHelper;

  constructor(scene: THREE.Scene) {
    const ambient = new THREE.AmbientLight(0xede6d6, 0.35);
    const keyLight = new THREE.DirectionalLight(0xe6b86a, 2.2);
    keyLight.position.set(4, 7, 5);
    const rimLight = new THREE.PointLight(0x4cc9f0, 3.2, 24);
    rimLight.position.set(-4, 2.5, -3);

    this.group.add(ambient, keyLight, rimLight);

    const geometry = new THREE.BoxGeometry(1.6, 3.4, 0.9);
    const material = new THREE.MeshStandardMaterial({
      color: 0xc89656,
      metalness: 0.45,
      roughness: 0.38,
    });
    this.monolith = new THREE.Mesh(geometry, material);
    this.monolith.position.y = 1.7;

    const edges = new THREE.EdgesGeometry(geometry);
    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0x4cc9f0,
      transparent: true,
      opacity: 0.55,
    });
    this.wireframe = new THREE.LineSegments(edges, edgeMaterial);
    this.wireframe.scale.setScalar(1.004);
    this.monolith.add(this.wireframe);

    this.grid = new THREE.GridHelper(28, 28, 0x4cc9f0, 0x26262f);
    const gridMaterials = Array.isArray(this.grid.material)
      ? this.grid.material
      : [this.grid.material];
    for (const mat of gridMaterials) {
      mat.transparent = true;
      mat.opacity = 0.25;
    }

    this.group.add(this.monolith, this.grid);
    scene.add(this.group);
  }

  public update(elapsed: number, scrollProgress: number): void {
    this.monolith.rotation.y = elapsed * 0.14 + scrollProgress * Math.PI * 1.5;
    this.monolith.position.y = 1.7 + Math.sin(elapsed * 0.8) * 0.08;
  }

  public dispose(): void {
    this.monolith.geometry.dispose();
    (this.monolith.material as THREE.Material).dispose();
    this.wireframe.geometry.dispose();
    (this.wireframe.material as THREE.Material).dispose();
    this.grid.geometry.dispose();
    const gridMaterials = Array.isArray(this.grid.material)
      ? this.grid.material
      : [this.grid.material];
    for (const mat of gridMaterials) {
      mat.dispose();
    }
  }
}

