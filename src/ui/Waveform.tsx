import { useEffect, useRef } from 'react'

import { instrument, live } from '@/engine/instrument'

const BAR = 3
const GAP = 3

/** Draws the real signal: the microphone in Voice, the synth when sound is on, and the input's energy when neither is. */
export function Waveform({ label }: { label: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const style = getComputedStyle(canvas)
    let raf = 0
    let bars = new Float32Array(0)
    const size = new ResizeObserver(() => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      canvas.width = Math.max(1, canvas.clientWidth * dpr)
      canvas.height = Math.max(1, canvas.clientHeight * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bars = new Float32Array(Math.floor(canvas.clientWidth / (BAR + GAP)))
    })
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const samples = instrument.samples()
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = style.color
      for (let i = 0; i < bars.length; i++) {
        let level: number
        if (samples) {
          const from = Math.floor((i / bars.length) * samples.length)
          const to = Math.max(from + 1, Math.floor(((i + 1) / bars.length) * samples.length))
          let top = 0
          for (let s = from; s < to; s++) top = Math.max(top, Math.abs(samples[s] - 128) / 128)
          level = Math.min(1, top * 4)
        } else {
          level = 0.08 + (0.07 + live.pressure * 0.6) * (0.5 + 0.5 * Math.sin(live.t * 3 + i * 0.28)) * (0.6 + 0.4 * Math.sin(i * 0.9))
        }
        bars[i] += (level - bars[i]) * 0.35
        const tall = Math.max(3, bars[i] * h)
        ctx.beginPath()
        ctx.roundRect(i * (BAR + GAP), (h - tall) / 2, BAR, tall, BAR / 2)
        ctx.fill()
      }
    }
    const sight = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf)
      if (entry.isIntersecting) draw()
    })
    size.observe(canvas)
    sight.observe(canvas)
    return () => {
      cancelAnimationFrame(raf)
      size.disconnect()
      sight.disconnect()
    }
  }, [])
  return <canvas ref={ref} className="waveform" role="img" aria-label={label} />
}
