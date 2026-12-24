import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import type { Scene, SceneLine } from '../../content/types'
import { hasClip, playContent, stop } from '../audio'
import { href } from '../router'
import { actions, requireContent } from '../store'
import { Bar, Empty, Icon, Result, shuffle, TopBar } from '../ui'

const asset = (file: string) => `${import.meta.env.BASE_URL}scenes/${file}`
const lineKey = (scene: Scene, line: SceneLine) => `${scene.id}-${line.lineNum}`

function SceneCard({ scene }: { scene: Scene }) {
  return (
    <a class="scene-card" href={href('scene', scene.id)}>
      <img src={asset(`${scene.id}.webp`)} alt="" width="540" height="648" loading="lazy" />
      <span class="title">{scene.title}</span>
      <span class="am" lang="am">{scene.keyword}</span>
    </a>
  )
}

/** A few scenes with a link to the rest. A different `from` shows different ones. */
export function SceneStrip({ from = 0 }: { from?: number }) {
  const { scenes } = requireContent()
  return (
    <section aria-labelledby="scenes-title">
      <div class="spread">
        <h2 class="strip-title" id="scenes-title">Illustrated scenes</h2>
        <a class="more" href={href('scenes')}>All {scenes.length} scenes <Icon name="chevron" /></a>
      </div>
      <div class="scene-strip">
        {[0, 1, 2, 3].map((i) => {
          const scene = scenes[(from * 4 + i) % scenes.length]!
          return <SceneCard key={scene.id} scene={scene} />
        })}
      </div>
    </section>
  )
}

export function Scenes() {
  const { scenes } = requireContent()
  return (
    <div class="stack">
      <TopBar title="Scenes" />
      <p class="secondary" style={{ margin: 0 }}>Short everyday moments. Watch one, then try the lines yourself.</p>
      {[...new Set(scenes.map((s) => s.group))].map((group) => (
        <section key={group} aria-label={group}>
          <h2 class="section-title">{group}</h2>
          <div class="scene-grid">
            {scenes.filter((s) => s.group === group).map((s) => <SceneCard key={s.id} scene={s} />)}
          </div>
        </section>
      ))}
    </div>
  )
}

/** The line on stage. It carries on to the next when `through` is set, and `spoken` settles when its clip is over. */
interface Cue {
  line: number
  through: boolean
  spoken: Promise<unknown>
}

function Stage({ scene, cue, onEnd }: { scene: Scene; cue: Cue | null; onEnd: (cue: Cue) => void }) {
  const host = useRef<HTMLDivElement>(null)
  const [markup, setMarkup] = useState('')
  useEffect(() => {
    let live = true
    fetch(asset(`${scene.id}.svg`))
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((svg) => { if (live) setMarkup(svg) })
      .catch(() => { /* The still stays up, and the lines work without the animation. */ })
    return () => { live = false }
  }, [scene])

  useEffect(() => {
    const svg = host.current?.querySelector('svg')
    svg?.pauseAnimations()
    if (!cue) {
      svg?.setCurrentTime(scene.poster)
      return
    }
    const line = scene.lines[cue.line]!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    svg?.setCurrentTime(still ? line.end : line.start)
    if (!still) svg?.unpauseAnimations()
    // The line starts over when the artwork arrives late, and only the latest start may end it.
    let live = true
    const timer = setTimeout(() => {
      svg?.pauseAnimations()
      void cue.spoken.then(() => { if (live) onEnd(cue) })
    }, (line.end - line.start) * 1000)
    return () => { live = false; clearTimeout(timer) }
  }, [markup, cue])

  return (
    <div class="scene-stage" role="img" aria-label={`Illustration: ${scene.title}`}>
      {markup
        ? <div ref={host} dangerouslySetInnerHTML={{ __html: markup }} />
        : <img src={asset(`${scene.id}.webp`)} alt="" width="540" height="648" />}
    </div>
  )
}

const correctionLink = (scene: Scene) =>
  `https://github.com/samuelkahessay/fidel/issues/new?${new URLSearchParams({
    template: 'content-correction.yml', title: `content: scene "${scene.title}"`,
  })}`

export function SceneDetail({ id }: { id: string }) {
  const { scenes } = requireContent()
  const index = scenes.findIndex((s) => s.id === id)
  const scene = scenes[index]
  const [cue, setCue] = useState<Cue | null>(null)
  /** Changes at once, unlike state, so a cue that ends as you press Stop can't start the next line. */
  const latest = useRef<Cue | null>(null)
  const [running, setRunning] = useState(false)
  const [checking, setChecking] = useState(false)
  useEffect(() => () => { latest.current = null; stop() }, [])
  if (!scene) return <Empty>That scene doesn't exist. <a href={href('scenes')}>All scenes</a></Empty>

  const show = (line: number, through = false) => {
    latest.current = { line, through, spoken: playContent('sceneLine', lineKey(scene, scene.lines[line]!)) }
    setCue(latest.current)
    setRunning(true)
  }
  const end = (ended: Cue) => {
    if (ended !== latest.current) return
    if (ended.through && ended.line < scene.lines.length - 1) show(ended.line + 1, true)
    else setRunning(false)
  }
  const reset = () => { latest.current = null; stop(); setCue(null); setRunning(false) }

  return (
    <div class="stack">
      <TopBar title={scene.title}><span class="chip"><span class="am" lang="am">{scene.keyword}</span></span></TopBar>
      <div class={checking ? 'scene checking' : 'scene'}>
        <Stage scene={scene} cue={cue} onEnd={end} />
        {checking ? (
          <SceneCheck scene={scene} next={scenes[(index + 1) % scenes.length]!} onReveal={show} onQuestion={reset} />
        ) : (
          <div class="stack">
            <div class="grid-2">
              {running && cue?.through
                ? <button class="btn secondary" onClick={reset}><Icon name="stop" /> Stop</button>
                : <button class="btn primary" onClick={() => show(0, true)}><Icon name="play" /> Play scene</button>}
              <button class="btn secondary" onClick={() => { reset(); setChecking(true) }}>Your turn</button>
            </div>
            <ol class="scene-lines">
              {scene.lines.map((l, i) => (
                <li key={l.lineNum}>
                  <button class="scene-line" aria-current={cue?.line === i ? 'true' : undefined} onClick={() => show(i)}>
                    <span class="grow">
                      <span class="amharic-md" lang="am">{l.amharic}</span>
                      <span class="translit">{l.transliteration}</span>
                      <span class="secondary">{l.english}</span>
                    </span>
                    {hasClip('sceneLine', lineKey(scene, l)) && <Icon name="speaker" label="Generated pronunciation" />}
                  </button>
                </li>
              ))}
            </ol>
            <p class="muted scene-note">
              Voices are generated{scene.lines.every((l) => hasClip('sceneLine', lineKey(scene, l))) ? '' : ', and lines without a speaker have no audio yet'}.
              A native speaker hasn't checked these lines. <a href={correctionLink(scene)}>Suggest a correction</a>
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

interface Prompt {
  line: number
  options: string[]
}

/** One question per different line, with wrong answers from this scene first and other scenes after that. */
function prompts(scene: Scene, scenes: Scene[]): Prompt[] {
  const distinct = (lines: SceneLine[]) => [...new Set(lines.map((l) => l.amharic))]
  const own = distinct(scene.lines)
  const others = distinct(scenes.flatMap((s) => s.lines)).filter((a) => !own.includes(a))
  return shuffle(own.map((answer) => {
    const wrong = [...shuffle(own.filter((a) => a !== answer)), ...shuffle(others)].slice(0, 2)
    return { line: scene.lines.findIndex((l) => l.amharic === answer), options: shuffle([answer, ...wrong]) }
  }))
}

function SceneCheck({ scene, next, onReveal, onQuestion }: {
  scene: Scene; next: Scene; onReveal: (line: number) => void; onQuestion: () => void
}) {
  const { scenes } = requireContent()
  const [round, setRound] = useState(0)
  const questions = useMemo(() => prompts(scene, scenes), [round])
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)

  const question = questions[index]
  if (!question) {
    return (
      <Result title="Scene complete" detail={`${score} of ${questions.length} correct`} xp={score * 10}
        onAgain={() => { setRound(round + 1); setIndex(0); setScore(0) }}>
        <a class="btn secondary" href={href('scene', next.id)}>Next scene: {next.title}</a>
      </Result>
    )
  }
  const line = scene.lines[question.line]!
  const answer = (option: string) => {
    if (chosen !== null) return
    setChosen(option)
    if (option === line.amharic) setScore(score + 1)
    onReveal(question.line)
  }
  const advance = () => {
    if (index === questions.length - 1 && score > 0) actions.addXP(score * 10)
    onQuestion()
    setChosen(null)
    setIndex(index + 1)
  }

  return (
    <div class="stack">
      <Bar value={index / questions.length} label="Scene progress" />
      <p class="secondary" style={{ margin: 0 }}>How do you say this?</p>
      <h2 style={{ margin: 0 }}>{line.english}</h2>
      <div class="options">
        {question.options.map((o) => (
          <button key={o} class="list-item option amharic-md" lang="am" disabled={chosen !== null} onClick={() => answer(o)}
            data-state={chosen !== null && o === line.amharic ? 'correct' : chosen === o ? 'wrong' : undefined}>
            {o}
          </button>
        ))}
      </div>
      {chosen !== null && (
        <>
          <div class={`feedback ${chosen === line.amharic ? 'good' : 'bad'}`} role="status">
            {chosen === line.amharic ? 'Correct!' : 'Not quite.'} <span class="translit">{line.transliteration}</span>
          </div>
          <button class="btn primary block" onClick={advance}>{index === questions.length - 1 ? 'See results' : 'Next'}</button>
        </>
      )}
    </div>
  )
}
