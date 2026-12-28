import type { Mode } from './seed.ts'

export type PresetName = 'ambient' | 'pulse' | 'zen' | 'ethereal' | 'abyss' | 'crystal'

type Preset = {
  scale: number[]
  /** Bass and melody energy over time: level, swing and speed of each. */
  bass: [number, number, number]
  melody: [number, number, number]
  chime: { wave: OscillatorType; from: number; to: number }
}

export const presets: Record<PresetName, Preset> = {
  ambient: { scale: [110, 130.81, 146.83, 164.81, 196, 220], bass: [0.25, 0.15, 1.5], melody: [0.2, 0.15, 2.2], chime: { wave: 'sine', from: 0, to: 6 } },
  pulse: { scale: [65.41, 98, 130.81, 196, 261.63, 392], bass: [0.5, 0.5, 16], melody: [0.4, 0.4, 24], chime: { wave: 'square', from: 2, to: 6 } },
  zen: { scale: [174.61, 220, 261.63, 349.23, 440, 523.25], bass: [0.15, 0.15, 1.5], melody: [0.3, 0.3, 6], chime: { wave: 'sine', from: 3, to: 6 } },
  ethereal: { scale: [277.18, 329.63, 415.3, 493.88, 554.37, 659.25], bass: [0.1, 0.1, 0.8], melody: [0.6, 0.3, 4], chime: { wave: 'triangle', from: 0, to: 6 } },
  abyss: { scale: [32.7, 49, 65.41, 98, 130.81, 196], bass: [0.7, 0.3, 2], melody: [0.1, 0.1, 0.5], chime: { wave: 'sawtooth', from: 0, to: 3 } },
  crystal: { scale: [523.25, 587.33, 659.25, 783.99, 880, 1046.5], bass: [0.2, 0.1, 8], melody: [0.8, 0.2, 16], chime: { wave: 'sine', from: 3, to: 6 } },
}
export const presetNames = Object.keys(presets) as PresetName[]

export type SynthInput = {
  t: number
  mode: Mode
  x: number
  y: number
  energy: number
  gesture: number
  hand: { x: number; y: number }
  tone: number
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n))

export function noteFor(scale: number[], position: number) {
  return scale[Math.min(scale.length - 1, Math.floor(clamp01(position) * scale.length))]
}

/** Two oscillators through a filter and an echo, played by whatever moves the field. */
export class Synth {
  preset: PresetName = 'ambient'
  on = false
  private ctx: AudioContext | null = null
  private main!: OscillatorNode
  private sub!: OscillatorNode
  private filter!: BiquadFilterNode
  private voice!: GainNode
  private master!: DynamicsCompressorNode
  private analyser!: AnalyserNode
  private capture!: MediaStreamAudioDestinationNode
  private samples = new Uint8Array(1024)
  private silent = true

  /** Needs a user gesture the first time, as browsers require one before sound. */
  async wake() {
    if (!this.ctx) this.build()
    if (this.ctx!.state === 'suspended') await this.ctx!.resume()
  }

  private build() {
    const ctx = (this.ctx = new AudioContext())
    const gain = (value: number) => new GainNode(ctx, { gain: value })
    this.voice = gain(0)
    this.filter = new BiquadFilterNode(ctx, { type: 'lowpass', Q: 1.5, frequency: 800 })
    this.master = new DynamicsCompressorNode(ctx, { threshold: -14, ratio: 6, attack: 0.004, release: 0.2 })
    this.analyser = new AnalyserNode(ctx, { fftSize: 1024, smoothingTimeConstant: 0.6 })
    this.capture = new MediaStreamAudioDestinationNode(ctx)
    const delay = new DelayNode(ctx, { delayTime: 0.3 })
    const echo = gain(0.25)
    const subGain = gain(0.12)
    this.main = new OscillatorNode(ctx, { type: 'triangle', frequency: 220 })
    this.sub = new OscillatorNode(ctx, { type: 'sine', frequency: 110 })

    this.main.connect(this.filter).connect(this.voice)
    this.sub.connect(subGain).connect(this.voice)
    this.voice.connect(delay).connect(echo).connect(this.filter)
    this.voice.connect(this.master)
    this.master.connect(this.analyser).connect(ctx.destination)
    this.master.connect(this.capture)
    this.main.start()
    this.sub.start()
  }

  update(input: SynthInput, audible: boolean) {
    if (!this.ctx) return
    if (!this.on || !audible) {
      this.hush()
      return
    }
    this.silent = false
    const now = this.ctx.currentTime
    const { scale, bass, melody } = presets[this.preset]
    const bassEnergy = bass[0] + Math.sin(input.t * bass[2]) * bass[1]
    const melodyEnergy = melody[0] + Math.cos(input.t * melody[2]) * melody[1]
    const { mode, energy, gesture, hand, tone } = input

    const volume = mode === 'voice'
      ? Math.min(0.28, 0.012 + energy * 0.26)
      : Math.min(0.24, 0.018 + gesture * 1.8 + energy * 0.12 + bassEnergy * 0.08)
    this.voice.gain.setTargetAtTime(volume, now, 0.09)

    const lift = mode === 'vision' ? hand.x * 3.4 : mode === 'voice' ? (tone - 0.45) * 0.28 : 0
    const bend = mode === 'vision' ? hand.x * 0.16 : 0
    const note = noteFor(scale, input.x + lift + melodyEnergy * 0.2) * (1 + bend)
    this.main.frequency.setTargetAtTime(note, now, 0.1)
    this.sub.frequency.setTargetAtTime(note * 0.5, now, 0.14)

    const cutoff = mode === 'voice'
      ? 180 + energy * 4200 + tone * 900
      : 220 + (1 - input.y) * 2100 + Math.max(0, -hand.y) * 3600 + gesture * 1500 + bassEnergy * 1200
    this.filter.frequency.setTargetAtTime(Math.min(12000, cutoff), now, 0.12)
    this.filter.Q.setTargetAtTime(0.8 + energy * 8 + bassEnergy * 4, now, 0.16)
  }

  hush() {
    if (!this.ctx || this.silent) return
    this.silent = true
    this.voice.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05)
  }

  chime() {
    const { scale, chime } = presets[this.preset]
    const index = chime.from + Math.floor(Math.random() * (chime.to - chime.from))
    this.strike(scale[index] * 2, chime.wave, 0.09, 1.2)
  }

  /** One string of the page's own lines: `position` 0 is the lowest, 1 the highest. */
  pluck(position: number, strength: number) {
    this.strike(noteFor(presets[this.preset].scale, position), 'triangle', 0.03 + strength * 0.06, 0.9)
  }

  private strike(frequency: number, type: OscillatorType, level: number, seconds: number) {
    if (!this.on || !this.ctx || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    const osc = new OscillatorNode(this.ctx, { type, frequency })
    const gain = new GainNode(this.ctx, { gain: 0 })
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(level, now + 0.006)
    gain.gain.exponentialRampToValueAtTime(0.0008, now + seconds)
    osc.connect(gain).connect(this.master)
    osc.start(now)
    osc.stop(now + seconds + 0.05)
    osc.onended = () => gain.disconnect()
  }

  /** Time-domain samples of what is really coming out, or null while there is no sound. */
  waveform() {
    if (!this.ctx || !this.on) return null
    this.analyser.getByteTimeDomainData(this.samples)
    return this.samples
  }

  /** Always connected, so sound switched on halfway through a recording is in it. */
  get track() {
    return this.capture?.stream.getAudioTracks()[0]
  }
}
