/** The field is drawn in hue and saturation; lightness belongs to each drawing. */
export type Tone = { h: number; s: number }
export type PaletteName = 'prism' | 'violet' | 'lime' | 'custom'

const tones = (...hues: number[]): Tone[] => hues.map(h => ({ h, s: 90 }))

export const paletteLabels: Record<PaletteName, string> = { prism: 'Pressure', violet: 'Peak', lime: 'Ambient', custom: 'Custom' }

const ambient = tones(188, 194, 202)
const warm = tones(32, 24, 42)
const peak = tones(350, 356, 8)
const palettes = { violet: tones(350, 8, 32), lime: ambient }

export function hexToTone(hex: string): Tone {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const range = max - min
  // Greys have no hue. Without this they all came out red.
  if (range < 0.02) return { h: 0, s: 0 }
  const h = max === r ? (g - b) / range + (g < b ? 6 : 0) : max === g ? (b - r) / range + 2 : (r - g) / range + 4
  return { h: Math.round(h * 60), s: Math.round(35 + Math.min(1, range / Math.max(max, 0.01)) * 60) }
}

export function targetTones(palette: PaletteName, pressure: number, custom: Tone[]): Tone[] {
  if (palette === 'custom') return custom
  if (palette !== 'prism') return palettes[palette]
  return pressure < 0.34 ? ambient : pressure < 0.68 ? warm : peak
}

export const hsla = (tone: Tone, light: number, alpha: number) => `hsla(${tone.h.toFixed(1)}, ${tone.s.toFixed(0)}%, ${light}%, ${alpha.toFixed(3)})`
