import { ArrowDown02Icon } from '@hugeicons/core-free-icons'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'

import { useInstrument } from '@/engine/store'
import { Icon } from '@/ui/Icon'
import { useAurel } from '@/vendor/aurel'

export function Nav() {
  const bar = useRef<HTMLElement>(null)
  const progress = useRef<HTMLElement>(null)
  const playing = useInstrument(s => s.playing)
  useAurel(bar)
  useEffect(() => {
    const context = gsap.context(() => {
      gsap.fromTo(progress.current, { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } })
    })
    return () => context.revert()
  }, [])
  return (
    <div className="nav-slot" data-away={playing ? '' : undefined}>
      <nav ref={bar} className="nav aurel-glass glass-light" aria-label="Primary navigation">
        <a className="brand" href="#top">ECHO / FIELD</a>
        <div className="nav-links">
          <a className="nav-link" href="#makers">About us</a>
          <a className="nav-link" href="#story">About project</a>
          <a className="button button-ink button-small" href="#experience">Enter project <Icon icon={ArrowDown02Icon} size={16} /></a>
        </div>
        <i className="nav-progress" ref={progress} aria-hidden="true" />
      </nav>
    </div>
  )
}
