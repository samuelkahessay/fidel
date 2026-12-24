import type { ComponentChildren } from 'preact'
import { href, route } from './router'
import { changingProfile } from './account'
import { owner, saveFailed } from './store'
import { Icon } from './ui'
import { Today } from './screens/Today'
import { Learn } from './screens/Learn'
import { LessonDetail } from './screens/LessonDetail'
import { ConversationDetail, Conversations } from './screens/Conversations'
import { Practice, PracticeMode } from './screens/Practice'
import { Reference } from './screens/Reference'
import { SceneDetail, Scenes } from './screens/Scenes'
import { Selam } from './screens/Selam'
import { You } from './screens/You'

const tabs = [
  { id: '', label: 'Today', icon: 'sun' },
  { id: 'learn', label: 'Learn', icon: 'map' },
  { id: 'practice', label: 'Practice', icon: 'stack' },
  { id: 'reference', label: 'Reference', icon: 'book' },
  { id: 'you', label: 'You', icon: 'person' },
]

const tabFor = (first = ''): string =>
  ({ lesson: 'learn', conversations: 'learn', conversation: 'learn', scenes: 'learn', scene: 'learn', selam: 'you', trace: 'practice' })[first] ?? first

function Screen(): ComponentChildren {
  const [first = '', second, third] = route.value
  switch (first) {
    case '': return <Today />
    case 'learn': return <Learn />
    case 'lesson': return <LessonDetail id={Number(second)} />
    case 'conversations': return <Conversations />
    case 'conversation': return <ConversationDetail id={Number(second)} />
    case 'scenes': return <Scenes />
    case 'scene': return <SceneDetail id={second ?? ''} />
    case 'practice': return second ? <PracticeMode mode={second} arg={third} /> : <Practice />
    case 'reference': return <Reference tab={second} />
    case 'selam': return <Selam />
    case 'you': return <You />
    default: return <Today />
  }
}

export function App() {
  const active = tabFor(route.value[0])
  return (
    <div class="shell">
      <button class="btn secondary skip" onClick={() => document.getElementById('main')?.focus()}>Skip to content</button>
      <nav class="tabs" aria-label="Main">
        <a class="brand" href={href()}>
          <img src={`${import.meta.env.BASE_URL}favicon.png`} alt="" width="36" height="36" />
          <span>Fidel<small>Learn Amharic</small></span>
        </a>
        {tabs.map((t) => (
          <a key={t.id} href={href(t.id)} aria-current={active === t.id ? 'page' : undefined}>
            <Icon name={t.icon} />
            <span>{t.label}</span>
          </a>
        ))}
      </nav>
      <main class={active === '' ? 'screen home' : 'screen'} id="main" tabIndex={-1}>
        {/* Keyed by route so moving between, say, two lessons resets per-screen state. */}
        {saveFailed.value && <p class="feedback bad" role="alert">Storage failed. Export a backup before leaving this page.</p>}
        {changingProfile.value ? <p role="status">Switching profile…</p> : (
          <div key={JSON.stringify([owner.value, ...route.value])}>
            <Screen />
          </div>
        )}
      </main>
    </div>
  )
}
