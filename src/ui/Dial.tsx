import { useRef, type KeyboardEvent, type PointerEvent } from 'react'

type DialProps = { label: string; value: number; min: number; max: number; step: number; initial: number; onChange: (value: number) => void }

const SWEEP = 270
const TICKS = 28
const TRAVEL = 170
const KEYS: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }

/**
 * A rotary control. The tick arc comes from the 21st.dev Rotary Dial by lumesec; the drag is
 * relative, as on audio gear: up or right turns it up, Shift turns it finely, and a double click resets it.
 */
export function Dial({ label, value, min, max, step, initial, onChange }: DialProps) {
  const drag = useRef<{ id: number; x: number; y: number; value: number } | null>(null)
  const share = (value - min) / (max - min)
  const set = (next: number) => onChange(Number(Math.min(max, Math.max(min, Math.round(next / step) * step)).toFixed(2)))

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || drag.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, value }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const from = drag.current
    if (!from || from.id !== event.pointerId) return
    const reach = ((event.clientX - from.x) + (from.y - event.clientY)) / TRAVEL
    const next = from.value + reach * (max - min) * (event.shiftKey ? 0.2 : 1)
    // Keep the start in step with the pointer at the ends, so turning back answers at once.
    drag.current = { ...from, x: event.clientX, y: event.clientY, value: Math.min(max, Math.max(min, next)) }
    set(next)
  }
  const up = () => {
    drag.current = null
  }
  const key = (event: KeyboardEvent) => {
    const next = event.key === 'Home' ? min : event.key === 'End' ? max : event.key in KEYS ? value + KEYS[event.key] * step : null
    if (next === null) return
    event.preventDefault()
    set(next)
  }

  return (
    <div className="dial">
      <div
        className="dial-face"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={value.toFixed(2)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onDoubleClick={() => onChange(initial)}
      >
        <svg viewBox="0 0 80 80" aria-hidden="true">
          {Array.from({ length: TICKS + 1 }, (_, i) => (
            <line key={i} x1="40" y1="2" x2="40" y2="8" transform={`rotate(${(i / TICKS) * SWEEP - SWEEP / 2} 40 40)`} data-lit={i / TICKS <= share + 0.001 ? '' : undefined} />
          ))}
        </svg>
        <span className="dial-knob" style={{ transform: `rotate(${share * SWEEP - SWEEP / 2}deg)` }}><i /></span>
      </div>
      <span className="dial-label">{label}</span>
      <output className="num">{value.toFixed(2)}</output>
    </div>
  )
}
