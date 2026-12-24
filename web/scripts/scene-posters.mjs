// Renders the still for each scene in curriculum/Data/scenes.json.
//   npm run scene-posters [id ...]
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from '@playwright/test'

const curriculum = path.resolve(import.meta.dirname, '../../curriculum')
const only = process.argv.slice(2)
const scenes = JSON.parse(fs.readFileSync(path.join(curriculum, 'Data/scenes.json'), 'utf8'))
  .filter((scene) => only.length === 0 || only.includes(scene.id))
const [width, height] = [540, 648]

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height } })
for (const scene of scenes) {
  const file = path.join(curriculum, 'Scenes', scene.id)
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw;height:100vh}</style>${fs.readFileSync(`${file}.svg`, 'utf8')}`)
  await page.evaluate((second) => {
    const svg = document.querySelector('svg')
    svg.pauseAnimations()
    svg.setCurrentTime(second)
  }, scene.poster)
  const png = (await page.screenshot()).toString('base64')
  const webp = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob())
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
    canvas.getContext('2d').drawImage(image, 0, 0)
    return canvas.toDataURL('image/webp', 0.82).split(',')[1]
  }, png)
  fs.writeFileSync(`${file}.webp`, Buffer.from(webp, 'base64'))
  console.log(scene.id, fs.statSync(`${file}.webp`).size)
}
await browser.close()
