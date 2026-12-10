import * as THREE from 'three';
import { EPOCHS, type ArtifactSpec, type EpochId, type EpochSpec } from '../data/epochs';
import { SHADERS } from '../shaders';
import { HumanPresenceGroup } from './HumanPresence';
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
  waterMaterial: THREE.ShaderMaterial | null;
  dustMaterial: THREE.ShaderMaterial | null;
  reliefMaterials: THREE.ShaderMaterial[];
  khadiMaterials: THREE.ShaderMaterial[];
  blueprintMaterial: THREE.ShaderMaterial | null;
  eraPortals: Array<{
    material: THREE.ShaderMaterial;
    zPosition: number;
  }>;
  visualReels: Array<{
    reel: VisualReelTexture;
    zPosition: number;
  }>;
  armillaryArcs: THREE.Mesh[];
  astrolabeRete: THREE.Group | null;
  charkhaWheel: THREE.Group | null;
  charkhaSpindle: THREE.Mesh | null;
  aryabhataBus: THREE.Group | null;
  pashupatiSeal: THREE.Group | null;
}

export class Chambers {
  public readonly root = new THREE.Group();
  private readonly artifacts = new Map<string, ArtifactHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly plasterBump: THREE.Texture;
  private readonly humanPresence: HumanPresenceGroup;

  private readonly dynamic: DynamicUpdaters = {
    waterMaterial: null,
    dustMaterial: null,
    reliefMaterials: [],
    khadiMaterials: [],
    blueprintMaterial: null,
    eraPortals: [],
    visualReels: [],
    armillaryArcs: [],
    astrolabeRete: null,
    charkhaWheel: null,
    charkhaSpindle: null,
    aryabhataBus: null,
    pashupatiSeal: null,
  };

  private hoveredId: string | null = null;
  private activeId: string | null = null;
  private charkhaAngularVelocity = 0.22;

  constructor(scene: THREE.Scene, maxDpr = 2) {
    const loader = new THREE.TextureLoader();
    this.plasterBump = this.track(loader.load('/textures/plaster_bump.png'));
    this.plasterBump.wrapS = THREE.RepeatWrapping;
    this.plasterBump.wrapT = THREE.RepeatWrapping;
    this.plasterBump.repeat.set(4, 4);

    this.humanPresence = new HumanPresenceGroup(this.plasterBump);

    this.buildCorridorSpine();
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
        const proximity = THREE.MathUtils.clamp(1.15 - dist / 22, 0.15, 0.85);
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
        const targetTransition = THREE.MathUtils.clamp(1.0 - distToCosmos / 24, 0.14, 1.0);
        const current = Number(this.dynamic.blueprintMaterial.uniforms['uTransition'].value ?? 0.14);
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

    if (this.dynamic.pashupatiSeal) {
      this.dynamic.pashupatiSeal.rotation.y = Math.sin(elapsed * 0.35) * 0.12;
    }

    this.dynamic.armillaryArcs.forEach((arc, index) => {
      const dir = index % 2 === 0 ? 1 : -1;
      arc.rotation.y += delta * (0.14 + index * 0.06) * dir;
    });

    if (this.dynamic.astrolabeRete) {
      this.dynamic.astrolabeRete.rotation.z = elapsed * 0.12;
    }

    const targetSpeed = 0.2 + Math.min(Math.abs(scrollVelocity) * 0.14, 12);
    const blend = 1 - Math.exp(-5.0 * delta);
    this.charkhaAngularVelocity = THREE.MathUtils.lerp(
      this.charkhaAngularVelocity,
      targetSpeed,
      blend
    );

    if (this.dynamic.charkhaWheel) {
      const sign = scrollVelocity < -0.05 ? -1 : 1;
      this.dynamic.charkhaWheel.rotation.z -=
        delta * this.charkhaAngularVelocity * sign;
    }
    if (this.dynamic.charkhaSpindle) {
      this.dynamic.charkhaSpindle.rotation.x +=
        delta * this.charkhaAngularVelocity * 3.0;
    }

    if (this.dynamic.aryabhataBus) {
      this.dynamic.aryabhataBus.rotation.y = elapsed * 0.18;
    }

    this.humanPresence.update(elapsed, scrollVelocity);

    for (const [id, handle] of this.artifacts) {
      const isHovered = this.hoveredId === id;
      const isActive = this.activeId === id;
      const frameMat = handle.plinthFrame.material as THREE.LineBasicMaterial;
      const targetOpacity = isActive ? 0.95 : isHovered ? 0.72 : 0.22;
      frameMat.opacity = THREE.MathUtils.lerp(frameMat.opacity, targetOpacity, 0.14);

      const targetScale = isActive ? 1.06 : isHovered ? 1.03 : 1.0;
      const s = THREE.MathUtils.lerp(handle.plinthFrame.scale.x, targetScale, 0.14);
      handle.plinthFrame.scale.set(s, 1, s);
    }
  }

  public dispose(): void {
    this.humanPresence.dispose();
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

  private createPlasterMaterial(color: number, roughness = 0.88): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.04,
        bumpMap: this.plasterBump,
        bumpScale: 0.022,
      })
    );
  }

  private buildCorridorSpine(): void {
    const totalLength = EPOCHS.length * 32;
    const centerZ = -totalLength * 0.42;
    const floorGeo = this.track(new THREE.PlaneGeometry(36, totalLength));
    const floorMat = this.createPlasterMaterial(0xeae4d7, 0.92);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, centerZ);
    floor.receiveShadow = true;
    this.root.add(floor);

    const wainscotMat = this.createPlasterMaterial(0xe2dacb, 0.88);
    const wallGeo = this.track(new THREE.BoxGeometry(0.65, 5.8, totalLength));
    for (const side of [-7.4, 7.4]) {
      const wall = new THREE.Mesh(wallGeo, wainscotMat);
      wall.position.set(side, 2.9, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const pilasterMat = this.createPlasterMaterial(0xd8cfbe, 0.86);
    const pilasterGeo = this.track(new THREE.BoxGeometry(0.45, 5.8, 0.55));
    const beamGeo = this.track(new THREE.BoxGeometry(15.2, 0.36, 0.45));
    for (let z = 10; z >= -122; z -= 6.5) {
      for (const side of [-6.9, 6.9]) {
        const pilaster = new THREE.Mesh(pilasterGeo, pilasterMat);
        pilaster.position.set(side, 2.9, z);
        pilaster.castShadow = true;
        pilaster.receiveShadow = true;
        this.root.add(pilaster);
      }

      const beam = new THREE.Mesh(beamGeo, pilasterMat);
      beam.position.set(0, 5.85, z);
      beam.castShadow = true;
      this.root.add(beam);
    }

    const inlayGeo = this.track(new THREE.BoxGeometry(0.06, 0.01, totalLength));
    const inlayMat = this.createPlasterMaterial(0xb84a27, 0.84);
    for (const xOffset of [-3.4, 3.4]) {
      const inlay = new THREE.Mesh(inlayGeo, inlayMat);
      inlay.position.set(xOffset, 0.005, centerZ);
      inlay.receiveShadow = true;
      this.root.add(inlay);
    }
  }

  private buildDustMotes(maxDpr: number): void {
    const count = 240;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 11;
      positions[i * 3 + 1] = Math.random() * 5.0 + 0.35;
      positions[i * 3 + 2] = 8 - Math.random() * 124;

      scales[i] = 0.4 + Math.random() * 0.8;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.2 + Math.random() * 0.38;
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
          uDustColor: { value: new THREE.Color(0xcabca4) },
          uAccentColor: { value: new THREE.Color(0xb84a27) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
      })
    );

    this.dynamic.dustMaterial = material;
    const points = new THREE.Points(geometry, material);
    points.name = 'gallery-dust-motes';
    this.root.add(points);
  }

  private buildEraPortals(): void {
    const portalGeo = this.track(new THREE.PlaneGeometry(7.2, 5.2, 1, 1));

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
            uProximity: { value: 0.3 },
            uColorA: { value: new THREE.Color(current.palette.plaster) },
            uColorB: { value: new THREE.Color(next.palette.plaster) },
            uAccentColor: { value: new THREE.Color(0xb84a27) },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );

      const portalMesh = new THREE.Mesh(portalGeo, material);
      portalMesh.position.set(0, 2.6, midZ);
      portalMesh.name = `era-threshold-${current.id}-to-${next.id}`;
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
    frameGroup.position.set(x, 1.9, z);
    frameGroup.rotation.y = rotY;

    const screenGeo = this.track(new THREE.PlaneGeometry(2.4, 1.5));
    const screenMat = this.track(
      new THREE.MeshStandardMaterial({
        map: reel.texture,
        roughness: 0.85,
        metalness: 0.02,
      })
    );
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.z = 0.045;
    frameGroup.add(screen);

    const backingGeo = this.track(new THREE.BoxGeometry(2.58, 1.68, 0.08));
    const backingMat = this.createPlasterMaterial(0xded6c6, 0.8);
    const backing = new THREE.Mesh(backingGeo, backingMat);
    backing.castShadow = true;
    backing.receiveShadow = true;
    frameGroup.add(backing);

    const standGeo = this.track(new THREE.BoxGeometry(0.18, 1.05, 0.14));
    const stand = new THREE.Mesh(standGeo, backingMat);
    stand.position.y = -1.35;
    stand.castShadow = true;
    stand.receiveShadow = true;
    frameGroup.add(stand);

    chamberGroup.add(frameGroup);
  }

  private buildEpochChamber(epoch: EpochSpec): void {
    const chamberGroup = new THREE.Group();
    chamberGroup.name = `chamber-${epoch.id}`;
    chamberGroup.position.set(0, 0, epoch.chamberZ);

    const galleryWash = new THREE.PointLight(0xfff4e0, 9, 24, 1.5);
    galleryWash.position.set(-2.5, 4.8, 2.2);
    chamberGroup.add(galleryWash);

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
      isEven ? 3.55 : -3.55,
      1.75,
      isEven ? -0.42 : 0.42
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
      new THREE.EdgesGeometry(this.track(new THREE.BoxGeometry(1.55, 0.03, 1.55)))
    );
    const frameMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0xb84a27,
        transparent: true,
        opacity: 0.22,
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
    const stoneMat = this.createPlasterMaterial(epoch.palette.stone, 0.88);
    const plasterMat = this.createPlasterMaterial(epoch.palette.plaster, 0.9);
    const terracottaMat = this.createPlasterMaterial(epoch.palette.accent, 0.85);

    const stepCount = 4;
    for (let i = 0; i < stepCount; i++) {
      const span = 10.2 - i * 1.45;
      const stepHeight = 0.22;
      const geo = this.track(new THREE.BoxGeometry(span, stepHeight, span * 0.88));
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? plasterMat : stoneMat);
      mesh.position.set(0, (stepCount - 1 - i) * stepHeight * 0.5 - 0.15, -1.2);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }

    const wallGeo = this.track(new THREE.BoxGeometry(1.15, 3.1, 9.6));
    for (const side of [-5.1, 5.1]) {
      const wall = new THREE.Mesh(wallGeo, stoneMat);
      wall.position.set(side, 1.55, -1.2);
      wall.castShadow = true;
      wall.receiveShadow = true;
      group.add(wall);
    }

    const rearWall = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(9.6, 3.4, 0.65)),
      stoneMat
    );
    rearWall.position.set(0, 1.7, -5.85);
    rearWall.castShadow = true;
    rearWall.receiveShadow = true;
    group.add(rearWall);

    const buttressGeo = this.track(new THREE.BoxGeometry(0.85, 3.7, 0.95));
    for (const bx of [-3.1, -1.05, 1.05, 3.1]) {
      const buttress = new THREE.Mesh(buttressGeo, plasterMat);
      buttress.position.set(bx, 1.85, -5.45);
      buttress.castShadow = true;
      buttress.receiveShadow = true;
      group.add(buttress);
    }

    const fgPierGeo = this.track(new THREE.BoxGeometry(0.75, 1.6, 0.75));
    for (const fx of [-3.4, 3.4]) {
      const pier = new THREE.Mesh(fgPierGeo, terracottaMat);
      pier.position.set(fx, 0.8, 2.75);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);
    }

    const waterGeo = this.track(new THREE.PlaneGeometry(4.4, 3.8, 44, 44));
    const waterMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.waterVert,
        fragmentShader: SHADERS.waterFrag,
        uniforms: {
          uTime: { value: 0 },
          uRippleAmplitude: { value: 0.022 },
          uDeepColor: { value: new THREE.Color(0x4f6166) },
          uCausticColor: { value: new THREE.Color(0xefe7d6) },
          uEdgeColor: { value: new THREE.Color(0xb84a27) },
        },
        transparent: true,
      })
    );
    this.dynamic.waterMaterial = waterMat;

    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.3, -1.2);
    group.add(water);

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.35, 0.96, 1.35)),
      plasterMat
    );
    plinth.position.set(0, 0.48, -1.2);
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
      this.track(new THREE.BoxGeometry(1.02, 1.02, 0.18)),
      steatiteMat
    );
    slab.castShadow = true;
    slab.receiveShadow = true;
    sealGroup.add(slab);

    const baseStep = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.16, 0.12, 0.34)),
      terracottaMat
    );
    baseStep.position.y = -0.54;
    baseStep.castShadow = true;
    sealGroup.add(baseStep);

    const reliefDais = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.42, 0.08, 0.05)),
      stoneMat
    );
    reliefDais.position.set(0, -0.24, 0.1);
    const reliefTorso = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.18, 0.3, 0.06)),
      stoneMat
    );
    reliefTorso.position.set(0, -0.02, 0.11);
    const reliefCrown = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.32, 0.08, 0.05)),
      terracottaMat
    );
    reliefCrown.position.set(0, 0.2, 0.11);
    sealGroup.add(reliefDais, reliefTorso, reliefCrown);

    for (let i = -2; i <= 2; i++) {
      const glyph = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.05, 0.11, 0.03)),
        terracottaMat
      );
      glyph.position.set(i * 0.14, 0.38, 0.1);
      sealGroup.add(glyph);
    }

    this.dynamic.pashupatiSeal = sealGroup;
    this.registerArtifact(group, epoch, sealGroup, [1.6, 1.6, 1.2]);

    this.humanPresence.addFigures(
      group,
      [
        {
          pose: 'waterBearer',
          position: [2.75, 0.28, 0.55],
          rotationY: -0.45,
          scale: 0.94,
          tint: 0x99826a,
        },
        {
          pose: 'kneelingAttendant',
          position: [-2.45, 0.28, -2.55],
          rotationY: 0.52,
          scale: 0.92,
          tint: 0x87725d,
        },
      ]
    );
  }

  private buildClassicalChamber(group: THREE.Group, epoch: EpochSpec): void {
    const stoneMat = this.createPlasterMaterial(epoch.palette.stone, 0.85);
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
    const terracottaMat = this.createPlasterMaterial(epoch.palette.accent, 0.82);

    const shaftGeo = this.track(new THREE.CylinderGeometry(0.32, 0.36, 4.1, 8));
    const capGeo = this.track(new THREE.BoxGeometry(0.95, 0.34, 0.95));
    const baseGeo = this.track(new THREE.BoxGeometry(1.02, 0.36, 1.02));
    const lintelGeo = this.track(new THREE.BoxGeometry(8.2, 0.42, 0.72));

    for (let row = 0; row < 4; row++) {
      const zPos = 3.2 - row * 2.9;
      for (const side of [-3.6, 3.6]) {
        const pillar = new THREE.Group();
        pillar.position.set(side, 0, zPos);

        const base = new THREE.Mesh(baseGeo, carvedMat);
        base.position.y = 0.18;
        base.castShadow = true;
        base.receiveShadow = true;

        const shaft = new THREE.Mesh(shaftGeo, stoneMat);
        shaft.position.y = 2.4;
        shaft.castShadow = true;
        shaft.receiveShadow = true;

        const cap = new THREE.Mesh(capGeo, carvedMat);
        cap.position.y = 4.62;
        cap.castShadow = true;

        pillar.add(base, shaft, cap);
        group.add(pillar);
      }

      const lintel = new THREE.Mesh(lintelGeo, stoneMat);
      lintel.position.set(0, 5.0, zPos);
      lintel.castShadow = true;
      lintel.receiveShadow = true;
      group.add(lintel);
    }

    const apsePanelGeo = this.track(new THREE.BoxGeometry(2.6, 4.4, 0.48));
    for (let idx = -1; idx <= 1; idx++) {
      const panel = new THREE.Mesh(apsePanelGeo, carvedMat);
      const angle = idx * 0.32;
      panel.position.set(Math.sin(angle) * 2.55, 2.2, -5.7 + Math.abs(idx) * 0.55);
      panel.rotation.y = -angle;
      panel.castShadow = true;
      panel.receiveShadow = true;
      group.add(panel);
    }

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.3, 0.86, 1.3)),
      stoneMat
    );
    plinth.position.set(0, 0.43, -1.0);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const armillaryGroup = new THREE.Group();
    const arcConfigs = [
      { outer: 0.78, inner: 0.7, tiltX: 0.3, tiltZ: 0.12 },
      { outer: 0.64, inner: 0.56, tiltX: -0.45, tiltZ: 0.42 },
      { outer: 0.5, inner: 0.43, tiltX: 0.78, tiltZ: -0.25 },
    ];

    for (const cfg of arcConfigs) {
      const arcShape = new THREE.Shape();
      arcShape.absarc(0, 0, cfg.outer, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0, 0, cfg.inner, 0, Math.PI * 2, true);
      arcShape.holes.push(hole);

      const arcGeo = this.track(
        new THREE.ExtrudeGeometry(arcShape, {
          depth: 0.045,
          bevelEnabled: true,
          bevelSize: 0.008,
          bevelThickness: 0.008,
          bevelSegments: 2,
          curveSegments: 40,
        })
      );
      arcGeo.center();

      const arcMesh = new THREE.Mesh(arcGeo, bronzeMat);
      arcMesh.rotation.set(cfg.tiltX, 0, cfg.tiltZ);
      arcMesh.castShadow = true;
      armillaryGroup.add(arcMesh);
      this.dynamic.armillaryArcs.push(arcMesh);
    }

    const gnomonDisc = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 24)),
      terracottaMat
    );
    gnomonDisc.rotation.x = Math.PI / 2;
    gnomonDisc.castShadow = true;
    armillaryGroup.add(gnomonDisc);

    const axisBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.03, 1.72, 0.03)),
      bronzeMat
    );
    axisBar.rotation.z = 0.41;
    axisBar.castShadow = true;
    armillaryGroup.add(axisBar);

    this.registerArtifact(group, epoch, armillaryGroup, [1.8, 1.8, 1.8]);

    this.humanPresence.addFigures(
      group,
      [
        {
          pose: 'seatedScholar',
          position: [-2.3, 0, 0.85],
          rotationY: 0.42,
          scale: 0.98,
          tint: 0x7e7466,
        },
        {
          pose: 'seatedScholar',
          position: [2.45, 0, -2.9],
          rotationY: -0.48,
          scale: 0.94,
          tint: 0x8f8576,
        },
      ]
    );
  }

  private buildMughalChamber(group: THREE.Group, epoch: EpochSpec): void {
    const stoneMat = this.createPlasterMaterial(epoch.palette.stone, 0.86);
    const plasterMat = this.createPlasterMaterial(epoch.palette.plaster, 0.9);
    const terracottaMat = this.createPlasterMaterial(epoch.palette.accent, 0.8);

    const archShape = new THREE.Shape();
    archShape.moveTo(-3.8, 0);
    archShape.lineTo(3.8, 0);
    archShape.lineTo(3.8, 5.2);
    archShape.lineTo(-3.8, 5.2);
    archShape.closePath();

    const cutout = new THREE.Path();
    cutout.moveTo(-2.5, 0);
    cutout.lineTo(-2.5, 2.9);
    cutout.quadraticCurveTo(-2.2, 4.1, 0, 4.55);
    cutout.quadraticCurveTo(2.2, 4.1, 2.5, 2.9);
    cutout.lineTo(2.5, 0);
    cutout.closePath();
    archShape.holes.push(cutout);

    const archGeo = this.track(
      new THREE.ExtrudeGeometry(archShape, {
        depth: 0.48,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.02,
        bevelSegments: 2,
      })
    );

    for (const zPos of [2.6, -1.1, -4.8]) {
      const archWall = new THREE.Mesh(archGeo, stoneMat);
      archWall.position.set(0, 0, zPos - 0.24);
      archWall.castShadow = true;
      archWall.receiveShadow = true;
      group.add(archWall);
    }

    const pishtaqBack = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(7.2, 4.6, 0.45)),
      plasterMat
    );
    pishtaqBack.position.set(0, 2.3, -5.85);
    pishtaqBack.receiveShadow = true;
    group.add(pishtaqBack);

    const medallion = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.68, 0.68, 0.08, 8)),
      terracottaMat
    );
    medallion.rotation.x = Math.PI / 2;
    medallion.position.set(0, 3.05, -5.6);
    medallion.castShadow = true;
    group.add(medallion);

    const barGeoV = this.track(new THREE.BoxGeometry(0.06, 3.2, 0.08));
    const barGeoH = this.track(new THREE.BoxGeometry(0.08, 0.06, 3.6));
    for (const side of [-4.15, 4.15]) {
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
      this.track(new THREE.BoxGeometry(1.3, 0.85, 1.3)),
      plasterMat
    );
    plinth.position.set(0, 0.425, -1.1);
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
      this.track(new THREE.CylinderGeometry(0.72, 0.72, 0.08, 40)),
      brassMat
    );
    mater.rotation.x = Math.PI / 2;
    mater.castShadow = true;
    astrolabeGroup.add(mater);

    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const inlay = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.048, 0.048, 0.02, 8)),
        i % 2 === 0 ? terracottaMat : stoneMat
      );
      inlay.rotation.x = Math.PI / 2;
      inlay.position.set(Math.cos(angle) * 0.52, Math.sin(angle) * 0.52, 0.045);
      astrolabeGroup.add(inlay);
    }

    const reteGroup = new THREE.Group();
    reteGroup.position.z = 0.06;

    const reteShape = new THREE.Shape();
    reteShape.absarc(0, 0.1, 0.4, 0, Math.PI * 2, false);
    const reteHole = new THREE.Path();
    reteHole.absarc(0, 0.1, 0.33, 0, Math.PI * 2, true);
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
      this.track(new THREE.BoxGeometry(1.12, 0.032, 0.024)),
      brassMat
    );
    reteGroup.add(reteRing, crossBar);
    astrolabeGroup.add(reteGroup);
    this.dynamic.astrolabeRete = reteGroup;

    const kursi = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(0.24, 0.18, 0.06)),
      brassMat
    );
    kursi.position.set(0, 0.78, 0);
    astrolabeGroup.add(kursi);

    this.registerArtifact(group, epoch, astrolabeGroup, [1.7, 1.8, 1.2]);

    this.humanPresence.addFigures(
      group,
      [
        {
          pose: 'courtierArchitect',
          position: [-2.2, 0, 1.1],
          rotationY: 0.36,
          scale: 1.0,
          tint: 0x7a6f62,
        },
        {
          pose: 'courtierArchitect',
          position: [2.35, 0, -2.45],
          rotationY: -0.5,
          scale: 0.95,
          tint: 0x8c7e6e,
        },
      ]
    );
  }

  private buildSwarajChamber(group: THREE.Group, epoch: EpochSpec): void {
    const plasterMat = this.createPlasterMaterial(epoch.palette.plaster, 0.88);
    const stoneMat = this.createPlasterMaterial(epoch.palette.stone, 0.86);

    const colGeo = this.track(new THREE.CylinderGeometry(0.3, 0.34, 4.8, 24));
    const plinthGeo = this.track(new THREE.BoxGeometry(0.92, 0.32, 0.92));

    for (let i = 0; i < 4; i++) {
      const zPos = 3.2 - i * 2.8;
      for (const side of [-3.9, 3.9]) {
        const colBase = new THREE.Mesh(plinthGeo, stoneMat);
        colBase.position.set(side, 0.16, zPos);
        colBase.castShadow = true;
        colBase.receiveShadow = true;

        const col = new THREE.Mesh(colGeo, plasterMat);
        col.position.set(side, 2.72, zPos);
        col.castShadow = true;
        col.receiveShadow = true;

        const colCap = new THREE.Mesh(plinthGeo, stoneMat);
        colCap.position.set(side, 5.2, zPos);
        colCap.castShadow = true;

        group.add(colBase, col, colCap);
      }
    }

    const balustrade = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(8.8, 1.1, 0.48)),
      stoneMat
    );
    balustrade.position.set(0, 0.55, -5.6);
    balustrade.castShadow = true;
    balustrade.receiveShadow = true;
    group.add(balustrade);

    const balusterGeo = this.track(new THREE.CylinderGeometry(0.09, 0.11, 1.15, 12));
    for (let bx = -3.6; bx <= 3.6; bx += 0.9) {
      const baluster = new THREE.Mesh(balusterGeo, plasterMat);
      baluster.position.set(bx, 1.65, -5.6);
      baluster.castShadow = true;
      group.add(baluster);
    }
    const handrail = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(8.8, 0.18, 0.56)),
      stoneMat
    );
    handrail.position.set(0, 2.28, -5.6);
    handrail.castShadow = true;
    group.add(handrail);

    const bannerGeo = this.track(new THREE.PlaneGeometry(1.02, 3.5, 12, 24));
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
      const side = i % 2 === 0 ? -2.65 : 2.65;
      const zPos = i < 2 ? 1.5 : -2.6;
      banner.position.set(side, 2.6, zPos);
      banner.rotation.y = side < 0 ? 0.32 : -0.32;
      group.add(banner);
    }

    const museumPlinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(2.1, 0.72, 0.9)),
      stoneMat
    );
    museumPlinth.position.set(0, 0.36, -1.0);
    museumPlinth.castShadow = true;
    museumPlinth.receiveShadow = true;
    group.add(museumPlinth);

    const charkhaGroup = new THREE.Group();
    const teakMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x6f472b,
        roughness: 0.62,
        metalness: 0.08,
        bumpMap: this.plasterBump,
        bumpScale: 0.012,
      })
    );
    const ironMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x3b3834,
        roughness: 0.4,
        metalness: 0.78,
      })
    );
    const cottonMat = this.createPlasterMaterial(0xf5f1e8, 0.95);

    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.75, 0.11, 0.52)),
      teakMat
    );
    base.position.y = -0.52;
    base.castShadow = true;
    charkhaGroup.add(base);

    for (const zOff of [-0.17, 0.17]) {
      const post = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.09, 0.82, 0.07)),
        teakMat
      );
      post.position.set(0.42, -0.09, zOff);
      post.castShadow = true;
      charkhaGroup.add(post);
    }

    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0.42, 0.26, 0);

    const rimShape = new THREE.Shape();
    rimShape.absarc(0, 0, 0.54, 0, Math.PI * 2, false);
    const rimHole = new THREE.Path();
    rimHole.absarc(0, 0, 0.46, 0, Math.PI * 2, true);
    rimShape.holes.push(rimHole);

    const rimGeo = this.track(
      new THREE.ExtrudeGeometry(rimShape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelSize: 0.01,
        bevelThickness: 0.01,
        bevelSegments: 2,
        curveSegments: 36,
      })
    );
    rimGeo.center();
    const rim = new THREE.Mesh(rimGeo, teakMat);
    rim.castShadow = true;
    wheelGroup.add(rim);

    const spokeGeo = this.track(new THREE.BoxGeometry(0.028, 0.96, 0.022));
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(spokeGeo, teakMat);
      spoke.rotation.z = (s / 6) * Math.PI;
      spoke.castShadow = true;
      wheelGroup.add(spoke);
    }
    charkhaGroup.add(wheelGroup);
    this.dynamic.charkhaWheel = wheelGroup;

    const spindle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.022, 0.055, 0.68, 12)),
      ironMat
    );
    spindle.rotation.z = Math.PI / 2;
    spindle.position.set(-0.52, -0.15, 0);
    spindle.castShadow = true;
    charkhaGroup.add(spindle);
    this.dynamic.charkhaSpindle = spindle;

    const cord = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.02, 0.012, 0.012)),
      cottonMat
    );
    cord.position.set(-0.05, 0.06, 0);
    cord.rotation.z = 0.36;
    charkhaGroup.add(cord);

    this.registerArtifact(group, epoch, charkhaGroup, [2.0, 1.6, 1.1]);

    this.humanPresence.addFigures(
      group,
      [
        {
          pose: 'marchingFigure',
          position: [-2.65, 0, 2.15],
          rotationY: 0.16,
          scale: 0.96,
          tint: 0x7a6a5b,
        },
        {
          pose: 'marchingFigure',
          position: [-2.25, 0, 0.65],
          rotationY: 0.14,
          scale: 0.98,
          tint: 0x9b644e,
        },
        {
          pose: 'marchingFigure',
          position: [-1.95, 0, -0.85],
          rotationY: 0.15,
          scale: 0.95,
          tint: 0x746557,
        },
        {
          pose: 'marchingFigure',
          position: [-2.35, 0, -2.35],
          rotationY: 0.12,
          scale: 0.94,
          tint: 0x877766,
        },
      ]
    );
  }

  private buildCosmosChamber(group: THREE.Group, epoch: EpochSpec): void {
    const concreteMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.surfaceVert,
        fragmentShader: SHADERS.blueprintFrag,
        uniforms: {
          uTime: { value: 0 },
          uTransition: { value: 0.16 },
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

    const plasterMat = this.createPlasterMaterial(epoch.palette.plaster, 0.88);
    const aluminumMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xc8c4bb,
        roughness: 0.36,
        metalness: 0.62,
        flatShading: true,
      })
    );
    const terracottaMat = this.createPlasterMaterial(epoch.palette.accent, 0.78);

    const monolithSpecs = [
      { x: -4.4, y: 2.9, z: 2.1, w: 1.4, h: 5.8, d: 2.1 },
      { x: 4.4, y: 3.2, z: 0.5, w: 1.6, h: 6.4, d: 2.2 },
      { x: -4.7, y: 3.5, z: -2.8, w: 1.6, h: 7.0, d: 1.9 },
      { x: 4.7, y: 2.8, z: -3.4, w: 1.4, h: 5.6, d: 2.1 },
    ];

    for (const m of monolithSpecs) {
      const slab = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(m.w, m.h, m.d)),
        concreteMat
      );
      slab.position.set(m.x, m.y, m.z);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
    }

    for (let l = 0; l < 5; l++) {
      const louver = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(10.6, 0.42, 0.32)),
        concreteMat
      );
      louver.position.set(0, 5.8, 1.8 - l * 1.45);
      louver.rotation.x = 0.28;
      louver.castShadow = true;
      group.add(louver);
    }

    const screenFrame = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(9.6, 4.6, 0.42)),
      plasterMat
    );
    screenFrame.position.set(0, 2.3, -5.85);
    screenFrame.receiveShadow = true;
    group.add(screenFrame);

    const finGeo = this.track(new THREE.BoxGeometry(0.24, 4.6, 0.95));
    for (let fx = -3.8; fx <= 3.8; fx += 1.52) {
      const fin = new THREE.Mesh(finGeo, concreteMat);
      fin.position.set(fx, 2.3, -5.35);
      fin.castShadow = true;
      fin.receiveShadow = true;
      group.add(fin);
    }

    const plinth = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.4, 0.96, 1.4)),
      plasterMat
    );
    plinth.position.set(0, 0.48, -1.2);
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    group.add(plinth);

    const satRoot = new THREE.Group();
    const satBus = new THREE.Group();

    const body = new THREE.Mesh(
      this.track(new THREE.IcosahedronGeometry(0.64, 1)),
      aluminumMat
    );
    body.castShadow = true;
    satBus.add(body);

    const collar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.67, 0.67, 0.14, 12)),
      terracottaMat
    );
    collar.castShadow = true;
    satBus.add(collar);

    const rodGeo = this.track(new THREE.BoxGeometry(0.018, 0.85, 0.018));
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const rod = new THREE.Mesh(rodGeo, terracottaMat);
      rod.position.set(Math.cos(angle) * 0.48, 0.62, Math.sin(angle) * 0.48);
      rod.rotation.z = -Math.cos(angle) * 0.52;
      rod.rotation.x = Math.sin(angle) * 0.52;
      rod.castShadow = true;
      satBus.add(rod);
    }

    satRoot.add(satBus);
    this.dynamic.aryabhataBus = satBus;

    this.registerArtifact(group, epoch, satRoot, [1.8, 1.8, 1.8]);

    this.humanPresence.addFigures(
      group,
      [
        {
          pose: 'modernObserver',
          position: [-2.25, 0, 1.35],
          rotationY: 0.32,
          scale: 1.0,
          tint: 0x6b6862,
        },
        {
          pose: 'modernObserver',
          position: [2.3, 0, -2.7],
          rotationY: -0.48,
          scale: 0.96,
          tint: 0x7b7872,
        },
      ]
    );
  }
}
