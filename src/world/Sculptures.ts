import * as THREE from 'three';
import { EPOCHS, type ArtifactSpec, type EpochId, type EpochSpec } from '../data/epochs';
import type { ProceduralMaterials } from './ProceduralMaterials';

export interface ArtifactHandle {
  epoch: EpochSpec;
  spec: ArtifactSpec;
  root: THREE.Group;
  hitMesh: THREE.Mesh;
  focusRing: THREE.Mesh;
  getWorldPosition(target?: THREE.Vector3): THREE.Vector3;
}

export class Sculptures {
  public readonly root = new THREE.Group();
  private readonly handles = new Map<string, ArtifactHandle>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly materials: ProceduralMaterials;

  private astrolabeOuterGimbal: THREE.Group | null = null;
  private astrolabeInnerRete: THREE.Group | null = null;
  private chakraWheel: THREE.Group | null = null;
  private charkhaWheel: THREE.Group | null = null;
  private charkhaSpindle: THREE.Group | null = null;
  private aryabhataBody: THREE.Group | null = null;
  private aryabhataOrbits: THREE.Group | null = null;

  private charkhaAngle = 0;
  private hoveredId: string | null = null;
  private activeId: string | null = null;

  constructor(materials: ProceduralMaterials) {
    this.root.name = 'museum-sculptures';
    this.materials = materials;

    const builders: Record<EpochId, (epoch: EpochSpec) => void> = {
      'indus-valley': (epoch) => this.buildIndusSculpture(epoch),
      'classical-golden-age': (epoch) => this.buildClassicalSculpture(epoch),
      'sultanate-mughal': (epoch) => this.buildMughalSculpture(epoch),
      'resistance-swaraj': (epoch) => this.buildSwarajSculpture(epoch),
      'republic-cosmos': (epoch) => this.buildCosmosSculpture(epoch),
    };

    for (const epoch of EPOCHS) {
      builders[epoch.id](epoch);
    }
  }

  public getArtifactHandle(artifactId: string): ArtifactHandle | undefined {
    return this.handles.get(artifactId);
  }

  public getAllArtifacts(): ArtifactHandle[] {
    return Array.from(this.handles.values());
  }

  public raycastArtifact(ndc: THREE.Vector2, camera: THREE.Camera): ArtifactHandle | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    const first = hits[0];
    if (!first) {
      return null;
    }
    const id = first.object.userData['artifactId'];
    return typeof id === 'string' ? this.handles.get(id) ?? null : null;
  }

  public setHoveredArtifact(artifactId: string | null): void {
    this.hoveredId = artifactId;
  }

  public setActiveArtifact(artifactId: string | null): void {
    this.activeId = artifactId;
  }

  public update(delta: number, elapsed: number, scrollVelocity: number): void {
    if (this.chakraWheel) {
      this.chakraWheel.rotation.y = Math.sin(elapsed * 0.25) * 0.14;
    }

    if (this.astrolabeOuterGimbal) {
      this.astrolabeOuterGimbal.rotation.y = elapsed * 0.12;
    }
    if (this.astrolabeInnerRete) {
      this.astrolabeInnerRete.rotation.z = -elapsed * 0.22;
      this.astrolabeInnerRete.rotation.x = Math.sin(elapsed * 0.35) * 0.24;
    }

    const baseSpin = 0.45 + Math.min(Math.abs(scrollVelocity) * 0.16, 7.5);
    this.charkhaAngle += delta * baseSpin;
    if (this.charkhaWheel) {
      this.charkhaWheel.rotation.z = -this.charkhaAngle;
    }
    if (this.charkhaSpindle) {
      this.charkhaSpindle.rotation.z = -this.charkhaAngle * 4.5;
    }

    if (this.aryabhataBody) {
      this.aryabhataBody.rotation.y = elapsed * 0.18;
      this.aryabhataBody.position.y = Math.sin(elapsed * 1.1) * 0.055;
    }
    if (this.aryabhataOrbits) {
      this.aryabhataOrbits.rotation.y = -elapsed * 0.26;
      this.aryabhataOrbits.rotation.z = Math.sin(elapsed * 0.3) * 0.18;
    }

    for (const [id, handle] of this.handles) {
      const isHovered = this.hoveredId === id;
      const isActive = this.activeId === id;
      const mat = handle.focusRing.material as THREE.MeshBasicMaterial;
      const targetOpacity = isActive ? 0.85 : isHovered ? 0.58 : 0.16;
      mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOpacity, 0.14);

      const targetScale = isActive ? 1.07 : isHovered ? 1.035 : 1.0;
      const nextScale = THREE.MathUtils.lerp(handle.focusRing.scale.x, targetScale, 0.14);
      handle.focusRing.scale.set(nextScale, nextScale, 1);
    }
  }

  public dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.handles.clear();
    this.hitMeshes.length = 0;
    this.root.clear();
  }

  private track<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private createOctagonalLotusPlinth(
    stoneMat: THREE.Material,
    brassMat: THREE.Material,
    height = 0.92,
    radius = 0.72
  ): THREE.Group {
    const group = new THREE.Group();

    const baseGeo = this.track(
      new THREE.CylinderGeometry(radius * 1.04, radius * 1.16, 0.18, 8)
    );
    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.y = 0.09;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const shaftGeo = this.track(
      new THREE.CylinderGeometry(radius * 0.82, radius * 0.94, height - 0.36, 8)
    );
    const shaft = new THREE.Mesh(shaftGeo, stoneMat);
    shaft.position.y = 0.18 + (height - 0.36) * 0.5;
    shaft.castShadow = true;
    shaft.receiveShadow = true;
    group.add(shaft);

    const lotusProfile = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(radius * 0.72, 0),
      new THREE.Vector2(radius * 0.94, 0.05),
      new THREE.Vector2(radius * 0.98, 0.11),
      new THREE.Vector2(radius * 0.86, 0.16),
      new THREE.Vector2(radius * 0.96, 0.2),
      new THREE.Vector2(0, 0.2),
    ];
    const lotusGeo = this.track(new THREE.LatheGeometry(lotusProfile, 64));
    const lotus = new THREE.Mesh(lotusGeo, stoneMat);
    lotus.position.y = height - 0.2;
    lotus.castShadow = true;
    lotus.receiveShadow = true;
    group.add(lotus);

    const trimGeo = this.track(new THREE.TorusGeometry(radius * 0.95, 0.018, 16, 64));
    const trim = new THREE.Mesh(trimGeo, brassMat);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = height - 0.01;
    group.add(trim);

    return group;
  }

  private createReflectingBasin(
    stoneMat: THREE.Material,
    brassMat: THREE.Material,
    radius = 0.98
  ): THREE.Group {
    const group = new THREE.Group();

    const rimProfile = [
      new THREE.Vector2(radius * 0.65, 0),
      new THREE.Vector2(radius * 1.12, 0),
      new THREE.Vector2(radius * 1.15, 0.12),
      new THREE.Vector2(radius * 1.04, 0.28),
      new THREE.Vector2(radius * 0.96, 0.3),
      new THREE.Vector2(radius * 0.88, 0.16),
      new THREE.Vector2(0, 0.12),
    ];
    const rimGeo = this.track(new THREE.LatheGeometry(rimProfile, 64));
    const rim = new THREE.Mesh(rimGeo, stoneMat);
    rim.castShadow = true;
    rim.receiveShadow = true;
    group.add(rim);

    const brassInlay = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(radius * 0.98, 0.015, 14, 64)),
      brassMat
    );
    brassInlay.rotation.x = Math.PI / 2;
    brassInlay.position.y = 0.295;
    group.add(brassInlay);

    const basinWaterMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b1214,
        roughness: 0.05,
        metalness: 0.15,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
      })
    );
    const waterDisc = new THREE.Mesh(
      this.track(new THREE.CircleGeometry(radius * 0.88, 48)),
      basinWaterMat
    );
    waterDisc.rotation.x = -Math.PI / 2;
    waterDisc.position.y = 0.22;
    group.add(waterDisc);

    return group;
  }

  private registerSculpture(
    epoch: EpochSpec,
    group: THREE.Group,
    sculptureBody: THREE.Group,
    baseY: number,
    hitRadius = 1.05,
    hitHeight = 1.9
  ): void {
    const [ax, ay, az] = epoch.artifact.localPosition;
    group.position.set(ax, 0, epoch.chamberZ + az);
    sculptureBody.position.y = ay;
    group.add(sculptureBody);

    const spotTarget = new THREE.Object3D();
    spotTarget.position.set(0, ay + 0.15, 0);
    group.add(spotTarget);

    const rimSpot = new THREE.SpotLight(0xffe0ad, 14, 10, Math.PI * 0.23, 0.72, 1.4);
    const rimSide = ax < 0 ? 1.4 : -1.4;
    rimSpot.position.set(rimSide, ay + 2.35, 1.35);
    rimSpot.target = spotTarget;
    group.add(rimSpot);

    const ringGeo = this.track(new THREE.RingGeometry(0.84, 0.88, 64));
    const ringMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xd9a86c,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
      })
    );
    const focusRing = new THREE.Mesh(ringGeo, ringMat);
    focusRing.rotation.x = -Math.PI / 2;
    focusRing.position.y = baseY + 0.06;
    group.add(focusRing);

    const hitGeo = this.track(new THREE.CylinderGeometry(hitRadius, hitRadius, hitHeight, 16));
    const hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.y = ay + 0.15;
    hitMesh.userData = {
      artifactId: epoch.artifact.id,
      epochId: epoch.id,
    };
    group.add(hitMesh);
    this.hitMeshes.push(hitMesh);

    this.root.add(group);

    this.handles.set(epoch.artifact.id, {
      epoch,
      spec: epoch.artifact,
      root: group,
      hitMesh,
      focusRing,
      getWorldPosition: (target = new THREE.Vector3()) => {
        sculptureBody.updateWorldMatrix(true, false);
        return sculptureBody.getWorldPosition(target);
      },
    });
  }

  private buildIndusSculpture(epoch: EpochSpec): void {
    const container = new THREE.Group();
    container.name = `sculpture-${epoch.artifact.id}`;

    const sandstoneMat = this.materials.createSandstoneMaterial(0x9a846b);
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const terracottaMat = this.materials.createTerracottaMaterial();
    const steatiteMat = this.materials.createSteatiteReliefMaterial();

    const plinth = this.createOctagonalLotusPlinth(sandstoneMat, brassMat, 0.95, 0.74);
    container.add(plinth);

    const body = new THREE.Group();

    const amphoraPoints = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.14, 0.0),
      new THREE.Vector2(0.16, 0.05),
      new THREE.Vector2(0.11, 0.12),
      new THREE.Vector2(0.27, 0.34),
      new THREE.Vector2(0.32, 0.56),
      new THREE.Vector2(0.28, 0.76),
      new THREE.Vector2(0.14, 0.94),
      new THREE.Vector2(0.12, 1.06),
      new THREE.Vector2(0.18, 1.15),
      new THREE.Vector2(0.165, 1.17),
      new THREE.Vector2(0.11, 1.07),
      new THREE.Vector2(0.095, 0.92),
    ];
    const amphoraGeo = this.track(new THREE.LatheGeometry(amphoraPoints, 72));
    const amphora = new THREE.Mesh(amphoraGeo, terracottaMat);
    amphora.position.set(-0.16, -0.34, -0.06);
    amphora.castShadow = true;
    amphora.receiveShadow = true;
    body.add(amphora);

    for (const bandY of [0.36, 0.58, 0.74]) {
      const r = bandY === 0.58 ? 0.322 : 0.285;
      const bandRing = new THREE.Mesh(
        this.track(new THREE.TorusGeometry(r, 0.011, 12, 64)),
        brassMat
      );
      bandRing.rotation.x = Math.PI / 2;
      bandRing.position.set(-0.16, -0.34 + bandY, -0.06);
      body.add(bandRing);
    }

    const medalShape = new THREE.Shape();
    medalShape.absarc(0, 0, 0.24, 0, Math.PI * 2, false);
    const medalGeo = this.track(
      new THREE.ExtrudeGeometry(medalShape, {
        depth: 0.055,
        bevelEnabled: true,
        bevelSize: 0.016,
        bevelThickness: 0.016,
        bevelSegments: 3,
        curveSegments: 48,
      })
    );
    medalGeo.center();
    const medallion = new THREE.Mesh(medalGeo, steatiteMat);
    medallion.position.set(0.26, -0.05, 0.16);
    medallion.rotation.y = -0.35;
    medallion.rotation.x = -0.14;
    medallion.castShadow = true;
    medallion.receiveShadow = true;
    body.add(medallion);

    const cradleRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.255, 0.014, 14, 48)),
      brassMat
    );
    cradleRing.position.copy(medallion.position);
    cradleRing.rotation.copy(medallion.rotation);
    body.add(cradleRing);

    const standStem = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.018, 0.045, 0.2, 24)),
      brassMat
    );
    standStem.position.set(0.26, -0.25, 0.16);
    body.add(standStem);

    this.registerSculpture(epoch, container, body, 0, 1.0, 1.8);
  }

  private buildClassicalSculpture(epoch: EpochSpec): void {
    const container = new THREE.Group();
    container.name = `sculpture-${epoch.artifact.id}`;

    const sandstoneMat = this.materials.createSandstoneMaterial(0xcab596);
    const bronzeMat = this.materials.createHammeredBronzeMaterial(0xc49556);
    const brassMat = this.materials.createBrushedBrassMaterial(false);

    const plinth = this.createOctagonalLotusPlinth(sandstoneMat, brassMat, 0.72, 0.74);
    container.add(plinth);

    const bellProfile = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.42, 0.0),
      new THREE.Vector2(0.39, 0.12),
      new THREE.Vector2(0.31, 0.25),
      new THREE.Vector2(0.22, 0.36),
      new THREE.Vector2(0.27, 0.44),
      new THREE.Vector2(0.34, 0.52),
      new THREE.Vector2(0.29, 0.56),
      new THREE.Vector2(0.001, 0.56),
    ];
    const capitalGeo = this.track(new THREE.LatheGeometry(bellProfile, 64));
    const capital = new THREE.Mesh(capitalGeo, sandstoneMat);
    capital.position.y = 0.72;
    capital.castShadow = true;
    capital.receiveShadow = true;
    container.add(capital);

    const body = new THREE.Group();
    const wheelGroup = new THREE.Group();

    const outerRim = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.56, 0.042, 24, 72)),
      bronzeMat
    );
    outerRim.castShadow = true;
    wheelGroup.add(outerRim);

    const innerRim = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.49, 0.016, 16, 64)),
      brassMat
    );
    wheelGroup.add(innerRim);

    const spokeGeo = this.track(new THREE.CylinderGeometry(0.011, 0.019, 0.4, 16));
    const beadGeo = this.track(new THREE.SphereGeometry(0.024, 14, 14));
    const spokeCount = 24;

    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(spokeGeo, bronzeMat);
      spoke.position.set(Math.cos(angle) * 0.29, Math.sin(angle) * 0.29, 0);
      spoke.rotation.z = angle - Math.PI / 2;
      spoke.castShadow = true;
      wheelGroup.add(spoke);

      const bead = new THREE.Mesh(beadGeo, brassMat);
      bead.position.set(Math.cos(angle) * 0.56, Math.sin(angle) * 0.56, 0.045);
      wheelGroup.add(bead);

      const beadBack = new THREE.Mesh(beadGeo, brassMat);
      beadBack.position.set(Math.cos(angle) * 0.56, Math.sin(angle) * 0.56, -0.045);
      wheelGroup.add(beadBack);
    }

    const hubProfile = [
      new THREE.Vector2(0.001, -0.09),
      new THREE.Vector2(0.11, -0.07),
      new THREE.Vector2(0.15, 0),
      new THREE.Vector2(0.11, 0.07),
      new THREE.Vector2(0.001, 0.09),
    ];
    const hubGeo = this.track(new THREE.LatheGeometry(hubProfile, 48));
    const hub = new THREE.Mesh(hubGeo, brassMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);

    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.036, 0.06, 0, 0.13);
    petalShape.quadraticCurveTo(-0.036, 0.06, 0, 0);
    const petalGeo = this.track(
      new THREE.ExtrudeGeometry(petalShape, {
        depth: 0.012,
        bevelEnabled: true,
        bevelSize: 0.004,
        bevelThickness: 0.004,
        bevelSegments: 2,
      })
    );
    for (let p = 0; p < 12; p++) {
      const a = (p / 12) * Math.PI * 2;
      const petal = new THREE.Mesh(petalGeo, brassMat);
      petal.rotation.z = a;
      petal.position.set(Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.065);
      wheelGroup.add(petal);
    }

    const kalashaProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.06, 0),
      new THREE.Vector2(0.085, 0.07),
      new THREE.Vector2(0.05, 0.13),
      new THREE.Vector2(0.024, 0.18),
      new THREE.Vector2(0.038, 0.21),
      new THREE.Vector2(0.001, 0.27),
    ];
    const kalasha = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(kalashaProfile, 48)),
      brassMat
    );
    kalasha.position.y = 0.59;
    wheelGroup.add(kalasha);

    wheelGroup.position.y = 0.34;
    wheelGroup.rotation.y = epoch.artifact.localPosition[0] > 0 ? -0.42 : 0.42;
    body.add(wheelGroup);
    this.chakraWheel = wheelGroup;

    this.registerSculpture(epoch, container, body, 0, 1.05, 2.1);
  }

  private buildMughalSculpture(epoch: EpochSpec): void {
    const container = new THREE.Group();
    container.name = `sculpture-${epoch.artifact.id}`;

    const sandstoneMat = this.materials.createSandstoneMaterial(0xb49f83);
    const engravedBrassMat = this.materials.createBrushedBrassMaterial(true);
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const bronzeMat = this.materials.createHammeredBronzeMaterial();

    const basin = this.createReflectingBasin(sandstoneMat, brassMat, 0.95);
    container.add(basin);

    const cradleArcCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.68, 0.26, 0),
      new THREE.Vector3(-0.76, 1.05, 0),
      new THREE.Vector3(-0.46, 1.98, 0),
      new THREE.Vector3(0, 2.24, 0),
      new THREE.Vector3(0.46, 1.98, 0),
      new THREE.Vector3(0.76, 1.05, 0),
      new THREE.Vector3(0.68, 0.26, 0),
    ]);
    const cradleArch = new THREE.Mesh(
      this.track(new THREE.TubeGeometry(cradleArcCurve, 48, 0.028, 16, false)),
      bronzeMat
    );
    cradleArch.castShadow = true;
    container.add(cradleArch);

    const body = new THREE.Group();
    const outerGimbal = new THREE.Group();

    const meridianRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.64, 0.032, 20, 72)),
      engravedBrassMat
    );
    meridianRing.castShadow = true;
    outerGimbal.add(meridianRing);

    const equatorRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.56, 0.024, 20, 64)),
      brassMat
    );
    equatorRing.rotation.x = Math.PI / 2;
    equatorRing.rotation.y = 0.32;
    outerGimbal.add(equatorRing);

    const innerRete = new THREE.Group();
    const eclipticRing = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.46, 0.02, 18, 64)),
      engravedBrassMat
    );
    eclipticRing.rotation.x = 0.44;
    innerRete.add(eclipticRing);

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const pointerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * 0.45, Math.sin(a) * 0.45, 0),
        new THREE.Vector3(Math.cos(a + 0.35) * 0.3, Math.sin(a + 0.35) * 0.3, 0.08),
        new THREE.Vector3(Math.cos(a + 0.55) * 0.2, Math.sin(a + 0.55) * 0.2, 0.02),
      ]);
      const pointer = new THREE.Mesh(
        this.track(new THREE.TubeGeometry(pointerCurve, 18, 0.011, 10, false)),
        brassMat
      );
      innerRete.add(pointer);
    }

    const emeraldMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0f5c4d,
        emissive: 0x05211b,
        emissiveIntensity: 0.45,
        roughness: 0.08,
        metalness: 0.1,
        transmission: 0.62,
        thickness: 0.45,
        ior: 1.58,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
      })
    );
    const coreSphere = new THREE.Mesh(
      this.track(new THREE.IcosahedronGeometry(0.15, 4)),
      emeraldMat
    );
    innerRete.add(coreSphere);

    outerGimbal.add(innerRete);
    body.add(outerGimbal);
    this.astrolabeOuterGimbal = outerGimbal;
    this.astrolabeInnerRete = innerRete;

    this.registerSculpture(epoch, container, body, 0, 1.05, 1.9);
  }

  private buildSwarajSculpture(epoch: EpochSpec): void {
    const container = new THREE.Group();
    container.name = `sculpture-${epoch.artifact.id}`;

    const sandstoneMat = this.materials.createSandstoneMaterial(0xb4a48e);
    const teakMat = this.materials.createTeakWoodMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const cordMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xefe7d6,
        roughness: 0.85,
        metalness: 0.02,
        sheen: 0.65,
        sheenColor: new THREE.Color(0xfaf4e6),
      })
    );

    const plinth = this.createOctagonalLotusPlinth(sandstoneMat, brassMat, 0.88, 0.78);
    container.add(plinth);

    const body = new THREE.Group();
    const charkha = new THREE.Group();
    charkha.rotation.y = epoch.artifact.localPosition[0] > 0 ? -0.45 : 0.45;
    charkha.position.y = -0.36;

    const baseShape = new THREE.Shape();
    baseShape.moveTo(-0.58, -0.22);
    baseShape.lineTo(0.58, -0.22);
    baseShape.quadraticCurveTo(0.66, 0, 0.58, 0.22);
    baseShape.lineTo(-0.58, 0.22);
    baseShape.quadraticCurveTo(-0.66, 0, -0.58, -0.22);
    const baseGeo = this.track(
      new THREE.ExtrudeGeometry(baseShape, {
        depth: 0.065,
        bevelEnabled: true,
        bevelSize: 0.015,
        bevelThickness: 0.015,
        bevelSegments: 3,
      })
    );
    baseGeo.rotateX(-Math.PI / 2);
    const baseDeck = new THREE.Mesh(baseGeo, teakMat);
    baseDeck.castShadow = true;
    baseDeck.receiveShadow = true;
    charkha.add(baseDeck);

    const postProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.05, 0),
      new THREE.Vector2(0.042, 0.12),
      new THREE.Vector2(0.028, 0.28),
      new THREE.Vector2(0.044, 0.42),
      new THREE.Vector2(0.026, 0.56),
      new THREE.Vector2(0.001, 0.62),
    ];
    const postGeo = this.track(new THREE.LatheGeometry(postProfile, 48));

    for (const zOff of [-0.14, 0.14]) {
      const wheelPost = new THREE.Mesh(postGeo, teakMat);
      wheelPost.position.set(-0.24, 0.06, zOff);
      wheelPost.castShadow = true;
      charkha.add(wheelPost);
    }

    const driveWheelGroup = new THREE.Group();
    driveWheelGroup.position.set(-0.24, 0.46, 0);

    const driveRim = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.36, 0.026, 18, 64)),
      teakMat
    );
    driveRim.castShadow = true;
    driveWheelGroup.add(driveRim);

    const brassBand = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.36, 0.01, 12, 64)),
      brassMat
    );
    brassBand.position.z = 0.022;
    driveWheelGroup.add(brassBand);

    const hub = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 32)),
      brassMat
    );
    hub.rotation.x = Math.PI / 2;
    driveWheelGroup.add(hub);

    const wheelSpokeGeo = this.track(new THREE.CylinderGeometry(0.008, 0.012, 0.34, 12));
    for (let s = 0; s < 12; s++) {
      const angle = (s / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(wheelSpokeGeo, teakMat);
      spoke.position.set(Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, 0);
      spoke.rotation.z = angle - Math.PI / 2;
      driveWheelGroup.add(spoke);
    }

    const crankHandle = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.012, 0.014, 0.12, 16)),
      brassMat
    );
    crankHandle.rotation.x = Math.PI / 2;
    crankHandle.position.set(0.24, 0, 0.08);
    driveWheelGroup.add(crankHandle);

    charkha.add(driveWheelGroup);
    this.charkhaWheel = driveWheelGroup;

    const spindlePostGeo = this.track(new THREE.CylinderGeometry(0.02, 0.032, 0.28, 24));
    for (const zOff of [-0.09, 0.09]) {
      const sp = new THREE.Mesh(spindlePostGeo, teakMat);
      sp.position.set(0.4, 0.2, zOff);
      charkha.add(sp);
    }

    const spindleGroup = new THREE.Group();
    spindleGroup.position.set(0.4, 0.3, 0);

    const spindlePulley = new THREE.Mesh(
      this.track(new THREE.TorusGeometry(0.065, 0.012, 14, 36)),
      brassMat
    );
    spindleGroup.add(spindlePulley);

    const spoolProfile = [
      new THREE.Vector2(0.001, -0.14),
      new THREE.Vector2(0.048, -0.11),
      new THREE.Vector2(0.042, 0),
      new THREE.Vector2(0.048, 0.11),
      new THREE.Vector2(0.001, 0.14),
    ];
    const cottonSpool = new THREE.Mesh(
      this.track(new THREE.LatheGeometry(spoolProfile, 48)),
      cordMat
    );
    cottonSpool.rotation.x = Math.PI / 2;
    spindleGroup.add(cottonSpool);

    const spindleRod = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(0.007, 0.005, 0.42, 16)),
      brassMat
    );
    spindleRod.rotation.x = Math.PI / 2;
    spindleGroup.add(spindleRod);

    charkha.add(spindleGroup);
    this.charkhaSpindle = spindleGroup;

    const beltCurve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.24, 0.82, 0),
        new THREE.Vector3(-0.59, 0.46, 0),
        new THREE.Vector3(-0.24, 0.1, 0),
        new THREE.Vector3(0.4, 0.235, 0),
        new THREE.Vector3(0.465, 0.3, 0),
        new THREE.Vector3(0.4, 0.365, 0),
      ],
      true
    );
    const cordMesh = new THREE.Mesh(
      this.track(new THREE.TubeGeometry(beltCurve, 72, 0.006, 8, true)),
      cordMat
    );
    charkha.add(cordMesh);

    body.add(charkha);
    this.registerSculpture(epoch, container, body, 0, 1.05, 1.8);
  }

  private buildCosmosSculpture(epoch: EpochSpec): void {
    const container = new THREE.Group();
    container.name = `sculpture-${epoch.artifact.id}`;

    const sandstoneMat = this.materials.createSandstoneMaterial(0xb4aa9c);
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const goldFoilMat = this.materials.createGoldFoilMaterial();
    const solarMat = this.materials.createSolarCellMaterial();

    const basinY = epoch.artifact.localPosition[1] - 1.15;
    const basin = this.createReflectingBasin(sandstoneMat, brassMat, 1.15);
    basin.position.y = basinY;
    container.add(basin);

    const body = new THREE.Group();
    const satGroup = new THREE.Group();

    const radius = 0.48;
    const midHalfH = 0.24;
    const capH = 0.44;
    const capRadius = 0.26;

    const facetQuadGeo = (
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      p3: THREE.Vector3
    ): THREE.BufferGeometry => {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array([
        p0.x, p0.y, p0.z,
        p1.x, p1.y, p1.z,
        p2.x, p2.y, p2.z,
        p0.x, p0.y, p0.z,
        p2.x, p2.y, p2.z,
        p3.x, p3.y, p3.z,
      ]);
      const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.computeVertexNormals();
      return this.track(geo);
    };

    const sides = 8;
    const ringMidTop: THREE.Vector3[] = [];
    const ringMidBot: THREE.Vector3[] = [];
    const ringCapTop: THREE.Vector3[] = [];
    const ringCapBot: THREE.Vector3[] = [];

    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + Math.PI / 8;
      ringMidTop.push(new THREE.Vector3(Math.cos(a) * radius, midHalfH, Math.sin(a) * radius));
      ringMidBot.push(new THREE.Vector3(Math.cos(a) * radius, -midHalfH, Math.sin(a) * radius));
      ringCapTop.push(new THREE.Vector3(Math.cos(a) * capRadius, capH, Math.sin(a) * capRadius));
      ringCapBot.push(new THREE.Vector3(Math.cos(a) * capRadius, -capH, Math.sin(a) * capRadius));
    }

    for (let i = 0; i < sides; i++) {
      const next = (i + 1) % sides;
      const mt0 = ringMidTop[i]!;
      const mt1 = ringMidTop[next]!;
      const mb0 = ringMidBot[i]!;
      const mb1 = ringMidBot[next]!;
      const ct0 = ringCapTop[i]!;
      const ct1 = ringCapTop[next]!;
      const cb0 = ringCapBot[i]!;
      const cb1 = ringCapBot[next]!;

      const sidePanel = new THREE.Mesh(
        facetQuadGeo(mb0, mb1, mt1, mt0),
        i % 2 === 0 ? solarMat : goldFoilMat
      );
      sidePanel.castShadow = true;
      satGroup.add(sidePanel);

      const topChamfer = new THREE.Mesh(
        facetQuadGeo(mt0, mt1, ct1, ct0),
        i % 2 === 0 ? goldFoilMat : solarMat
      );
      topChamfer.castShadow = true;
      satGroup.add(topChamfer);

      const botChamfer = new THREE.Mesh(
        facetQuadGeo(cb0, cb1, mb1, mb0),
        i % 2 === 0 ? goldFoilMat : solarMat
      );
      botChamfer.castShadow = true;
      satGroup.add(botChamfer);
    }

    const capGeo = this.track(new THREE.CylinderGeometry(capRadius, capRadius, 0.02, 8));
    const topCap = new THREE.Mesh(capGeo, goldFoilMat);
    topCap.position.y = capH;
    topCap.rotation.y = Math.PI / 8;
    satGroup.add(topCap);

    const botCap = new THREE.Mesh(capGeo, goldFoilMat);
    botCap.position.y = -capH;
    botCap.rotation.y = Math.PI / 8;
    satGroup.add(botCap);

    const antennaGeo = this.track(new THREE.CylinderGeometry(0.004, 0.01, 0.42, 12));
    for (let i = 0; i < 4; i++) {
      const angle = (i / 4) * Math.PI * 2;
      const ant = new THREE.Mesh(antennaGeo, brassMat);
      ant.position.set(Math.cos(angle) * 0.16, capH + 0.16, Math.sin(angle) * 0.16);
      ant.rotation.z = -Math.cos(angle) * 0.35;
      ant.rotation.x = Math.sin(angle) * 0.35;
      satGroup.add(ant);
    }

    satGroup.rotation.z = 0.22;
    body.add(satGroup);
    this.aryabhataBody = satGroup;

    const orbitsGroup = new THREE.Group();
    const orbitRadii = [0.76, 0.92];
    orbitRadii.forEach((r, idx) => {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 48; s++) {
        const theta = (s / 48) * Math.PI * 2;
        pts.push(
          new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r * 0.25, Math.sin(theta) * r)
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts, true);
      const arc = new THREE.Mesh(
        this.track(new THREE.TubeGeometry(curve, 72, 0.009, 8, true)),
        brassMat
      );
      arc.rotation.z = idx === 0 ? 0.55 : -0.62;
      arc.rotation.x = idx === 0 ? 0.25 : -0.3;
      orbitsGroup.add(arc);
    });
    body.add(orbitsGroup);
    this.aryabhataOrbits = orbitsGroup;

    this.registerSculpture(epoch, container, body, basinY, 1.15, 2.1);
  }
}
