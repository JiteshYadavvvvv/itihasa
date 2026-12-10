import * as THREE from 'three';
import { SHADERS } from '../shaders';
import {
  createFoliageSilhouetteTexture,
  createStoneNormalTexture,
} from './ProceduralTextures';

interface FloatingLotus {
  group: THREE.Group;
  light: THREE.PointLight | null;
  baseX: number;
  baseY: number;
  baseZ: number;
  phase: number;
  isDiya: boolean;
}

export class SacredWaters {
  public readonly root = new THREE.Group();
  public readonly waterMesh: THREE.Mesh;
  public readonly waterMaterial: THREE.ShaderMaterial;

  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly raycaster = new THREE.Raycaster();
  private readonly plasterBump: THREE.Texture;
  private readonly stoneNormal: THREE.CanvasTexture;
  private readonly ripples: THREE.Vector4[];
  private readonly floatingItems: FloatingLotus[] = [];
  private readonly foliageMaterials: THREE.ShaderMaterial[] = [];
  private readonly dustMaterial: THREE.ShaderMaterial;

  private rippleCursor = 0;
  private currentElapsed = 0;

  constructor(scene: THREE.Scene, maxDpr = 2) {
    this.root.name = 'sacred-waters-sanctuary';
    this.root.visible = false;

    const loader = new THREE.TextureLoader();
    this.plasterBump = this.track(loader.load('/textures/plaster_bump.png'));
    this.plasterBump.wrapS = THREE.RepeatWrapping;
    this.plasterBump.wrapT = THREE.RepeatWrapping;
    this.plasterBump.repeat.set(4, 4);

    this.stoneNormal = this.track(createStoneNormalTexture(512));
    this.ripples = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -100, 0));

    this.buildTwilightSky();
    this.buildStepwellKund();

    const waterGeo = this.track(new THREE.PlaneGeometry(22, 22, 96, 96));
    this.waterMaterial = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.waterVert,
        fragmentShader: SHADERS.waterFrag,
        uniforms: {
          uTime: { value: 0 },
          uRippleAmplitude: { value: 0.022 },
          uReflectionMatrix: { value: new THREE.Matrix4() },
          uReflectionMap: { value: null },
          uHasReflection: { value: 0 },
          uRipples: { value: this.ripples },
          uDeepColor: { value: new THREE.Color(0x10161c) },
          uCausticColor: { value: new THREE.Color(0xf0c27d) },
          uEdgeColor: { value: new THREE.Color(0x6e5440) },
        },
        transparent: true,
      })
    );

    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMaterial);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.set(0, 0.04, 0);
    this.waterMesh.name = 'sacred-waters-pond';
    this.root.add(this.waterMesh);

    this.buildLotusesAndDiyas();
    this.buildDuskFoliage();
    this.dustMaterial = this.buildDuskMotes(maxDpr);

    scene.add(this.root);
  }

  public getWaterSurface(): {
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
    height: number;
  } {
    return {
      mesh: this.waterMesh,
      material: this.waterMaterial,
      height: 0.04,
    };
  }

  public raycastWater(
    ndc: THREE.Vector2,
    camera: THREE.Camera
  ): THREE.Vector3 | null {
    this.raycaster.setFromCamera(ndc, camera);
    const hits = this.raycaster.intersectObject(this.waterMesh, false);
    return hits[0]?.point ?? null;
  }

  public spawnRipple(worldX: number, worldZ: number, strength = 0.048): void {
    const slot = this.ripples[this.rippleCursor];
    if (slot) {
      slot.set(worldX, worldZ, this.currentElapsed, strength);
    }
    this.rippleCursor = (this.rippleCursor + 1) % this.ripples.length;
  }

  public update(elapsed: number): void {
    this.currentElapsed = elapsed;

    if (this.waterMaterial.uniforms['uTime']) {
      this.waterMaterial.uniforms['uTime'].value = elapsed;
    }
    if (this.dustMaterial.uniforms['uTime']) {
      this.dustMaterial.uniforms['uTime'].value = elapsed;
    }
    for (const mat of this.foliageMaterials) {
      if (mat.uniforms['uTime']) {
        mat.uniforms['uTime'].value = elapsed;
      }
    }

    for (const item of this.floatingItems) {
      const bob = Math.sin(elapsed * 1.15 + item.phase) * 0.015;
      let rippleLift = 0;
      let tiltX = Math.sin(elapsed * 0.8 + item.phase) * 0.03;
      let tiltZ = Math.cos(elapsed * 0.7 + item.phase) * 0.03;

      for (const rp of this.ripples) {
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

      if (item.light) {
        item.light.intensity = 1.85 + Math.sin(elapsed * 4.8 + item.phase) * 0.32;
      }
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

  private createStoneMaterial(color: number, roughness = 0.86): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness: 0.04,
        bumpMap: this.plasterBump,
        bumpScale: 0.022,
        normalMap: this.stoneNormal,
        normalScale: new THREE.Vector2(0.45, 0.45),
      })
    );
  }

  private buildTwilightSky(): void {
    const skyGeo = this.track(new THREE.SphereGeometry(140, 24, 16));
    const skyMat = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.skyVert,
        fragmentShader: SHADERS.skyFrag,
        uniforms: {
          uZenithColor: { value: new THREE.Color(0x161928) },
          uHorizonColor: { value: new THREE.Color(0x6d4a41) },
          uSunColor: { value: new THREE.Color(0xe6a168) },
          uSunDir: { value: new THREE.Vector3(0.22, 0.14, -0.95) },
        },
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.root.add(skyMesh);
  }

  private createPavilionArchGeometry(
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
        bevelSize: 0.025,
        bevelThickness: 0.025,
        bevelSegments: 2,
        curveSegments: 28,
      })
    );
  }

  private buildStepwellKund(): void {
    const stoneMat = this.createStoneMaterial(0x6a5a48, 0.88);
    const darkStoneMat = this.createStoneMaterial(0x4a3e32, 0.9);
    const terracottaMat = this.createStoneMaterial(0x8a482d, 0.84);

    for (let tier = 0; tier < 4; tier++) {
      const innerSpan = 20.5 + tier * 1.9;
      const stepY = tier * 0.36;
      const wallThick = 1.1;
      const h = 0.45 + tier * 0.28;

      const northSouthGeo = this.track(new THREE.BoxGeometry(innerSpan + wallThick * 2, h, wallThick));
      const eastWestGeo = this.track(new THREE.BoxGeometry(wallThick, h, innerSpan));

      for (const zSign of [-1, 1]) {
        const wall = new THREE.Mesh(northSouthGeo, tier % 2 === 0 ? stoneMat : darkStoneMat);
        wall.position.set(0, stepY, zSign * (innerSpan * 0.5 + wallThick * 0.5));
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.root.add(wall);
      }

      for (const xSign of [-1, 1]) {
        const wall = new THREE.Mesh(eastWestGeo, tier % 2 === 0 ? darkStoneMat : stoneMat);
        wall.position.set(xSign * (innerSpan * 0.5 + wallThick * 0.5), stepY, 0);
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.root.add(wall);
      }
    }

    const pavilionGeo = this.createPavilionArchGeometry(2.3, 4.4, 1.45, 2.2, 3.65, 0.52);
    for (const px of [-5.2, 0, 5.2]) {
      const pavilion = new THREE.Mesh(pavilionGeo, stoneMat);
      pavilion.position.set(px, 0.85, -11.4);
      pavilion.castShadow = true;
      pavilion.receiveShadow = true;
      this.root.add(pavilion);

      const lantern = new THREE.PointLight(0xffbd6b, 5.5, 16, 1.6);
      lantern.position.set(px, 2.7, -10.8);
      this.root.add(lantern);
    }

    const sidePavilionGeo = this.createPavilionArchGeometry(2.2, 4.1, 1.35, 2.0, 3.4, 0.48);
    for (const side of [-1, 1]) {
      for (const pz of [-5.2, 0, 5.2]) {
        const sideArch = new THREE.Mesh(sidePavilionGeo, darkStoneMat);
        sideArch.position.set(side * 11.4, 0.85, pz);
        sideArch.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        sideArch.castShadow = true;
        sideArch.receiveShadow = true;
        this.root.add(sideArch);
      }
      const sideLantern = new THREE.PointLight(0xffb463, 4.2, 16, 1.7);
      sideLantern.position.set(side * 10.6, 2.5, 0);
      this.root.add(sideLantern);
    }

    const ghatPillarGeo = this.track(new THREE.BoxGeometry(0.65, 1.45, 0.65));
    for (const gx of [-8.8, -3.2, 3.2, 8.8]) {
      const pier = new THREE.Mesh(ghatPillarGeo, terracottaMat);
      pier.position.set(gx, 0.5, -9.8);
      pier.castShadow = true;
      pier.receiveShadow = true;
      this.root.add(pier);
    }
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
    const bowlMat = this.createStoneMaterial(0x8e492e, 0.78);
    const flameMat = this.track(new THREE.MeshBasicMaterial({ color: 0xffd584 }));

    const padShape = new THREE.Shape();
    padShape.absarc(0, 0, 0.32, 0.25, Math.PI * 2 - 0.25, false);
    padShape.lineTo(0, 0);
    padShape.closePath();
    const padGeo = this.track(new THREE.ShapeGeometry(padShape, 20));

    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.quadraticCurveTo(0.08, 0.08, 0, 0.2);
    petalShape.quadraticCurveTo(-0.08, 0.08, 0, 0);
    const petalGeo = this.track(new THREE.ShapeGeometry(petalShape, 8));

    const bowlGeo = this.track(new THREE.CylinderGeometry(0.12, 0.075, 0.05, 12));
    const flameGeo = this.track(new THREE.OctahedronGeometry(0.03, 0));

    const positions: Array<[number, number, boolean]> = [
      [-3.8, 2.2, true],
      [-2.1, -1.6, false],
      [2.6, 1.4, true],
      [4.2, -2.5, false],
      [-0.8, 3.6, false],
      [0.9, -3.4, true],
      [-5.2, -4.2, true],
      [5.5, 3.2, false],
      [-6.4, 0.4, false],
      [6.2, -0.8, true],
      [-3.1, -5.8, false],
      [3.4, -6.2, true],
      [-1.4, -7.2, false],
      [1.8, 5.4, true],
      [-4.8, 5.2, false],
      [4.8, 5.6, true],
      [0.2, -0.6, true],
      [-7.2, -6.5, false],
      [7.1, -5.4, true],
      [-1.2, 6.6, false],
    ];

    positions.forEach(([x, z, isDiya], idx) => {
      const group = new THREE.Group();
      group.position.set(x, 0.055, z);

      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = idx * 0.9;
      group.add(pad);

      let light: THREE.PointLight | null = null;

      if (isDiya) {
        const bowl = new THREE.Mesh(bowlGeo, bowlMat);
        bowl.position.y = 0.025;
        group.add(bowl);

        const flame = new THREE.Mesh(flameGeo, flameMat);
        flame.scale.set(0.7, 1.55, 0.7);
        flame.position.y = 0.065;
        group.add(flame);

        if (idx % 2 === 0) {
          light = new THREE.PointLight(0xffc672, 1.85, 7.5, 1.9);
          light.position.y = 0.16;
          group.add(light);
        }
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
        light,
        baseX: x,
        baseY: 0.055,
        baseZ: z,
        phase: idx * 1.15,
        isDiya,
      });
    });
  }

  private buildDuskFoliage(): void {
    const leftTex = this.track(createFoliageSilhouetteTexture('left', 512));
    const rightTex = this.track(createFoliageSilhouetteTexture('right', 512));
    const planeGeo = this.track(new THREE.PlaneGeometry(5.8, 4.8, 8, 12));

    const spots: Array<{ x: number; y: number; z: number; rotY: number; side: 'left' | 'right' }> = [
      { x: -5.8, y: 3.7, z: 3.4, rotY: 0.22, side: 'left' },
      { x: 5.8, y: 3.8, z: 3.0, rotY: -0.24, side: 'right' },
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
            uOpacity: { value: 0.88 },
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

  private buildDuskMotes(maxDpr: number): THREE.ShaderMaterial {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 18;
      positions[i * 3 + 1] = Math.random() * 4.2 + 0.25;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 18;

      scales[i] = 0.45 + Math.random() * 0.85;
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.22 + Math.random() * 0.35;
    }

    const geometry = this.track(new THREE.BufferGeometry());
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const material = this.track(
      new THREE.ShaderMaterial({
        vertexShader: SHADERS.dustMotesVert,
        fragmentShader: SHADERS.dustMotesFrag,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, maxDpr) },
          uScrollVelocity: { value: 0 },
          uDustColor: { value: new THREE.Color(0xffdba8) },
          uAccentColor: { value: new THREE.Color(0xe6a168) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    const points = new THREE.Points(geometry, material);
    this.root.add(points);
    return material;
  }
}

