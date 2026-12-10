import * as THREE from 'three';
import { EPOCHS, type ArtifactSpec, type EpochId, type EpochSpec } from '../data/epochs';
import { SHADERS } from '../shaders';
import {
  createFoliageSilhouetteTexture,
  createStoneNormalTexture,
} from './ProceduralTextures';
import { VisualReelTexture } from './VisualReelTexture';

export interface ArtifactHandle {
  epoch: EpochSpec;
  spec: ArtifactSpec;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  plinthFrame: THREE.LineSegments;
  getWorldPosition(target?: THREE.Vector3): THREE.Vector3;
}

interface DynamicUpdaters {
  waterMesh: THREE.Mesh | null;
  waterMaterial: THREE.ShaderMaterial | null;
  dustMaterial: THREE.ShaderMaterial | null;
  reliefMaterials: THREE.ShaderMaterial[];
  khadiMaterials: THREE.ShaderMaterial[];
  blueprintMaterial: THREE.ShaderMaterial | null;
  foliageMaterials: THREE.ShaderMaterial[];
  sunbeamMaterials: THREE.ShaderMaterial[];
  eraPortals: Array<{
    material: THREE.ShaderMaterial;
    zPosition: number;
  }>;
  visualReels: Array<{
    reel: VisualReelTexture;
    zPosition: number;
  }>;
  diyas: Array<{
    group: THREE.Group;
    light: THREE.PointLight | null;
    baseY: number;
    phase: number;
  }>;
  astrolabeRete: THREE.Group | null;
}

export class Chambers {
  public readonly root = new THREE.Group();
  private readonly artifacts = new Map<string, ArtifactHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly plasterBump: THREE.Texture;
  private readonly stoneNormal: THREE.CanvasTexture;

  private readonly dynamic: DynamicUpdaters = {
    waterMesh: null,
    waterMaterial: null,
    dustMaterial: null,
    reliefMaterials: [],
    khadiMaterials: [],
    blueprintMaterial: null,
    foliageMaterials: [],
    sunbeamMaterials: [],
    eraPortals: [],
    visualReels: [],
    diyas: [],
    astrolabeRete: null,
  };

  private hoveredId: string | null = null;
  private activeId: string | null = null;

  constructor(scene: THREE.Scene, maxDpr = 2) {
    const loader = new THREE.TextureLoader();
    this.plasterBump = this.track(loader.load('/textures/plaster_bump.png'));
    this.plasterBump.wrapS = THREE.RepeatWrapping;
    this.plasterBump.wrapT = THREE.RepeatWrapping;
    this.plasterBump.repeat.set(4, 4);

    this.stoneNormal = this.track(createStoneNormalTexture(512));

    this.buildSkyDome();
    this.buildCorridorArchitecture();
    this.buildWaterChannel();
    this.buildFloatingDiyas();
    this.buildHangingFoliage();
    this.buildSunbeams();
    this.buildDustMotes(maxDpr);
    this.buildEraPortals();

    for (const epoch of EPOCHS) {
      this.buildEpochChamber(epoch);
    }

    scene.add(this.root);
  }

  public getWaterSurface(): {
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
    height: number;
  } | null {
    if (!this.dynamic.waterMesh || !this.dynamic.waterMaterial) {
      return null;
    }
    return {
      mesh: this.dynamic.waterMesh,
      material: this.dynamic.waterMaterial,
      height: 0.04,
    };
  }

  public getArtifactHandle(artifactId: string): ArtifactHandle | undefined {
    return this.artifacts.get(artifactId);
  }

  public getAllArtifacts(): ArtifactHandle[] {
    return Array.from(this.artifacts.values());
  }

  public raycastArtifact(
    ndc: THREE.Vector2,
    camera: THREE.Camera
  ): ArtifactHandle | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    const first = hits[0];
    if (!first) {
      return null;
    }
    const artifactId = first.object.userData['artifactId'];
    if (typeof artifactId !== 'string') {
      return null;
    }
    return this.artifacts.get(artifactId) ?? null;
  }

  public setHoveredArtifact(artifactId: string | null): void {
    this.hoveredId = artifactId;
  }

  public setActiveArtifact(artifactId: string | null): void {
    this.activeId = artifactId;
  }

  public update(
    delta: number,
    elapsed: number,
    scrollVelocity: number,
    cameraZ = 0
  ): void {
    if (this.dynamic.waterMaterial?.uniforms['uTime']) {
      this.dynamic.waterMaterial.uniforms['uTime'].value = elapsed;
    }

    if (this.dynamic.dustMaterial) {
      if (this.dynamic.dustMaterial.uniforms['uTime']) {
        this.dynamic.dustMaterial.uniforms['uTime'].value = elapsed;
      }
      if (this.dynamic.dustMaterial.uniforms['uScrollVelocity']) {
        this.dynamic.dustMaterial.uniforms['uScrollVelocity'].value = scrollVelocity;
      }
    }

    for (const mat of this.dynamic.foliageMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const mat of this.dynamic.sunbeamMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const mat of this.dynamic.reliefMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const portal of this.dynamic.eraPortals) {
      if (portal.material.uniforms['uTime']) {
        portal.material.uniforms['uTime'].value = elapsed;
      }
      if (portal.material.uniforms['uProximity']) {
        const dist = Math.abs(cameraZ - portal.zPosition);
        const proximity = THREE.MathUtils.clamp(1.15 - dist / 22, 0.12, 0.72);
        portal.material.uniforms['uProximity'].value = proximity;
      }
    }

    for (const mat of this.dynamic.khadiMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
      if (mat.uniforms['uScrollVelocity']) {
        mat.uniforms['uScrollVelocity'].value = scrollVelocity;
      }
    }

    if (this.dynamic.blueprintMaterial) {
      if (this.dynamic.blueprintMaterial.uniforms['uTime']) {
        this.dynamic.blueprintMaterial.uniforms['uTime'].value = elapsed;
      }
      const cosmosEpoch = EPOCHS[EPOCHS.length - 1];
      if (cosmosEpoch && this.dynamic.blueprintMaterial.uniforms['uTransition']) {
        const distToCosmos = Math.max(0, cameraZ - cosmosEpoch.chamberZ);
        const targetTransition = THREE.MathUtils.clamp(1.0 - distToCosmos / 24, 0.25, 1.0);
        const current = Number(this.dynamic.blueprintMaterial.uniforms['uTransition'].value ?? 0.25);
        this.dynamic.blueprintMaterial.uniforms['uTransition'].value = THREE.MathUtils.lerp(
          current,
          targetTransition,
          1 - Math.exp(-4.0 * delta)
        );
      }
    }

    for (const entry of this.dynamic.visualReels) {
      if (Math.abs(cameraZ - entry.zPosition) < 42) {
        entry.reel.update(elapsed);
      }
    }

    for (const diya of this.dynamic.diyas) {
      diya.group.position.y = diya.baseY + Math.sin(elapsed * 1.4 + diya.phase) * 0.012;
      diya.group.rotation.y = Math.sin(elapsed * 0.4 + diya.phase) * 0.15;
      if (diya.light) {
        diya.light.intensity = 1.65 + Math.sin(elapsed * 5.2 + diya.phase) * 0.28;
      }
    }

    if (this.dynamic.astrolabeRete) {
      this.dynamic.astrolabeRete.rotation.z = elapsed * 0.08;
    }

    for (const [id, handle] of this.artifacts) {
      const isHovered = this.hoveredId === id;
      const isActive = this.activeId === id;
      const frameMat = handle.plinthFrame.material as THREE.LineBasicMaterial;
      const targetOpacity = isActive ? 0.92 : isHovered ? 0.68 : 0.24;
      frameMat.opacity = THREE.MathUtils.lerp(frameMat.opacity, targetOpacity, 0.14);

      const targetScale = isActive ? 1.05 : isHovered ? 1.025 : 1.0;
      const s = THREE.MathUtils.lerp(handle.plinthFrame.scale.x, targetScale, 0.14);
      handle.plinthFrame.scale.set(s, 1, s);
    }
  }

  public dispose(): void {
    for (const entry of this.dynamic.visualReels) {
      entry.reel.dispose();
    }
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.artifacts.clear();
    this.hitMeshes.length = 0;
    this.root.clear();
  }

  private track<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private createStoneMaterial(color: number, roughness = 0.86): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.04,
        bumpMap: this.plasterBump,
        bumpScale: 0.022,
        normalMap: this.stoneNormal,
        normalScale: new THREE.Vector2(0.5, 0.5),
      })
    );
  }

  private createPlasterMaterial(color: number, roughness = 0.9): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.02,
        bumpMap: this.plasterBump,
        bumpScale: 0.024,
      })
    );
  }

  private buildSkyDome(): void {
    const skyGeo = this.track(new THREE.SphereGeometry(145, 24, 16));
    const skyMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.skyVert,
        fragmentShader: SHADERS.skyFrag,
        uniforms: {
          uZenithColor: { value: new THREE.Color(0x28211a) },
          uHorizonColor: { value: new THREE.Color(0x8e6f4a) },
          uSunColor: { value: new THREE.Color(0xffe1a8) },
          uSunDir: { value: new THREE.Vector3(0.35, 0.25, -0.9) },
        },
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    skyMesh.position.set(0, 0, -52);
    this.root.add(skyMesh);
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
        bevelSize: 0.028,
        bevelThickness: 0.028,
        bevelSegments: 2,
        curveSegments: 32,
      })
    );
  }

  private buildCorridorArchitecture(): void {
    const totalLength = EPOCHS.length * 32;
    const centerZ = -totalLength * 0.42;

    const subFloorGeo = this.track(new THREE.PlaneGeometry(32, totalLength));
    const subFloorMat = this.createStoneMaterial(0x1b1713, 0.92);
    const subFloor = new THREE.Mesh(subFloorGeo, subFloorMat);
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(0, -0.04, centerZ);
    subFloor.receiveShadow = true;
    this.root.add(subFloor);

    const timberWalkwayGeo = this.track(new THREE.BoxGeometry(3.2, 0.12, totalLength));
    const timberWalkwayMat = this.createStoneMaterial(0x3b2d22, 0.84);
    for (const side of [-3.65, 3.65]) {
      const walkway = new THREE.Mesh(timberWalkwayGeo, timberWalkwayMat);
      walkway.position.set(side, 0.06, centerZ);
      walkway.receiveShadow = true;
      walkway.castShadow = true;
      this.root.add(walkway);
    }

    const curbGeo = this.track(new THREE.BoxGeometry(0.28, 0.16, totalLength));
    const curbMat = this.createStoneMaterial(0x7c6c58, 0.86);
    for (const side of [-2.12, 2.12]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side, 0.08, centerZ);
      curb.receiveShadow = true;
      curb.castShadow = true;
      this.root.add(curb);
    }

    const galleryWallMat = this.createPlasterMaterial(0x28221c, 0.9);
    const wallGeo = this.track(new THREE.BoxGeometry(0.85, 6.4, totalLength));
    for (const side of [-5.65, 5.65]) {
      const wall = new THREE.Mesh(wallGeo, galleryWallMat);
      wall.position.set(side, 3.2, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const heroSandstoneMat = this.createStoneMaterial(0xb4906a, 0.85);
    const heroArchGeo = this.createArchGeometry(6.6, 6.0, 2.9, 2.9, 4.95, 0.65, false);
    const heroArch = new THREE.Mesh(heroArchGeo, heroSandstoneMat);
    heroArch.position.set(0, 0, 6.2);
    heroArch.castShadow = true;
    heroArch.receiveShadow = true;
    this.root.add(heroArch);

    const corridorArchGeo = this.createArchGeometry(6.2, 6.1, 3.1, 3.0, 4.95, 0.52, false);
    const corridorStoneMat = this.createStoneMaterial(0x524537, 0.88);
    for (let z = 0.0; z >= -114; z -= 6.5) {
      const arch = new THREE.Mesh(corridorArchGeo, corridorStoneMat);
      arch.position.set(0, 0, z);
      arch.castShadow = true;
      arch.receiveShadow = true;
      this.root.add(arch);
    }
  }

  private buildWaterChannel(): void {
    const channelLength = 132;
    const waterGeo = this.track(new THREE.PlaneGeometry(4.0, channelLength, 32, 180));
    const waterMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.waterVert,
        fragmentShader: SHADERS.waterFrag,
        uniforms: {
          uTime: { value: 0 },
          uRippleAmplitude: { value: 0.018 },
          uReflectionMatrix: { value: new THREE.Matrix4() },
          uReflectionMap: { value: null },
          uHasReflection: { value: 0 },
          uRipples: {
            value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -100, 0)),
          },
          uDeepColor: { value: new THREE.Color(0x0d1213) },
          uCausticColor: { value: new THREE.Color(0xe6be7a) },
          uEdgeColor: { value: new THREE.Color(0x70563c) },
        },
        transparent: true,
      })
    );

    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.04, -56);
    water.name = 'gallery-water-channel';
    this.root.add(water);

    this.dynamic.waterMesh = water;
    this.dynamic.waterMaterial = waterMat;
  }

  private buildFloatingDiyas(): void {
    const bowlMat = this.createStoneMaterial(0x8a482d, 0.8);
    const petalMat = this.createPlasterMaterial(0xd9c2a3, 0.82);
    const flameMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffd280,
      })
    );

    const bowlGeo = this.track(new THREE.CylinderGeometry(0.11, 0.07, 0.045, 10));
    const flameGeo = this.track(new THREE.OctahedronGeometry(0.028, 0));
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.055, 0.04, 0, 0.11);
    petalShape.quadraticCurveTo(-0.055, 0.04, 0, 0);
    const petalGeo = this.track(new THREE.ShapeGeometry(petalShape));

    for (let i = 0; i < 18; i++) {
      const zPos = 1.6 - i * 6.4;
      const side = i % 2 === 0 ? -1.48 : 1.48;
      const group = new THREE.Group();
      group.position.set(side + Math.sin(i * 1.7) * 0.18, 0.055, zPos);

      const bowl = new THREE.Mesh(bowlGeo, bowlMat);
      group.add(bowl);

      for (let p = 0; p < 6; p++) {
        const angle = (p / 6) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.rotation.x = -Math.PI / 2 + 0.25;
        petal.rotation.z = angle;
        petal.position.set(Math.sin(angle) * 0.06, 0.015, Math.cos(angle) * 0.06);
        group.add(petal);
      }

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.scale.set(0.7, 1.5, 0.7);
      flame.position.y = 0.045;
      group.add(flame);

      let light: THREE.PointLight | null = null;
      if (i % 2 === 0) {
        light = new THREE.PointLight(0xffc978, 1.65, 6.5, 2.0);
        light.position.y = 0.14;
        group.add(light);
      }

      this.root.add(group);
      this.dynamic.diyas.push({
        group,
        light,
        baseY: 0.055,
        phase: i * 1.2,
      });
    }
  }

  private buildHangingFoliage(): void {
    const leftTex = this.track(createFoliageSilhouetteTexture('left', 512));
    const rightTex = this.track(createFoliageSilhouetteTexture('right', 512));

    const planeGeo = this.track(new THREE.PlaneGeometry(5.6, 4.8, 8, 12));

    const placements: Array<{
      x: number;
      y: number;
      z: number;
      rotY: number;
      side: 'left' | 'right';
      opacity: number;
    }> = [
      { x: -2.2, y: 3.15, z: 7.55, rotY: 0.12, side: 'left', opacity: 0.94 },
      { x: 2.3, y: 3.3, z: 6.9, rotY: -0.14, side: 'right', opacity: 0.92 },
      { x: -2.6, y: 3.45, z: -10.5, rotY: 0.16, side: 'left', opacity: 0.78 },
      { x: 2.65, y: 3.35, z: -36.5, rotY: -0.15, side: 'right', opacity: 0.76 },
      { x: -2.6, y: 3.4, z: -62.5, rotY: 0.14, side: 'left', opacity: 0.75 },
      { x: 2.6, y: 3.45, z: -88.5, rotY: -0.14, side: 'right', opacity: 0.74 },
    ];

    placements.forEach((p, idx) => {
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.foliageVert,
          fragmentShader: SHADERS.foliageFrag,
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: idx * 1.35 },
            uSwayAmplitude: { value: 0.15 },
            uMap: { value: p.side === 'left' ? leftTex : rightTex },
            uSilhouetteColor: { value: new THREE.Color(0x161511) },
            uRimColor: { value: new THREE.Color(0xd2a86a) },
            uOpacity: { value: p.opacity },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      this.dynamic.foliageMaterials.push(mat);

      const foliage = new THREE.Mesh(planeGeo, mat);
      foliage.position.set(p.x, p.y, p.z);
      foliage.rotation.y = p.rotY;
      this.root.add(foliage);
    });
  }

  private buildSunbeams(): void {
    const beamGeo = this.track(new THREE.PlaneGeometry(3.6, 10.5, 1, 1));

    for (let i = 0; i < 10; i++) {
      const zPos = 5.4 - i * 11.2;
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.sunbeamVert,
          fragmentShader: SHADERS.sunbeamFrag,
          uniforms: {
            uTime: { value: 0 },
            uBeamColor: { value: new THREE.Color(0xffe1a6) },
            uIntensity: { value: i === 0 ? 0.24 : 0.13 },
            uSeed: { value: i * 2.3 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      this.dynamic.sunbeamMaterials.push(mat);

      const beam = new THREE.Mesh(beamGeo, mat);
      beam.position.set(i % 2 === 0 ? 0.95 : -0.85, 3.0, zPos);
      beam.rotation.z = 0.38;
      beam.rotation.y = i % 2 === 0 ? -0.25 : 0.25;
      this.root.add(beam);
    }
  }

  private buildDustMotes(maxDpr: number): void {
    const count = 260;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 6.4;
      positions[i * 3 + 1] = Math.random() * 4.4 + 0.35;
      positions[i * 3 + 2] = 8 - Math.random() * 124;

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

    this.dynamic.dustMaterial = material;
    const points = new THREE.Points(geometry, material);
    points.name = 'sunbeam-dust-motes';
    this.root.add(points);
  }

  private buildEraPortals(): void {
    const portalGeo = this.track(new THREE.PlaneGeometry(6.8, 5.0, 1, 1));

    for (let i = 0; i < EPOCHS.length - 1; i++) {
      const current = EPOCHS[i];
      const next = EPOCHS[i + 1];
      if (!current || !next) {
        continue;
      }
      const midZ = (current.chamberZ + next.chamberZ) * 0.5;
      const material = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.surfaceVert,
          fragmentShader: SHADERS.eraPortalFrag,
          uniforms: {
            uTime: { value: 0 },
            uProximity: { value: 0.22 },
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
      portalMesh.position.set(0, 2.5, midZ);
      this.root.add(portalMesh);

      this.dynamic.eraPortals.push({
        material,
        zPosition: midZ,
      });
    }
  }

  private buildWallPlateFrame(
    chamberGroup: THREE.Group,
    epoch: EpochSpec,
    side: -1 | 1,
    zOffset: number
  ): void {
    const reel = new VisualReelTexture(epoch);
    this.dynamic.visualReels.push({
      reel,
      zPosition: epoch.chamberZ + zOffset,
    });

    const frameGroup = new THREE.Group();
    frameGroup.position.set(side * 5.08, 2.15, zOffset);
    frameGroup.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;

    const screenGeo = this.track(new THREE.PlaneGeometry(2.3, 1.45));
    const screenMat = this.track(
      new THREE.MeshStandardMaterial({
        map: reel.texture,
        roughness: 0.72,
        metalness: 0.04,
      })
    );
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.z = 0.05;
    frameGroup.add(screen);

    const walnutGeo = this.track(new THREE.BoxGeometry(2.48, 1.64, 0.08));
    const walnutMat = this.createStoneMaterial(0x2a1f16, 0.7);
    const backing = new THREE.Mesh(walnutGeo, walnutMat);
    backing.castShadow = true;
    backing.receiveShadow = true;
    frameGroup.add(backing);

    const hoodGeo = this.track(new THREE.BoxGeometry(0.95, 0.06, 0.22));
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x9c7b4c,
        roughness: 0.35,
        metalness: 0.8,
      })
    );
    const hood = new THREE.Mesh(hoodGeo, brassMat);
    hood.position.set(0, 0.96, 0.16);
    frameGroup.add(hood);

    const pictureLight = new THREE.PointLight(0xffdca3, 4.8, 7.5, 1.7);
    pictureLight.position.set(0, 0.88, 0.65);
    frameGroup.add(pictureLight);

    chamberGroup.add(frameGroup);
  }

  private buildEpochChamber(epoch: EpochSpec): void {
    const chamberGroup = new THREE.Group();
    chamberGroup.name = `chamber-${epoch.id}`;
    chamberGroup.position.set(0, 0, epoch.chamberZ);

    const builderMap: Record<EpochId, (group: THREE.Group, spec: EpochSpec) => void> = {
      'indus-valley': (g, s) => this.buildIndusChamber(g, s),
      'classical-golden-age': (g, s) => this.buildClassicalChamber(g, s),
      'sultanate-mughal': (g, s) => this.buildMughalChamber(g, s),
      'resistance-swaraj': (g, s) => this.buildSwarajChamber(g, s),
      'republic-cosmos': (g, s) => this.buildCosmosChamber(g, s),
    };

    builderMap[epoch.id](chamberGroup, epoch);

    const idx = EPOCHS.indexOf(epoch);
    const side: -1 | 1 = idx % 2 === 0 ? 1 : -1;
    this.buildWallPlateFrame(chamberGroup, epoch, side, 0.9);
    this.buildWallPlateFrame(chamberGroup, epoch, (side * -1) as -1 | 1, -2.8);

    this.root.add(chamberGroup);
  }

  private registerArtifact(
    chamberGroup: THREE.Group,
    epoch: EpochSpec,
    artifactContent: THREE.Group,
    hitSize: readonly [number, number, number] = [1.8, 1.8, 1.8]
  ): ArtifactHandle {
    const [ax, ay, az] = epoch.artifact.localPosition;
    const artifactRoot = new THREE.Group();
    artifactRoot.name = `artifact-${epoch.artifact.id}`;
    artifactRoot.position.set(ax, ay, az);
    artifactRoot.add(artifactContent);

    const artifactSpot = new THREE.PointLight(0xffdfa8, 4.2, 6.8, 1.8);
    artifactSpot.position.set(0.6, 1.8, 0.9);
    artifactRoot.add(artifactSpot);

    const frameGeo = this.track(
      new THREE.EdgesGeometry(this.track(new THREE.BoxGeometry(1.42, 0.02, 1.42)))
    );
    const frameMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0xd9a86c,
        transparent: true,
        opacity: 0.24,
      })
    );
    const plinthFrame = new THREE.LineSegments(frameGeo, frameMat);
    plinthFrame.position.y = -ay + 0.055;
    artifactRoot.add(plinthFrame);

    const hitGeo = this.track(new THREE.BoxGeometry(hitSize[0], hitSize[1], hitSize[2]));
    const hitMat = this.track(
      new THREE.MeshBasicMaterial({
        visible: false,
      })
    );
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData = {
      artifactId: epoch.artifact.id,
      epochId: epoch.id,
    };
    artifactRoot.add(hitMesh);
    this.hitMeshes.push(hitMesh);

    chamberGroup.add(artifactRoot);

    const handle: ArtifactHandle = {
      epoch,
      spec: epoch.artifact,
      root: artifactRoot,
      hitMesh,
      plinthFrame,
      getWorldPosition: (target = new THREE.Vector3()) => {
        artifactRoot.updateWorldMatrix(true, false);
        return artifactRoot.getWorldPosition(target);
      },
    };

    this.artifacts.set(epoch.artifact.id, handle);
    return handle;
  }

  private buildIndusChamber(group: THREE.Group, epoch: EpochSpec): void {
    const stoneMat = this.createStoneMaterial(0x8e7961, 0.86);
    const terracottaMat = this.createStoneMaterial(epoch.palette.accent, 0.82);

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.36, 0.9, 1.36)),
      stoneMat
    );
    plinth.position.set(0, 0.45, -1.2);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const sealGroup = new THREE.Group();
    const steatiteMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.surfaceVert,
        fragmentShader: SHADERS.reliefChiselFrag,
        uniforms: {
          uTime: { value: 0 },
          uBaseColor: { value: new THREE.Color(0xd2c4ae) },
          uChiselColor: { value: new THREE.Color(0x5d5041) },
          uHighlightColor: { value: new THREE.Color(0xffe7ba) },
          uLightPos: { value: new THREE.Vector3(3, 6, epoch.chamberZ + 3) },
        },
      })
    );
    this.dynamic.reliefMaterials.push(steatiteMat);

    const slab = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.98, 0.98, 0.16)),
      steatiteMat
    );
    slab.castShadow = true;
    slab.receiveShadow = true;
    sealGroup.add(slab);

    const baseStep = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.12, 0.1, 0.3)),
      terracottaMat
    );
    baseStep.position.y = -0.5;
    baseStep.castShadow = true;
    sealGroup.add(baseStep);

    this.registerArtifact(group, epoch, sealGroup, [1.6, 1.6, 1.2]);
  }

  private buildClassicalChamber(group: THREE.Group, epoch: EpochSpec): void {
    const stoneMat = this.createStoneMaterial(0x7c6f5e, 0.85);
    const carvedMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.surfaceVert,
        fragmentShader: SHADERS.reliefChiselFrag,
        uniforms: {
          uTime: { value: 0 },
          uBaseColor: { value: new THREE.Color(0xcabca6) },
          uChiselColor: { value: new THREE.Color(0x52483b) },
          uHighlightColor: { value: new THREE.Color(0xffe5b8) },
          uLightPos: { value: new THREE.Vector3(3, 6, epoch.chamberZ + 3) },
        },
      })
    );
    this.dynamic.reliefMaterials.push(carvedMat);

    const bronzeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x9b7748,
        roughness: 0.34,
        metalness: 0.78,
      })
    );

    const apseArchGeo = this.createArchGeometry(3.3, 4.9, 2.2, 2.5, 4.1, 0.44, false);
    const apseArch = new THREE.Mesh(apseArchGeo, carvedMat);
    apseArch.position.set(0, 0, -4.6);
    apseArch.castShadow = true;
    apseArch.receiveShadow = true;
    group.add(apseArch);

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.3, 0.92, 1.3)),
      stoneMat
    );
    plinth.position.set(0, 0.46, -1.0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const steleGroup = new THREE.Group();
    const steleSlab = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.06, 1.28, 0.16)),
      carvedMat
    );
    steleSlab.castShadow = true;
    steleSlab.receiveShadow = true;
    steleGroup.add(steleSlab);

    const meridianShape = new THREE.Shape();
    meridianShape.absarc(0, 0.08, 0.36, 0, Math.PI * 2, false);
    const meridianHole = new THREE.Path();
    meridianHole.absarc(0, 0.08, 0.31, 0, Math.PI * 2, true);
    meridianShape.holes.push(meridianHole);
    const meridianRing = new THREE.Mesh(
      this.track(
        new THREE.ExtrudeGeometry(meridianShape, {
          depth: 0.025,
          bevelEnabled: false,
          curveSegments: 40,
        })
      ),
      bronzeMat
    );
    meridianRing.position.z = 0.085;
    steleGroup.add(meridianRing);

    const gnomon = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.025, 0.68, 0.04)),
      bronzeMat
    );
    gnomon.position.set(0, 0.08, 0.095);
    gnomon.rotation.z = 0.41;
    steleGroup.add(gnomon);

    this.registerArtifact(group, epoch, steleGroup, [1.7, 1.8, 1.2]);
  }

  private buildMughalChamber(group: THREE.Group, epoch: EpochSpec): void {
    const stoneMat = this.createStoneMaterial(0x88755e, 0.85);
    const plasterMat = this.createPlasterMaterial(0x6e5d4a, 0.9);
    const terracottaMat = this.createStoneMaterial(epoch.palette.accent, 0.8);

    const mehrabGeo = this.createArchGeometry(3.4, 5.1, 2.35, 2.8, 4.45, 0.45, true);
    for (const zPos of [1.8, -4.4]) {
      const mehrab = new THREE.Mesh(mehrabGeo, stoneMat);
      mehrab.position.set(0, 0, zPos);
      mehrab.castShadow = true;
      mehrab.receiveShadow = true;
      group.add(mehrab);
    }

    const barGeoV = this.track(new THREE.BoxGeometry(0.055, 3.2, 0.08));
    const barGeoH = this.track(new THREE.BoxGeometry(0.08, 0.055, 3.6));
    for (const side of [-3.9, 3.9]) {
      const jaaliGroup = new THREE.Group();
      jaaliGroup.position.set(side, 1.85, -1.1);
      for (let i = -3; i <= 3; i++) {
        const vBar = new THREE.Mesh(barGeoV, plasterMat);
        vBar.position.z = i * 0.52;
        vBar.castShadow = true;
        jaaliGroup.add(vBar);
      }
      for (let j = -2; j <= 2; j++) {
        const hBar = new THREE.Mesh(barGeoH, plasterMat);
        hBar.position.y = j * 0.65;
        hBar.castShadow = true;
        jaaliGroup.add(hBar);
      }
      group.add(jaaliGroup);
    }

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.3, 0.88, 1.3)),
      stoneMat
    );
    plinth.position.set(0, 0.44, -1.1);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const astrolabeGroup = new THREE.Group();
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xa5814f,
        roughness: 0.34,
        metalness: 0.78,
      })
    );

    const mater = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 40)),
      brassMat
    );
    mater.rotation.x = Math.PI / 2;
    mater.castShadow = true;
    astrolabeGroup.add(mater);

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const inlay = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8)),
        i % 2 === 0 ? terracottaMat : stoneMat
      );
      inlay.rotation.x = Math.PI / 2;
      inlay.position.set(Math.cos(angle) * 0.49, Math.sin(angle) * 0.49, 0.045);
      astrolabeGroup.add(inlay);
    }

    const reteGroup = new THREE.Group();
    reteGroup.position.z = 0.055;
    const reteShape = new THREE.Shape();
    reteShape.absarc(0, 0.09, 0.38, 0, Math.PI * 2, false);
    const reteHole = new THREE.Path();
    reteHole.absarc(0, 0.09, 0.31, 0, Math.PI * 2, true);
    reteShape.holes.push(reteHole);
    const reteRing = new THREE.Mesh(
      this.track(
        new THREE.ExtrudeGeometry(reteShape, {
          depth: 0.02,
          bevelEnabled: false,
          curveSegments: 36,
        })
      ),
      brassMat
    );
    const crossBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.06, 0.03, 0.022)),
      brassMat
    );
    reteGroup.add(reteRing, crossBar);
    astrolabeGroup.add(reteGroup);
    this.dynamic.astrolabeRete = reteGroup;

    this.registerArtifact(group, epoch, astrolabeGroup, [1.7, 1.8, 1.2]);
  }

  private buildSwarajChamber(group: THREE.Group, epoch: EpochSpec): void {
    const stoneMat = this.createStoneMaterial(0x7c7265, 0.86);

    const bannerGeo = this.track(new THREE.PlaneGeometry(1.12, 3.6, 12, 24));
    for (let i = 0; i < 4; i++) {
      const khadiShaderMat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.khadiClothVert,
          fragmentShader: SHADERS.khadiClothFrag,
          uniforms: {
            uTime: { value: 0 },
            uWindStrength: { value: 0.12 },
            uScrollVelocity: { value: 0 },
            uPhase: { value: i * 1.4 },
            uClothColor: { value: new THREE.Color(0xd9cfbe) },
            uAccentColor: { value: new THREE.Color(0xb84a27) },
            uLightPos: { value: new THREE.Vector3(3, 6, epoch.chamberZ + 3) },
          },
          side: THREE.DoubleSide,
          transparent: true,
        })
      );
      this.dynamic.khadiMaterials.push(khadiShaderMat);

      const banner = new THREE.Mesh(bannerGeo, khadiShaderMat);
      const side = i % 2 === 0 ? -2.75 : 2.75;
      const zPos = i < 2 ? 1.4 : -2.5;
      banner.position.set(side, 2.7, zPos);
      banner.rotation.y = side < 0 ? 0.28 : -0.28;
      group.add(banner);
    }

    const museumPlinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.5, 0.88, 1.1)),
      stoneMat
    );
    museumPlinth.position.set(0, 0.44, -1.0);
    museumPlinth.castShadow = true;
    museumPlinth.receiveShadow = true;
    group.add(museumPlinth);

    const plaqueGroup = new THREE.Group();
    const teakMat = this.createStoneMaterial(0x613e25, 0.72);
    const linenMat = this.createPlasterMaterial(0xdfd6c5, 0.92);

    const backing = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.18, 0.98, 0.14)),
      teakMat
    );
    backing.castShadow = true;
    backing.receiveShadow = true;
    plaqueGroup.add(backing);

    const insert = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.92, 0.72, 0.04)),
      linenMat
    );
    insert.position.z = 0.08;
    plaqueGroup.add(insert);

    this.registerArtifact(group, epoch, plaqueGroup, [1.7, 1.6, 1.1]);
  }

  private buildCosmosChamber(group: THREE.Group, epoch: EpochSpec): void {
    const concreteMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.surfaceVert,
        fragmentShader: SHADERS.blueprintFrag,
        uniforms: {
          uTime: { value: 0 },
          uTransition: { value: 0.45 },
          uPaperColor: { value: new THREE.Color(0x2d2822) },
          uConcreteColor: { value: new THREE.Color(0x68635c) },
          uInkColor: { value: new THREE.Color(0xd8c3a0) },
          uAccentColor: { value: new THREE.Color(0xb84a27) },
          uLightPos: { value: new THREE.Vector3(3, 8, epoch.chamberZ + 3) },
        },
        transparent: true,
      })
    );
    this.dynamic.blueprintMaterial = concreteMat;

    const stoneMat = this.createStoneMaterial(0x6e6961, 0.88);
    const terracottaMat = this.createStoneMaterial(epoch.palette.accent, 0.8);

    for (let l = 0; l < 6; l++) {
      const louver = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(9.2, 0.38, 0.28)),
        concreteMat
      );
      louver.position.set(0, 5.4, 2.2 - l * 1.4);
      louver.rotation.x = 0.28;
      louver.castShadow = true;
      group.add(louver);
    }

    const portalArchGeo = this.createArchGeometry(3.4, 5.2, 2.35, 3.6, 3.6, 0.6, false);
    const concretePortal = new THREE.Mesh(portalArchGeo, concreteMat);
    concretePortal.position.set(0, 0, -4.4);
    concretePortal.castShadow = true;
    concretePortal.receiveShadow = true;
    group.add(concretePortal);

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.4, 0.94, 1.2)),
      stoneMat
    );
    plinth.position.set(0, 0.47, -1.2);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const plaqueGroup = new THREE.Group();
    const aluminumMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xb0aba2,
        roughness: 0.38,
        metalness: 0.65,
      })
    );

    const tablet = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.12, 1.12, 0.14)),
      aluminumMat
    );
    tablet.castShadow = true;
    tablet.receiveShadow = true;
    plaqueGroup.add(tablet);

    const horizonStrip = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.96, 0.08, 0.04)),
      terracottaMat
    );
    horizonStrip.position.z = 0.08;
    plaqueGroup.add(horizonStrip);

    this.registerArtifact(group, epoch, plaqueGroup, [1.7, 1.7, 1.2]);
  }
}
