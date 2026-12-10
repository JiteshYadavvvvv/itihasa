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
  skyMaterial: THREE.ShaderMaterial | null;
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
    skyMaterial: null,
    waterMaterial: null,
    dustMaterial: null,
    reliefMaterials: [],
    khadiMaterials: [],
    blueprintMaterial: null,
    foliageMaterials: [],
    sunbeamMaterials: [],
    eraPortals: [],
    visualReels: [],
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
    this.buildHangingFoliage();
    this.buildSunbeams();
    this.buildDustMotes(maxDpr);
    this.buildEraPortals();

    for (const epoch of EPOCHS) {
      this.buildEpochChamber(epoch);
    }

    scene.add(this.root);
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
        const proximity = THREE.MathUtils.clamp(1.15 - dist / 22, 0.12, 0.75);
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

    if (this.dynamic.astrolabeRete) {
      this.dynamic.astrolabeRete.rotation.z = elapsed * 0.08;
    }

    for (const [id, handle] of this.artifacts) {
      const isHovered = this.hoveredId === id;
      const isActive = this.activeId === id;
      const frameMat = handle.plinthFrame.material as THREE.LineBasicMaterial;
      const targetOpacity = isActive ? 0.92 : isHovered ? 0.68 : 0.2;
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
        metalness: 0.03,
        bumpMap: this.plasterBump,
        bumpScale: 0.02,
        normalMap: this.stoneNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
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
          uZenithColor: { value: new THREE.Color(0xe6dccb) },
          uHorizonColor: { value: new THREE.Color(0xf6ead6) },
          uSunColor: { value: new THREE.Color(0xfff1cf) },
          uSunDir: { value: new THREE.Vector3(0.45, 0.28, -0.85) },
        },
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    this.dynamic.skyMaterial = skyMat;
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

    const geo = this.track(
      new THREE.ExtrudeGeometry(shape, {
        depth,
        bevelEnabled: true,
        bevelSize: 0.028,
        bevelThickness: 0.028,
        bevelSegments: 2,
        curveSegments: 32,
      })
    );
    return geo;
  }

  private buildCorridorArchitecture(): void {
    const totalLength = EPOCHS.length * 32;
    const centerZ = -totalLength * 0.42;

    const floorGeo = this.track(new THREE.PlaneGeometry(38, totalLength));
    const floorMat = this.createStoneMaterial(0xe7dfd0, 0.9);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    this.root.add(floor);

    const galleryWallMat = this.createPlasterMaterial(0xdfd6c6, 0.9);
    const wallGeo = this.track(new THREE.BoxGeometry(0.85, 6.2, totalLength));
    for (const side of [-7.6, 7.6]) {
      const wall = new THREE.Mesh(wallGeo, galleryWallMat);
      wall.position.set(side, 3.1, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const colonnadeArchGeo = this.createArchGeometry(7.2, 6.0, 3.35, 3.1, 5.05, 0.52, false);
    const stoneMat = this.createStoneMaterial(0xdad0be, 0.86);
    for (let z = 6.2; z >= -114; z -= 6.5) {
      const arch = new THREE.Mesh(colonnadeArchGeo, stoneMat);
      arch.position.set(0, 0, z);
      arch.castShadow = true;
      arch.receiveShadow = true;
      this.root.add(arch);
    }

    const curbGeo = this.track(new THREE.BoxGeometry(0.45, 0.14, totalLength));
    const curbMat = this.createStoneMaterial(0xcbbca6, 0.88);
    for (const side of [-3.55, 3.55]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(side, 0.07, centerZ);
      curb.receiveShadow = true;
      curb.castShadow = true;
      this.root.add(curb);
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
      { x: -2.4, y: 3.3, z: 7.4, rotY: 0.12, side: 'left', opacity: 0.82 },
      { x: 2.5, y: 3.45, z: 6.2, rotY: -0.14, side: 'right', opacity: 0.78 },
      { x: -2.8, y: 3.5, z: -10.5, rotY: 0.16, side: 'left', opacity: 0.72 },
      { x: 2.75, y: 3.35, z: -36.5, rotY: -0.15, side: 'right', opacity: 0.72 },
      { x: -2.7, y: 3.4, z: -62.5, rotY: 0.14, side: 'left', opacity: 0.7 },
      { x: 2.7, y: 3.45, z: -88.5, rotY: -0.14, side: 'right', opacity: 0.68 },
    ];

    placements.forEach((p, idx) => {
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.foliageVert,
          fragmentShader: SHADERS.foliageFrag,
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: idx * 1.35 },
            uSwayAmplitude: { value: 0.16 },
            uMap: { value: p.side === 'left' ? leftTex : rightTex },
            uSilhouetteColor: { value: new THREE.Color(0x3a372f) },
            uRimColor: { value: new THREE.Color(0xcab48c) },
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
    const beamGeo = this.track(new THREE.PlaneGeometry(3.8, 10.5, 1, 1));

    for (let i = 0; i < 12; i++) {
      const zPos = 4.5 - i * 9.8;
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.sunbeamVert,
          fragmentShader: SHADERS.sunbeamFrag,
          uniforms: {
            uTime: { value: 0 },
            uBeamColor: { value: new THREE.Color(0xfff1cf) },
            uIntensity: { value: 0.17 },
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
      beam.position.set(i % 2 === 0 ? 1.15 : -0.9, 3.1, zPos);
      beam.rotation.z = 0.42;
      beam.rotation.y = i % 2 === 0 ? -0.28 : 0.28;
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
      positions[i * 3] = (Math.random() - 0.5) * 6.8;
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
          uDustColor: { value: new THREE.Color(0xfff2d2) },
          uAccentColor: { value: new THREE.Color(0xe6be8a) },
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
            uProximity: { value: 0.25 },
            uColorA: { value: new THREE.Color(current.palette.plaster) },
            uColorB: { value: new THREE.Color(next.palette.plaster) },
            uAccentColor: { value: new THREE.Color(0xe8d9be) },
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

  private buildVisualReelDisplay(
    chamberGroup: THREE.Group,
    epoch: EpochSpec,
    x: number,
    z: number,
    rotY: number
  ): void {
    const reel = new VisualReelTexture(epoch);
    this.dynamic.visualReels.push({
      reel,
      zPosition: epoch.chamberZ + z,
    });

    const frameGroup = new THREE.Group();
    frameGroup.position.set(x, 1.85, z);
    frameGroup.rotation.y = rotY;

    const screenGeo = this.track(new THREE.PlaneGeometry(2.1, 1.32));
    const screenMat = this.track(
      new THREE.MeshStandardMaterial({
        map: reel.texture,
        roughness: 0.88,
        metalness: 0.02,
      })
    );
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.z = 0.04;
    frameGroup.add(screen);

    const backingGeo = this.track(new THREE.BoxGeometry(2.26, 1.48, 0.07));
    const backingMat = this.createStoneMaterial(0xd8cfbe, 0.86);
    const backing = new THREE.Mesh(backingGeo, backingMat);
    backing.castShadow = true;
    backing.receiveShadow = true;
    frameGroup.add(backing);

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

    const isEven = EPOCHS.indexOf(epoch) % 2 === 0;
    this.buildVisualReelDisplay(
      chamberGroup,
      epoch,
      isEven ? 3.85 : -3.85,
      1.55,
      isEven ? -0.48 : 0.48
    );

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

    const frameGeo = this.track(
      new THREE.EdgesGeometry(this.track(new THREE.BoxGeometry(1.42, 0.02, 1.42)))
    );
    const frameMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0xb84a27,
        transparent: true,
        opacity: 0.2,
      })
    );
    const plinthFrame = new THREE.LineSegments(frameGeo, frameMat);
    plinthFrame.position.y = -ay + 0.025;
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
    const stoneMat = this.createStoneMaterial(epoch.palette.stone, 0.86);
    const plasterMat = this.createPlasterMaterial(epoch.palette.plaster, 0.9);
    const terracottaMat = this.createStoneMaterial(epoch.palette.accent, 0.82);

    const stepCount = 4;
    for (let i = 0; i < stepCount; i++) {
      const span = 6.6 - i * 0.95;
      const stepHeight = 0.16;
      const geo = this.track(new THREE.BoxGeometry(span, stepHeight, span * 0.92));
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? plasterMat : stoneMat);
      mesh.position.set(0, (stepCount - 1 - i) * stepHeight * 0.5 - 0.1, -1.2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const waterGeo = this.track(new THREE.PlaneGeometry(4.2, 3.8, 44, 44));
    const waterMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.waterVert,
        fragmentShader: SHADERS.waterFrag,
        uniforms: {
          uTime: { value: 0 },
          uRippleAmplitude: { value: 0.02 },
          uDeepColor: { value: new THREE.Color(0x4b5d62) },
          uCausticColor: { value: new THREE.Color(0xf6ecd8) },
          uEdgeColor: { value: new THREE.Color(0xb84a27) },
        },
        transparent: true,
      })
    );
    this.dynamic.waterMaterial = waterMat;

    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.25, -1.2);
    group.add(water);

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.28, 0.92, 1.28)),
      stoneMat
    );
    plinth.position.set(0, 0.46, -1.2);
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
          uBaseColor: { value: new THREE.Color(0xdad1c1) },
          uChiselColor: { value: new THREE.Color(0x887b69) },
          uHighlightColor: { value: new THREE.Color(0xf5f1e8) },
          uLightPos: { value: new THREE.Vector3(6, 10, epoch.chamberZ + 5) },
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
    const stoneMat = this.createStoneMaterial(epoch.palette.stone, 0.85);
    const carvedMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.surfaceVert,
        fragmentShader: SHADERS.reliefChiselFrag,
        uniforms: {
          uTime: { value: 0 },
          uBaseColor: { value: new THREE.Color(0xd5cab8) },
          uChiselColor: { value: new THREE.Color(0x918472) },
          uHighlightColor: { value: new THREE.Color(0xf5f1e8) },
          uLightPos: { value: new THREE.Vector3(6, 10, epoch.chamberZ + 5) },
        },
      })
    );
    this.dynamic.reliefMaterials.push(carvedMat);

    const bronzeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7c5c3e,
        roughness: 0.36,
        metalness: 0.72,
      })
    );

    const apseArchGeo = this.createArchGeometry(3.4, 4.9, 2.2, 2.5, 4.1, 0.44, false);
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
    const stoneMat = this.createStoneMaterial(epoch.palette.stone, 0.85);
    const plasterMat = this.createPlasterMaterial(epoch.palette.plaster, 0.9);
    const terracottaMat = this.createStoneMaterial(epoch.palette.accent, 0.8);

    const mehrabGeo = this.createArchGeometry(3.45, 5.1, 2.35, 2.8, 4.45, 0.45, true);
    for (const zPos of [1.8, -4.4]) {
      const mehrab = new THREE.Mesh(mehrabGeo, stoneMat);
      mehrab.position.set(0, 0, zPos);
      mehrab.castShadow = true;
      mehrab.receiveShadow = true;
      group.add(mehrab);
    }

    const barGeoV = this.track(new THREE.BoxGeometry(0.055, 3.2, 0.08));
    const barGeoH = this.track(new THREE.BoxGeometry(0.08, 0.055, 3.6));
    for (const side of [-4.05, 4.05]) {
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
      plasterMat
    );
    plinth.position.set(0, 0.44, -1.1);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const astrolabeGroup = new THREE.Group();
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x9c7b4c,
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
    const stoneMat = this.createStoneMaterial(epoch.palette.stone, 0.86);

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
            uClothColor: { value: new THREE.Color(0xf2ece0) },
            uAccentColor: { value: new THREE.Color(0xb84a27) },
            uLightPos: { value: new THREE.Vector3(6, 10, epoch.chamberZ + 5) },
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
    const teakMat = this.createStoneMaterial(0x6f472b, 0.72);
    const linenMat = this.createPlasterMaterial(0xf2ece0, 0.92);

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
          uTransition: { value: 0.35 },
          uPaperColor: { value: new THREE.Color(0xf5f1e8) },
          uConcreteColor: { value: new THREE.Color(epoch.palette.stone) },
          uInkColor: { value: new THREE.Color(0x161513) },
          uAccentColor: { value: new THREE.Color(0xb84a27) },
          uLightPos: { value: new THREE.Vector3(6, 12, epoch.chamberZ + 5) },
        },
        transparent: true,
      })
    );
    this.dynamic.blueprintMaterial = concreteMat;

    const stoneMat = this.createStoneMaterial(epoch.palette.stone, 0.88);
    const terracottaMat = this.createStoneMaterial(epoch.palette.accent, 0.8);

    for (let l = 0; l < 6; l++) {
      const louver = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(9.6, 0.38, 0.28)),
        concreteMat
      );
      louver.position.set(0, 5.5, 2.2 - l * 1.4);
      louver.rotation.x = 0.28;
      louver.castShadow = true;
      group.add(louver);
    }

    const portalArchGeo = this.createArchGeometry(3.45, 5.2, 2.35, 3.6, 3.6, 0.6, false);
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
        color: 0xc9c5bc,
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
