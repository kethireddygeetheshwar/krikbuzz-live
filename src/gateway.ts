import { WebSocketServer, WebSocket } from 'ws'
import type { Server } from 'node:http'
import { history, state, type DB } from './db.ts'

export function validCursor(x: unknown): x is string {
  return typeof x === 'string' && /^\d{1,10}$/.test(x) && Number(x) <= 2147483647
}
export async function gateway(
  server: Server,
  db: DB,
  allowed: (origin?: string, host?: string) => boolean,
) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 })
  const fans = new Map<WebSocket, (e: any) => void>()
  let cursor = Number((await db.q("select version from matches where id='demo'"))[0].version)
  const dead = new Set<WebSocket>()
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (dead.has(ws)) ws.terminate()
      else {
        dead.add(ws)
        ws.ping()
      }
    }
  }, 15000)
  function disconnect() {
    for (const ws of wss.clients) ws.terminate()
  }
  let busy = false
  async function flush() {
    if (busy) return
    busy = true
    try {
      for (const row of await db.q(
        'select version,payload from events where version>$1 order by version limit 100',
        [cursor],
      )) {
        if (Number(row.version) !== cursor + 1) {
          disconnect()
          cursor = Number(row.version)
          continue
        }
        cursor++
        for (const send of fans.values()) send(row.payload)
      }
    } catch {
      disconnect()
    } finally {
      busy = false
    }
  }
  // Redis is a wake-up signal only. Ordered data always comes from the committed outbox.
  const wake = await redisWakeup(flush)
  const poll = setInterval(flush, 180)
  server.on('upgrade', (req, socket, head) => {
    let u: URL
    try {
      u = new URL(req.url || '/', 'http://localhost')
    } catch {
      return socket.destroy()
    }
    const since = u.searchParams.get('since') ?? '0'
    if (
      u.pathname != '/ws' ||
      u.searchParams.get('matchId') !== 'demo' ||
      !validCursor(since) ||
      !allowed(req.headers.origin, req.headers.host) ||
      fans.size >= 2000
    )
      return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('error', () => ws.terminate())
      ws.on('message', () => ws.close(1008))
      ws.on('pong', () => dead.delete(ws))
      ws.on('close', () => {
        fans.delete(ws)
        dead.delete(ws)
      })
      let last = Number(since),
        buffer: any[] | null = []
      function send(e: any) {
        if (ws.readyState !== WebSocket.OPEN) return
        if (ws.bufferedAmount > 2_000_000) return ws.terminate()
        if (e.type === 'ball') {
          if (e.seq <= last) return
          if (e.seq !== last + 1) return ws.terminate()
          last = e.seq
        }
        ws.send(JSON.stringify(e))
      }
      fans.set(ws, (e) => {
        if (buffer) {
          if (buffer.length > 2000) ws.terminate()
          else buffer.push(e)
        } else send(e)
      })
      async function replay() {
        const high = await state(db.q)
        if (last > high.seq) return ws.close(1008, 'Cursor ahead')
        while (last < high.seq && ws.readyState === WebSocket.OPEN) {
          const batch = await history(db.q, last, high.seq)
          if (!batch.length) return ws.terminate()
          for (const ball of batch) send({ type: 'ball', seq: ball.seq, ball })
          while (ws.bufferedAmount > 512000 && ws.readyState === WebSocket.OPEN)
            await new Promise((r) => setTimeout(r, 10))
        }
        send({ type: 'sync', state: high })
        for (const e of buffer!) send(e)
        buffer = null
      }
      void replay().catch(() => ws.terminate())
    })
  })
  return {
    fans,
    async flush() {
      wake.send()
      await flush()
    },
    stop() {
      wake.stop()
      clearInterval(poll)
      clearInterval(beat)
      disconnect()
      wss.close()
    },
  }
}
async function redisWakeup(flush: () => Promise<void>) {
  const url = process.env.REDIS_URL
  if (!url) return { send() {}, stop() {} }
  const { createClient } = await import('redis')
  const pub = createClient({ url, disableOfflineQueue: true }),
    sub = pub.duplicate()
  for (const client of [pub, sub])
    client.on('error', () => console.error('Redis unavailable, polling database'))
  const channel = 'krikbuzz:demo'
  void pub.connect().catch(() => {})
  void sub
    .connect()
    .then(() =>
      sub.subscribe(channel, () => {
        void flush()
      }),
    )
    .catch(() => {})
  return {
    send() {
      if (pub.isReady) void pub.publish(channel, 'ready').catch(() => {})
    },
    stop() {
      if (pub.isOpen) pub.destroy()
      if (sub.isOpen) sub.destroy()
    },
  }
}
