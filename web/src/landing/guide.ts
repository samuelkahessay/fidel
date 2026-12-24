import '../styles/landing.css'
import '../styles/guide.css'
import { registerFonts } from '../fonts'

registerFonts()

/** Makes everything with a `data-clip` playable. The page reads the same without it. */
let current: HTMLAudioElement | undefined
const clips = document.querySelectorAll<HTMLElement>('[data-clip]')
for (const host of clips) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'clip'
  button.append(...host.childNodes)
  button.addEventListener('click', () => {
    current?.pause()
    current = new Audio(host.dataset.clip)
    void current.play().catch(() => { /* Offline, or the browser blocked sound. The text is still there. */ })
  })
  host.append(button)
}
if (clips.length) document.querySelectorAll<HTMLElement>('.needs-js').forEach((e) => { e.hidden = false })
