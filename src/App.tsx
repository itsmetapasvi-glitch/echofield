import { useEffect } from 'react'

import { mountScroll } from '@/lib/scroll'
import { Assistant } from '@/sections/Assistant'
import { Footer } from '@/sections/Footer'
import { Hero } from '@/sections/Hero'
import { InstrumentSection } from '@/sections/Instrument'
import { Makers } from '@/sections/Makers'
import { Nav } from '@/sections/Nav'
import { Story } from '@/sections/Story'

export function App() {
  useEffect(mountScroll, [])
  return (
    <>
      <a className="skip" href="#experience">Enter project</a>
      <Nav />
      <main id="top">
        <Hero />
        <Makers />
        <Story />
        <InstrumentSection />
      </main>
      <Footer />
      <Assistant />
    </>
  )
}
