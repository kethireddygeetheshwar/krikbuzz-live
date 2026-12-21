import { test, expect } from '@playwright/test'

test('interactive ball, replay, cameras, live follow and runs chart', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto('/')
  const ball = page.getByRole('button', { name: 'Spin the cricket ball' })
  await expect(ball.locator('canvas')).toBeVisible({ timeout: 12000 })
  const box = (await ball.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 10, box.y + box.height / 2, { steps: 12 })
  await page.mouse.up()
  await ball.press('ArrowLeft')
  await page.locator('.matchfoot a').click()
  await expect(page.locator('.sphere')).toHaveCount(0)
  await expect(page.locator('.pitch canvas')).toBeVisible()
  await expect(page.locator('.replaytools .recent button').first()).toBeVisible()
  await page.getByRole('button', { name: 'Replay this delivery' }).click()
  const pinned = page.locator('.replaytools [aria-pressed=true]')
  const original = await pinned.getAttribute('aria-label')
  const delivery = page.locator('.delivery div small').first()
  const first = await delivery.innerText()
  await expect(delivery).not.toHaveText(first, { timeout: 6500 })
  expect(await pinned.getAttribute('aria-label')).toEqual(original)
  await page.getByLabel('Replay camera').selectOption('2')
  await page.getByRole('button', { name: 'Expand replay' }).click()
  await expect(page.locator('.replay')).toHaveClass(/expanded/)
  await page.keyboard.press('Escape')
  await expect(page.locator('.expanded')).toHaveCount(0)
  await page.getByLabel('Replay camera').selectOption('1')
  await page.locator('.follow').click()
  await expect(page.locator('.follow')).toBeDisabled()
  await page.locator('.bars button').first().click()
  await expect(page.locator('.runs .link')).toBeVisible()
  await page.locator('.runs .link').click()
  await page.locator('.tabs').getByText('Commentary').click()
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.evaluate(() =>
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }),
  )
  const score = page.getByRole('button', { name: 'Return to live scoreboard' })
  if (await page.evaluate(() => document.body.scrollHeight - innerHeight > 540)) {
    await score.click()
    await expect(score).toBeHidden()
  }
  expect(errors).toEqual([])
})
test('mobile replay is touch selectable and motion preferences disable autoplay', async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({
    baseURL,
    hasTouch: true,
    isMobile: true,
    viewport: { width: 360, height: 800 },
  })
  await page.goto('/#live')
  await page.locator('.replaytools .recent button').first().tap()
  await expect(page.locator('.follow')).toBeEnabled()
  await page.locator('.follow').tap()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.getByText('Load 3D replay').tap()
  await expect(page.locator('.pitch canvas')).toBeVisible()
  await page.close()
})
