import { ArrowDown02Icon, Cursor02Icon, Mic01Icon, TimeHalfPassIcon } from '@hugeicons/core-free-icons'
import { useEffect, useRef } from 'react'

import { harp } from '@/lib/strings'
import { Icon } from '@/ui/Icon'
import { useAurel } from '@/vendor/aurel'

const LINES = 36
/** Each bead hangs on one string: which one, and how far along. */
const beads = [
  { label: 'Voice', icon: Mic01Icon, line: 8, at: 0.13 },
  { label: 'Motion', icon: Cursor02Icon, line: 21, at: 0.9 },
  { label: 'Memory', icon: TimeHalfPassIcon, line: 29, at: 0.17 },
]

export function Hero() {
  const area = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const tags = useRef<Array<HTMLSpanElement | null>>([])

  useEffect(() => harp(canvas.current!, area.current!, {
    lines: LINES,
    ink: [18, 24, 23],
    openings: () => {
      const box = canvas.current!.getBoundingClientRect()
      const text = copy.current!.getBoundingClientRect()
      return [{ x: text.left - box.left + text.width / 2, y: text.top - box.top + text.height / 2, rx: text.width * 0.62, ry: text.height / 2 + 34 }]
    },
    onFrame: (heightAt, w) => beads.forEach((bead, i) => {
      const x = w * bead.at
      const tag = tags.current[i]
      if (tag) tag.style.transform = `translate3d(${x.toFixed(1)}px, ${heightAt(bead.line, x).toFixed(1)}px, 0) translate(-50%, -50%)`
    }),
  }), [])

  return (
    <section className="hero" ref={area} aria-labelledby="hero-title">
      <canvas ref={canvas} className="hero-strings" aria-hidden="true" />
      {beads.map((bead, i) => <Bead key={bead.label} {...bead} hold={node => { tags.current[i] = node }} />)}
      <div className="hero-copy" ref={copy}>
        <p className="kicker">Interactive sound art / 2026</p>
        <h1 id="hero-title" className="display">Your presence<br />becomes the <em>instrument.</em></h1>
        <p className="lede">A living visual field shaped by voice, gesture, and programmable memory. Nothing repeats exactly—because you never do.</p>
        <div className="actions">
          <a className="button button-ink" href="#experience">Enter project <Icon icon={ArrowDown02Icon} /></a>
          <a className="button button-quiet" href="#story">Discover the story</a>
        </div>
      </div>
      <div className="hero-index"><span>Scroll to compose</span><span className="num">01 / 04</span></div>
    </section>
  )
}

function Bead({ label, icon, hold }: { label: string; icon: typeof Mic01Icon; hold: (node: HTMLSpanElement | null) => void }) {
  const glass = useRef<HTMLSpanElement>(null)
  useAurel(glass)
  return (
    <span className="bead" ref={hold}>
      <span ref={glass} className="aurel-glass glass-light"><Icon icon={icon} size={16} />{label}</span>
    </span>
  )
}
