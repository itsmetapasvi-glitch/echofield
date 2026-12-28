import { hexToTone, paletteLabels, type PaletteName } from './color.ts'
import { ease, Field, type FieldStyle } from './field.ts'
import { HandTracker } from './hand.ts'
import { Mic } from './mic.ts'
import { newSeed, phraseFor, type Mode } from './seed.ts'
import { persistSaved, remember, useInstrument, type SavedField } from './store.ts'
import { presetNames, Synth, type PresetName } from './synth.ts'

const { getState: get, setState: set } = useInstrument
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const IDLE_AFTER = 4000

export const styleLabels: Record<FieldStyle, string> = { flow: 'Flow', orbit: 'Orbit', constellation: 'Stars', topography: 'Topo' }
export const modeLabels: Record<Mode, string> = { voice: 'Voice', motion: 'Motion', memory: 'Memory', vision: 'Hand' }
const modeStatus: Record<Mode, string> = { voice: 'Listening', motion: 'Tracking', memory: 'Remembering', vision: 'Hand tracking' }

/** Values that change every frame. The page reads them at its own pace instead of re-rendering 60 times a second. */
export const live = {
  x: 0.5, y: 0.5, energy: 0, pressure: 0, confidence: 0, fps: 60,
  tracker: 'Idle', hint: 'move through the field', locked: false, t: 0,
}

/** Connects the inputs, the drawing and the sound. One per page. */
class Instrument {
  readonly synth = new Synth()
  private mic = new Mic()
  private hand = new HandTracker(tracker => get().tracker !== tracker && set({ tracker }))
  private field: Field | null = null
  private observers: Array<() => void> = []
  private video: HTMLVideoElement | null = null
  private overlay: HTMLCanvasElement | null = null
  private recorder: MediaRecorder | null = null
  private raf = 0
  private last = 0
  private visible = false
  private aim = { x: 0.5, y: 0.5 }
  private touched = performance.now()
  private ghost = 0
  /** Steered by Auto-ghost. It plays softer than a person does, so the loud colours stay theirs. */
  private drifting = false
  private pressure = 0
  private wave = { frames: 0, since: 0 }
  private custom = { key: '', tones: get().customColors.map(hexToTone) }
  private slow = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.35 : 1

  mount(canvas: HTMLCanvasElement) {
    const field = (this.field = new Field(canvas))
    const box = canvas.parentElement!
    const fit = () => field.resize(box.clientWidth, box.clientHeight, Math.min(2, devicePixelRatio || 1))
    fit()
    const size = new ResizeObserver(fit)
    size.observe(box)
    const sight = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting
      this.run()
    })
    sight.observe(box)
    const onVisibility = () => (document.hidden ? this.synth.hush() : this.run())
    document.addEventListener('visibilitychange', onVisibility)
    this.observers = [() => size.disconnect(), () => sight.disconnect(), () => document.removeEventListener('visibilitychange', onVisibility)]
    return () => {
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.observers.forEach(stop => stop())
      this.recorder?.state === 'recording' && this.recorder.stop()
      this.mic.stop()
      this.hand.stop(this.video, this.overlay)
      this.synth.hush()
      this.field = null
    }
  }

  attachCamera(video: HTMLVideoElement | null, overlay: HTMLCanvasElement | null) {
    this.video = video
    this.overlay = overlay
  }

  // Inputs -----------------------------------------------------------------

  touch() {
    this.touched = performance.now()
  }

  /** x and y run from 0 to 1 across the field. Memory and Hand steer themselves. */
  point(x: number, y: number) {
    this.touch()
    const { mode } = get()
    if (mode === 'memory' || mode === 'vision') return
    this.aim = { x: clamp01(x), y: clamp01(y) }
    live.hint = ''
  }

  nudge(dx: number, dy: number) {
    this.point(this.aim.x + dx, this.aim.y + dy)
  }

  strike(x = this.aim.x, y = this.aim.y) {
    if (get().mode === 'memory') return
    this.touch()
    this.field?.ripple(x, y)
    this.synth.chime()
  }

  begin() {
    remember('echo-started', 1)
    set({ started: true })
    void this.setMode('motion')
  }

  async setMode(mode: Mode) {
    this.touch()
    if (mode !== 'voice') this.mic.stop()
    if (mode !== 'vision') this.hand.stop(this.video, this.overlay)
    if (mode === 'memory') this.aim = { x: live.x, y: live.y }
    set({ mode, status: modeStatus[mode], phrase: phraseFor(get().seed, mode) })

    if (mode === 'voice' && !(await this.mic.start())) this.fallBack('Motion ready')
    if (mode === 'vision') {
      const ready = this.video && this.overlay && (await this.hand.start(this.video, this.overlay))
      if (!ready) this.fallBack('Vision unavailable')
    }
  }

  /** Without a microphone or camera the field still answers the pointer. */
  private fallBack(status: string) {
    set({ mode: 'motion', status, phrase: phraseFor(get().seed, 'motion') })
  }

  // Sound ------------------------------------------------------------------

  setSound(on: boolean) {
    this.touch()
    this.synth.on = on
    if (on) void this.synth.wake()
    else this.synth.hush()
    set({ sound: on })
    this.run()
  }

  setPreset(preset: PresetName) {
    this.synth.preset = preset
    this.setSound(true)
    set({ preset, status: `Preset: ${label(preset)}` })
    this.synth.chime()
  }

  // Field ------------------------------------------------------------------

  newField(seed = newSeed()) {
    this.touch()
    set({ seed, phrase: phraseFor(seed, get().mode), status: 'New field' })
    live.hint = ''
  }

  setPalette(palette: PaletteName) {
    this.touch()
    set({ palette, status: 'Palette shifted' })
  }

  setCustomColor(index: number, color: string) {
    this.touch()
    set(state => ({ customColors: state.customColors.map((old, i) => (i === index ? color : old)) }))
  }

  setStyle(style: FieldStyle) {
    this.touch()
    set({ style, status: `${styleLabels[style]} form` })
  }

  setAutopilot(autopilot: boolean) {
    set({ autopilot })
    if (get().mode !== 'memory') return
    this.aim = { x: live.x, y: live.y }
    set({ status: autopilot ? 'Memory drifting' : 'Memory held' })
  }

  save() {
    if (!this.field) return
    const { seed, palette, style, intensity, lineWeight, formScale, density, drift, customColors, saved } = get()
    const entry: SavedField = { image: this.field.thumbnail(), seed, palette, visualStyle: style, intensity, lineWeight, formScale, density, drift, customColors }
    const next = [entry, ...saved].slice(0, 6)
    if (persistSaved(next)) set({ saved: next, status: 'Field saved' })
    else set({ status: 'Storage full: export it instead' })
  }

  load(field: SavedField) {
    this.touch()
    const { mode, customColors } = get()
    set({
      seed: field.seed,
      palette: field.palette in paletteLabels ? field.palette : 'prism',
      style: field.visualStyle && field.visualStyle in styleLabels ? field.visualStyle : 'flow',
      intensity: field.intensity ?? 0.72,
      lineWeight: field.lineWeight ?? 0.8,
      formScale: field.formScale ?? 0.72,
      density: field.density,
      drift: field.drift,
      customColors: field.customColors ?? customColors,
      phrase: phraseFor(field.seed, mode),
      status: 'Field loaded',
    })
  }

  exportPng() {
    this.field?.canvas.toBlob(blob => {
      if (!blob) return
      download(`echo-field-${get().seed}.png`, blob)
      set({ status: 'PNG ready' })
    }, 'image/png')
  }

  async toggleRecording() {
    if (this.recorder?.state === 'recording') return this.recorder.stop()
    const canvas = this.field?.canvas
    const type = typeof MediaRecorder === 'undefined' ? undefined
      : ['video/webm;codecs=vp9,opus', 'video/webm', 'video/mp4'].find(kind => MediaRecorder.isTypeSupported(kind))
    if (!canvas?.captureStream || !type) return set({ status: 'Record unavailable' })

    await this.synth.wake().catch(() => {})
    const picture = canvas.captureStream(30)
    const tracks = [...picture.getVideoTracks(), ...(this.synth.track ? [this.synth.track] : [])]
    const chunks: Blob[] = []
    const { seed } = get()
    const recorder = (this.recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: type }))
    recorder.ondataavailable = event => event.data.size && chunks.push(event.data)
    recorder.onstop = () => {
      picture.getTracks().forEach(track => track.stop())
      download(`echo-field-${seed}.${type.includes('mp4') ? 'mp4' : 'webm'}`, new Blob(chunks, { type }))
      set({ recording: false, status: 'Recording saved' })
    }
    recorder.start(1000)
    set({ recording: true, status: 'Recording' })
    this.run()
  }

  /** Samples for the waveform: the microphone in Voice, else the synth, else nothing. */
  samples() {
    if (get().mode === 'voice' && this.mic.live) return this.mic.samples
    return this.synth.waveform()
  }

  // Loop -------------------------------------------------------------------

  private get needed() {
    return this.visible || get().recording
  }

  private run() {
    if (!this.needed) this.synth.hush()
    if (this.raf || !this.needed || !this.field) return
    this.last = this.wave.since = performance.now()
    this.wave.frames = 0
    this.raf = requestAnimationFrame(this.frame)
  }

  private frame = (now: number) => {
    this.raf = 0
    if (!this.field || !this.needed) return this.synth.hush()
    this.raf = requestAnimationFrame(this.frame)
    // On very fast screens every other refresh is enough: the eye gains nothing past about 150 a second.
    if (now - this.last < 5.5) return

    // Frames are counted in 60ths of a second, so a 144 Hz screen does not play everything faster.
    const frames = Math.min(4, Math.max(0, (now - this.last) / (1000 / 60)))
    this.last = now
    if (!frames) return
    const state = get()
    const { mode } = state
    live.t += 0.012 * frames * this.slow

    this.mic.read(frames)
    this.hand.smoothing = state.smoothing
    this.hand.threshold = state.threshold
    this.hand.settle(frames)
    this.steer(mode, state.autopilot, now, frames)

    const gap = Math.hypot(this.aim.x - live.x, this.aim.y - live.y)
    const k = ease(0.08, frames)
    live.x += (this.aim.x - live.x) * k
    live.y += (this.aim.y - live.y) * k

    const input = mode === 'voice' ? clamp01(this.mic.level * 3.2 + this.mic.peak * 0.35)
      : mode === 'vision' ? clamp01(this.hand.confidence * 0.25 + this.hand.motion.speed * 7)
      : clamp01(gap * 18) * (this.drifting ? 0.45 : 1)
    this.pressure += (input - this.pressure) * ease(0.1, frames)
    const share = mode === 'voice' ? 0.68 : mode === 'vision' ? 0.58 : 0.24
    const energy = 0.16 + Math.abs(Math.sin(live.t * 0.7)) * 0.16 + input * share + state.drift * 0.12

    const key = state.customColors.join()
    if (key !== this.custom.key) this.custom = { key, tones: state.customColors.map(hexToTone) }
    this.field.draw({ ...state, custom: this.custom.tones }, { x: live.x, y: live.y, energy, pressure: this.pressure, t: live.t }, frames)
    this.synth.update({
      t: live.t, mode, x: live.x, y: live.y, energy: input, tone: this.mic.tone, hand: this.hand.motion,
      gesture: mode === 'vision' ? this.hand.motion.speed : gap,
    }, !document.hidden)

    this.report(mode, gap, input, now)
  }

  private steer(mode: Mode, autopilot: boolean, now: number, frames: number) {
    this.drifting = false
    if (mode === 'vision') {
      if (this.hand.locked) {
        this.aim = { ...this.hand.target }
        live.hint = ''
        this.touch()
      }
      return
    }
    if (mode === 'memory' && !autopilot) {
      live.hint = 'Memory held / Auto-ghost off'
      return
    }
    if (!autopilot || (mode !== 'memory' && now - this.touched < IDLE_AFTER)) return
    this.drifting = true
    this.ghost += 0.006 * frames * this.slow
    const g = this.ghost
    this.aim = {
      x: 0.5 + Math.sin(g * 1.3) * 0.35 + Math.sin(g * 2.7) * 0.1,
      y: 0.5 + Math.cos(g * 1.1) * 0.35 + Math.sin(g * 2.9) * 0.1,
    }
    live.hint = mode === 'memory' ? 'Memory / Auto-ghost' : 'Autopilot / Ghost mode'
  }

  private report(mode: Mode, gap: number, input: number, now: number) {
    this.wave.frames++
    if (now - this.wave.since >= 1000) {
      live.fps = Math.round((this.wave.frames * 1000) / (now - this.wave.since))
      this.wave = { frames: 0, since: now }
    }
    live.energy = input
    live.pressure = this.pressure
    live.locked = mode === 'vision' && this.hand.locked
    if (mode === 'voice') {
      live.tracker = this.mic.level > 0.02 ? 'Active' : 'Listening'
      live.confidence = clamp01(this.mic.level * 3.5)
    } else if (mode === 'vision') {
      live.tracker = this.hand.locked ? (this.hand.lost ? 'Holding' : 'Locked') : 'Searching'
      live.confidence = this.hand.confidence
    } else if (mode === 'motion') {
      live.tracker = gap > 0.005 ? 'Tracking' : 'Active'
      live.confidence = clamp01(0.6 + gap * 12)
    } else {
      live.tracker = 'Stable'
      live.confidence = 0.85 + Math.sin(live.t * 2) * 0.05
    }
  }
}

export const label = (word: string) => word[0].toUpperCase() + word.slice(1)

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = Object.assign(document.createElement('a'), { download: name, href: url })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export const instrument = new Instrument()
export { presetNames }
