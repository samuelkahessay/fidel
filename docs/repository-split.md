# Release the shared curriculum

The [web repository](../README.md) owns the course. [Fidel for iOS](https://github.com/samuelkahessay/fidel-ios) bundles a snapshot for offline use. Its initial commit preserves the native files from the [original project](https://github.com/samuelkahessay/fidel/tree/c9ad01e35307604fcd5e537329e36da60a2250d0).

## Publish a version

1. Edit the course in `curriculum/`. Keep the lesson definitions in the two clients consistent until they share a loader. Check changes to the expected results in `fixtures/` against both clients.
2. Set `curriculum/VERSION` to the next major.minor.patch version. Use a patch for corrections, a minor version for additions and a major version for incompatible changes.
3. Review new public paths in `.github/public-files`. Run `python3 tools/check_public.py` on the staged files. Run the [web tests](../README.md) and merge the change.
4. On the tested main commit, run `git tag "curriculum-v$(cat curriculum/VERSION)"` and `git push origin "curriculum-v$(cat curriculum/VERSION)"`. Keep existing tags immutable. Before the first tag from 1.1.0 on, `tools/update_course.py` in the iOS repository must skip `README.md`, `OFL.txt`, `Scenes/`, `Data/scenes.json` and `Audio/scenes/`. It currently stops at files it doesn't know.
5. The daily iOS workflow checks the latest tag and proposes an update. Review the imported files and tests before merging. App Store releases remain separate.

The curriculum version is independent of application versions. The iOS pin records the tag and source commit. Revert a course update by reverting the corresponding iOS commit.

## Public boundaries

The [ownership decision](adr/0002-repository-ownership.md) separates the public projects and private publishing work. The [reuse decision](adr/0001-separate-course-and-commercial-rights.md) records intended terms. The rights audit is deferred. This move does not change licensing.

Self-hosted web builds omit store recommendations by default. The official Pages build sets `VITE_FIDEL_OFFICIAL=true`. The course works without hosted authentication.
