import { randomUUID } from 'node:crypto'
import { database, state, history } from '../src/db.ts'
import { simulate } from '../src/simulator.ts'
import { comment } from '../src/ai.ts'
import { summarize } from '../src/summary.ts'
import { createApp } from '../src/api.ts'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
const url = process.env.TEST_DATABASE_URL
assert(url, 'Set TEST_DATABASE_URL for an empty disposable database')
delete process.env.OPENROUTER_API_KEY
const one = await database(url),
  two = await database(url)
const api = await createApp(two, randomUUID(), false)
try {
  assert.equal((await state(one.q)).seq, 0)
  api.server.listen(0, '127.0.0.1')
  await once(api.server, 'listening')
  const ws = new WebSocket(
    'ws://127.0.0.1:' + (api.server.address() as any).port + '/ws?matchId=demo&since=0',
  )
  const seen: number[] = []
  ws.on('message', (m) => {
    const e = JSON.parse(m.toString())
    if (e.type === 'ball') seen.push(e.seq)
  })
  await once(ws, 'open')
  const result = await Promise.all([simulate(one), simulate(two)])
  assert.equal(result.filter(Boolean).length, 1)
  for (let k = 1; k <= 12; k++)
    await simulate(k % 2 ? one : two, true, { runs: 0, wicket: 'run out' })
  await Promise.all([comment(one), comment(two)])
  await summarize(one)
  for (let k = 0; k < 30 && seen.length < 13; k++) await sleep(100)
  assert.deepEqual(
    seen,
    Array.from({ length: 13 }, (_, n) => n + 1),
  )
  assert.equal((await history(two.q, 0)).filter((b) => b.commentary).length, 2)
  assert.equal((await two.q("select * from summaries where status='local'")).length, 1)
  ws.close()
  console.log(
    'PostgreSQL passed: one automatic tick, 13 ordered events across two pools, two worker claims, one summary',
  )
} finally {
  await api.stop()
  await one.close()
  await two.close()
}
