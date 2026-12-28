import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'

gsap.registerPlugin(ScrollTrigger)

let lenis: Lenis | null = null

/** One scroller (Lenis) on one clock (GSAP's ticker). StringTune only splits the headings; it never scrolls. */
export function mountScroll() {
  const instance = (lenis = new Lenis({ autoRaf: false, anchors: { offset: -12 }, lerp: 0.12 }))
  const update = () => ScrollTrigger.update()
  const tick = (seconds: number) => instance.raf(seconds * 1000)
  instance.on('scroll', update)
  gsap.ticker.add(tick)
  void document.fonts.ready.then(() => ScrollTrigger.refresh())

  // Only headings below the first screen are split, so this can wait until the page has painted.
  const timer = setTimeout(async () => {
    const [{ default: StringTune }, { StringSplit }] = await Promise.all([
      import('@fiddle-digital/string-tune/core'),
      import('@fiddle-digital/string-tune/text/split'),
    ])
    const tune = StringTune.getInstance()
    tune.scrollDesktopMode = 'default'
    tune.scrollMobileMode = 'default'
    tune.use(StringSplit)
    tune.start(60)
  }, 200)

  return () => {
    clearTimeout(timer)
    gsap.ticker.remove(tick)
    instance.off('scroll', update)
    instance.destroy()
    lenis = null
  }
}

/** While a dialog is up the page behind it stays put. */
export const holdScroll = (hold: boolean) => (hold ? lenis?.stop() : lenis?.start())
