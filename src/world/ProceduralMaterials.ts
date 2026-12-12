import * as THREE from 'three';

export interface PBRMapSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fbmApprox(x: number, y: number): number {
  return (
    Math.sin(x * 0.043 + Math.cos(y * 0.037) * 2.1) * 0.38 +
    Math.cos(y * 0.071 - Math.sin(x * 0.053) * 1.7) * 0.28 +
    Math.sin((x + y) * 0.13) * 0.19 +
    Math.cos((x - y) * 0.29) * 0.15
  );
}

function buildNormalFromHeight(
  heights: Float32Array,
  size: number,
  strength: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ITIHASA: Failed to acquire 2D context for normal map.');
  }

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const ym = y === 0 ? size - 1 : y - 1;
    const yp = y === size - 1 ? 0 : y + 1;
    const rowOff = y * size;
    const ymOff = ym * size;
    const ypOff = yp * size;

    for (let x = 0; x < size; x++) {
      const xm = x === 0 ? size - 1 : x - 1;
      const xp = x === size - 1 ? 0 : x + 1;

      const dx = ((heights[rowOff + xp] ?? 0) - (heights[rowOff + xm] ?? 0)) * strength;
      const dy = ((heights[ypOff + x] ?? 0) - (heights[ymOff + x] ?? 0)) * strength;

      const nx = -dx;
      const ny = -dy;
      const nz = 1;
      const invLen = 1 / Math.hypot(nx, ny, nz);

      const idx = (rowOff + x) * 4;
      data[idx] = Math.round(((nx * invLen) * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round(((ny * invLen) * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round(((nz * invLen) * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCanvasTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

export function createGalleryEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const rigScene = new THREE.Scene();
  rigScene.background = new THREE.Color(0x0a101d);

  const geoPlane = new THREE.PlaneGeometry(1, 1);

  const overheadSoftbox = new THREE.Mesh(
    geoPlane,
    new THREE.MeshBasicMaterial({ color: 0xffe4b8, side: THREE.DoubleSide })
  );
  overheadSoftbox.position.set(0, 8, 0);
  overheadSoftbox.rotation.x = Math.PI / 2;
  overheadSoftbox.scale.set(16, 16, 1);
  rigScene.add(overheadSoftbox);

  const keyWarmPanel = new THREE.Mesh(
    geoPlane,
    new THREE.MeshBasicMaterial({ color: 0xffc67d, side: THREE.DoubleSide })
  );
  keyWarmPanel.position.set(7.5, 4.2, 4.5);
  keyWarmPanel.lookAt(0, 1.5, 0);
  keyWarmPanel.scale.set(9, 7, 1);
  rigScene.add(keyWarmPanel);

  const coolRimPanel = new THREE.Mesh(
    geoPlane,
    new THREE.MeshBasicMaterial({ color: 0x4e6b9c, side: THREE.DoubleSide })
  );
  coolRimPanel.position.set(-8, 3.6, -5);
  coolRimPanel.lookAt(0, 1.5, 0);
  coolRimPanel.scale.set(8, 6, 1);
  rigScene.add(coolRimPanel);

  const brassFloorBounce = new THREE.Mesh(
    geoPlane,
    new THREE.MeshBasicMaterial({ color: 0x162238, side: THREE.DoubleSide })
  );
  brassFloorBounce.position.set(0, -4.5, 0);
  brassFloorBounce.rotation.x = -Math.PI / 2;
  brassFloorBounce.scale.set(22, 22, 1);
  rigScene.add(brassFloorBounce);

  const target = pmrem.fromScene(rigScene, 0.045);

  geoPlane.dispose();
  for (const child of rigScene.children) {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.Material) {
      child.material.dispose();
    }
  }
  pmrem.dispose();

  return target.texture;
}

export class ProceduralMaterials {
  private readonly disposables: Array<{ dispose(): void }> = [];

  public readonly basaltMaps: PBRMapSet;
  public readonly midnightPlasterMaps: PBRMapSet;
  public readonly sandstoneMaps: PBRMapSet;
  public readonly bronzeMaps: PBRMapSet;
  public readonly brassMaps: PBRMapSet;
  public readonly engravedBrassMaps: PBRMapSet;
  public readonly teakMaps: PBRMapSet;
  public readonly terracottaMaps: PBRMapSet;
  public readonly steatiteMaps: PBRMapSet;
  public readonly solarMaps: PBRMapSet;
  public readonly goldFoilMaps: PBRMapSet;

  constructor(size = 1024) {
    this.basaltMaps = this.buildStoneMaps(size, {
      baseRgb: [28, 32, 42],
      mortarRgb: [22, 26, 35],
      rows: 8,
      cols: 4,
      roughBase: 0.66,
      wetDampBand: true,
      hasMortar: false,
      normalStrength: 1.65,
      repeat: [3, 3],
    });

    this.midnightPlasterMaps = this.buildVenetianPlasterMaps(size, {
      baseRgb: [10, 17, 31],
      accentRgb: [16, 27, 48],
      roughMin: 0.56,
      roughMax: 0.78,
      normalStrength: 0.72,
      repeat: [3, 2],
    });

    this.sandstoneMaps = this.buildStoneMaps(size, {
      baseRgb: [176, 140, 102],
      mortarRgb: [152, 118, 84],
      rows: 10,
      cols: 5,
      roughBase: 0.84,
      wetDampBand: false,
      hasMortar: false,
      normalStrength: 1.6,
      repeat: [3, 3],
    });

    this.bronzeMaps = this.buildHammeredMetalMaps(size, {
      baseRgb: [152, 114, 66],
      patinaRgb: [72, 66, 52],
      roughMin: 0.24,
      roughMax: 0.56,
      hammerFreq: 0.14,
      normalStrength: 2.8,
      repeat: [2, 2],
    });

    this.brassMaps = this.buildBrushedBrassMaps(size, false);
    this.engravedBrassMaps = this.buildBrushedBrassMaps(size, true);
    this.teakMaps = this.buildTeakMaps(size);
    this.terracottaMaps = this.buildTerracottaMaps(size);
    this.steatiteMaps = this.buildSteatiteReliefMaps(size);
    this.solarMaps = this.buildSolarCellMaps(size);
    this.goldFoilMaps = this.buildGoldFoilMaps(size);
  }

  public createWetBasaltMaterial(tint = 0xffffff): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: this.basaltMaps.map,
        normalMap: this.basaltMaps.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: this.basaltMaps.roughnessMap,
        roughness: 0.72,
        metalness: 0.08,
        clearcoat: 0.28,
        clearcoatRoughness: 0.28,
      })
    );
  }

  public createMidnightPlasterMaterial(tint = 0xffffff): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: this.midnightPlasterMaps.map,
        normalMap: this.midnightPlasterMaps.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: this.midnightPlasterMaps.roughnessMap,
        roughness: 0.7,
        metalness: 0.04,
        clearcoat: 0.14,
        clearcoatRoughness: 0.44,
      })
    );
  }

  public createSandstoneMaterial(tint = 0xffffff, repeatScale = 1): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: this.sandstoneMaps.map,
        normalMap: this.sandstoneMaps.normalMap,
        normalScale: new THREE.Vector2(0.75 * repeatScale, 0.75 * repeatScale),
        roughnessMap: this.sandstoneMaps.roughnessMap,
        roughness: 0.88,
        metalness: 0.03,
        clearcoat: 0.04,
        clearcoatRoughness: 0.7,
      })
    );
  }

  public createHammeredBronzeMaterial(tint = 0xffffff): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: this.bronzeMaps.map,
        normalMap: this.bronzeMaps.normalMap,
        normalScale: new THREE.Vector2(0.7, 0.7),
        roughnessMap: this.bronzeMaps.roughnessMap,
        roughness: 0.36,
        metalness: 0.88,
        clearcoat: 0.32,
        clearcoatRoughness: 0.22,
      })
    );
  }

  public createBrushedBrassMaterial(engraved = false, tint = 0xffffff): THREE.MeshPhysicalMaterial {
    const src = engraved ? this.engravedBrassMaps : this.brassMaps;
    return this.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: src.map,
        normalMap: src.normalMap,
        normalScale: new THREE.Vector2(0.6, 0.6),
        roughnessMap: src.roughnessMap,
        roughness: 0.28,
        metalness: 0.92,
        clearcoat: 0.28,
        clearcoatRoughness: 0.18,
      })
    );
  }

  public createTeakWoodMaterial(tint = 0xffffff): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        color: tint,
        map: this.teakMaps.map,
        normalMap: this.teakMaps.normalMap,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughnessMap: this.teakMaps.roughnessMap,
        roughness: 0.56,
        metalness: 0.04,
        clearcoat: 0.35,
        clearcoatRoughness: 0.28,
      })
    );
  }

  public createTerracottaMaterial(): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        map: this.terracottaMaps.map,
        normalMap: this.terracottaMaps.normalMap,
        normalScale: new THREE.Vector2(0.85, 0.85),
        roughnessMap: this.terracottaMaps.roughnessMap,
        roughness: 0.72,
        metalness: 0.04,
        clearcoat: 0.16,
        clearcoatRoughness: 0.48,
      })
    );
  }

  public createSteatiteReliefMaterial(): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        map: this.steatiteMaps.map,
        normalMap: this.steatiteMaps.normalMap,
        normalScale: new THREE.Vector2(1.15, 1.15),
        roughnessMap: this.steatiteMaps.roughnessMap,
        roughness: 0.62,
        metalness: 0.05,
        clearcoat: 0.25,
        clearcoatRoughness: 0.36,
      })
    );
  }

  public createSolarCellMaterial(): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        map: this.solarMaps.map,
        normalMap: this.solarMaps.normalMap,
        normalScale: new THREE.Vector2(0.5, 0.5),
        roughnessMap: this.solarMaps.roughnessMap,
        roughness: 0.16,
        metalness: 0.45,
        clearcoat: 0.92,
        clearcoatRoughness: 0.08,
      })
    );
  }

  public createGoldFoilMaterial(): THREE.MeshPhysicalMaterial {
    return this.track(
      new THREE.MeshPhysicalMaterial({
        map: this.goldFoilMaps.map,
        normalMap: this.goldFoilMaps.normalMap,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: this.goldFoilMaps.roughnessMap,
        roughness: 0.24,
        metalness: 0.94,
        clearcoat: 0.35,
        clearcoatRoughness: 0.16,
      })
    );
  }

  public dispose(): void {
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
  }

  private track<T extends { dispose(): void }>(resource: T): T {
    this.disposables.push(resource);
    return resource;
  }

  private trackSet(set: PBRMapSet): PBRMapSet {
    this.disposables.push(set.map, set.normalMap, set.roughnessMap);
    return set;
  }

  private buildStoneMaps(
    size: number,
    cfg: {
      baseRgb: readonly [number, number, number];
      mortarRgb: readonly [number, number, number];
      rows: number;
      cols: number;
      roughBase: number;
      wetDampBand: boolean;
      hasMortar: boolean;
      normalStrength: number;
      repeat: readonly [number, number];
    }
  ): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for stone PBR maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    const rowH = size / cfg.rows;
    const colW = size / cfg.cols;

    for (let y = 0; y < size; y++) {
      const rowIdx = Math.floor(y / rowH);
      const localY = (y % rowH) / rowH;
      const stagger = (rowIdx % 2) * (colW * 0.5);
      const dampness = cfg.wetDampBand ? Math.max(0, 1 - (y / size) * 1.45) : 0;

      for (let x = 0; x < size; x++) {
        const sx = (x + stagger) % size;
        const localX = (sx % colW) / colW;

        const seamY = Math.min(localY, 1 - localY);
        const seamX = Math.min(localX, 1 - localX);
        const mortar = cfg.hasMortar
          ? Math.min(
              THREE.MathUtils.smoothstep(seamY, 0, 0.042),
              THREE.MathUtils.smoothstep(seamX, 0, 0.025)
            )
          : 1;

        const blockVar = cfg.hasMortar
          ? hash2D(rowIdx + 1, Math.floor(sx / colW) + 1) * 0.16 - 0.08
          : fbmApprox(x * 0.02, y * 0.02) * 0.05;
        const grain = fbmApprox(x * 0.45, y * 0.45) * 0.14;
        const strata =
          Math.sin(x * 0.025 + y * 0.03 + fbmApprox(x * 0.14, y * 0.14) * 3.8) * 0.055;
        const microPit = (hash2D(x * 0.31, y * 0.31) - 0.5) * 0.05;

        const h = mortar * (0.72 + grain + strata + microPit);
        heights[y * size + x] = h;

        const shade = (0.9 + blockVar + grain * 0.65 + strata * 0.4) * (1 - dampness * 0.24);
        const mixM = 1 - mortar;

        const r = THREE.MathUtils.clamp(
          cfg.baseRgb[0] * shade * (1 - mixM) + cfg.mortarRgb[0] * mixM,
          0,
          255
        );
        const g = THREE.MathUtils.clamp(
          cfg.baseRgb[1] * shade * (1 - mixM) + cfg.mortarRgb[1] * mixM,
          0,
          255
        );
        const b = THREE.MathUtils.clamp(
          cfg.baseRgb[2] * shade * (1 - mixM) + cfg.mortarRgb[2] * mixM,
          0,
          255
        );

        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(r);
        colorImg.data[idx + 1] = Math.round(g);
        colorImg.data[idx + 2] = Math.round(b);
        colorImg.data[idx + 3] = 255;

        const rough = THREE.MathUtils.clamp(
          cfg.roughBase + (1 - mortar) * 0.14 - grain * 0.1 - dampness * 0.4,
          0.16,
          0.98
        );
        const rVal = Math.round(rough * 255);
        roughImg.data[idx] = rVal;
        roughImg.data[idx + 1] = rVal;
        roughImg.data[idx + 2] = rVal;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, cfg.repeat[0], cfg.repeat[1], true);
    const roughnessMap = makeCanvasTexture(roughCanvas, cfg.repeat[0], cfg.repeat[1], false);
    const normalMap = buildNormalFromHeight(heights, size, cfg.normalStrength);
    normalMap.repeat.set(cfg.repeat[0], cfg.repeat[1]);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildVenetianPlasterMaps(
    size: number,
    cfg: {
      baseRgb: readonly [number, number, number];
      accentRgb: readonly [number, number, number];
      roughMin: number;
      roughMax: number;
      normalStrength: number;
      repeat: readonly [number, number];
    }
  ): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for Venetian plaster maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const nx = (x / size) * Math.PI * 2;
        const ny = (y / size) * Math.PI * 2;
        const trowel =
          Math.sin(nx * 2 + Math.cos(ny * 3) * 1.4) * 0.35 +
          Math.cos(ny * 2 - Math.sin(nx * 3) * 1.2) * 0.35 +
          fbmApprox(x * 0.08, y * 0.08) * 0.3;
        const blend = THREE.MathUtils.clamp(trowel * 0.5 + 0.5, 0, 1);
        const micro = (hash2D(x * 0.47, y * 0.47) - 0.5) * 0.025;

        heights[y * size + x] = 0.5 + trowel * 0.14 + micro;

        const r = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(cfg.baseRgb[0], cfg.accentRgb[0], blend) + micro * 16,
          0,
          255
        );
        const g = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(cfg.baseRgb[1], cfg.accentRgb[1], blend) + micro * 20,
          0,
          255
        );
        const b = THREE.MathUtils.clamp(
          THREE.MathUtils.lerp(cfg.baseRgb[2], cfg.accentRgb[2], blend) + micro * 28,
          0,
          255
        );

        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(r);
        colorImg.data[idx + 1] = Math.round(g);
        colorImg.data[idx + 2] = Math.round(b);
        colorImg.data[idx + 3] = 255;

        const rough = THREE.MathUtils.lerp(cfg.roughMin, cfg.roughMax, 1 - blend);
        const rVal = Math.round(THREE.MathUtils.clamp(rough, 0.2, 0.95) * 255);
        roughImg.data[idx] = rVal;
        roughImg.data[idx + 1] = rVal;
        roughImg.data[idx + 2] = rVal;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, cfg.repeat[0], cfg.repeat[1], true);
    const roughnessMap = makeCanvasTexture(roughCanvas, cfg.repeat[0], cfg.repeat[1], false);
    const normalMap = buildNormalFromHeight(heights, size, cfg.normalStrength);
    normalMap.repeat.set(cfg.repeat[0], cfg.repeat[1]);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildHammeredMetalMaps(
    size: number,
    cfg: {
      baseRgb: readonly [number, number, number];
      patinaRgb: readonly [number, number, number];
      roughMin: number;
      roughMax: number;
      hammerFreq: number;
      normalStrength: number;
      repeat: readonly [number, number];
    }
  ): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for metal PBR maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const peen =
          Math.abs(Math.sin(x * cfg.hammerFreq + Math.cos(y * cfg.hammerFreq * 0.9) * 1.4)) *
          Math.abs(Math.cos(y * cfg.hammerFreq - Math.sin(x * cfg.hammerFreq * 0.8) * 1.4));
        const patina = THREE.MathUtils.clamp(fbmApprox(x * 0.45, y * 0.45) * 0.5 + 0.35, 0, 1);

        const h = peen * 0.65 + fbmApprox(x * 1.1, y * 1.1) * 0.12;
        heights[y * size + x] = h;

        const oxide = patina * (1 - peen * 0.6) * 0.48;
        const r = cfg.baseRgb[0] * (1 - oxide) + cfg.patinaRgb[0] * oxide;
        const g = cfg.baseRgb[1] * (1 - oxide) + cfg.patinaRgb[1] * oxide;
        const b = cfg.baseRgb[2] * (1 - oxide) + cfg.patinaRgb[2] * oxide;

        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(r);
        colorImg.data[idx + 1] = Math.round(g);
        colorImg.data[idx + 2] = Math.round(b);
        colorImg.data[idx + 3] = 255;

        const rough = THREE.MathUtils.lerp(
          cfg.roughMin,
          cfg.roughMax,
          oxide * 1.35 + (1 - peen) * 0.35
        );
        const rByte = Math.round(THREE.MathUtils.clamp(rough, 0.1, 0.95) * 255);
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, cfg.repeat[0], cfg.repeat[1], true);
    const roughnessMap = makeCanvasTexture(roughCanvas, cfg.repeat[0], cfg.repeat[1], false);
    const normalMap = buildNormalFromHeight(heights, size, cfg.normalStrength);
    normalMap.repeat.set(cfg.repeat[0], cfg.repeat[1]);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildBrushedBrassMaps(size: number, withDegreeTicks: boolean): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for brass PBR maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const brushLine = Math.sin(y * 0.95) * 0.06 + (hash2D(0, y) - 0.5) * 0.08;
      for (let x = 0; x < size; x++) {
        let groove = 0;
        if (withDegreeTicks) {
          const tickBand = y % 128;
          const uTick = (x / size) * 72;
          const tickDist = Math.abs(uTick - Math.round(uTick));
          const major = Math.round(uTick) % 6 === 0;
          if ((tickBand > 14 && tickBand < 56) || (major && tickBand >= 8 && tickBand < 76)) {
            if (tickDist < 0.08) {
              groove = 0.65;
            }
          }
          if (Math.abs(tickBand - 8) < 2.2 || Math.abs(tickBand - 118) < 2.2) {
            groove = Math.max(groove, 0.45);
          }
        }

        const microBrush = brushLine + Math.sin(x * 0.03 + y * 0.45) * 0.04;
        const h = 0.55 + microBrush - groove * 0.48;
        heights[y * size + x] = h;

        const tone = 1 + microBrush * 0.8 - groove * 0.52;
        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(THREE.MathUtils.clamp(192 * tone, 0, 255));
        colorImg.data[idx + 1] = Math.round(THREE.MathUtils.clamp(150 * tone, 0, 255));
        colorImg.data[idx + 2] = Math.round(THREE.MathUtils.clamp(82 * tone, 0, 255));
        colorImg.data[idx + 3] = 255;

        const rByte = Math.round(
          THREE.MathUtils.clamp(0.24 + groove * 0.42 + Math.abs(brushLine) * 0.4, 0.14, 0.85) * 255
        );
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, 2, 2, true);
    const roughnessMap = makeCanvasTexture(roughCanvas, 2, 2, false);
    const normalMap = buildNormalFromHeight(heights, size, withDegreeTicks ? 3.4 : 2.2);
    normalMap.repeat.set(2, 2);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildTeakMaps(size: number): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for teak PBR maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const warp = fbmApprox(x * 0.16, y * 0.04) * 18;
        const ring = Math.sin((x + warp) * 0.16) * 0.5 + 0.5;
        const pore = hash2D(x * 0.8, Math.floor(y * 0.12)) > 0.88 ? 0.18 : 0;

        heights[y * size + x] = 0.6 + ring * 0.18 - pore;

        const shade = 0.72 + ring * 0.34 - pore * 0.5;
        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(THREE.MathUtils.clamp(98 * shade, 0, 255));
        colorImg.data[idx + 1] = Math.round(THREE.MathUtils.clamp(62 * shade, 0, 255));
        colorImg.data[idx + 2] = Math.round(THREE.MathUtils.clamp(34 * shade, 0, 255));
        colorImg.data[idx + 3] = 255;

        const rByte = Math.round(
          THREE.MathUtils.clamp(0.42 + (1 - ring) * 0.2 + pore * 0.5, 0.25, 0.88) * 255
        );
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, 2, 2, true);
    const roughnessMap = makeCanvasTexture(roughCanvas, 2, 2, false);
    const normalMap = buildNormalFromHeight(heights, size, 2.3);
    normalMap.repeat.set(2, 2);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildTerracottaMaps(size: number): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for terracotta PBR maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      const bandCoord = (y / size) * 16;
      const bandFrac = bandCoord - Math.floor(bandCoord);
      const isDecorBand = Math.floor(bandCoord) === 4 || Math.floor(bandCoord) === 10;

      for (let x = 0; x < size; x++) {
        const u = (x / size) * 24;
        const chevron = isDecorBand ? Math.abs(u - Math.floor(u) - 0.5) * 2 : 0;
        const chevronInk = isDecorBand && Math.abs(chevron - bandFrac) < 0.16 ? 1 : 0;

        const speckle = (hash2D(x * 0.7, y * 0.7) - 0.5) * 0.12;
        const mineral = fbmApprox(x * 0.55, y * 0.55) * 0.14;
        heights[y * size + x] = 0.58 + mineral + speckle - chevronInk * 0.22;

        const dark = chevronInk * 0.42;
        const shade = (0.9 + mineral + speckle) * (1 - dark);
        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(THREE.MathUtils.clamp(184 * shade, 0, 255));
        colorImg.data[idx + 1] = Math.round(THREE.MathUtils.clamp(84 * shade, 0, 255));
        colorImg.data[idx + 2] = Math.round(THREE.MathUtils.clamp(48 * shade, 0, 255));
        colorImg.data[idx + 3] = 255;

        const rByte = Math.round(
          THREE.MathUtils.clamp(0.68 - mineral * 0.25 + dark * 0.2, 0.35, 0.94) * 255
        );
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, 1, 1, true);
    const roughnessMap = makeCanvasTexture(roughCanvas, 1, 1, false);
    const normalMap = buildNormalFromHeight(heights, size, 2.6);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildSteatiteReliefMaps(size: number): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for steatite maps.');
    }

    cCtx.fillStyle = '#cfc1ab';
    cCtx.fillRect(0, 0, size, size);

    cCtx.strokeStyle = '#736451';
    cCtx.lineWidth = size * 0.018;
    cCtx.beginPath();
    cCtx.arc(size * 0.5, size * 0.5, size * 0.42, 0, Math.PI * 2);
    cCtx.stroke();

    cCtx.lineWidth = size * 0.01;
    cCtx.beginPath();
    cCtx.arc(size * 0.5, size * 0.5, size * 0.36, 0, Math.PI * 2);
    cCtx.stroke();

    cCtx.fillStyle = '#8b7963';
    cCtx.beginPath();
    cCtx.ellipse(size * 0.5, size * 0.56, size * 0.11, size * 0.16, 0, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.beginPath();
    cCtx.arc(size * 0.5, size * 0.36, size * 0.065, 0, Math.PI * 2);
    cCtx.fill();

    cCtx.strokeStyle = '#625444';
    cCtx.lineWidth = size * 0.014;
    cCtx.beginPath();
    cCtx.arc(size * 0.5, size * 0.28, size * 0.09, Math.PI * 0.15, Math.PI * 0.85, false);
    cCtx.stroke();

    for (let i = 0; i < 6; i++) {
      const gx = size * (0.28 + i * 0.088);
      const gy = size * 0.19;
      cCtx.fillRect(gx - 3, gy - 12, 6, 24);
      cCtx.beginPath();
      cCtx.arc(gx, gy - 15, 5, 0, Math.PI * 2);
      cCtx.fill();
    }

    const colorImg = cCtx.getImageData(0, 0, size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const lum = (colorImg.data[idx] ?? 180) / 255;
        const stoneNoise = fbmApprox(x * 0.6, y * 0.6) * 0.06;
        heights[y * size + x] = lum * 0.85 + stoneNoise;

        const rByte = Math.round(
          THREE.MathUtils.clamp(0.45 + (1 - lum) * 0.35, 0.25, 0.9) * 255
        );
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    rCtx.putImageData(roughImg, 0, 0);
    const map = makeCanvasTexture(colorCanvas, 1, 1, true);
    const roughnessMap = makeCanvasTexture(roughCanvas, 1, 1, false);
    const normalMap = buildNormalFromHeight(heights, size, 3.6);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildSolarCellMaps(size: number): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for solar cell maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    const grid = 8;
    const cellSize = size / grid;

    for (let y = 0; y < size; y++) {
      const ly = (y % cellSize) / cellSize;
      const traceY = Math.min(ly, 1 - ly) < 0.045;
      for (let x = 0; x < size; x++) {
        const lx = (x % cellSize) / cellSize;
        const traceX = Math.min(lx, 1 - lx) < 0.045;
        const finger = !traceX && x % 32 < 2;
        const isSilver = traceX || traceY || finger;

        heights[y * size + x] = isSilver ? 0.72 : 0.45;
        const idx = (y * size + x) * 4;
        if (isSilver) {
          colorImg.data[idx] = 178;
          colorImg.data[idx + 1] = 192;
          colorImg.data[idx + 2] = 212;
        } else {
          colorImg.data[idx] = 18;
          colorImg.data[idx + 1] = 36;
          colorImg.data[idx + 2] = 88;
        }
        colorImg.data[idx + 3] = 255;

        const rByte = isSilver ? 95 : 32;
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, 1, 1, true);
    const roughnessMap = makeCanvasTexture(roughCanvas, 1, 1, false);
    const normalMap = buildNormalFromHeight(heights, size, 2.4);

    return this.trackSet({ map, normalMap, roughnessMap });
  }

  private buildGoldFoilMaps(size: number): PBRMapSet {
    const colorCanvas = document.createElement('canvas');
    const roughCanvas = document.createElement('canvas');
    colorCanvas.width = roughCanvas.width = size;
    colorCanvas.height = roughCanvas.height = size;
    const cCtx = colorCanvas.getContext('2d');
    const rCtx = roughCanvas.getContext('2d');
    if (!cCtx || !rCtx) {
      throw new Error('ITIHASA: Failed to acquire 2D context for gold foil maps.');
    }

    const colorImg = cCtx.createImageData(size, size);
    const roughImg = rCtx.createImageData(size, size);
    const heights = new Float32Array(size * size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const crinkle =
          Math.abs(Math.sin(x * 0.065 + Math.cos(y * 0.055) * 2.2)) * 0.45 +
          Math.abs(Math.cos(y * 0.085 - Math.sin(x * 0.075) * 1.9)) * 0.35 +
          fbmApprox(x * 0.5, y * 0.5) * 0.2;
        heights[y * size + x] = crinkle;

        const tone = 0.85 + crinkle * 0.28;
        const idx = (y * size + x) * 4;
        colorImg.data[idx] = Math.round(THREE.MathUtils.clamp(212 * tone, 0, 255));
        colorImg.data[idx + 1] = Math.round(THREE.MathUtils.clamp(162 * tone, 0, 255));
        colorImg.data[idx + 2] = Math.round(THREE.MathUtils.clamp(68 * tone, 0, 255));
        colorImg.data[idx + 3] = 255;

        const rByte = Math.round(
          THREE.MathUtils.clamp(0.18 + (1 - crinkle) * 0.22, 0.12, 0.45) * 255
        );
        roughImg.data[idx] = rByte;
        roughImg.data[idx + 1] = rByte;
        roughImg.data[idx + 2] = rByte;
        roughImg.data[idx + 3] = 255;
      }
    }

    cCtx.putImageData(colorImg, 0, 0);
    rCtx.putImageData(roughImg, 0, 0);

    const map = makeCanvasTexture(colorCanvas, 1, 1, true);
    const roughnessMap = makeCanvasTexture(roughCanvas, 1, 1, false);
    const normalMap = buildNormalFromHeight(heights, size, 3.2);

    return this.trackSet({ map, normalMap, roughnessMap });
  }
}
