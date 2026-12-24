/**
 * Fills the guide pages (web/guide/<name>/index.html) from the curriculum, as
 * plain HTML that reads without JavaScript. src/landing/guide.ts then turns
 * anything with a `data-clip` into a play button.
 *
 * Set FIDEL_SITE_URL (for example https://samuelkahessay.github.io) to add
 * canonical links, absolute preview images and a sitemap.
 */
import path from 'node:path'
import type { Plugin } from 'vite'
import type { FidelCharacter, NumericReference, Scene } from '../src/content/types'
import { fontFace } from '../src/fonts'
import { buildContent } from './content'

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const am = (s: string) => `<span lang="am">${escape(s)}</span>`

interface Site {
  base: string
  clip: (key: string) => string
}

const vowels = ['a', 'u', 'i', 'a', 'e', 'i or none', 'o']

function alphabet(chart: FidelCharacter[], { base, clip }: Site): string {
  const rows = new Map<number, FidelCharacter[]>()
  for (const c of chart) rows.set(c.rowIndex, [...(rows.get(c.rowIndex) ?? []), c])
  const body = [...rows.values()].map((row) => `<tr><th scope="row">${escape(row[0]!.consonant)}</th>${row.map((c) =>
    `<td${clip(`fidelCharacter:${c.rowIndex}-${c.vowelOrder}`)}><b lang="am">${escape(c.character)}</b> <small>${escape(c.romanization)}</small></td>`).join('')}</tr>`)
  return `
<h1>The Amharic alphabet</h1>
<p class="lead">Amharic is written in ${am('ፊደል')} (<i>fidel</i>), the Ge'ez script. Most characters are a whole syllable, a consonant with a vowel built in. The sixth form can also be the consonant alone.</p>
<p>Read the chart across. The first column is the base form, and each column to the right changes the shape a little to change the vowel. Learn the seven changes and the same patterns help you through all ${rows.size} rows. Amharic runs left to right and has no capital letters. A few extra characters carry a <i>w</i> sound, such as ${am('ቋ')} (<i>qwa</i>), and aren't in this chart.</p>
<p>Columns 1 and 4 are both written <i>a</i> here. In most rows the first is short, near the <i>a</i> in <i>about</i>, and the fourth is open, as in <i>father</i>.</p>
<div class="cta"><a class="btn primary" href="${base}#/practice/tracing">Trace the characters</a><a class="btn secondary" href="${base}#/reference/fidel">Open the chart in Fidel</a></div>
<p class="fine needs-js" hidden>Select a character to hear it. The pronunciation is generated.</p>
<div class="scroll" tabindex="0" role="region" aria-label="Fidel chart"><table class="chart-table"><thead><tr><td></td>${vowels.map((v, i) =>
    `<th scope="col">${i + 1}<br /><small>${v}</small></th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>
<h2>Why some sounds appear twice</h2>
<p>Ge'ez kept apart sounds that modern Amharic says the same way, and the spelling still shows it. ${am('ሀ')}, ${am('ሐ')} and ${am('ኀ')} are all <i>h</i>. ${am('ሰ')} and ${am('ሠ')} are both <i>s</i>, ${am('አ')} and ${am('ዐ')} are the same vowel carrier, and ${am('ጸ')} and ${am('ፀ')} are both <i>ts'</i>. You will see the same word spelled either way.</p>
<h2>Consonants with an apostrophe</h2>
<p>${am('ጠ')} <i>t'</i>, ${am('ጨ')} <i>ch'</i>, ${am('ጰ')} <i>p'</i>, ${am('ጸ')} <i>ts'</i> and ${am('ቀ')} <i>q</i> are ejectives. Hold your breath, close the sound, and release it with a small pop.</p>`
}

function scenes(list: Scene[], { base, clip }: Site): string {
  return `
<h1>Everyday Amharic in ${list.length} scenes</h1>
<p class="lead">Short exchanges you can use: ordering coffee, asking the price, answering the door. Each has the Amharic, how to say it, and the English.</p>
<p class="fine">Voices are generated. A native speaker hasn't checked these lines, and <a href="https://github.com/samuelkahessay/fidel/issues/new?template=content-correction.yml">corrections are welcome</a>.</p>
<div class="guide-scenes">${list.map((scene) => ({ ...scene, id: escape(scene.id) })).map((scene) => `
<section id="${scene.id}" aria-labelledby="${scene.id}-title">
<img src="${base}scenes/${scene.id}.webp" alt="" width="540" height="648" loading="lazy" />
<div><h2 id="${scene.id}-title">${escape(scene.title)} ${am(scene.keyword)}</h2>
<ol>${scene.lines.map((l) => `<li${clip(`sceneLine:${scene.id}-${l.lineNum}`)}><b lang="am">${escape(l.amharic)}</b> <i>${escape(l.transliteration)}</i> <span>${escape(l.english)}</span></li>`).join('')}</ol>
<a href="${base}#/scene/${scene.id}">Watch and practice<span class="visually-hidden">: ${escape(scene.title)}</span></a></div>
</section>`).join('')}</div>`
}

function numbers(n: NumericReference, { base }: Site): string {
  const table = (caption: string, head: string[], rows: string[][]) =>
    `<table><caption>${caption}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) =>
      `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<th scope="row">${c}</th>`)).join('')}</tr>`).join('')}</tbody></table>`
  const say = (x: { amharic: string; transliteration: string }) => [am(x.amharic), `<i>${escape(x.transliteration)}</i>`]
  return `
<h1>Amharic numbers and months</h1>
<p class="lead">Learn one to ten, then the tens, and you can build the rest. Eleven is ${am('አስራ አንድ')} (<i>asra and</i>), ten and one.</p>
<div class="cta"><a class="btn primary" href="${base}#/reference/numbers">Open the numbers in Fidel</a></div>
<div class="tables">
${table('Counting', ['Number', 'Amharic', 'Say it'], n.numbers.map((x) => [escape(x.value.toLocaleString('en-US')), ...say(x)]))}
<div>${table('Ordinals', ['Place', 'Amharic', 'Say it'], n.ordinals.map((x) => [escape(String(x.value)), ...say(x)]))}
${table('Fractions', ['Fraction', 'Amharic', 'Say it'], n.fractions.map((x) => [escape(x.english), ...say(x)]))}</div>
</div>
<h2>The thirteen months</h2>
<p>The Ethiopian calendar has twelve months of 30 days and a thirteenth, ${am('ጳጉሜ')} (<i>pagume</i>), of five days, or six in a leap year. The year begins with ${am('መስከረም')} (<i>maskerem</i>) on September 11, or September 12 in the year before a Gregorian leap year. That holds until 2098, because the two calendars skip leap years differently. The year number runs seven or eight behind the Gregorian one.</p>
${table('Months of the Ethiopian year', ['Month', 'Amharic', 'Say it', 'Gregorian'], n.months.map((x) => [escape(String(x.month)), ...say(x), escape(x.gregorian)]))}`
}

export const guides = ['alphabet', 'scenes', 'numbers'] as const

export function fidelGuide(): Plugin {
  let base = '/'
  const origin = process.env.FIDEL_SITE_URL?.replace(/\/$/, '')
  const url = (page: string) => `${origin}${base}${page}`

  return {
    name: 'fidel-guide',
    configResolved(config) {
      base = config.base
    },
    transformIndexHtml: {
      // After Vite has resolved the page's own assets, so these URLs are left as written.
      order: 'post',
      handler(html, ctx) {
        const page = path.posix.dirname(ctx.path).replace(/^\/|\/$/g, '')
        const name = guides.find((g) => page === `guide/${g}`)
        if (name) {
          const content = buildContent()
          const site: Site = {
            base,
            clip: (key) => (content.audio[key] ? ` data-clip="${escape(`${base}audio/${content.audio[key]}`)}"` : ''),
          }
          const body = {
            alphabet: () => alphabet(content.fidelChart, site),
            scenes: () => scenes(content.scenes, site),
            numbers: () => numbers(content.numbers, site),
          }[name]()
          html = html.replace(`<!-- guide:${name} -->`, () => body).replace('</head>', `  <style>${fontFace(base)}</style>\n  </head>`)
        }
        if (!origin || page === 'app' || ctx.path.endsWith('404.html')) return html
        return html
          .replace(/(property="og:image" content=")[^"]*/, `$1${url('og-image.png')}`)
          .replace('</head>', `  <link rel="canonical" href="${url(page && `${page}/`)}" />\n  </head>`)
      },
    },
    generateBundle() {
      if (!origin) return
      const pages = ['', 'about/', ...guides.map((g) => `guide/${g}/`)]
      this.emitFile({
        type: 'asset', fileName: 'sitemap.xml',
        source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((p) =>
          `<url><loc>${url(p)}</loc></url>`).join('')}</urlset>\n`,
      })
    },
  }
}
