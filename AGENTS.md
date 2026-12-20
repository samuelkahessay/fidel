# Working on Fidel

The browser app lives in `web/`. Edit learner resources in `curriculum/` and shared expectations in `fixtures/`. Keep the web course usable without sign-in or a network connection after setup. Never ship service credentials. Label synthesized pronunciation as generated.

Use Node 22. In `web/`, run `npm ci`, `npm test`, `npm run build` and `FIDEL_BASE=/fidel/ npm run e2e`. Install Chromium and WebKit with Playwright for browser tests.

Read [the release guide](docs/repository-split.md) before changing curriculum versions. Check staged files with `python3 tools/check_public.py`. Explicitly review new public paths before adding them to the allowlist. Keep private operations and customer data outside this repository.

Submit native Swift changes to [fidel-ios](https://github.com/samuelkahessay/fidel-ios).
