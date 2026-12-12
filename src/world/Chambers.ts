import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { ARCHIVE_WORKS, type ArchiveWork } from '../data/archiveWorks';
import { EPOCHS } from '../data/epochs';
import { SHADERS } from '../shaders';
import { ArtworkTexture } from './ArtworkTexture';
import type { ProceduralMaterials } from './ProceduralMaterials';

export interface GalleryWorkHandle {
  work: ArchiveWork;
  texture: ArtworkTexture;
  frameGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  livingMaterial: THREE.ShaderMaterial;
}

export function createWaterShaderDefinition(ripples: THREE.Vector4[]) {
  return {
    name: 'ItihasaReflectorWater',
    uniforms: {
      color: { value: new THREE.Color(0x0a111f) },
      tDiffuse: { value: null },
      textureMatrix: { value: new THREE.Matrix4() },
      uTime: { value: 0 },
      uRippleAmplitude: { value: 0.017 },
      uRipples: { value: ripples },
      uDeepColor: { value: new THREE.Color(0x050a14) },
      uCausticColor: { value: new THREE.Color(0xe6be7a) },
      uEdgeColor: { value: new THREE.Color(0x162236) },
      uPlungePoint: { value: new THREE.Vector3(-1.4, -135.2, 1.0) },
    },
    vertexShader: SHADERS.waterVert,
    fragmentShader: SHADERS.waterFrag,
  };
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
    deep: new THREE.Color(0x050a14),
    caustic: new THREE.Color(0xe6be7a),
    edge: new THREE.Color(0x162236),
    beam: new THREE.Color(0xffe1a6),
    dust: new THREE.Color(0xffe6b8),
  },
  {
    at: 0.22,
    deep: new THREE.Color(0x060b16),
    caustic: new THREE.Color(0xe8b570),
    edge: new THREE.Color(0x19253c),
    beam: new THREE.Color(0xffd28d),
    dust: new THREE.Color(0xffe2b0),
  },
  {
    at: 0.34,
    deep: new THREE.Color(0x050914),
    caustic: new THREE.Color(0xf2c478),
    edge: new THREE.Color(0x1a2740),
    beam: new THREE.Color(0xffc675),
    dust: new THREE.Color(0xffe0a2),
  },
  {
    at: 0.45,
    deep: new THREE.Color(0x06101e),
    caustic: new THREE.Color(0x8ad8c4),
    edge: new THREE.Color(0x183044),
    beam: new THREE.Color(0xc2eadf),
    dust: new THREE.Color(0xd8f4ec),
  },
  {
    at: 0.56,
    deep: new THREE.Color(0x070d1a),
    caustic: new THREE.Color(0xe4c794),
    edge: new THREE.Color(0x1d293e),
    beam: new THREE.Color(0xf7ebd2),
    dust: new THREE.Color(0xf5ecdc),
  },
  {
    at: 0.67,
    deep: new THREE.Color(0x071426),
    caustic: new THREE.Color(0x7ee6c8),
    edge: new THREE.Color(0x1c3552),
    beam: new THREE.Color(0xffd699),
    dust: new THREE.Color(0xffe6c0),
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
  private readonly sunbeamMaterials: THREE.ShaderMaterial[] = [];
  private readonly heroSunbeamEntries: Array<{
    material: THREE.ShaderMaterial;
    targetIntensity: number;
  }> = [];
  private readonly jharokhaLights: THREE.PointLight[] = [];
  private readonly jharokhaGlowMats: THREE.MeshBasicMaterial[] = [];
  private readonly heroFoundationGroup = new THREE.Group();
  private readonly heroUpperGroup = new THREE.Group();
  private readonly heroEdgeFoliageGroup = new THREE.Group();
  private readonly jharokhaShutters: Array<{ pivot: THREE.Group; dir: number }> = [];
  private leftDoorPivot: THREE.Group | null = null;
  private rightDoorPivot: THREE.Group | null = null;
  private doorGapLight: THREE.SpotLight | null = null;
  private doorOpenAngle = 0;
  private targetDoorAngle = 0;
  private readonly khadiMaterials: THREE.ShaderMaterial[] = [];
  private readonly eraPortals: Array<{ material: THREE.ShaderMaterial; zPosition: number }> = [];
  private readonly floatingItems: Array<{
    group: THREE.Group;
    anchorX: number;
    anchorZ: number;
    offsetX: number;
    offsetZ: number;
    vx: number;
    vz: number;
    baseY: number;
    phase: number;
    canDrift: boolean;
  }> = [];

  private waterReflector: Reflector | null = null;
  private waterCursor: THREE.Vector3 | null = null;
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

    const waterGeo = this.track(new THREE.PlaneGeometry(4.1, 108, 28, 176));
    const shaderDef = createWaterShaderDefinition(this.ripples);
    const texSize = maxDpr >= 1.5 ? 1024 : 768;
    this.waterReflector = new Reflector(waterGeo, {
      color: 0x0a111f,
      textureWidth: texSize,
      textureHeight: texSize,
      clipBias: 0.003,
      multisample: 2,
      shader: shaderDef,
    });
    const origBeforeRender = this.waterReflector.onBeforeRender;
    this.waterReflector.onBeforeRender = (renderer, scn, cam, geo, mat, grp) => {
      if (cam.position.z < -114) {
        return;
      }
      origBeforeRender.call(this.waterReflector, renderer, scn, cam, geo, mat, grp);
    };
    this.waterReflector.rotation.x = -Math.PI / 2;
    this.waterReflector.position.set(0, 0.04, -42.0);
    this.waterReflector.name = 'gallery-water-channel';
    this.track(this.waterReflector);

    const reflectorMat = this.waterReflector.material as THREE.ShaderMaterial;
    reflectorMat.transparent = true;
    reflectorMat.uniforms['uRipples'] = { value: this.ripples };
    this.waterMaterial = reflectorMat;

    this.waterGroup.add(this.waterReflector);
    this.registerWaterInteractionMesh(this.waterReflector);

    this.buildSkyDome();
    this.buildHeroHaveliCourtyard();
    this.buildCorridorArchitecture();
    this.buildFloatingDiyas();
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

  public setWaterCursor(point: THREE.Vector3 | null): void {
    if (!point) {
      this.waterCursor = null;
      return;
    }
    if (!this.waterCursor) {
      this.waterCursor = new THREE.Vector3();
    }
    this.waterCursor.copy(point);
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

    const foundationT = THREE.MathUtils.clamp(t / 0.27, 0, 1);
    const foundationEase = 1 - Math.pow(1 - foundationT, 3);
    this.heroFoundationGroup.position.y = THREE.MathUtils.lerp(-2.8, 0, foundationEase);

    const upperT = THREE.MathUtils.clamp((t - 0.27) / 0.47, 0, 1);
    const upperEase = 1 - Math.pow(1 - upperT, 3);
    this.heroUpperGroup.visible = t > 0.2;
    this.heroUpperGroup.position.y = THREE.MathUtils.lerp(1.9, 0, upperEase);
    this.heroUpperGroup.scale.setScalar(THREE.MathUtils.lerp(0.94, 1.0, upperEase));

    const framingT = THREE.MathUtils.clamp((t - 0.74) / 0.22, 0, 1);
    const framingEase = framingT * framingT * (3 - 2 * framingT);
    this.heroEdgeFoliageGroup.visible = t > 0.72;
    this.heroEdgeFoliageGroup.scale.setScalar(THREE.MathUtils.lerp(0.05, 1.0, framingEase));

    const shutterT = THREE.MathUtils.clamp((t - 0.86) / 0.14, 0, 1);
    const shutterEase = shutterT * shutterT * (3 - 2 * shutterT);
    const shutterSwing = THREE.MathUtils.degToRad(108) * shutterEase;
    for (const shutter of this.jharokhaShutters) {
      shutter.pivot.rotation.y = shutter.dir * shutterSwing;
    }

    const warmLightT = THREE.MathUtils.clamp((t - 0.74) / 0.26, 0, 1);
    const warmEase = warmLightT * warmLightT * (3 - 2 * warmLightT);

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
      light.intensity = THREE.MathUtils.lerp(0.25, 5.8, warmEase);
    }

    for (const mat of this.jharokhaGlowMats) {
      mat.color.setHex(0xffb456).multiplyScalar(THREE.MathUtils.lerp(0.18, 1.0, warmEase));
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
    cameraZ = 0,
    activeWorkId: string | null = null,
    pointerNdcX = 0,
    pointerNdcY = 0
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

    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const drag = Math.exp(-3.4 * dt);

    for (const item of this.floatingItems) {
      if (item.canDrift) {
        const worldX = item.anchorX + item.offsetX;
        const worldZ = item.anchorZ + item.offsetZ;

        if (this.waterCursor) {
          const dx = worldX - this.waterCursor.x;
          const dz = worldZ - this.waterCursor.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 3.6 && dist > 0.02) {
            const force = (1 - dist / 3.6) * 4.2;
            item.vx += (dx / dist) * force * dt;
            item.vz += (dz / dist) * force * dt;
          }
        }

        item.vx -= item.offsetX * 0.68 * dt;
        item.vz -= item.offsetZ * 0.68 * dt;
        item.vx *= drag;
        item.vz *= drag;

        item.offsetX += item.vx * dt;
        item.offsetZ += item.vz * dt;

        const maxChanX = 1.75;
        const totalX = item.anchorX + item.offsetX;
        if (Math.abs(totalX) > maxChanX) {
          item.offsetX = Math.sign(totalX) * maxChanX - item.anchorX;
          item.vx *= -0.35;
        }
      }

      let rippleLift = 0;
      const curX = item.anchorX + item.offsetX;
      const curZ = item.anchorZ + item.offsetZ;
      for (const rp of this.ripples) {
        if (rp.w <= 0.001) continue;
        const age = elapsed - rp.z;
        if (age < 0 || age > 4.0) continue;
        const rDist = Math.hypot(curX - rp.x, curZ - rp.y);
        const ring = age * 3.1;
        const env = Math.exp(-Math.pow(rDist - ring, 2) * 2.4) * Math.exp(-age * 0.9);
        rippleLift += Math.sin((rDist - ring) * 9.5) * env * rp.w * 0.85;
      }

      item.group.position.x = curX;
      item.group.position.z = curZ;
      item.group.position.y = item.baseY + Math.sin(elapsed * 1.35 + item.phase) * 0.011 + rippleLift;
      item.group.rotation.y = Math.sin(elapsed * 0.45 + item.phase) * 0.16;
    }

    const inspectBlendRate = 1 - Math.exp(-5.0 * dt);
    const parallaxRate = 1 - Math.exp(-7.5 * dt);
    for (const handle of this.workHandles.values()) {
      const mat = handle.livingMaterial;
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
      if (mat.uniforms['uInspectWeight']) {
        const targetWeight = handle.work.id === activeWorkId ? 1.0 : 0.0;
        mat.uniforms['uInspectWeight'].value = THREE.MathUtils.lerp(
          mat.uniforms['uInspectWeight'].value as number,
          targetWeight,
          inspectBlendRate
        );
      }
      if (mat.uniforms['uParallax'] && mat.uniforms['uParallax'].value instanceof THREE.Vector2) {
        const pVec = mat.uniforms['uParallax'].value;
        pVec.x = THREE.MathUtils.lerp(pVec.x, pointerNdcX, parallaxRate);
        pVec.y = THREE.MathUtils.lerp(pVec.y, pointerNdcY, parallaxRate);
      }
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
    this.sunbeamMaterials.length = 0;
    this.heroSunbeamEntries.length = 0;
    this.khadiMaterials.length = 0;
    this.eraPortals.length = 0;
    this.floatingItems.length = 0;
    this.waterReflector = null;
    this.waterCursor = null;
    this.jharokhaShutters.length = 0;
    this.heroFoundationGroup.clear();
    this.heroUpperGroup.clear();
    this.heroEdgeFoliageGroup.clear();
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
          uZenithColor: { value: new THREE.Color(0x0d1b3a) },
          uHorizonColor: { value: new THREE.Color(0x3b486c) },
          uSunColor: { value: new THREE.Color(0xffd99e) },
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

    this.heroFoundationGroup.name = 'hero-foundation-assembly';
    this.heroUpperGroup.name = 'hero-upper-assembly';
    this.heroEdgeFoliageGroup.name = 'hero-edge-framing';
    this.root.add(this.heroFoundationGroup);
    this.root.add(this.heroUpperGroup);
    this.root.add(this.heroEdgeFoliageGroup);

    const terraceGeo = this.track(createBeveledBeamGeometry(5.6, 0.16, 8.6, 0.03));
    for (const side of [-4.8, 4.8]) {
      const terrace = new THREE.Mesh(terraceGeo, carvedSandstoneMat);
      terrace.position.set(side, 0.08, 9.4);
      terrace.receiveShadow = true;
      terrace.castShadow = true;
      this.heroFoundationGroup.add(terrace);
    }

    const haveliArchGeo = this.createCuspedArchGeometry(9.2, 7.2, 2.75, 2.55, 4.85, 0.72, 9);
    const haveliFacade = new THREE.Mesh(haveliArchGeo, sandstoneMat);
    haveliFacade.position.set(0, 0, 6.35);
    haveliFacade.castShadow = true;
    haveliFacade.receiveShadow = true;
    this.heroFoundationGroup.add(haveliFacade);

    const marbleTrimGeo = this.createCuspedArchGeometry(3.38, 5.45, 2.74, 2.55, 4.85, 0.14, 9);
    const marbleArchTrim = new THREE.Mesh(marbleTrimGeo, marbleMat);
    marbleArchTrim.position.set(0, 0, 6.96);
    marbleArchTrim.castShadow = true;
    marbleArchTrim.receiveShadow = true;
    this.heroFoundationGroup.add(marbleArchTrim);

    const vestibuleWallGeo = this.track(createBeveledBeamGeometry(0.65, 6.4, 3.8, 0.03));
    for (const side of [-2.88, 2.88]) {
      const vWall = new THREE.Mesh(vestibuleWallGeo, darkShadowStoneMat);
      vWall.position.set(side, 3.2, 4.45);
      vWall.receiveShadow = true;
      this.heroFoundationGroup.add(vWall);
    }
    const vestibuleCeiling = new THREE.Mesh(
      this.track(createBeveledBeamGeometry(6.4, 0.45, 3.8, 0.03)),
      darkShadowStoneMat
    );
    vestibuleCeiling.position.set(0, 5.65, 4.45);
    this.heroFoundationGroup.add(vestibuleCeiling);

    const recessedDoorGeo = this.createArchGeometry(6.8, 6.2, 2.55, 2.5, 4.65, 0.65, true);
    const recessedDoorway = new THREE.Mesh(recessedDoorGeo, darkShadowStoneMat);
    recessedDoorway.position.set(0, 0, 2.35);
    recessedDoorway.castShadow = true;
    recessedDoorway.receiveShadow = true;
    this.heroFoundationGroup.add(recessedDoorway);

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

      this.heroFoundationGroup.add(bGroup);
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
      this.heroFoundationGroup.add(cg);
    }

    const corniceBar = new THREE.Mesh(
      this.track(createBeveledBeamGeometry(16.4, 0.38, 1.18, 0.035)),
      carvedSandstoneMat
    );
    corniceBar.position.set(0, 7.1, 6.72);
    corniceBar.castShadow = true;
    this.heroUpperGroup.add(corniceBar);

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
      this.heroUpperGroup.add(chhatri);
    }

    const crestPediment = new THREE.Mesh(
      this.createCuspedArchGeometry(2.15, 1.35, 1.05, 0.38, 1.0, 0.44, 5),
      marbleMat
    );
    crestPediment.position.set(0, 7.28, 6.72);
    this.heroUpperGroup.add(crestPediment);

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
      this.heroUpperGroup.add(finial);
    }

    const jharokhaArchGeo = this.createCuspedArchGeometry(0.92, 1.95, 0.58, 0.82, 1.56, 0.34, 5);
    const jharokhaShelfGeo = this.track(createBeveledBeamGeometry(2.1, 0.18, 0.72, 0.03));
    const jharokhaCorbelGeo = this.track(createBeveledBeamGeometry(0.22, 0.52, 0.56, 0.025));
    const jharokhaRoofGeo = this.track(createBeveledBeamGeometry(2.18, 0.2, 0.78, 0.03));
    const latticeBarGeo = this.track(createBeveledBeamGeometry(0.04, 1.42, 0.045, 0.008));
    const latticeGlassGeo = this.track(new THREE.PlaneGeometry(1.22, 1.58));
    const shutterLeafGeo = this.track(createBeveledBeamGeometry(0.58, 1.44, 0.06, 0.014));
    const shutterBrassBarGeo = this.track(createBeveledBeamGeometry(0.42, 0.06, 0.08, 0.008));
    const shutterBossGeo = this.track(new THREE.CylinderGeometry(0.04, 0.048, 0.03, 16));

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

      for (const isLeftLeaf of [true, false]) {
        const pivot = new THREE.Group();
        const leafDir = isLeftLeaf ? 1 : -1;
        pivot.position.set(isLeftLeaf ? -0.58 : 0.58, 0.78, 0.23);

        const leaf = new THREE.Mesh(shutterLeafGeo, teakMat);
        leaf.position.set(leafDir * 0.29, 0, 0);
        leaf.castShadow = true;
        leaf.receiveShadow = true;
        pivot.add(leaf);

        for (const barY of [-0.42, 0.42]) {
          const bar = new THREE.Mesh(shutterBrassBarGeo, brassMat);
          bar.position.set(leafDir * 0.29, barY, 0.01);
          pivot.add(bar);
        }

        const boss = new THREE.Mesh(shutterBossGeo, brassMat);
        boss.rotation.x = Math.PI / 2;
        boss.position.set(leafDir * 0.45, 0, 0.036);
        pivot.add(boss);

        jGroup.add(pivot);
        this.jharokhaShutters.push({
          pivot,
          dir: isLeftLeaf ? -1 : 1,
        });
      }

      const jLight = new THREE.PointLight(0xffb456, 0.25, 12, 1.55);
      jLight.position.set(0, 0.9, 0.85);
      jGroup.add(jLight);
      this.jharokhaLights.push(jLight);

      this.heroUpperGroup.add(jGroup);
    }

    const leafGeo = this.track(
      (() => {
        const ls = new THREE.Shape();
        ls.moveTo(0, 0);
        ls.quadraticCurveTo(0.11, 0.16, 0, 0.36);
        ls.quadraticCurveTo(-0.11, 0.16, 0, 0);
        return new THREE.ShapeGeometry(ls, 10);
      })()
    );
    const leafMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1c2817,
        roughness: 0.48,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const branchMat = bronzeMat;

    for (const side of [-1, 1]) {
      const boughCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 4.9, 4.9, 9.1),
        new THREE.Vector3(side * 3.8, 4.4, 9.25),
        new THREE.Vector3(side * 3.1, 3.6, 9.3),
        new THREE.Vector3(side * 2.75, 2.75, 9.2),
      ]);
      const branchGeo = this.track(new THREE.TubeGeometry(boughCurve, 20, 0.035, 8, false));
      const branch = new THREE.Mesh(branchGeo, branchMat);
      branch.castShadow = true;
      this.heroEdgeFoliageGroup.add(branch);

      for (let li = 0; li < 14; li++) {
        const pt = boughCurve.getPoint(li / 13);
        const leaf = new THREE.Mesh(leafGeo, leafMat);
        leaf.position.copy(pt);
        leaf.position.x += Math.sin(li * 1.9) * 0.16;
        leaf.position.y -= (li % 3) * 0.08;
        leaf.rotation.set(0.35 + (li % 4) * 0.18, side * 0.5 + li * 0.3, -side * (0.4 + li * 0.12));
        leaf.scale.setScalar(0.75 + (li % 3) * 0.22);
        leaf.castShadow = true;
        this.heroEdgeFoliageGroup.add(leaf);
      }
    }

    this.setHeroReveal(0);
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
    this.heroFoundationGroup.add(this.leftDoorPivot);
    this.heroFoundationGroup.add(this.rightDoorPivot);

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

    const plasterMat = this.materials.createMidnightPlasterMaterial(0xffffff);
    const deepPlasterMat = this.materials.createMidnightPlasterMaterial(0x8ea2c8);
    const darkBasaltMat = this.materials.createWetBasaltMaterial(0x4f5668);
    const curbStoneMat = this.materials.createWetBasaltMaterial(0x7c8496);
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const teakMat = this.materials.createTeakWoodMaterial(0x523c2a);

    const subFloor = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(24, corridorLen)),
      darkBasaltMat
    );
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(0, -0.04, centerZ);
    subFloor.receiveShadow = true;
    this.root.add(subFloor);

    const walkwayGeo = this.track(createBeveledBeamGeometry(3.65, 0.14, corridorLen, 0.025));
    for (const side of [-4.02, 4.02]) {
      const walkway = new THREE.Mesh(walkwayGeo, teakMat);
      walkway.position.set(side, 0.06, centerZ);
      walkway.receiveShadow = true;
      walkway.castShadow = true;
      this.root.add(walkway);
    }

    const curbGeo = this.track(createBeveledBeamGeometry(0.28, 0.18, corridorLen, 0.028));
    for (const side of [-2.18, 2.18]) {
      const curb = new THREE.Mesh(curbGeo, curbStoneMat);
      curb.position.set(side, 0.08, centerZ);
      curb.receiveShadow = true;
      curb.castShadow = true;
      this.root.add(curb);
    }

    const brassInlayGeo = this.track(createBeveledBeamGeometry(0.05, 0.04, corridorLen, 0.008));
    for (const side of [-2.06, 2.06]) {
      const inlay = new THREE.Mesh(brassInlayGeo, brassMat);
      inlay.position.set(side, 0.175, centerZ);
      this.root.add(inlay);
    }

    const wallSegmentGeo = this.track(createBeveledBeamGeometry(0.75, 7.6, corridorLen, 0.04));
    for (const side of [-5.98, 5.98]) {
      const wall = new THREE.Mesh(wallSegmentGeo, plasterMat);
      wall.position.set(side, 3.8, centerZ);
      wall.receiveShadow = true;
      this.root.add(wall);
    }

    const dadoGeo = this.track(createBeveledBeamGeometry(0.16, 0.09, corridorLen, 0.014));
    const dadoBaseGeo = this.track(createBeveledBeamGeometry(0.24, 0.92, corridorLen, 0.02));
    const corniceGeo = this.track(createBeveledBeamGeometry(0.32, 0.24, corridorLen, 0.025));
    for (const side of [-1, 1]) {
      const dadoBase = new THREE.Mesh(dadoBaseGeo, deepPlasterMat);
      dadoBase.position.set(side * 5.56, 0.46, centerZ);
      this.root.add(dadoBase);

      const dadoBrass = new THREE.Mesh(dadoGeo, brassMat);
      dadoBrass.position.set(side * 5.5, 0.94, centerZ);
      this.root.add(dadoBrass);

      const cornice = new THREE.Mesh(corniceGeo, brassMat);
      cornice.position.set(side * 5.45, 6.28, centerZ);
      this.root.add(cornice);
    }

    const pilasterGeo = this.track(createBeveledBeamGeometry(0.42, 6.4, 0.48, 0.025));
    const pilasterTrimGeo = this.track(new THREE.CylinderGeometry(0.024, 0.024, 6.3, 12));
    for (let z = -5.2; z >= -90; z -= 10.6) {
      for (const side of [-1, 1]) {
        const pilaster = new THREE.Mesh(pilasterGeo, deepPlasterMat);
        pilaster.position.set(side * 5.46, 3.2, z);
        pilaster.receiveShadow = true;
        this.root.add(pilaster);

        const trim = new THREE.Mesh(pilasterTrimGeo, brassMat);
        trim.position.set(side * 5.23, 3.18, z);
        this.root.add(trim);
      }
    }

    const corridorArchGeo = this.createArchGeometry(6.45, 7.6, 3.65, 3.55, 5.85, 0.54, false);
    const pointedArchGeo = this.createArchGeometry(6.45, 7.6, 3.65, 3.55, 6.05, 0.54, true);
    const archRibGeo = this.track(new THREE.TorusGeometry(3.64, 0.042, 12, 48, Math.PI));
    const pierShaftGeo = this.track(new THREE.CylinderGeometry(0.048, 0.056, 3.55, 16));

    for (let z = 0; z >= -91; z -= 6.5) {
      const usePointed = z <= -50 && z >= -72;
      const arch = new THREE.Mesh(usePointed ? pointedArchGeo : corridorArchGeo, plasterMat);
      arch.position.set(0, 0, z);
      arch.castShadow = true;
      arch.receiveShadow = true;
      this.root.add(arch);

      if (!usePointed) {
        const rib = new THREE.Mesh(archRibGeo, brassMat);
        rib.position.set(0, 3.55, z + 0.28);
        this.root.add(rib);
      }

      for (const px of [-3.64, 3.64]) {
        const pier = new THREE.Mesh(pierShaftGeo, brassMat);
        pier.position.set(px, 1.775, z + 0.28);
        this.root.add(pier);
      }
    }
  }

  private buildFloatingDiyas(): void {
    const bowlMat = this.materials.createTerracottaMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const flameMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xffd788,
      })
    );

    const padMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e4c3a,
        roughness: 0.42,
        metalness: 0.04,
        clearcoat: 0.35,
      })
    );
    const outerPetalMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf4a4b4,
        emissive: new THREE.Color(0x3a1420),
        emissiveIntensity: 0.25,
        roughness: 0.45,
        side: THREE.DoubleSide,
      })
    );
    const innerPetalMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xfcf2eb,
        emissive: new THREE.Color(0x4a3520),
        emissiveIntensity: 0.2,
        roughness: 0.36,
        side: THREE.DoubleSide,
      })
    );
    const stamenMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf5c86b,
        emissive: new THREE.Color(0x885c18),
        emissiveIntensity: 0.35,
        roughness: 0.4,
      })
    );

    const padShape = new THREE.Shape();
    padShape.absarc(0, 0, 0.34, 0.16, Math.PI * 2 - 0.16, false);
    padShape.lineTo(0, 0);
    padShape.closePath();
    const padGeo = this.track(new THREE.ShapeGeometry(padShape, 24));

    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.068, 0.09, 0, 0.21);
    petalShape.quadraticCurveTo(-0.068, 0.09, 0, 0);
    const petalGeo = this.track(new THREE.ShapeGeometry(petalShape, 12));
    const stamenGeo = this.track(new THREE.SphereGeometry(0.036, 12, 8));

    const buildCorridorLotus = (scale: number): THREE.Group => {
      const lotus = new THREE.Group();
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = Math.random() * Math.PI * 2;
      pad.position.y = 0.004;
      lotus.add(pad);

      for (let p = 0; p < 8; p++) {
        const angle = (p / 8) * Math.PI * 2;
        const petal = new THREE.Mesh(petalGeo, outerPetalMat);
        petal.position.set(Math.cos(angle) * 0.028, 0.015, Math.sin(angle) * 0.028);
        petal.rotation.y = -angle + Math.PI * 0.5;
        petal.rotation.x = Math.PI * 0.34;
        lotus.add(petal);
      }

      for (let p = 0; p < 6; p++) {
        const angle = (p / 6) * Math.PI * 2 + 0.26;
        const petal = new THREE.Mesh(petalGeo, innerPetalMat);
        petal.scale.set(0.76, 0.8, 0.76);
        petal.position.set(Math.cos(angle) * 0.018, 0.024, Math.sin(angle) * 0.018);
        petal.rotation.y = -angle + Math.PI * 0.5;
        petal.rotation.x = Math.PI * 0.22;
        lotus.add(petal);
      }

      const stamen = new THREE.Mesh(stamenGeo, stamenMat);
      stamen.position.y = 0.044;
      lotus.add(stamen);
      lotus.scale.setScalar(scale);
      return lotus;
    };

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
      const ax = side + Math.sin(i * 1.9) * 0.16;
      group.position.set(ax, 0.046, zPos);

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
      this.floatingItems.push({
        group,
        anchorX: ax,
        anchorZ: zPos,
        offsetX: 0,
        offsetZ: 0,
        vx: 0,
        vz: 0,
        baseY: 0.046,
        phase: i * 1.15,
        canDrift: false,
      });

      const lotusX = -side * 0.72 + Math.cos(i * 1.4) * 0.28;
      const lotusZ = zPos - 2.6;
      const lotus = buildCorridorLotus(0.95 + (i % 3) * 0.18);
      lotus.position.set(lotusX, 0.046, lotusZ);
      this.root.add(lotus);
      this.floatingItems.push({
        group: lotus,
        anchorX: lotusX,
        anchorZ: lotusZ,
        offsetX: 0,
        offsetZ: 0,
        vx: 0,
        vz: 0,
        baseY: 0.046,
        phase: i * 1.45 + 0.7,
        canDrift: true,
      });

      for (let pIdx = 0; pIdx < 2; pIdx++) {
        const petalGroup = new THREE.Group();
        const petalMesh = new THREE.Mesh(
          petalGeo,
          pIdx % 2 === 0 ? outerPetalMat : innerPetalMat
        );
        petalMesh.rotation.x = -Math.PI / 2;
        petalMesh.rotation.z = i * 1.3 + pIdx * 2.1;
        petalMesh.scale.setScalar(0.82);
        petalGroup.add(petalMesh);
        const px = Math.sin(i * 2.4 + pIdx * 3.1) * 1.32;
        const pz = zPos - 1.2 - pIdx * 2.5;
        petalGroup.position.set(px, 0.044, pz);
        this.root.add(petalGroup);
        this.floatingItems.push({
          group: petalGroup,
          anchorX: px,
          anchorZ: pz,
          offsetX: 0,
          offsetZ: 0,
          vx: 0,
          vz: 0,
          baseY: 0.044,
          phase: i * 0.9 + pIdx * 1.7,
          canDrift: true,
        });
      }
    }

    for (const lz of [-18, -36, -54, -72, -90]) {
      const wash = new THREE.PointLight(0xffcb82, 4.4, 22, 1.45);
      wash.position.set(0, 4.4, lz);
      this.root.add(wash);
    }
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
      const isSanctuaryThreshold = zPos === -95;
      const material = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.surfaceVert,
          fragmentShader: SHADERS.eraPortalFrag,
          uniforms: {
            uTime: { value: 0 },
            uProximity: { value: isSanctuaryThreshold ? 0.42 : 0.2 },
            uColorA: { value: new THREE.Color(isSanctuaryThreshold ? 0x0c2146 : 0x0d182c) },
            uColorB: { value: new THREE.Color(isSanctuaryThreshold ? 0x1e3866 : 0x182b4a) },
            uAccentColor: { value: new THREE.Color(isSanctuaryThreshold ? 0xffd58a : 0xffca7a) },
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

  private createTitlePlaqueTexture(year: string, title: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#09101c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(218, 178, 108, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#d4aa6a';
      ctx.font = '500 26px "Space Mono", monospace';
      ctx.fillText(year.toUpperCase(), canvas.width * 0.5, 56);

      ctx.fillStyle = '#f4efe6';
      ctx.font = '400 38px "Cormorant Garamond", Georgia, serif';
      const clippedTitle = title.length > 32 ? `${title.slice(0, 31)}…` : title;
      ctx.fillText(clippedTitle, canvas.width * 0.5, 114);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return this.track(tex);
  }

  private createLightWashTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 30, 8, 128, 130, 175);
      grad.addColorStop(0, 'rgba(255, 224, 168, 0.36)');
      grad.addColorStop(0.5, 'rgba(255, 210, 140, 0.12)');
      grad.addColorStop(1, 'rgba(255, 200, 120, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return this.track(tex);
  }

  private buildCorridorFramedGallery(): void {
    const teakMat = this.materials.createTeakWoodMaterial(0x523724);
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const matBoardMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0x0b111b,
        roughness: 0.85,
        metalness: 0.04,
      })
    );
    const lampBulbMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffe8be }));
    const lightWashTex = this.createLightWashTexture();
    const lightWashMat = this.track(
      new THREE.MeshBasicMaterial({
        map: lightWashTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    const outerMoldingGeo = this.track(
      createOrnateFrameMoldingGeometry(2.96, 2.26, 2.58, 1.88, 0.09)
    );
    const innerBrassGeo = this.track(
      createOrnateFrameMoldingGeometry(2.62, 1.92, 2.36, 1.66, 0.045)
    );
    const backingGeo = this.track(createBeveledBeamGeometry(2.74, 2.04, 0.03, 0.01));
    const artPlaneGeo = this.track(new THREE.PlaneGeometry(2.36, 1.66));
    const washPlaneGeo = this.track(new THREE.PlaneGeometry(2.75, 2.35));
    const plaqueBackingGeo = this.track(createBeveledBeamGeometry(1.92, 0.38, 0.03, 0.008));
    const plaqueFaceGeo = this.track(new THREE.PlaneGeometry(1.86, 0.34));

    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 1.12, 0.02),
      new THREE.Vector3(0, 1.36, 0.16),
      new THREE.Vector3(0, 1.34, 0.42),
    ]);
    const armGeo = this.track(new THREE.TubeGeometry(armCurve, 14, 0.015, 8, false));
    const hoodGeo = this.track(new THREE.CylinderGeometry(0.038, 0.048, 1.05, 16));
    const bulbGeo = this.track(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 10));
    const hitGeo = this.track(createBeveledBeamGeometry(2.98, 2.3, 0.32, 0.02));
    const hitMat = this.track(new THREE.MeshBasicMaterial({ visible: false }));

    const corridorWorks = ARCHIVE_WORKS.slice(0, 16);
    corridorWorks.forEach((work, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const bay = Math.floor(index / 2);
      const zPos = -10.5 - bay * 10.6;

      const artTex = new ArtworkTexture(work);

      const frameGroup = new THREE.Group();
      frameGroup.position.set(side * 4.82, 2.38, zPos);
      frameGroup.rotation.y = side < 0 ? Math.PI / 2 - 0.24 : -Math.PI / 2 + 0.24;

      const outerFrame = new THREE.Mesh(outerMoldingGeo, teakMat);
      outerFrame.castShadow = true;
      outerFrame.receiveShadow = true;
      frameGroup.add(outerFrame);

      const brassFillet = new THREE.Mesh(innerBrassGeo, brassMat);
      brassFillet.position.z = 0.045;
      frameGroup.add(brassFillet);

      const matBoard = new THREE.Mesh(backingGeo, matBoardMat);
      matBoard.position.z = 0.036;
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
      artMesh.position.z = 0.066;
      frameGroup.add(artMesh);

      const washMesh = new THREE.Mesh(washPlaneGeo, lightWashMat);
      washMesh.position.set(0, 0.12, 0.085);
      frameGroup.add(washMesh);

      const sconceArm = new THREE.Mesh(armGeo, brassMat);
      frameGroup.add(sconceArm);

      const hood = new THREE.Mesh(hoodGeo, brassMat);
      hood.rotation.z = Math.PI / 2;
      hood.position.set(0, 1.34, 0.42);
      frameGroup.add(hood);

      const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
      bulb.rotation.z = Math.PI / 2;
      bulb.position.set(0, 1.3, 0.41);
      frameGroup.add(bulb);

      const plaqueBacking = new THREE.Mesh(plaqueBackingGeo, brassMat);
      plaqueBacking.position.set(0, -1.42, 0.03);
      frameGroup.add(plaqueBacking);

      const plaqueTex = this.createTitlePlaqueTexture(work.year, work.title);
      const plaqueFaceMat = this.track(
        new THREE.MeshBasicMaterial({
          map: plaqueTex,
        })
      );
      const plaqueFace = new THREE.Mesh(plaqueFaceGeo, plaqueFaceMat);
      plaqueFace.position.set(0, -1.42, 0.048);
      frameGroup.add(plaqueFace);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.z = 0.12;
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
