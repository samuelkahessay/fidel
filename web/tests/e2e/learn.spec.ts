import { expect, test } from '@playwright/test'
import { openApp, totalXP } from './helpers'

test('the root opens straight into a lesson recommendation', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Greetings & Introductions' })).toBeVisible()
  await page.getByRole('link', { name: 'Start lesson' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Greetings & Introductions' })).toBeVisible()
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('link', { name: 'Continue lesson' })).toHaveAttribute('href', '#/lesson/1')
})

test('old app bookmarks preserve the lesson, query and progress', async ({ page, baseURL }) => {
  await page.goto('./app/?from=bookmark#/lesson/3')
  await expect(page).toHaveURL(new URL('./?from=bookmark#/lesson/3', baseURL).href)
  await expect(page.getByRole('heading', { name: 'Questions & Directions' })).toBeVisible()
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByRole('link', { name: 'Continue lesson' })).toHaveAttribute('href', '#/lesson/3')
  await page.reload()
  await expect(page.getByRole('link', { name: 'Continue lesson' })).toHaveAttribute('href', '#/lesson/3')
})

test('About keeps the feature overview and links back to Today', async ({ page }) => {
  await openApp(page)
  await page.getByRole('link', { name: 'About Fidel' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Amharic')
  await expect(page.getByRole('link', { name: 'Fidel for iPhone' })).toHaveAttribute('href', /apps\.apple\.com/)
  await page.getByRole('link', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible()
})

test('the old feature link still opens the overview', async ({ page, baseURL }) => {
  await page.goto('./#features')
  await expect(page).toHaveURL(new URL('./about/#features', baseURL).href)
  await expect(page.locator('#features')).toBeInViewport()
})

test('practice shortcuts stay on screen without horizontal scrolling', async ({ page }) => {
  await openApp(page)
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(page.getByRole('link', { name: 'Conversations' })).toBeInViewport()
  }
  await page.getByRole('link', { name: 'Flashcards' }).click()
  await expect(page.getByRole('heading', { name: 'Flashcards' })).toBeVisible()
})

test('Learn shows eight open lessons in themed sections with mastery rings', async ({ page }) => {
  await openApp(page, 'learn')
  for (const section of ['Script & Sounds', 'Survival Phrases', 'Building Sentences', 'Fluency']) {
    await expect(page.getByRole('heading', { name: new RegExp(section) })).toBeVisible()
  }
  await expect(page.locator('a.list-item[href^="#/lesson/"]')).toHaveCount(8)
  await expect(page.getByRole('img', { name: /New, 0% learned/ }).first()).toBeVisible()
})

test('completing a lesson awards XP, credits characters and marks it completed', async ({ page }) => {
  await openApp(page, 'lesson/1')
  for (const tab of ['Vocabulary', 'Phrases', 'Culture', 'Patterns']) {
    await page.getByRole('tab', { name: tab }).click()
    await expect(page.getByRole('tab', { name: tab })).toHaveAttribute('aria-selected', 'true')
  }
  await page.getByRole('button', { name: 'Complete lesson' }).click()
  await expect(page.getByRole('status')).toContainText('Lesson complete')
  // 25 XP for the lesson plus 2 XP per Fidel character the lesson uses.
  expect(await totalXP(page)).toBeGreaterThan(25)
  await openApp(page, 'learn')
  await expect(page.locator('a[href="#/lesson/1"]')).toContainText('completed')
})

test('a conversation plays line by line and can be completed', async ({ page }) => {
  await openApp(page, 'conversation/1')
  await expect(page.locator('.conversation-line')).toHaveCount(9)
  await page.getByRole('button', { name: 'Finish conversation' }).click()
  await expect(page.getByRole('status').last()).toContainText('Conversation practiced')
})

test('role-play hides your lines until you reveal them', async ({ page }) => {
  await openApp(page, 'conversation/1')
  await page.getByRole('button', { name: /^Be / }).first().click()
  await expect(page.getByRole('button', { name: 'Say it, then reveal' }).first()).toBeVisible()
})

test('moving from one lesson to another resets the completion state', async ({ page }) => {
  await openApp(page, 'lesson/1')
  await page.getByRole('button', { name: 'Complete lesson' }).click()
  await page.goto('./#/lesson/2')
  await expect(page.getByRole('button', { name: 'Complete lesson' })).toBeVisible()
})
