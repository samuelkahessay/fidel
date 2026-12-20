// Learning actions update the UI immediately. Guest data retains the original
// IndexedDB format. Account actions go into a durable, per-user outbox.
import { batch, computed, signal } from '@preact/signals'
import type { Content } from '../content/content'
import { charId, wordId } from '../content/types'
import { exportBackup, importBackup, defaultSettings, type Settings } from '../logic/backup'
import { charactersInLesson, masteryMinStability } from '../logic/curriculum'
import { cardKey, type CardProgress, isDue, type Rating } from '../logic/fsrs'
import { emptyProgress } from '../logic/progress'
import type { TraceMastery } from '../logic/trace/session'
import { applyActivity, replay, type Activity, type LearningState } from '../logic/activity'
import type { Database, Snapshot } from './db'

export const content = signal<Content | null>(null)
export const progress = signal(emptyProgress())
export const settings = signal<Settings>(defaultSettings())
export const cards = signal<Map<string, CardProgress>>(new Map())
export const trace = signal<Map<string, TraceMastery>>(new Map())
export const owner = signal<string | null>(null)
export const saveFailed = signal(false)

let db: Database
let version = 0
let scheduleSync = () => {}
const now = () => new Date()

function publish(state: LearningState) {
  batch(() => {
    progress.value = state.progress
    settings.value = state.settings
    cards.value = state.cards
    trace.value = state.trace
  })
}

function guest(snapshot: Snapshot): LearningState {
  return {
    progress: { ...emptyProgress(), ...snapshot.progress },
    settings: { ...defaultSettings(), ...snapshot.settings },
    cards: new Map(snapshot.cards.map((c) => [cardKey(c.itemType, c.itemId), c])),
    trace: new Map(snapshot.trace.map((m) => [m.characterId, m])),
  }
}

export function hydrate(database: Database, snapshot: Snapshot) {
  db = database
  publish(guest(snapshot))
}

export function onQueued(handler: () => void) { scheduleSync = handler }

export async function loadProfile(uid: string | null, isCurrent: () => boolean) {
  // Ignore responses from a previous account. Retry the read if a learner
  // practiced while IndexedDB was loading, so a refresh cannot undo their work.
  while (isCurrent()) {
    const before = version
    const history = uid ? await db.history(uid) : null
    const state = history ? replay([...history.saved, ...history.pending]) : guest(await db.load())
    if (before !== version) continue
    if (isCurrent()) batch(() => {
      owner.value = uid
      publish(state)
    })
    return
  }
}

function dispatch(activity: Activity) {
  version++
  const date = now()
  const uid = owner.value
  const state = {
    progress: progress.value, settings: settings.value,
    cards: activity.kind === 'card' ? new Map(cards.value) : cards.value,
    trace: activity.kind === 'trace' ? new Map(trace.value) : trace.value,
  }
  const result = applyActivity(state, activity, date)
  const previous = progress.value
  publish(state)
  const persist = async () => {
    if (uid) {
      if (activity.kind === 'start' && state.progress.lessonsInProgress === previous.lessonsInProgress) return
      await db.enqueue(uid, { event_id: crypto.randomUUID(), happened_at: date.toISOString(), activity })
      if (owner.value === uid) scheduleSync()
    } else if (activity.kind === 'import') {
      await db.replaceAll(state.progress, [...state.cards.values()], state.settings)
    } else {
      const writes = []
      if (state.progress !== previous) writes.push(db.saveProgress(state.progress))
      if (activity.kind === 'card') writes.push(db.saveCard(state.cards.get(cardKey(activity.itemType, activity.itemId))!))
      if (activity.kind === 'trace') writes.push(db.saveTrace(state.trace.get(activity.id)!))
      if (activity.kind === 'settings') writes.push(db.saveSettings(state.settings))
      await Promise.all(writes)
    }
  }
  const saved = persist()
  void saved.catch(() => { saveFailed.value = true })
  return { result, saved }
}

export const actions = {
  addXP: (amount: number) => { dispatch({ kind: 'xp', amount }) },
  markLessonStarted: (id: number) => { dispatch({ kind: 'start', id }) },
  completeLesson(id: number) {
    const lesson = content.value?.lessons.find((l) => l.id === id)
    const characters = lesson ? charactersInLesson(lesson, content.value!.fidelChart).map(charId) : []
    dispatch({ kind: 'lesson', id, characters })
  },
  learnPattern: (id: string) => { dispatch({ kind: 'pattern', id }) },
  masterVocabulary: (id: string) => { dispatch({ kind: 'word', id }) },
  practiceConversation: (id: number) => { dispatch({ kind: 'conversation', id }) },
  recognizeCharacter: (id: string) => { dispatch({ kind: 'character', id }) },
  reviewCard(itemId: string, itemType: string, rating: Rating) {
    dispatch({ kind: 'card', itemId, itemType, rating })
  },
  completeTrace(id: string, level: number, score: number, misses: number) {
    return dispatch({ kind: 'trace', id, level, score, misses }).result!
  },
  updateSettings(patch: Partial<Settings>) { dispatch({ kind: 'settings', patch }) },
  exportBackup: () => exportBackup(progress.value, [...cards.value.values()], settings.value, now()),
  async importBackup(json: string) {
    // Never upload arbitrary fields or file contents from an imported file.
    const clean = importBackup(json, { progress: emptyProgress(), cards: [], settings: defaultSettings() })
    const backup = exportBackup(clean.progress, clean.cards, clean.settings, now())
    await dispatch({ kind: 'import', backup, trace: [], guest: false }).saved
  },
}

/** Vocabulary flashcards due now (FlashcardManager.getDueItems(type: "vocabulary")). */
export const dueVocabulary = computed(() => {
  const t = now()
  return [...cards.value.values()].filter((c) => c.itemType === 'vocabulary' && isDue(c, t))
})

/** Items counted as learned for mastery rings (JourneyViewModel.buildPathSections). */
export const learnedItemIds = computed(() => {
  const ids = new Set(progress.value.vocabularyMastered)
  for (const c of cards.value.values()) if (c.stability >= masteryMinStability) ids.add(c.itemId)
  return ids
})

export const recognizedCharIds = computed(() => new Set(progress.value.fidelCharactersRecognized))

export function requireContent(): Content {
  if (!content.value) throw new Error('Content not loaded')
  return content.value
}

export { charId, wordId }
