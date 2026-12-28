import { Cancel01Icon } from '@hugeicons/core-free-icons'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { lazy, Suspense, useEffect, useState } from 'react'

import { remember } from '@/engine/store'
import { Heading } from '@/ui/Heading'
import { Icon } from '@/ui/Icon'

const load = () => import('@/sections/Device')
const Device = lazy(load)

export function InstrumentSection() {
  // The instrument and its glass are the heavy half of the page. They arrive once the first screen has settled.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const start = () => void load().then(() => setReady(true))
    const timer = setTimeout(start, 600)
    return () => clearTimeout(timer)
  }, [])
  const waiting = <div className="device device-waiting" />
  return (
    <section className="experience" id="experience" aria-labelledby="experience-title">
      <div className="experience-head">
        <p className="kicker">03 / The instrument</p>
        <Heading id="experience-title">Now make the field<br /><em>your own.</em></Heading>
        <p className="lede">Turn sound on. Choose MIC for audio-reactive energy or HAND to conduct pitch and brightness with movement.</p>
      </div>
      <MobileNote />
      {ready ? <Suspense fallback={waiting}><Device onReady={() => ScrollTrigger.refresh()} /></Suspense> : waiting}
    </section>
  )
}

function MobileNote() {
  const [shown, setShown] = useState(() => {
    try {
      return matchMedia('(pointer: coarse)').matches && !localStorage.getItem('echo-mobile-dismissed')
    } catch {
      return false
    }
  })
  if (!shown) return null
  return (
    <aside className="mobile-note" aria-label="Optimal Experience">
      <div><h3>Optimal Experience</h3><p>ECHO / FIELD is heavily interactive and is highly recommended to be opened on a PC.</p></div>
      <button type="button" className="button button-quiet" onClick={() => {
        remember('echo-mobile-dismissed', 1)
        setShown(false)
      }}>Continue anyway <Icon icon={Cancel01Icon} size={16} /></button>
    </aside>
  )
}
