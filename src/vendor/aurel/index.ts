import './liquid-glass.css'
import './liquid-glass.js'

import { useEffect, type RefObject } from 'react'

type Aurel = { mount(element: Element): () => void }

/** Aurel's lens bends whatever the browser paints behind it, live canvases included. */
export function useAurel(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active || !ref.current) return
    return (window as unknown as { AurelGlass: Aurel }).AurelGlass.mount(ref.current)
  }, [ref, active])
}
