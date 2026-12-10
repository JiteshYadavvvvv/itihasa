import * as THREE from 'three';
import { EPOCHS, type ArtifactSpec, type EpochId, type EpochSpec } from '../data/epochs';

export interface ArtifactHandle {
  epoch: EpochSpec;
  spec: ArtifactSpec;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  haloMesh: THREE.Mesh;
  getWorldPosition(target?: THREE.Vector3): THREE.Vector3;
}

interface DynamicUpdaters {
  armillaryRings: THREE.Mesh[];
  astrolabeRete: THREE.Group | null;
  charkhaWheel: THREE.Group | null;
  charkhaSpindle: THREE.Mesh | null;
  khadiBanners: Array<{
    mesh: THREE.Mesh;
    basePositions: Float32Array;
    phase: number;
  }>;
  aryabhataBus: THREE.Group | null;
  aryabhataOrbitRings: THREE.Mesh[];
  pashupatiSeal: THREE.Group | null;
  jaaliShafts: THREE.Mesh[];
}

/**
 * Builds and updates all 5 architectural epoch chambers and their raycastable
 * hero artifacts along the longitudinal spline corridor.
 */
export class Chambers {
  public readonly root = new THREE.Group();
  private readonly artifacts = new Map<string, ArtifactHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();

  private readonly dynamic: DynamicUpdaters = {
    armillaryRings: [],
    astrolabeRete: null,
    charkhaWheel: null,
    charkhaSpindle: null,
    khadiBanners: [],
    aryabhataBus: null,
    aryabhataOrbitRings: [],
    pashupatiSeal: null,
    jaaliShafts: [],
  };

  private hoveredId: string | null = null;
  private activeId: string | null = null;
  private charkhaAngularVelocity = 0.25;

  constructor(scene: THREE.Scene) {
    this.buildCorridorSpine();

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

  public update(delta: number, elapsed: number, scrollVelocity: number): void {
    // Epoch I: subtle levitation & reverence oscillation on Pashupati seal
    if (this.dynamic.pashupatiSeal) {
      this.dynamic.pashupatiSeal.rotation.y = Math.sin(elapsed * 0.45) * 0.22;
      this.dynamic.pashupatiSeal.position.y = Math.sin(elapsed * 1.1) * 0.04;
    }

    // Epoch II: nested celestial armillary rings
    this.dynamic.armillaryRings.forEach((ring, index) => {
      const dir = index % 2 === 0 ? 1 : -1;
      ring.rotation.y += delta * (0.22 + index * 0.11) * dir;
      ring.rotation.x += delta * 0.08 * dir;
    });

    // Epoch III: astrolabe rete rotation + caustic jaali light pulse
    if (this.dynamic.astrolabeRete) {
      this.dynamic.astrolabeRete.rotation.z = elapsed * 0.18;
    }
    this.dynamic.jaaliShafts.forEach((shaft, idx) => {
      const mat = shaft.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.055 + Math.sin(elapsed * 0.9 + idx * 0.7) * 0.018;
    });

    // Epoch IV: scroll-velocity-driven charkha wheel + billowing khadi cloth
    const targetSpeed = 0.22 + Math.min(Math.abs(scrollVelocity) * 0.14, 14);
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
        delta * this.charkhaAngularVelocity * 3.2;
    }

    for (const banner of this.dynamic.khadiBanners) {
      const posAttr = banner.mesh.geometry.attributes['position'];
      if (!(posAttr instanceof THREE.BufferAttribute)) {
        continue;
      }
      const arr = posAttr.array as Float32Array;
      const base = banner.basePositions;
      const wind = 1 + Math.min(Math.abs(scrollVelocity) * 0.08, 1.5);
      for (let i = 0; i < arr.length; i += 3) {
        const bx = base[i] ?? 0;
        const by = base[i + 1] ?? 0;
        // Anchor top edge (y ~ +1.8) and billow downward
        const factor = Math.max(0, (1.8 - by) / 3.6);
        const wave =
          Math.sin(elapsed * 1.6 + by * 1.7 + bx * 1.2 + banner.phase) *
          0.11 *
          wind *
          factor;
        arr[i + 2] = (base[i + 2] ?? 0) + wave;
      }
      posAttr.needsUpdate = true;
    }

    // Epoch V: Aryabhata zero-G orbital attitude & telemetry rings
    if (this.dynamic.aryabhataBus) {
      this.dynamic.aryabhataBus.rotation.y = elapsed * 0.28;
      this.dynamic.aryabhataBus.rotation.x = Math.sin(elapsed * 0.4) * 0.18;
      this.dynamic.aryabhataBus.position.y = Math.sin(elapsed * 0.9) * 0.09;
    }
    this.dynamic.aryabhataOrbitRings.forEach((ring, idx) => {
      ring.rotation.z += delta * (idx === 0 ? 0.32 : -0.24);
    });

    // Update hover/active halo feedback across all artifacts
    for (const [id, handle] of this.artifacts) {
      const isHovered = this.hoveredId === id;
      const isActive = this.activeId === id;
      const haloMat = handle.haloMesh.material as THREE.MeshBasicMaterial;
      const targetOpacity = isActive ? 0.55 : isHovered ? 0.35 : 0.1;
      haloMat.opacity = THREE.MathUtils.lerp(haloMat.opacity, targetOpacity, 0.14);

      const targetScale = isActive ? 1.18 : isHovered ? 1.09 : 1.0;
      const s = THREE.MathUtils.lerp(handle.haloMesh.scale.x, targetScale, 0.14);
      handle.haloMesh.scale.setScalar(s);
      handle.haloMesh.rotation.z = elapsed * 0.35;
    }
  }

  public dispose(): void {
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

  private buildCorridorSpine(): void {
    const totalLength = EPOCHS.length * 30;
    const floorGeo = this.track(new THREE.PlaneGeometry(26, totalLength));
    const floorMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x09090d,
        roughness: 0.88,
        metalness: 0.18,
      })
    );
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -0.02, -totalLength * 0.42);
    this.root.add(floor);

    // Blueprint meridian guide rails running through all 5 chambers
    const railGeo = this.track(new THREE.BoxGeometry(0.03, 0.015, totalLength));
    const railMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x4cc9f0,
        transparent: true,
        opacity: 0.24,
      })
    );

    for (const xOffset of [-3.6, 3.6]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(xOffset, 0.01, -totalLength * 0.42);
      this.root.add(rail);
    }
  }

  private buildEpochChamber(epoch: EpochSpec): void {
    const chamberGroup = new THREE.Group();
    chamberGroup.name = `chamber-${epoch.id}`;
    chamberGroup.position.set(0, 0, epoch.chamberZ);

    // Epoch lighting rig
    const ambient = new THREE.AmbientLight(0xede6d6, 0.22);
    const keyLight = new THREE.PointLight(epoch.palette.light, 16, 22, 1.4);
    keyLight.position.set(3.2, 5.2, 2.5);

    const rimLight = new THREE.PointLight(epoch.palette.accent, 11, 20, 1.5);
    rimLight.position.set(-3.8, 3.6, -3.5);

    chamberGroup.add(ambient, keyLight, rimLight);

    const builderMap: Record<EpochId, (group: THREE.Group, spec: EpochSpec) => void> = {
      'indus-valley': (g, s) => this.buildIndusChamber(g, s),
      'classical-golden-age': (g, s) => this.buildClassicalChamber(g, s),
      'sultanate-mughal': (g, s) => this.buildMughalChamber(g, s),
      'resistance-swaraj': (g, s) => this.buildSwarajChamber(g, s),
      'republic-cosmos': (g, s) => this.buildCosmosChamber(g, s),
    };

    builderMap[epoch.id](chamberGroup, epoch);
    this.root.add(chamberGroup);
  }

  private registerArtifact(
    chamberGroup: THREE.Group,
    epoch: EpochSpec,
    artifactContent: THREE.Group,
    hitRadius = 1.15
  ): ArtifactHandle {
    const [ax, ay, az] = epoch.artifact.localPosition;
    const artifactRoot = new THREE.Group();
    artifactRoot.name = `artifact-${epoch.artifact.id}`;
    artifactRoot.position.set(ax, ay, az);
    artifactRoot.add(artifactContent);

    // Blueprint inspection ring under/around the artifact
    const haloGeo = this.track(new THREE.RingGeometry(hitRadius * 0.72, hitRadius * 0.76, 48));
    const haloMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x4cc9f0,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.12,
      })
    );
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = -Math.PI / 2;
    haloMesh.position.y = -ay + 0.04;
    artifactRoot.add(haloMesh);

    // Raycast collider sphere
    const hitGeo = this.track(new THREE.SphereGeometry(hitRadius, 16, 12));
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
      haloMesh,
      getWorldPosition: (target = new THREE.Vector3()) => {
        artifactRoot.updateWorldMatrix(true, false);
        return artifactRoot.getWorldPosition(target);
      },
    };

    this.artifacts.set(epoch.artifact.id, handle);
    return handle;
  }

  private buildIndusChamber(group: THREE.Group, epoch: EpochSpec): void {
    const brickMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.primary,
        roughness: 0.85,
        metalness: 0.08,
      })
    );
    const darkBrickMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.secondary,
        roughness: 0.9,
        metalness: 0.05,
      })
    );

    // Mohenjo-daro stepwell / Great Bath stepped terraces
    const stepCount = 5;
    for (let i = 0; i < stepCount; i++) {
      const span = 10.5 - i * 1.45;
      const stepHeight = 0.24;
      const geo = this.track(new THREE.BoxGeometry(span, stepHeight, span * 0.9));
      const mesh = new THREE.Mesh(geo, i % 2 === 0 ? brickMat : darkBrickMat);
      mesh.position.set(0, (stepCount - 1 - i) * stepHeight * 0.5 - 0.35, -1.2);
      group.add(mesh);
    }

    // Flanking stepped ghat walls
    const wallGeo = this.track(new THREE.BoxGeometry(1.1, 2.8, 10));
    for (const side of [-5.2, 5.2]) {
      const wall = new THREE.Mesh(wallGeo, darkBrickMat);
      wall.position.set(side, 1.4, -1.2);
      group.add(wall);
    }

    // Reflective water basin plane at stepwell center
    const waterGeo = this.track(new THREE.PlaneGeometry(4.4, 3.9));
    const waterMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0c1b24,
        roughness: 0.14,
        metalness: 0.72,
      })
    );
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, 0.22, -1.2);
    group.add(water);

    // Pedestal for Pashupati Seal
    const plinthGeo = this.track(new THREE.BoxGeometry(1.25, 0.95, 1.25));
    const plinth = new THREE.Mesh(plinthGeo, brickMat);
    plinth.position.set(0, 0.48, -1.2);
    group.add(plinth);

    // Hero Artifact: Pashupati Steatite Seal
    const sealGroup = new THREE.Group();
    const steatiteMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd6cab4,
        roughness: 0.52,
        metalness: 0.15,
      })
    );
    const reliefMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x8a6539,
        roughness: 0.45,
        metalness: 0.35,
      })
    );

    const slab = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.05, 1.05, 0.16)),
      steatiteMat
    );
    sealGroup.add(slab);

    // Raised border frame
    const frameGeo = this.track(new THREE.BoxGeometry(1.12, 1.12, 0.08));
    const edges = new THREE.EdgesGeometry(frameGeo);
    this.track(edges);
    const borderWire = new THREE.LineSegments(
      edges,
      this.track(
        new THREE.LineBasicMaterial({
          color: 0xe6b86a,
          transparent: true,
          opacity: 0.65,
        })
      )
    );
    sealGroup.add(borderWire);

    // Central horned yogic motif relief
    const torso = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.11, 0.16, 0.34, 8)),
      reliefMat
    );
    torso.position.set(0, -0.02, 0.09);
    const head = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.08, 12, 12)),
      reliefMat
    );
    head.position.set(0, 0.2, 0.09);
    const crown = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.13, 0.022, 8, 20, Math.PI)),
      reliefMat
    );
    crown.rotation.z = Math.PI;
    crown.position.set(0, 0.33, 0.09);

    // Pictographic Indus script bars at top
    for (let i = -2; i <= 2; i++) {
      const glyph = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.06, 0.11, 0.03)),
        this.track(
          new THREE.MeshBasicMaterial({
            color: 0x4cc9f0,
          })
        )
      );
      glyph.position.set(i * 0.14, 0.42, 0.09);
      sealGroup.add(glyph);
    }

    sealGroup.add(torso, head, crown);
    this.dynamic.pashupatiSeal = sealGroup;

    this.registerArtifact(group, epoch, sealGroup, 1.05);
  }

  private buildClassicalChamber(group: THREE.Group, epoch: EpochSpec): void {
    const basaltMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.secondary,
        roughness: 0.72,
        metalness: 0.15,
      })
    );
    const goldMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.accent,
        roughness: 0.28,
        metalness: 0.82,
      })
    );

    // Ajanta rock-cut colonnade (fluted octagonal pillars + capitals + vault ribs)
    const shaftGeo = this.track(new THREE.CylinderGeometry(0.32, 0.38, 4.4, 8));
    const capitalGeo = this.track(new THREE.CylinderGeometry(0.55, 0.34, 0.45, 8));
    const baseGeo = this.track(new THREE.BoxGeometry(0.95, 0.35, 0.95));

    for (let row = 0; row < 4; row++) {
      const zPos = 3.2 - row * 2.9;
      for (const side of [-3.6, 3.6]) {
        const pillar = new THREE.Group();
        pillar.position.set(side, 0, zPos);

        const base = new THREE.Mesh(baseGeo, basaltMat);
        base.position.y = 0.175;
        const shaft = new THREE.Mesh(shaftGeo, basaltMat);
        shaft.position.y = 2.5;
        const cap = new THREE.Mesh(capitalGeo, goldMat);
        cap.position.y = 4.9;

        pillar.add(base, shaft, cap);
        group.add(pillar);
      }

      // Chaitya ribbed barrel vault overhead
      const archGeo = this.track(new THREE.TorusGeometry(3.65, 0.12, 8, 32, Math.PI));
      const arch = new THREE.Mesh(archGeo, basaltMat);
      arch.position.set(0, 4.95, zPos);
      group.add(arch);
    }

    // Hero Artifact: Siddhantic Armillary Sphere
    const sphereGroup = new THREE.Group();
    const ringSpecs = [
      { radius: 0.85, tube: 0.028, tiltX: 0.35, tiltZ: 0.15 },
      { radius: 0.72, tube: 0.024, tiltX: -0.5, tiltZ: 0.42 },
      { radius: 0.58, tube: 0.022, tiltX: 0.85, tiltZ: -0.3 },
      { radius: 0.44, tube: 0.018, tiltX: 0.15, tiltZ: 0.95 },
    ];

    for (const spec of ringSpecs) {
      const ring = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(spec.radius, spec.tube, 12, 48)),
        goldMat
      );
      ring.rotation.set(spec.tiltX, 0, spec.tiltZ);
      sphereGroup.add(ring);
      this.dynamic.armillaryRings.push(ring);
    }

    const core = new THREE.Mesh(
      this.track(new THREE.SphereGeometry(0.16, 20, 20)),
      this.track(
        new THREE.MeshStandardMaterial({
          color: 0xe6b86a,
          emissive: 0xc89656,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.9,
        })
      )
    );
    sphereGroup.add(core);

    // Axis meridian rod
    const axis = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.018, 0.018, 1.9, 8)),
      goldMat
    );
    axis.rotation.z = 0.41;
    sphereGroup.add(axis);

    this.registerArtifact(group, epoch, sphereGroup, 1.15);
  }

  private buildMughalChamber(group: THREE.Group, epoch: EpochSpec): void {
    const sandstoneMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.primary,
        roughness: 0.68,
        metalness: 0.12,
      })
    );
    const jaaliMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xede6d6,
        roughness: 0.45,
        metalness: 0.1,
        wireframe: true,
      })
    );

    // Mehrab pointed arch bays
    for (const zPos of [2.6, -1.1, -4.8]) {
      const frame = new THREE.Group();
      frame.position.set(0, 0, zPos);

      const leftPier = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.65, 3.8, 0.65)),
        sandstoneMat
      );
      leftPier.position.set(-3.4, 1.9, 0);

      const rightPier = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.65, 3.8, 0.65)),
        sandstoneMat
      );
      rightPier.position.set(3.4, 1.9, 0);

      // Pointed mehrab arch composed of two offset curved segments
      const leftCurve = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(2.4, 0.16, 8, 24, Math.PI * 0.56)),
        sandstoneMat
      );
      leftCurve.position.set(-1.05, 3.7, 0);

      const rightCurve = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(2.4, 0.16, 8, 24, Math.PI * 0.56)),
        sandstoneMat
      );
      rightCurve.position.set(1.05, 3.7, 0);
      rightCurve.rotation.y = Math.PI;

      frame.add(leftPier, rightPier, leftCurve, rightCurve);
      group.add(frame);
    }

    // Perforated Jaali lattice screens & caustic light shafts
    const jaaliGeo = this.track(new THREE.PlaneGeometry(4.2, 3.4, 10, 10));
    const shaftGeo = this.track(new THREE.ConeGeometry(1.1, 6.5, 4, 1, true));
    const shaftMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xede6d6,
        transparent: true,
        opacity: 0.06,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    for (const side of [-4.6, 4.6]) {
      const screen = new THREE.Mesh(jaaliGeo, jaaliMat);
      screen.position.set(side, 2.2, -1.1);
      screen.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(screen);

      const shaft = new THREE.Mesh(shaftGeo, shaftMat);
      shaft.position.set(side * 0.58, 1.85, -1.1);
      shaft.rotation.z = side < 0 ? -Math.PI / 3.2 : Math.PI / 3.2;
      group.add(shaft);
      this.dynamic.jaaliShafts.push(shaft);
    }

    // Hero Artifact: Pietra Dura Astrolabe
    const astrolabeGroup = new THREE.Group();
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xe6b86a,
        roughness: 0.25,
        metalness: 0.88,
      })
    );
    const lapisMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1d4e89,
        emissive: 0x4cc9f0,
        emissiveIntensity: 0.35,
        roughness: 0.22,
        metalness: 0.45,
      })
    );
    const carnelianMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xb53c28,
        emissive: 0xc89656,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        metalness: 0.3,
      })
    );

    const mater = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.76, 0.76, 0.08, 40)),
      brassMat
    );
    mater.rotation.x = Math.PI / 2;
    astrolabeGroup.add(mater);

    // Pietra dura floral/radial stone inlays
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2;
      const gem = new THREE.Mesh(
        this.track(new THREE.OctahedronGeometry(0.055, 0)),
        i % 2 === 0 ? lapisMat : carnelianMat
      );
      gem.position.set(Math.cos(angle) * 0.54, Math.sin(angle) * 0.54, 0.06);
      astrolabeGroup.add(gem);
    }

    // Rotating Rete lattice
    const reteGroup = new THREE.Group();
    reteGroup.position.z = 0.07;
    const eclipticRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.42, 0.02, 8, 32)),
      brassMat
    );
    eclipticRing.position.y = 0.12;
    const crossBar = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.18, 0.028, 0.02)),
      brassMat
    );
    reteGroup.add(eclipticRing, crossBar);
    astrolabeGroup.add(reteGroup);
    this.dynamic.astrolabeRete = reteGroup;

    // Suspension kursi ring at top
    const kursi = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.11, 0.02, 8, 20)),
      brassMat
    );
    kursi.position.set(0, 0.86, 0);
    astrolabeGroup.add(kursi);

    this.registerArtifact(group, epoch, astrolabeGroup, 1.1);
  }

  private buildSwarajChamber(group: THREE.Group, epoch: EpochSpec): void {
    const columnMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xc9c2b2,
        roughness: 0.7,
        metalness: 0.1,
      })
    );
    const khadiMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.primary,
        roughness: 0.94,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );

    // Civic colonnade columns
    const colGeo = this.track(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 16));
    for (let i = 0; i < 4; i++) {
      const zPos = 3.2 - i * 2.8;
      for (const side of [-3.9, 3.9]) {
        const col = new THREE.Mesh(colGeo, columnMat);
        col.position.set(side, 2.6, zPos);
        group.add(col);
      }
    }

    // Suspended Khadi cloth banners (animated vertex wave in update())
    for (let i = 0; i < 4; i++) {
      const bannerGeo = this.track(new THREE.PlaneGeometry(1.05, 3.6, 8, 18));
      const posAttr = bannerGeo.attributes['position'];
      const basePositions =
        posAttr instanceof THREE.BufferAttribute
          ? new Float32Array(posAttr.array as Float32Array)
          : new Float32Array();

      const banner = new THREE.Mesh(bannerGeo, khadiMat);
      const side = i % 2 === 0 ? -2.7 : 2.7;
      const zPos = i < 2 ? 1.5 : -2.6;
      banner.position.set(side, 2.55, zPos);
      banner.rotation.y = side < 0 ? 0.35 : -0.35;
      group.add(banner);

      this.dynamic.khadiBanners.push({
        mesh: banner,
        basePositions,
        phase: i * 1.35,
      });
    }

    // Hero Artifact: Swaraj Charkha (scroll-velocity spinning wheel)
    const charkhaGroup = new THREE.Group();
    const teakMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7c4d2b,
        roughness: 0.58,
        metalness: 0.12,
      })
    );
    const brassMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xe6b86a,
        roughness: 0.3,
        metalness: 0.85,
      })
    );

    // Base plank
    const base = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.85, 0.12, 0.56)),
      teakMat
    );
    base.position.y = -0.52;
    charkhaGroup.add(base);

    // Uprights for flywheel
    for (const zOff of [-0.18, 0.18]) {
      const post = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(0.1, 0.85, 0.08)),
        teakMat
      );
      post.position.set(0.45, -0.08, zOff);
      charkhaGroup.add(post);
    }

    // Spinning flywheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0.45, 0.28, 0);
    const rim = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.55, 0.045, 10, 36)),
      teakMat
    );
    wheelGroup.add(rim);

    const spokeGeo = this.track(new THREE.CylinderGeometry(0.016, 0.016, 1.06, 6));
    for (let s = 0; s < 6; s++) {
      const spoke = new THREE.Mesh(spokeGeo, brassMat);
      spoke.rotation.z = (s / 6) * Math.PI;
      wheelGroup.add(spoke);
    }
    charkhaGroup.add(wheelGroup);
    this.dynamic.charkhaWheel = wheelGroup;

    // Spindle assembly
    const spindle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.03, 0.07, 0.72, 12)),
      brassMat
    );
    spindle.rotation.z = Math.PI / 2;
    spindle.position.set(-0.55, -0.15, 0);
    charkhaGroup.add(spindle);
    this.dynamic.charkhaSpindle = spindle;

    // Drive cord linking flywheel & spindle
    const cord = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(1.05, 0.012, 0.012)),
      khadiMat
    );
    cord.position.set(-0.05, 0.06, 0);
    cord.rotation.z = 0.36;
    charkhaGroup.add(cord);

    this.registerArtifact(group, epoch, charkhaGroup, 1.2);
  }

  private buildCosmosChamber(group: THREE.Group, epoch: EpochSpec): void {
    const concreteMat = this.track(
      new THREE.MeshStandardMaterial({
        color: epoch.palette.primary,
        roughness: 0.9,
        metalness: 0.08,
      })
    );
    const solarMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x102845,
        emissive: 0x4cc9f0,
        emissiveIntensity: 0.25,
        roughness: 0.2,
        metalness: 0.85,
      })
    );
    const goldFoilMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xe6b86a,
        roughness: 0.22,
        metalness: 0.92,
      })
    );

    // Brutalist concrete monoliths & cantilevered fins
    const monolithSpecs = [
      { x: -4.4, y: 3.1, z: 2.2, w: 1.5, h: 6.2, d: 2.2 },
      { x: 4.4, y: 3.4, z: 0.6, w: 1.7, h: 6.8, d: 2.4 },
      { x: -4.8, y: 3.8, z: -2.8, w: 1.8, h: 7.6, d: 2.0 },
      { x: 4.8, y: 2.9, z: -3.6, w: 1.4, h: 5.8, d: 2.2 },
    ];

    for (const m of monolithSpecs) {
      const slab = new THREE.Mesh(
        this.track(new THREE.BoxGeometry(m.w, m.h, m.d)),
        concreteMat
      );
      slab.position.set(m.x, m.y, m.z);
      group.add(slab);
    }

    // Overhead brutalist brise-soleil beam
    const beam = new THREE.Mesh(
      this.track(new THREE.BoxGeometry(10.8, 0.65, 1.4)),
      concreteMat
    );
    beam.position.set(0, 6.1, -1.2);
    group.add(beam);

    // Hero Artifact: Aryabhata Satellite (26-sided polyhedral bus + antennas)
    const satRoot = new THREE.Group();
    const satBus = new THREE.Group();

    const body = new THREE.Mesh(
      this.track(new THREE.IcosahedronGeometry(0.68, 1)),
      solarMat
    );
    satBus.add(body);

    const busEdges = new THREE.EdgesGeometry(body.geometry);
    this.track(busEdges);
    const gridWire = new THREE.LineSegments(
      busEdges,
      this.track(
        new THREE.LineBasicMaterial({
          color: 0x4cc9f0,
          transparent: true,
          opacity: 0.85,
        })
      )
    );
    satBus.add(gridWire);

    // Equatorial gold thermal collar
    const collar = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 12)),
      goldFoilMat
    );
    satBus.add(collar);

    // 4 telemetry whip antennas
    const antennaGeo = this.track(new THREE.CylinderGeometry(0.012, 0.012, 0.95, 6));
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const antenna = new THREE.Mesh(antennaGeo, goldFoilMat);
      antenna.position.set(Math.cos(angle) * 0.5, 0.68, Math.sin(angle) * 0.5);
      antenna.rotation.z = -Math.cos(angle) * 0.55;
      antenna.rotation.x = Math.sin(angle) * 0.55;
      satBus.add(antenna);
    }

    satRoot.add(satBus);
    this.dynamic.aryabhataBus = satBus;

    // Orbital telemetry rings surrounding Aryabhata
    const orbitMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x4cc9f0,
        transparent: true,
        opacity: 0.45,
      })
    );
    for (let i = 0; i < 2; i++) {
      const orbitRing = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(1.1 + i * 0.25, 0.009, 6, 64)),
        orbitMat
      );
      orbitRing.rotation.x = i === 0 ? 1.15 : -0.75;
      orbitRing.rotation.y = i * 0.6;
      satRoot.add(orbitRing);
      this.dynamic.aryabhataOrbitRings.push(orbitRing);
    }

    this.registerArtifact(group, epoch, satRoot, 1.25);
  }
}

