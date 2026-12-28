import { useEffect } from 'react'

import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle } from '@/components/liquid-glass/glass-dialog'
import { holdScroll } from '@/lib/scroll'

const steps = [
  { title: 'Move', text: 'Guide the cursor-orb. Its wake bends the contour lines.' },
  { title: 'Listen', text: 'Let the microphone turn the room around you into energy.' },
  { title: 'Hand', text: 'Hand mode uses the small preview window to show the detected hand skeleton and target point.' },
]

export function FieldNotes({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  useEffect(() => {
    if (!open) return
    holdScroll(true)
    return () => holdScroll(false)
  }, [open])
  return (
    <GlassDialog open={open} onOpenChange={next => onOpenChange(next)}>
      <GlassDialogContent className="w-[min(46rem,calc(100%-2rem))] px-8 pt-8 pb-6" tint={0.86}>
        <GlassDialogDescription>Field notes</GlassDialogDescription>
        <GlassDialogTitle className="notes-title">Every gesture leaves<br />a different trace.</GlassDialogTitle>
        <ol className="notes">
          {steps.map((step, i) => <li key={step.title}><b className="num">{`0${i + 1}`}</b><h3>{step.title}</h3><p>{step.text}</p></li>)}
        </ol>
        <GlassDialogFooter><GlassDialogClose>Return to the field</GlassDialogClose></GlassDialogFooter>
      </GlassDialogContent>
    </GlassDialog>
  )
}
