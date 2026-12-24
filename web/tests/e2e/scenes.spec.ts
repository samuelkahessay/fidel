import { expect, test } from '@playwright/test'
import { content, openApp, totalXP } from './helpers'

test('the gallery opens a scene, and tapping a line plays its clip', async ({ page }) => {
  const { scenes } = await content(page)
  await openApp(page, 'scenes')
  await expect(page.locator('.scene-card')).toHaveCount(scenes.length)
  await page.getByRole('link', { name: /How much is this\?/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'How much is this?' })).toBeVisible()
  await expect(page.locator('.scene-stage svg')).toBeVisible()

  const clip = page.waitForRequest((r) => r.url().includes('/audio/') && r.url().endsWith('.mp3'))
  const line = page.getByRole('button', { name: /It’s fifty birr/ })
  await line.click()
  await clip
  await expect(line).toHaveAttribute('aria-current', 'true')
})

test('playing a scene moves through its lines and can be stopped', async ({ page }) => {
  await openApp(page, 'scene/coffee')
  await page.getByRole('button', { name: 'Play scene' }).click()
  await expect(page.getByRole('button', { name: /I’d like a coffee/ })).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('button', { name: /Thank you/ })).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: 'Stop' }).click()
  await expect(page.locator('[aria-current="true"].scene-line')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Play scene' })).toBeVisible()
})

test('answering every line of a scene awards XP and offers the next scene', async ({ page }) => {
  const { scenes } = await content(page)
  const scene = scenes.find((s) => s.id === 'at-the-door')!
  await openApp(page, 'scene/at-the-door')
  await page.getByRole('button', { name: 'Your turn' }).click()
  for (let i = 0; i < scene.lines.length; i++) {
    const english = await page.getByRole('heading', { level: 2 }).innerText()
    const line = scene.lines.find((l) => l.english === english)!
    await page.getByRole('button', { name: line.amharic, exact: true }).click()
    await expect(page.getByRole('status')).toContainText('Correct!')
    await page.getByRole('button', { name: /^(Next|See results)$/ }).click()
  }
  await expect(page.getByRole('status')).toContainText(`${scene.lines.length} of ${scene.lines.length} correct`)
  await expect(page.getByRole('link', { name: /Next scene/ })).toBeVisible()
  expect(await totalXP(page)).toBe(scene.lines.length * 10)
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  test('the artwork holds still while lines advance', async ({ page }) => {
    await openApp(page, 'scene/coffee')
    await expect(page.locator('.scene-stage svg')).toBeVisible()
    await page.getByRole('button', { name: 'Play scene' }).click()
    const paused = () => page.locator('.scene-stage svg').evaluate((svg: SVGSVGElement) => svg.animationsPaused())
    expect(await paused()).toBe(true)
    await expect(page.getByRole('button', { name: /Thank you/ })).toHaveAttribute('aria-current', 'true')
    expect(await paused()).toBe(true)
  })
})

test('listening hides the words until you answer', async ({ page }) => {
  await openApp(page, 'practice/listening')
  const card = page.locator('.listening')
  for (let i = 1; i <= 10; i++) {
    await expect(page.locator('.topbar .chip')).toHaveText(`${i}/10`)
    await expect(card.locator('[lang="am"]')).toHaveCount(0)
    await page.locator('.option').first().click()
    await expect(card.locator('[lang="am"]')).toHaveCount(1)
    await page.getByRole('button', { name: /^(Next|See results)$/ }).click()
  }
  await expect(page.getByRole('status')).toContainText('of 10 correct')
})
