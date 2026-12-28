import { useEffect, useRef } from 'react'

import { duet } from '@/lib/strings'
import { Heading } from '@/ui/Heading'

const makers = [
  {
    side: 'left' as const, number: 'A / 01', monogram: 'TM', name: 'Tapasvi',
    text: 'Tapasvi shaped the creative direction, interaction language, and visual system—turning abstract ideas about attention into an experience people can feel and play.',
    roles: ['Art direction', 'Experience', 'Concept'],
  },
  {
    side: 'right' as const, number: 'A / 02', monogram: 'SS', name: 'Suhas',
    text: 'Co-built the technology behind the field, translating live input into expressive motion and helping the instrument behave with intention rather than randomness.',
    roles: ['Creative code', 'Systems', 'Sound'],
  },
]

export function Makers() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const gain = useRef({ left: 0.45, right: 0.45 })
  useEffect(() => duet(canvas.current!, gain.current, [18, 24, 23]), [])
  return (
    <section className="makers" id="makers" aria-labelledby="makers-title">
      <div className="makers-head">
        <p className="kicker">01 / About us</p>
        <Heading id="makers-title">Two perspectives.<br /><em>One responsive world.</em></Heading>
        <p className="lede">ECHO / FIELD was created by two collaborators exploring the point where computation stops being a tool and starts becoming a medium.</p>
      </div>
      <canvas ref={canvas} className="makers-waves" aria-hidden="true" />
      <div className="makers-pair">
        {makers.map(maker => (
          <article
            key={maker.name}
            className={`maker maker-${maker.side}`}
            onPointerEnter={() => { gain.current[maker.side] = 1 }}
            onPointerLeave={() => { gain.current[maker.side] = 0.45 }}
          >
            <p className="maker-id"><span className="maker-monogram">{maker.monogram}</span><span className="num">{maker.number}</span></p>
            <h3>{maker.name}</h3>
            <p>{maker.text}</p>
            <ul className="maker-roles">{maker.roles.map(role => <li key={role}>{role}</li>)}</ul>
          </article>
        ))}
      </div>
    </section>
  )
}
