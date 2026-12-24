/**
 * Build-time packaging for the shared curriculum.
 *
 * Everything under ../curriculum is the source of truth. This plugin reads it at
 * dev/build time and serves or emits derived assets; nothing is copied into
 * web/ source. Emitted:
 *   content.json       all learner content plus an audio lookup map
 *   audio/**           the MP3s referenced by audio_manifest.json
 *   strokes/<id>.json  per-character stroke data, rounded to 4 dp
 *   scenes/<id>.*      animated scene artwork (SVG) and its still poster (WebP)
 *   fonts/*.woff2      Noto Sans Ethiopic from the bundled TTF, subset to the glyphs in use
 */
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin, ViteDevServer } from 'vite'
import type { Scene } from '../src/content/types'

const appRoot = path.resolve(__dirname, '../../curriculum')
const dataDir = path.join(appRoot, 'Data')
/** Glyph stroke widths measured by the iOS app (CoreText) for the tracing corridor; see FidelTests/GoldenFixtureTests.swift. */
const traceFixture = path.resolve(__dirname, '../../fixtures/trace.json')

const readJSON = (file: string) => JSON.parse(fs.readFileSync(path.join(dataDir, `${file}.json`), 'utf8'))

const scenesDir = path.join(appRoot, 'Scenes')

interface ManifestEntry {
  contentType: string
  contentId: string
  file: string
}

/** curriculum/Data/scenes.json. `clip` names a file under curriculum, and is absent when a line has no usable clip. */
type SourceScene = Omit<Scene, 'lines'> & { lines: (Scene['lines'][number] & { clip?: string })[] }

export function buildContent() {
  const manifest: ManifestEntry[] = readJSON('audio_manifest')
  const audio: Record<string, string> = {}
  for (const entry of manifest) audio[`${entry.contentType}:${entry.contentId}`] = entry.file.replace(/^Audio\//, '')
  const scenes = (readJSON('scenes') as SourceScene[]).map((scene) => ({
    ...scene,
    lines: scene.lines.map(({ clip, ...line }) => {
      if (clip) audio[`sceneLine:${scene.id}-${line.lineNum}`] = clip.replace(/^Audio\//, '')
      return line
    }),
  }))
  return {
    fidelChart: readJSON('fidel_chart'),
    patterns: readJSON('patterns'),
    vocabulary: readJSON('vocabulary'),
    phrases: readJSON('phrases'),
    conversations: readJSON('conversations'),
    culturalNotes: readJSON('cultural_notes'),
    readingPassages: readJSON('reading_passages'),
    sentenceExercises: readJSON('sentence_exercises'),
    numbers: readJSON('numbers'),
    scenes,
    audio,
    glyphStrokeWidths: JSON.parse(fs.readFileSync(traceFixture, 'utf8')).glyphStrokeWidths as Record<string, number>,
  }
}

const round = (value: unknown): unknown => {
  if (typeof value === 'number') return Math.round(value * 1e4) / 1e4
  if (Array.isArray(value)) return value.map(round)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, round(v)]))
  }
  return value
}

function strokeFiles(): Map<string, string> {
  const raw = JSON.parse(fs.readFileSync(path.join(appRoot, 'fidel_stroke_data.json'), 'utf8'))
  const files = new Map<string, string>()
  for (const [id, character] of Object.entries(raw.characters)) files.set(id, JSON.stringify(round(character)))
  return files
}

const ethiopic = /[\u1200-\u139F\u2D80-\u2DDF\uAB00-\uAB2F]/u

/** Every Ethiopic character the content and the web UI use, so the font can be subset to exactly those glyphs. */
function usedEthiopic(): string {
  const webRoot = path.resolve(__dirname, '..')
  const sources = [path.join(webRoot, 'index.html')]
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(tsx?|html)$/.test(entry.name)) sources.push(full)
    }
  }
  walk(path.join(webRoot, 'src'))
  const text = JSON.stringify(buildContent()) + sources.map((f) => fs.readFileSync(f, 'utf8')).join('')
  return [...new Set([...text].filter((ch) => ethiopic.test(ch)))].join('')
}

/** WOFF2 of the app's Noto Sans Ethiopic, subset to the glyphs Fidel actually shows (~121 KB instead of ~397 KB). */
async function woff2(ttf: string): Promise<Buffer> {
  const { default: subset } = await import('subset-font')
  return Buffer.from(await subset(fs.readFileSync(path.join(appRoot, ttf)), `${usedEthiopic()} `, { targetFormat: 'woff2' }))
}

const fonts: Record<string, string> = {
  'fonts/NotoSansEthiopic.woff2': 'NotoSansEthiopic-Regular.ttf',
}

const contentTypes: Record<string, string> = {
  '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp',
}
const contentType = (file: string) => contentTypes[path.extname(file)] ?? 'application/json'

export function fidelContent(): Plugin {
  let outDir = 'dist'
  let building = false
  let strokes: Map<string, string> | undefined
  const fontCache = new Map<string, Buffer>()

  return {
    name: 'fidel-content',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
      building = config.command === 'build'
    },
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0] ?? '').replace(server.config.base, '/')
        try {
          if (url === '/content.json') {
            res.setHeader('Content-Type', contentType(url))
            return res.end(JSON.stringify(buildContent()))
          }
          if (url.startsWith('/audio/')) {
            const file = path.join(appRoot, 'Audio', url.slice('/audio/'.length))
            if (!file.startsWith(path.join(appRoot, 'Audio')) || !fs.existsSync(file)) return next()
            res.setHeader('Content-Type', contentType(file))
            return fs.createReadStream(file).pipe(res)
          }
          if (url.startsWith('/scenes/')) {
            const file = path.join(scenesDir, path.basename(url))
            if (!fs.existsSync(file)) return next()
            res.setHeader('Content-Type', contentType(file))
            return fs.createReadStream(file).pipe(res)
          }
          if (url.startsWith('/strokes/')) {
            strokes ??= strokeFiles()
            const body = strokes.get(path.basename(url, '.json'))
            if (!body) return next()
            res.setHeader('Content-Type', contentType(url))
            return res.end(body)
          }
          const ttf = fonts[url.slice(1)]
          if (ttf) {
            if (!fontCache.has(url)) fontCache.set(url, await woff2(ttf))
            res.setHeader('Content-Type', contentType(url))
            return res.end(fontCache.get(url))
          }
        } catch (error) {
          return next(error)
        }
        next()
      })
    },
    // Precached by the service worker, so emitted into the bundle itself.
    async generateBundle() {
      const content = buildContent()
      for (const file of content.scenes.flatMap(({ id }) => [`${id}.svg`, `${id}.webp`])) {
        this.emitFile({ type: 'asset', fileName: `scenes/${file}`, source: fs.readFileSync(path.join(scenesDir, file)) })
      }
      this.emitFile({ type: 'asset', fileName: 'content.json', source: JSON.stringify(content) })
      for (const [target, ttf] of Object.entries(fonts)) {
        this.emitFile({ type: 'asset', fileName: target, source: await woff2(ttf) })
      }
    },
    // Cached on first use at runtime (see vite.config.ts), so copied after bundling.
    // The dev server also calls this when it restarts, which must not touch the output of a build.
    async closeBundle() {
      if (!building || !fs.existsSync(outDir)) return
      const content = buildContent()
      for (const file of new Set(Object.values(content.audio))) {
        const target = path.join(outDir, 'audio', file)
        fs.mkdirSync(path.dirname(target), { recursive: true })
        fs.copyFileSync(path.join(appRoot, 'Audio', file), target)
      }

      fs.mkdirSync(path.join(outDir, 'strokes'), { recursive: true })
      for (const [id, body] of strokeFiles()) fs.writeFileSync(path.join(outDir, 'strokes', `${id}.json`), body)
    },
  }
}
