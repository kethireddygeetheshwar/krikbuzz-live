import { useEffect, useState, useRef } from 'react'
import { Bell, BellRing, Mic } from 'lucide-react'
import type { Ball, State } from './game'

export function Alerts() {
  const [enabled, set] = useState(localStorage.wickets === 'yes'),
    [message, hint] = useState('')
  async function toggle() {
    if (enabled) {
      set(false)
      localStorage.wickets = 'no'
      return
    }
    try {
      if ('Notification' in window && (await Notification.requestPermission()) === 'granted') {
        set(true)
        localStorage.wickets = 'yes'
        hint('')
        return
      }
    } catch {}
    hint('Alerts unavailable. Follow wickets in the feed.')
  }
  return (
    <button className="alerts" aria-pressed={enabled} onClick={toggle}>
      {enabled ? <BellRing /> : <Bell />}
      {message || (enabled ? 'Alerts on' : 'Wicket alerts')}
    </button>
  )
}
export function notifyWicket(b: Ball, s: State) {
  if (
    !b.isWicket ||
    localStorage.wickets !== 'yes' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  )
    return
  const options = {
    body: b.batter + ' · ' + b.wicketType + ' · ' + s.current.runs + '/' + s.current.wickets,
    tag: 'wicket-' + b.seq,
    icon: '/192.png',
  }
  if ('serviceWorker' in navigator)
    void navigator.serviceWorker.ready
      .then((sw) => sw.showNotification('Krikbuzz · Demo wicket', options))
      .catch(() => {})
  else
    try {
      new Notification('Krikbuzz · Demo wicket', options)
    } catch {}
}
type Speech = {
  start: () => void
  abort: () => void
  onresult: (e: { results: { transcript: string }[][] }) => void
  onend: () => void
  onerror: () => void
}
export function Voice({ set }: { set: (s: string) => void }) {
  const SpeechInput = (window as unknown as { webkitSpeechRecognition?: new () => Speech })
    .webkitSpeechRecognition
  const [listening, toggle] = useState(false),
    [failed, fail] = useState(false)
  const speech = useRef<Speech | null>(null)
  useEffect(() => () => speech.current?.abort(), [])
  if (!SpeechInput) return null
  return (
    <button
      type="button"
      className="voice"
      title="Dictate a question"
      aria-label="Dictate a question"
      aria-pressed={listening}
      onClick={() => {
        if (listening) {
          speech.current?.abort()
          return
        }
        try {
          const r = (speech.current = new SpeechInput())
          r.onresult = (e) => set(e.results[0][0].transcript.slice(0, 240))
          r.onend = () => toggle(false)
          r.onerror = () => {
            fail(true)
            toggle(false)
          }
          fail(false)
          toggle(true)
          r.start()
        } catch {
          toggle(false)
          fail(true)
        }
      }}
    >
      {failed ? 'Type instead' : listening ? 'Listening…' : <Mic />}
    </button>
  )
}
