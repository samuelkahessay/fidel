# Fidel — Learn Amharic

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset=".github/readme/fidel-still.jpg">
  <img src=".github/readme/fidel.svg" width="100%" alt="The word ፊደል, fidel, being written stroke by stroke as the sun rises over the Ethiopian highlands.">
</picture>

**[Start learning](https://samuelkahessay.github.io/fidel/)** · [iOS source](https://github.com/samuelkahessay/fidel-ios) · [Suggest a correction](https://github.com/samuelkahessay/fidel/issues/new?template=content-correction.yml)

Fidel is a web-first Amharic course for English speakers. Learn the Ge'ez script (ፊደል, *fidel*), build vocabulary and practice conversations in your browser. Open **Today** to start a lesson or pick up where you left off. No account or installation is required.

The browser app saves progress in IndexedDB. After the first online visit, lessons work offline. Audio and tracing guides are cached as you use them. For every pronunciation clip offline, choose **You → Download all audio**. Export a backup under **You** before clearing site data or switching browsers.

<p align="center">
  <img src="web/public/screenshots/today.jpg" width="24%" alt="The Today screen, with the next lesson and a phrase of the day.">
  <img src="web/public/screenshots/learn.jpg" width="24%" alt="The Learn screen, showing the open lesson path.">
  <img src="web/public/screenshots/practice.jpg" width="24%" alt="The Practice screen, listing drills and flashcards.">
  <img src="web/public/screenshots/chart.jpg" width="24%" alt="The Fidel grid, 34 rows of consonants by seven vowel forms.">
</p>

## Run the web app

Use Node.js 22 and npm from the repository root.

```bash
cd web
npm ci
npm run dev
```

Open the local URL Vite prints. The [web app](web) uses Preact and TypeScript. Its build reads the shared curriculum, bundled audio and stroke data directly from [curriculum](curriculum). The [native iOS app](https://github.com/samuelkahessay/fidel-ios) uses the same data and supports compatible JSON backups. See [platform differences](web/PARITY.md).

From `web/`, run the following checks.

```bash
npm test
npm run build
npx playwright install chromium webkit
npm run e2e
```

The [Pages workflow](.github/workflows/pages.yml) tests a production build under the repository path and deploys from `main`. Run `FIDEL_BASE=/fidel/ npm run e2e` to exercise that path locally. The site root opens Today, `#/learn` opens the lesson path, and `about/` contains the product overview. Old `app/` links retain their route.

## What's inside

**Learning path.** Eight lessons (greetings, family, directions, food, time, health, travel, culture) on an open path. Nothing is locked. A recommended next step picks due reviews, then lessons in progress, then new lessons, sized to a daily goal. Fidel characters are taught inside the lessons that use them, and each lesson shows a mastery ring.

**Practice.** Flashcards with FSRS spaced repetition, quizzes (multiple choice and typed), sentence builder, word order, fill the blank, grammar reference, graded reading passages, match pairs, speed drill, pronunciation, and character tracing with stroke-by-stroke feedback.

**Reference.** The full Fidel chart, a phrasebook, vocabulary by category, Ethiopian numbers, months, ordinals and fractions, and cultural notes.

**Selam (iOS only).** A conversational tutor that runs on Apple's on-device model (Foundation Models). It explains in English and quotes Amharic only from Fidel's own curriculum, through tool calls into the bundled data. It appears only on devices with Apple Intelligence turned on.

**Progress.** XP, streaks with weekly freezes, achievements and JSON backup and restore. iCloud sync is available on iOS.

## Content

All learner-facing content is plain JSON in [`curriculum/Data`](curriculum/Data):

| Content | Count |
|---|---|
| Fidel characters (34 consonants × 7 vowel forms) | 238 |
| Lessons | 8 |
| Grammar patterns (including 12 verb-conjugation tables) | 94 |
| Vocabulary words | 1,038 |
| Phrases | 706 |
| Conversations | 30 |
| Cultural notes | 90 |
| Sentence exercises | 24 |
| Reading passages | 5 |
| Bundled pronunciation clips | 3,320 |

Pronunciation audio was generated with Azure neural voices and is bundled as MP3s in `curriculum/Audio`, indexed by `curriculum/Data/audio_manifest.json`. See [`docs/audio-asset-library.md`](docs/audio-asset-library.md) before changing audio.

## Curriculum releases

The [free iOS app](https://github.com/samuelkahessay/fidel-ios) bundles a pinned version of the [curriculum](curriculum). Report corrections here so both apps benefit. See the [release guide](docs/repository-split.md) for the update process.

## Contributing

Contributions are welcome, especially corrections to Amharic content from native and heritage speakers. See [CONTRIBUTING.md](CONTRIBUTING.md). Planned work is tracked in [`docs/backlog.md`](docs/backlog.md).

## License

See the existing [MIT License](LICENSE) for the software. This repository split makes no change to existing permissions.
