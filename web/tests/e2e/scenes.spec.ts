import { expect, type Page, test } from '@playwright/test'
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

/** Records how each clip on the page finishes, as "ended <n>" or "cut <n>" in the order they started. */
async function recordClips(page: Page) {
  await page.addInitScript(() => {
    const log: string[] = ((window as unknown as { clips: string[] }).clips = [])
    let count = 0
    const play = HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play = function () {
      const n = ++count
      this.addEventListener('playing', () => log.push(`playing ${n}`), { once: true })
      this.addEventListener('pause', () => log.push(`${this.ended ? 'ended' : 'cut'} ${n}`), { once: true })
      return play.call(this)
    }
  })
  return () => page.evaluate(() => (window as unknown as { clips: string[] }).clips)
}

test('a scene waits for each clip, however late it loads', async ({ page }) => {
  const clips = await recordClips(page)
  await page.route('**/audio/**', async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue() })
  await openApp(page, 'scene/coffee')
  await page.getByRole('button', { name: 'Play scene' }).click()
  await expect(page.getByRole('button', { name: 'Play scene' })).toBeVisible({ timeout: 20_000 })
  expect(await clips()).toEqual(['playing 1', 'ended 1', 'playing 2', 'ended 2'])
})

test('artwork that arrives late still plays the whole line', async ({ page }) => {
  let release = () => {}
  const held = new Promise<void>((r) => { release = r })
  await page.route(/\/audio\/|\/scenes\/at-the-door\.svg/, async (route) => { await held; await route.continue() })
  await openApp(page, 'scene/at-the-door')
  await page.getByRole('button', { name: 'Play scene' }).click()
  await page.waitForTimeout(3000) // Past the first line, which lasts 2.5 seconds around a half-second clip.
  release()
  await expect(page.locator('.scene-stage svg')).toBeVisible()
  const start = Date.now()
  await expect(page.locator('.scene-line').nth(1)).toHaveAttribute('aria-current', 'true')
  expect(Date.now() - start).toBeGreaterThan(2000)
})

for (const button of ['Stop', 'Your turn']) {
  test(`${button} keeps the next line from starting`, async ({ page }) => {
    const clips = await recordClips(page)
    // Later than the first line's animation, so only the clip is holding the scene there.
    await page.route('**/audio/**', async (route) => { await new Promise((r) => setTimeout(r, 3500)); await route.continue() })
    await openApp(page, 'scene/coffee')
    await page.getByRole('button', { name: 'Play scene' }).click()
    await expect.poll(clips).toEqual(['playing 1'])
    let requests = 0
    page.on('request', (r) => { if (r.url().includes('/audio/')) requests++ })
    await page.getByRole('button', { name: button }).click()
    await expect.poll(clips).toEqual(['playing 1', 'cut 1'])
    await page.waitForTimeout(500)
    expect(requests).toBe(0)
  })
}

test('a line without a clip silences the one before it', async ({ page }) => {
  const clips = await recordClips(page)
  await openApp(page, 'scene/missing-key')
  await page.getByRole('button', { name: /on the table/ }).click()
  await expect.poll(clips).toEqual(['playing 1'])
  await page.getByRole('button', { name: /Where’s the key/ }).click()
  await expect.poll(clips).toEqual(['playing 1', 'cut 1'])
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

test('listening offers to skip a clip that cannot play, without scoring it', async ({ page }) => {
  await openApp(page, 'practice/listening')
  await page.route('**/audio/**', (route) => route.abort())
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expect(page.getByRole('status')).toContainText("This clip couldn't play")
  await page.getByRole('button', { name: 'Skip', exact: true }).click()
  for (let i = 2; i <= 10; i++) {
    await page.locator('.option').first().click()
    await page.getByRole('button', { name: /^(Next|See results)$/ }).click()
  }
  await expect(page.getByRole('status')).toContainText('of 9 correct, 1 skipped')
})

test('listening gives up on a clip that never arrives', async ({ page }) => {
  await openApp(page, 'practice/listening')
  await page.route('**/audio/**', () => { /* Never answered. */ })
  await page.getByRole('button', { name: 'Listen', exact: true }).click()
  await expect(page.getByRole('status')).toContainText("This clip couldn't play", { timeout: 12_000 })
})
