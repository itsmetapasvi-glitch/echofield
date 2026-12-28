import assert from 'node:assert/strict'
import { test } from 'node:test'

import { interpret } from '../src/engine/assistant.ts'
import { hexToTone } from '../src/engine/color.ts'
import { phraseFor, terrainFor } from '../src/engine/seed.ts'
import { noteFor, presets } from '../src/engine/synth.ts'

test('every example prompt does what its chip says', () => {
  assert.deepEqual(interpret('Set colors to Cyan & Magenta', 1).action, { type: 'palette', palette: 'custom', colors: ['#00e5ff', '#ff2d55', '#a855f7'] })
  assert.deepEqual(interpret('Switch mode to HAND tracking', 1).action, { type: 'mode', mode: 'vision' })
  assert.deepEqual(interpret('Play Cyber Pulse sound preset', 1).action, { type: 'preset', preset: 'pulse' })
  assert.match(interpret('Who created ECHO FIELD?', 1).text, /Tapasvi.*Suhas/)
  assert.deepEqual(interpret('Change visual form to Orbit', 1).action, { type: 'style', style: 'orbit' })
})

test('words inside other words are not commands', () => {
  assert.equal(interpret('has anyone been hundred percent bored', 1).action, undefined)
  assert.equal(interpret('is it platform independent', 1).action, undefined)
})

test('ambient is a sound unless colour is asked about', () => {
  assert.deepEqual(interpret('play ambient', 1).action, { type: 'preset', preset: 'ambient' })
  assert.deepEqual(interpret('ambient palette', 1).action, { type: 'palette', palette: 'lime', colors: undefined })
})

test('song links get an honest answer', () => {
  const reply = interpret('load https://www.youtube.com/watch?v=abc', 1)
  assert.equal(reply.action, undefined)
  assert.match(reply.text, /can’t load/)
})

test('a seed always gives the same terrain, and another seed another one', () => {
  assert.deepEqual(terrainFor(42), terrainFor(42))
  assert.notDeepEqual(terrainFor(42), terrainFor(43))
})

test('phrases keep the adjective behind the article', () => {
  for (let seed = 1; seed < 400; seed++) assert.doesNotMatch(phraseFor(seed, 'motion'), /moving (the|a) /)
})

test('the whole scale can be reached', () => {
  const { scale } = presets.ambient
  assert.equal(noteFor(scale, 0), scale[0])
  assert.equal(noteFor(scale, 0.99), scale.at(-1))
  assert.equal(noteFor(scale, 5), scale.at(-1))
})

test('grey has no hue', () => {
  assert.equal(hexToTone('#808080').s, 0)
  assert.equal(hexToTone('#ff0000').h, 0)
})
