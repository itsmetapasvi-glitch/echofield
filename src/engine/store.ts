import { create } from 'zustand'

import type { PaletteName } from './color.ts'
import type { FieldStyle } from './field.ts'
import type { TrackerLabel } from './hand.ts'
import { FIRST_SEED, type Mode } from './seed.ts'
import type { PresetName } from './synth.ts'

export type SavedField = {
  image: string
  seed: number
  palette: PaletteName
  visualStyle?: FieldStyle
  intensity?: number
  lineWeight?: number
  formScale?: number
  density: number
  drift: number
  customColors?: string[]
}

export type InstrumentState = {
  mode: Mode
  status: string
  phrase: string
  palette: PaletteName
  customColors: string[]
  style: FieldStyle
  density: number
  drift: number
  intensity: number
  lineWeight: number
  formScale: number
  seed: number
  sound: boolean
  preset: PresetName
  inspector: boolean
  recording: boolean
  saved: SavedField[]
  hud: boolean
  autopilot: boolean
  smoothing: number
  threshold: number
  tracker: TrackerLabel
  started: boolean
  assistant: boolean
  /** True while the instrument fills the window, when the page's own chrome steps aside. */
  playing: boolean
}

const SAVED = 'echo-fields'

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as T
  } catch {
    return fallback
  }
}

/** False when the browser refuses, for instance because its storage is full or blocked. */
export function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const persistSaved = (fields: SavedField[]) => remember(SAVED, fields)

const stored = read<unknown>(SAVED, [])

export const useInstrument = create<InstrumentState>(() => ({
  mode: 'motion',
  status: 'Idle',
  phrase: 'move through the quiet',
  palette: 'prism',
  customColors: ['#00e5ff', '#ff9500', '#ff2d55'],
  style: 'flow',
  density: 0.62,
  drift: 0.34,
  intensity: 0.72,
  lineWeight: 0.8,
  formScale: 0.72,
  seed: FIRST_SEED,
  sound: false,
  preset: 'ambient',
  inspector: true,
  recording: false,
  saved: Array.isArray(stored) ? (stored as SavedField[]).filter(f => f && typeof f.seed === 'number' && typeof f.image === 'string').slice(0, 6) : [],
  hud: true,
  autopilot: !matchMedia('(prefers-reduced-motion: reduce)').matches,
  smoothing: 0.08,
  threshold: 18,
  tracker: 'Searching',
  assistant: false,
  playing: false,
  started: read<number>('echo-started', 0) === 1,
}))
