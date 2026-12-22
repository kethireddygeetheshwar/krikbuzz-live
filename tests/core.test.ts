import './scenarios.ts'
import { it, expect, vi, afterAll, beforeAll } from 'vitest'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import request from 'supertest'
import jwt from 'jsonwebtoken'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  deliver,
  initial,
  rate,
  notation,
  points,
  buckets,
  upcoming,
  type Ball,
} from '../src/game.ts'
import { highlights } from '../src/summary.ts'
import { answer, comment, model, refusal, ask, lines, moderate } from '../src/ai.ts'
import { database, state, history, type DB } from '../src/db.ts'
import { simulate, settle } from '../src/simulator.ts'
import { createApp } from '../src/api.ts'
import { merge } from '../src/live.ts'
delete process.env.OPENROUTER_API_KEY
delete process.env.REDIS_URL
delete process.env.APP_ORIGIN
const path = '/api/matches/demo',
  secret = randomUUID()
let db: DB, app: Awaited<ReturnType<typeof createApp>>, url: string, token: string, admin: string
const directory = mkdtempSync(join(tmpdir(), 'krikbuzz-'))
const get = (route: string) => request(app.server).get(route)
const post = (route: string, data: object, auth = token) =>
  request(app.server)
    .post(route)
    .set('Authorization', 'Bearer ' + auth)
    .send(data)
beforeAll(async () => {
  db = await database('', directory)
  app = await createApp(db, secret, false)
  app.server.listen(0, '127.0.0.1')
  await once(app.server, 'listening')
  url = 'ws://127.0.0.1:' + (app.server.address() as any).port + '/ws?matchId=demo&since='
}, 20000)
afterAll(async () => {
  await app?.stop()
  await db?.close()
})
it('scores bat, wides, no balls, byes, leg byes, rotation and wickets', () => {
  const s = initial(),
    i = s.current
  deliver(s, { extra: 'wide', runs: 0 })
  expect(i.legal).toBe(0)
  expect(i.batters[0].balls).toBe(0)
  deliver(s, { extra: 'no-ball', runs: 4 })
  expect(i.freeHit).toBe(true)
  expect(i.batters[0].runs).toBe(4)
  expect(() => deliver(s, { wicket: 'caught', runs: 0 })).toThrow()
  deliver(s, { extra: 'bye', runs: 1 })
  expect(i.striker).toBe(1)
  deliver(s, { extra: 'leg-bye', runs: 2 })
  expect(i.bowlers[0].runs).toBe(6)
  deliver(s, { wicket: 'run out', runs: 0 })
  expect(i.bowlers[0].wickets).toBe(0)
  deliver(s, { wicket: 'caught', runs: 0 })
  expect(i.bowlers[0].wickets).toBe(1)
  expect(i.runs).toBe(9)
  expect(i.extras).toBe(5)
  expect(i.partnership).toBe(0)
  for (let n = 0; n < 23; n++) deliver(s, { runs: 0 })
  expect(notation(i.legal)).toBe('4.3')
  expect(rate(i)).toBe('2.00')
})
it('loops T20 innings including all out and chase without resetting seq', () => {
  const s = initial()
  for (let k = 0; k < 120; k++) deliver(s, { runs: 0 })
  expect(highlights(s.current)).toEqual([
    'No runs off the bat.',
    'No wickets credited to a bowler.',
    'Over 1 produced 0 runs.',
  ])
  expect(s.current.done).toBe(true)
  expect(upcoming(s).innings).toBe(2)
  deliver(s, { runs: 1 })
  expect(s.result).toContain('Australia')
  for (let k = 0; k < 10; k++) deliver(s, { wicket: 'lbw', runs: 0 })
  expect(s.round).toBe(2)
  expect(s.seq).toBe(131)
  expect(s.current.wickets).toBe(10)
})
it('scores all adjacent buckets', () =>
  expect([5, 6, 10, 11].map((r) => buckets.map((k) => points(r, k)))).toEqual([
    [10, 3, 0],
    [3, 10, 3],
    [3, 10, 3],
    [0, 3, 10],
  ]))
it('grounds statistics and rejects missing facts', () => {
  const s = initial()
  deliver(s, { runs: 4 })
  expect(answer(s, 'Who is the top scorer?')).toContain('4 runs')
  expect(answer(s, 'What is the current run rate?')).toContain('24.00')
  expect(answer(s, 'Who will win tomorrow?')).toBe(refusal)
  expect(answer(s, 'Who is the top scorer in 2040?')).toBe(refusal)
  expect(answer(s, 'What happened in the previous over?')).toBe(refusal)
  for (let k = 0; k < 5; k++) deliver(s, { runs: 0 })
  expect(answer(s, 'How many runs came in the last over?')).toContain('4 runs')
})
it('health, match listing, validation, origin protection and auth', async () => {
  await get('/api/health').expect(200, { status: 'ok' })
  expect((await get('/api/matches')).body.matches[0].id).toBe('demo')
  await get('/api/matches/bogus/balls').expect(404)
  await get(path + '/balls?since=-1').expect(400)
  await get(path + '/balls')
    .set('Origin', 'https://example.org')
    .expect(403)
  await request(app.server)
    .post(path + '/simulate')
    .expect(401)
  await post(path + '/simulate', {}, 'bad').expect(401)
  await post(
    path + '/simulate',
    {},
    jwt.sign({ sub: randomUUID() }, secret, { expiresIn: -10 }),
  ).expect(401)
  const credentials = {
    name: 'Fan Test',
    email: 'test@example.org',
    password: randomUUID(),
    role: 'admin',
  }
  await post('/api/auth/signup', {}).expect(400)
  const r = await post('/api/auth/signup', credentials).expect(200)
  expect(r.body.user.role).toBe('fan')
  expect(r.body.user.hash).toBeUndefined()
  await post('/api/auth/signup', credentials).expect(409)
  await post('/api/auth/login', { ...credentials, password: randomUUID() }).expect(401)
  token = (await post('/api/auth/login', credentials).expect(200)).body.token
  await post(path + '/simulate', {}).expect(403)
  await get(path + '/admin')
    .set('Authorization', 'Bearer ' + token)
    .expect(403)
  const a = await post('/api/auth/signup', { ...credentials, email: 'admin@example.org' })
  await db.q("update users set role='admin' where id=$1", [a.body.user.id])
  admin = a.body.token
  await get(path + '/admin')
    .set('Authorization', 'Bearer ' + admin)
    .expect(200)
}, 15000)
it('locks on the first wide, prevents concurrent duplicates, settles once', async () => {
  const p = { innings: 1, over: 1, bucket: '6-10' }
  await post(path + '/predictions', { ...p, bucket: '5-9' }).expect(400)
  await post(path + '/predictions', p, 'bad').expect(401)
  const r = await Promise.all([post(path + '/predictions', p), post(path + '/predictions', p)])
  expect(r.map((x) => x.status).sort()).toEqual([200, 409])
  await simulate(db, true, { extra: 'wide', runs: 0 })
  await post(path + '/predictions', p, admin).expect(409)
  let b: Ball | undefined
  for (let n = 0; n < 6; n++) b = await simulate(db, true, { runs: 1 })
  await settle(db.q, b!)
  const board = (await get(path + '/leaderboard')).body.leaderboard
  expect(board[0]).toMatchObject({ points: 10, correct: 1, accuracy: 100, total: 1 })
  expect((await get(path + '/balls?since=4')).body.balls.map((b: Ball) => b.seq)).toEqual([5, 6, 7])
  await post(path + '/ask', { question: 'Who is the top scorer?' }).expect(200)
  expect((await post(path + '/ask', { question: 'Who will win?' })).body.answer).toBe(refusal)
  await post(path + '/ask', {}).expect(400)
})
it('replays before live events during concurrent generation, sends chat and enforces limits', async () => {
  const ws = new WebSocket(url + '3'),
    events: any[] = []
  ws.on('message', (data) => events.push(JSON.parse(String(data))))
  await once(ws, 'open')
  await post(path + '/simulate', {}, admin).expect(200)
  await app.hub.flush()
  await vi.waitFor(() =>
    expect(events.filter((e) => e.type === 'ball').map((e) => e.seq)).toEqual([4, 5, 6, 7, 8]),
  )
  expect(merge([{ seq: 1 }, { seq: 2 }], [{ seq: 2 }, { seq: 3 }], (b) => b.seq)).toHaveLength(3)
  await post(path + '/chat', { text: '  ' }).expect(400)
  await post(path + '/chat', { text: 'a'.repeat(301) }).expect(400)
  await post(path + '/chat', { text: 'you idiot' }).expect(422)
  for (let n = 0; n < 4; n++)
    await post(path + '/chat', { text: 'What a fantastic six!' }).expect(200)
  await post(path + '/chat', { text: 'More' }).expect(429)
  expect((await get(path + '/chat')).body.messages).toHaveLength(4)
  await vi.waitFor(() => expect(events.filter((e) => e.type === 'chat')).toHaveLength(4))
  expect(events.find((e) => e.type === 'ball').ball.commentary).toBeFalsy()
  ws.close()
  await once(ws, 'close')
})
it('keeps model routing free if the model is absent or a paid name is supplied', async () => {
  vi.stubEnv('OPENROUTER_API_KEY', randomUUID())
  const calls: any[] = []
  vi.stubGlobal('fetch', async (_: string, req: RequestInit) => {
    calls.push(JSON.parse(req.body as string))
    return Response.json({ choices: [{ message: { content: 'OK' } }] })
  })
  try {
    for (const name of [undefined, 'vendor/paid', 'vendor/demo:free']) {
      vi.stubEnv('OPENROUTER_MODEL', name)
      await model('test', {})
    }
    expect(calls.map((c) => c.model)).toEqual([
      'openrouter/free',
      'openrouter/free',
      'vendor/demo:free',
    ])
    for (const call of calls)
      expect(call.provider.max_price).toEqual({ prompt: 0, completion: 0, request: 0 })
    await get(path + '/ai-status').expect(200, { routing: 'free-variant', provider: 'responding' })
  } finally {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  }
})
it('processes held commentary after delivery, once, with guarded provider output and timeout', async () => {
  const [b] = await history(db.q, 0, 1)
  expect(b.status).toBe('pending')
  vi.stubEnv('OPENROUTER_API_KEY', randomUUID())
  const mock = vi.fn(async () =>
    Response.json({ choices: [{ message: { content: 'Extras! ' + lines(b)[0] } }] }),
  )
  vi.stubGlobal('fetch', mock)
  expect(await comment(db)).toBe('Extras! ' + lines(b)[0])
  expect((await history(db.q, 0, 1))[0].status).toBe('ai')
  mock.mockResolvedValue(Response.json({ choices: [{ message: { content: '999 runs' } }] }))
  const s = await state(db.q)
  expect((await ask(s, 'Who is the top scorer?')).answer).not.toContain('999')
  vi.stubGlobal('fetch', () => Promise.reject(Error('offline')))
  expect(await model('x', {})).toBe('')
  expect(await moderate('you idiot')).toBe('blocked')
  vi.stubGlobal(
    'fetch',
    (_: unknown, { signal }: any) =>
      new Promise((_, reject) => signal.addEventListener('abort', reject)),
  )
  expect(await model('x', {}, 15)).toBe('')
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  while (await comment(db)) {}
  expect((await history(db.q, 0)).filter((x) => x.commentary)).toHaveLength(8)
})
it('persists through database restart and serializes competing simulators', async () => {
  await app.stop()
  await db.close()
  db = await database('', directory)
  expect((await state(db.q)).seq).toBe(8)
  await db.q('update matches set due=now()')
  expect((await Promise.all([simulate(db), simulate(db)])).filter(Boolean)).toHaveLength(1)
  expect((await state(db.q)).seq).toBe(9)
}, 15000)
