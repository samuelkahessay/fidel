// Replay the same actions online and offline. Only curriculum IDs, ratings,
// learning results and preferences belong here. Never record audio or tokens.
import { defaultSettings, importBackup, type Settings } from './backup'
import { cardKey, newCard, reviewCard, type CardProgress, type Rating } from './fsrs'
import * as rules from './progress'
import { recordCompletion, type TraceMastery } from './trace/session'

export type Activity =
  | { kind: 'xp'; amount: number }
  | { kind: 'start' | 'conversation'; id: number }
  | { kind: 'lesson'; id: number; characters: string[] }
  | { kind: 'pattern' | 'word' | 'character'; id: string }
  | { kind: 'card'; itemId: string; itemType: string; rating: Rating }
  | { kind: 'trace'; id: string; level: number; score: number; misses: number }
  | { kind: 'settings'; patch: Partial<Settings> }
  | { kind: 'import'; backup: string; trace: TraceMastery[]; guest: boolean }

export interface LearningEvent {
  event_id: string
  happened_at: string
  activity: Activity
}

export function emptyState() {
  return {
    progress: rules.emptyProgress(),
    settings: defaultSettings(),
    cards: new Map<string, CardProgress>(),
    trace: new Map<string, TraceMastery>(),
  }
}
export type LearningState = ReturnType<typeof emptyState>

export function applyActivity(state: LearningState, a: Activity, date: Date) {
  const p = state.progress
  switch (a.kind) {
    case 'xp': state.progress = rules.addXP(p, a.amount, date); break
    case 'start': state.progress = rules.markLessonStarted(p, a.id); break
    case 'lesson':
      state.progress = rules.completeLesson(p, a.id, date)
      for (const id of a.characters) state.progress = rules.recognizeCharacter(state.progress, id, date)
      break
    case 'conversation': state.progress = rules.practiceConversation(p, a.id, date); break
    case 'pattern': state.progress = rules.learnPattern(p, a.id, date); break
    case 'word': state.progress = rules.masterVocabulary(p, a.id, date); break
    case 'character': state.progress = rules.recognizeCharacter(p, a.id, date); break
    case 'card': {
      const key = cardKey(a.itemType, a.itemId)
      const card = state.cards.get(key) ?? newCard(a.itemId, a.itemType, date)
      state.cards.set(key, reviewCard(card, a.rating, date))
      break
    }
    case 'trace': {
      const result = recordCompletion(state.trace.get(a.id), a.id, a.level, a.score, a.misses, date)
      state.trace.set(a.id, result.mastery)
      state.progress = result.firstTrace ? rules.traceCharacter(p, a.id, date) : rules.addXP(p, result.xp, date)
      return result
    }
    case 'settings': state.settings = { ...state.settings, ...a.patch }; break
    case 'import': {
      const merged = importBackup(a.backup, { ...state, cards: [...state.cards.values()] })
      // A second device's guest defaults must not reset an existing account's pace.
      if (!a.guest || !p.totalXP && !p.lessonsInProgress.length && !state.cards.size && state.settings.dailyGoalTier === defaultSettings().dailyGoalTier) {
        state.settings = merged.settings
      }
      state.progress = merged.progress
      state.cards = new Map(merged.cards.map((c) => [cardKey(c.itemType, c.itemId), c]))
      for (const m of a.trace) {
        const old = state.trace.get(m.characterId)
        if (!old || m.level > old.level || (m.level === old.level && m.attempts > old.attempts)) state.trace.set(m.characterId, m)
      }
      break
    }
    default: throw new Error('This learning activity requires a newer version of Fidel.')
  }
}

export function replay(events: LearningEvent[]) {
  const state = emptyState()
  // Stable sort preserves sequence order within a millisecond. Late offline
  // practice counts toward the day it happened, regardless of upload order.
  for (const e of [...events].sort((a, b) => Date.parse(a.happened_at) - Date.parse(b.happened_at))) {
    applyActivity(state, e.activity, new Date(e.happened_at))
  }
  return state
}
