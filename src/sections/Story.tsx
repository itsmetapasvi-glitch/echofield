import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect, useRef, useState } from 'react'

import { figure } from '@/lib/strings'
import { Heading } from '@/ui/Heading'

const chapters = [
  { badge: 'Inspiration', title: 'Art that notices you back.', text: 'Most digital art is something we only look at. We wanted to create an artwork that responds to the person experiencing it. Every interaction produces a different composition, so the work only exists while someone is using it.' },
  { badge: 'What it does', title: 'Voice, motion, and memory become material.', text: 'Move through the field, switch input modes, shape palette, density and drift, randomize a seed, save fields, export stills, and record the artwork evolving. Microphone strength changes its energy; hand direction changes its sound.' },
  { badge: 'How we built it', title: 'A browser becomes a studio.', text: 'HTML Canvas and JavaScript render every contour live. The Web Audio API translates sound into energy, hand tracking maps gesture to the field, seeded systems create distinct worlds, and local storage preserves the traces you choose to keep.' },
  { badge: 'Challenge', title: 'Making algorithms feel intentional.', text: 'We limited the visual language to flowing contours, particles, glow, and one cursor-orb. Every visible control teaches the visitor how their behavior changes the piece, keeping complexity expressive rather than arbitrary.' },
  { badge: 'What we learned', title: 'Technology can be the medium itself.', text: 'The interaction, algorithm, sound, and visitor all contribute to the final artwork. ECHO / FIELD could not exist as a traditional painting or static image—it must be generated in real time from human presence.' },
]
const last = chapters.length - 1

export function Story() {
  const section = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const at = { chapter: 0 }
    const stop = figure(canvas.current!, at, section.current!)
    const context = gsap.context(() => {
      ScrollTrigger.create({
        trigger: list.current,
        start: 'top center',
        end: 'bottom center',
        onUpdate: ({ progress }) => {
          // Whole numbers are the middles of the chapters. The figure holds around them and changes in between.
          const raw = Math.max(0, Math.min(last, progress * chapters.length - 0.5))
          const base = Math.min(last - 1, Math.floor(raw))
          at.chapter = base + gsap.utils.clamp(0, 1, (raw - base - 0.28) / 0.44)
          setActive(Math.round(raw))
        },
      })
    }, section)
    return () => {
      context.revert()
      stop()
    }
  }, [])

  return (
    <section className="story" id="story" ref={section} aria-labelledby="story-title">
      <div className="story-head">
        <p className="kicker">02 / About the project</p>
        <Heading id="story-title">Not an image.<br />A <em>relationship.</em></Heading>
        <p className="lede">Five layers of thinking behind a living instrument.</p>
      </div>
      <div className="story-body">
        <div className="story-figure" aria-hidden="true">
          <canvas ref={canvas} />
          <ol className="story-steps">{chapters.map((chapter, i) => <li key={chapter.badge} data-on={i === active ? '' : undefined} data-past={i < active ? '' : undefined} />)}</ol>
        </div>
        <div className="story-list" ref={list}>
          {chapters.map((chapter, i) => (
            <article key={chapter.badge} className="chapter" data-active={i === active ? '' : undefined}>
              <p className="chapter-badge"><span className="num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>{chapter.badge}</p>
              <h3>{chapter.title}</h3>
              <p>{chapter.text}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
