# La Porta Cake

Website for La Porta Cake, a cake shop in Al-Tatweer Al-Hadari, Russeifa, Zarqa, Jordan.

**Status:** V1 storefront built (phases 1–6). V2 adds a dashboard and a PostgreSQL database (decision 0017).

## Workspace

| Package | Path | Purpose |
|---|---|---|
| `@la-porta/storefront` | `apps/storefront` | Next.js public website |
| `@la-porta/admin` | `apps/admin` | Next.js dashboard (Arabic): products, prices, gallery, settings, accounts |
| `@la-porta/db` | `packages/db` | PostgreSQL schema, migrations, seed, repositories, dashboard writes, accounts |
| `@la-porta/domain` | `packages/domain` | Schemas, types and pure business functions |
| `@la-porta/config` | `packages/config` | Shared TypeScript, ESLint and Prettier settings |

## Commands

```sh
pnpm install          # install dependencies
pnpm dev              # run the storefront at http://localhost:3000
pnpm format:check     # formatting
pnpm lint             # ESLint, including the RTL-safe class rule
pnpm typecheck        # TypeScript (strict)
pnpm test             # Vitest
pnpm build            # production build
pnpm check            # all of the above in order
```

GitHub Actions runs `pnpm check` on every pull request and push to `main`, plus the database migrations with the site read from the database, and a build with error tracking on (decision 0018).

## Dashboard and database

The storefront reads the JSON files by default. To run it from the database with the dashboard:

```sh
cp .env.example .env.local     # then set DATA_SOURCE=db and a REVALIDATE_SECRET
pnpm db:dev                    # local PostgreSQL (PGlite) on port 5433; keep it running
pnpm db:migrate                # create the tables
pnpm db:seed --yes             # copy the JSON content into the database
pnpm db:create-owner -- --email you@example.com --name "Your name"   # asks for a password
pnpm dev                       # storefront: http://localhost:3000
pnpm dev:admin                 # dashboard:  http://localhost:3300
```

Owners set up two-step sign-in (an authenticator app such as Google Authenticator) at their first sign-in, before they can change anything. An owner who lost both the phone and the recovery codes: `pnpm db:reset-two-step -- --email you@example.com`, then set it up again.

Changing the database: edit `packages/db/src/schema.ts`, run `pnpm db:generate`, then `pnpm db:migrate`.
For production you need a Neon database, a Cloudflare R2 bucket for uploaded photos (`R2_*` and `PHOTOS_PUBLIC_HOST`, decision 0023), an https `STOREFRONT_URL` and a shared `REVALIDATE_SECRET` (decision 0017, docs/deployment.md).
Error tracking (Sentry) is optional and off until `NEXT_PUBLIC_SENTRY_DSN` is set for the build (decision 0018, docs/deployment.md section 6).

## Requirements

- Node.js 26 (see `.nvmrc`)
- pnpm 12 (see `packageManager` in `package.json`)

Installs are refused when Node.js or pnpm do not match `engines` (`engineStrict: true` in `pnpm-workspace.yaml`).

## Documentation

- [V1 implementation blueprint](docs/v1-blueprint.md)
- [Architectural decision records](docs/decisions/README.md)
- [Content gaps and image review](docs/content-gaps.md)

## Design reference

The approved design is the La Porta Cake prototype on the Claude Design canvas. The prototype itself is not part of this repository.
