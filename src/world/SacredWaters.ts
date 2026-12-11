import * as THREE from 'three';
import { SHADERS } from '../shaders';
import type { ProceduralMaterials } from './ProceduralMaterials';
import { createFoliageSilhouetteTexture } from './ProceduralTextures';

function createBeveledBeamGeometry(
  width: number,
  height: number,
  depth: number,
  bevel = 0.03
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

interface FloatingLotus {
  group: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
}

export class SacredWaters {
  public readonly root = new THREE.Group();
  public readonly waterMesh: THREE.Mesh;

  private readonly materials: ProceduralMaterials;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly ripplesRef: THREE.Vector4[];
  private readonly floatingItems: FloatingLotus[] = [];
  private readonly foliageMaterials: THREE.ShaderMaterial[] = [];
  private readonly waterfallMaterial: THREE.ShaderMaterial;
  private readonly mistMaterial: THREE.ShaderMaterial;

  constructor(
    scene: THREE.Scene,
    materials: ProceduralMaterials,
    sharedWaterGroup: THREE.Group,
    sharedWaterMaterial: THREE.ShaderMaterial,
    sharedRipples: THREE.Vector4[],
    maxDpr = 2
  ) {
    this.root.name = 'sacred-stepwell-baoli';
    this.materials = materials;
    this.ripplesRef = sharedRipples;

    this.buildStepwellBasin();
    this.buildWaterfallWeir();

    const pondGeo = this.track(new THREE.PlaneGeometry(22, 42, 88, 120));
    this.waterMesh = new THREE.Mesh(pondGeo, sharedWaterMaterial);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, 0.04, -117);
    this.waterMesh.name = 'stepwell-lotus-pond';
    sharedWaterGroup.add(this.waterMesh);

    this.waterfallMaterial = this.buildWaterfallCurtain();
    this.mistMaterial = this.buildWaterfallMist(maxDpr);

    this.buildLotusesAndDiyas();
    this.buildDuskFoliage();
    this.buildCosmosTerraceAndAscent();

    scene.add(this.root);
  }

  public update(elapsed: number, scrollVelocity: number): void {
    if (this.waterfallMaterial.uniforms['uTime']) {
      this.waterfallMaterial.uniforms['uTime'].value = elapsed;
    }
    if (this.waterfallMaterial.uniforms['uScrollVelocity']) {
      this.waterfallMaterial.uniforms['uScrollVelocity'].value = scrollVelocity;
    }
    if (this.mistMaterial.uniforms['uTime']) {
      this.mistMaterial.uniforms['uTime'].value = elapsed;
    }
    if (this.mistMaterial.uniforms['uScrollVelocity']) {
      this.mistMaterial.uniforms['uScrollVelocity'].value = scrollVelocity;
    }

    for (const mat of this.foliageMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const item of this.floatingItems) {
      const bob = Math.sin(elapsed * 1.15 + item.phase) * 0.014;
      let rippleLift = 0;
      let tiltX = Math.sin(elapsed * 0.8 + item.phase) * 0.03;
      let tiltZ = Math.cos(elapsed * 0.7 + item.phase) * 0.03;

      for (const rp of this.ripplesRef) {
        if (rp.w <= 0.001) continue;
        const age = elapsed - rp.z;
        if (age < 0 || age > 4.2) continue;
        const dx = item.baseX - rp.x;
        const dz = item.baseZ - rp.y;
        const dist = Math.hypot(dx, dz);
        const radius = age * 3.1;
        const env = Math.exp(-Math.pow(dist - radius, 2) * 2.4) * Math.exp(-age * 0.85);
        const wave = Math.sin((dist - radius) * 9.5) * env * rp.w;
        rippleLift += wave * 0.9;
        if (dist > 0.05) {
          tiltX += (dz / dist) * env * 0.35;
          tiltZ -= (dx / dist) * env * 0.35;
        }
      }

      item.group.position.y = item.baseY + bob + rippleLift;
      item.group.rotation.x = tiltX;
      item.group.rotation.z = tiltZ;
    }
  }

  public dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
    this.floatingItems.length = 0;
    this.foliageMaterials.length = 0;
    this.root.clear();
  }

  private track<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private createArchGeometry(
    outerHalfW: number,
    outerH: number,
    openingHalfW: number,
    springH: number,
    apexH: number,
    depth: number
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
    hole.quadraticCurveTo(-openingHalfW * 0.8, apexH - 0.3, 0, apexH);
    hole.quadraticCurveTo(openingHalfW * 0.8, apexH - 0.3, openingHalfW, springH);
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
        curveSegments: 28,
      })
    );
  }

  private buildStepwellBasin(): void {
    const sandstoneMat = this.materials.createSandstoneMaterial(0x9b8264);
    const darkBasaltMat = this.materials.createWetBasaltMaterial(0x746d66);
    const terracottaMat = this.materials.createTerracottaMaterial();

    const subFloor = new THREE.Mesh(
      this.track(new THREE.PlaneGeometry(34, 52)),
      darkBasaltMat
    );
    subFloor.rotation.x = -Math.PI / 2;
    subFloor.position.set(0, -0.05, -118);
    subFloor.receiveShadow = true;
    this.root.add(subFloor);

    for (let tier = 0; tier < 4; tier++) {
      const xHalf = 10.6 + tier * 1.45;
      const stepY = tier * 0.42;
      const wallThick = 1.25;
      const wallH = 0.5 + tier * 0.32;

      const sideGeo = this.track(
        createBeveledBeamGeometry(wallThick, wallH, 42 + tier * 2.2, 0.03)
      );
      for (const xSign of [-1, 1]) {
        const wall = new THREE.Mesh(sideGeo, tier % 2 === 0 ? sandstoneMat : darkBasaltMat);
        wall.position.set(xSign * (xHalf + wallThick * 0.5), stepY + wallH * 0.5 - 0.1, -117);
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.root.add(wall);
      }

      const throatWingGeo = this.track(createBeveledBeamGeometry(xHalf - 2.0, wallH, wallThick, 0.03));
      for (const xSign of [-1, 1]) {
        const wing = new THREE.Mesh(throatWingGeo, tier % 2 === 0 ? darkBasaltMat : sandstoneMat);
        wing.position.set(
          xSign * (2.25 + (xHalf - 2.0) * 0.5),
          stepY + wallH * 0.5 - 0.1,
          -96 - tier * 0.8
        );
        wing.castShadow = true;
        wing.receiveShadow = true;
        this.root.add(wing);
      }
    }

    const sidePavilionGeo = this.createArchGeometry(2.8, 4.8, 1.75, 2.5, 4.1, 0.52);
    for (const side of [-1, 1]) {
      for (const pz of [-104, -114, -124]) {
        const arch = new THREE.Mesh(sidePavilionGeo, sandstoneMat);
        arch.position.set(side * 11.4, 1.1, pz);
        arch.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        arch.castShadow = true;
        arch.receiveShadow = true;
        this.root.add(arch);
      }
    }

    const chhatriPillarGeo = this.track(new THREE.CylinderGeometry(0.24, 0.3, 2.8, 8));
    const domeProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.85, 0),
      new THREE.Vector2(0.8, 0.35),
      new THREE.Vector2(0.54, 0.72),
      new THREE.Vector2(0.14, 0.96),
      new THREE.Vector2(0.04, 1.15),
      new THREE.Vector2(0.001, 1.3),
    ];
    const chhatriDomeGeo = this.track(new THREE.LatheGeometry(domeProfile, 32));

    for (const [cx, cz] of [
      [-9.8, -100],
      [9.8, -100],
      [-9.8, -133],
    ] as Array<[number, number]>) {
      const pGroup = new THREE.Group();
      pGroup.position.set(cx, 0.85, cz);
      const col = new THREE.Mesh(chhatriPillarGeo, terracottaMat);
      col.position.y = 1.4;
      col.castShadow = true;
      pGroup.add(col);
      const dome = new THREE.Mesh(chhatriDomeGeo, sandstoneMat);
      dome.position.y = 2.8;
      dome.castShadow = true;
      pGroup.add(dome);
      this.root.add(pGroup);
    }

    const lantern = new THREE.PointLight(0xffb86b, 4.5, 28, 1.4);
    lantern.position.set(0, 5.2, -118);
    this.root.add(lantern);
  }

  private buildWaterfallWeir(): void {
    const sandstoneMat = this.materials.createSandstoneMaterial(0x8c7356);
    const basaltMat = this.materials.createWetBasaltMaterial(0x524c46);

    const weirWall = new THREE.Mesh(
      this.track(createBeveledBeamGeometry(7.2, 9.6, 1.6, 0.04)),
      basaltMat
    );
    weirWall.position.set(-1.4, 4.7, -138.8);
    weirWall.castShadow = true;
    weirWall.receiveShadow = true;
    this.root.add(weirWall);

    for (let s = 0; s < 3; s++) {
      const ledge = new THREE.Mesh(
        this.track(createBeveledBeamGeometry(5.6 + s * 0.45, 0.42, 0.9, 0.03)),
        sandstoneMat
      );
      ledge.position.set(-1.4, 8.8 - s * 2.6, -137.7 + s * 0.22);
      ledge.castShadow = true;
      ledge.receiveShadow = true;
      this.root.add(ledge);
    }

    const weirArch = new THREE.Mesh(
      this.createArchGeometry(4.4, 9.8, 2.75, 5.6, 8.6, 0.72),
      sandstoneMat
    );
    weirArch.position.set(-1.4, 0.05, -137.9);
    weirArch.castShadow = true;
    weirArch.receiveShadow = true;
    this.root.add(weirArch);

    const waterSpotTarget = new THREE.Object3D();
    waterSpotTarget.position.set(-1.4, 1.2, -135.4);
    this.root.add(waterSpotTarget);

    const waterSpot = new THREE.SpotLight(0xffcf94, 18, 22, Math.PI * 0.28, 0.78, 1.3);
    waterSpot.position.set(2.5, 8.5, -128);
    waterSpot.target = waterSpotTarget;
    this.root.add(waterSpot);
  }

  private buildWaterfallCurtain(): THREE.ShaderMaterial {
    const geo = this.track(new THREE.PlaneGeometry(5.1, 8.9, 36, 48));
    const mat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.waterfallVert,
        fragmentShader: SHADERS.waterfallFrag,
        uniforms: {
          uTime: { value: 0 },
          uScrollVelocity: { value: 0 },
          uWaterColor: { value: new THREE.Color(0x28434a) },
          uFoamColor: { value: new THREE.Color(0xefe8da) },
          uRimColor: { value: new THREE.Color(0xffcfa0) },
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(-1.4, 4.45, -137.1);
    mesh.name = 'stepwell-waterfall';
    this.root.add(mesh);

    return mat;
  }

  private buildWaterfallMist(maxDpr: number): THREE.ShaderMaterial {
    const count = 140;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = -1.4 + (Math.random() - 0.5) * 5.2;
      positions[i * 3 + 1] = 0.2 + Math.random() * 1.1;
      positions[i * 3 + 2] = -135.4 + (Math.random() - 0.5) * 2.8;

      scales[i] = 0.8 + Math.random() * 1.4;
      phases[i] = Math.random();
      speeds[i] = 0.4 + Math.random() * 0.5;
    }

    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const mat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.mistParticlesVert,
        fragmentShader: SHADERS.mistParticlesFrag,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, maxDpr) },
          uScrollVelocity: { value: 0 },
          uMistColor: { value: new THREE.Color(0xe6dfd3) },
        },
        transparent: true,
        depthWrite: false,
      })
    );

    const mistPoints = new THREE.Points(geo, mat);
    mistPoints.name = 'waterfall-mist';
    this.root.add(mistPoints);

    return mat;
  }

  private buildLotusesAndDiyas(): void {
    const padMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x263523,
        roughness: 0.72,
        metalness: 0.05,
      })
    );
    const petalOuterMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xdca596,
        roughness: 0.62,
        metalness: 0.04,
      })
    );
    const petalInnerMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf4e3d6,
        roughness: 0.55,
        metalness: 0.04,
      })
    );
    const bowlMat = this.materials.createTerracottaMaterial();
    const flameMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffd584 }));

    const padShape = new THREE.Shape();
    padShape.absarc(0, 0, 0.34, 0.25, Math.PI * 2 - 0.25, false);
    padShape.lineTo(0, 0);
    padShape.closePath();
    const padGeo = this.track(new THREE.ShapeGeometry(padShape, 20));

    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.08, 0.08, 0, 0.22);
    petalShape.quadraticCurveTo(-0.08, 0.08, 0, 0);
    const petalGeo = this.track(new THREE.ShapeGeometry(petalShape, 8));

    const bowlGeo = this.track(new THREE.CylinderGeometry(0.12, 0.075, 0.05, 16));
    const flameGeo = this.track(new THREE.OctahedronGeometry(0.03, 0));

    const positions: Array<[number, number, boolean]> = [
      [-4.2, -104, true],
      [-2.4, -108, false],
      [3.1, -106, true],
      [4.8, -112, false],
      [-5.6, -115, true],
      [2.2, -118, true],
      [-3.5, -122, false],
      [5.4, -124, true],
      [-6.1, -127, false],
      [-2.1, -129, true],
      [1.8, -130, false],
      [5.2, -117, false],
      [-4.6, -132, true],
      [0.4, -114, false],
    ];

    positions.forEach(([x, z, isDiya], idx) => {
      const group = new THREE.Group();
      group.position.set(x, 0.055, z);

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = idx * 0.9;
      group.add(pad);

      if (isDiya) {
        const bowl = new THREE.Mesh(bowlGeo, bowlMat);
        bowl.position.y = 0.025;
        group.add(bowl);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.scale.set(0.7, 1.55, 0.7);
        flame.position.y = 0.065;
        group.add(flame);
      } else {
        for (let p = 0; p < 8; p++) {
          const angle = (p / 8) * Math.PI * 2;
          const petal = new THREE.Mesh(petalGeo, petalOuterMat);
          petal.rotation.x = -Math.PI / 2 + 0.42;
          petal.rotation.z = angle;
          petal.position.set(Math.sin(angle) * 0.04, 0.02, Math.cos(angle) * 0.04);
          group.add(petal);
        }
        for (let p = 0; p < 6; p++) {
          const angle = (p / 6) * Math.PI * 2 + 0.3;
          const inner = new THREE.Mesh(petalGeo, petalInnerMat);
          inner.scale.setScalar(0.72);
          inner.rotation.x = -Math.PI / 2 + 0.78;
          inner.rotation.z = angle;
          inner.position.set(Math.sin(angle) * 0.025, 0.032, Math.cos(angle) * 0.025);
          group.add(inner);
        }
      }

      this.root.add(group);
      this.floatingItems.push({
        group,
        baseX: x,
        baseY: 0.055,
        baseZ: z,
        phase: idx * 1.15,
      });
    });
  }

  private buildDuskFoliage(): void {
    const leftTex = this.track(createFoliageSilhouetteTexture('left', 512));
    const rightTex = this.track(createFoliageSilhouetteTexture('right', 512));
    const planeGeo = this.track(new THREE.PlaneGeometry(5.8, 4.8, 8, 12));

    const spots: Array<{ x: number; y: number; z: number; rotY: number; side: 'left' | 'right' }> = [
      { x: -6.2, y: 3.9, z: -102, rotY: 0.22, side: 'left' },
      { x: 6.2, y: 4.0, z: -106, rotY: -0.24, side: 'right' },
      { x: -5.8, y: 4.2, z: -128, rotY: 0.18, side: 'left' },
    ];

    spots.forEach((s, idx) => {
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.foliageVert,
          fragmentShader: SHADERS.foliageFrag,
          uniforms: {
            uTime: { value: 0 },
            uPhase: { value: idx * 1.5 },
            uSwayAmplitude: { value: 0.14 },
            uMap: { value: s.side === 'left' ? leftTex : rightTex },
            uSilhouetteColor: { value: new THREE.Color(0x141518) },
            uRimColor: { value: new THREE.Color(0xc88e60) },
            uOpacity: { value: 0.86 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      this.foliageMaterials.push(mat);

      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.rotY;
      this.root.add(mesh);
    });
  }

  private buildCosmosTerraceAndAscent(): void {
    const sandstoneMat = this.materials.createSandstoneMaterial(0xb4a48d);
    const darkBasaltMat = this.materials.createWetBasaltMaterial(0x6d6861);

    const cosmosPedestal = new THREE.Mesh(
      this.track(new THREE.CylinderGeometry(1.55, 1.85, 1.15, 8)),
      sandstoneMat
    );
    cosmosPedestal.position.set(3.9, 0.56, -134);
    cosmosPedestal.castShadow = true;
    cosmosPedestal.receiveShadow = true;
    this.root.add(cosmosPedestal);

    const stepCount = 9;
    const stepGeo = this.track(createBeveledBeamGeometry(5.6, 0.24, 1.35, 0.025));
    for (let i = 0; i < stepCount; i++) {
      const t = i / (stepCount - 1);
      const step = new THREE.Mesh(stepGeo, i % 2 === 0 ? sandstoneMat : darkBasaltMat);
      step.position.set(3.2, 0.15 + t * 1.68, -137.5 - i * 1.25);
      step.castShadow = true;
      step.receiveShadow = true;
      this.root.add(step);
    }

    const balusterProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.11, 0),
      new THREE.Vector2(0.08, 0.24),
      new THREE.Vector2(0.13, 0.52),
      new THREE.Vector2(0.075, 0.8),
      new THREE.Vector2(0.12, 0.96),
      new THREE.Vector2(0.001, 1.02),
    ];
    const balusterGeo = this.track(new THREE.LatheGeometry(balusterProfile, 24));
    for (let i = 0; i < 5; i++) {
      for (const sideX of [0.55, 5.85]) {
        const b = new THREE.Mesh(balusterGeo, sandstoneMat);
        b.position.set(sideX, 0.25 + (i / 4) * 1.68, -137.8 - i * 2.4);
        b.castShadow = true;
        this.root.add(b);
      }
    }
  }
}
