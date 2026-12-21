import { notifyWicket } from './Extras'
import { useEffect, useState } from 'react'
import type { Ball, State, Chat } from './game'
export const path = '/api/matches/demo'
export async function api<T = any>(url: string, body?: object): Promise<T> {
  const token = sessionStorage.getItem('token')
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(12000),
  })
  const data = await res.json()
  if (!res.ok) {
    if (res.status === 401 && token && token === sessionStorage.getItem('token'))
      window.dispatchEvent(new Event('expired'))
    throw Error(data.error || 'Request failed.')
  }
  return data
}
export function merge<T>(a: T[], b: T[], key: (v: T) => number, limit = 100) {
  const map = new Map<number, T>()
  for (const e of [...a, ...b]) map.set(key(e), e)
  return [...map.values()].sort((x, y) => key(x) - key(y)).slice(-limit)
}
export function useLive() {
  const [state, setState] = useState<State | undefined>(() => {
      try {
        return JSON.parse(localStorage.scorecard)
      } catch {
        return undefined
      }
    }),
    [feed, setFeed] = useState<Ball[]>([]),
    [chat, setChat] = useState<Chat[]>([]),
    [status, setStatus] = useState('Synchronizing'),
    [chatError, setChatError] = useState('')
  useEffect(() => {
    let watchdog: number
    function update(s: State) {
      setState(s)
      try {
        localStorage.scorecard = JSON.stringify(s)
      } catch {}
      window.clearTimeout(watchdog)
      watchdog = window.setTimeout(() => {
        if (!stopped) {
          setStatus('Reconnecting')
          ws?.close()
        }
      }, 8500)
    }
    let stopped = false,
      ws: WebSocket | undefined,
      last = 0,
      timer: number,
      tries = 0
    function retry() {
      if (stopped) return
      setStatus(navigator.onLine ? 'Reconnecting' : 'Offline')
      window.clearTimeout(timer)
      timer = window.setTimeout(connect, Math.min(8000, 600 * 2 ** tries++))
    }
    async function connect() {
      if (stopped) return
      try {
        if (!last) {
          const s: State = (await api('/api/matches')).matches[0]
          if (stopped) return
          setState(s)
          last = Math.max(0, s.seq - 48)
        }
        const socket = new WebSocket(
          (location.protocol === 'https:' ? 'wss://' : 'ws://') +
            location.host +
            '/ws?matchId=demo&since=' +
            last,
        )
        ws = socket
        socket.onopen = () => {
          setStatus('Synchronizing')
        }
        socket.onclose = () => {
          if (socket === ws) retry()
        }
        socket.onmessage = ({ data }) => {
          if (stopped || socket !== ws) return
          const e = JSON.parse(data)
          if (e.type === 'ball') {
            if (e.seq <= last) return
            if (e.seq !== last + 1) {
              socket.close()
              ws = undefined
              setStatus('Synchronizing')
              api(path + '/balls?since=' + last)
                .then(({ balls }) => {
                  setFeed((old) => merge(old, balls, (b) => b.seq))
                  last = balls.at(-1)?.seq ?? last
                })
                .finally(retry)
                .catch(() => {})
              return
            }
            last = e.seq
            if (e.state) notifyWicket(e.ball, e.state)
            setFeed((old) => [...old.slice(-99), e.ball])
            if (e.state) update(e.state)
          } else if (e.type === 'sync') {
            update(e.state)
            setStatus('Connected')
            tries = 0
            api(path + '/chat')
              .then(({ messages }) => {
                setChat((old) => merge(messages as Chat[], old, (m) => m.id))
                setChatError('')
              })
              .catch(() => setChatError('Chat history unavailable.'))
          } else if (e.type === 'commentary')
            setFeed((old) =>
              old.map((b) =>
                b.seq === e.seq ? { ...b, commentary: e.text, status: e.status } : b,
              ),
            )
          else if (e.type === 'chat') setChat((old) => merge(old, [e.message], (m) => m.id))
        }
      } catch {
        retry()
      }
    }
    function offline() {
      ws?.close()
      setStatus('Offline')
    }
    window.addEventListener('offline', offline)
    void connect()
    return () => {
      stopped = true
      window.clearTimeout(watchdog)
      window.removeEventListener('offline', offline)
      window.clearTimeout(timer)
      ws?.close()
    }
  }, [])
  return { state, feed, chat, status, chatError }
}
export type Live = ReturnType<typeof useLive>
