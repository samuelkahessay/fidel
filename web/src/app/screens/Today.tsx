import { recommend, tiers } from '../../logic/planner'
import { todayXP } from '../../logic/progress'
import { accountsEnabled, syncState } from '../account'
import { href } from '../router'
import { dueVocabulary, owner, progress, requireContent, settings } from '../store'
import { Amharic, Icon, PlayButton, Ring } from '../ui'
import { SceneStrip } from './Scenes'

const shortcuts = [
  { label: 'Fidel chart', icon: 'letter', url: href('reference', 'fidel') },
  { label: 'Flashcards', icon: 'stack', url: href('practice', 'flashcards') },
  { label: 'Tracing', icon: 'pen', url: href('practice', 'tracing') },
  { label: 'Conversations', icon: 'chat', url: href('conversations') },
]

export function Today() {
  const content = requireContent()
  const p = progress.value
  const tier = settings.value.dailyGoalTier
  const session = recommend(p, content.lessons.map((l) => l.id), tier, dueVocabulary.value.length)
  const lesson = content.lessons.find((l) => l.id === session.lessonId)
  const goal = settings.value.dailyXPGoal
  const xp = todayXP(p, new Date())
  const fraction = goal > 0 ? Math.min(1, xp / goal) : 0
  const heroHref = lesson ? href('lesson', lesson.id) : href('practice', 'flashcards')
  const action = { newLesson: 'Start lesson', resumeLesson: 'Continue lesson', reviews: 'Start review', allCaughtUp: 'Practice flashcards' }
  const dayIndex = Math.floor(Date.now() / 86_400_000)
  const phrase = content.phrases[dayIndex % content.phrases.length]!

  return (
    <div class="today">
      <header>
        <div class="mobile-brand">
          <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="22" height="22" />
          Fidel · Learn Amharic
        </div>
        <div class="spread">
          <div class="row">
            <h1>Today</h1>
            <span lang="am">ዛሬ</span>
          </div>
          <a class="streak" href={href('you')}><Icon name="flame" /> {p.currentStreak}-day streak</a>
        </div>
      </header>

      <section class="daily-lesson" aria-labelledby="hero-title">
        <div>
          <p class="kicker">{lesson ? `Lesson ${lesson.id} of ${content.lessons.length}` : session.eyebrow}</p>
          <h2 id="hero-title">{lesson?.title ?? session.title}</h2>
          <p>{lesson ? lesson.description + '.' : session.detail}</p>
          <div class="row">
            <a class="btn primary" href={heroHref}>{action[session.kind]} <Icon name="arrow" /></a>
            <span>~{session.estimatedMinutes} min</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="shortcuts-title">
        <div class="spread">
          <h2 id="shortcuts-title">Quick practice</h2>
          <a class="more" href={href('practice')}>All practice <Icon name="chevron" /></a>
        </div>
        <div class="shortcuts">
          {shortcuts.map(({ label, icon, url }) => (
            <a key={label} href={url}>
              <span class={`mode-icon ${icon}`} aria-hidden="true">
                {icon === 'letter' ? <span lang="am">ሀ</span> : <Icon name={icon} />}
              </span>
              {label}
            </a>
          ))}
        </div>
      </section>

      <SceneStrip from={dayIndex} />

      <div class="daily-cards">
        <section class="card">
          <div class="spread">
            <h2>Phrase of the day</h2>
            <PlayButton kind="phrase" id={String(phrase.id)} />
          </div>
          <Amharic text={phrase.amharic} translit={phrase.transliteration} english={phrase.english} />
          <a class="more" href={href('reference', 'phrases')}>Phrasebook <Icon name="chevron" /></a>
        </section>
        <section class="card">
          <div class="spread">
            <h2>Daily goal</h2>
            <a class="more" href={href('you')}>Change pace</a>
          </div>
          <div class="row">
            <Ring value={fraction} size={90} stroke={9} color="var(--eucalyptus)" label={`${xp} of ${goal} XP today`}>
              <strong>{Math.round(fraction * 100)}%</strong>
            </Ring>
            <div>
              <strong>{xp} / {goal} XP</strong>
              <div class="secondary">{tiers[tier].displayName} pace</div>
            </div>
          </div>
        </section>
      </div>
      <footer>
        <div class="row">
          <a href={`${import.meta.env.BASE_URL}about/`}>About Fidel</a>
          <a href={`${import.meta.env.BASE_URL}privacy/`}>Privacy</a>
        </div>
        {accountsEnabled
          ? <a href={href('you')}>{owner.value ? (syncState.value === 'synced' ? 'Progress synced' : 'Check sync status') : 'Sign in to save progress'}</a>
          : <span>Progress saved in this browser</span>}
      </footer>
    </div>
  )
}
