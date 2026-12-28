import {
  AiChat02Icon, AnchorIcon, ArrowRight02Icon, CloudIcon, Cursor02Icon, Diamond01Icon, FeatherIcon, HelpCircleIcon, Mic01Icon,
  PulseIcon, RecordIcon, SlidersHorizontalIcon, StopIcon, TimeHalfPassIcon, WavingHand01Icon, Yoga01Icon,
} from '@hugeicons/core-free-icons'
import type { IconSvgElement } from '@hugeicons/react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'

import { Switch } from '@/components/liquid-glass/controls/Switch'
import { instrument, label, live, modeLabels, presetNames } from '@/engine/instrument'
import { fieldNumber, type Mode } from '@/engine/seed'
import { useInstrument, type InstrumentState } from '@/engine/store'
import type { PresetName } from '@/engine/synth'
import { Inspector } from '@/sections/Inspector'
import { FieldNotes } from '@/sections/FieldNotes'
import { Dial } from '@/ui/Dial'
import { Icon } from '@/ui/Icon'
import { useLive } from '@/ui/useLive'
import { Waveform } from '@/ui/Waveform'
import { useAurel } from '@/vendor/aurel'

const inputs: Array<{ mode: Mode; code: string; icon: IconSvgElement; guide: string }> = [
  { mode: 'voice', code: 'mic.input', icon: Mic01Icon, guide: 'Mic level → volume + bloom' },
  { mode: 'motion', code: 'cursor.track', icon: Cursor02Icon, guide: 'Pointer speed → flow + tone' },
  { mode: 'memory', code: 'field.state', icon: TimeHalfPassIcon, guide: 'Memory mode → slow field evolution' },
  { mode: 'vision', code: 'hand.track', icon: WavingHand01Icon, guide: '← lower pitch · right raises · up brightens →' },
]
const presetIcons: Record<PresetName, IconSvgElement> = { ambient: CloudIcon, pulse: PulseIcon, zen: Yoga01Icon, ethereal: FeatherIcon, abyss: AnchorIcon, crystal: Diamond01Icon }

type Knob = 'density' | 'drift' | 'intensity' | 'lineWeight' | 'formScale'
const knobs: Array<{ key: Knob; label: string; min: number; max: number; step: number; initial: number }> = [
  { key: 'density', label: 'Density', min: 0.2, max: 1, step: 0.01, initial: 0.62 },
  { key: 'drift', label: 'Drift', min: 0, max: 1, step: 0.01, initial: 0.34 },
  { key: 'intensity', label: 'Intensity', min: 0.2, max: 1, step: 0.01, initial: 0.72 },
  { key: 'lineWeight', label: 'Line weight', min: 0.2, max: 1.8, step: 0.05, initial: 0.8 },
  { key: 'formScale', label: 'Form scale', min: 0.35, max: 1.2, step: 0.01, initial: 0.72 },
]

export default function Device({ onReady }: { onReady: () => void }) {
  const device = useRef<HTMLDivElement>(null)
  const inspector = useInstrument(s => s.inspector)
  // The device's lights follow the pressure scale. Set only when the band changes, since it restyles everything inside.
  useLive(({ pressure }) => {
    const band = pressure < 0.34 ? 'low' : pressure < 0.68 ? 'mid' : 'high'
    if (device.current && device.current.dataset.band !== band) device.current.dataset.band = band
  })
  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: device.current,
      start: 'top 40%',
      end: 'bottom 45%',
      onToggle: ({ isActive }) => useInstrument.setState({ playing: isActive }),
    })
    onReady()
    return () => trigger.kill()
    // Runs once: the device never changes place in the page.
  }, [])
  return (
    <div className="device" ref={device} data-band="low">
      <TopBar />
      <div className="device-main" data-inspector={inspector ? '' : undefined}>
        <Screen />
        <Inspector />
      </div>
      <Deck />
      <Transport />
      <p className="sr-only" id="field-help">Move your pointer through the field. Select an input channel. Allow microphone access to let your voice shape the artwork. Vision mode uses the webcam preview and tracks your hand landmarks with smoothing. With the field focused, the arrow keys move through it and Space strikes it.</p>
    </div>
  )
}

function TopBar() {
  const { status, sound, inspector, recording, assistant } = usePick('status', 'sound', 'inspector', 'recording', 'assistant')
  const [notes, setNotes] = useState(false)
  return (
    <div className="topbar">
      <p className="topbar-name">ECHO / FIELD</p>
      <p className="status" role="status" data-recording={recording ? '' : undefined}><i aria-hidden="true" />{status}</p>
      <div className="topbar-actions">
        <button type="button" className="button button-plain" onClick={() => setNotes(true)}><Icon icon={HelpCircleIcon} /><span>How it works</span></button>
        <button type="button" className="button button-plain" aria-expanded={assistant} aria-controls="assistant-panel" onClick={() => useInstrument.setState({ assistant: !assistant })}><Icon icon={AiChat02Icon} /><span>AI assistant</span></button>
        <button type="button" className="button button-plain" aria-pressed={inspector} aria-controls="inspector" onClick={() => useInstrument.setState({ inspector: !inspector })}><Icon icon={SlidersHorizontalIcon} /><span>Inspector</span></button>
        <div className="sound"><Switch size="md" labelSide="left" color="#ff7a00" label={`Sound: ${sound ? 'On' : 'Off'}`} checked={sound} onChange={on => instrument.setSound(on)} /></div>
      </div>
      <FieldNotes open={notes} onOpenChange={setNotes} />
    </div>
  )
}

function Screen() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const orb = useRef<HTMLDivElement>(null)
  const { seed, started, hud, mode } = usePick('seed', 'started', 'hud', 'mode')
  useEffect(() => instrument.mount(canvas.current!), [])
  // The orb has to keep up with the field, so it is moved every frame.
  useEffect(() => {
    let raf = 0
    const follow = () => {
      raf = requestAnimationFrame(follow)
      const box = canvas.current
      if (!orb.current || !box) return
      orb.current.style.transform = `translate3d(${(live.x * box.clientWidth).toFixed(1)}px, ${(live.y * box.clientHeight).toFixed(1)}px, 0)`
      orb.current.toggleAttribute('data-locked', live.locked)
    }
    const sight = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf)
      if (entry.isIntersecting) follow()
    })
    sight.observe(canvas.current!)
    return () => {
      cancelAnimationFrame(raf)
      sight.disconnect()
    }
  }, [])

  const place = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height] as const
  }
  const keys = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 0.12 : 0.05
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
    if (moves[event.key]) instrument.nudge(...moves[event.key])
    else if (event.key === ' ' || event.key === 'Enter') instrument.strike()
    else return
    event.preventDefault()
  }

  return (
    <div className="screen" data-started={started ? '' : undefined}>
      <canvas ref={canvas} className="screen-canvas" aria-hidden="true" />
      <div
        className="screen-touch"
        role="application"
        tabIndex={started ? 0 : -1}
        aria-label="A generative visual field responding to sound and movement"
        aria-describedby="field-help"
        onPointerMove={event => instrument.point(...place(event))}
        onPointerDown={event => {
          instrument.point(...place(event))
          instrument.strike(...place(event))
        }}
        onKeyDown={keys}
      />
      <div className="orb" ref={orb} aria-hidden="true"><span>Locked</span></div>
      <p className="screen-tag num">Field {fieldNumber(seed)}</p>
      <Hint />
      {hud && <Hud key={mode} />}
      {!started && <Welcome />}
    </div>
  )
}

function Hint() {
  const ref = useRef<HTMLParagraphElement>(null)
  useLive(({ hint }) => {
    const node = ref.current
    if (!node) return
    if (hint && node.textContent !== hint) node.textContent = hint
    node.toggleAttribute('data-on', hint !== '')
  })
  return <p className="screen-hint" ref={ref} />
}

function Hud() {
  const root = useRef<HTMLDListElement>(null)
  useAurel(root)
  useLive(values => {
    const cells = root.current?.querySelectorAll<HTMLElement>('[data-cell]')
    if (!cells) return
    cells[0].textContent = values.tracker
    cells[1].textContent = `${Math.round(values.confidence * 100)}%`
    cells[2].textContent = `${values.fps} FPS`
    cells[3].textContent = `${String(Math.round(values.energy * 100)).padStart(2, '0')}%`
    root.current!.style.setProperty('--confidence', values.confidence.toFixed(2))
  }, 125)
  return (
    <dl className="hud aurel-glass" ref={root}>
      <div><dt>Tracker status</dt><dd data-cell /></div>
      <div className="hud-confidence"><dt>Confidence</dt><dd className="num" data-cell /></div>
      <div><dt>Engine speed</dt><dd className="num" data-cell /></div>
      <div><dt>Input energy</dt><dd className="num" data-cell /></div>
    </dl>
  )
}

function Welcome() {
  return (
    <div className="welcome">
      <p className="welcome-mark">ECHO / FIELD</p>
      <h3 className="display">Give your attention<br /><em>a shape.</em></h3>
      <p>A living instrument for making art from voice, motion, and memory. Move through the field. Nothing repeats exactly.</p>
      <button type="button" className="button button-light" onClick={() => instrument.begin()}>Enter the field <Icon icon={ArrowRight02Icon} /></button>
      <p className="welcome-note">Microphone access is optional</p>
    </div>
  )
}

function Deck() {
  const state = usePick('mode', 'preset', 'sound', 'density', 'drift', 'intensity', 'lineWeight', 'formScale')
  return (
    <div className="deck">
      <div className="keys" role="group" aria-label="Input channel">
        {inputs.map((input, i) => (
          <button type="button" key={input.mode} className="key" aria-pressed={state.mode === input.mode} onClick={() => void instrument.setMode(input.mode)}>
            <span className="key-top"><Icon icon={input.icon} size={22} /><span className="num" aria-hidden="true">{`0${i + 1}`}</span></span>
            <span className="key-name">{modeLabels[input.mode]}</span>
            <span className="key-code">&lt; {input.code} &gt;</span>
          </button>
        ))}
      </div>
      <div className="pads" role="group" aria-label="Preset">
        {presetNames.map(name => (
          <button type="button" key={name} className="pad" aria-pressed={state.sound && state.preset === name} data-chosen={state.preset === name ? '' : undefined} onClick={() => instrument.setPreset(name)}>
            <Icon icon={presetIcons[name]} size={18} />{label(name)}
          </button>
        ))}
      </div>
      <div className="dials">
        {knobs.map(({ key, ...knob }) => (
          <Dial key={key} {...knob} value={state[key]} onChange={value => {
            instrument.touch()
            useInstrument.setState({ [key]: value })
          }} />
        ))}
      </div>
    </div>
  )
}

function Transport() {
  const { seed, phrase, mode, recording } = usePick('seed', 'phrase', 'mode', 'recording')
  return (
    <div className="transport">
      <p className="transport-field">Field <b className="num">{fieldNumber(seed)}</b></p>
      <Waveform label="Live waveform" />
      <div className="phrase">
        <span>Live phrase</span>
        <p aria-live="polite">{phrase}</p>
        <small>{inputs.find(input => input.mode === mode)!.guide}</small>
      </div>
      <div className="transport-actions">
        <button type="button" className="button button-record" aria-pressed={recording} onClick={() => void instrument.toggleRecording()}><Icon icon={recording ? StopIcon : RecordIcon} />{recording ? 'Stop' : 'Record'}</button>
        <button type="button" className="button button-ink" onClick={() => instrument.newField()}>Begin a new field <Icon icon={ArrowRight02Icon} /></button>
      </div>
    </div>
  )
}

/** Selects some of the state; a component re-renders only when one of these changes. */
function usePick<K extends keyof InstrumentState>(...keys: K[]) {
  return useInstrument(useShallow(state => Object.fromEntries(keys.map(key => [key, state[key]])) as Pick<InstrumentState, K>))
}
