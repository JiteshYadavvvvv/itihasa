import * as THREE from 'three';
import { CURATED_WORKS, type CuratedWork } from '../data/works';
import { ArtworkTexture } from './ArtworkTexture';
import { createStoneNormalTexture } from './ProceduralTextures';

export interface ExhibitionWorkHandle {
  work: CuratedWork;
  texture: ArtworkTexture;
  frameGroup: THREE.Group;
  hitMesh: THREE.Mesh;
}

export class ExhibitionHall {
  public readonly root = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly workHandles = new Map<string, ExhibitionWorkHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly plasterBump: THREE.Texture;
  private readonly stoneNormal: THREE.CanvasTexture;

  constructor(scene: THREE.Scene) {
    this.root.name = 'act-iii-exhibition-hall';

    const loader = new THREE.TextureLoader();
    this.plasterBump = this.track(loader.load('/textures/plaster_bump.png'));
    this.plasterBump.wrapS = THREE.RepeatWrapping;
    this.plasterBump.wrapT = THREE.RepeatWrapping;
    this.plasterBump.repeat.set(4, 4);

    this.stoneNormal = this.track(createStoneNormalTexture(512));

    this.buildHallArchitecture();
    this.buildFramedExhibition();

    scene.add(this.root);
  }

  public getAllWorkHandles(): ExhibitionWorkHandle[] {
    return Array.from(this.workHandles.values());
  }

  public getWorkHandle(workId: string): ExhibitionWorkHandle | undefined {
    return this.workHandles.get(workId);
  }

  public raycastWork(
    ndc: THREE.Vector2,
    camera: THREE.Camera
  ): ExhibitionWorkHandle | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    const first = hits[0];
    if (!first) {
      return null;
    }
    const workId = first.object.userData['workId'];
    if (typeof workId !== 'string') {
      return null;
    }
    return this.workHandles.get(workId) ?? null;
  }

  public dispose(): void {
    for (const handle of this.workHandles.values()) {
      handle.texture.dispose();
    }
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.workHandles.clear();
    this.hitMeshes.length = 0;
    this.root.clear();
  }

  private track<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private buildHallArchitecture(): void {
    const startZ = -116;
    const length = 34;
    const centerZ = startZ - length * 0.5;

    const floorMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd8cfc0,
        roughness: 0.85,
        metalness: 0.04,
        bumpMap: this.plasterBump,
        bumpScale: 0.018,
        normalMap: this.stoneNormal,
        normalScale: new THREE.Vector2(0.35, 0.35),
      })
    );
    const wallMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xece5d7,
        roughness: 0.9,
        metalness: 0.02,
        bumpMap: this.plasterBump,
        bumpScale: 0.022,
      })
    );

    const floor = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(14, length)),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.05, centerZ);
    floor.receiveShadow = true;
    this.root.add(floor);

    const wallGeo = this.track(new THREE.BoxGeometry(0.8, 6.2, length));
    for (const side of [-5.5, 5.5]) {
      const wall = new THREE.Mesh(wallGeo, wallMat);
      wall.position.set(side, 3.1, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const endWall = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(11.8, 6.2, 0.8)),
      wallMat
    );
    endWall.position.set(0, 3.1, startZ - length);
    endWall.receiveShadow = true;
    this.root.add(endWall);

    const benchMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5c432e,
        roughness: 0.72,
        metalness: 0.06,
      })
    );
    const benchGeo = this.track(new THREE.BoxGeometry(1.1, 0.44, 3.2));
    for (const bz of [-125, -137]) {
      const bench = new THREE.Mesh(benchGeo, benchMat);
      bench.position.set(0, 0.27, bz);
      bench.castShadow = true;
      bench.receiveShadow = true;
      this.root.add(bench);
    }

    for (const lz of [-122, -132, -142]) {
      const ceilingWash = new THREE.PointLight(0xfff4df, 14, 24, 1.4);
      ceilingWash.position.set(0, 5.2, lz);
      this.root.add(ceilingWash);
    }
  }

  private buildFramedExhibition(): void {
    const teakMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x3b2a1c,
        roughness: 0.65,
        metalness: 0.08,
      })
    );
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xa68351,
        roughness: 0.34,
        metalness: 0.82,
      })
    );
    const matBoardMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf7f2e8,
        roughness: 0.92,
        metalness: 0.01,
      })
    );

    const outerFrameGeo = this.track(new THREE.BoxGeometry(2.68, 2.08, 0.09));
    const matGeo = this.track(new THREE.BoxGeometry(2.44, 1.84, 0.03));
    const artPlaneGeo = this.track(new THREE.PlaneGeometry(2.08, 1.56));
    const hoodGeo = this.track(new THREE.BoxGeometry(1.1, 0.06, 0.24));
    const hitGeo = this.track(new THREE.BoxGeometry(2.7, 2.1, 0.35));
    const hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));

    CURATED_WORKS.forEach((work, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const bay = Math.floor(index / 2);
      const zPos = -121 - bay * 6.5;

      const artTex = new ArtworkTexture(work);

      const frameGroup = new THREE.Group();
      frameGroup.position.set(side * 4.98, 2.25, zPos);
      frameGroup.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

      const outerFrame = new THREE.Mesh(outerFrameGeo, teakMat);
      outerFrame.castShadow = true;
      outerFrame.receiveShadow = true;
      frameGroup.add(outerFrame);

      const matBoard = new THREE.Mesh(matGeo, matBoardMat);
      matBoard.position.z = 0.048;
      frameGroup.add(matBoard);

      const artMat = this.track(
        new THREE.MeshStandardMaterial({
          map: artTex.texture,
          roughness: 0.68,
          metalness: 0.02,
        })
      );
      const artMesh = new THREE.Mesh(artPlaneGeo, artMat);
      artMesh.position.z = 0.068;
      frameGroup.add(artMesh);

      const hood = new THREE.Mesh(hoodGeo, brassMat);
      hood.position.set(0, 1.22, 0.18);
      frameGroup.add(hood);

      const spot = new THREE.PointLight(0xffe1ae, 6.2, 8.5, 1.6);
      spot.position.set(0, 1.12, 0.85);
      frameGroup.add(spot);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.z = 0.1;
      hitMesh.userData = { workId: work.id };
      frameGroup.add(hitMesh);
      this.hitMeshes.push(hitMesh);

      this.root.add(frameGroup);
      this.workHandles.set(work.id, {
        work,
        texture: artTex,
        frameGroup,
        hitMesh,
      });
    });
  }
}

