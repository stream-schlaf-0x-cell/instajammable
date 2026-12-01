// Ambient effects rack: tape-style ping-pong delay and a dark, stereo, damped-comb reverb.
//
// Click-safety rules for this file:
//  * No delay-line length is ever automated by a control. Moving a reverb "size" slider used to
//    stretch the comb delays in real time, which produces a click on every slider step. Size now
//    scales the decay time (feedback gain) instead, which is smooth.
//  * Every continuous parameter is approached with a long setTargetAtTime constant.
//  * Wet graph replacement on Panic discards delay buffers immediately while preserving the
//    public input for connected synths.
import type { EffectsParams } from '../../types';
import type { EffectChainMode } from '../../types/jam';
import { MasterAudio } from './audioContext';

const SMOOTH = 0.12;
// BiquadFilter Q is in decibels for low-pass and high-pass. The default (+1 dB) puts a resonant bump into every feedback
// loop, and a loop gain of 0.97 times a 1.1x peak is unstable: the tail then grows without bound. -3.01 dB is a flat
// Butterworth response, so the loop gain can never exceed the feedback gain.
const FLAT_Q = -3.01;
const REVERB_BANK_LEFT = [0.0297, 0.0371, 0.0411, 0.0437, 0.0503, 0.0571];
const REVERB_BANK_RIGHT = [0.0313, 0.0389, 0.0433, 0.0461, 0.0527, 0.0599];

const VELVET_IR_SECONDS = 3.4;
const EARLY_REFL_LEFT_MS = [11.3, 17.9, 24.7, 33.1, 43.9, 55.7, 67.3, 79.7, 91.1];
const EARLY_REFL_RIGHT_MS = [13.1, 19.7, 27.3, 36.7, 46.3, 58.9, 71.9, 83.3, 94.7];

interface VelvetIrPcm {
  left: Float32Array;
  right: Float32Array;
}

const VELVET_IR_PCM_CACHE = new Map<number, VelvetIrPcm>();
const VELVET_IR_BUFFER_CACHE = new WeakMap<AudioContext, AudioBuffer>();

function createXorshift32(seed: number): () => number {
  let state = seed >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

/**
 * Generates a deterministic, stereo velvet-noise diffused studio hall impulse response (0 KB external assets).
 * Cached per sampleRate so repeated contexts / Panic resets allocate zero redundant synthesis time.
 */
export function generateVelvetHallPCM(sampleRate: number): VelvetIrPcm {
  const sr = Number.isFinite(sampleRate) && sampleRate >= 4000 ? Math.round(sampleRate) : 44100;
  const cached = VELVET_IR_PCM_CACHE.get(sr);
  if (cached) return cached;

  const length = Math.max(256, Math.round(sr * VELVET_IR_SECONDS));
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  const gridSize = Math.max(4, Math.round(sr / 2600));
  const earlyGrid = Math.max(4, Math.round(sr / 1800));
  const earlyLen = Math.min(length, Math.round(sr * 0.65));
  const fadeInSamples = Math.max(8, Math.min(Math.round(sr * 0.002), Math.floor(length * 0.05)));
  const fadeOutSamples = Math.max(32, Math.min(Math.round(sr * 0.22), Math.floor(length * 0.25)));
  const hpFc = Math.min(135, sr * 0.08);
  const hpAlpha = Math.exp((-2 * Math.PI * hpFc) / sr);
  const nyquistSafe = sr * 0.42;

  const populateChannel = (buf: Float32Array, seed: number, earlyMs: readonly number[]) => {
    const rand = createXorshift32(seed);

    // 1) Smooth studio early reflections (diffused 3-sample micro-clusters for warm room geometry)
    for (let k = 0; k < earlyMs.length; k++) {
      const tMs = earlyMs[k];
      const idx = Math.round((tMs / 1000) * sr);
      if (idx >= 1 && idx < length - 1) {
        const amp = (k % 2 === 0 ? 1 : -1) * 0.28 * Math.exp(-tMs / 130);
        buf[idx - 1] += amp * 0.25;
        buf[idx] += amp;
        buf[idx + 1] += amp * 0.25;
      }
    }

    // 2) Dense sparse-impulse velvet-noise field (~2600 impulses/sec) with smooth onset bloom
    for (let base = 0; base < length; base += gridSize) {
      const span = Math.min(gridSize, length - base);
      const pos = base + Math.floor(rand() * span);
      const t = pos / sr;
      const attackEnv = t < 0.026 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.026) : 1.0;
      const decayEnv = 0.55 * Math.exp(-t / 0.34) + 0.45 * Math.exp(-t / 0.62);
      const sign = rand() < 0.5 ? -1 : 1;
      buf[pos] += sign * attackEnv * decayEnv;
    }

    // 3) Secondary early density fill (0..0.65s) for silky, grain-free bloom
    for (let base = 0; base < earlyLen; base += earlyGrid) {
      const span = Math.min(earlyGrid, earlyLen - base);
      const pos = base + Math.floor(rand() * span);
      const t = pos / sr;
      const attackEnv = t < 0.032 ? 0.5 - 0.5 * Math.cos((Math.PI * t) / 0.032) : 1.0;
      const decayEnv = 0.45 * Math.exp(-t / 0.24);
      const sign = rand() < 0.5 ? -1 : 1;
      buf[pos] += sign * attackEnv * decayEnv;
    }

    // 4) Time-varying high-frequency air absorption + 135 Hz sub/DC cleanup + click-free edge tapers
    // Control rate updates every 64 samples (~1.3 ms at 48 kHz) keep generation ~2-3 ms with zero audible stepping.
    let lp = 0;
    let hp = 0;
    let prevLp = 0;
    const fadeOutStart = length - fadeOutSamples;
    const invFadeIn = 1 / fadeInSamples;
    const invFadeOut = Math.PI / Math.max(1, fadeOutSamples - 1);
    const block = 64;
    const fcBlockDecay = Math.exp(-block / (sr * 0.72));
    const twoPiOverSr = (-2 * Math.PI) / sr;
    let fcDecay = 1;
    let lpAlpha = 1 - Math.exp(twoPiOverSr * Math.min(nyquistSafe, 1450 + 7750));

    for (let i = 0; i < length; i++) {
      if ((i & 63) === 0 && i > 0) {
        fcDecay *= fcBlockDecay;
        const fc = Math.min(nyquistSafe, 1450 + 7750 * fcDecay);
        lpAlpha = 1 - Math.exp(twoPiOverSr * fc);
      }
      lp += lpAlpha * (buf[i] - lp);
      hp = hpAlpha * (hp + lp - prevLp);
      prevLp = lp;

      if (i < fadeInSamples) {
        buf[i] = hp * (i * invFadeIn);
      } else if (i >= fadeOutStart) {
        buf[i] = hp * 0.5 * (1 + Math.cos((i - fadeOutStart) * invFadeOut));
      } else {
        buf[i] = hp;
      }
    }
    buf[0] = 0;
    buf[length - 1] = 0;
  };

  populateChannel(left, 0x2f6e2b1d, EARLY_REFL_LEFT_MS);
  populateChannel(right, 0x7c9a5e3b, EARLY_REFL_RIGHT_MS);

  // 5) Parseval energy normalization so loudness is consistent across all sample rates
  let energyL = 0;
  let energyR = 0;
  let peak = 0;
  for (let i = 0; i < length; i++) {
    const l = left[i];
    const r = right[i];
    energyL += l * l;
    energyR += r * r;
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  const avgEnergy = 0.5 * (energyL + energyR);
  const targetEnergy = 0.42;
  let scale = avgEnergy > 1e-12 ? Math.sqrt(targetEnergy / avgEnergy) : 1;
  if (peak * scale > 0.9) scale = 0.9 / peak;

  for (let i = 0; i < length; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }

  const result: VelvetIrPcm = { left, right };
  VELVET_IR_PCM_CACHE.set(sr, result);
  return result;
}

export class EffectsRack {
  public inputNode: GainNode;
  public dryNode: GainNode;
  public dryMasterInput: GainNode;
  public reverbSendInput: GainNode;
  public delaySendInput: GainNode;
  public delayInput!: GainNode;
  public delayLeft!: DelayNode;
  public delayRight!: DelayNode;
  public delayFeedbackLeft!: GainNode;
  public delayFeedbackRight!: GainNode;
  public delayFilter!: BiquadFilterNode;
  public delayWet!: GainNode;
  public reverbInput!: GainNode;
  public reverbWet!: GainNode;
  public delayToReverbGain!: GainNode;
  public reverbToDelayGain!: GainNode;
  public eqHighpass!: BiquadFilterNode;
  public eqLow!: BiquadFilterNode;
  public eqMid!: BiquadFilterNode;
  public eqHigh!: BiquadFilterNode;
  public eqMasterBus!: GainNode;
  private routingMode: EffectChainMode = 'parallel';
  private bypassedEffects: Set<string> = new Set();
  private delayFlutterOsc: OscillatorNode | null = null;
  private delayFlutterGain: GainNode | null = null;
  private reverbLfo: OscillatorNode | null = null;
  private convolverNode: ConvolverNode | null = null;
  private convolverDamping: BiquadFilterNode | null = null;
  private convolverGain: GainNode | null = null;
  private combTailGain: GainNode | null = null;
  private combFilters: { delay: DelayNode; feedback: GainNode; damping: BiquadFilterNode; baseDelay: number }[] = [];
  private wetNodes: AudioNode[] = [];
  private params: EffectsParams | null = null;
  constructor(private ctx: AudioContext, destinationNode: AudioNode,
    private onDrive: (value: number) => void = value => MasterAudio.getInstance().setDrive(value)) {
    const now = ctx.currentTime;
    this.eqMasterBus = ctx.createGain();
    this.eqHighpass = ctx.createBiquadFilter();
    this.eqHighpass.type = 'highpass';
    this.eqHighpass.frequency.setValueAtTime(20, now);
    this.eqHighpass.Q.setValueAtTime(FLAT_Q, now);

    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = 'lowshelf';
    this.eqLow.frequency.setValueAtTime(85, now);
    this.eqLow.gain.setValueAtTime(0, now);

    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = 'peaking';
    this.eqMid.frequency.setValueAtTime(1000, now);
    this.eqMid.Q.setValueAtTime(1.0, now);
    this.eqMid.gain.setValueAtTime(0, now);

    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = 'highshelf';
    this.eqHigh.frequency.setValueAtTime(7500, now);
    this.eqHigh.gain.setValueAtTime(0, now);

    this.eqMasterBus.connect(this.eqHighpass);
    this.eqHighpass.connect(this.eqLow);
    this.eqLow.connect(this.eqMid);
    this.eqMid.connect(this.eqHigh);
    this.eqHigh.connect(destinationNode);

    // Persistent studio bus entries (survive killTail() intact)
    this.dryMasterInput = ctx.createGain();
    this.dryMasterInput.gain.setValueAtTime(1, now);
    this.dryMasterInput.connect(this.eqMasterBus);

    this.reverbSendInput = ctx.createGain();
    this.reverbSendInput.gain.setValueAtTime(1, now);

    this.delaySendInput = ctx.createGain();
    this.delaySendInput.gain.setValueAtTime(1, now);

    this.inputNode = ctx.createGain(); this.dryNode = ctx.createGain();
    this.dryNode.gain.setValueAtTime(1, ctx.currentTime);
    this.inputNode.connect(this.dryNode); this.dryNode.connect(this.eqMasterBus);
    this.createWetGraph();
  }
  private keep<T extends AudioNode>(node: T): T { this.wetNodes.push(node); return node; }
  private getOrCreateVelvetIR(ctx: AudioContext): AudioBuffer | null {
    if (typeof ctx.createBuffer !== 'function') return null;
    const cached = VELVET_IR_BUFFER_CACHE.get(ctx);
    if (cached) return cached;
    const pcm = generateVelvetHallPCM(ctx.sampleRate);
    const sr = Number.isFinite(ctx.sampleRate) && ctx.sampleRate >= 4000 ? Math.round(ctx.sampleRate) : 44100;
    const buffer = ctx.createBuffer(2, pcm.left.length, sr);
    const ch0 = buffer.getChannelData(0);
    ch0.set(pcm.left);
    if (buffer.numberOfChannels > 1) {
      const ch1 = buffer.getChannelData(1);
      if (ch1 !== ch0) ch1.set(pcm.right);
    }
    VELVET_IR_BUFFER_CACHE.set(ctx, buffer);
    return buffer;
  }
  public isConvolverActive(): boolean {
    return this.convolverNode !== null;
  }
  private createWetGraph(): void {
    const ctx = this.ctx, now = ctx.currentTime;
    this.delayInput = this.keep(ctx.createGain());
    this.delayWet = this.keep(ctx.createGain());
    this.delayLeft = this.keep(ctx.createDelay(2.5)); this.delayRight = this.keep(ctx.createDelay(2.5));
    this.delayFeedbackLeft = this.keep(ctx.createGain()); this.delayFeedbackRight = this.keep(ctx.createGain());
    this.delayFilter = this.keep(ctx.createBiquadFilter());
    this.delayFilter.type = 'lowpass'; this.delayFilter.frequency.setValueAtTime(2600, now); this.delayFilter.Q.setValueAtTime(FLAT_Q, now);
    const delayHighpass = this.keep(ctx.createBiquadFilter());
    delayHighpass.type = 'highpass'; delayHighpass.frequency.setValueAtTime(190, now); delayHighpass.Q.setValueAtTime(FLAT_Q, now);
    this.delayLeft.delayTime.setValueAtTime(0.375, now); this.delayRight.delayTime.setValueAtTime(0.5, now);
    this.delayFeedbackLeft.gain.setValueAtTime(0.45, now); this.delayFeedbackRight.gain.setValueAtTime(0.45, now);
    this.delayWet.gain.setValueAtTime(0.3, now);
    this.inputNode.connect(this.delayInput);
    this.delaySendInput.connect(this.delayInput);
    this.delayInput.connect(this.delayLeft);
    // Feedback path: low-pass (tape darkening) -> high-pass (keeps repeats out of the low end) ->
    // wide-headroom oversampled soft saturation (warms peaks smoothly without flat-clipping).
    this.delayLeft.connect(this.delayFilter); this.delayFilter.connect(delayHighpass);
    let loop: AudioNode = delayHighpass;
    if (ctx.createWaveShaper) {
      const prePad = this.keep(ctx.createGain());
      prePad.gain.setValueAtTime(0.25, now);
      const shaper = this.keep(ctx.createWaveShaper());
      shaper.curve = MasterAudio.createWideSoftClipCurve(2049, 4.0, 0.72) as Float32Array<ArrayBuffer>;
      if ('oversample' in shaper) shaper.oversample = 'none';
      loop.connect(prePad); prePad.connect(shaper); loop = shaper;
    }
    loop.connect(this.delayFeedbackLeft);
    this.delayFeedbackLeft.connect(this.delayRight); this.delayRight.connect(this.delayFeedbackRight);
    this.delayFeedbackRight.connect(this.delayLeft);
    if (ctx.createStereoPanner) {
      const left = this.keep(ctx.createStereoPanner()), right = this.keep(ctx.createStereoPanner());
      left.pan.setValueAtTime(-0.7, now); right.pan.setValueAtTime(0.7, now);
      this.delayFilter.connect(left); this.delayRight.connect(right); left.connect(this.delayWet); right.connect(this.delayWet);
    } else { this.delayFilter.connect(this.delayWet); this.delayRight.connect(this.delayWet); }
    this.delayWet.connect(this.eqMasterBus);
    if (ctx.createOscillator) {
      this.delayFlutterOsc = this.keep(ctx.createOscillator()); this.delayFlutterGain = this.keep(ctx.createGain());
      this.delayFlutterOsc.frequency.setValueAtTime(0.4, now); this.delayFlutterGain.gain.setValueAtTime(0.0015, now);
      this.delayFlutterOsc.connect(this.delayFlutterGain); this.delayFlutterGain.connect(this.delayLeft.delayTime); this.delayFlutterOsc.start();
    }
    this.reverbInput = this.keep(ctx.createGain()); this.reverbWet = this.keep(ctx.createGain());
    this.reverbWet.gain.setValueAtTime(0.35, now);
    this.inputNode.connect(this.reverbInput);
    this.reverbSendInput.connect(this.reverbInput);

    // Dynamic inter-effect routing nodes
    this.delayToReverbGain = this.keep(ctx.createGain());
    this.delayToReverbGain.gain.setValueAtTime(0, now);
    this.delayWet.connect(this.delayToReverbGain);
    this.delayToReverbGain.connect(this.reverbInput);

    this.reverbToDelayGain = this.keep(ctx.createGain());
    this.reverbToDelayGain.gain.setValueAtTime(0, now);
    this.reverbWet.connect(this.reverbToDelayGain);
    this.reverbToDelayGain.connect(this.delayInput);

    this.setupReverb(); this.reverbWet.connect(this.eqMasterBus);
  }
  private setupReverb(): void {
    const ctx = this.ctx, now = ctx.currentTime;
    // Pre-delay separates the dry attack from the wash; the 180 Hz high-pass keeps sub-bass out of reverb tanks.
    const preDelay = this.keep(ctx.createDelay(0.2)); preDelay.delayTime.setValueAtTime(0.032, now);
    const highpass = this.keep(ctx.createBiquadFilter()); highpass.type = 'highpass'; highpass.frequency.setValueAtTime(180, now); highpass.Q.setValueAtTime(FLAT_Q, now);
    this.reverbInput.connect(preDelay); preDelay.connect(highpass);
    if (ctx.createOscillator) {
      this.reverbLfo = this.keep(ctx.createOscillator()); this.reverbLfo.frequency.setValueAtTime(0.13, now); this.reverbLfo.start();
    }
    const bank = (delays: number[]): GainNode => {
      const output = this.keep(ctx.createGain()); output.gain.setValueAtTime(1 / Math.sqrt(delays.length) * 0.36, now);
      delays.forEach((baseDelay, idx) => {
        const delay = this.keep(ctx.createDelay(0.25)); delay.delayTime.setValueAtTime(baseDelay, now);
        const damping = this.keep(ctx.createBiquadFilter()); damping.type = 'lowpass'; damping.frequency.setValueAtTime(3300, now); damping.Q.setValueAtTime(FLAT_Q, now);
        const feedback = this.keep(ctx.createGain()); feedback.gain.setValueAtTime(0.8, now);
        highpass.connect(delay); delay.connect(damping); damping.connect(feedback); feedback.connect(delay); delay.connect(output);
        if (this.reverbLfo && idx < 2) { const wobble = this.keep(ctx.createGain()); wobble.gain.setValueAtTime(0.00028 * (1 + baseDelay * 8), now); this.reverbLfo.connect(wobble); wobble.connect(delay.delayTime); }
        this.combFilters.push({ delay, feedback, damping, baseDelay });
      });
      return output;
    };
    const diffuseChannel = (input: AudioNode, time: number): AudioNode => {
      const mix = this.keep(ctx.createGain()), output = this.keep(ctx.createGain());
      const delay = this.keep(ctx.createDelay(0.1)); delay.delayTime.setValueAtTime(time, now);
      const feedback = this.keep(ctx.createGain()), feedforward = this.keep(ctx.createGain());
      feedback.gain.setValueAtTime(0.7, now); feedforward.gain.setValueAtTime(-0.7, now);
      // H(z) = (z^-D - g) / (1 - g z^-D): genuine unity-gain allpass diffusion removes metallic comb grain
      input.connect(mix); mix.connect(delay); mix.connect(feedforward); feedforward.connect(output);
      delay.connect(output); delay.connect(feedback); feedback.connect(mix);
      const airSmooth = this.keep(ctx.createBiquadFilter());
      airSmooth.type = 'lowpass'; airSmooth.frequency.setValueAtTime(7600, now); airSmooth.Q.setValueAtTime(FLAT_Q, now);
      output.connect(airSmooth);
      return airSmooth;
    };
    const left = diffuseChannel(bank(REVERB_BANK_LEFT), 0.0053);
    const right = diffuseChannel(bank(REVERB_BANK_RIGHT), 0.0037);

    // Procedural Velvet-Noise Studio Hall Convolver (primary silk reverb when Web Audio supports ConvolverNode)
    let combDest: AudioNode = this.reverbWet;
    if (typeof ctx.createConvolver === 'function' && typeof ctx.createBuffer === 'function') {
      try {
        const irBuffer = this.getOrCreateVelvetIR(ctx);
        if (irBuffer) {
          const convolver = this.keep(ctx.createConvolver());
          if ('normalize' in convolver) convolver.normalize = false;
          convolver.buffer = irBuffer;

          const convDamping = this.keep(ctx.createBiquadFilter());
          convDamping.type = 'lowpass';
          convDamping.frequency.setValueAtTime(4800, now);
          convDamping.Q.setValueAtTime(FLAT_Q, now);

          const convGain = this.keep(ctx.createGain());
          convGain.gain.setValueAtTime(0.74, now);

          const combGain = this.keep(ctx.createGain());
          combGain.gain.setValueAtTime(0.24, now);
          combGain.connect(this.reverbWet);

          highpass.connect(convolver);
          convolver.connect(convDamping);
          convDamping.connect(convGain);
          convGain.connect(this.reverbWet);

          this.convolverNode = convolver;
          this.convolverDamping = convDamping;
          this.convolverGain = convGain;
          this.combTailGain = combGain;
          combDest = combGain;
        }
      } catch {
        this.convolverNode = null;
        this.convolverDamping = null;
        this.convolverGain = null;
        this.combTailGain = null;
      }
    }

    if (ctx.createStereoPanner) {
      const panLeft = this.keep(ctx.createStereoPanner()), panRight = this.keep(ctx.createStereoPanner());
      const crossLR = this.keep(ctx.createGain()), crossRL = this.keep(ctx.createGain());
      crossLR.gain.setValueAtTime(0.2, now); crossRL.gain.setValueAtTime(0.2, now);
      panLeft.pan.setValueAtTime(-0.82, now); panRight.pan.setValueAtTime(0.82, now);
      left.connect(panLeft); right.connect(panRight);
      left.connect(crossLR); crossLR.connect(panRight);
      right.connect(crossRL); crossRL.connect(panLeft);
      panLeft.connect(combDest); panRight.connect(combDest);
    } else { left.connect(combDest); right.connect(combDest); }
  }
  public updateParams(params: EffectsParams): void {
    this.params = { ...params };
    const now = this.ctx.currentTime;
    const bounded = (value: number, low: number, high: number) => Number.isFinite(value) ? Math.max(low, Math.min(high, value)) : low;

    const delayBypassed = this.bypassedEffects.has('delay');
    const reverbBypassed = this.bypassedEffects.has('reverb');
    const flutterBypassed = this.bypassedEffects.has('flutter');
    const warmthBypassed = this.bypassedEffects.has('warmth');
    const eqBypassed = this.bypassedEffects.has('eq');

    // Delay time glides like a tape head: a slow time constant means a tempo change slides instead of clicking.
    this.delayLeft.delayTime.setTargetAtTime(bounded(params.delayTime * 0.75, 0.04, 2), now, 0.2);
    this.delayRight.delayTime.setTargetAtTime(bounded(params.delayTime, 0.04, 2), now, 0.2);
    this.delayFeedbackLeft.gain.setTargetAtTime(bounded(params.delayFeedback, 0, 0.9), now, SMOOTH);
    this.delayFeedbackRight.gain.setTargetAtTime(bounded(params.delayFeedback, 0, 0.9), now, SMOOTH);
    this.delayWet.gain.setTargetAtTime(delayBypassed ? 0 : bounded(params.delayMix, 0, 0.72), now, SMOOTH);
    this.delayFlutterGain?.gain.setTargetAtTime(flutterBypassed ? 0 : bounded(params.delayFlutter, 0, 1) * 0.0032, now, SMOOTH);
    const tone = bounded(params.delayTone ?? 0.45, 0, 1);
    this.delayFilter.frequency.setTargetAtTime(700 * Math.pow(9, tone), now, 0.2);
    // RT60 mapping: with a loop delay d and decay T, g = 10^(-3d/T) falls exactly 60 dB after T seconds.
    const size = bounded(params.reverbSize ?? 0.8, 0, 1);
    const decay = bounded(params.reverbDecay * (0.6 + size * 0.8), 0.2, 16);
    const damping = bounded(params.reverbDamping ?? 0.55, 0, 1);
    for (const comb of this.combFilters) {
      comb.feedback.gain.setTargetAtTime(bounded(Math.pow(10, -3 * comb.baseDelay / decay), 0.2, 0.96), now, SMOOTH);
      comb.damping.frequency.setTargetAtTime(1000 + (1 - damping) * 6500, now, 0.2);
    }
    if (this.convolverGain && this.combTailGain && this.convolverDamping) {
      const convLevel = bounded(0.58 + Math.min(1, decay / 6) * 0.24, 0.55, 0.86);
      const combLevel = bounded(0.16 + Math.min(1, Math.max(0, (decay - 1.5) / 10)) * 0.28, 0.14, 0.48);
      this.convolverGain.gain.setTargetAtTime(convLevel, now, SMOOTH);
      this.combTailGain.gain.setTargetAtTime(combLevel, now, SMOOTH);
      this.convolverDamping.frequency.setTargetAtTime(1400 + (1 - damping) * 7800, now, 0.2);
    }
    this.reverbWet.gain.setTargetAtTime(reverbBypassed ? 0 : bounded(params.reverbMix, 0, 0.72), now, SMOOTH);
    if (params.masterDrive !== undefined) this.onDrive(warmthBypassed ? 0 : params.masterDrive);

    // Apply inter-effect routing gains cleanly without overflowing downstream headroom
    const d2r = !delayBypassed && !reverbBypassed && this.routingMode === 'delay-into-reverb' ? 0.45 : 0;
    const r2d = !delayBypassed && !reverbBypassed && this.routingMode === 'reverb-into-delay' ? 0.45 : 0;
    this.delayToReverbGain?.gain.setTargetAtTime(d2r, now, SMOOTH);
    this.reverbToDelayGain?.gain.setTargetAtTime(r2d, now, SMOOTH);

    // Master Studio EQ automation
    const eqLow = eqBypassed ? 0 : bounded(params.eqLow ?? 0, -14, 14);
    const eqMid = eqBypassed ? 0 : bounded(params.eqMid ?? 0, -14, 14);
    const eqMidFreq = bounded(params.eqMidFreq ?? 1000, 200, 6000);
    const eqMidQ = bounded(params.eqMidQ ?? 1.0, 0.3, 4.0);
    const eqHigh = eqBypassed ? 0 : bounded(params.eqHigh ?? 0, -14, 14);
    const eqHighpass = eqBypassed ? 20 : bounded(params.eqHighpass ?? 20, 20, 400);

    this.eqLow.gain.setTargetAtTime(eqLow, now, SMOOTH);
    this.eqMid.gain.setTargetAtTime(eqMid, now, SMOOTH);
    this.eqMid.frequency.setTargetAtTime(eqMidFreq, now, SMOOTH);
    this.eqMid.Q.setTargetAtTime(eqMidQ, now, SMOOTH);
    this.eqHigh.gain.setTargetAtTime(eqHigh, now, SMOOTH);
    this.eqHighpass.frequency.setTargetAtTime(eqHighpass, now, SMOOTH);
  }
  public getFrequencyResponse(frequencies: Float32Array): Float32Array {
    const n = frequencies.length;
    const magTotal = new Float32Array(n).fill(1.0);
    const mag = new Float32Array(n);
    const phase = new Float32Array(n);

    const filters = [this.eqHighpass, this.eqLow, this.eqMid, this.eqHigh];
    for (const f of filters) {
      if (f && typeof f.getFrequencyResponse === 'function') {
        f.getFrequencyResponse(
          frequencies as unknown as Float32Array<ArrayBuffer>,
          mag as unknown as Float32Array<ArrayBuffer>,
          phase as unknown as Float32Array<ArrayBuffer>,
        );
        for (let i = 0; i < n; i++) magTotal[i] *= mag[i];
      }
    }

    const db = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      db[i] = 20 * Math.log10(Math.max(1e-4, magTotal[i]));
    }
    return db;
  }
  public setRoutingMode(mode: EffectChainMode): void {
    this.routingMode = mode;
    if (this.params) this.updateParams(this.params);
  }
  public getRoutingMode(): EffectChainMode { return this.routingMode; }
  public setBypass(effect: string, bypassed: boolean): void {
    if (bypassed) this.bypassedEffects.add(effect);
    else this.bypassedEffects.delete(effect);
    if (this.params) this.updateParams(this.params);
  }
  public isBypassed(effect: string): boolean {
    return this.bypassedEffects.has(effect);
  }
  public killTail(): void {
    try { this.inputNode.disconnect(this.delayInput); } catch { /* detached */ }
    try { this.inputNode.disconnect(this.reverbInput); } catch { /* detached */ }
    try { this.delaySendInput.disconnect(this.delayInput); } catch { /* detached */ }
    try { this.reverbSendInput.disconnect(this.reverbInput); } catch { /* detached */ }
    try { this.delayFlutterOsc?.stop(); } catch { /* stopped */ }
    try { this.reverbLfo?.stop(); } catch { /* stopped */ }
    for (const node of this.wetNodes) {
      try { node.disconnect(); } catch { /* detached */ }
    }
    this.wetNodes = []; this.combFilters = []; this.delayFlutterOsc = null; this.delayFlutterGain = null; this.reverbLfo = null;
    this.convolverNode = null; this.convolverDamping = null; this.convolverGain = null; this.combTailGain = null;
    this.createWetGraph();
    if (this.params) this.updateParams(this.params);
  }
}
