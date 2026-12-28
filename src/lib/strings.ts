import gsap from 'gsap'

import { instrument } from '@/engine/instrument'

/**
 * The page's own strings: the same lines the instrument draws, used as its material.
 * They part around words and around the pointer, and ring when something crosses them.
 */

export type Opening = { x: number; y: number; rx: number; ry: number }
type StringState = { amp: number; at: number; phase: number; color: Rgb }

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
const smooth = (n: number) => n * n * (3 - 2 * n)

type Rgb = [number, number, number]
const LOW: Rgb = [0, 176, 206]
const MID: Rgb = [255, 128, 0]
const HIGH: Rgb = [255, 45, 85]
const PALE: Rgb = [214, 226, 222]

/** Colours only ever fade in and out of the page's own ink. Mixed with each other they turn to mud. */
const blend = (from: Rgb, to: Rgb, k: number): Rgb => [lerp(from[0], to[0], k), lerp(from[1], to[1], k), lerp(from[2], to[2], k)]
const rgba = (c: Rgb, alpha: number) => `rgba(${c[0] | 0}, ${c[1] | 0}, ${c[2] | 0}, ${alpha.toFixed(3)})`

/** A canvas that only works while it is on screen, on the page's one clock. */
function stage(canvas: HTMLCanvasElement, draw: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, time: number) => void) {
  const ctx = canvas.getContext('2d')!
  let w = 0
  let h = 0
  let ticking = false
  const paint = (dt: number, time: number) => {
    ctx.clearRect(0, 0, w, h)
    draw(ctx, w, h, dt, time)
  }
  const tick = (time: number, delta: number) => paint(Math.min(50, delta) / 1000, time)
  const fit = () => {
    const dpr = Math.min(2, devicePixelRatio || 1)
    w = canvas.clientWidth
    h = canvas.clientHeight
    canvas.width = Math.max(1, Math.round(w * dpr))
    canvas.height = Math.max(1, Math.round(h * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    paint(0, 0)
  }
  const size = new ResizeObserver(fit)
  size.observe(canvas)
  const sight = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === ticking) return
    ticking = entry.isIntersecting
    if (ticking) gsap.ticker.add(tick)
    else gsap.ticker.remove(tick)
  })
  sight.observe(canvas)
  return () => {
    size.disconnect()
    sight.disconnect()
    gsap.ticker.remove(tick)
  }
}

type HarpOptions = {
  lines: number
  ink: Rgb
  alpha?: number
  /** Where the strings have to make room, in canvas pixels. */
  openings?: (w: number, h: number) => Opening[]
  /** Called each frame with the height of any point on any string, for things that hang on them. */
  onFrame?: (heightAt: (line: number, x: number) => number, w: number, h: number) => void
}

/** Horizontal strings across an area. Moving over them plucks them. */
export function harp(canvas: HTMLCanvasElement, area: HTMLElement, { lines, ink, alpha = 0.34, openings, onFrame }: HarpOptions) {
  const strings: StringState[] = Array.from({ length: lines }, () => ({ amp: 0, at: 0.5, phase: 0, color: LOW }))
  const pointer = { x: 0, y: 0, px: 0, py: 0, inside: 0, target: 0, seen: false }
  let holes: Opening[] = []
  let size = { w: 0, h: 0 }
  let measured = 0

  const rest = (i: number) => (size.h * (i + 0.5)) / lines
  const part = (y: number, x: number, o: Opening, strength = 1) => {
    const u = (x - o.x) / o.rx
    const gap = o.ry * strength * Math.exp(-u * u * u * u)
    const d = y - o.y
    return o.y + (d < 0 ? -1 : 1) * Math.sqrt(d * d + gap * gap)
  }
  const heightAt = (i: number, x: number) => {
    let y = rest(i)
    for (const hole of holes) y = part(y, x, hole)
    if (pointer.inside > 0.01) y = part(y, x, { x: pointer.x, y: pointer.y, rx: 110, ry: 34 }, pointer.inside)
    const s = strings[i]
    if (s.amp > 0.05) {
      const u = x / size.w
      const shape = u < s.at ? u / Math.max(0.02, s.at) : (1 - u) / Math.max(0.02, 1 - s.at)
      y += Math.sin(s.phase) * s.amp * Math.sin((Math.PI / 2) * clamp01(shape))
    }
    return y
  }

  const move = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const x = event.clientX - box.left
    const y = event.clientY - box.top
    if (pointer.seen && !reduced.matches) {
      const speed = Math.min(1, Math.hypot(x - pointer.px, y - pointer.py) / 60)
      let sounded = 0
      for (let i = 0; i < lines; i++) {
        const line = rest(i)
        if ((pointer.py - line) * (y - line) >= 0) continue
        const s = strings[i]
        s.amp = Math.min(26, s.amp + 5 + speed * 18)
        s.at = clamp01(x / size.w)
        s.phase = y > pointer.py ? 0.4 : Math.PI + 0.4
        s.color = speed < 0.3 ? LOW : speed < 0.75 ? MID : HIGH
        if (sounded++ < 3) instrument.synth.pluck(1 - i / lines, speed)
      }
    }
    if (!pointer.seen) Object.assign(pointer, { x, y })
    Object.assign(pointer, { px: x, py: y, seen: true, target: 1 })
  }
  const leave = () => {
    pointer.target = 0
    pointer.seen = false
  }
  area.addEventListener('pointermove', move)
  area.addEventListener('pointerleave', leave)

  const stop = stage(canvas, (ctx, w, h, dt, time) => {
    // Text can grow after the fonts arrive, so its place is looked up again twice a second.
    if (w !== size.w || h !== size.h || !dt || time - measured > 0.5) {
      size = { w, h }
      holes = openings?.(w, h) ?? []
      measured = time
    }
    const k = 1 - Math.exp(-dt * 14)
    pointer.x = lerp(pointer.x, pointer.px, k)
    pointer.y = lerp(pointer.y, pointer.py, k)
    pointer.inside = lerp(pointer.inside, pointer.target, 1 - Math.exp(-dt * 8))
    const breath = reduced.matches ? 0 : 1
    for (let i = 0; i < lines; i++) {
      const s = strings[i]
      s.amp *= Math.exp(-dt * 2.4)
      s.phase += dt * (26 + (1 - i / lines) * -8)
      ctx.beginPath()
      for (let x = 0; x <= w + 12; x += 12) {
        const y = heightAt(i, x) + Math.sin(x * 0.004 + i * 0.35 + time * 0.5) * 2.2 * breath
        if (x === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      const ringing = clamp01(s.amp / 7)
      ctx.strokeStyle = rgba(blend(ink, s.color, ringing), alpha + ringing * (1 - alpha))
      ctx.lineWidth = 1 + ringing * 0.9
      ctx.stroke()
    }
    onFrame?.(heightAt, w, h)
  })
  return () => {
    area.removeEventListener('pointermove', move)
    area.removeEventListener('pointerleave', leave)
    stop()
  }
}

/** Two waves, one from each side, that make a third where they meet. `gain` is each side's strength. */
export function duet(canvas: HTMLCanvasElement, gain: { left: number; right: number }, ink: Rgb) {
  const now = { left: 0.4, right: 0.4 }
  return stage(canvas, (ctx, w, h, dt, time) => {
    const t = reduced.matches ? 1 : time
    const k = 1 - Math.exp(-dt * 5)
    now.left = lerp(now.left, gain.left, dt ? k : 1)
    now.right = lerp(now.right, gain.right, dt ? k : 1)
    const wash = ctx.createLinearGradient(0, 0, w, 0)
    wash.addColorStop(0, rgba(blend(ink, LOW, 0.4 + now.left * 0.6), 0.9))
    wash.addColorStop(0.3, rgba(ink, 0.5))
    wash.addColorStop(0.5, rgba(blend(ink, HIGH, clamp01((now.left + now.right) * 0.8)), 0.95))
    wash.addColorStop(0.7, rgba(ink, 0.5))
    wash.addColorStop(1, rgba(blend(ink, MID, 0.4 + now.right * 0.6), 0.9))
    ctx.strokeStyle = wash
    ctx.lineWidth = 1.1
    const lines = 22
    for (let i = 0; i < lines; i++) {
      const v = i / (lines - 1) - 0.5
      ctx.beginPath()
      for (let x = 0; x <= w + 8; x += 8) {
        const u = x / w
        const left = now.left * (1 - smooth(clamp01((u - 0.35) / 0.45)))
        const right = now.right * smooth(clamp01((u - 0.2) / 0.45))
        const y = Math.sin(u * 26 - t * 1.6 + v * 2.2) * left + Math.sin(u * 19 + t * 1.3 - v * 2.2) * right
        // Bound at both ends, loose in the middle.
        const spread = 0.24 + 0.76 * Math.sin(Math.PI * u) ** 2
        const py = h / 2 + v * h * 0.62 * spread + y * h * 0.15
        if (x === 0) ctx.moveTo(x, py)
        else ctx.lineTo(x, py)
      }
      ctx.stroke()
    }
  })
}

type Vec = [number, number]
type Shape = (u: number, v: number, i: number, t: number, look: Vec) => Vec
const TAU = Math.PI * 2
const FIGURE_LINES = 44

/** One figure per chapter, all drawn with the same 44 lines. Coordinates run from -1 to 1. */
const figures: Shape[] = [
  // 01 It looks back: lids that part, and an iris that follows the pointer.
  (u, v, i, t, look) => {
    if (i % 4 === 3) {
      const r = 0.05 + (i / FIGURE_LINES) * 0.33
      return [look[0] * 0.3 + Math.cos(u * TAU) * r, look[1] * 0.14 + Math.sin(u * TAU) * r]
    }
    const x = (u - 0.5) * 2.1
    const d = (v - 0.5) * 1.5
    const gap = 0.46 * Math.exp(-(x * x * x * x) / 0.24) * (0.97 + Math.sin(t * 0.9) * 0.03)
    return [x, (d < 0 ? -1 : 1) * Math.sqrt(d * d + gap * gap)]
  },
  // 02 Voice, motion, memory: a burst of sound, a path, and a trace that repeats.
  (u, v, i, t) => {
    const x = (u - 0.5) * 2
    const band = i % 3
    const w = Math.floor(i / 3) / (FIGURE_LINES / 3)
    if (band === 0) return [x, -0.58 + Math.sin(u * 46 + t * 3) * 0.24 * Math.exp(-((x + 0.1) ** 2) * 5) * (0.2 + w) + (w - 0.5) * 0.05]
    if (band === 1) return [x, Math.sin(u * 7 + t * 0.7 + w * 1.4) * 0.17 + (w - 0.5) * 0.12]
    const step = Math.floor(u * 6)
    const inside = u * 6 - step
    return [x, 0.58 - Math.sin(Math.PI * inside) ** 2 * 0.3 * w * (1 - step * 0.13)]
  },
  // 03 A browser becomes a studio: windows inside windows, going back into the room.
  (u, v, i, t) => {
    const depth = v ** 1.5
    const s = 0.1 + depth * 0.86
    const a = u * 4
    const side = Math.min(3, Math.floor(a))
    const f = a - side
    const corner: Vec[] = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]
    const px = lerp(corner[side][0], corner[side + 1][0], f)
    const py = lerp(corner[side][1], corner[side + 1][1], f)
    const sway = (1 - depth) * 0.16
    return [px * s + Math.sin(t * 0.4) * sway, py * s * 0.68 + Math.cos(t * 0.33) * sway * 0.5]
  },
  // 04 Intention: one ellipse, turned by one rule.
  (u, v, _i, t) => {
    const a = u * TAU
    const turn = v * Math.PI + t * 0.06
    const x = Math.cos(a) * 0.92
    const y = Math.sin(a) * 0.3
    return [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)]
  },
  // 05 The medium itself: every line in one wave.
  (u, v, _i, t) => {
    const x = (u - 0.5) * 2.1
    const hold = Math.exp(-x * x * 1.4)
    return [x, Math.sin(u * 9 + t * 0.9 + v * 0.9) * 0.5 * hold + Math.sin(u * 4 - t * 0.5 + v * 2.4) * 0.2 * hold]
  },
]

/** What each chapter's lines are coloured by. */
const thirds = (n: number) => [LOW, MID, HIGH][Math.min(2, n)]
const figureColors: Array<(v: number, i: number) => Rgb> = [
  (_v, i) => (i % 4 === 3 ? MID : PALE),
  (_v, i) => thirds(i % 3),
  v => blend(LOW, PALE, 1 - v * 0.8),
  () => MID,
  v => thirds(Math.floor(v * 3)),
]

/** Draws the chapter figure. `at.chapter` runs from 0 to 4; between two whole numbers one figure becomes the next. */
export function figure(canvas: HTMLCanvasElement, at: { chapter: number }, area: HTMLElement) {
  const look: Vec = [0, 0]
  const aim: Vec = [0, 0]
  const move = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    aim[0] = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / (box.width / 2)))
    aim[1] = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / (box.height / 2)))
  }
  area.addEventListener('pointermove', move)
  const stop = stage(canvas, (ctx, w, h, dt, time) => {
    const t = reduced.matches ? 1 : time
    const k = 1 - Math.exp(-dt * 7)
    look[0] = lerp(look[0], aim[0], k)
    look[1] = lerp(look[1], aim[1], k)
    const chapter = Math.max(0, Math.min(figures.length - 1, at.chapter))
    const index = Math.min(figures.length - 2, Math.floor(chapter))
    const local = chapter - index
    const scale = Math.min(w / 2.2, h / 1.75)
    ctx.translate(w / 2, h / 2)
    ctx.lineWidth = 1.15
    for (let i = 0; i < FIGURE_LINES; i++) {
      const v = i / (FIGURE_LINES - 1)
      // Each line leaves a little after the one before it.
      const mix = smooth(clamp01((local - v * 0.35) / 0.65))
      ctx.beginPath()
      for (let p = 0; p <= 112; p++) {
        const u = p / 112
        const a = mix < 1 ? figures[index](u, v, i, t, look) : null
        const b = mix > 0 ? figures[index + 1](u, v, i, t, look) : null
        const x = a && b ? lerp(a[0], b[0], mix) : (a ?? b)![0]
        const y = a && b ? lerp(a[1], b[1], mix) : (a ?? b)![1]
        if (p === 0) ctx.moveTo(x * scale, y * scale)
        else ctx.lineTo(x * scale, y * scale)
      }
      ctx.strokeStyle = rgba(blend(figureColors[index](v, i), figureColors[index + 1](v, i), mix), 0.4 + v * 0.45)
      ctx.stroke()
    }
    ctx.translate(-w / 2, -h / 2)
  })
  return () => {
    area.removeEventListener('pointermove', move)
    stop()
  }
}
