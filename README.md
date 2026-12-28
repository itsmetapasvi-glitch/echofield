# ECHO / FIELD

ECHO / FIELD is a browser-native instrument for making art from attention.
Move through the field, switch between VOICE, MOTION, MEMORY and HAND, and begin new fields that never resolve into the same image twice. The artwork is generated live with Canvas rather than shown as a pre-rendered image.

## Run

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # assistant, seeds, scales and colour
npm run build    # static files in dist/, ready for any host
```

The microphone and camera need localhost or HTTPS. Hand tracking downloads the MediaPipe model from jsDelivr the first time Hand is chosen; everything else is served with the page.

## How it is put together

| Where | What |
| --- | --- |
| `src/engine/` | The instrument, with no framework in it: `field` draws, `synth` plays, `mic` and `hand` listen, `instrument` connects them, `assistant` reads requests. |
| `src/lib/strings.ts` | The page's own strings: the hero, the makers' waves, the five story figures, the footer. |
| `src/lib/scroll.ts` | Lenis on GSAP's ticker, ScrollTrigger, and StringTune for splitting headings. |
| `src/sections/`, `src/ui/` | The interface. `Device.tsx` is the instrument's face and loads after the first screen. |
| `src/components/liquid-glass/` | Liquid Glass UI, unmodified. Used for tabs, sliders, switches and the dialog. |
| `src/vendor/aurel/` | Aurel Liquid Glass, unmodified. Used for glass that floats over a live canvas, which it can bend. |

Colour means energy: cyan is low, orange is mid, red is peak. The interface itself stays ink on aluminium.

## Keyboard

With the field focused, the arrow keys move through it (Shift for larger steps) and Space strikes it. Dials take the arrow keys, Page Up, Page Down, Home and End; drag with Shift for fine control and double-click to reset.

## Credits

Built by Tapasvi and Suhas for Hack the Arts 2026. Mona Sans (OFL), Hugeicons free set (MIT), Liquid Glass UI by bilalgursen (MIT), Aurel Liquid Glass, GSAP, Lenis, StringTune, MediaPipe Hands (Apache-2.0). The dials' tick arc is adapted from the Rotary Dial by lumesec on 21st.dev.
