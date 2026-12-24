# Web ↔ iOS parity

Fidel opens directly in the browser. Web and iOS share the curriculum in `curriculum/Data`, the pronunciation library, stroke recordings and learning-rule fixtures. This table describes their overlap. **Include** means shared behaviour. **Web only** means iOS doesn't have it yet. **Adapt** means a browser-specific approach. **Exclude** means the feature is available only on iOS.

| Area | Feature | Web | Reason |
|---|---|---|---|
| **Shell** | Navigation | Adapt | Today, Learn, Practice, Reference and You. Phones use a bottom bar and desktop uses a side rail. The root opens Today. The product overview lives at `about/`. |
| **Today** | Recommended next session (`NextStepPlanner`), daily goal ring, quick practice, phrase of the day | Adapt | The same recommendation rules drive a responsive home screen with direct lesson, review and practice links. |
| **Learn** | Open learning path: 8 lessons in four themed sections, recommended-next hero, mastery rings (New → Mastered) | Include | Pure logic (`CurriculumService`, mastery tiers). |
| | Lesson detail: patterns, vocabulary, phrases, culture tabs; "Complete" credits XP and Fidel characters | Include | Same content and crediting rules. |
| | Conversations: line-by-line dialogue, Amharic / transliteration / English, role-play, audio per line | Include | 260 conversation-line clips are bundled. The web removed conversation 29, which held only placeholder text. |
| | Illustrated scenes: 20 animated exchanges with a check at the end | Web only | The artwork and `scenes.json` ship in the shared curriculum, so iOS can adopt them. iOS ignores the files today. |
| **Practice** | Flashcards with FSRS scheduling | Include | Same FSRS parameters; checked with shared golden fixtures. |
| | Quiz: multiple choice, typed translation, typed pronunciation | Include | |
| | Listening: hear a clip, choose its meaning | Web only | Uses the lesson words and phrases. |
| | Fill the Blank (cloze) | Include | |
| | Match Pairs | Include | |
| | Word Order | Include | Tap-to-place tiles work with touch and mouse. |
| | Sentence Builder | Include | |
| | Grammar reference (teach-first explainer over patterns) | Include | |
| | Reading: 5 graded passages with glossary and comprehension | Include | |
| | Speed Drill | Include | Timer-based, no platform dependency. |
| | Character Tracing: guided strokes, auto-advance, stroke-order animation | Adapt | Pointer Events drawing with the same stroke data, scored by a TypeScript port of `TraceEngine` that replays identically to the Swift engine (golden fixtures). Level 3 ("from memory") hides the guide and keeps the same engine instead of iOS's PencilKit shape evaluator. |
| | Pronunciation practice (listen, record yourself, compare) | Adapt | Listen uses the bundled clips. Recording uses `MediaRecorder` with permission and is played back locally, never uploaded. Hidden if the browser has no microphone API. |
| **Reference** | Fidel chart with audio for all 238 characters | Include | 238 character clips are bundled. |
| | Phrasebook (706), vocabulary by category (1,038), search | Include | |
| | Numbers, Ethiopian months, ordinals, fractions | Include | |
| | Cultural notes (90) | Include | |
| **Audio** | Bundled generated pronunciation clips (3,374 on the web, 55 of them only for scenes) | Include | Served from the same files. Delivery strategy is decided by measurement in Part C. |
| | System text-to-speech fallback for text without a clip | Exclude | Browser voices for `am-ET` are rare and poor, so text without a clip just has no play button. |
| **Selam** | On-device AI tutor (Apple Foundation Models) | Exclude | Apple Foundation Models is unavailable in the browser. You → Selam on iPhone explains the iOS tutor. Existing `#/selam` links still work. |
| **You** | XP, levels, streaks with weekly freezes, achievements | Include | Same `UserProgress` rules (`checkStreak`, freeze grants). |
| | Daily goal tier (Casual / Regular / Serious / Intense) | Include | |
| | Backup export and import (JSON) | Include | Same file format as `ProgressExportService`, so a web backup imports on iOS and the reverse. Checked with round-trip tests (Part E). |
| | iCloud sync | Exclude | CloudKit is Apple-only. Backup files are the bridge between web and iOS. |
| | Sign in with Apple | Exclude | Not needed; the app works signed-out. |
| **Platform** | Offline after first load, installable | Adapt | A service worker and web app manifest (PWA). |
| | Dark mode | Include | The same light and dark palette from `Theme.swift`. |
| | Haptics, spring animations | Adapt | CSS transitions; `navigator.vibrate` where supported. |
| | Developer stroke tools | Exclude | Debug-only on iOS. |

## Selam on the web: options considered

1. **Point people to the iOS app (chosen).** A short explanation under You links to the App Store. No AI on the web, no keys, nothing to maintain.
2. **"Ask Fidel" lookup without AI.** Expose the same curriculum search Selam's tools use (words, grammar patterns, Fidel rows) as a smart search box. It's deterministic, works offline, and costs nothing, but it isn't a conversation.
3. **Chrome's built-in model (Prompt API, Gemini Nano)** with the same lookup tools. It's on-device and free, but works only in desktop Chrome with the feature available. Its Amharic support is untested, so it would need the same "quote only from tools" rule. It's experimental and could change under us.
4. **Bring your own API key** for a cloud model. This works everywhere, but it brings back the key handling that open-sourcing just removed, and it sends learner text to a third party.
