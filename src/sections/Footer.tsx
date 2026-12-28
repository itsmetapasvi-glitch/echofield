import { ArrowUp02Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef } from 'react'

import { harp } from '@/lib/strings'
import { Icon } from '@/ui/Icon'

export function Footer() {
  const area = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => harp(canvas.current!, area.current!, { lines: 12, ink: [18, 24, 23], alpha: 0.5 }), [])
  return (
    <footer className="footer">
      <div className="footer-strings" ref={area}><canvas ref={canvas} aria-hidden="true" /></div>
      <p className="footer-mark display">ECHO / FIELD</p>
      <div className="footer-row">
        <p>A living instrument for making art from attention.</p>
        <span>Built by Tapasvi + Suhas / 2026</span>
        <a className="button button-quiet" href="#top">Back to signal <Icon icon={ArrowUp02Icon} /></a>
      </div>
    </footer>
  )
}
