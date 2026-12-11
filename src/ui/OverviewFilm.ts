export interface OverviewChapter {
  year: string;
  era: string;
  line: string;
  imagePath: string;
  zoomStart: number;
  zoomEnd: number;
  panXStart: number;
  panXEnd: number;
  panYStart: number;
  panYEnd: number;
}

const OVERVIEW_CHAPTERS: readonly OverviewChapter[] = [
  {
    year: '2600 BCE',
    era: 'INDUS VALLEY',
    line: 'Before paper or ink, memory was laid in kiln-fired brick and river silt.',
    imagePath: '/images/works/mohenjo-daro.jpg',
    zoomStart: 1.02,
    zoomEnd: 1.12,
    panXStart: -0.014,
    panXEnd: 0.018,
    panYStart: 0.008,
    panYEnd: -0.01,
  },
  {
    year: '250 BCE',
    era: 'CLASSICAL & GOLDEN AGE',
    line: 'Mauryan capitals and Ajanta frescoes carved eternity into living stone.',
    imagePath: '/images/works/ashoka-capital.jpg',
    zoomStart: 1.04,
    zoomEnd: 1.14,
    panXStart: 0.016,
    panXEnd: -0.016,
    panYStart: -0.008,
    panYEnd: 0.014,
  },
  {
    year: '1632 CE',
    era: 'SULTANATE & MUGHAL',
    line: 'Symmetry met marble and jaali light—time reflected in still waters.',
    imagePath: '/images/works/taj-mahal.jpg',
    zoomStart: 1.02,
    zoomEnd: 1.12,
    panXStart: -0.014,
    panXEnd: 0.014,
    panYStart: 0.014,
    panYEnd: -0.008,
  },
  {
    year: '1947 CE',
    era: 'REPUBLIC & COSMOS',
    line: 'From peaceful marches to the dawn of sovereignty and distant stars, five millennia endure.',
    imagePath: '/images/works/republic-1947.jpg',
    zoomStart: 1.03,
    zoomEnd: 1.13,
    panXStart: -0.012,
    panXEnd: 0.016,
    panYStart: -0.01,
    panYEnd: 0.012,
  },
];

const VERTEX_SHADER = `
  attribute vec2 aPosition;
  varying vec2 vUv;
  void main() {
    vUv = aPosition * 0.5 + 0.5;
    gl_Position = vec4(aPosition, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision highp float;

  uniform sampler2D uTexA;
  uniform sampler2D uTexB;
  uniform float uMix;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uSizeA;
  uniform vec2 uSizeB;
  uniform vec3 uKenBurnsA;
  uniform vec3 uKenBurnsB;
  uniform float uMist;
  uniform float uFade;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  vec2 computeCoverUv(vec2 uv, vec2 imgSize, vec3 kb) {
    float canvasAspect = uResolution.x / max(uResolution.y, 1.0);
    float imgAspect = imgSize.x / max(imgSize.y, 1.0);
    vec2 centered = uv - 0.5;
    if (canvasAspect > imgAspect) {
      centered.y *= imgAspect / canvasAspect;
    } else {
      centered.x *= canvasAspect / imgAspect;
    }
    centered /= max(kb.z, 1.0);
    centered += kb.xy;
    return clamp(centered + 0.5, vec2(0.002), vec2(0.998));
  }

  vec3 samplePainterly(sampler2D tex, vec2 uv) {
    vec2 brush = vec2(
      sin(uv.y * 95.0 + uTime * 0.25) * 0.0011,
      cos(uv.x * 85.0 - uTime * 0.22) * 0.0011
    );
    vec3 c0 = texture2D(tex, uv).rgb;
    vec3 c1 = texture2D(tex, clamp(uv + brush + vec2(0.0014, 0.0), 0.002, 0.998)).rgb;
    vec3 c2 = texture2D(tex, clamp(uv - brush + vec2(0.0, 0.0014), 0.002, 0.998)).rgb;
    vec3 painterly = c0 * 0.5 + c1 * 0.25 + c2 * 0.25;
    float lum = dot(painterly, vec3(0.299, 0.587, 0.114));
    vec3 sepiaTint = mix(vec3(0.09, 0.07, 0.05), vec3(0.96, 0.88, 0.74), lum);
    return mix(painterly, sepiaTint, 0.22);
  }

  void main() {
    vec2 uvA = computeCoverUv(vec2(vUv.x, 1.0 - vUv.y), uSizeA, uKenBurnsA);
    vec2 uvB = computeCoverUv(vec2(vUv.x, 1.0 - vUv.y), uSizeB, uKenBurnsB);

    vec3 colA = samplePainterly(uTexA, uvA);
    vec3 colB = samplePainterly(uTexB, uvB);
    vec3 baseCol = mix(colA, colB, uMix);

    float leakWave = sin(uMix * 3.14159265);
    float diagonalLeak = smoothstep(0.85, 0.0, length(vUv - vec2(0.82 - uMix * 0.25, 0.28)));
    baseCol += vec3(0.45, 0.28, 0.12) * leakWave * (0.28 + diagonalLeak * 0.42);

    float grain = (hash21(gl_FragCoord.xy * 0.75 + fract(uTime * 17.3)) - 0.5) * 0.055;
    baseCol += grain;

    float dustLayer = 0.0;
    for (int i = 0; i < 3; i++) {
      float fi = float(i + 1);
      vec2 dUv = vUv * (6.0 + fi * 4.0) + vec2(sin(uTime * 0.22 + fi) * 0.35, -uTime * (0.11 + fi * 0.04));
      float speck = smoothstep(0.84, 0.98, noise(dUv * 4.5));
      dustLayer += speck * (0.15 / fi);
    }
    baseCol += vec3(0.95, 0.81, 0.55) * dustLayer;

    vec2 vc = vUv - 0.5;
    float vignette = smoothstep(0.24, 0.78, length(vc * vec2(1.05, 1.18)));
    baseCol = mix(baseCol, vec3(0.045, 0.036, 0.028), vignette * 0.78);

    float lowerScrim = smoothstep(0.45, 0.0, vUv.y);
    baseCol = mix(baseCol, vec3(0.04, 0.032, 0.025), lowerScrim * 0.54);

    baseCol = mix(vec3(0.04, 0.035, 0.03), baseCol, clamp(uFade, 0.0, 1.0));

    float mistMask = smoothstep(0.0, 1.0, uMist);
    vec3 goldenMist = mix(vec3(0.76, 0.58, 0.34), vec3(0.97, 0.91, 0.78), 0.55 + noise(vUv * 4.0 + uTime * 0.4) * 0.35);
    baseCol = mix(baseCol, goldenMist, mistMask * 0.92);

    gl_FragColor = vec4(clamp(baseCol, 0.0, 1.0), 1.0);
  }
`;

export interface OverviewFilmOptions {
  reducedMotion?: boolean;
  onComplete: () => void;
  onChapterChange?: (year: string, era: string) => void;
}

interface LoadedSlide {
  chapter: OverviewChapter;
  texture: WebGLTexture | null;
  width: number;
  height: number;
}

export class OverviewFilm {
  private readonly layerEl: HTMLElement | null;
  private readonly canvasEl: HTMLCanvasElement | null;
  private readonly mistEl: HTMLElement | null;
  private readonly prologueOverlayEl: HTMLElement | null;
  private readonly yearEl: HTMLElement | null;
  private readonly lineEls: HTMLElement[];
  private readonly skipBtn: HTMLButtonElement | null;
  private readonly scrollPromptEl: HTMLElement | null;

  private readonly reducedMotion: boolean;
  private readonly onComplete: () => void;
  private readonly onChapterChange: ((year: string, era: string) => void) | undefined;

  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private readonly slides: LoadedSlide[] = [];

  private isPlaying = false;
  private isDissolving = false;
  private hasFinished = false;
  private isDisposed = false;
  private filmProgress = 0;
  private mistProgress = 0;
  private activeChapterIdx = -1;
  private lastTickTime = 0;
  private elapsedSeconds = 0;
  private rafId: number | null = null;

  private readonly handleSkipBound: (event: Event) => void;
  private readonly handleResizeBound: () => void;

  constructor(options: OverviewFilmOptions) {
    this.reducedMotion = options.reducedMotion ?? false;
    this.onComplete = options.onComplete;
    this.onChapterChange = options.onChapterChange;

    this.layerEl = document.getElementById('overview-film-layer');
    const c = document.getElementById('overview-film-canvas');
    this.canvasEl = c instanceof HTMLCanvasElement ? c : null;
    this.mistEl = document.getElementById('overview-mist-veil');

    this.prologueOverlayEl = document.getElementById('prologue-overlay');
    this.yearEl = document.getElementById('prologue-year');
    this.lineEls = Array.from(document.querySelectorAll<HTMLElement>('.prologue-line'));
    const skip = document.getElementById('prologue-skip');
    this.skipBtn = skip instanceof HTMLButtonElement ? skip : null;
    this.scrollPromptEl = document.querySelector<HTMLElement>('.prologue-scroll-prompt');

    this.populateLines();

    this.handleSkipBound = (event: Event) => {
      event.stopPropagation();
      this.skip();
    };
    this.handleResizeBound = this.resizeCanvas.bind(this);

    this.skipBtn?.addEventListener('click', this.handleSkipBound);
    window.addEventListener('resize', this.handleResizeBound, { passive: true });

    this.initWebGL();
    this.preloadSlides();
  }

  public get active(): boolean {
    return this.isPlaying || this.isDissolving;
  }

  public get progress(): number {
    return this.filmProgress;
  }

  public get completed(): boolean {
    return this.hasFinished;
  }

  public start(): void {
    if (this.isDisposed) {
      return;
    }
    this.hasFinished = false;
    this.isDissolving = false;
    this.isPlaying = true;
    this.filmProgress = 0;
    this.mistProgress = 0;
    this.activeChapterIdx = -1;
    this.lastTickTime = performance.now();

    if (this.layerEl) {
      this.layerEl.hidden = false;
      window.requestAnimationFrame(() => {
        this.layerEl?.classList.add('is-active');
      });
    }
    if (this.prologueOverlayEl) {
      this.prologueOverlayEl.classList.add('is-active');
      this.prologueOverlayEl.setAttribute('aria-hidden', 'false');
    }
    if (this.scrollPromptEl) {
      this.scrollPromptEl.textContent = 'Scroll or watch';
    }
    document.getElementById('ui-overlay')?.classList.add('in-overview-film');

    this.resizeCanvas();
    this.syncUi(0);

    if (this.reducedMotion) {
      window.setTimeout(() => {
        if (this.isPlaying && !this.isDisposed) {
          this.skip();
        }
      }, 600);
      return;
    }

    if (this.rafId === null) {
      this.rafId = window.requestAnimationFrame(this.tick.bind(this));
    }
  }

  public notifyScrollProgress(scrollProgress: number): void {
    if (!this.isPlaying || this.isDissolving || this.isDisposed) {
      return;
    }
    const mapped = Math.min(Math.max(scrollProgress / 0.165, 0), 1);
    if (mapped > this.filmProgress) {
      this.filmProgress = mapped;
    }
    if (this.filmProgress >= 0.995) {
      this.beginDissolve();
    }
  }

  public skip(): void {
    if (!this.isPlaying || this.isDissolving || this.isDisposed) {
      return;
    }
    this.beginDissolve();
  }

  public forceStopImmediate(): void {
    if (this.isDisposed) {
      return;
    }
    this.isPlaying = false;
    this.isDissolving = false;
    this.hasFinished = true;
    this.stopRaf();
    this.layerEl?.classList.remove('is-active');
    if (this.layerEl) {
      this.layerEl.hidden = true;
    }
    this.mistEl?.classList.remove('is-active');
    this.prologueOverlayEl?.classList.remove('is-active');
    document.getElementById('ui-overlay')?.classList.remove('in-overview-film');
  }

  public dispose(): void {
    if (this.isDisposed) {
      return;
    }
    this.isDisposed = true;
    this.stopRaf();
    this.skipBtn?.removeEventListener('click', this.handleSkipBound);
    window.removeEventListener('resize', this.handleResizeBound);

    if (this.gl) {
      for (const s of this.slides) {
        if (s.texture) {
          this.gl.deleteTexture(s.texture);
        }
      }
      if (this.buffer) this.gl.deleteBuffer(this.buffer);
      if (this.program) this.gl.deleteProgram(this.program);
    }
    this.slides.length = 0;
  }

  private populateLines(): void {
    OVERVIEW_CHAPTERS.forEach((chapter, idx) => {
      const el = this.lineEls[idx];
      if (el) {
        el.textContent = chapter.line;
      }
    });
  }

  private beginDissolve(): void {
    if (this.isDissolving || this.isDisposed) {
      return;
    }
    this.isPlaying = false;
    this.isDissolving = true;
    this.hasFinished = true;
    this.mistProgress = 0;

    this.prologueOverlayEl?.classList.remove('is-active');
    this.prologueOverlayEl?.setAttribute('aria-hidden', 'true');
    this.mistEl?.classList.add('is-active');

    let handoffDone = false;
    const step = (now: number): void => {
      if (this.isDisposed) {
        return;
      }
      const dt = Math.min((now - this.lastTickTime) * 0.001, 0.05);
      this.lastTickTime = now;
      this.elapsedSeconds += dt;
      this.mistProgress = Math.min(this.mistProgress + dt * 1.45, 1.4);

      this.renderFrame();

      if (!handoffDone && this.mistProgress >= 0.62) {
        handoffDone = true;
        this.onComplete();
        this.layerEl?.classList.remove('is-active');
        document.getElementById('ui-overlay')?.classList.remove('in-overview-film');
      }

      if (this.mistProgress >= 1.38) {
        this.isDissolving = false;
        this.mistEl?.classList.remove('is-active');
        if (this.layerEl) {
          this.layerEl.hidden = true;
        }
        this.rafId = null;
        return;
      }

      this.rafId = window.requestAnimationFrame(step);
    };

    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.lastTickTime = performance.now();
    this.rafId = window.requestAnimationFrame(step);
  }

  private stopRaf(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private tick(now: number): void {
    if (this.isDisposed || !this.isPlaying) {
      this.rafId = null;
      return;
    }
    const dt = Math.min((now - this.lastTickTime) * 0.001, 0.05);
    this.lastTickTime = now;
    this.elapsedSeconds += dt;

    this.filmProgress = Math.min(this.filmProgress + dt / 18.0, 1.0);
    this.syncUi(this.filmProgress);
    this.renderFrame();

    if (this.filmProgress >= 0.995) {
      this.beginDissolve();
      return;
    }

    this.rafId = window.requestAnimationFrame(this.tick.bind(this));
  }

  private syncUi(progress: number): void {
    const total = OVERVIEW_CHAPTERS.length;
    const scaled = Math.min(Math.max(progress, 0), 0.9999) * total;
    const idx = Math.floor(scaled);
    const chapter = OVERVIEW_CHAPTERS[idx];

    if (chapter && idx !== this.activeChapterIdx) {
      this.activeChapterIdx = idx;
      if (this.yearEl) {
        this.yearEl.textContent = chapter.year;
      }
      this.onChapterChange?.(chapter.year, chapter.era);
    }

    this.lineEls.forEach((el, i) => {
      el.classList.toggle('is-lit', i <= idx);
    });
  }

  private resizeCanvas(): void {
    if (!this.canvasEl || !this.gl) {
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(Math.floor(window.innerWidth * dpr), 1);
    const h = Math.max(Math.floor(window.innerHeight * dpr), 1);
    if (this.canvasEl.width !== w || this.canvasEl.height !== h) {
      this.canvasEl.width = w;
      this.canvasEl.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  private initWebGL(): void {
    if (!this.canvasEl) {
      return;
    }
    const gl = this.canvasEl.getContext('webgl', {
      alpha: false,
      antialias: false,
      powerPreference: 'high-performance',
    });
    if (!gl) {
      return;
    }
    this.gl = gl;

    const compile = (type: number, source: string): WebGLShader | null => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        gl.deleteShader(s);
        return null;
      }
      return s;
    };

    const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }
    this.program = prog;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );
    this.buffer = buf;

    const loc = gl.getAttribLocation(prog, 'aPosition');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    const names = [
      'uTexA',
      'uTexB',
      'uMix',
      'uTime',
      'uResolution',
      'uSizeA',
      'uSizeB',
      'uKenBurnsA',
      'uKenBurnsB',
      'uMist',
      'uFade',
    ];
    for (const name of names) {
      this.uniforms[name] = gl.getUniformLocation(prog, name);
    }
  }

  private preloadSlides(): void {
    const gl = this.gl;
    for (const chapter of OVERVIEW_CHAPTERS) {
      const placeholder = gl ? this.createPlaceholderTexture(gl) : null;
      const slide: LoadedSlide = {
        chapter,
        texture: placeholder,
        width: 1200,
        height: 800,
      };
      this.slides.push(slide);

      const img = new Image();
      img.onload = () => {
        if (this.isDisposed || !this.gl || !slide.texture) {
          return;
        }
        const ctx = this.gl;
        ctx.bindTexture(ctx.TEXTURE_2D, slide.texture);
        ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, img);
        slide.width = img.naturalWidth || 1200;
        slide.height = img.naturalHeight || 800;
      };
      img.src = chapter.imagePath;
    }
  }

  private createPlaceholderTexture(gl: WebGLRenderingContext): WebGLTexture | null {
    const tex = gl.createTexture();
    if (!tex) return null;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([22, 18, 14, 255])
    );
    return tex;
  }

  private renderFrame(): void {
    const gl = this.gl;
    const prog = this.program;
    if (!gl || !prog || this.slides.length === 0) {
      return;
    }

    gl.useProgram(prog);

    const total = this.slides.length;
    const scaled = Math.min(Math.max(this.filmProgress, 0), 0.9999) * total;
    const idxA = Math.min(Math.floor(scaled), total - 1);
    const idxB = Math.min(idxA + 1, total - 1);
    const localT = scaled - idxA;
    const mixWeight =
      idxA === idxB ? 0 : this.smoothstep(0.56, 1.0, localT);

    const slideA = this.slides[idxA]!;
    const slideB = this.slides[idxB]!;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, slideA.texture);
    gl.uniform1i(this.uniforms['uTexA'] ?? null, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, slideB.texture);
    gl.uniform1i(this.uniforms['uTexB'] ?? null, 1);

    const kb = (s: LoadedSlide, t: number): [number, number, number] => {
      const c = s.chapter;
      return [
        c.panXStart + (c.panXEnd - c.panXStart) * t,
        c.panYStart + (c.panYEnd - c.panYStart) * t,
        c.zoomStart + (c.zoomEnd - c.zoomStart) * t,
      ];
    };

    const [ax, ay, az] = kb(slideA, localT);
    const [bx, by, bz] = kb(slideB, Math.max(localT - 0.56, 0) / 0.44);
    const entryFade = this.smoothstep(0.0, 0.06, this.filmProgress);

    gl.uniform1f(this.uniforms['uMix'] ?? null, mixWeight);
    gl.uniform1f(this.uniforms['uTime'] ?? null, this.elapsedSeconds);
    gl.uniform2f(
      this.uniforms['uResolution'] ?? null,
      this.canvasEl?.width || 1280,
      this.canvasEl?.height || 720
    );
    gl.uniform2f(this.uniforms['uSizeA'] ?? null, slideA.width, slideA.height);
    gl.uniform2f(this.uniforms['uSizeB'] ?? null, slideB.width, slideB.height);
    gl.uniform3f(this.uniforms['uKenBurnsA'] ?? null, ax, ay, az);
    gl.uniform3f(this.uniforms['uKenBurnsB'] ?? null, bx, by, bz);
    gl.uniform1f(this.uniforms['uMist'] ?? null, Math.min(this.mistProgress, 1));
    gl.uniform1f(this.uniforms['uFade'] ?? null, entryFade);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private smoothstep(edge0: number, edge1: number, x: number): number {
    const t = Math.min(Math.max((x - edge0) / Math.max(edge1 - edge0, 0.0001), 0), 1);
    return t * t * (3 - 2 * t);
  }
}

