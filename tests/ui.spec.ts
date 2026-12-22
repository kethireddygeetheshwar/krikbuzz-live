import './offline'
import './visuals'
import './whatif'
import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
test('landing, match changes, signup, picks, moderation, fan chat, grounded answers and profile', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('422')) errors.push(m.text())
  })
  page.on('requestfailed', (r) => {
    if (!r.failure()?.errorText.includes('ABORTED')) errors.push(r.url())
  })
  await page.goto('/')
  await expect(page.locator('.badge')).toBeVisible()
  await expect(page.locator('.team strong').first()).toHaveText(/\d+\/\d+/)
  await page.getByText('Explore Krikbuzz', { exact: true }).first().click()
  await expect(page).toHaveURL(/features/)
  await page.getByText('Enter Live Match').click()
  await expect(page.locator('.delivery').first()).toBeVisible()
  const latest = await page.locator('.delivery div small').first().innerText()
  await expect(page.locator('.delivery div small').first()).not.toHaveText(latest, {
    timeout: 6000,
  })
  await expect(page.locator('.delivery p').first()).not.toHaveText('Commentary pending…')
  await page.getByText('Sign up', { exact: true }).click()
  const password = randomUUID()
  await page.getByLabel('Display name').fill('First fan')
  await page.getByLabel('Email').fill('fan@example.org')
  await page.getByLabel('Password').fill(password)
  await page.getByText('Create account').click()
  await expect(page.locator('.user')).toHaveText('First fan')
  await page.locator('.tabs').getByText('Predictions').click()
  for (let k = 0; k < 2; k++) {
    await page.locator('.choices button').nth(1).click()
    await page.getByText('Submit prediction').click()
    if (
      (await page.locator('.pick').count()) ||
      (await page.locator('.pick').first().isVisible({ timeout: 1000 }))
    )
      break
    await page.waitForTimeout(700)
    if (await page.locator('.pick').count()) break
  }
  await expect(page.locator('.pick').first()).toContainText('6-10')
  await page.locator('.tabs').getByText('Fan Chat').click()
  const input = page.getByPlaceholder('Write a message…')
  await input.fill('You idiot')
  await input.press('Enter')
  await expect(page.getByText(/Message blocked/)).toBeVisible()
  await input.fill('Great over!')
  await input.press('Enter')
  await expect(page.locator('.message')).toContainText('Great over!')
  await page.locator('.tabs').getByText('Ask the Match').click()
  await page.getByText('What is the current run rate?').click()
  await expect(page.locator('.ask b')).toContainText('runs per over')
  await page.getByPlaceholder('Ask a question…').fill('Who will win?')
  await page.getByRole('button', { name: 'Send' }).click()
  await expect(page.locator('.ask b').last()).toContainText("I don't have enough")
  await page.locator('.tabs').getByText('Leaderboard').click()
  await expect(page.locator('tr.mine')).toBeVisible({ timeout: 46000 })
  await page.locator('.user').click()
  await page.getByText('Log out').click()
  await page.getByText('Log in', { exact: true }).click()
  await page.getByLabel('Email').fill('fan@example.org')
  await page.getByLabel('Password').fill(password)
  await page.locator('dialog form button').click()
  await expect(page.locator('.user')).toHaveText('First fan')
  expect(errors).toEqual([])
})
test('screens at all widths, mobile navigation and reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.badge')).toBeVisible()
  for (const width of [360, 375, 390, 430, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    for (const id of [
      'home',
      'live',
      'whatif',
      'commentary',
      'scorecard',
      'predictions',
      'leaderboard',
      'chat',
      'ask',
    ]) {
      await page.goto('/#' + id)
      if (id === 'home') await expect(page.locator('h1')).toBeVisible()
      else await expect(page.locator('.tabs .active')).toHaveAttribute('href', '#' + id)
      await page.evaluate(() => document.fonts.ready)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        width + ' ' + id,
      ).toBeLessThanOrEqual(width)
      if ([360, 1440].includes(width))
        await page.screenshot({
          path: 'tmp/' + id + width + '.jpg',
          quality: 80,
          fullPage: id !== 'commentary',
        })
    }
  }
  await page.goto('/#home')
  await expect(page.locator('canvas')).toHaveCount(0)
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByLabel('Menu').click()
  await page.locator('header').getByText('Live Match').click()
  await expect(page.locator('.score')).toBeVisible()
})
test('delayed startup, reconnect and admin actions', async ({ page, context }) => {
  await page.route('**/api/matches', async (route) => {
    await new Promise((r) => setTimeout(r, 700))
    await route.continue()
  })
  await page.goto('/#live')
  await expect(page.getByText('Loading match…')).toBeVisible()
  await expect(page.locator('.badge')).toBeVisible()
  await context.setOffline(true)
  await expect(page.locator('.notice')).toBeVisible()
  await page.waitForTimeout(2900)
  await context.setOffline(false)
  await expect(page.locator('.badge')).toBeVisible({ timeout: 10000 })
  await page.getByText('Log in', { exact: true }).click()
  await page.getByLabel('Email').fill('admin@example.test')
  await page.getByLabel('Password').fill(process.env.E2E_ADMIN_PASSWORD!)
  await page.locator('dialog form button').click()
  await page.locator('header nav').getByText('Admin').click()
  await page.getByText('Simulate one ball').click()
  await expect(page.getByText(/Sent #/)).toBeVisible()
  await page.screenshot({ path: 'tmp/admin.jpg', fullPage: true })
})
