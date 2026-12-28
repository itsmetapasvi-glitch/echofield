/** Everything that is derived from a seed: the field's shape, its number and its phrase. */

export type Mode = 'voice' | 'motion' | 'memory' | 'vision'

export const FIRST_SEED = 731984512

export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let r = Math.imul(a ^ (a >>> 15), 1 | a)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export const newSeed = () => Math.floor(Math.random() * 900000000) + 100000000

export const fieldNumber = (seed: number) => String(Math.floor(seed % 1000)).padStart(3, '0')

/** Phase and frequency offsets that give each seed its own terrain. */
export type Terrain = { phase: [number, number, number, number]; stretch: [number, number, number] }

export function terrainFor(seed: number): Terrain {
  const rand = mulberry32(seed)
  const phase = () => rand() * Math.PI * 2
  const stretch = () => 0.78 + rand() * 0.5
  return { phase: [phase(), phase(), phase(), phase()], stretch: [stretch(), stretch(), stretch()] }
}

const subjects = ['the quiet', 'your focus', 'this digital space', 'the frequency', 'a line', 'the trace', 'the seed', 'every voice', 'an echo', 'the light']
const verbs = ['remembers', 'bends toward', 'shapes', 'echoes', 'vibrates in', 'dissolves into', 'floats through', 'weaves', 'transforms', 'absorbs']
const objects = ['the room', 'attention', 'a modern memory', 'the flow', 'the color', 'the electric light', 'infinite patterns', 'the digital air', 'the canvas', 'pure space']
const adjectives: Record<Mode, string> = { voice: 'vocal', vision: 'watching', motion: 'moving', memory: 'remembered' }

/** The adjective goes after the article, so it reads "the moving room", not "moving the room". */
export function phraseFor(seed: number, mode: Mode) {
  const rand = mulberry32(seed ^ 0x5f3759df)
  const pick = (list: string[]) => list[Math.floor(rand() * list.length)]
  const subject = pick(subjects)
  const verb = pick(verbs)
  const object = pick(objects)
  const [, article = '', noun] = /^(the |a )?(.*)$/.exec(object)!
  return `${subject} ${verb} ${article}${adjectives[mode]} ${noun}`
}
