# Curriculum

The shared course for the [web app](../web) and [Fidel for iOS](https://github.com/samuelkahessay/fidel-ios). [VERSION](VERSION) holds its own version number. See the [release guide](../docs/repository-split.md).

| Path | What it holds |
|---|---|
| `Data/*.json` | Everything a learner reads. [CONTRIBUTING](../CONTRIBUTING.md) describes each file. |
| `Data/audio_manifest.json` | Which clip belongs to which entry. See the [audio guide](../docs/audio-asset-library.md). |
| `Audio/` | Pronunciation clips |
| `Scenes/` | Animated artwork (`.svg`) and a still (`.webp`) for each entry in `Data/scenes.json` |
| `fidel_stroke_data.json` | Recorded strokes for the tracing guides |

`npm test` in `web/` checks this folder. It fails on Latin letters in an Amharic field, empty or placeholder text, repeated ids, missing clips and scene artwork that does more than draw.

## Status of the Amharic

The project has no record of a fluent speaker reviewing the whole course. The scene lines in particular were drafted with AI help and haven't been checked by a native speaker. The app says so on every scene. [Corrections](https://github.com/samuelkahessay/fidel/issues/new?template=content-correction.yml) are the most useful contribution you can make.

All pronunciation is synthesized. Label it as generated wherever it plays.

## Add a scene

A scene is a few lines of dialogue over one animated SVG.

1. Convert the artwork with `python3 tools/import_scene.py path/to/scene.json <id>`. It takes a scene from CodeAV, the tool the current art was made with, and removes the caption band. You can also write `Scenes/<id>.svg` by hand with SMIL animation and the same `viewBox` as the others.
2. Add an entry to `Data/scenes.json`. `start` and `end` are seconds into the animation. The player holds on `end` while the learner reads, so avoid the middle of a transition. `clip` is optional.
3. Run `npm run scene-posters <id>` in `web/` to render the still at the `poster` second.
4. Add the new files to `.github/public-files`, then run `npm test` in `web/`. The app inlines the artwork, so the check accepts only the drawing and animation listed in `web/tests/unit/artwork.ts`.

## Credits

- **Fonts.** Noto Sans Ethiopic and Noto Serif Ethiopic, copyright 2022 The Noto Project Authors, under the [SIL Open Font License](OFL.txt).
- **Most clips.** Azure neural voices, generated ahead of time. The apps never call Azure.
- **Clips in `Audio/scenes/chatterbox`.** Generated on a local machine with [Chatterbox](https://huggingface.co/ResembleAI/chatterbox) by Resemble AI (MIT) and the [Chatterbox Amharic](https://huggingface.co/gabar-tech/chatterbox-amharic) adapter by Gabar Technologies (CC BY-SA 4.0), which credits Digital Umuganda, WaxalNLP and Mozilla Common Voice contributors. They use the default synthetic voice and keep its inaudible watermark. A clip is included only when a speech recognizer heard the written line exactly. Nobody has reviewed them by ear yet.
