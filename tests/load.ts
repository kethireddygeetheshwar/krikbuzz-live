import { database, state } from '../src/db.ts'
import { createApp } from '../src/api.ts'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import { cpus } from 'node:os'
import { setTimeout as sleep } from 'node:timers/promises'
import { fork } from 'node:child_process'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'

if (process.argv[2] === 'server') {
  delete process.env.OPENROUTER_API_KEY
  delete process.env.REDIS_URL
  delete process.env.APP_ORIGIN
  const dir = resolve('tmp', 'load-' + randomUUID())
  mkdirSync(dir, { recursive: true })
  const db = await database('', dir)
  const service = await createApp(db, randomUUID())
  service.server.listen(0, '127.0.0.1')
  await once(service.server, 'listening')
  const queries: number[] = []
  const sample = setInterval(async () => {
    const start = performance.now()
    await state(db.q)
    queries.push(performance.now() - start)
  }, 500)
  const usage = process.cpuUsage(),
    start = performance.now()
  process.send!({ port: (service.server.address() as any).port })
  process.on('message', async () => {
    clearInterval(sample)
    const cpu = process.cpuUsage(usage)
    process.send!({
      serverCpuPercent: (cpu.system + cpu.user) / 10 / (performance.now() - start),
      rssMiB: process.memoryUsage().rss / 1048576,
      queryP95ms: pct(queries, 0.95),
    })
    await service.stop()
    await db.close()
    process.exit()
  })
} else {
  const server = fork(resolve('tests/load.ts'), ['server'])
  try {
    const [{ port }] = await once(server, 'message')
    const seqs = Array.from({ length: 50 }, () => [] as number[]),
      clients: WebSocket[] = [],
      latency: number[] = [],
      times = new Map<number, number>()
    async function connect(k: number) {
      const ws = new WebSocket(
        'ws://127.0.0.1:' + port + '/ws?matchId=demo&since=' + (seqs[k].at(-1) || 0),
      )
      clients[k] = ws
      let synced = false
      await new Promise<void>((r, reject) => {
        ws.on('error', reject)
        ws.on('message', (data) => {
          const e = JSON.parse(data.toString())
          if (e.type === 'sync') {
            synced = true
            r()
          }
          if (e.type === 'ball') {
            seqs[k].push(e.seq)
            times.set(e.seq, e.ball.createdAt)
            if (synced) latency.push(Date.now() - e.ball.createdAt)
          }
        })
      })
    }
    await Promise.all(seqs.map((_, k) => connect(k)))
    const start = seqs[0].length
    await sleep(24600)
    const end = Math.min(...seqs.map((a) => a.length))
    assert(end >= start + 10)
    const fullSample = latency.slice()
    clients[0].close()
    await once(clients[0], 'close')
    const before = seqs[0].length
    await sleep(7500)
    await connect(0)
    const replay = seqs[0].length - before
    await sleep(3000)
    const mark = seqs[1].length
    await sleep(250)
    const missing = seqs.reduce(
      (sum, a) =>
        sum + Array.from({ length: mark }, (_, i) => i + 1).filter((n) => !a.includes(n)).length,
      0,
    )
    const duplicates = seqs.reduce((sum, a) => sum + a.length - new Set(a).size, 0)
    const gaps = Array.from({ length: mark - 1 }, (_, j) => times.get(j + 2)! - times.get(j + 1)!)
    for (const client of clients) client.close()
    server.send('done')
    const [metrics] = await once(server, 'message')
    console.log(
      JSON.stringify(
        {
          node: process.version,
          cpu: cpus()[0].model,
          clients: 50,
          through: mark,
          fullWindowEvents: fullSample.length,
          missing,
          duplicates,
          replayed: replay,
          medianMs: pct(fullSample, 0.5),
          p95Ms: pct(fullSample, 0.95),
          maxMs: Math.max(...fullSample),
          maxIntervalMs: Math.max(...gaps),
          ...metrics,
        },
        null,
        2,
      ),
    )
    assert.equal(missing + duplicates, 0)
    assert(replay >= 3)
    assert(Math.max(...fullSample) < 1000)
    assert(Math.max(...gaps) <= 3000)
    for (const list of seqs) list.forEach((seq, i) => assert.equal(seq, i + 1))
    await once(server, 'exit')
  } finally {
    server.kill()
  }
}
function pct(arr: number[], p: number) {
  return arr.sort((a, b) => a - b)[Math.ceil(p * arr.length) - 1]
}
