import { test, expect } from '@playwright/test'
import { initial, innings, deliver } from '../src/game'
test('What If ignores an old cache and shows last-ball chase outcomes', async ({ page }) => {
  const cached = initial(42)
  await page.addInitScript((state) => (localStorage.scorecard = JSON.stringify(state)), cached)
  const chase = initial(43)
  chase.current = innings(2, 121)
  for (let n = 0; n < 119; n++) deliver(chase, { runs: 1 })
  await page.route('**/api/matches', (route) => route.fulfill({ json: { matches: [chase] } }))
  await page.routeWebSocket(/\/ws\?/, (socket) =>
    socket.send(JSON.stringify({ type: 'sync', state: chase })),
  )
  await page.goto('/#whatif')
  await expect(page.locator('.pinLine')).toContainText('Round 43')
  await expect(page.locator('.caseValue strong')).toHaveText(['100%', '0%'])
  const b = page.getByRole('group', { name: 'Scenario B' })
  await b.getByRole('button', { name: '1 run' }).click()
  await expect(page.locator('.branchStats').last()).toContainText('Ties 500')
})
test('What If pins a delivery, pairs choices and reveals the actual next ball', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  await expect(page.locator('.badge')).toBeVisible()
  await page.locator('.shortcuts a[href="#whatif"]').click()
  const marker = page.locator('.pinLine span').first()
  const pinned = await marker.innerText()
  await expect(page.locator('.caseValue')).toHaveCount(2)
  const a = page.getByRole('group', { name: 'Scenario A' })
  const b = page.getByRole('group', { name: 'Scenario B' })
  await a.getByRole('button', { name: 'Dot ball' }).click()
  await b.getByRole('button', { name: 'Dot ball' }).click()
  await expect(b.getByRole('button', { name: 'Dot ball' })).toHaveAttribute('aria-pressed', 'true')
  await expect(a.getByRole('button', { name: 'Dot ball' })).toHaveAttribute('aria-pressed', 'false')
  await a.getByRole('button', { name: '6 runs' }).click()
  const slider = page.getByRole('slider')
  await slider.press('Home')
  await expect(page.locator('.caseValue strong')).toHaveText(['100%', '100%'])
  await slider.press('ArrowRight')
  await expect(page.locator('.pinLine')).toContainText('Actual next ball', { timeout: 8000 })
  await expect(marker).toHaveText(pinned)
  await page.getByRole('button', { name: 'Use latest score' }).click()
  await expect(marker).not.toHaveText(pinned)
  await expect(page.locator('.tiles')).toHaveCount(2)
  for (const width of [1440, 360]) {
    await page.setViewportSize({ width, height: 900 })
    await page.locator('.lab').screenshot({ path: 'tmp/lab' + width + '.jpg', quality: 88 })
  }
  expect(errors).toEqual([])
})
