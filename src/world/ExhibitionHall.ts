import * as THREE from 'three';
import { ARCHIVE_WORKS, type ArchiveWork } from '../data/archiveWorks';
import { SHADERS } from '../shaders';
import { ArtworkTexture } from './ArtworkTexture';
import type { ProceduralMaterials } from './ProceduralMaterials';

function createBeveledBeamGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.025
): THREE.ExtrudeGeometry {
  const hw = Math.max(width * 0.5 - bevel, 0.01);
  const hh = Math.max(height * 0.5 - bevel, 0.01);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, -hh);
  shape.lineTo(hw, -hh);
  shape.lineTo(hw, hh);
  shape.lineTo(-hw, hh);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(depth - bevel * 2, 0.01),
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createOrnateFrameMoldingGeometry(
  outerW: number,
  outerH: number,
  innerW: number,
  innerH: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-outerW * 0.5, -outerH * 0.5);
  shape.lineTo(outerW * 0.5, -outerH * 0.5);
  shape.lineTo(outerW * 0.5, outerH * 0.5);
  shape.lineTo(-outerW * 0.5, outerH * 0.5);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(-innerW * 0.5, -innerH * 0.5);
  hole.lineTo(innerW * 0.5, -innerH * 0.5);
  hole.lineTo(innerW * 0.5, innerH * 0.5);
  hole.lineTo(-innerW * 0.5, innerH * 0.5);
  hole.closePath();
  shape.holes.push(hole);

  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 3,
  });
}

export interface ExhibitionWorkHandle {
  work: ArchiveWork;
  texture: ArtworkTexture;
  frameGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  livingMaterial: THREE.ShaderMaterial;
}

export class ExhibitionHall {
  public readonly root = new THREE.Group();
  private readonly materials: ProceduralMaterials;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly workHandles = new Map<string, ExhibitionWorkHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly floorY = 1.85;

  constructor(scene: THREE.Scene, materials: ProceduralMaterials) {
    this.root.name = 'act-iii-exhibition-hall';
    this.materials = materials;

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

  public raycastWork(ndc: THREE.Vector2, camera: THREE.Camera): ExhibitionWorkHandle | null {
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

  public update(
    delta: number,
    elapsed: number,
    activeWorkId: string | null = null,
    pointerNdcX = 0,
    pointerNdcY = 0
  ): void {
    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const inspectRate = 1 - Math.exp(-5.0 * dt);
    const parallaxRate = 1 - Math.exp(-7.5 * dt);

    for (const handle of this.workHandles.values()) {
      const mat = handle.livingMaterial;
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
      if (mat.uniforms['uInspectWeight']) {
        const target = handle.work.id === activeWorkId ? 1.0 : 0.0;
        mat.uniforms['uInspectWeight'].value = THREE.MathUtils.lerp(
          mat.uniforms['uInspectWeight'].value as number,
          target,
          inspectRate
        );
      }
      if (mat.uniforms['uParallax'] && mat.uniforms['uParallax'].value instanceof THREE.Vector2) {
        const pVec = mat.uniforms['uParallax'].value;
        pVec.x = THREE.MathUtils.lerp(pVec.x, pointerNdcX, parallaxRate);
        pVec.y = THREE.MathUtils.lerp(pVec.y, pointerNdcY, parallaxRate);
      }
    }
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
    const startZ = -148;
    const length = 44;
    const centerZ = startZ - length * 0.5;

    const travertineMat = this.materials.createSandstoneMaterial(0xebe3d4);
    const wallPlasterMat = this.materials.createSandstoneMaterial(0xf3ede1);
    const teakMat = this.materials.createTeakWoodMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);

    const floor = new THREE.Mesh(
      this.track(createBeveledBeamGeometry(13.6, 0.3, length, 0.03)),
      travertineMat
    );
    floor.position.set(0, this.floorY - 0.15, centerZ);
    floor.receiveShadow = true;
    this.root.add(floor);

    const wallGeo = this.track(createBeveledBeamGeometry(0.85, 6.8, length, 0.04));
    for (const side of [-5.8, 5.8]) {
      const wall = new THREE.Mesh(wallGeo, wallPlasterMat);
      wall.position.set(side, this.floorY + 3.4, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const portalShape = new THREE.Shape();
    portalShape.moveTo(-6.2, 0);
    portalShape.lineTo(6.2, 0);
    portalShape.lineTo(6.2, 6.8);
    portalShape.lineTo(-6.2, 6.8);
    portalShape.closePath();

    const opening = new THREE.Path();
    opening.moveTo(-3.2, 0);
    opening.lineTo(-3.2, 3.2);
    opening.absarc(0, 3.2, 3.2, Math.PI, 0, true);
    opening.lineTo(3.2, 0);
    opening.closePath();
    portalShape.holes.push(opening);

    const archGeo = this.track(
      new THREE.ExtrudeGeometry(portalShape, {
        depth: 0.55,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
        curveSegments: 36,
      })
    );

    const colGeo = this.track(new THREE.CylinderGeometry(0.24, 0.28, 5.4, 24));
    const capProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.32, 0),
      new THREE.Vector2(0.38, 0.14),
      new THREE.Vector2(0.26, 0.28),
      new THREE.Vector2(0.42, 0.42),
      new THREE.Vector2(0.001, 0.44),
    ];
    const capGeo = this.track(new THREE.LatheGeometry(capProfile, 32));

    for (let z = -150; z >= -188; z -= 7.6) {
      const arch = new THREE.Mesh(archGeo, wallPlasterMat);
      arch.position.set(0, this.floorY, z);
      arch.castShadow = true;
      arch.receiveShadow = true;
      this.root.add(arch);

      for (const side of [-4.4, 4.4]) {
        const col = new THREE.Mesh(colGeo, travertineMat);
        col.position.set(side, this.floorY + 2.7, z + 0.28);
        col.castShadow = true;
        col.receiveShadow = true;
        this.root.add(col);

        const cap = new THREE.Mesh(capGeo, brassMat);
        cap.position.set(side, this.floorY + 5.38, z + 0.28);
        this.root.add(cap);
      }
    }

    const endArch = new THREE.Mesh(archGeo, wallPlasterMat);
    endArch.position.set(0, this.floorY, -191.0);
    this.root.add(endArch);

    const horizonGlow = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(4.2, 48)),
      this.track(
        new THREE.MeshBasicMaterial({
          color: 0xf7ecd7,
        })
      )
    );
    horizonGlow.position.set(0, this.floorY + 3.0, -192.5);
    this.root.add(horizonGlow);

    const benchShape = new THREE.Shape();
    benchShape.moveTo(-0.52, -0.18);
    benchShape.lineTo(0.52, -0.18);
    benchShape.quadraticCurveTo(0.62, 0, 0.52, 0.18);
    benchShape.lineTo(-0.52, 0.18);
    benchShape.quadraticCurveTo(-0.62, 0, -0.52, -0.18);

    const benchTopGeo = this.track(
      new THREE.ExtrudeGeometry(benchShape, {
        depth: 3.1,
        bevelEnabled: true,
        bevelSize: 0.025,
        bevelThickness: 0.025,
        bevelSegments: 2,
      })
    );
    benchTopGeo.center();
    benchTopGeo.rotateX(Math.PI / 2);

    const legGeo = this.track(new THREE.CylinderGeometry(0.055, 0.04, 0.42, 16));

    for (const bz of [-158, -176]) {
      const benchGroup = new THREE.Group();
      benchGroup.position.set(0, this.floorY, bz);

      const seat = new THREE.Mesh(benchTopGeo, teakMat);
      seat.position.y = 0.46;
      seat.castShadow = true;
      seat.receiveShadow = true;
      benchGroup.add(seat);

      for (const lz of [-1.15, 1.15]) {
        for (const lx of [-0.32, 0.32]) {
          const leg = new THREE.Mesh(legGeo, brassMat);
          leg.position.set(lx, 0.21, lz);
          leg.castShadow = true;
          benchGroup.add(leg);
        }
      }
      this.root.add(benchGroup);
    }

    for (const lz of [-158, -174, -186]) {
      const wash = new THREE.PointLight(0xfff4de, 10, 28, 1.3);
      wash.position.set(0, this.floorY + 5.2, lz);
      this.root.add(wash);
    }
  }

  private buildFramedExhibition(): void {
    const teakMat = this.materials.createTeakWoodMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const matBoardMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf7f2e8,
        roughness: 0.9,
        metalness: 0.01,
      })
    );
    const lampBulbMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffe4b2 }));

    const outerMoldingGeo = this.track(
      createOrnateFrameMoldingGeometry(2.74, 2.14, 2.38, 1.78, 0.09)
    );
    const innerBrassGeo = this.track(
      createOrnateFrameMoldingGeometry(2.42, 1.82, 2.16, 1.56, 0.045)
    );
    const backingGeo = this.track(createBeveledBeamGeometry(2.48, 1.88, 0.03, 0.01));
    const artPlaneGeo = this.track(new THREE.PlaneGeometry(2.14, 1.56));

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.05, 0.02),
      new THREE.Vector3(0, 1.26, 0.14),
      new THREE.Vector3(0, 1.24, 0.36),
    ]);
    const armGeo = this.track(new THREE.TubeGeometry(armCurve, 16, 0.014, 10, false));
    const hoodGeo = this.track(new THREE.CylinderGeometry(0.036, 0.046, 0.92, 18));
    const bulbGeo = this.track(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 12));
    const hitGeo = this.track(createBeveledBeamGeometry(2.76, 2.16, 0.32, 0.02));
    const hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));

    const hallWorks = ARCHIVE_WORKS.slice(16);
    hallWorks.forEach((work, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const bay = Math.floor(index / 2);
      const zPos = -153.8 - bay * 7.6;

      const artTex = new ArtworkTexture(work);

      const frameGroup = new THREE.Group();
      frameGroup.position.set(side * 5.3, this.floorY + 2.2, zPos);
      frameGroup.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

      const outerFrame = new THREE.Mesh(outerMoldingGeo, teakMat);
      outerFrame.castShadow = true;
      outerFrame.receiveShadow = true;
      frameGroup.add(outerFrame);

      const brassFillet = new THREE.Mesh(innerBrassGeo, brassMat);
      brassFillet.position.z = 0.045;
      frameGroup.add(brassFillet);

      const matBoard = new THREE.Mesh(backingGeo, matBoardMat);
      matBoard.position.z = 0.035;
      frameGroup.add(matBoard);

      const artMat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.livingArtworkVert,
          fragmentShader: SHADERS.livingArtworkFrag,
          uniforms: {
            uMap: { value: artTex.texture },
            uTime: { value: 0 },
            uInspectWeight: { value: 0 },
            uParallax: { value: new THREE.Vector2(0, 0) },
          },
        })
      );
      const artMesh = new THREE.Mesh(artPlaneGeo, artMat);
      artMesh.position.z = 0.062;
      frameGroup.add(artMesh);

      const sconceArm = new THREE.Mesh(armGeo, brassMat);
      frameGroup.add(sconceArm);

      const hood = new THREE.Mesh(hoodGeo, brassMat);
      hood.rotation.z = Math.PI / 2;
      hood.position.set(0, 1.24, 0.36);
      frameGroup.add(hood);

      const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulb.rotation.z = Math.PI / 2;
      bulb.position.set(0, 1.21, 0.35);
      frameGroup.add(bulb);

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
        livingMaterial: artMat,
      });
    });
  }
}
