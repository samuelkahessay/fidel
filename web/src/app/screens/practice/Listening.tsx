import { useEffect, useMemo, useState } from 'preact/hooks'
import type { Content } from '../../../content/content'
import { wordId } from '../../../content/types'
import { type AudioKind, hasClip, playContent, stop } from '../../audio'
import { href } from '../../router'
import { actions, requireContent } from '../../store'
import { Amharic, Bar, Icon, Result, shuffle, TopBar } from '../../ui'

interface Clip {
  kind: AudioKind
  id: string
  amharic: string
  transliteration: string
  english: string
}

const roundLength = 10

/** Words and phrases taught in the lessons that have a clip. Two clips never share an English meaning. */
export function lessonClips(content: Content): Clip[] {
  const clips = new Map<string, Clip>()
  const add = (kind: AudioKind, id: string, item: Omit<Clip, 'kind' | 'id'>) => {
    // Template phrases such as "My name is [name]" can't be heard as written.
    if (!item.amharic.includes('[') && hasClip(kind, id) && !clips.has(item.english)) {
      clips.set(item.english, { kind, id, amharic: item.amharic, transliteration: item.transliteration, english: item.english })
    }
  }
  for (const lesson of content.lessons) {
    for (const p of lesson.phrases) add('phrase', String(p.id), p)
    for (const w of lesson.vocabulary) add('vocabulary', wordId(w), w)
  }
  return [...clips.values()]
}

/** Hear a clip, choose its meaning, then see how it's written. */
export function Listening() {
  const content = requireContent()
  const [round, setRound] = useState(0)
  const questions = useMemo(() => {
    const clips = lessonClips(content)
    return shuffle(clips).slice(0, roundLength).map((clip) => {
      const wrong = shuffle(clips.filter((c) => c.kind === clip.kind && c.amharic !== clip.amharic)).slice(0, 3)
      return { clip, options: shuffle([clip, ...wrong]).map((c) => c.english) }
    })
  }, [round])
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [skipped, setSkipped] = useState(0)
  const [failed, setFailed] = useState(false)
  useEffect(() => stop, [])

  const question = questions[index]
  if (!question) {
    return (
      <div class="stack">
        <TopBar title="Listening" />
        <Result title="Round complete" xp={score * 10}
          detail={`${score} of ${questions.length - skipped} correct${skipped ? `, ${skipped} skipped` : ''}`}
          onAgain={() => { setRound(round + 1); setIndex(0); setScore(0); setSkipped(0) }} />
      </div>
    )
  }
  const { clip, options } = question
  const listen = async ({ kind, id }: Clip, rate = 1) => {
    setFailed(false)
    if (await playContent(kind, id, rate) === 'failed') setFailed(true)
  }
  const answer = (option: string) => {
    if (chosen !== null) return
    setChosen(option)
    if (option === clip.english) setScore(score + 1)
  }
  const advance = () => {
    if (index === questions.length - 1 && score > 0) actions.addXP(score * 10)
    const next = questions[index + 1]?.clip
    if (next) void listen(next)
    else stop()
    setChosen(null)
    setFailed(false)
    setIndex(index + 1)
  }

  return (
    <div class="stack">
      <TopBar title="Listening"><span class="chip">{index + 1}/{questions.length}</span></TopBar>
      <Bar value={index / questions.length} label="Listening progress" />
      <div class="card stack listening">
        {chosen === null
          ? <p class="secondary" style={{ margin: 0 }}>Listen, then choose the meaning.</p>
          : <Amharic text={clip.amharic} translit={clip.transliteration} />}
        <div class="row">
          <button class="btn primary" onClick={() => void listen(clip)}><Icon name="speaker" /> Listen</button>
          <button class="btn secondary" onClick={() => void listen(clip, 0.7)}>Slower</button>
        </div>
        <p class="muted" style={{ margin: 0 }}>Generated pronunciation</p>
      </div>
      {failed && chosen === null && (
        <div class="feedback bad" role="status">
          <p style={{ margin: '0 0 12px' }}>This clip couldn't play. Check your connection, or download the audio in <a href={href('you')}>You</a> to use it offline.</p>
          <button class="btn secondary" onClick={() => { setSkipped(skipped + 1); advance() }}>Skip</button>
        </div>
      )}
      <div class="options">
        {options.map((o) => (
          <button key={o} class="list-item option" disabled={chosen !== null} onClick={() => answer(o)}
            data-state={chosen !== null && o === clip.english ? 'correct' : chosen === o ? 'wrong' : undefined}>
            {o}
          </button>
        ))}
      </div>
      {chosen !== null && (
        <>
          <div class={`feedback ${chosen === clip.english ? 'good' : 'bad'}`} role="status">
            {chosen === clip.english ? 'Correct!' : `It means “${clip.english}”`}
          </div>
          <button class="btn primary block" onClick={advance}>{index === questions.length - 1 ? 'See results' : 'Next'}</button>
        </>
      )}
    </div>
  )
}
