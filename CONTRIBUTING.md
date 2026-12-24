# Contributing to Fidel

Thanks for helping people learn Amharic. The primary app runs in a browser. You can work on the web app and shared content with Node.js and npm.

## Fixing Amharic content

All learner-facing content lives in plain JSON in [`curriculum/Data`](curriculum/Data):

| File | What it holds |
|---|---|
| `vocabulary.json` | Words: `amharic`, `transliteration`, `english`, `category` |
| `phrases.json` | Phrases with optional usage `notes` |
| `patterns.json` | Grammar patterns, examples and substitutions |
| `conversations.json` | Dialogues, line by line |
| `cultural_notes.json` | Culture notes linked to lessons and conversations |
| `reading_passages.json` | Graded reading passages with questions |
| `scenes.json` | Illustrated scenes, line by line, with animation times |
| `fidel_chart.json` | The 238 Fidel characters and their romanizations |

If you spot a wrong translation, an unnatural phrase, a misspelling or a transliteration that doesn't match how the word is said:

- **Quickest:** open a [content correction issue](../../issues/new?template=content-correction.yml) with the current text and your suggested fix.
- **Or edit directly:** change the JSON and open a pull request. Explain the correction and, if you can, how you know (native speaker, dictionary, region).

Transliteration follows the app's simplified scheme (for example `t'ena yist'illiany` for ጤና ይስጥልኝ). Keep new entries consistent with the ones around them. Changing Amharic text in `phrases.json`, `vocabulary.json`, `conversations.json` or `scenes.json` may leave its bundled pronunciation clip out of date. That's fine; mention it in the pull request.

`npm test` in `web/` checks the files for slips such as Latin letters in Amharic text, repeated ids and missing clips. The [curriculum guide](curriculum/README.md) explains how to add a scene.

## Changing the web app

Start with the [web setup](README.md#run-the-web-app). Work in `web/src` and keep the curriculum in `curriculum/Data`. The Vite plugin builds web assets from the shared files. Keep links relative to the site base and test both phone and desktop layouts.

From `web/`, run `npm test` for shared learning rules and `FIDEL_BASE=/fidel/ npm run e2e` for the production build, navigation, offline use and accessibility. Add a test for changed behaviour. Check the [platform differences](web/PARITY.md) when a feature affects both clients.

## Native changes

Submit Swift changes in [fidel-ios](https://github.com/samuelkahessay/fidel-ios). Update shared fixtures here and run the web tests before publishing a curriculum version.

## Reporting bugs

Use the [bug report template](../../issues/new?template=bug-report.yml). Include your device, browser or iOS version, and steps to reproduce.

## Code of conduct

Be kind and assume good faith. Many contributors are sharing their own language and culture, so treat that with care. See the [code of conduct](CODE_OF_CONDUCT.md).
