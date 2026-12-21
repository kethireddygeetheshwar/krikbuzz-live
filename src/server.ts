import { randomBytes } from 'node:crypto'
import { database } from './db.ts'
import { createApp, seed } from './api.ts'
const prod = process.env.NODE_ENV === 'production'
if (
  prod &&
  (!process.env.DATABASE_URL ||
    !process.env.APP_ORIGIN ||
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32)
)
  throw Error('Production requires DATABASE_URL, APP_ORIGIN and a strong JWT_SECRET')
const db = await database()
await seed(db)
const api = await createApp(db, process.env.JWT_SECRET || randomBytes(48).toString('hex'))
const port = Number(process.env.PORT || 3000)
api.server.listen(port, process.env.HOST || (prod ? '0.0.0.0' : '127.0.0.1'), () =>
  console.log('Krikbuzz listening on port ' + port),
)
async function stop() {
  await api.stop()
  await db.close()
  process.exit()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
