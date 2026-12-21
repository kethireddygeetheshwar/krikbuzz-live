import lockfile from 'proper-lockfile'
import pg from 'pg'
import { readFileSync, mkdirSync } from 'node:fs'
import { initial, type State, type Ball } from './game.ts'
import { PGlite } from '@electric-sql/pglite'

export type Query = <T = any>(sql: string, args?: unknown[]) => Promise<T[]>
type Tx = <T>(fn: (q: Query) => Promise<T>) => Promise<T>
export async function database(
  url = process.env.DATABASE_URL,
  path = process.env.DATA_DIR || 'data',
) {
  let q: Query, tx: Tx, close: () => Promise<void>
  const schema = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
  if (url) {
    const pool = new pg.Pool({ connectionString: url, max: 12 })
    pool.on('error', () => console.error('Database connection lost'))
    await pool.query(schema)
    q = async (sql, args) => (await pool.query(sql, args)).rows
    tx = async (fn) => {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const value = await fn(async (sql, args) => (await client.query(sql, args)).rows)
        await client.query('COMMIT')
        return value
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
    }
    close = () => pool.end()
  } else {
    if (path !== 'memory://') mkdirSync(path, { recursive: true })
    const release =
      path === 'memory://'
        ? null
        : await lockfile.lock(path, {
            stale: 10000,
            retries: { retries: 6, minTimeout: 500, maxTimeout: 2500 },
          })
    const db = new PGlite(path)
    await db.exec(schema)
    q = async <T>(sql: string, args?: unknown[]) => (await db.query<T>(sql, args)).rows
    tx = (fn) =>
      db.transaction((tr) =>
        fn(async <T>(sql: string, args?: unknown[]) => (await tr.query<T>(sql, args)).rows),
      )
    close = async () => {
      await db.close()
      await release?.()
    }
  }
  await q("insert into matches(id,state) values('demo',$1) on conflict do nothing", [
    JSON.stringify(initial()),
  ])
  return { q, tx, close }
}
export type DB = Awaited<ReturnType<typeof database>>
export async function state(q: Query, lock = false): Promise<State> {
  return (await q("select state from matches where id='demo'" + (lock ? ' for update' : '')))[0]
    .state
}
export async function history(q: Query, from: number, to = 2147483647, limit = 128) {
  return (
    await q(
      "select delivery,body,status from balls join commentary using(match,seq) where match='demo' and seq>$1 and seq<=$2 order by seq limit $3",
      [from, to, limit],
    )
  ).map(({ delivery, body, status }): Ball => ({ ...delivery, commentary: body, status }))
}
// Serializing on the match row orders commits even for concurrent chat and AI writes.
export async function publish(q: Query, payload: object) {
  const [{ version }] = await q(
    "update matches set version=version+1 where id='demo' returning version",
  )
  await q('insert into events values($1,$2)', [version, JSON.stringify(payload)])
  if (Number(version) % 100 === 0)
    await q('delete from events where version<$1', [Number(version) - 500])
}
