import { Cancel01Icon, FloppyDiskIcon, Image01Icon, ShuffleIcon } from '@hugeicons/core-free-icons'
import { useEffect, useRef } from 'react'

import { GlassTabs } from '@/components/liquid-glass'
import { RangeSlider } from '@/components/liquid-glass/controls/RangeSlider'
import { Switch } from '@/components/liquid-glass/controls/Switch'
import { paletteLabels, type PaletteName } from '@/engine/color'
import type { FieldStyle } from '@/engine/field'
import { instrument, styleLabels } from '@/engine/instrument'
import { useInstrument } from '@/engine/store'
import { Icon } from '@/ui/Icon'

export function Inspector() {
  const state = useInstrument()
  const video = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  useEffect(() => instrument.attachCamera(video.current, overlay.current), [])

  return (
    <aside className="inspector" id="inspector" aria-label="Field inspector" hidden={!state.inspector} data-lenis-prevent data-mode={state.mode}>
      <div className="inspector-head">
        <h3>Inspector</h3>
        <button type="button" className="icon-button" aria-label="Close inspector" onClick={() => useInstrument.setState({ inspector: false })}><Icon icon={Cancel01Icon} /></button>
      </div>

      <section className="panel panel-tracking">
        <div className="panel-head"><h4>Hand tracking</h4><span>{state.tracker}</span></div>
        <div className="tracking" aria-label="Live tracking preview" role="group">
          <video ref={video} autoPlay muted playsInline />
          <canvas ref={overlay} aria-hidden="true" />
        </div>
      </section>

      <section className="panel">
        <h4>Field form</h4>
        <GlassTabs
          aria-label="Field form"
          className="form-tabs"
          value={state.style}
          onValueChange={(style: FieldStyle) => instrument.setStyle(style)}
          options={(Object.keys(styleLabels) as FieldStyle[]).map(value => ({ value, label: styleLabels[value] }))}
        />
      </section>

      <section className="panel">
        <h4>Palette</h4>
        <div className="palettes" role="group" aria-label="Palette">
          {(Object.keys(paletteLabels) as PaletteName[]).map(name => (
            <button type="button" key={name} aria-pressed={state.palette === name} onClick={() => instrument.setPalette(name)}>
              <span className={`swatch swatch-${name}`} style={name === 'custom' ? { background: `linear-gradient(90deg, ${state.customColors.map((color, i) => `${color} ${i * 33.4}% ${(i + 1) * 33.3}%`).join()})` } : undefined} />
              {paletteLabels[name]}
            </button>
          ))}
        </div>
        {state.palette === 'custom' && (
          <div className="custom-colors">
            {state.customColors.map((color, i) => <input key={i} type="color" value={color} aria-label={`Color ${i + 1}`} onChange={event => instrument.setCustomColor(i, event.target.value)} />)}
          </div>
        )}
      </section>

      <section className="panel panel-row">
        <div><h4>Seed</h4><strong className="num">{state.seed}</strong></div>
        <button type="button" className="button button-quiet button-small" onClick={() => instrument.newField()}><Icon icon={ShuffleIcon} size={16} />Randomize</button>
      </section>

      <section className="panel">
        <div className="panel-head"><h4>Saved fields</h4><span className="num">{state.saved.length} / 06</span></div>
        {state.saved.length > 0 && (
          <ul className="saved">
            {state.saved.map((field, i) => (
              <li key={`${field.seed}-${i}`}>
                <button type="button" title={`Load field ${field.seed}`} onClick={() => instrument.load(field)}><img src={field.image} alt={`Saved field ${i + 1}`} width={320} height={200} /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="panel-actions">
          <button type="button" className="button button-quiet button-small" onClick={() => instrument.save()}><Icon icon={FloppyDiskIcon} size={16} />Save field</button>
          <button type="button" className="button button-quiet button-small" onClick={() => instrument.exportPng()}><Icon icon={Image01Icon} size={16} />Export PNG</button>
        </div>
      </section>

      <section className="panel panel-settings">
        <h4>Tracking &amp; engine settings</h4>
        <RangeSlider label="Smoothing (EMA)" size="sm" color="#121817" min={0.01} max={0.5} step={0.01} value={state.smoothing} onChange={smoothing => useInstrument.setState({ smoothing })} />
        <RangeSlider label="Motion threshold" size="sm" color="#121817" min={5} max={50} step={1} value={state.threshold} onChange={threshold => useInstrument.setState({ threshold })} />
        <Switch size="sm" labelSide="left" color="#121817" label="Show HUD overlay" checked={state.hud} onChange={hud => useInstrument.setState({ hud })} />
        <Switch size="sm" labelSide="left" color="#121817" label="Auto-ghost mode" checked={state.autopilot} onChange={on => instrument.setAutopilot(on)} />
      </section>
    </aside>
  )
}
