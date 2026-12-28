import { hsla, targetTones, type PaletteName, type Tone } from './color.ts'
import { mulberry32, terrainFor, type Terrain } from './seed.ts'

export type FieldStyle = 'flow' | 'orbit' | 'constellation' | 'topography'

export type FieldParams = {
  seed: number
  palette: PaletteName
  custom: Tone[]
  style: FieldStyle
  density: number
  drift: number
  intensity: number
  lineWeight: number
  formScale: number
}

export type FieldInput = { x: number; y: number; energy: number; pressure: number; t: number }

type Particle = { x: number; y: number; vx: number; vy: number; size: number }
type Ripple = { x: number; y: number; radius: number; max: number; tone: Tone }

const TAU = Math.PI * 2
const MAX_PARTICLES = 700

/** Frame-rate independent easing: `rate` is the share covered in one 60 Hz frame. */
export const ease = (rate: number, frames: number) => 1 - Math.pow(1 - rate, frames)

/** Draws the living field. It knows nothing about the page around it. */
export class Field {
  private ctx: CanvasRenderingContext2D
  private width = 0
  private height = 0
  private particles: Particle[] = []
  private ripples: Ripple[] = []
  private terrain: Terrain = terrainFor(1)
  private seed = -1
  private tones: Tone[] = targetTones('prism', 0, [])
  private t = 0

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
  }

  resize(cssWidth: number, cssHeight: number, dpr: number) {
    const w = Math.max(1, Math.round(cssWidth * dpr))
    const h = Math.max(1, Math.round(cssHeight * dpr))
    this.width = cssWidth
    this.height = cssHeight
    if (this.canvas.width === w && this.canvas.height === h) return
    this.canvas.width = w
    this.canvas.height = h
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.ctx.fillStyle = '#04060a'
    this.ctx.fillRect(0, 0, cssWidth, cssHeight)
  }

  ripple(x: number, y: number) {
    this.ripples.push({ x, y, radius: 0, max: 100 + Math.random() * 80, tone: this.tones[Math.floor(Math.random() * 3)] })
    if (this.ripples.length > 6) this.ripples.shift()
  }

  draw(params: FieldParams, input: FieldInput, frames: number) {
    if (!this.width || !this.height) return
    if (params.seed !== this.seed) this.reseed(params.seed)
    this.t = input.t
    // The trails already soften the change. Easing the hue itself would pass through colours no palette has.
    this.tones = targetTones(params.palette, input.pressure, params.custom)

    const { ctx } = this
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = `rgba(4, 6, 10, ${ease(params.style === 'flow' ? 0.22 : 0.28, frames).toFixed(3)})`
    ctx.fillRect(0, 0, this.width, this.height)
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    if (params.style === 'orbit') this.orbit(params, input)
    else if (params.style === 'constellation') this.constellation(params)
    else if (params.style === 'topography') this.topography(params, input)
    else this.flow(params, input, frames)
    this.drawRipples(frames)
    ctx.restore()
  }

  /** A small copy for the saved-fields shelf. */
  thumbnail(width = 320) {
    const ratio = this.canvas.height / this.canvas.width
    const copy = document.createElement('canvas')
    copy.width = width
    copy.height = Math.max(1, Math.round(width * ratio))
    copy.getContext('2d')!.drawImage(this.canvas, 0, 0, copy.width, copy.height)
    return copy.toDataURL('image/jpeg', 0.72)
  }

  private reseed(seed: number) {
    this.seed = seed
    this.terrain = terrainFor(seed)
    const rand = mulberry32(seed ^ 0x9e3779b9)
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      x: rand(), y: rand(), vx: (rand() - 0.5) * 0.001, vy: (rand() - 0.5) * 0.001, size: 0.6 + rand() * 1.8,
    }))
  }

  private noise(x: number, y: number, drift: number) {
    const { phase: p, stretch: s } = this.terrain
    const t = this.t
    return Math.sin(x * 1.7 * s[0] + p[0] + Math.sin(y * 1.13 + p[1] + t * drift * 0.7))
      + Math.sin(y * 1.2 * s[1] + p[2] + x * 0.62 - t * drift * 0.5) * 0.7
      + Math.sin((x + y) * 2.4 * s[2] + p[3] + t * 0.08) * 0.4
  }

  private flow(p: FieldParams, input: FieldInput, frames: number) {
    const { ctx, width, height, tones, t } = this
    const cx = input.x * width
    const cy = input.y * height
    const lines = Math.floor(28 + p.density * 44)
    // At their defaults both of these are 1, which is the field as it was first drawn.
    const amp = height * (p.formScale / 0.72)
    const glowing = p.intensity / 0.72
    ctx.translate(-(input.x - 0.5) * 20, -(input.y - 0.5) * 20)

    for (let i = 0; i < lines; i++) {
      const base = (i + 1) / (lines + 1)
      ctx.beginPath()
      for (let s = -30; s <= width + 60; s += 8) {
        const reach = (s - cx) / (width * 0.2)
        const pull = Math.exp(-reach * reach) * Math.sin((s - cx) * 0.025 + t) * amp * 0.08
        const y = height * base
          + this.noise(s * 0.009, base * 4 + i * 0.11, p.drift) * amp * 0.065
          + Math.sin(s * 0.014 + t * (0.35 + input.energy * 0.7) + i) * amp * 0.025
          + pull * (0.4 + input.energy)
        if (s === -30) ctx.moveTo(s, y)
        else ctx.lineTo(s, y)
      }
      ctx.strokeStyle = hsla(tones[i % 3], 72, Math.min(0.9, (0.15 + input.energy * 0.3) * glowing))
      ctx.lineWidth = p.lineWeight * (i % 7 === 0 ? 1.5 : 0.6)
      ctx.stroke()
    }
    this.drawParticles(p, input, frames)
    this.glow(cx, cy, width * 0.15, 0.9, 0.44 * glowing)
  }

  private drawParticles(p: FieldParams, input: FieldInput, frames: number) {
    const { ctx, width, height, tones } = this
    const count = Math.floor(200 + p.density * 500)
    const pull = (0.0003 + input.energy * 0.001) * frames
    const friction = Math.pow(0.95, frames)
    for (let i = 0; i < count; i++) {
      const q = this.particles[i]
      const dx = input.x - q.x
      const dy = input.y - q.y
      const dist = Math.hypot(dx, dy)
      if (dist < 0.35) {
        q.vx += dx * (0.35 - dist) * pull
        q.vy += dy * (0.35 - dist) * pull
      }
      q.vx = (q.vx + (Math.random() - 0.5) * 0.0008 * frames) * friction
      q.vy = (q.vy + (Math.random() - 0.5) * 0.0008 * frames) * friction
      q.x = (q.x + q.vx * frames + 1) % 1
      q.y = (q.y + q.vy * frames + 1) % 1
      const alpha = Math.min(1, 1.2 - dist / 0.4)
      if (alpha <= 0) continue
      ctx.fillStyle = hsla(tones[i % 3], 75, alpha)
      ctx.fillRect(q.x * width, q.y * height, q.size, q.size)
    }
  }

  private orbit(p: FieldParams, input: FieldInput) {
    const { ctx, tones, t } = this
    const radius = Math.min(this.width, this.height) * p.formScale * 0.72
    const rings = Math.floor(12 + p.density * 26)
    ctx.translate(input.x * this.width, input.y * this.height)
    for (let ring = 0; ring < rings; ring++) {
      const r = radius * (0.12 + (ring / rings) * 0.9)
      ctx.beginPath()
      for (let i = 0; i <= 90; i++) {
        const a = (i / 90) * TAU
        const wave = this.noise(Math.cos(a) * 1.6 + ring * 0.1, Math.sin(a) * 1.6 + ring * 0.08, p.drift)
        const wobble = wave * radius * 0.018 + Math.sin(a * 3 + t * (0.6 + input.energy)) * radius * 0.012
        const x = Math.cos(a) * (r + wobble) * (1 + input.x * 0.12)
        const y = Math.sin(a) * (r + wobble) * (0.72 + input.y * 0.18)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = hsla(tones[ring % 3], 72, 0.12 + p.intensity * 0.22)
      ctx.lineWidth = p.lineWeight * (ring % 5 === 0 ? 1.6 : 0.7)
      ctx.stroke()
    }
    this.glow(0, 0, radius * 0.52, 0.32 + p.intensity * 0.2, 0.16)
    ctx.translate(-input.x * this.width, -input.y * this.height)
  }

  private constellation(p: FieldParams) {
    const { ctx, width, height, tones, t } = this
    const count = Math.min(260, Math.floor(90 + p.density * 180))
    const reach = Math.min(width, height) * 0.32 * p.formScale
    const wrap = (n: number) => (n + 1) % 1
    const nodes = Array.from({ length: count }, (_, i) => {
      const q = this.particles[(i * 3) % MAX_PARTICLES]
      return { x: wrap(q.x + Math.sin(t * 0.15 + i) * 0.012) * width, y: wrap(q.y + Math.cos(t * 0.12 + i * 0.7) * 0.012) * height }
    })
    ctx.lineWidth = p.lineWeight * 0.65
    for (let i = 0; i < count; i++) {
      const a = nodes[i]
      // Neighbours in the list are strangers in space, so look a few places ahead for one that is near.
      for (let j = i + 1; j < Math.min(count, i + 14); j++) {
        const b = nodes[j]
        if (Math.hypot(a.x - b.x, a.y - b.y) > reach) continue
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.strokeStyle = hsla(tones[i % 3], 72, 0.08 + p.intensity * 0.18)
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.fillStyle = hsla(tones[i % 3], 78, 0.26 + p.intensity * 0.5)
      ctx.arc(a.x, a.y, 0.8 + p.lineWeight * 1.2, 0, TAU)
      ctx.fill()
    }
  }

  private topography(p: FieldParams, input: FieldInput) {
    const { ctx, width, height, tones } = this
    const cx = input.x * width
    const cy = input.y * height
    const far = Math.hypot(width, height) * p.formScale
    const rings = Math.floor(18 + p.density * 35)
    for (let ring = 0; ring < rings; ring++) {
      const base = (far * (ring + 1)) / rings
      ctx.beginPath()
      for (let i = 0; i <= 140; i++) {
        const a = (i / 140) * TAU
        const r = base + this.noise(Math.cos(a) * 1.8 + ring * 0.14, Math.sin(a) * 1.8 - ring * 0.1, p.drift) * 18 * (0.4 + p.intensity)
        const x = cx + Math.cos(a) * r
        const y = cy + Math.sin(a) * r * 0.62
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = hsla(tones[ring % 3], 70, 0.1 + p.intensity * 0.2)
      ctx.lineWidth = p.lineWeight * (ring % 6 === 0 ? 1.45 : 0.65)
      ctx.stroke()
    }
  }

  private drawRipples(frames: number) {
    const { ctx } = this
    this.ripples = this.ripples.filter(rip => (rip.radius += 3.5 * frames) < rip.max)
    for (const rip of this.ripples) {
      const fade = 1 - rip.radius / rip.max
      for (const [scale, alpha, weight] of [[1, 0.6, 1.5], [0.95, 0.2, 4]]) {
        ctx.beginPath()
        ctx.arc(rip.x * this.width, rip.y * this.height, rip.radius * scale, 0, TAU)
        ctx.strokeStyle = hsla(rip.tone, 72, fade * alpha)
        ctx.lineWidth = weight
        ctx.stroke()
      }
    }
  }

  /** The painted square is as large as the gradient, so the light never ends in a straight edge. */
  private glow(x: number, y: number, radius: number, core: number, halo: number) {
    const light = this.ctx.createRadialGradient(x, y, 1, x, y, radius)
    light.addColorStop(0, `rgba(255, 246, 255, ${Math.min(1, core)})`)
    light.addColorStop(0.1, hsla(this.tones[0], 55, Math.min(0.8, halo)))
    light.addColorStop(1, 'rgba(0, 0, 0, 0)')
    this.ctx.fillStyle = light
    this.ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
  }
}
