import { WebSocket } from 'ws'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
const url = process.argv[2] || 'http://127.0.0.1:3000'
async function get(path) {
  const r = await fetch(url + path, { signal: AbortSignal.timeout(12000) })
  assert.equal(r.status, 200)
  return r.json()
}
const { status } = await get('/api/health')
assert.equal(status, 'ok')
const [s] = (await get('/api/matches')).matches
const last = Math.max(0, s.seq - 3)
const { balls } = await get('/api/matches/demo/balls?since=' + last)
assert.equal(balls[0].seq, last + 1)
console.log('Health OK, demo seq', s.seq)
const socket = new WebSocket(url.replace(/^http/, 'ws') + '/ws?matchId=demo&since=' + last, {
  origin: url,
})
const received = []
let synced = false,
  live = 0
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('No live ball within 15s')), 15000)
    socket.on('error', reject)
    socket.on('message', (raw) => {
      const e = JSON.parse(String(raw))
      if (e.type === 'sync') synced = true
      if (e.type !== 'ball') return
      received.push(e.seq)
      if (synced && ++live === 3) {
        clearTimeout(timeout)
        resolve()
      }
    })
  })
  received.forEach((n, k) => assert.equal(n, last + k + 1))
  console.log('Ordered WS sequences', received, 'including', live, 'live deliveries')
} finally {
  socket.terminate()
}
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  page.on('pageerror', (err) => console.error(err))
  await page.goto(url)
  await page.locator('.badge').waitFor({ timeout: 15000 })
  console.log('Rendered preview', await page.locator('.matchline').innerText())
  await page.getByText('Enter Live Match').click()
  await page.locator('.delivery').first().waitFor()
  console.log('Latest delivery', await page.locator('.delivery').first().innerText())
  await page.locator('.tabs').getByText('Ask the Match').click()
  await page.getByText('What is the current run rate?').click()
  await page.locator('.ask b').waitFor({ timeout: 10000 })
  console.log('Ask', await page.locator('.ask b').innerText())
} finally {
  await browser.close()
}
