import { expect, test } from '@playwright/test'

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the alphabet page shows all 238 characters', async ({ page }) => {
    const font = page.waitForResponse((r) => r.url().endsWith('NotoSansEthiopic.woff2') && r.ok())
    await page.goto('./guide/alphabet/')
    await font
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Amharic alphabet')
    await expect(page.locator('.chart-table tbody td')).toHaveCount(238)
    await expect(page.getByText('Select a character to hear it')).toBeHidden()
  })

  test('the scenes page shows every line with its English', async ({ page }) => {
    await page.goto('./guide/scenes/')
    await expect(page.locator('.guide-scenes section')).toHaveCount(20)
    await expect(page.getByText('I’d like a coffee.')).toBeVisible()
  })

  test('the numbers page lists the thirteen months', async ({ page }) => {
    await page.goto('./guide/numbers/')
    await expect(page.getByRole('table', { name: 'Months of the Ethiopian year' }).locator('tbody tr')).toHaveCount(13)
  })
})

test('a character on the alphabet page plays its clip', async ({ page }) => {
  await page.goto('./guide/alphabet/')
  const clip = page.waitForRequest((r) => r.url().includes('/audio/fidel/'))
  await page.getByRole('button', { name: 'ሀ ha', exact: true }).click()
  await clip
})

test('a guide scene links to the same scene in the app', async ({ page }) => {
  await page.goto('./guide/scenes/')
  await page.getByRole('link', { name: /Watch and practice.*The missing key/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'The missing key' })).toBeVisible()
})

test('pages fit a phone without sideways scrolling', async ({ page }) => {
  for (const guide of ['alphabet', 'scenes', 'numbers']) {
    await page.goto(`./guide/${guide}/`)
    await page.setViewportSize({ width: 360, height: 800 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  }
})
