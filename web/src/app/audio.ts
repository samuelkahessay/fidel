// Plays bundled pronunciation clips by content key. Clips are fetched on first
// play and cached by the service worker.
import { signal } from '@preact/signals'
import { content } from './store'

export type AudioKind = 'phrase' | 'vocabulary' | 'conversationLine' | 'fidelCharacter' | 'sceneLine'

export const playing = signal<string | null>(null)
let current: HTMLAudioElement | null = null
/** Counts play and stop calls, so a clip that finishes loading late never talks over a newer one. */
let turn = 0

export function clipPath(kind: AudioKind, id: string): string | null {
  return content.value?.audio[`${kind}:${id}`] ?? null
}

export function hasClip(kind: AudioKind, id: string): boolean {
  return clipPath(kind, id) !== null
}

/** Words inside sentences are keyed by the Amharic text itself (the words-v1 set). */
export function wordClip(amharic: string): string | null {
  return content.value?.audio[`vocabulary:${amharic}`] ?? null
}

const blobs = new Map<string, Promise<string>>()
/** Clips are about 15 KB, so one that takes this many milliseconds has stalled. */
const loadTimeout = 8000

/**
 * Fetches the whole clip (a cacheable 200, unlike the 206 range responses an
 * <audio> element requests), so the service worker keeps it for offline use.
 */
function clipUrl(path: string): Promise<string> {
  if (!blobs.has(path)) {
    blobs.set(
      path,
      fetch(`${import.meta.env.BASE_URL}audio/${path}`, { signal: AbortSignal.timeout(loadTimeout) }).then(async (r) => {
        if (!r.ok) throw new Error(`audio ${path}: HTTP ${r.status}`)
        return URL.createObjectURL(await r.blob())
      }),
    )
  }
  return blobs.get(path)!
}

export function stop() {
  turn++
  current?.pause()
  current = null
  playing.value = null
}

/** How a clip finished. "stopped" means something else took over or the browser paused it. */
export type Played = 'ended' | 'stopped' | 'failed'

/** Replaces whatever is playing, and settles once this clip is over. */
export async function play(path: string | null, key = path ?? '', rate = 1): Promise<Played> {
  stop()
  if (!path) return 'failed'
  const mine = turn
  playing.value = key
  const audio = await clipUrl(path).then((src) => new Audio(src), () => { blobs.delete(path); return null })
  if (mine !== turn) return 'stopped'
  if (!audio) {
    playing.value = null
    return 'failed'
  }
  audio.playbackRate = rate
  current = audio
  const how = await new Promise<Played>((done) => {
    audio.onpause = () => done(audio.ended ? 'ended' : 'stopped')
    audio.onended = () => done('ended')
    audio.onerror = () => done('failed')
    audio.play().catch(() => done(mine === turn ? 'failed' : 'stopped'))
  })
  if (current === audio) playing.value = null
  return how
}

export const playContent = (kind: AudioKind, id: string, rate = 1) => play(clipPath(kind, id), `${kind}:${id}`, rate)

/** Downloads every clip into the service worker cache for full offline use. */
export async function downloadAllAudio(onProgress: (done: number, total: number) => void): Promise<void> {
  const paths = [...new Set(Object.values(content.value?.audio ?? {}))]
  const cache = await caches.open('fidel-audio')
  let done = 0
  const queue = [...paths]
  const worker = async () => {
    for (let path = queue.shift(); path; path = queue.shift()) {
      const url = `${import.meta.env.BASE_URL}audio/${path}`
      if (!(await cache.match(url))) {
        const response = await fetch(url)
        if (response.ok) await cache.put(url, response)
      }
      onProgress(++done, paths.length)
    }
  }
  await Promise.all(Array.from({ length: 6 }, worker))
}
