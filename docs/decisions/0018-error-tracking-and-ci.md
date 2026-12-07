# 0018. Error tracking with Sentry, off until configured, and checks on GitHub

- **Status:** Proposed, 2026-12-07. Awaiting the owner's review.
- **Builds on:** 0009 (Git repository), 0014 (nonce CSP), 0017 (dashboard and PostgreSQL). Answers the "error tracking" and "CSP violation reporting" choices left open in docs/deployment.md.

## Decision

- **Error tracking:** both apps report errors to [Sentry](https://sentry.io), one Sentry project per app. It is off unless `NEXT_PUBLIC_SENTRY_DSN` is set when the app is built; a build without it contains none of the Sentry SDK's browser code and sends nothing.
  - **Server:** `instrumentation.ts` starts `@sentry/nextjs` and reports every request error (pages, Server Actions, the proxy) through `onRequestError`.
  - **Browser:** the plain `@sentry/browser` SDK, errors only, about 28 KB compressed, loaded as a separate file after the page starts (`src/lib/monitoring.ts`). The browser part of `@sentry/nextjs` was measured at about 54 KB compressed even with tracing turned off, because it always brings performance tracing. The error pages (`[locale]/error.tsx` in the storefront, `global-error.tsx` in both apps) report what they catch; an error that started on the server is not reported twice.
  - **Errors only:** no performance tracing, no session replay, no feedback widget.
- **Privacy** (`@la-porta/domain/monitoring`, shared by both apps): Sentry SDK 11 collects cookies, request bodies, headers and local variable values by default. Here all of that is off: no cookies, no request bodies, no query strings, no user or IP address, no local variable values, no database query data, and only the `user-agent` and `accept-language` request headers. A `beforeSend` filter removes the same fields again from every event. Form contents (custom orders, dashboard passwords, two-step codes) and the dashboard's session cookie never reach Sentry. The Sentry projects should also have "Prevent Storing of IP Addresses" on.
- **Content Security Policy:** with a DSN, the storefront's page policy adds the project's ingest address to `connect-src` and reports violations to Sentry's security endpoint (`report-uri`, and `report-to` with a `Reporting-Endpoints` header), in production only. Scripts are unchanged: the SDK is part of the site's own bundle and loads under the nonce with `'strict-dynamic'`. The dashboard's policy restricts no connections, so it needs no change.
- **Source maps:** never public. With `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` at build time they are uploaded to Sentry; either way the browser's source maps are deleted from the build. Sentry's build telemetry is off.
- **Checks on GitHub:** `.github/workflows/ci.yml` runs on every pull request and push to `main`, with no secrets and nothing sent outside GitHub, in three jobs:
  1. `pnpm check` (format, lint, types, unit tests, build, route checks);
  2. the production data path: every migration on an empty PGlite database, the seed, the migrations again (must change nothing), then the storefront built with `DATA_SOURCE=db` and the route checks against it;
  3. both apps built with a placeholder DSN on this machine (nothing listens there), and the route checks again, which then confirm the policy allows Sentry and that no source map is public.

## Why

- **Sentry:** it has an official Next.js SDK that follows Next.js 16's `instrumentation.ts` hooks, a free plan that fits a small shop (5,000 errors a month, checked 2026-12-07), and it also accepts CSP violation reports, so one service answers both open monitoring choices. The host's own logs (docs/deployment.md, section 6) keep server errors but never see errors in visitors' browsers.
- **Off until configured:** nothing changes for development, CI or a deployment without a Sentry account, and the owner decides when data starts leaving the site.
- **Build-time DSN:** the browser needs the DSN, and Next.js writes `NEXT_PUBLIC_` values into the build. Writing an empty value when it is not set lets the bundler drop the SDK entirely.
- **The database job:** production reads PostgreSQL (0017), but the first job checks the JSON data source only. Running the migrations from scratch and the route checks against a seeded database catches a broken migration or a page that only fails with the database before it reaches Neon.

## Consequences

- Turning error tracking on means: creating the Sentry projects, setting `NEXT_PUBLIC_SENTRY_DSN` for each app on the host, and deploying again (docs/deployment.md, section 6). Changing or removing the DSN also needs a new deployment.
- When monitoring is on, visitors' browsers connect to Sentry when an error happens; the privacy rules above decide what they send. A privacy notice, when the site gets one, should mention it.
- `NEXT_PUBLIC_SENTRY_DSN` is the first `NEXT_PUBLIC_` variable. A DSN is not a secret; nothing else may use that prefix.
- The `@sentry/nextjs` and `@sentry/browser` versions must stay the same; update them together.
- GitHub Actions minutes for private repositories count toward the owner's GitHub plan: three jobs of a few minutes each per push.
