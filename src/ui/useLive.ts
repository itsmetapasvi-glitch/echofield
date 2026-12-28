import { useEffect, useRef } from 'react'

import { live } from '@/engine/instrument'

/** Reads the instrument's live values a few times a second and writes them straight to the DOM. */
export function useLive(paint: (values: typeof live) => void, every = 100) {
  const latest = useRef(paint)
  latest.current = paint
  useEffect(() => {
    const run = () => !document.hidden && latest.current(live)
    run()
    const timer = setInterval(run, every)
    return () => clearInterval(timer)
  }, [every])
}
