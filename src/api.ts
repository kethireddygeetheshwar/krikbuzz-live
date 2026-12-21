import express, { type RequestHandler, type ErrorRequestHandler } from 'express'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { buckets, upcoming } from './game.ts'
import { state, history, publish, type DB } from './db.ts'
import { summarize } from './summary.ts'
import { simulate } from './simulator.ts'
import { ask, comment, moderate, aiStatus } from './ai.ts'
import { gateway, validCursor } from './gateway.ts'

const email = z
  .email()
  .max(254)
  .transform((s) => s.toLowerCase())
const password = z
  .string()
  .min(8)
  .refine((s) => Buffer.byteLength(s) <= 72, 'Use 8 to 72 bytes')
const login = z.object({ email, password })
const signup = login.extend({
  name: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^(?=.*\p{L})[\p{L}\p{M}\p{N} .'-]+$/u),
})
const pick = z.object({
  innings: z.int().min(1).max(2),
  over: z.int().min(1).max(20),
  round: z.int().positive().optional(),
  bucket: z.enum(buckets),
})
class Failure extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
const limiter = (limit: number) =>
  rateLimit({
    windowMs: 60000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests. Try again shortly.' },
  })
const match = '/api/matches/demo'
export async function seed(db: DB) {
  if (!process.env.ADMIN_EMAIL) return
  const admin = login.parse({
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })
  await db.q(
    "insert into users(id,email,name,hash,role) values($1,$2,'Match admin',$3,'admin') on conflict do nothing",
    [randomUUID(), admin.email, await bcrypt.hash(admin.password, 12)],
  )
}
export async function createApp(db: DB, secret: string, auto = true) {
  const app = express(),
    server = createServer(app)
  if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
  const allowed = (origin?: string, host?: string) =>
    !origin ||
    (process.env.APP_ORIGIN
      ? origin === process.env.APP_ORIGIN
      : origin === 'http://' + host || origin === 'https://' + host)
  const hub = await gateway(server, db, allowed)
  app.use(
    helmet({
      contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } },
      strictTransportSecurity: process.env.APP_ORIGIN?.startsWith('https:') ? undefined : false,
    }),
  )
  app.use(
    '/api',
    (req, res, next) => {
      res.setHeader('Cache-Control', 'no-store')
      if (!allowed(req.headers.origin, req.headers.host)) return res.sendStatus(403)
      next()
    },
    express.json({ limit: '8kb' }),
    limiter(360),
  )
  app.get('/api/health', async (_, res) => {
    await db.q('select 1')
    res.json({ status: 'ok' })
  })
  app.use('/api/auth', limiter(30))
  for (const register of [true, false]) {
    app.post('/api/auth/' + (register ? 'signup' : 'login'), async (req, res) => {
      const input = register ? signup.parse(req.body) : login.parse(req.body)
      if (register && 'name' in input)
        await db.q('insert into users(id,email,name,hash) values($1,$2,$3,$4)', [
          randomUUID(),
          input.email,
          input.name,
          await bcrypt.hash(input.password, 12),
        ])
      const [row] = await db.q('select * from users where email=$1', [input.email])
      if (!row || (!register && !(await bcrypt.compare(input.password, row.hash))))
        throw new Failure(401, 'Incorrect email or password.')
      const { id, name, email, role } = row
      res.json({
        token: jwt.sign({ sub: id }, secret, { algorithm: 'HS256', expiresIn: '12h' }),
        user: { id, name, email, role },
      })
    })
  }
  const auth: RequestHandler = async (req, res, next) => {
    let id
    try {
      id = z
        .uuid()
        .parse(
          jwt.verify(req.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1] || '', secret, {
            algorithms: ['HS256'],
          }).sub,
        )
    } catch {
      throw new Failure(401, 'Sign in again to continue.')
    }
    const [user] = await db.q('select id,name,email,role from users where id=$1', [id])
    if (!user) throw new Failure(401, 'Account not found.')
    res.locals.user = user
    next()
  }
  const admin: RequestHandler = (_, res, next) => {
    if (res.locals.user.role !== 'admin') throw new Failure(403, 'Admin access required.')
    next()
  }
  app.get('/api/me', auth, (_, res) => res.json(res.locals.user))
  app.get('/api/matches', async (_, res) => res.json({ matches: [await state(db.q)] }))
  app.get(match + '/balls', async (req, res) => {
    const x = req.query.since ?? '0'
    if (!validCursor(x)) throw new Failure(400, 'Invalid sequence.')
    const high = (await state(db.q)).seq
    let last = Number(x),
      comma = ''
    res.type('json').write('{"balls":[')
    while (last < high && !res.destroyed) {
      const batch = await history(db.q, last, high, 512)
      if (!batch.length) throw Error('Incomplete history')
      if (!res.write(comma + JSON.stringify(batch).slice(1, -1)))
        await new Promise<void>((resolve) => {
          const done = () => {
            res.off('close', done)
            res.off('drain', done)
            resolve()
          }
          res.once('close', done)
          res.once('drain', done)
        })
      comma = ','
      last = batch.at(-1)!.seq
    }
    res.end(']}')
  })
  app.post(match + '/predictions', auth, async (req, res) => {
    const p = pick.parse(req.body)
    await db.tx(async (q) => {
      const next = upcoming(await state(q, true))
      if ((p.round && p.round !== next.round) || p.innings !== next.innings || p.over !== next.over)
        throw new Failure(409, 'Window closed. Choose the upcoming over.')
      await q(
        "insert into predictions(fan,match,round,inning,over_no,bucket) values($1,'demo',$2,$3,$4,$5)",
        [res.locals.user.id, next.round, p.innings, p.over, p.bucket],
      )
    })
    res.json({ accepted: true })
  })
  app.get(match + '/predictions', auth, async (_, res) =>
    res.json({
      predictions: await db.q(
        `select round,inning as innings,over_no as "over",bucket,points,actual,voided from predictions where match='demo' and fan=$1 order by id desc limit 30`,
        [res.locals.user.id],
      ),
    }),
  )
  app.get(match + '/leaderboard', async (_, res) => {
    const leaderboard = await db.q(
      `select users.id,name,sum(points)::int points,count(*)::int total,count(*) filter(where points=10)::int correct,(array_agg(points order by predictions.id desc))[1:5] recent from predictions join users on users.id=fan where match='demo' and points is not null group by users.id order by points desc,correct desc,users.id`,
    )
    res.json({
      leaderboard: leaderboard.map((r, k) => ({
        ...r,
        rank: k + 1,
        accuracy: Math.round((100 * r.correct) / r.total),
      })),
    })
  })
  const messages = `select c.id,fan as "userId",name,body as text,(extract(epoch from c.created_at)*1000)::float8 as "createdAt" from chat c join users on fan=users.id where match='demo'`
  app.get(match + '/chat', async (_, res) =>
    res.json({ messages: (await db.q(messages + ' order by c.id desc limit 100')).reverse() }),
  )
  app.post(match + '/chat', auth, async (req, res) => {
    const { text } = z.object({ text: z.string().trim().min(1).max(300) }).parse(req.body)
    const id = res.locals.user.id
    const attempt = await db.tx(async (q) => {
      await q('select id from users where id=$1 for update', [id])
      const [{ count }] = await q(
        "select count(*) from attempts where fan=$1 and sent>clock_timestamp()-interval '10 seconds'",
        [id],
      )
      if (Number(count) >= 5)
        throw new Failure(429, 'Five messages per 10 seconds. Try again shortly.')
      return (await q('insert into attempts(fan) values($1) returning id', [id]))[0].id
    })
    const decision = await moderate(text)
    if (decision === 'blocked') {
      await db.q('update attempts set blocked=true where id=$1', [attempt])
      throw new Failure(422, 'Message blocked. Keep it friendly and avoid links.')
    }
    const message = await db.tx(async (q) => {
      await state(q, true)
      const [saved] = await q(
        "insert into chat(fan,match,body,moderation) values($1,'demo',$2,$3) returning id",
        [id, text, decision],
      )
      const [m] = await q(messages + ' and c.id=$1', [saved.id])
      await publish(q, { type: 'chat', message: m })
      return m
    })
    void hub.flush()
    res.json({ message })
  })
  app.post(match + '/ask', limiter(60), async (req, res) => {
    const { question } = z.object({ question: z.string().trim().min(1).max(240) }).parse(req.body)
    const s = await state(db.q)
    res.json({ ...(await ask(s, question)), seq: s.seq, round: s.round, innings: s.current.number })
  })
  app.get(match + '/ai-status', (_, res) => res.json(aiStatus()))
  app.get(match + '/summaries', async (_, res) =>
    res.json({
      summaries: await db.q(
        'select seq,round,team,facts,status from summaries order by seq desc limit 2',
      ),
    }),
  )
  app.get(match + '/admin', auth, admin, async (_, res) => {
    const [metrics] = await db.q(
      `select seq,updated_at as updated,(select count(*) from commentary where status='pending') pending,(select count(*) from chat) published,(select count(*) from attempts where blocked) blocked,clock_timestamp()-updated_at<interval '5 seconds' as running from matches where id='demo'`,
    )
    res.json({
      ...metrics,
      clients: hub.fans.size,
      provider: process.env.OPENROUTER_API_KEY ? 'OpenRouter configured' : 'Local rules',
      database: 'Connected',
    })
  })
  app.post(match + '/simulate', auth, admin, limiter(20), async (_, res) => {
    const ball = await simulate(db, true)
    void hub.flush()
    res.json({ ball })
  })
  app.use('/api', (_, res) => res.status(404).json({ error: 'Unknown match or endpoint.' }))
  app.use(express.static('dist'))
  const errors: ErrorRequestHandler = (err, _, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof Failure) return res.status(err.status).json({ error: err.message })
    if (err instanceof z.ZodError || err.status === 400 || err.status === 413)
      return res.status(400).json({ error: 'Check your input and try again.' })
    if (err.code === '23505')
      return res.status(409).json({ error: 'That email or prediction is already registered.' })
    console.error('Request failed', err.code || err.name)
    res.status(500).json({ error: 'Service unavailable. Please retry.' })
  }
  app.use(errors)
  const timers: NodeJS.Timeout[] = []
  const running = new Set<Promise<unknown>>()
  function worker(fn: () => Promise<unknown>, ms: number) {
    let busy = false
    timers.push(
      setInterval(() => {
        if (busy) return
        busy = true
        const p = fn()
          .catch((e) => console.error('Worker failed', e.code || e.name))
          .finally(() => {
            busy = false
            running.delete(p)
          })
        running.add(p)
      }, ms),
    )
  }
  if (auto) {
    worker(async () => {
      if (await simulate(db)) await hub.flush()
    }, 200)
    worker(async () => {
      if (await comment(db)) await hub.flush()
    }, 350)
    worker(() => summarize(db), 2500)
    worker(() => db.q("delete from attempts where sent<now()-interval '24 hours'"), 600000)
  }
  return {
    app,
    server,
    hub,
    async stop() {
      timers.forEach(clearInterval)
      hub.stop()
      if (server.listening) await new Promise<void>((r) => server.close(() => r()))
      await Promise.all(running)
    },
  }
}
