import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { SHADERS } from '../shaders';
import { createWaterShaderDefinition } from './Chambers';
import type { ProceduralMaterials } from './ProceduralMaterials';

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
  anchorX: number;
  baseY: number;
  anchorZ: number;
  offsetX: number;
  offsetZ: number;
  vx: number;
  vz: number;
  phase: number;
  canDrift: boolean;
}

export class SacredWaters {
  public readonly root = new THREE.Group();
  public readonly waterMesh: Reflector;

  private readonly materials: ProceduralMaterials;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly ripplesRef: THREE.Vector4[];
  private readonly floatingItems: FloatingLotus[] = [];
  private readonly duskRayMaterials: THREE.ShaderMaterial[] = [];
  private readonly waterfallMaterial: THREE.ShaderMaterial;
  private readonly mistMaterial: THREE.ShaderMaterial;
  private waterCursor: THREE.Vector3 | null = null;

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
    const texSize = maxDpr >= 1.5 ? 1024 : 768;
    const reflector = new Reflector(pondGeo, {
      color: 0x0a111f,
      textureWidth: texSize,
      textureHeight: texSize,
      clipBias: 0.003,
      multisample: 2,
      shader: createWaterShaderDefinition(sharedRipples),
    });
    const origBeforeRender = reflector.onBeforeRender;
    reflector.onBeforeRender = (renderer, scn, cam, geo, mat, grp) => {
      if (cam.position.z > -76 || cam.position.z < -158) {
        return;
      }
      origBeforeRender.call(reflector, renderer, scn, cam, geo, mat, grp);
    };
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(0, 0.04, -117);
    reflector.name = 'stepwell-lotus-pond';
    this.track(reflector);

    const reflectorMat = reflector.material as THREE.ShaderMaterial;
    reflectorMat.transparent = true;
    const uniformKeys = [
      'uTime',
      'uRipples',
      'uDeepColor',
      'uCausticColor',
      'uEdgeColor',
      'uPlungePoint',
    ] as const;
    for (const key of uniformKeys) {
      if (sharedWaterMaterial.uniforms[key]) {
        reflectorMat.uniforms[key] = sharedWaterMaterial.uniforms[key]!;
      }
    }

    this.waterMesh = reflector;
    sharedWaterGroup.add(this.waterMesh);

    this.waterfallMaterial = this.buildWaterfallCurtain();
    this.mistMaterial = this.buildWaterfallMist(maxDpr);

    this.buildLotusesAndDiyas();
    this.buildTwilightCanopyAndRays();
    this.buildCosmosTerraceAndAscent();

    scene.add(this.root);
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

  public update(delta: number, elapsed: number, scrollVelocity: number): void {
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

    for (const mat of this.duskRayMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    const dt = Math.min(Math.max(delta, 0.001), 0.05);
    const drag = Math.exp(-3.2 * dt);

    for (const item of this.floatingItems) {
      if (item.canDrift) {
        const wx = item.anchorX + item.offsetX;
        const wz = item.anchorZ + item.offsetZ;

        if (this.waterCursor) {
          const cdx = wx - this.waterCursor.x;
          const cdz = wz - this.waterCursor.z;
          const cDist = Math.hypot(cdx, cdz);
          if (cDist < 4.0 && cDist > 0.02) {
            const push = (1 - cDist / 4.0) * 4.5;
            item.vx += (cdx / cDist) * push * dt;
            item.vz += (cdz / cDist) * push * dt;
          }
        }

        item.vx -= item.offsetX * 0.55 * dt;
        item.vz -= item.offsetZ * 0.55 * dt;
        item.vx *= drag;
        item.vz *= drag;
        item.offsetX += item.vx * dt;
        item.offsetZ += item.vz * dt;
      }

      const curX = item.anchorX + item.offsetX;
      const curZ = item.anchorZ + item.offsetZ;
      const bob = Math.sin(elapsed * 1.15 + item.phase) * 0.014;
      let rippleLift = 0;
      let tiltX = Math.sin(elapsed * 0.8 + item.phase) * 0.03;
      let tiltZ = Math.cos(elapsed * 0.7 + item.phase) * 0.03;

      for (const rp of this.ripplesRef) {
        if (rp.w <= 0.001) continue;
        const age = elapsed - rp.z;
        if (age < 0 || age > 4.2) continue;
        const dx = curX - rp.x;
        const dz = curZ - rp.y;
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

      item.group.position.x = curX;
      item.group.position.z = curZ;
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
    this.duskRayMaterials.length = 0;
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
    const sandstoneMat = this.materials.createSandstoneMaterial(0xc6a277);
    const darkBasaltMat = this.materials.createWetBasaltMaterial(0x3b465c);
    const terracottaMat = this.materials.createTerracottaMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);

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
      const finial = new THREE.Mesh(
        this.track(new THREE.CylinderGeometry(0.015, 0.08, 0.42, 16)),
        brassMat
      );
      finial.position.y = 4.18;
      pGroup.add(finial);
      this.root.add(pGroup);
    }

    const lantern = new THREE.PointLight(0xffc67d, 5.4, 30, 1.35);
    lantern.position.set(0, 6.4, -116);
    this.root.add(lantern);

    const twilightFill = new THREE.PointLight(0x4b74b8, 4.2, 34, 1.4);
    twilightFill.position.set(0, 11.5, -120);
    this.root.add(twilightFill);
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
          uWaterColor: { value: new THREE.Color(0x164452) },
          uFoamColor: { value: new THREE.Color(0xf6f0e6) },
          uRimColor: { value: new THREE.Color(0xffcd85) },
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
      new THREE.MeshPhysicalMaterial({
        color: 0x1e523c,
        roughness: 0.44,
        metalness: 0.04,
        clearcoat: 0.3,
      })
    );
    const petalOuterMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf29da8,
        emissive: new THREE.Color(0x421624),
        emissiveIntensity: 0.28,
        roughness: 0.44,
        side: THREE.DoubleSide,
      })
    );
    const petalInnerMat = this.track(
      new THREE.MeshPhysicalMaterial({
        color: 0xfcf6f0,
        emissive: new THREE.Color(0x4e3522),
        emissiveIntensity: 0.22,
        roughness: 0.36,
        side: THREE.DoubleSide,
      })
    );
    const stamenMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xf6c96a,
        emissive: new THREE.Color(0x8e5c16),
        emissiveIntensity: 0.4,
        roughness: 0.38,
      })
    );
    const bowlMat = this.materials.createTerracottaMaterial();
    const brassMat = this.materials.createBrushedBrassMaterial(false);
    const flameMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffdc8e }));

    const padShape = new THREE.Shape();
    padShape.absarc(0, 0, 0.38, 0.2, Math.PI * 2 - 0.2, false);
    padShape.lineTo(0, 0);
    padShape.closePath();
    const padGeo = this.track(new THREE.ShapeGeometry(padShape, 24));

    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.088, 0.095, 0, 0.25);
    petalShape.quadraticCurveTo(-0.088, 0.095, 0, 0);
    const petalGeo = this.track(new THREE.ShapeGeometry(petalShape, 12));
    const stamenGeo = this.track(new THREE.SphereGeometry(0.042, 12, 8));

    const bowlGeo = this.track(new THREE.CylinderGeometry(0.125, 0.078, 0.052, 18));
    const rimGeo = this.track(new THREE.TorusGeometry(0.12, 0.008, 8, 22));
    const flameGeo = this.track(new THREE.OctahedronGeometry(0.032, 0));

    const positions: Array<[number, number, boolean]> = [
      [-4.2, -104, true],
      [-2.4, -107, false],
      [3.1, -105, true],
      [4.8, -110, false],
      [-5.6, -113, true],
      [2.1, -116, true],
      [-3.4, -119, false],
      [5.4, -122, true],
      [-6.0, -125, false],
      [-2.0, -128, true],
      [1.8, -129, false],
      [5.1, -115, false],
      [-4.6, -131, true],
      [0.4, -112, false],
      [-0.8, -121, false],
      [3.6, -126, false],
      [-3.1, -101, false],
      [1.4, -102, true],
    ];

    positions.forEach(([x, z, isDiya], idx) => {
      const group = new THREE.Group();
      group.position.set(x, 0.056, z);

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = idx * 0.9;
      group.add(pad);

      if (isDiya) {
        const bowl = new THREE.Mesh(bowlGeo, bowlMat);
        bowl.position.y = 0.026;
        group.add(bowl);

        const rim = new THREE.Mesh(rimGeo, brassMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.05;
        group.add(rim);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.scale.set(0.7, 1.6, 0.7);
        flame.position.y = 0.07;
        group.add(flame);
      } else {
        for (let p = 0; p < 8; p++) {
          const angle = (p / 8) * Math.PI * 2;
          const petal = new THREE.Mesh(petalGeo, petalOuterMat);
          petal.position.set(Math.cos(angle) * 0.036, 0.02, Math.sin(angle) * 0.036);
          petal.rotation.y = -angle + Math.PI * 0.5;
          petal.rotation.x = Math.PI * 0.34;
          group.add(petal);
        }
        for (let p = 0; p < 6; p++) {
          const angle = (p / 6) * Math.PI * 2 + 0.28;
          const inner = new THREE.Mesh(petalGeo, petalInnerMat);
          inner.scale.set(0.74, 0.82, 0.74);
          inner.position.set(Math.cos(angle) * 0.022, 0.032, Math.sin(angle) * 0.022);
          inner.rotation.y = -angle + Math.PI * 0.5;
          inner.rotation.x = Math.PI * 0.2;
          group.add(inner);
        }
        const stamen = new THREE.Mesh(stamenGeo, stamenMat);
        stamen.position.y = 0.056;
        group.add(stamen);
      }

      this.root.add(group);
      this.floatingItems.push({
        group,
        anchorX: x,
        baseY: 0.056,
        anchorZ: z,
        offsetX: 0,
        offsetZ: 0,
        vx: 0,
        vz: 0,
        phase: idx * 1.15,
        canDrift: !isDiya,
      });

      if (!isDiya) {
        const petalHolder = new THREE.Group();
        const petal = new THREE.Mesh(
          petalGeo,
          idx % 2 === 0 ? petalOuterMat : petalInnerMat
        );
        petal.rotation.x = -Math.PI / 2;
        petal.rotation.z = idx * 1.7;
        petal.scale.setScalar(0.85);
        petalHolder.add(petal);
        const px = x + Math.sin(idx * 2.1) * 0.9;
        const pz = z + Math.cos(idx * 1.8) * 0.9;
        petalHolder.position.set(px, 0.05, pz);
        this.root.add(petalHolder);
        this.floatingItems.push({
          group: petalHolder,
          anchorX: px,
          baseY: 0.05,
          anchorZ: pz,
          offsetX: 0,
          offsetZ: 0,
          vx: 0,
          vz: 0,
          phase: idx * 1.9 + 0.5,
          canDrift: true,
        });
      }
    });
  }

  private buildTwilightCanopyAndRays(): void {
    const canopyGeo = this.track(
      new THREE.SphereGeometry(42, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52)
    );
    const canopyMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.skyVert,
        fragmentShader: SHADERS.skyFrag,
        uniforms: {
          uZenithColor: { value: new THREE.Color(0x0d1e42) },
          uHorizonColor: { value: new THREE.Color(0x4b3d64) },
          uSunColor: { value: new THREE.Color(0xe6a664) },
          uSunDir: { value: new THREE.Vector3(-0.24, 0.34, -0.91) },
        },
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(0, -1.5, -118);
    this.root.add(canopy);

    const rayGeo = this.track(new THREE.PlaneGeometry(4.6, 15.0, 1, 1));
    const rayConfigs: Array<{ x: number; y: number; z: number; rz: number; ry: number; intensity: number }> = [
      { x: -2.2, y: 6.4, z: -108, rz: 0.38, ry: 0.24, intensity: 0.24 },
      { x: 1.8, y: 6.8, z: -118, rz: 0.34, ry: -0.18, intensity: 0.28 },
      { x: -1.4, y: 6.6, z: -129, rz: 0.3, ry: 0.14, intensity: 0.26 },
    ];

    rayConfigs.forEach((cfg, idx) => {
      const mat = this.track(
        new THREE.ShaderMaterial({
          vertexShader: SHADERS.sunbeamVert,
          fragmentShader: SHADERS.sunbeamFrag,
          uniforms: {
            uTime: { value: 0 },
            uBeamColor: { value: new THREE.Color(0xffcd85) },
            uIntensity: { value: cfg.intensity },
            uSeed: { value: idx * 3.1 + 1.4 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      this.duskRayMaterials.push(mat);

      const rayMesh = new THREE.Mesh(rayGeo, mat);
      rayMesh.position.set(cfg.x, cfg.y, cfg.z);
      rayMesh.rotation.z = cfg.rz;
      rayMesh.rotation.y = cfg.ry;
      this.root.add(rayMesh);
    });
  }

  private buildCosmosTerraceAndAscent(): void {
    const sandstoneMat = this.materials.createSandstoneMaterial(0xb4a48d);
    const darkBasaltMat = this.materials.createWetBasaltMaterial(0x6d6861);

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
