import * as THREE from 'three';
import { EPOCHS, type EpochId, type EpochSpec } from '../data/epochs';

export type AudioUnlockState = 'locked' | 'unlocked' | 'muted' | 'disposed';

export interface SpatialAudioOptions {
  masterVolume?: number;
  stemUrls?: Partial<Record<EpochId, string>>;
  autoUnlockOnGesture?: boolean;
  onStateChange?: (state: AudioUnlockState) => void;
}

export interface AudioTimelineContext {
  overviewActive?: boolean;
  overviewProgress?: number;
  exhibitionActive?: boolean;
}

interface ChamberAudioRig {
  epoch: EpochSpec;
  crossfadeGain: GainNode;
  panner: PannerNode;
  chamberFilter: BiquadFilterNode;
  synthBus: GainNode;
  stemBus: GainNode;
  stemLoaded: boolean;
  nodes: AudioNode[];
  timers: number[];

  onUpdate?: (scrollVelocity: number, time: number) => void;
}

const DEFAULT_STEM_URLS: Record<EpochId, string> = {
  'indus-valley': '/audio/indus.mp3',
  'classical-golden-age': '/audio/classical.mp3',
  'sultanate-mughal': '/audio/mughal.mp3',
  'resistance-swaraj': '/audio/swaraj.mp3',
  'republic-cosmos': '/audio/cosmos.mp3',
};

export class SpatialAudioDirector {
  private readonly targetMasterVolume: number;
  private readonly stemUrls: Record<EpochId, string>;
  private readonly onStateChange: ((state: AudioUnlockState) => void) | undefined;

  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private masterCompressor: DynamicsCompressorNode | null = null;
  private masterAcousticsFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private readonly chambers = new Map<EpochId, ChamberAudioRig>();
  private sanctuaryGain: GainNode | null = null;
  private readonly sanctuaryNodes: AudioNode[] = [];
  private readonly sanctuaryTimers: number[] = [];
  private audioMode: 'gallery' | 'sacred-waters' = 'gallery';
  private lastRippleChimeTime = 0;

  private readonly gestureListenersAttached: boolean;
  private readonly handleUnlockGestureBound: () => void;

  private currentState: AudioUnlockState = 'locked';
  private isMuted = false;
  private lastBellTimestamp = 0;

  private readonly listenerForward = new THREE.Vector3();
  private readonly listenerUp = new THREE.Vector3();

  constructor(options: SpatialAudioOptions = {}) {
    this.targetMasterVolume = THREE.MathUtils.clamp(
      options.masterVolume ?? 0.55,
      0,
      1
    );
    this.stemUrls = {
      ...DEFAULT_STEM_URLS,
      ...options.stemUrls,
    };
    this.onStateChange = options.onStateChange;

    this.handleUnlockGestureBound = () => {
      void this.unlock();
    };

    const autoUnlock = options.autoUnlockOnGesture ?? true;
    this.gestureListenersAttached = autoUnlock;
    if (autoUnlock && typeof window !== 'undefined') {
      window.addEventListener('pointerdown', this.handleUnlockGestureBound, {
        passive: true,
        once: true,
      });
      window.addEventListener('keydown', this.handleUnlockGestureBound, {
        passive: true,
        once: true,
      });
    }
  }

  public get state(): AudioUnlockState {
    return this.currentState;
  }

  public get muted(): boolean {
    return this.isMuted;
  }

  public async unlock(): Promise<void> {
    if (this.currentState === 'disposed') {
      return;
    }

    this.removeGestureListeners();

    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) {
          this.setState('muted');
          return;
        }

        this.ctx = new AudioCtx();
        this.setupMasterGraph(this.ctx);
        this.noiseBuffer = this.createNoiseBuffer(this.ctx, 3);
        this.buildAllChambers(this.ctx);
        this.buildSanctuarySoundscape(this.ctx);
        void this.loadOptionalStems();
      }

      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }

      const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const src = this.ctx.createBufferSource();
      src.buffer = silent;
      src.connect(this.ctx.destination);
      src.start(0);

      this.applyMasterGain();
      this.setState(this.isMuted ? 'muted' : 'unlocked');
    } catch {
      this.setState('muted');
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.currentState === 'disposed') {
      return;
    }
    if (this.ctx) {
      if (!muted && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.applyMasterGain();
      this.setState(muted ? 'muted' : 'unlocked');
    } else if (!muted) {
      void this.unlock();
    } else {
      this.setState('muted');
    }
  }

  public async toggle(): Promise<void> {
    if (!this.ctx || this.currentState === 'locked') {
      this.isMuted = false;
      await this.unlock();
      return;
    }
    this.setMuted(!this.isMuted);
  }

  public setMode(mode: 'gallery' | 'sacred-waters'): void {
    this.audioMode = mode;
    if (!this.ctx || !this.sanctuaryGain) {
      return;
    }
    const now = this.ctx.currentTime;
    const isSanctuary = mode === 'sacred-waters';
    this.sanctuaryGain.gain.setTargetAtTime(isSanctuary ? 1 : 0, now, 0.35);
    if (isSanctuary) {
      for (const rig of this.chambers.values()) {
        rig.crossfadeGain.gain.setTargetAtTime(0, now, 0.25);
      }
    }
  }

  public triggerWaterRippleChime(worldPosition: THREE.Vector3): void {
    if (!this.ctx || !this.masterGain || this.currentState !== 'unlocked') {
      return;
    }
    const nowMs = performance.now();
    if (nowMs - this.lastRippleChimeTime < 420) {
      return;
    }
    this.lastRippleChimeTime = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 4;
    panner.maxDistance = 45;
    panner.positionX.setValueAtTime(worldPosition.x, now);
    panner.positionY.setValueAtTime(worldPosition.y, now);
    panner.positionZ.setValueAtTime(worldPosition.z, now);

    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const index = Math.abs(Math.floor((worldPosition.x + worldPosition.z) * 1.7)) % pentatonic.length;
    const freq = pentatonic[index] ?? 523.25;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.008, now + 0.15);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);

    osc.connect(gain);
    gain.connect(panner);
    panner.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.75);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
      panner.disconnect();
    };
  }

  public update(
    camera: THREE.Camera,
    scrollVelocity: number,
    progress = 0,
    context?: AudioTimelineContext
  ): void {
    if (!this.ctx || this.currentState !== 'unlocked') {
      return;
    }

    const now = this.ctx.currentTime;
    this.syncListenerPose(camera, now);

    const inOverview = Boolean(context?.overviewActive);
    const inExhibition = !inOverview && (Boolean(context?.exhibitionActive) || progress >= 0.78);
    const inStepwell = !inOverview && !inExhibition && progress >= 0.48 && progress <= 0.78;
    const stepwellDist = Math.abs(progress - 0.61) / 0.16;
    const stepwellWeight = inStepwell ? Math.exp(-stepwellDist * stepwellDist * 1.4) : 0;

    if (this.sanctuaryGain) {
      this.sanctuaryGain.gain.setTargetAtTime(stepwellWeight * 0.9, now, 0.25);
    }

    if (this.audioMode === 'sacred-waters') {
      return;
    }

    const camZ = inOverview
      ? THREE.MathUtils.lerp(-20, -134, THREE.MathUtils.clamp(context?.overviewProgress ?? 0, 0, 1))
      : camera.position.z;

    for (const rig of this.chambers.values()) {
      let weight: number;
      if (inExhibition && rig.epoch.id === 'republic-cosmos') {
        weight = 0.52;
      } else {
        const dist = Math.abs(camZ - rig.epoch.chamberZ);
        const normalized = dist / 22;
        weight = Math.exp(-normalized * normalized * 1.45) * (1 - stepwellWeight * 0.6);
      }
      const gain = weight < 0.015 ? 0 : weight;
      rig.crossfadeGain.gain.setTargetAtTime(gain, now, 0.16);

      rig.onUpdate?.(scrollVelocity, now);
    }

    if (this.masterAcousticsFilter) {
      const speedNorm = Math.min(Math.abs(scrollVelocity) / 30, 1);
      const baseCutoff = inExhibition ? 4600 : inOverview ? 5200 : 5800;
      const cutoff = baseCutoff + speedNorm * 4200;
      this.masterAcousticsFilter.frequency.setTargetAtTime(cutoff, now, 0.14);
    }
  }

  public triggerGateUnlatchHarmonic(): void {
    if (!this.ctx || !this.masterGain || this.currentState !== 'unlocked') {
      return;
    }

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const gatePanner = ctx.createPanner();
    gatePanner.panningModel = 'HRTF';
    gatePanner.distanceModel = 'inverse';
    gatePanner.refDistance = 5;
    gatePanner.maxDistance = 45;
    gatePanner.positionX.setValueAtTime(0, now);
    gatePanner.positionY.setValueAtTime(1.8, now);
    gatePanner.positionZ.setValueAtTime(5.95, now);

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowpass';
    lowFilter.frequency.setValueAtTime(1400, now);
    lowFilter.frequency.exponentialRampToValueAtTime(240, now + 3.1);

    const stoneGain = ctx.createGain();
    stoneGain.gain.setValueAtTime(0.0001, now);
    stoneGain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    stoneGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);

    lowFilter.connect(stoneGain);
    stoneGain.connect(gatePanner);
    gatePanner.connect(this.masterGain);

    const harmonics = [
      { type: 'triangle' as OscillatorType, freqStart: 82.41, freqEnd: 65.41, amp: 0.42, decay: 2.6 },
      { type: 'sine' as OscillatorType, freqStart: 164.81, freqEnd: 164.81, amp: 0.24, decay: 3.1 },
      { type: 'sine' as OscillatorType, freqStart: 246.94, freqEnd: 246.94, amp: 0.15, decay: 2.7 },
      { type: 'sine' as OscillatorType, freqStart: 329.63, freqEnd: 329.63, amp: 0.11, decay: 2.2 },
    ];

    let activeCount = harmonics.length;
    for (const h of harmonics) {
      const osc = ctx.createOscillator();
      const vGain = ctx.createGain();
      osc.type = h.type;
      osc.frequency.setValueAtTime(h.freqStart, now);
      if (h.freqEnd !== h.freqStart) {
        osc.frequency.exponentialRampToValueAtTime(h.freqEnd, now + 1.4);
      }

      vGain.gain.setValueAtTime(h.amp, now);
      vGain.gain.exponentialRampToValueAtTime(0.0001, now + h.decay);

      osc.connect(vGain);
      vGain.connect(lowFilter);

      osc.start(now);
      osc.stop(now + h.decay + 0.05);
      osc.onended = () => {
        osc.disconnect();
        vGain.disconnect();
        activeCount -= 1;
        if (activeCount === 0) {
          lowFilter.disconnect();
          stoneGain.disconnect();
          gatePanner.disconnect();
        }
      };
    }
  }

  public triggerArtifactBell(
    worldPosition: THREE.Vector3,
    epochIndex = 0
  ): void {
    if (!this.ctx || !this.masterGain || this.currentState !== 'unlocked') {
      return;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastBellTimestamp < 180) {
      return;
    }
    this.lastBellTimestamp = nowMs;

    const ctx = this.ctx;
    const now = ctx.currentTime;

    const bellPanner = ctx.createPanner();
    bellPanner.panningModel = 'HRTF';
    bellPanner.distanceModel = 'inverse';
    bellPanner.refDistance = 3;
    bellPanner.maxDistance = 40;
    bellPanner.rolloffFactor = 1;
    bellPanner.positionX.setValueAtTime(worldPosition.x, now);
    bellPanner.positionY.setValueAtTime(worldPosition.y, now);
    bellPanner.positionZ.setValueAtTime(worldPosition.z, now);

    const bellFilter = ctx.createBiquadFilter();
    bellFilter.type = 'lowpass';
    bellFilter.frequency.setValueAtTime(4600, now);
    bellFilter.frequency.exponentialRampToValueAtTime(1400, now + 2.2);

    const bellGain = ctx.createGain();
    bellGain.gain.setValueAtTime(0.0001, now);
    bellGain.gain.linearRampToValueAtTime(0.24, now + 0.012);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

    bellFilter.connect(bellGain);
    bellGain.connect(bellPanner);
    bellPanner.connect(this.masterGain);

    const fundamentals = [392.0, 440.0, 493.88, 523.25, 587.33];
    const baseFreq = fundamentals[epochIndex % fundamentals.length] ?? 440;
    const partials = [
      { ratio: 1.0, amp: 0.45, decay: 2.5 },
      { ratio: 2.0, amp: 0.28, decay: 1.9 },
      { ratio: 2.756, amp: 0.16, decay: 1.45 },
      { ratio: 4.07, amp: 0.09, decay: 0.95 },
      { ratio: 5.404, amp: 0.05, decay: 0.65 },
    ];

    let activeVoices = partials.length;
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const partialGain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * p.ratio, now);

      partialGain.gain.setValueAtTime(p.amp, now);
      partialGain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(partialGain);
      partialGain.connect(bellFilter);

      osc.start(now);
      osc.stop(now + p.decay + 0.05);
      osc.onended = () => {
        osc.disconnect();
        partialGain.disconnect();
        activeVoices -= 1;
        if (activeVoices === 0) {
          bellFilter.disconnect();
          bellGain.disconnect();
          bellPanner.disconnect();
        }
      };
    }
  }

  public dispose(): void {
    if (this.currentState === 'disposed') {
      return;
    }
    this.removeGestureListeners();
    this.setState('disposed');

    for (const rig of this.chambers.values()) {
      for (const timer of rig.timers) {
        window.clearInterval(timer);
      }
      for (const node of rig.nodes) {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          try {
            (node as AudioScheduledSourceNode).stop();
          } catch {

          }
        }
        node.disconnect();
      }
    }
    this.chambers.clear();

    for (const timer of this.sanctuaryTimers) {
      window.clearInterval(timer);
    }
    this.sanctuaryTimers.length = 0;
    for (const node of this.sanctuaryNodes) {
      if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
        try {
          (node as AudioScheduledSourceNode).stop();
        } catch {

        }
      }
      node.disconnect();
    }
    this.sanctuaryNodes.length = 0;

    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }

  private setState(next: AudioUnlockState): void {
    if (this.currentState !== next) {
      this.currentState = next;
      this.onStateChange?.(next);
    }
  }

  private removeGestureListeners(): void {
    if (this.gestureListenersAttached && typeof window !== 'undefined') {
      window.removeEventListener('pointerdown', this.handleUnlockGestureBound);
      window.removeEventListener('keydown', this.handleUnlockGestureBound);
    }
  }

  private setupMasterGraph(ctx: AudioContext): void {
    this.masterAcousticsFilter = ctx.createBiquadFilter();
    this.masterAcousticsFilter.type = 'lowpass';
    this.masterAcousticsFilter.frequency.value = 6400;
    this.masterAcousticsFilter.Q.value = 0.7;

    this.masterCompressor = ctx.createDynamicsCompressor();
    this.masterCompressor.threshold.value = -16;
    this.masterCompressor.knee.value = 18;
    this.masterCompressor.ratio.value = 4;
    this.masterCompressor.attack.value = 0.01;
    this.masterCompressor.release.value = 0.25;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;

    this.masterGain.connect(this.masterAcousticsFilter);
    this.masterAcousticsFilter.connect(this.masterCompressor);
    this.masterCompressor.connect(ctx.destination);
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) {
      return;
    }
    const target = this.isMuted ? 0 : this.targetMasterVolume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
  }

  private syncListenerPose(camera: THREE.Camera, now: number): void {
    if (!this.ctx) {
      return;
    }
    const listener = this.ctx.listener;
    camera.getWorldDirection(this.listenerForward);
    this.listenerUp.copy(camera.up).applyQuaternion(camera.quaternion).normalize();

    if (listener.positionX) {
      listener.positionX.setTargetAtTime(camera.position.x, now, 0.04);
      listener.positionY.setTargetAtTime(camera.position.y, now, 0.04);
      listener.positionZ.setTargetAtTime(camera.position.z, now, 0.04);
      listener.forwardX.setTargetAtTime(this.listenerForward.x, now, 0.04);
      listener.forwardY.setTargetAtTime(this.listenerForward.y, now, 0.04);
      listener.forwardZ.setTargetAtTime(this.listenerForward.z, now, 0.04);
      listener.upX.setTargetAtTime(this.listenerUp.x, now, 0.04);
      listener.upY.setTargetAtTime(this.listenerUp.y, now, 0.04);
      listener.upZ.setTargetAtTime(this.listenerUp.z, now, 0.04);
    } else {
      listener.setPosition(camera.position.x, camera.position.y, camera.position.z);
      listener.setOrientation(
        this.listenerForward.x,
        this.listenerForward.y,
        this.listenerForward.z,
        this.listenerUp.x,
        this.listenerUp.y,
        this.listenerUp.z
      );
    }
  }

  private buildSanctuarySoundscape(ctx: AudioContext): void {
    if (!this.masterGain) {
      return;
    }
    const sanctuaryGain = ctx.createGain();
    sanctuaryGain.gain.value = this.audioMode === 'sacred-waters' ? 1 : 0;
    sanctuaryGain.connect(this.masterGain);
    this.sanctuaryGain = sanctuaryGain;
    this.sanctuaryNodes.push(sanctuaryGain);

    const droneNotes = [65.41, 98.0, 130.81];
    droneNotes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1) * 2.5;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;

      const g = ctx.createGain();
      g.gain.value = 0.085;

      osc.connect(filter);
      filter.connect(g);
      g.connect(sanctuaryGain);
      osc.start();
      this.sanctuaryNodes.push(osc, filter, g);
    });

    if (this.noiseBuffer) {
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = this.noiseBuffer;
      waterSrc.loop = true;

      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 340;
      waterFilter.Q.value = 1.8;

      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.14;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 140;
      lfo.connect(lfoGain);
      lfoGain.connect(waterFilter.frequency);

      const waterGain = ctx.createGain();
      waterGain.gain.value = 0.28;

      waterSrc.connect(waterFilter);
      waterFilter.connect(waterGain);
      waterGain.connect(sanctuaryGain);
      waterSrc.start();
      lfo.start();
      this.sanctuaryNodes.push(waterSrc, waterFilter, lfo, lfoGain, waterGain);
    }

    const chimeFreqs = [523.25, 659.25, 783.99, 587.33];
    let step = 0;
    const timer = window.setInterval(() => {
      if (!this.ctx || this.audioMode !== 'sacred-waters' || this.currentState !== 'unlocked') {
        return;
      }
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = chimeFreqs[step % chimeFreqs.length] ?? 523.25;
      step += 1;

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.048, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);

      osc.connect(g);
      g.connect(sanctuaryGain);
      osc.start(t);
      osc.stop(t + 2.7);
      osc.onended = () => {
        osc.disconnect();
        g.disconnect();
      };
    }, 3600);
    this.sanctuaryTimers.push(timer);
  }

  private createNoiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
    }
    return buffer;
  }

  private buildAllChambers(ctx: AudioContext): void {
    if (!this.masterGain) {
      return;
    }

    for (const epoch of EPOCHS) {
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 5;
      panner.maxDistance = 68;
      panner.rolloffFactor = 0.85;
      panner.positionX.value = 0;
      panner.positionY.value = 1.6;
      panner.positionZ.value = epoch.chamberZ;

      const chamberFilter = this.createChamberAcousticsFilter(ctx, epoch.id);
      const crossfadeGain = ctx.createGain();
      crossfadeGain.gain.value = epoch.id === 'indus-valley' ? 1 : 0;

      const synthBus = ctx.createGain();
      synthBus.gain.value = 1;

      const stemBus = ctx.createGain();
      stemBus.gain.value = 0;

      synthBus.connect(chamberFilter);
      stemBus.connect(chamberFilter);
      chamberFilter.connect(crossfadeGain);
      crossfadeGain.connect(panner);
      panner.connect(this.masterGain);

      const rig: ChamberAudioRig = {
        epoch,
        crossfadeGain,
        panner,
        chamberFilter,
        synthBus,
        stemBus,
        stemLoaded: false,
        nodes: [panner, chamberFilter, crossfadeGain, synthBus, stemBus],
        timers: [],
      };

      this.populateProceduralEra(ctx, rig);
      this.chambers.set(epoch.id, rig);
    }
  }

  private createChamberAcousticsFilter(
    ctx: AudioContext,
    id: EpochId
  ): BiquadFilterNode {
    const filter = ctx.createBiquadFilter();
    switch (id) {
      case 'indus-valley':

        filter.type = 'lowpass';
        filter.frequency.value = 1450;
        filter.Q.value = 1.4;
        break;
      case 'classical-golden-age':

        filter.type = 'peaking';
        filter.frequency.value = 340;
        filter.Q.value = 2.1;
        filter.gain.value = 4.5;
        break;
      case 'sultanate-mughal':

        filter.type = 'lowpass';
        filter.frequency.value = 3200;
        filter.Q.value = 1.75;
        break;
      case 'resistance-swaraj':

        filter.type = 'lowpass';
        filter.frequency.value = 2600;
        filter.Q.value = 0.85;
        break;
      case 'republic-cosmos':

        filter.type = 'lowpass';
        filter.frequency.value = 5200;
        filter.Q.value = 1.15;
        break;
    }
    return filter;
  }

  private populateProceduralEra(ctx: AudioContext, rig: ChamberAudioRig): void {
    switch (rig.epoch.id) {
      case 'indus-valley':
        this.buildIndusSoundscape(ctx, rig);
        break;
      case 'classical-golden-age':
        this.buildClassicalSoundscape(ctx, rig);
        break;
      case 'sultanate-mughal':
        this.buildMughalSoundscape(ctx, rig);
        break;
      case 'resistance-swaraj':
        this.buildSwarajSoundscape(ctx, rig);
        break;
      case 'republic-cosmos':
        this.buildCosmosSoundscape(ctx, rig);
        break;
    }
  }

  private buildIndusSoundscape(ctx: AudioContext, rig: ChamberAudioRig): void {
    if (this.noiseBuffer) {
      const waterSrc = ctx.createBufferSource();
      waterSrc.buffer = this.noiseBuffer;
      waterSrc.loop = true;

      const waterFilter = ctx.createBiquadFilter();
      waterFilter.type = 'bandpass';
      waterFilter.frequency.value = 420;
      waterFilter.Q.value = 2.2;

      const waterLfo = ctx.createOscillator();
      waterLfo.frequency.value = 0.18;
      const waterLfoGain = ctx.createGain();
      waterLfoGain.gain.value = 190;
      waterLfo.connect(waterLfoGain);
      waterLfoGain.connect(waterFilter.frequency);

      const waterGain = ctx.createGain();
      waterGain.gain.value = 0.34;

      waterSrc.connect(waterFilter);
      waterFilter.connect(waterGain);
      waterGain.connect(rig.synthBus);

      waterSrc.start();
      waterLfo.start();
      rig.nodes.push(waterSrc, waterFilter, waterLfo, waterLfoGain, waterGain);
    }

    const fluteOsc = ctx.createOscillator();
    fluteOsc.type = 'sine';
    const notes = [293.66, 349.23, 392.0, 440.0, 523.25];
    fluteOsc.frequency.value = notes[0] ?? 293.66;

    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = 4.8;
    const vibratoDepth = ctx.createGain();
    vibratoDepth.gain.value = 4.2;
    vibrato.connect(vibratoDepth);
    vibratoDepth.connect(fluteOsc.frequency);

    const fluteGain = ctx.createGain();
    fluteGain.gain.value = 0.08;

    fluteOsc.connect(fluteGain);
    fluteGain.connect(rig.synthBus);

    fluteOsc.start();
    vibrato.start();
    rig.nodes.push(fluteOsc, vibrato, vibratoDepth, fluteGain);

    let step = 0;
    const interval = window.setInterval(() => {
      if (!this.ctx || rig.crossfadeGain.gain.value < 0.02) {
        return;
      }
      const t = this.ctx.currentTime;
      const freq = notes[step % notes.length] ?? 293.66;
      step += 1;
      fluteOsc.frequency.setTargetAtTime(freq, t, 0.35);
      fluteGain.gain.setTargetAtTime(0.11, t, 0.45);
      fluteGain.gain.setTargetAtTime(0.035, t + 1.6, 0.55);
    }, 3200);
    rig.timers.push(interval);
  }

  private buildClassicalSoundscape(ctx: AudioContext, rig: ChamberAudioRig): void {
    const droneFreqs = [98.0, 130.81, 130.81, 65.41];
    droneFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1.5) * 3.5;

      const jawari = ctx.createBiquadFilter();
      jawari.type = 'bandpass';
      jawari.frequency.value = freq * 3.2;
      jawari.Q.value = 3.2;

      const sweep = ctx.createOscillator();
      sweep.frequency.value = 0.14 + idx * 0.04;
      const sweepGain = ctx.createGain();
      sweepGain.gain.value = freq * 1.4;
      sweep.connect(sweepGain);
      sweepGain.connect(jawari.frequency);

      const stringGain = ctx.createGain();
      stringGain.gain.value = 0.075;

      osc.connect(jawari);
      jawari.connect(stringGain);
      stringGain.connect(rig.synthBus);

      osc.start();
      sweep.start();
      rig.nodes.push(osc, jawari, sweep, sweepGain, stringGain);
    });

    const chimeNotes = [523.25, 783.99, 659.25];
    let chimeIdx = 0;
    const interval = window.setInterval(() => {
      if (!this.ctx || rig.crossfadeGain.gain.value < 0.05) {
        return;
      }
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = chimeNotes[chimeIdx % chimeNotes.length] ?? 523.25;
      chimeIdx += 1;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);

      osc.connect(gain);
      gain.connect(rig.synthBus);
      osc.start(t);
      osc.stop(t + 2.9);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }, 4500);
    rig.timers.push(interval);
  }

  private buildMughalSoundscape(ctx: AudioContext, rig: ChamberAudioRig): void {
    const stringA = ctx.createOscillator();
    const stringB = ctx.createOscillator();
    stringA.type = 'sawtooth';
    stringB.type = 'sawtooth';
    stringA.frequency.value = 146.83;
    stringB.frequency.value = 220.0;
    stringB.detune.value = 6;

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 780;
    formant.Q.value = 4.2;

    const bowLfo = ctx.createOscillator();
    bowLfo.frequency.value = 0.11;
    const bowGain = ctx.createGain();
    bowGain.gain.value = 420;
    bowLfo.connect(bowGain);
    bowGain.connect(formant.frequency);

    const mixGain = ctx.createGain();
    mixGain.gain.value = 0.095;

    stringA.connect(formant);
    stringB.connect(formant);
    formant.connect(mixGain);
    mixGain.connect(rig.synthBus);

    stringA.start();
    stringB.start();
    bowLfo.start();
    rig.nodes.push(stringA, stringB, formant, bowLfo, bowGain, mixGain);

    const melody = [146.83, 185.0, 220.0, 277.18, 220.0];
    let idx = 0;
    const interval = window.setInterval(() => {
      if (!this.ctx || rig.crossfadeGain.gain.value < 0.04) {
        return;
      }
      const t = this.ctx.currentTime;
      const target = melody[idx % melody.length] ?? 146.83;
      idx += 1;
      stringA.frequency.setTargetAtTime(target, t, 0.85);
    }, 4200);
    rig.timers.push(interval);
  }

  private buildSwarajSoundscape(ctx: AudioContext, rig: ChamberAudioRig): void {

    const wheelDrone = ctx.createOscillator();
    wheelDrone.type = 'triangle';
    wheelDrone.frequency.value = 110.0;

    const wheelGain = ctx.createGain();
    wheelGain.gain.value = 0.06;

    const pulseLfo = ctx.createOscillator();
    pulseLfo.type = 'sine';
    pulseLfo.frequency.value = 1.4;
    const pulseDepth = ctx.createGain();
    pulseDepth.gain.value = 0.045;
    pulseLfo.connect(pulseDepth);
    pulseDepth.connect(wheelGain.gain);

    wheelDrone.connect(wheelGain);
    wheelGain.connect(rig.synthBus);
    wheelDrone.start();
    pulseLfo.start();
    rig.nodes.push(wheelDrone, wheelGain, pulseLfo, pulseDepth);

    let crackleGain: GainNode | null = null;
    if (this.noiseBuffer) {
      const crackleSrc = ctx.createBufferSource();
      crackleSrc.buffer = this.noiseBuffer;
      crackleSrc.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1900;

      crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.05;

      crackleSrc.connect(hp);
      hp.connect(crackleGain);
      crackleGain.connect(rig.synthBus);
      crackleSrc.start();
      rig.nodes.push(crackleSrc, hp, crackleGain);
    }

    rig.onUpdate = (scrollVelocity: number, now: number) => {
      const speed = Math.min(Math.abs(scrollVelocity), 28);
      const pulseHz = 1.2 + speed * 0.28;
      pulseLfo.frequency.setTargetAtTime(pulseHz, now, 0.1);
      if (crackleGain) {
        crackleGain.gain.setTargetAtTime(0.045 + speed * 0.0045, now, 0.1);
      }
    };
  }

  private buildCosmosSoundscape(ctx: AudioContext, rig: ChamberAudioRig): void {
    const padFreqs = [65.41, 98.0, 146.83];
    for (const freq of padFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const padGain = ctx.createGain();
      padGain.gain.value = 0.075;

      osc.connect(padGain);
      padGain.connect(rig.synthBus);
      osc.start();
      rig.nodes.push(osc, padGain);
    }

    const pingFreqs = [1400, 1050, 1400, 1760];
    let pingStep = 0;
    const interval = window.setInterval(() => {
      if (!this.ctx || rig.crossfadeGain.gain.value < 0.05) {
        return;
      }
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = pingFreqs[pingStep % pingFreqs.length] ?? 1400;
      pingStep += 1;

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      osc.connect(gain);
      gain.connect(rig.synthBus);
      osc.start(t);
      osc.stop(t + 0.28);
      osc.onended = () => {
        osc.disconnect();
        gain.disconnect();
      };
    }, 1800);
    rig.timers.push(interval);
  }

  public triggerArchiveWorkCue(epochIndex: number): void {
    if (!this.ctx || !this.masterGain || this.currentState !== 'unlocked') {
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const fundamentals = [261.63, 293.66, 329.63, 392.0, 440.0];
    const freq = fundamentals[Math.abs(epochIndex) % fundamentals.length] ?? 293.66;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.2);
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  private isAudioActive(): boolean {
    return this.ctx !== null && this.currentState !== 'disposed';
  }

  private async loadOptionalStems(): Promise<void> {
    if (!this.ctx) {
      return;
    }

    const entries = Array.from(this.chambers.entries());
    await Promise.allSettled(
      entries.map(async ([epochId, rig]) => {
        const url = this.stemUrls[epochId];
        if (!url || !this.isAudioActive()) {
          return;
        }
        try {
          const response = await fetch(url);
          if (!response.ok) {
            return;
          }
          const contentType = response.headers.get('content-type') ?? '';

          if (contentType.includes('text/html')) {
            return;
          }
          const arrayBuffer = await response.arrayBuffer();
          if (!this.isAudioActive() || !this.ctx) {
            return;
          }
          const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
          if (!this.isAudioActive() || !this.ctx) {
            return;
          }

          const src = this.ctx.createBufferSource();
          src.buffer = audioBuffer;
          src.loop = true;
          src.connect(rig.stemBus);
          src.start(0);
          rig.nodes.push(src);
          rig.stemLoaded = true;

          const now = this.ctx.currentTime;
          rig.stemBus.gain.setTargetAtTime(1, now, 0.5);
          rig.synthBus.gain.setTargetAtTime(0.18, now, 0.5);
        } catch {

        }
      })
    );
  }
}
