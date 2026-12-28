import { AiChat02Icon, Cancel01Icon, FlashIcon, Orbit01Icon, PaintBoardIcon, SentIcon, UserMultiple02Icon, WavingHand01Icon } from '@hugeicons/core-free-icons'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { interpret, type Action } from '@/engine/assistant'
import { instrument } from '@/engine/instrument'
import { newSeed } from '@/engine/seed'
import { useInstrument } from '@/engine/store'
import { Icon } from '@/ui/Icon'
import { useAurel } from '@/vendor/aurel'

type Message = { id: number; from: 'you' | 'echo'; text: string }

const greeting: Message = { id: 0, from: 'echo', text: 'Hello! I can make changes to the main soundwave section (colors, modes, presets) and answer questions about ECHO FIELD. Try prompting me below!' }
const prompts = [
  { label: 'Cyan & Magenta', prompt: 'Set colors to Cyan & Magenta', icon: PaintBoardIcon },
  { label: 'Hand Mode', prompt: 'Switch mode to HAND tracking', icon: WavingHand01Icon },
  { label: 'Cyber Pulse', prompt: 'Play Cyber Pulse sound preset', icon: FlashIcon },
  { label: 'About Project', prompt: 'Who created ECHO FIELD?', icon: UserMultiple02Icon },
  { label: 'Orbit Form', prompt: 'Change visual form to Orbit', icon: Orbit01Icon },
]

/** Bold and italic marks become elements. Everything else stays text, whatever is typed. */
function rich(text: string): ReactNode[] {
  return text.split(/(\*\*.+?\*\*|\*.+?\*)/).map((part, i) =>
    part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part.length > 2 && part.startsWith('*') ? <i key={i}>{part.slice(1, -1)}</i> : part)
}

function perform(action: Action | undefined, seed: number) {
  if (action?.type === 'palette') {
    if (action.colors) useInstrument.setState({ customColors: action.colors })
    instrument.setPalette(action.palette)
  } else if (action?.type === 'mode') void instrument.setMode(action.mode)
  else if (action?.type === 'preset') instrument.setPreset(action.preset)
  else if (action?.type === 'style') instrument.setStyle(action.style)
  else if (action?.type === 'randomize') instrument.newField(seed)
}

export function Assistant() {
  const open = useInstrument(s => s.assistant)
  const playing = useInstrument(s => s.playing)
  const setOpen = (assistant: boolean) => useInstrument.setState({ assistant })
  const [messages, setMessages] = useState([greeting])
  const toggle = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const log = useRef<HTMLDivElement>(null)
  const count = useRef(1)
  useAurel(toggle)
  useAurel(panel, open)

  useEffect(() => {
    if (!open) return
    opener.current = document.activeElement as HTMLElement | null
    field.current?.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight })
  }, [messages, open])

  const close = () => {
    setOpen(false)
    opener.current?.focus({ preventScroll: true })
  }
  const send = (text: string) => {
    if (!text.trim()) return
    const seed = newSeed()
    const reply = interpret(text, seed)
    // Done in the same press, so the browser still allows sound, the microphone and the camera.
    perform(reply.action, seed)
    setMessages(list => [...list, { id: count.current++, from: 'you', text: text.trim() }, { id: count.current++, from: 'echo', text: reply.text }])
  }

  return (
    <div className="assistant" data-playing={playing ? '' : undefined} onKeyDown={event => event.key === 'Escape' && open && close()}>
      {open && (
        <div ref={panel} id="assistant-panel" className="assistant-panel aurel-glass aurel-glass--panel glass-light" role="dialog" aria-label="ECHO / AI">
          <div className="assistant-head">
            <div><strong>ECHO / AI</strong><span>Soundwave &amp; Field Assistant</span></div>
            <button type="button" className="icon-button" aria-label="Close Chat" onClick={close}><Icon icon={Cancel01Icon} /></button>
          </div>
          <div className="assistant-log" ref={log} role="log" tabIndex={0} aria-label="Conversation" data-lenis-prevent>
            {messages.map(message => (
              <div key={message.id} className={`message message-${message.from}`}>
                <span>{message.from === 'you' ? 'You' : 'ECHO AI'}</span>
                <p>{rich(message.text)}</p>
              </div>
            ))}
          </div>
          <p className="assistant-hint" id="prompt-label">Example prompts</p>
          <div className="assistant-chips" role="group" aria-labelledby="prompt-label">
            {prompts.map(item => <button type="button" key={item.label} className="chip" onClick={() => send(item.prompt)}><Icon icon={item.icon} size={15} />{item.label}</button>)}
          </div>
          <form
            className="assistant-form"
            onSubmit={event => {
              event.preventDefault()
              send(field.current!.value)
              field.current!.value = ''
            }}
          >
            <input ref={field} type="text" name="message" autoComplete="off" aria-label="Message to ECHO AI" placeholder="Ask AI to change colors, mode, sound, or ask a question…" />
            <button type="submit" className="icon-button icon-button-ink" aria-label="Send message"><Icon icon={SentIcon} /></button>
          </form>
        </div>
      )}
      <button ref={toggle} type="button" className="assistant-toggle aurel-glass glass-light" aria-expanded={open} aria-controls="assistant-panel" onClick={() => (open ? close() : setOpen(true))}>
        <Icon icon={AiChat02Icon} /><span className="assistant-name">AI assistant</span><span className="assistant-live">Live</span>
      </button>
    </div>
  )
}
