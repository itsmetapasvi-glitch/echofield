import { paletteLabels, type PaletteName } from './color.ts'
import type { FieldStyle } from './field.ts'
import type { Mode } from './seed.ts'
import type { PresetName } from './synth.ts'

export type Action =
  | { type: 'palette'; palette: PaletteName; colors?: string[] }
  | { type: 'mode'; mode: Mode }
  | { type: 'preset'; preset: PresetName }
  | { type: 'style'; style: FieldStyle }
  | { type: 'randomize' }

export type Reply = { action?: Action; text: string }

/** Whole words only: "created" is not "red" and "transform" is not "form". */
const has = (text: string, ...words: string[]) => new RegExp(`\\b(?:${words.join('|')})\\b`).test(text)

const colorSets: Array<[string[], string[]]> = [
  [['cyan', 'magenta', 'pink'], ['#00e5ff', '#ff2d55', '#a855f7']],
  [['green', 'lime', 'emerald'], ['#10b981', '#a3e635', '#06b6d4']],
  [['yellow', 'gold', 'orange', 'fire', 'red'], ['#ff9500', '#ffcc00', '#ff3b30']],
  [['blue', 'ocean'], ['#007aff', '#5856d6', '#34c759']],
  [['purple', 'violet'], ['#a855f7', '#00e5ff', '#ff2d55']],
]

const modes: Array<[Mode, string[], string]> = [
  ['voice', ['voice', 'mic', 'microphone', 'audio'], 'Speak or make sound into your mic.'],
  ['vision', ['vision', 'camera', 'hands?', 'gestures?'], 'Move your hand in front of your camera.'],
  ['memory', ['memory', 'drift'], 'The field will slowly drift through state memory.'],
  ['motion', ['motion', 'cursor', 'mode'], 'Move your cursor across the screen.'],
]
const modeNames: Record<Mode, string> = { voice: 'Voice', motion: 'Motion', memory: 'Memory', vision: 'Hand' }

const sounds: Array<[PresetName, string[], string]> = [
  ['pulse', ['pulse', 'cyber'], 'Activated **Cyber Pulse** audio preset! The soundwaves are now pulsing to rhythmic bass.'],
  ['zen', ['zen', 'deep'], 'Activated **Deep Zen** audio preset! Enjoy meditative bell chimes and sub-bass contours.'],
  ['ethereal', ['ethereal'], 'Activated **Ethereal** audio preset!'],
  ['abyss', ['abyss'], 'Activated **Abyss** audio preset!'],
  ['crystal', ['crystal'], 'Activated **Crystal** audio preset!'],
  ['ambient', ['ambient', 'ether'], 'Activated **Ambient Ether** audio preset! Pentatonic synth frequency field active.'],
]

const styles: Array<[FieldStyle, string[], string]> = [
  ['orbit', ['orbit'], 'Orbit'],
  ['constellation', ['stars?', 'constellation'], 'Stars'],
  ['topography', ['topo', 'topography'], 'Topo'],
  ['flow', ['flow'], 'Flow'],
]

/** Reads a request and says what to do about it. `seed` is only quoted when a new field is asked for. */
export function interpret(input: string, seed: number): Reply {
  const text = input.toLowerCase()

  if (/https?:\/\/|youtu\.?be/.test(text)) {
    return { text: 'I can’t load songs from links. Pick one of the six sound presets instead: **Ambient**, **Pulse**, **Zen**, **Ethereal**, **Abyss** or **Crystal**.' }
  }

  const sound = sounds.find(([, words]) => has(text, ...words))
  const colorWord = has(text, 'colors?', 'colours?', 'palettes?', 'hues?')
  // "Ambient" names both a palette and a sound. It is the palette only when colour is what was asked about.
  const named: PaletteName | undefined = has(text, 'pressure', 'prism') ? 'prism' : has(text, 'peak') ? 'violet' : colorWord && has(text, 'ambient') ? 'lime' : undefined
  const colors = colorSets.find(([words]) => has(text, ...words))?.[1]
  if (named || colors || colorWord) {
    const palette = named ?? 'custom'
    return {
      action: { type: 'palette', palette, colors: named ? undefined : (colors ?? colorSets[4][1]) },
      text: `I’ve updated the soundwave visual palette to **${paletteLabels[palette]}**! Watch the contour lines shift color.`,
    }
  }

  if (sound) return { action: { type: 'preset', preset: sound[0] }, text: sound[2] }

  const mode = modes.find(([, words]) => has(text, ...words))
  if (mode) return { action: { type: 'mode', mode: mode[0] }, text: `Switched input channel to **${modeNames[mode[0]]}** mode! ${mode[2]}` }

  if (has(text, 'presets?', 'songs?', 'music', 'sounds?')) {
    return { text: 'Pick from six sound presets: **Ambient**, **Pulse**, **Zen**, **Ethereal**, **Abyss** or **Crystal**.' }
  }

  const style = styles.find(([, words]) => has(text, ...words))
  if (style) return { action: { type: 'style', style: style[0] }, text: `Changed visual contour form to **${style[2]}**!` }

  if (has(text, 'random', 'randomi[sz]e', 'new field', 'seed')) {
    return { action: { type: 'randomize' }, text: `Generated a **new field state** (Seed: ${seed})! No two fields ever resolve into the exact same image.` }
  }
  if (has(text, 'who', 'creators?', 'created', 'authors?', 'tapasvi', 'suhas')) {
    return { text: '**ECHO / FIELD** was created by **Tapasvi** (Art Direction, Experience & Visual System) and **Suhas** (Creative Code, Systems & Sound) for Hack the Arts 2026.' }
  }
  if (has(text, 'tech', 'technology', 'built', 'how it works', 'code', 'canvas')) {
    return { text: 'The field is built with pure HTML5 Canvas 2D, Web Audio API frequency analysis, and MediaPipe Hands for camera tracking. The interface around it is React.' }
  }
  if (has(text, 'what is', 'about', 'project', 'story', 'hack')) {
    return { text: '**ECHO / FIELD** is a browser-native visual instrument for making art from attention. Rather than rendering pre-made images, every contour and particle is generated live using HTML Canvas 2D, Web Audio API, and MediaPipe gesture tracking.' }
  }
  return { text: 'I’ve analyzed your prompt! You can ask me to change soundwave colors (e.g. *“Set colors to cyan & pink”*), change modes (*“Switch to HAND mode”*), or play sound presets (*“Play Cyber Pulse”*). What would you like to adjust?' }
}
