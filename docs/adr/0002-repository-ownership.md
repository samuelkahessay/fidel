# Give the public course one curriculum owner

Keep the public projects under the existing samuelkahessay GitHub account. Separating native releases and private publishing work lets contributors correct a lesson once without maintaining another curriculum repository.

## Ownership

- The public `fidel` repository owns the web app, curriculum, corrections and versioned curriculum releases. It also owns the tools that generate free exports, flashcards and worksheets.
- The public `fidel-ios` repository owns the native app and Apple release process. It consumes curriculum releases from `fidel`.
- The private `fidel-ops` repository owns commercial production workflows, publishing automation, sales operations and analytics. Public builds must work without it.

## Consequences

Keep Fidel's application code under MIT. Developers may sell software built with that code using their own content and branding. The [curriculum reuse decision](0001-separate-course-and-commercial-rights.md) applies separately to educational materials. Identify third-party terms and keep Fidel branding rights distinct.

The same web source serves both editions. A fresh self-hosted build includes the full course with no Fidel promotions or service dependencies. The official deployment can enable optional sync and relevant store recommendations through configuration.
