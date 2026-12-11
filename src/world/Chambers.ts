import * as THREE from 'three';
import { ARCHIVE_WORKS, type ArchiveWork } from '../data/archiveWorks';
import { EPOCHS } from '../data/epochs';
import { SHADERS } from '../shaders';
import { ArtworkTexture } from './ArtworkTexture';
import type { ProceduralMaterials } from './ProceduralMaterials';
import { createFoliageSilhouetteTexture } from './ProceduralTextures';

export interface GalleryWorkHandle {
  work: ArchiveWork;
  texture: ArtworkTexture;
  frameGroup: THREE.Group;
  hitMesh: THREE.Mesh;
}

interface EraWaterStop {
  at: number;
  deep: THREE.Color;
  caustic: THREE.Color;
  edge: THREE.Color;
  beam: THREE.Color;
  dust: THREE.Color;
}

const ERA_PALETTE_STOPS: readonly EraWaterStop[] = [
  {
    at: 0.0,
    deep: new THREE.Color(0x0d1112),
    caustic: new THREE.Color(0xe6be7a),
    edge: new THREE.Color(0x6b5239),
    beam: new THREE.Color(0xffe1a6),
    dust: new THREE.Color(0xffe6b8),
  },
  {
    at: 0.22,
    deep: new THREE.Color(0x160e0a),
    caustic: new THREE.Color(0xe6a35c),
    edge: new THREE.Color(0x7c4f31),
    beam: new THREE.Color(0xffc67d),
    dust: new THREE.Color(0xffcfa0),
  },
  {
    at: 0.34,
    deep: new THREE.Color(0x130e09),
    caustic: new THREE.Color(0xf2bf6b),
    edge: new THREE.Color(0x7d5d38),
    beam: new THREE.Color(0xffb457),
    dust: new THREE.Color(0xffd28a),
  },
  {
    at: 0.45,
    deep: new THREE.Color(0x071519),
    caustic: new THREE.Color(0x6ec7b4),
    edge: new THREE.Color(0x3a5f58),
    beam: new THREE.Color(0xbde6da),
    dust: new THREE.Color(0xd2f0e6),
  },
  {
    at: 0.56,
    deep: new THREE.Color(0x11100e),
    caustic: new THREE.Color(0xdccaa6),
    edge: new THREE.Color(0x655e53),
    beam: new THREE.Color(0xf5ead6),
    dust: new THREE.Color(0xf3ebdc),
  },
  {
    at: 0.67,
    deep: new THREE.Color(0x0c131c),
    caustic: new THREE.Color(0xf0c27d),
    edge: new THREE.Color(0x6a523e),
    beam: new THREE.Color(0xffe1a6),
    dust: new THREE.Color(0xffe6b8),
  },
];

function createBeveledBeamGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.028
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
    bevelSize: 0.016,
    bevelThickness: 0.016,
    bevelSegments: 2,
  });
}

export class Chambers {
  public readonly root = new THREE.Group();
  public readonly waterGroup = new THREE.Group();
  public readonly waterMaterial: THREE.ShaderMaterial;

  private readonly materials: ProceduralMaterials;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly waterInteractMeshes: THREE.Mesh[] = [];
  private readonly workHandles = new Map<string, GalleryWorkHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly ripples: THREE.Vector4[];

  private dustMaterial: THREE.ShaderMaterial | null = null;
  private readonly foliageMaterials: THREE.ShaderMaterial[] = [];
  private readonly heroFoliageEntries: Array<{
    material: THREE.ShaderMaterial;
    targetOpacity: number;
  }> = [];
  private readonly sunbeamMaterials: THREE.ShaderMaterial[] = [];
  private readonly heroSunbeamEntries: Array<{
    material: THREE.ShaderMaterial;
    targetIntensity: number;
  }> = [];
  private readonly jharokhaLights: THREE.PointLight[] = [];
  private readonly jharokhaGlowMats: THREE.MeshBasicMaterial[] = [];
  private leftDoorPivot: THREE.Group | null = null;
  private rightDoorPivot: THREE.Group | null = null;
  private doorGapLight: THREE.SpotLight | null = null;
  private doorOpenAngle = 0;
  private targetDoorAngle = 0;
  private readonly khadiMaterials: THREE.ShaderMaterial[] = [];
  private readonly eraPortals: Array<{ material: THREE.ShaderMaterial; zPosition: number }> = [];
  private readonly diyas: Array<{
    group: THREE.Group;
    baseY: number;
    phase: number;
  }> = [];

  private rippleCursor = 0;
  private currentElapsed = 0;

  constructor(
    scene: THREE.Scene,
    materials: ProceduralMaterials,
    maxDpr = 2
  ) {
    this.root.name = 'gallery-corridor';
    this.materials = materials;
    this.ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -100, 0));

    this.waterMaterial = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.waterVert,
        fragmentShader: SHADERS.waterFrag,
        uniforms: {
          uTime: { value: 0 },
          uRippleAmplitude: { value: 0.017 },
          uReflectionMatrix: { value: new THREE.Matrix4() },
          uReflectionMap: { value: null },
          uHasReflection: { value: 0 },
          uRipples: { value: this.ripples },
          uDeepColor: { value: new THREE.Color(0x0b1113) },
          uCausticColor: { value: new THREE.Color(0xe6be7a) },
          uEdgeColor: { value: new THREE.Color(0x6b5239) },
          uPlungePoint: { value: new THREE.Vector3(-1.4, -135.2, 1.0) },
        },
        transparent: true,
      })
    );

    this.buildSkyDome();
    this.buildHeroHaveliCourtyard();
    this.buildCorridorArchitecture();
    this.buildWaterChannel();
    this.buildFloatingDiyas();
    this.buildHangingFoliage();
    this.buildSunbeams();
    this.buildDustMotes(maxDpr);
    this.buildEraPortals();
    this.buildEpochDetails();
    this.buildCorridorFramedGallery();

    this.root.add(this.waterGroup);

    scene.add(this.root);
  }

  public getWaterSurface(): {
    object: THREE.Object3D;
    material: THREE.ShaderMaterial;
    height: number;
  } {
    return {
      object: this.waterGroup,
      material: this.waterMaterial,
      height: 0.04,
    };
  }

  public registerWaterInteractionMesh(mesh: THREE.Mesh): void {
    this.waterInteractMeshes.push(mesh);
  }

  public raycastWater(ndc: THREE.Vector2, camera: THREE.Camera): THREE.Vector3 | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hits = this.raycaster.intersectObjects(this.waterInteractMeshes, false);
    return hits[0]?.point ?? null;
  }

  public spawnRipple(worldX: number, worldZ: number, strength = 0.048): void {
    const slot = this.ripples[this.rippleCursor];
    if (slot) {
      slot.set(worldX, worldZ, this.currentElapsed, strength);
    }
    this.rippleCursor = (this.rippleCursor + 1) % this.ripples.length;
  }

  public raycastWork(ndc: THREE.Vector2, camera: THREE.Camera): GalleryWorkHandle | null {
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

  public setEraAtmosphere(progress: number): void {
    const clamped = Math.min(Math.max(progress, 0), 1);
    let a = ERA_PALETTE_STOPS[0]!;
    let b = ERA_PALETTE_STOPS[ERA_PALETTE_STOPS.length - 1]!;
    let t = 0;

    for (let i = 0; i < ERA_PALETTE_STOPS.length - 1; i++) {
      const curr = ERA_PALETTE_STOPS[i]!;
      const next = ERA_PALETTE_STOPS[i + 1]!;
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

    const s = t * t * (3 - 2 * t);
    const deep = this.waterMaterial.uniforms['uDeepColor']?.value;
    const caustic = this.waterMaterial.uniforms['uCausticColor']?.value;
    const edge = this.waterMaterial.uniforms['uEdgeColor']?.value;

    if (deep instanceof THREE.Color) deep.copy(a.deep).lerp(b.deep, s);
    if (caustic instanceof THREE.Color) caustic.copy(a.caustic).lerp(b.caustic, s);
    if (edge instanceof THREE.Color) edge.copy(a.edge).lerp(b.edge, s);

    if (this.dustMaterial) {
      const dCol = this.dustMaterial.uniforms['uDustColor']?.value;
      const aCol = this.dustMaterial.uniforms['uAccentColor']?.value;
      if (dCol instanceof THREE.Color) dCol.copy(a.dust).lerp(b.dust, s);
      if (aCol instanceof THREE.Color) aCol.copy(a.caustic).lerp(b.caustic, s);
    }

    for (let i = 2; i < this.sunbeamMaterials.length; i++) {
      const mat = this.sunbeamMaterials[i];
      const beamCol = mat?.uniforms['uBeamColor']?.value;
      if (beamCol instanceof THREE.Color) {
        beamCol.copy(a.beam).lerp(b.beam, s);
      }
    }
  }

  public setHeroReveal(formT: number): void {
    const t = THREE.MathUtils.clamp(formT, 0, 1);
    const eased = t * t * (3 - 2 * t);

    for (const entry of this.heroFoliageEntries) {
      if (entry.material.uniforms['uOpacity']) {
        entry.material.uniforms['uOpacity'].value = THREE.MathUtils.lerp(
          0.08,
          entry.targetOpacity,
          eased
        );
      }
    }

    for (const entry of this.heroSunbeamEntries) {
      if (entry.material.uniforms['uIntensity']) {
        entry.material.uniforms['uIntensity'].value = THREE.MathUtils.lerp(
          0.025,
          entry.targetIntensity,
          eased
        );
      }
    }

    for (const light of this.jharokhaLights) {
      light.intensity = THREE.MathUtils.lerp(1.4, 5.6, eased);
    }

    for (const mat of this.jharokhaGlowMats) {
      mat.color.setHex(0xffb456).multiplyScalar(THREE.MathUtils.lerp(0.35, 1.0, eased));
    }
  }

  public setGateState(entered: boolean, scrollProgress: number): void {
    if (!entered) {
      this.targetDoorAngle = 0;
      return;
    }
    const openNorm = THREE.MathUtils.clamp(scrollProgress / 0.13, 0, 1);
    const eased = openNorm * openNorm * (3 - 2 * openNorm);
    const degrees = THREE.MathUtils.lerp(25, 95, eased);
    this.targetDoorAngle = THREE.MathUtils.degToRad(degrees);
  }

  public update(
    delta: number,
    elapsed: number,
    scrollVelocity: number,
    cameraZ = 0
  ): void {
    this.currentElapsed = elapsed;

    if (this.waterMaterial.uniforms['uTime']) {
      this.waterMaterial.uniforms['uTime'].value = elapsed;
    }

    if (this.dustMaterial) {
      if (this.dustMaterial.uniforms['uTime']) {
        this.dustMaterial.uniforms['uTime'].value = elapsed;
      }
      if (this.dustMaterial.uniforms['uScrollVelocity']) {
        this.dustMaterial.uniforms['uScrollVelocity'].value = scrollVelocity;
      }
    }

    for (const mat of this.foliageMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const mat of this.sunbeamMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const mat of this.khadiMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
      if (mat.uniforms['uScrollVelocity']) {
        mat.uniforms['uScrollVelocity'].value = scrollVelocity;
      }
    }

    for (const portal of this.eraPortals) {
      if (portal.material.uniforms['uTime']) {
        portal.material.uniforms['uTime'].value = elapsed;
      }
      if (portal.material.uniforms['uProximity']) {
        const dist = Math.abs(cameraZ - portal.zPosition);
        const proximity = THREE.MathUtils.clamp(1.15 - dist / 20, 0.1, 0.65);
        portal.material.uniforms['uProximity'].value = proximity;
      }
    }

    for (const diya of this.diyas) {
      diya.group.position.y = diya.baseY + Math.sin(elapsed * 1.35 + diya.phase) * 0.011;
      diya.group.rotation.y = Math.sin(elapsed * 0.45 + diya.phase) * 0.16;
    }

    this.doorOpenAngle = THREE.MathUtils.lerp(
      this.doorOpenAngle,
      this.targetDoorAngle,
      1 - Math.exp(-4.4 * Math.max(delta, 0))
    );
    if (this.leftDoorPivot) {
      this.leftDoorPivot.rotation.y = this.doorOpenAngle;
    }
    if (this.rightDoorPivot) {
      this.rightDoorPivot.rotation.y = -this.doorOpenAngle;
    }
    if (this.doorGapLight) {
      const gapT = THREE.MathUtils.clamp(this.doorOpenAngle / THREE.MathUtils.degToRad(35), 0, 1);
      this.doorGapLight.intensity = gapT * 14.0;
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
    this.waterInteractMeshes.length = 0;
    this.workHandles.clear();
    this.hitMeshes.length = 0;
    this.foliageMaterials.length = 0;
    this.sunbeamMaterials.length = 0;
    this.khadiMaterials.length = 0;
    this.eraPortals.length = 0;
    this.diyas.length = 0;
    this.root.clear();
  }

  private track<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private buildSkyDome(): void {
    const skyGeo = this.track(new THREE.SphereGeometry(210, 28, 20));
    const skyMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.skyVert,
        fragmentShader: SHADERS.skyFrag,
        uniforms: {
          uZenithColor: { value: new THREE.Color(0x1b1d2e) },
          uHorizonColor: { value: new THREE.Color(0x7c593f) },
          uSunColor: { value: new THREE.Color(0xffe1a8) },
          uSunDir: { value: new THREE.Vector3(0.32, 0.22, -0.92) },
        },
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(0, 0, -90);
    this.root.add(skyMesh);
  }

  private createCuspedArchGeometry(
    outerHalfW: number,
    outerH: number,
    openingHalfW: number,
    springH: number,
    apexH: number,
    depth: number,
    lobes = 7
  ): THREE.ExtrudeGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(-outerHalfW, 0);
    shape.lineTo(outerHalfW, 0);
    shape.lineTo(outerHalfW, outerH);
    shape.lineTo(-outerHalfW, outerH);
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-openingHalfW, 0);
    hole.lineTo(-openingHalfW, springH);

    const archSpan = apexH - springH;
    for (let i = 0; i < lobes; i++) {
      const t0 = i / lobes;
      const t1 = (i + 1) / lobes;
      const a0 = Math.PI * (1 - t0);
      const a1 = Math.PI * (1 - t1);
      const aMid = (a0 + a1) * 0.5;
      const x1 = Math.cos(a1) * openingHalfW;
      const y1 = springH + Math.sin(a1) * archSpan;
      const bulge = 0.88;
      const cx = Math.cos(aMid) * openingHalfW * bulge;
      const cy = springH + Math.sin(aMid) * archSpan * bulge;
      hole.quadraticCurveTo(cx, cy, x1, y1);
    }

    hole.lineTo(openingHalfW, 0);
    hole.closePath();
    shape.holes.push(hole);

    return this.track(
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.032,
        bevelThickness: 0.032,
        bevelSegments: 2,
        curveSegments: 32,
      })
    );
  }

  private buildHeroHaveliCourtyard(): void {
    const sandstoneMat = this.materials.createSandstoneMaterial(0xd2ad82);
    const carvedSandstoneMat = this.materials.createSandstoneMaterial(0xb78b5d);
    const marbleMat = this.materials.createSandstoneMaterial(0xf3ede1);
    const darkShadowStoneMat = this.materials.createWetBasaltMaterial(0x4c433b);
    const teakMat = this.materials.createTeakWoodMaterial(0x523621);
    const bronzeMat = this.materials.createHammeredBronzeMaterial(0xa87e48);
    const brassMat = this.materials.createBrushedBrassMaterial(false);

    const terraceGeo = this.track(createBeveledBeamGeometry(5.6, 0.16, 8.6, 0.03));
    for (const side of [-4.8, 4.8]) {
      const terrace = new THREE.Mesh(terraceGeo, carvedSandstoneMat);
      terrace.position.set(side, 0.08, 9.4);
      terrace.receiveShadow = true;
      terrace.castShadow = true;
      this.root.add(terrace);
    }

    const courtyardChannelGeo = this.track(new THREE.PlaneGeometry(4.1, 8.6, 16, 32));
    const courtyardWater = new THREE.Mesh(courtyardChannelGeo, this.waterMaterial);
    courtyardWater.rotation.x = -Math.PI / 2;
    courtyardWater.position.set(0, 0.04, 7.6);
    this.waterGroup.add(courtyardWater);

    const haveliArchGeo = this.createCuspedArchGeometry(9.2, 7.2, 2.75, 2.55, 4.85, 0.72, 9);
    const haveliFacade = new THREE.Mesh(haveliArchGeo, sandstoneMat);
    haveliFacade.position.set(0, 0, 6.35);
    haveliFacade.castShadow = true;
    haveliFacade.receiveShadow = true;
    this.root.add(haveliFacade);

    const marbleTrimGeo = this.createCuspedArchGeometry(3.38, 5.45, 2.74, 2.55, 4.85, 0.14, 9);
    const marbleArchTrim = new THREE.Mesh(marbleTrimGeo, marbleMat);
    marbleArchTrim.position.set(0, 0, 6.96);
    marbleArchTrim.castShadow = true;
    marbleArchTrim.receiveShadow = true;
    this.root.add(marbleArchTrim);

    const vestibuleWallGeo = this.track(createBeveledBeamGeometry(0.65, 6.4, 3.8, 0.03));
    for (const side of [-2.88, 2.88]) {
      const vWall = new THREE.Mesh(vestibuleWallGeo, darkShadowStoneMat);
      vWall.position.set(side, 3.2, 4.45);
      vWall.receiveShadow = true;
      this.root.add(vWall);
    }
    const vestibuleCeiling = new THREE.Mesh(
      this.track(createBeveledBeamGeometry(6.4, 0.45, 3.8, 0.03)),
      darkShadowStoneMat
    );
    vestibuleCeiling.position.set(0, 5.65, 4.45);
    this.root.add(vestibuleCeiling);

    const recessedDoorGeo = this.createArchGeometry(6.8, 6.2, 2.55, 2.5, 4.65, 0.65, true);
    const recessedDoorway = new THREE.Mesh(recessedDoorGeo, darkShadowStoneMat);
    recessedDoorway.position.set(0, 0, 2.35);
    recessedDoorway.castShadow = true;
    recessedDoorway.receiveShadow = true;
    this.root.add(recessedDoorway);

    this.buildRoyalPalaceDoors(teakMat, bronzeMat, brassMat);

    const bastionGeo = this.track(new THREE.CylinderGeometry(1.18, 1.42, 7.6, 18));
    const bastionBandGeo = this.track(new THREE.TorusGeometry(1.32, 0.08, 12, 32));
    const bastionCrownGeo = this.track(new THREE.CylinderGeometry(1.36, 1.24, 0.42, 18));
    for (const side of [-1, 1]) {
      const bGroup = new THREE.Group();
      bGroup.position.set(side * 7.4, 0, 7.35);

      const shaft = new THREE.Mesh(bastionGeo, carvedSandstoneMat);
      shaft.position.y = 3.8;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      bGroup.add(shaft);

      for (const bandY of [1.8, 4.2, 6.6]) {
        const band = new THREE.Mesh(bastionBandGeo, sandstoneMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = bandY;
        bGroup.add(band);
      }

      const crown = new THREE.Mesh(bastionCrownGeo, marbleMat);
      crown.position.y = 7.7;
      crown.castShadow = true;
      bGroup.add(crown);

      this.root.add(bGroup);
    }

    const colGeo = this.track(new THREE.CylinderGeometry(0.22, 0.27, 4.2, 20));
    const colBaseProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.42, 0),
      new THREE.Vector2(0.4, 0.16),
      new THREE.Vector2(0.3, 0.34),
      new THREE.Vector2(0.27, 0.48),
      new THREE.Vector2(0.001, 0.5),
    ];
    const colCapProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.23, 0),
      new THREE.Vector2(0.38, 0.18),
      new THREE.Vector2(0.34, 0.34),
      new THREE.Vector2(0.45, 0.48),
      new THREE.Vector2(0.001, 0.5),
    ];
    const colBaseGeo = this.track(new THREE.LatheGeometry(colBaseProfile, 32));
    const colCapGeo = this.track(new THREE.LatheGeometry(colCapProfile, 32));

    const columnPositions: Array<[number, number]> = [
      [-3.18, 7.15],
      [3.18, 7.15],
      [-5.9, 8.35],
      [5.9, 8.35],
    ];
    for (const [cx, cz] of columnPositions) {
      const cg = new THREE.Group();
      cg.position.set(cx, 0.14, cz);
      const base = new THREE.Mesh(colBaseGeo, carvedSandstoneMat);
      base.castShadow = true;
      cg.add(base);
      const shaft = new THREE.Mesh(colGeo, sandstoneMat);
      shaft.position.y = 2.5;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      cg.add(shaft);
      const cap = new THREE.Mesh(colCapGeo, carvedSandstoneMat);
      cap.position.y = 4.6;
      cap.castShadow = true;
      cg.add(cap);
      this.root.add(cg);
    }

    const corniceBar = new THREE.Mesh(
      this.track(createBeveledBeamGeometry(16.4, 0.38, 1.18, 0.035)),
      carvedSandstoneMat
    );
    corniceBar.position.set(0, 7.1, 6.72);
    corniceBar.castShadow = true;
    this.root.add(corniceBar);

    const chhatriPillarGeo = this.track(new THREE.CylinderGeometry(0.075, 0.095, 1.35, 16));
    const cupolaProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(1.02, 0),
      new THREE.Vector2(1.06, 0.12),
      new THREE.Vector2(0.86, 0.48),
      new THREE.Vector2(0.48, 0.88),
      new THREE.Vector2(0.14, 1.12),
      new THREE.Vector2(0.05, 1.38),
      new THREE.Vector2(0.09, 1.48),
      new THREE.Vector2(0.001, 1.68),
    ];
    const cupolaGeo = this.track(new THREE.LatheGeometry(cupolaProfile, 40));

    for (const cx of [-4.85, 4.85]) {
      const chhatri = new THREE.Group();
      chhatri.position.set(cx, 7.28, 6.72);
      for (const ox of [-0.52, 0.52]) {
        for (const oz of [-0.42, 0.42]) {
          const p = new THREE.Mesh(chhatriPillarGeo, sandstoneMat);
          p.position.set(ox, 0.68, oz);
          chhatri.add(p);
        }
      }
      const dome = new THREE.Mesh(cupolaGeo, marbleMat);
      dome.position.y = 1.32;
      dome.castShadow = true;
      chhatri.add(dome);
      this.root.add(chhatri);
    }

    const crestPediment = new THREE.Mesh(
      this.createCuspedArchGeometry(2.15, 1.35, 1.05, 0.38, 1.0, 0.44, 5),
      marbleMat
    );
    crestPediment.position.set(0, 7.28, 6.72);
    this.root.add(crestPediment);

    const finialProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.24, 0),
      new THREE.Vector2(0.28, 0.18),
      new THREE.Vector2(0.16, 0.38),
      new THREE.Vector2(0.08, 0.56),
      new THREE.Vector2(0.12, 0.66),
      new THREE.Vector2(0.001, 0.85),
    ];
    const finialGeo = this.track(new THREE.LatheGeometry(finialProfile, 32));
    for (const fx of [-2.4, 0, 2.4]) {
      const finial = new THREE.Mesh(finialGeo, brassMat);
      finial.position.set(fx, fx === 0 ? 8.6 : 7.28, 6.72);
      finial.castShadow = true;
      this.root.add(finial);
    }

    const jharokhaArchGeo = this.createCuspedArchGeometry(0.92, 1.95, 0.58, 0.82, 1.56, 0.34, 5);
    const jharokhaShelfGeo = this.track(createBeveledBeamGeometry(2.1, 0.18, 0.72, 0.03));
    const jharokhaCorbelGeo = this.track(createBeveledBeamGeometry(0.22, 0.52, 0.56, 0.025));
    const jharokhaRoofGeo = this.track(createBeveledBeamGeometry(2.18, 0.2, 0.78, 0.03));
    const latticeBarGeo = this.track(createBeveledBeamGeometry(0.04, 1.42, 0.045, 0.008));
    const latticeGlassGeo = this.track(new THREE.PlaneGeometry(1.22, 1.58));

    for (const side of [-1, 1]) {
      const jGroup = new THREE.Group();
      jGroup.position.set(side * 4.65, 2.15, 7.12);

      const frame = new THREE.Mesh(jharokhaArchGeo, carvedSandstoneMat);
      frame.castShadow = true;
      frame.receiveShadow = true;
      jGroup.add(frame);

      const sill = new THREE.Mesh(jharokhaShelfGeo, sandstoneMat);
      sill.position.set(0, -0.06, 0.14);
      sill.castShadow = true;
      jGroup.add(sill);

      for (const bx of [-0.68, 0.68]) {
        const corbel = new THREE.Mesh(jharokhaCorbelGeo, carvedSandstoneMat);
        corbel.position.set(bx, -0.34, 0.1);
        jGroup.add(corbel);
      }

      const canopy = new THREE.Mesh(jharokhaRoofGeo, carvedSandstoneMat);
      canopy.position.set(0, 1.98, 0.18);
      canopy.rotation.x = 0.16;
      jGroup.add(canopy);

      const glowMat = this.track(
        new THREE.MeshBasicMaterial({
          color: 0xffb456,
        })
      );
      this.jharokhaGlowMats.push(glowMat);
      const glowBackdrop = new THREE.Mesh(latticeGlassGeo, glowMat);
      glowBackdrop.position.set(0, 0.85, -0.02);
      jGroup.add(glowBackdrop);

      for (let i = -3; i <= 3; i++) {
        const barA = new THREE.Mesh(latticeBarGeo, sandstoneMat);
        barA.position.set(i * 0.16, 0.84, 0.12);
        barA.rotation.z = Math.PI * 0.25;
        jGroup.add(barA);

        const barB = new THREE.Mesh(latticeBarGeo, sandstoneMat);
        barB.position.set(i * 0.16, 0.84, 0.12);
        barB.rotation.z = -Math.PI * 0.25;
        jGroup.add(barB);
      }

      const jLight = new THREE.PointLight(0xffb456, 5.6, 12, 1.55);
      jLight.position.set(0, 0.9, 0.85);
      jGroup.add(jLight);
      this.jharokhaLights.push(jLight);

      this.root.add(jGroup);
    }
  }

  private buildRoyalPalaceDoors(
    teakMat: THREE.Material,
    bronzeMat: THREE.Material,
    brassMat: THREE.Material
  ): void {
    const doorW = 2.62;
    const springH = 2.65;
    const apexH = 4.95;

    const buildDoorLeaf = (isLeft: boolean): THREE.Group => {
      const pivot = new THREE.Group();
      const dir = isLeft ? 1 : -1;
      pivot.position.set(isLeft ? -doorW : doorW, 0, 5.95);

      const leafShape = new THREE.Shape();
      leafShape.moveTo(0, 0);
      leafShape.lineTo(dir * doorW, 0);
      leafShape.lineTo(dir * doorW, apexH);
      leafShape.quadraticCurveTo(dir * doorW * 0.42, apexH - 0.35, 0, springH);
      leafShape.closePath();

      const leafGeo = this.track(
        new THREE.ExtrudeGeometry(leafShape, {
          depth: 0.14,
          bevelEnabled: true,
          bevelSize: 0.022,
          bevelThickness: 0.022,
          bevelSegments: 2,
          curveSegments: 28,
        })
      );
      const leafMesh = new THREE.Mesh(leafGeo, teakMat);
      leafMesh.position.z = -0.07;
      leafMesh.castShadow = true;
      leafMesh.receiveShadow = true;
      pivot.add(leafMesh);

      const ribGeo = this.track(createBeveledBeamGeometry(doorW - 0.14, 0.14, 0.19, 0.015));
      const studGeo = this.track(new THREE.CylinderGeometry(0.012, 0.044, 0.06, 8));
      for (const ribY of [0.68, 1.46, 2.24, 2.95]) {
        const rib = new THREE.Mesh(ribGeo, bronzeMat);
        rib.position.set(dir * (doorW * 0.5), ribY, 0.02);
        rib.castShadow = true;
        pivot.add(rib);

        for (let s = 0; s < 5; s++) {
          const sx = dir * (0.34 + s * 0.48);
          const stud = new THREE.Mesh(studGeo, brassMat);
          stud.rotation.x = Math.PI / 2;
          stud.position.set(sx, ribY, 0.125);
          pivot.add(stud);
        }
      }

      const panelGeo = this.track(createBeveledBeamGeometry(1.68, 0.48, 0.04, 0.012));
      for (const py of [1.07, 1.85, 2.6]) {
        const panel = new THREE.Mesh(panelGeo, bronzeMat);
        panel.position.set(dir * (doorW * 0.5), py, 0.085);
        pivot.add(panel);
      }

      const centerRail = new THREE.Mesh(
        this.track(createBeveledBeamGeometry(0.14, apexH - 0.25, 0.19, 0.014)),
        bronzeMat
      );
      centerRail.position.set(dir * (doorW - 0.08), (apexH - 0.25) * 0.5, 0.02);
      pivot.add(centerRail);

      const medallionGeo = this.track(new THREE.CylinderGeometry(0.17, 0.2, 0.036, 24));
      const medallion = new THREE.Mesh(medallionGeo, brassMat);
      medallion.rotation.x = Math.PI / 2;
      medallion.position.set(dir * (doorW - 0.42), 1.62, 0.105);
      pivot.add(medallion);

      const knockerRing = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(0.13, 0.022, 14, 32)),
        brassMat
      );
      knockerRing.position.set(dir * (doorW - 0.42), 1.48, 0.145);
      knockerRing.castShadow = true;
      pivot.add(knockerRing);

      return pivot;
    };

    this.leftDoorPivot = buildDoorLeaf(true);
    this.rightDoorPivot = buildDoorLeaf(false);
    this.root.add(this.leftDoorPivot);
    this.root.add(this.rightDoorPivot);

    const spillTarget = new THREE.Object3D();
    spillTarget.position.set(0, 1.4, 8.6);
    this.root.add(spillTarget);

    const gapSpot = new THREE.SpotLight(0xffce84, 0, 16, Math.PI * 0.24, 0.72, 1.3);
    gapSpot.position.set(0, 2.8, 4.4);
    gapSpot.target = spillTarget;
    this.root.add(gapSpot);
    this.doorGapLight = gapSpot;
  }

  private createArchGeometry(
    outerHalfW: number,
    outerH: number,
    openingHalfW: number,
    springH: number,
    apexH: number,
    depth: number,
    pointed: boolean
  ): THREE.ExtrudeGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(-outerHalfW, 0);
    shape.lineTo(outerHalfW, 0);
    shape.lineTo(outerHalfW, outerH);
    shape.lineTo(-outerHalfW, outerH);
    shape.closePath();

    const hole = new THREE.Path();
    hole.moveTo(-openingHalfW, 0);
    hole.lineTo(-openingHalfW, springH);
    if (pointed) {
      hole.quadraticCurveTo(-openingHalfW * 0.82, apexH - 0.35, 0, apexH);
      hole.quadraticCurveTo(openingHalfW * 0.82, apexH - 0.35, openingHalfW, springH);
    } else {
      hole.absarc(0, springH, openingHalfW, Math.PI, 0, true);
    }
    hole.lineTo(openingHalfW, 0);
    hole.closePath();
    shape.holes.push(hole);

    return this.track(
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
        curveSegments: 36,
      })
    );
  }

  private buildCorridorArchitecture(): void {
    const corridorLen = 104;
    const centerZ = -44;

    const basaltMat = this.materials.createWetBasaltMaterial(0x9b958f);
    const darkBasaltMat = this.materials.createWetBasaltMaterial(0x6e6862);
    const sandstoneMat = this.materials.createSandstoneMaterial(0xceab82);
    const teakMat = this.materials.createTeakWoodMaterial(0x7c5a3c);

    const subFloor = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(24, corridorLen)),
      darkBasaltMat
    );
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(0, -0.04, centerZ);
    subFloor.receiveShadow = true;
    this.root.add(subFloor);

    const walkwayGeo = this.track(createBeveledBeamGeometry(3.4, 0.14, corridorLen, 0.025));
    for (const side of [-3.85, 3.85]) {
      const walkway = new THREE.Mesh(walkwayGeo, teakMat);
      walkway.position.set(side, 0.06, centerZ);
      walkway.receiveShadow = true;
      walkway.castShadow = true;
      this.root.add(walkway);
    }

    const curbGeo = this.track(createBeveledBeamGeometry(0.32, 0.18, corridorLen, 0.028));
    for (const side of [-2.12, 2.12]) {
      const curb = new THREE.Mesh(curbGeo, sandstoneMat);
      curb.position.set(side, 0.08, centerZ);
      curb.receiveShadow = true;
      curb.castShadow = true;
      this.root.add(curb);
    }

    const wallSegmentGeo = this.track(createBeveledBeamGeometry(0.85, 6.4, corridorLen, 0.04));
    for (const side of [-5.65, 5.65]) {
      const wall = new THREE.Mesh(wallSegmentGeo, basaltMat);
      wall.position.set(side, 3.2, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const corridorArchGeo = this.createArchGeometry(6.2, 6.3, 3.2, 3.0, 5.0, 0.52, false);
    const pointedArchGeo = this.createArchGeometry(6.2, 6.3, 3.2, 3.0, 5.15, 0.52, true);

    for (let z = 0; z >= -91; z -= 6.5) {
      const usePointed = z <= -50 && z >= -72;
      const arch = new THREE.Mesh(usePointed ? pointedArchGeo : corridorArchGeo, basaltMat);
      arch.position.set(0, 0, z);
      arch.castShadow = true;
      arch.receiveShadow = true;
      this.root.add(arch);
    }

    const corniceGeo = this.track(createBeveledBeamGeometry(0.35, 0.28, corridorLen, 0.03));
    for (const side of [-5.1, 5.1]) {
      const cornice = new THREE.Mesh(corniceGeo, sandstoneMat);
      cornice.position.set(side, 5.85, centerZ);
      this.root.add(cornice);
    }
  }

  private buildWaterChannel(): void {
    const channelLength = 100;
    const waterGeo = this.track(new THREE.PlaneGeometry(4.1, channelLength, 28, 160));
    const water = new THREE.Mesh(waterGeo, this.waterMaterial);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.04, -46.5);
    water.name = 'gallery-water-channel';

    this.waterGroup.add(water);
    this.registerWaterInteractionMesh(water);
  }

  private buildFloatingDiyas(): void {
    const bowlMat = this.materials.createTerracottaMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const flameMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffd788,
      })
    );

    const bowlProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.07, 0),
      new THREE.Vector2(0.115, 0.032),
      new THREE.Vector2(0.105, 0.048),
      new THREE.Vector2(0.02, 0.02),
    ];
    const bowlGeo = this.track(new THREE.LatheGeometry(bowlProfile, 24));
    const rimGeo = this.track(new THREE.TorusGeometry(0.108, 0.007, 8, 24));
    const flameGeo = this.track(new THREE.OctahedronGeometry(0.024, 0));

    for (let i = 0; i < 16; i++) {
      const zPos = 1.8 - i * 6.0;
      const side = i % 2 === 0 ? -1.46 : 1.46;
      const group = new THREE.Group();
      group.position.set(side + Math.sin(i * 1.9) * 0.16, 0.046, zPos);

      const bowl = new THREE.Mesh(bowlGeo, bowlMat);
      group.add(bowl);

      const rim = new THREE.Mesh(rimGeo, brassMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.044;
      group.add(rim);

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.scale.set(0.65, 1.55, 0.65);
      flame.position.y = 0.055;
      group.add(flame);

      this.root.add(group);
      this.diyas.push({
        group,
        baseY: 0.046,
        phase: i * 1.15,
      });
    }

    for (const lz of [-24, -44, -64, -84]) {
      const wash = new THREE.PointLight(0xffcb82, 3.2, 16, 1.6);
      wash.position.set(0, 3.8, lz);
      this.root.add(wash);
    }
  }

  private buildHangingFoliage(): void {
    const leftTex = this.track(createFoliageSilhouetteTexture('left', 512));
    const rightTex = this.track(createFoliageSilhouetteTexture('right', 512));
    const canopyTex = this.track(createFoliageSilhouetteTexture('canopy', 512));
    const planeGeo = this.track(new THREE.PlaneGeometry(5.8, 5.0, 8, 12));
    const canopyGeo = this.track(new THREE.PlaneGeometry(8.6, 3.8, 10, 8));

    const placements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      side: 'left' | 'right' | 'canopy';
      opacity: number;
      isHero: boolean;
    }> = [
      { x: -2.6, y: 3.15, z: 9.25, rotY: 0.15, side: 'left', opacity: 0.96, isHero: true },
      { x: 2.65, y: 3.2, z: 9.05, rotY: -0.15, side: 'right', opacity: 0.95, isHero: true },
      { x: 0.0, y: 4.35, z: 8.45, rotY: 0.0, side: 'canopy', opacity: 0.92, isHero: true },
      { x: -2.2, y: 3.25, z: 7.55, rotY: 0.12, side: 'left', opacity: 0.9, isHero: true },
      { x: 2.3, y: 3.3, z: 7.45, rotY: -0.14, side: 'right', opacity: 0.9, isHero: true },
      { x: -2.5, y: 3.45, z: -12, rotY: 0.16, side: 'left', opacity: 0.78, isHero: false },
      { x: 2.55, y: 3.35, z: -34, rotY: -0.15, side: 'right', opacity: 0.76, isHero: false },
      { x: -2.5, y: 3.4, z: -54, rotY: 0.14, side: 'left', opacity: 0.75, isHero: false },
      { x: 2.55, y: 3.45, z: -74, rotY: -0.14, side: 'right', opacity: 0.74, isHero: false },
    ];

    placements.forEach((p, idx) => {
      const mapTex =
        p.side === 'canopy' ? canopyTex : p.side === 'left' ? leftTex : rightTex;
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.foliageVert,
          fragmentShader: SHADERS.foliageFrag,
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: idx * 1.35 },
            uSwayAmplitude: { value: p.isHero ? 0.18 : 0.14 },
            uMap: { value: mapTex },
            uSilhouetteColor: { value: new THREE.Color(0x1b2016) },
            uRimColor: { value: new THREE.Color(0xebb56c) },
            uOpacity: { value: p.isHero ? 0.08 : p.opacity },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      this.foliageMaterials.push(mat);
      if (p.isHero) {
        this.heroFoliageEntries.push({ material: mat, targetOpacity: p.opacity });
      }

      const foliage = new THREE.Mesh(p.side === 'canopy' ? canopyGeo : planeGeo, mat);
      foliage.position.set(p.x, p.y, p.z);
      foliage.rotation.y = p.rotY;
      this.root.add(foliage);
    });
  }

  private buildSunbeams(): void {
    const beamGeo = this.track(new THREE.PlaneGeometry(3.8, 10.8, 1, 1));

    for (let i = 0; i < 9; i++) {
      const isHero = i < 2;
      const zPos = i === 0 ? 7.6 : i === 1 ? 5.6 : 5.4 - (i - 1) * 12.2;
      const targetIntensity = i === 0 ? 0.28 : i === 1 ? 0.22 : 0.13;
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.sunbeamVert,
          fragmentShader: SHADERS.sunbeamFrag,
          uniforms: {
            uTime: { value: 0 },
            uBeamColor: { value: new THREE.Color(0xffe1a6) },
            uIntensity: { value: isHero ? 0.025 : targetIntensity },
            uSeed: { value: i * 2.3 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      this.sunbeamMaterials.push(mat);
      if (isHero) {
        this.heroSunbeamEntries.push({ material: mat, targetIntensity });
      }

      const beam = new THREE.Mesh(beamGeo, mat);
      beam.position.set(i % 2 === 0 ? 1.0 : -0.9, 3.05, zPos);
      beam.rotation.z = i === 0 ? 0.34 : 0.38;
      beam.rotation.y = i % 2 === 0 ? -0.22 : 0.22;
      this.root.add(beam);
    }
  }

  private buildDustMotes(maxDpr: number): void {
    const count = 280;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 7.5;
      positions[i * 3 + 1] = Math.random() * 4.8 + 0.35;
      positions[i * 3 + 2] = 9 - Math.random() * 112;

      scales[i] = 0.42 + Math.random() * 0.78;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.2 + Math.random() * 0.36;
    }

    const geometry = this.track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
    const material = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.dustMotesVert,
        fragmentShader: SHADERS.dustMotesFrag,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: pixelRatio },
          uScrollVelocity: { value: 0 },
          uDustColor: { value: new THREE.Color(0xffe6b8) },
          uAccentColor: { value: new THREE.Color(0xdca864) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    this.dustMaterial = material;
    const points = new THREE.Points(geometry, material);
    points.name = 'sunbeam-dust-motes';
    this.root.add(points);
  }

  private buildEraPortals(): void {
    const portalGeo = this.track(new THREE.PlaneGeometry(6.6, 5.0, 1, 1));
    const portalZs = [-14, -34, -54, -74, -95];

    for (const zPos of portalZs) {
      const material = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.surfaceVert,
          fragmentShader: SHADERS.eraPortalFrag,
          uniforms: {
            uTime: { value: 0 },
            uProximity: { value: 0.2 },
            uColorA: { value: new THREE.Color(0x3b3126) },
            uColorB: { value: new THREE.Color(0x2d261f) },
            uAccentColor: { value: new THREE.Color(0xc89a64) },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );

      const portalMesh = new THREE.Mesh(portalGeo, material);
      portalMesh.position.set(0, 2.5, zPos);
      this.root.add(portalMesh);

      this.eraPortals.push({ material, zPosition: zPos });
    }
  }

  private buildEpochDetails(): void {
    const sandstoneMat = this.materials.createSandstoneMaterial(0x8e7c64);

    const mughalEpoch = EPOCHS[2];
    if (mughalEpoch) {
      const barGeoV = this.track(createBeveledBeamGeometry(0.05, 3.2, 0.075, 0.01));
      const barGeoH = this.track(createBeveledBeamGeometry(0.075, 0.05, 3.2, 0.01));
      for (const side of [-4.85, 4.85]) {
        const jaaliGroup = new THREE.Group();
        jaaliGroup.position.set(side, 2.0, mughalEpoch.chamberZ);
        for (let i = -3; i <= 3; i++) {
          const vBar = new THREE.Mesh(barGeoV, sandstoneMat);
          vBar.position.z = i * 0.46;
          vBar.castShadow = true;
          jaaliGroup.add(vBar);
        }
        for (let j = -2; j <= 2; j++) {
          const hBar = new THREE.Mesh(barGeoH, sandstoneMat);
          hBar.position.y = j * 0.6;
          hBar.castShadow = true;
          jaaliGroup.add(hBar);
        }
        this.root.add(jaaliGroup);
      }
    }

    const swarajEpoch = EPOCHS[3];
    if (swarajEpoch) {
      const bannerGeo = this.track(new THREE.PlaneGeometry(1.05, 3.2, 12, 24));
      for (let i = 0; i < 2; i++) {
        const khadiMat = this.track(
          new THREE.ShaderMaterial({
            vertexShader: SHADERS.khadiClothVert,
            fragmentShader: SHADERS.khadiClothFrag,
            uniforms: {
              uTime: { value: 0 },
              uWindStrength: { value: 0.11 },
              uScrollVelocity: { value: 0 },
              uPhase: { value: i * 1.5 },
              uClothColor: { value: new THREE.Color(0xd9cfbe) },
              uAccentColor: { value: new THREE.Color(0xb84a27) },
              uLightPos: { value: new THREE.Vector3(3, 6, swarajEpoch.chamberZ + 3) },
            },
            side: THREE.DoubleSide,
            transparent: true,
          })
        );
        this.khadiMaterials.push(khadiMat);

        const banner = new THREE.Mesh(bannerGeo, khadiMat);
        banner.position.set(i === 0 ? -4.75 : 4.75, 2.55, swarajEpoch.chamberZ - 1.5);
        banner.rotation.y = i === 0 ? Math.PI / 2 - 0.16 : -Math.PI / 2 + 0.16;
        this.root.add(banner);
      }
    }
  }

  private buildCorridorFramedGallery(): void {
    const teakMat = this.materials.createTeakWoodMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const matBoardMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x161412,
        roughness: 0.85,
        metalness: 0.04,
      })
    );
    const lampBulbMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffe4b2 }));

    const outerMoldingGeo = this.track(
      createOrnateFrameMoldingGeometry(2.58, 1.98, 2.24, 1.64, 0.08)
    );
    const innerBrassGeo = this.track(
      createOrnateFrameMoldingGeometry(2.28, 1.68, 2.04, 1.44, 0.04)
    );
    const backingGeo = this.track(createBeveledBeamGeometry(2.36, 1.76, 0.03, 0.01));
    const artPlaneGeo = this.track(new THREE.PlaneGeometry(2.04, 1.44));

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.96, 0.02),
      new THREE.Vector3(0, 1.16, 0.14),
      new THREE.Vector3(0, 1.14, 0.34),
    ]);
    const armGeo = this.track(new THREE.TubeGeometry(armCurve, 14, 0.013, 8, false));
    const hoodGeo = this.track(new THREE.CylinderGeometry(0.032, 0.042, 0.85, 16));
    const bulbGeo = this.track(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 10));
    const hitGeo = this.track(createBeveledBeamGeometry(2.6, 2.0, 0.3, 0.02));
    const hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));

    const corridorWorks = ARCHIVE_WORKS.slice(0, 16);
    corridorWorks.forEach((work, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const bay = Math.floor(index / 2);
      const zPos = -10.5 - bay * 10.6;

      const artTex = new ArtworkTexture(work);

      const frameGroup = new THREE.Group();
      frameGroup.position.set(side * 5.08, 2.25, zPos);
      frameGroup.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

      const outerFrame = new THREE.Mesh(outerMoldingGeo, teakMat);
      outerFrame.castShadow = true;
      outerFrame.receiveShadow = true;
      frameGroup.add(outerFrame);

      const brassFillet = new THREE.Mesh(innerBrassGeo, brassMat);
      brassFillet.position.z = 0.04;
      frameGroup.add(brassFillet);

      const matBoard = new THREE.Mesh(backingGeo, matBoardMat);
      matBoard.position.z = 0.032;
      frameGroup.add(matBoard);

      const artMat = this.track(
        new THREE.MeshStandardMaterial({
          map: artTex.texture,
          roughness: 0.58,
          metalness: 0.03,
        })
      );
      const artMesh = new THREE.Mesh(artPlaneGeo, artMat);
      artMesh.position.z = 0.058;
      frameGroup.add(artMesh);

      const sconceArm = new THREE.Mesh(armGeo, brassMat);
      frameGroup.add(sconceArm);

      const hood = new THREE.Mesh(hoodGeo, brassMat);
      hood.rotation.z = Math.PI / 2;
      hood.position.set(0, 1.14, 0.34);
      frameGroup.add(hood);

      const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulb.rotation.z = Math.PI / 2;
      bulb.position.set(0, 1.11, 0.33);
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
      });
    });
  }
}
