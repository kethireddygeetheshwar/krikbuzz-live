import { test, expect } from '@playwright/test'
test('last scorecard survives an offline reload and resynchronizes', async ({ page, context }) => {
  await page.goto('/#scorecard')
  await expect(page.locator('.badge')).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await expect(page.locator('.notice')).toHaveText('Offline')
  await page.reload()
  await expect(page.locator('table').first()).toBeVisible()
  await expect(page.locator('.notice')).toHaveText('Offline')
  await expect(page.locator('.badge')).toHaveCount(0)
  await context.setOffline(false)
  await expect(page.locator('.badge')).toBeVisible({ timeout: 12000 })
})
