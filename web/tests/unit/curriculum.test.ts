// Checks the shared curriculum itself, so a slip in a content pull request fails here with the entry named.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildContent } from '../../plugins/content'
import { artworkFaults } from './artwork'

const root = path.resolve(__dirname, '../../../curriculum')
const content = buildContent()

/** Every string in the content, with the path to it. */
function* strings(value: unknown, at: string): Generator<[at: string, key: string, text: string]> {
  if (typeof value === 'string') yield [at, at.split('.').at(-1)!, value]
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) yield* strings(child, `${at}.${key}`)
  }
}
const { audio, glyphStrokeWidths: _, ...learner } = content
const text = Object.entries(learner).flatMap(([name, value]) => [...strings(value, name)])

describe('curriculum text', () => {
  it('writes Amharic fields in Ethiopic script', () => {
    // "[name]" marks the blank in a template phrase.
    const latin = text.filter(([, key, s]) => key.startsWith('amharic') && /[A-Za-z]/.test(s.replace(/\[\w+\]/g, '')))
    expect(latin).toEqual([])
  })

  it('has no empty or placeholder entries', () => {
    const required = ['amharic', 'transliteration', 'english', 'title', 'character', 'romanization']
    const broken = text.filter(([, key, s]) => (required.includes(key) && !s.trim()) || /\b(placeholder|todo|lorem)\b/i.test(s))
    expect(broken).toEqual([])
  })

  it('gives every entry its own id', () => {
    for (const [name, list] of Object.entries(learner)) {
      if (!Array.isArray(list) || !('id' in list[0])) continue
      const ids = list.map((entry) => (entry as { id: string | number }).id)
      expect(ids.filter((id, i) => ids.indexOf(id) !== i), name).toEqual([])
    }
  })

  it('links culture notes to conversations that exist', () => {
    const known = new Set(content.conversations.map((c: { id: number }) => c.id))
    const missing = content.culturalNotes.filter((n: { conversationIds: number[] }) => n.conversationIds.some((id) => !known.has(id)))
    expect(missing).toEqual([])
  })
})

it('bundles every pronunciation clip the content refers to', () => {
  const missing = Object.entries(audio).filter(([, file]) => !fs.existsSync(path.join(root, 'Audio', file)))
  expect(missing).toEqual([])
})

describe('scenes', () => {
  it('are the only artwork, since the build ships the whole folder', () => {
    const listed = content.scenes.flatMap((s) => [`${s.id}.svg`, `${s.id}.webp`])
    expect(fs.readdirSync(path.join(root, 'Scenes')).filter((f) => !f.startsWith('.')).sort()).toEqual(listed.sort())
  })
  for (const scene of content.scenes) {
    it(scene.title, () => {
      const art = fs.readFileSync(path.join(root, 'Scenes', `${scene.id}.svg`), 'utf8')
      expect(artworkFaults(art)).toEqual([])
      expect(scene.lines.map((l) => l.lineNum)).toEqual(scene.lines.map((_, i) => i + 1))
      const times = scene.lines.flatMap((l) => [l.start, l.end])
      expect(times).toEqual([...times].sort((a, b) => a - b))
    })
  }
})

describe('artwork check', () => {
  const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`
  it('accepts drawing', () => {
    expect(artworkFaults(wrap('<g fill="url(#sky)"><use href="#cup"/><text x="1">ቡና</text></g>'))).toEqual([])
  })
  for (const body of [
    '<script>1</script>', '<style>.btn{display:none}</style>', '<foreignObject/>', '<g onclick="x()"/>', '<g style="position:fixed"/>',
    '<use href="https://example.com/a.svg#b"/>', '<g fill="url(https://example.com/a)"/>', '<g fill="\\75rl(https://example.com/a)"/>', '<set attributeName="href" to="#x"/>',
    "<g onclick='x()'/>", '<g fill="&#106;"/>', '<!-- --><g/>',
  ]) {
    it(`rejects ${body}`, () => expect(artworkFaults(wrap(body))).not.toEqual([]))
  }
})
