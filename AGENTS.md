# NutrIA AGENTS.md

Agent-focused guidance for this monorepo. The closest `AGENTS.md` to the file you edit wins.

---

## Setup

- Install deps: `pnpm install`
- Use `pnpm` only (no npm or yarn).

## Common commands

| Command                | What it does                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`             | Start all apps in dev mode (web :3000, api :3001, docs :3002) **and** the package watchers |
| `pnpm build`           | Build all apps                                                                                                |
| `pnpm ts:check`        | Type-check all packages                                                                                       |
| `pnpm lint`            | Lint all packages                                                                                             |
| `pnpm lint:fix`        | Lint with `--fix`                                                                                             |
| `pnpm test`            | Run all package test suites (Vitest, orchestrated by Turbo)                                                   |
| `pnpm test:watch`      | Watch mode — re-runs affected tests on save                                                                   |
| `pnpm test:coverage`   | Run tests with coverage — **this is what CI runs**, and the thresholds are blocking. They are ratchets: raise them when tests are added, never lower one to get a change through |
| `pnpm deadcode`        | Find unused exports (knip)                                                                                    |
| `pnpm format`          | Format-check with Prettier (via Turbo)                                                                        |
| `pnpm format:fix`      | Format with Prettier (`--write`, via Turbo)                                                                   |
| `pnpm up:latest`       | Update all deps to latest stable                                                                              |
| `pnpm check:leaks`     | Grep tracked files for absolute paths and the patterns in `docs/local/leak-patterns.txt`                       |
| `node scripts/check-migrations.mjs [--drift]` | What a machine can refuse about a migration before production runs it: a merged one edited, a destructive statement with no `-- reviewed-destructive:` line, a journal that does not match its files, a schema changed with no migration (`--drift`). In CI's required check |
| `node scripts/check-static-pages.mjs` | After a web build: every public page, in every language, is still prerendered. In CI's required check |
| `node scripts/smoke.mjs` | Asks **production** what a person would after a deploy — hosts up, proxy, public pages, the doors that must be shut. Runs after every deployment and hourly (`.github/workflows/production.yml`); a failure opens an issue |
| `pnpm --filter database generate` | Generate a migration from the schemas (needs `DIRECT_DATABASE_URL`)                                 |
| `pnpm --filter database migrate`  | Apply pending migrations                                                                            |
| `pnpm --filter database seed`     | Seed the allergen catalogue and ingredients — **reference data, not sample data**                   |
| `pnpm --filter api test:e2e`      | End-to-end suite, incl. user isolation. **Needs a real database** — see `apps/api/test/README.md`    |
| `pnpm db:local start\|stop\|status\|reset` | The local Postgres 18 every test, evaluator run and dev-database script uses — see [§ Local database](#local-database) |

Skills under `.claude/skills/` wrap the sequences that were otherwise retyped every time, and one that is not here decides whether a screen is finished:

| Skill | What it does |
| --- | --- |
| `/local-probe` | A production build of `apps/web` against the local API — mail off, no model call, never the production database — opened in a real Chrome at 320, 390 and 1280 px, light and dark, with a throwaway account for the signed-in screens. **Run it after changing a screen, before shipping it.** |
| `/team` | **Feature work runs as the agent team, every time**: `backend`, `frontend`, `tests`, `seo`, `accessibility`, `invariant-reviewer`, `migration-reviewer`, `plan-evaluator`, `legal` and `architect` (`.claude/agents/`) — only the ones a change calls for, each on the cheapest model its task allows, in parallel, each in its own worktree, messaging each other by name. Who owns which directory, which resources have one owner, and what the lead checks before merging an agent's branch are in [`docs/reference/agent-team.md`](./docs/reference/agent-team.md). |
| `apple-web-design` | The owner's design skill, installed on their machine rather than here. **Every change to what somebody sees is reviewed with it and its P0/P1 findings fixed in the same change** — the rule, and what to do without the skill, is in [`apps/web/AGENTS.md` § Design review](./apps/web/AGENTS.md#design-review--every-change-to-what-somebody-sees). |
| `quality-reviewer` (agent) | **Scores every change before the owner sees it** — official conventions, clean code ([`docs/reference/clean-code.md`](./docs/reference/clean-code.md)), tests, responsive integrity at every width, design fidelity, accessibility, performance — out of 10, with evidence. The bar is 8 on every dimension and no P0 |
| `/ship` | Gate (the four commands above **plus `check:leaks`, which CI cannot run**) → commit → pull request → CI → merge → wait until production serves the commit. Owner-invoked only: typing it is the go-ahead to merge. |

> **After editing `packages/core` or `packages/database`, run `pnpm --filter core build`**
> (or leave `pnpm dev` running, which watches). They compile to CommonJS `dist/` for
> `apps/api`; without a rebuild the API keeps running the previous build.

## Local database

Local tests, the plan evaluator, the end-to-end suites, the probe and every dev-database
script run against a **local Postgres**, never Neon: Neon's allowance is shared with
production, and the dev project ran out on 2026-10-02. CI is unchanged; it has its own
Postgres service.

```bash
pnpm db:local start      # first time: initialises ~/.local/share/nutria-pg/data; then starts it, detached
pnpm db:local reset      # drop, migrate, seed, load docs/local/nutria-seed-500.sql, re-run 0056
pnpm db:local reset --reference   # the same, then docs/local/reference-ai-recipes.sql on top, 0056 again (0080)
pnpm db:local status     # running? migrations, ingredients and recipes counted, recipes by source and slot
NUTRIA_LOCAL_PG=1 node apps/api/scripts/evaluate-plans.mjs --flag accompaniments
```

`NUTRIA_LOCAL_PG=1` makes the database package (client, `migrate`, `seed`), the API and
the probe's `guard.mjs` connect to `postgres://postgres:postgres@127.0.0.1:54329/nutria_local`
whatever a `.env` or the shell says. The URL is hard-coded: the switch cannot point anywhere
but this machine, and the API refuses to boot with it on a deployment. Only `1` is on; any
other value is refused, never read as off.

`reset` is the answer to a database a run left in a strange state, and the step after a
merge that brought a migration (or `NUTRIA_LOCAL_PG=1 pnpm --filter database migrate` to
keep the data). The data directory lives outside the repository (`NUTRIA_PG_DIR`, default
`~/.local/share/nutria-pg`) and no subcommand deletes it. The seed library file is gitignored, so `reset` from a worktree reads it from the main
checkout.

## Dependencies

- Use workspace deps (`workspace:*`) for internal packages.
- To add an external dep: edit `package.json` in the relevant app/package, then run `pnpm install`.
- After adding a dep, run `pnpm dedupe` to clean up duplicate hoisting.
- **Keeping deps current:** Run `pnpm up:latest` from the repo root regularly. This updates every package to its latest stable version. The eslint version in `configurations/eslint` is pinned separately in that script — do not override it manually.

## Repo layout

```
apps/
  web/    — web client (Next.js, port 3000) — UI only, no database, no secrets
  api/    — the backend (NestJS, port 3001) — the ONLY process with a DB
            connection, an auth secret, or an AI key
  docs/   — design system docs + the docs/ viewer at /workspace (Next.js, port 3002)
  cli/    — developer CLI (Commander.js + tsx)
packages/
  core/     — domain layer: entities, repositories, controllers, domain (pure logic)
  database/ — Drizzle client, schemas, migrations, reference-data seed
  ui/       — shared React component library
configurations/
  eslint/       — shared ESLint configs
  typescript/   — shared tsconfig presets
  prettier/     — shared Prettier config
```

## Dependency chain

```
apps/api  →  core  →  database  →  [drizzle-orm, postgres]
apps/web  →  core   (TYPES AND ZOD SCHEMAS ONLY — never at runtime for data)
apps/*    →  ui
```

`apps/api` is the only app that reaches the database, and it does so through
`packages/core`. `apps/web` borrows core's Zod schemas so a validation rule is written once
and enforced on both sides; it gets its **data** over HTTPS from the API and never imports
`database`.

**Module systems differ, deliberately.** `apps/api` is ESM (NestJS 12 ships ESM only) and
needs `.js` extensions on every relative import. `packages/core` and `packages/database`
compile to CommonJS `dist/`; their `exports` resolve `types` to source and `default` to
`dist`. So: **run `pnpm --filter core build` (or `pnpm dev`, which watches) after editing
those packages**, or `apps/api` keeps running the last build. See
[`docs/decisions/0002`](./docs/decisions/0002-drizzle-on-neon.md).

## Absolute imports

Two patterns coexist in this repo, depending on whether you're inside an app or the shared `ui` package.

### Apps — `tsconfig.json` `paths` aliases

Apps define their own internal aliases via `tsconfig.json` `paths`. There is no `baseUrl`, no `@` prefix.

- `apps/web`: `components/*`, `hooks/*`, `lib/*`, `styles/*`
- `apps/docs`: `components/*`, `lib/*`, `styles/*`
- `apps/cli`: `commands/*`
- `apps/api`: none — it uses relative paths with `.js` extensions (see [`apps/api/AGENTS.md`](./apps/api/AGENTS.md))

Each app's `tsconfig.json` `paths` block is the source of truth — these examples may lag behind reality. When in doubt, read the app's tsconfig.

```ts
import { Header } from 'components/Header'; // ✅ correct (inside apps/web)
import { Header } from '@/components/Header'; // ❌ wrong — no @ prefix
import { Header } from '../components/Header'; // ❌ wrong — use absolute
```

### `packages/ui` — package self-reference (`ui/...`)

The `ui` package does **not** define `paths` aliases. Instead, it consumes itself through its own `package.json` `exports` field — the same mechanism apps use to import from it:

```ts
import { Button } from 'ui/components/Button';        // ✅ from any app, AND from inside packages/ui
import { useComposedRefs } from 'ui/hooks/useComposedRefs';
import type { Size } from 'ui/types/Sizes.types';
```

One consistent rule for all consumers — including the package itself. See [`packages/ui/AGENTS.md`](./packages/ui/AGENTS.md#imports-within-packagesui) for the full mechanic and why same-directory imports still use relative paths.

---

## packages/core conventions

See [`packages/core/AGENTS.md`](./packages/core/AGENTS.md) for the full rules. Short version:

- **entities/** — Zod schemas + derived types. Data shapes only, no logic.
- **domain/** — pure functions, no I/O, no framework. The deterministic safety code lives
  here: allergy validation and nutrition maths. Highest coverage floor in the workspace.
- **repositories/** — static objects. Call `database()` per method. Wrap I/O in try/catch.
  **Every user-scoped method takes `userId` first and every query filters on it** — there is
  no row-level security behind this package.
- **controllers/** — static objects. Business rules + presenters. No try/catch, no DB access.
- `apps/api` imports only from `core/controllers/*` and `core/domain/*`. Never from
  `core/repositories/*` except for types.

---

## packages/ui conventions

See [`packages/ui/AGENTS.md`](./packages/ui/AGENTS.md) for the full rules. Short version:

Every component follows this structure:

```
src/components/ComponentName/
  ComponentName.tsx
  ComponentName.module.css
  index.ts
```

Named exports only. No default exports. No inline styles. Always use CSS tokens.

---

## CSS conventions

Four-file token system. **Never hardcode colors, sizes, or shadows — always use a token.**

**`packages/ui/src/styles/colors.css`** — raw palette (primitives). Never reference directly in components or apps.

- Single `:root` block with `color-scheme: light dark` at the top.
- Every color uses `light-dark(light-value, dark-value)` — no `@media` queries in this file.
- Neutral scale: `--color-gray-01` … `--color-gray-12` + alpha variants.
- Color scales: `--color-blue-*`, `--color-green-*`, `--color-red-*`, `--color-amber-*`
- Constants: `--color-black`, `--color-white`

**`packages/ui/src/styles/variables.css`** — semantic tokens. The only variables components and apps should reference.

| Category    | Tokens                                                                                                                  |
| ----------- | ----------------------------------------------------------------------------------------------------------------------- |
| Spacing     | `--space-01` … `--space-12` (4px base: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96px)                                  |
| Font size   | `--font-size-01` … `--font-size-12` (11px → 60px scale)                                                                 |
| Line height | `--line-height-01` … `--line-height-06` (1 → 2)                                                                         |
| Font weight | `--font-weight-regular` (400), `--font-weight-medium` (500), `--font-weight-semibold` (600), `--font-weight-bold` (700), `--font-weight-heavy` (800, headings only) |
| Radius      | `--radius-01` (4px) … `--radius-05` (16px), `--radius-full` (9999px); semantic `--radius-control`, `--radius-card`, `--radius-sheet`, `--radius-button` (an app may round them further) |
| Sizing      | `--height-xs` (20px), `--height-s` (24px), `--height-m` (32px), `--height-l` (40px), `--height-xl` (48px)               |
| Surfaces    | `--background-01`, `--background-02`, `--background-highlight`                                                          |
| Text        | `--foreground-01`, `--foreground-02`, `--foreground-03` (all three meet AA — 02 and 03 are the same value today, see `0041`), `--foreground-disabled` |
| Borders     | `--border-01` (dividers, card edges), `--border-interactive` (what says a control is a control — inputs, secondary buttons, checkboxes; `0041`), drawn `--border-width-interactive` thick |
| Interactive | `--color-hover`, `--color-highlighted`, `--color-selected`, `--color-glass`, `--color-overlay`, `--color-switch`        |
| States      | `--color-success`, `--color-error`, `--color-warning`                                                                   |
| Shadows     | `--shadow-s`, `--shadow-m`, `--shadow-l`, `--shadow-focus`                                                              |
| Motion      | `--duration-fast` (0.15s), `--duration-normal` (0.2s), `--duration-slow` (0.35s), `--ease-default`, `--ease-spring`     |
| Z-index     | `--z-base`, `--z-dropdown`, `--z-overlay`, `--z-modal`, `--z-toast`, `--z-tooltip`                                      |
| Brand       | `--color-brand-01` … `--color-brand-12` (defaults to blue — see branding below); `--color-brand-fill` → `--color-brand-fill-end` under a label; `--color-accent-start/mid/end` for what carries no small text; `--color-ring-*`, `--color-highlight-fill` |

**`packages/ui/src/styles/base.css`** — shared CSS reset (box-sizing, body defaults, font-smoothing, heading/paragraph defaults). Imported by every app; do not duplicate this content in `globals.css`.

**`apps/*/src/styles/variables.css`** — app-level overrides of the tokens that do not change with a theme (type scale, spacing, rhythm, corners). Never reference palette tokens (`--color-gray-*`) directly from an app.

**`apps/*/src/styles/themes.css`** — an app with themes (`0106`, `0107`; `apps/web`) defines every colour token here, once per theme, in a block selected by `data-theme`, plus the Automático blocks and a `forced-colors` block. `scripts/check-contrast.mjs` reads it in the gate. An app without one (`apps/docs`) keeps ui's neutral default.

**Import order in app layouts (must follow this order):**

1. `ui/styles/colors` — palette primitives
2. `ui/styles/variables` — semantic tokens
3. `ui/styles/base` — shared CSS reset
4. `ui/styles/classnames` — shared utility classes
5. `ui/styles/motion` — motion utilities (where the app uses them)
6. `styles/globals.css` — app-specific global styles
7. `styles/variables.css` — app-level token overrides
8. `styles/themes.css` — the theme blocks, where the app has them (must come last)

No utility class frameworks (no Tailwind). Module CSS only.

### Branding a new project

Colour and everything else are branded in two different places.

**Colour, in an app with themes** (`0106`): every colour token gets a value in each block of
`apps/your-app/src/styles/themes.css` — never a palette step and never `light-dark()`, the block
is the scheme. A theme is a block; a sixth theme is a sixth block and no component changes.

```css
[data-theme='claro'],
:root:not([data-theme]) {
  color-scheme: light;
  --background-01: #fbf5ea;
  --color-brand-fill: #b93a12;
  /* … every colour token, in every block */
}
```

**Colour, in an app without themes**: remap the brand scale in `styles/variables.css`, and
dark mode follows ui's palette:

```css
:root {
  --color-brand-01: var(--color-green-01);
  /* … through --color-brand-12 */
  --color-brand-12: var(--color-green-12);
}
```

**Everything else** — spacing, corners, type — is overridden in `styles/variables.css`:

```css
:root {
  --space-04: 0.75rem; /* tighten the base unit */
  --radius-card: 24px; /* rounder cards */
  --radius-button: var(--radius-full); /* pill buttons, inputs untouched */
}
```

**Never reference `--color-gray-*` or any palette token directly** from a component — always go
through the semantic layer, so every theme and both schemes keep working.

### Per-instance style overrides

Every component accepts `className`. Compose additional styles via a CSS Module:

```tsx
import styles from './MyPage.module.css';

<Button className={styles.heroButton} variant="primary">
  Get started
</Button>;
```

For a component that needs a fundamentally different look, create a new component in the app — don't fight specificity.

---

## Security invariants

Not style preferences. Changing one is a security or privacy regression. The full set,
with reasoning, is in [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) § Invariants; the
API-specific ones are in [`apps/api/AGENTS.md`](./apps/api/AGENTS.md). The short version:

- **Only `apps/api` touches the database.** No RLS sits behind it, so a repository query
  missing its `userId` filter is a data leak, not a slow query.
- **`userId` comes from the verified session, never from the request.**
- **Denials are 404**, never 401 or 403 — a distinct status confirms the resource exists to
  exactly the person who was blocked.
- **Authentication is deny-by-default**; a route is public only with an explicit `@Public()`.
- **Allergies and calorie floors are enforced in code**, never by prompting a model.
- **Nothing internal reaches a response** — no stack traces, no driver messages, no Zod
  issues describing the schema.
- **Never log** a request body, a cookie, an `Authorization` header, an email address, or
  any secret. Bodies here carry health data.

### Guard rails — what a session here is stopped from doing

The owner's standing rules, enforced rather than remembered. **Start Claude Code at the
repository root, or at a worktree's root**: project settings are read from where the
session starts, and one started in `apps/api` has none of what follows.

| Stopped | Why | Do this instead |
| --- | --- | --- |
| Printing a real `.env`, with the Read tool or a shell command | its contents land in a transcript | `node .claude/hooks/env-names.mjs <file>` for the names; `guard.mjs` to know whether the database is production; read a value **inside** a script and never log it |
| `git stash`, in any form but `list` and `show` | the stash is shared by every worktree | a `wip/…` branch, or a worktree |
| Skipping a check: no-verify, a force push, an `--admin` merge | each is how a red commit reaches production | read why it failed, fix it, push again |
| A process dump: `ps aux`, `ps -o args`, `/proc/<pid>/environ`, `pgrep -f`, `pkill -f` | a command line can carry a key — one was printed here that way | `ss -ltnpH "sport = :3001"`, then `ps -o comm= -p <pid>` |
| A credential on a command line: an `Authorization` header to `curl`, a literal key | process list, shell history, transcript | `curl -K <file in the scratchpad>`, or `fetch` inside a script |
| Deploying, promoting, rolling back, or touching environment variables with the `vercel` CLI | production is reached one way: a green pull request | say what production needs; the owner sets it |
| `rm -r` on a root, a home directory, `.` or `*` | | name the exact directory |
| An agent editing a directory another agent owns | [`docs/reference/agent-team.md`](./docs/reference/agent-team.md) | message the owner of the file |

Three more only **warn**, because a pattern cannot tell a right use from a wrong one: a
command that names `DATABASE_URL_PRO` (production is read-only, always), one that deletes
or overwrites (`reset --hard`, `clean -f`, `worktree remove`, `branch -D`, `rm -r` — look
at the target first), and a file that gains an absolute home path or something shaped like
a credential (the repository is public).

**How it is built.** The rules are `.claude/hookify.*.local.md`, read by the hookify
plugin (`claude plugin install hookify@claude-plugins-official`) — committed, despite the
name, because an agent's worktree only has what git has. hookify stops a call and tells only the
*person* why, and it looks for its rules in the current directory, so a `cd` switches them
off; `.claude/hooks/rules-to-the-model.py` runs the same rules through hookify's own engine
from the project root and hands the reason to the **agent**, which is what turns a block
into the right next step instead of a workaround. The `.env` denial and the agents'
directories are native, in `.claude/settings.json`. Without the plugin the pattern rules
are inert; the native ones are not.

**Changing a rule**: a pattern matches a command being *run* — at the start, or after `;`
`&` `|` `(` or a newline — never one merely named in a commit message or a search; it must
not contain three dashes in a row (hookify cuts the rule there, and what is left matches
everything); and the engine ignores case, so `-D` is written `(?-i:-D)`. Then
`python3 .claude/hooks/test-hookify-rules.py`, which holds every rule to what it must stop
**and** what it must let through. A file that has to *contain* such a command — a test, a
doc — is written with the Write or Edit tool, not from a shell heredoc.

---

## The repository is written in English; the product speaks Spanish

**Everything this repository says to itself is in English** — every `.md`, every comment,
every identifier, every test name, every commit message, every branch name, every log line a
developer reads. Owner's instruction, 2026-10-13. A repository with two languages in it has
two readerships and keeps neither: a reader has to know both to follow a thread from a
decision record to the code that implements it.

**What a *user* reads stays in the language they read it in**, and that is not an exception to
the rule — it is product data rather than the repository's own voice:

- `apps/web/src/i18n/dictionaries/es-ES.ts` — the Spanish interface. It *is* the Spanish.
- `apps/api/src/modules/email/templates/` — mail sent to people who signed up in Spanish.
- `docs/legal/textos/` — the texts published at `/privacidad` and `/condiciones`. Spanish law
  requires them in Spanish, and the file is the source of what is served.
- Dish names, ingredient names, slugs and the prompt vocabulary that asks a model for Spanish
  food. These are data and database keys; a translation is a migration, not an edit.

Quoting Spanish in English prose is fine and often necessary — a dish's name, a screen's path,
something the owner said. The test is whether the sentence around it is English.

## Code conventions

### TypeScript

- **NEVER use `any`.** Use `unknown` and narrow it, or model the type properly.
- Prefer `interface` over `type` for object shapes.
- Prefer type annotations over type assertions. `as const` is the only acceptable assertion shorthand.
- Avoid enums — use `as const` objects with a derived union type:
  ```ts
  const Direction = { Up: 'up', Down: 'down' } as const;
  type Direction = (typeof Direction)[keyof typeof Direction];
  ```
- Never cast with `as SomeType` to silence a type error. Fix the type instead.
- External data (API responses, form inputs, `JSON.parse`) must be typed via `unknown` + runtime validation — never cast blindly.

### React

- No `React.FC`. Use plain functions with explicit return types where useful.
- `PascalCase` for components and file names; `${ComponentName}Props` interface.
- `handle*` prefix for event handlers.
- Always check `packages/ui` for an existing component before building one in an app.
- Shared logic (hooks, utils) used in more than one app belongs in `packages/ui/src/hooks/` or `packages/ui/src/utils/`.

### Server vs. Client Components — the most important Next.js App Router rule

**`'use client'` marks a boundary. Every component below that boundary in the tree becomes a Client Component, even if it has no client-side code.** Push the boundary as deep as possible — to the smallest leaf that actually needs browser APIs, event handlers, or React state.

**Wrong — the whole page becomes client-side just because one button needs `onClick`:**

```tsx
'use client'; // ❌ forces ServerRenderedList and HeavyChart to re-render on the client

export default function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ServerRenderedList /> {/* now a client component — loses SSR benefits */}
      <HeavyChart /> {/* same */}
      <button onClick={() => setOpen(true)}>Open</button>
    </>
  );
}
```

**Right — extract the interactive leaf, keep the page as a Server Component:**

```tsx
// Page.tsx — no 'use client', runs on the server
export default function Page() {
  return (
    <>
      <ServerRenderedList />
      <HeavyChart />
      <OpenButton /> {/* only this leaf is a client component */}
    </>
  );
}

// OpenButton.tsx
('use client');
export function OpenButton() {
  const [open, setOpen] = useState(false);
  return <button onClick={() => setOpen(true)}>Open</button>;
}
```

**Rules to follow every time:**

1. Default to Server Components. Only add `'use client'` when the component itself needs `useState`, `useEffect`, `useRef`, event handlers, or browser-only APIs.
2. If a large component needs a small interactive piece, extract that piece into its own file and put `'use client'` there — not on the parent.
3. Never put `'use client'` on a page, layout, or any component that renders other components that don't need it.
4. Server Components can import and render Client Components — that is the correct pattern. Client Components cannot render Server Components as children (they can only receive them as `children` props).

---

## Official documentation

**Always fetch the relevant doc page before writing code that touches these packages.** Training data has a cutoff — these packages move fast and APIs change between major versions. When in doubt, fetch first.

### Next.js (currently v16)

| What                            | URL                                                                      |
| ------------------------------- | ------------------------------------------------------------------------ |
| Entry point                     | https://nextjs.org/docs/app/getting-started                              |
| Server & Client Components      | https://nextjs.org/docs/app/getting-started/server-and-client-components |
| Fetching data                   | https://nextjs.org/docs/app/getting-started/fetching-data                |
| Server Actions & mutations      | https://nextjs.org/docs/app/getting-started/mutating-data                |
| Caching (`use cache` directive) | https://nextjs.org/docs/app/getting-started/caching                      |
| Routing & layouts               | https://nextjs.org/docs/app/getting-started/layouts-and-pages            |
| Route handlers                  | https://nextjs.org/docs/app/getting-started/route-handlers               |
| Proxy (was: Middleware)         | https://nextjs.org/docs/app/building-your-application/routing/proxy      |

**Breaking changes in v16 most likely to trip you up:**

- `middleware.ts` is renamed to `proxy.ts`. The exported function is `proxy(request)`, not `middleware`. There is a codemod: `npx @next/codemod@canary middleware-to-proxy .`
- Caching model changed: use the `use cache` directive + `cacheLife()` + `cacheTag()`. Old patterns (`unstable_cache`, ISR via `revalidate`) still work but are legacy.

### React (currently v19)

| What                      | URL                                                       |
| ------------------------- | --------------------------------------------------------- |
| All hooks reference       | https://react.dev/reference/react                         |
| `useActionState`          | https://react.dev/reference/react/useActionState          |
| `useOptimistic`           | https://react.dev/reference/react/useOptimistic           |
| `use` (Promise / Context) | https://react.dev/reference/react/use                     |
| `useTransition`           | https://react.dev/reference/react/useTransition           |
| `useFormStatus`           | https://react.dev/reference/react-dom/hooks/useFormStatus |

**New in React 19 most likely to trip you up:**

- `useActionState` replaces the old `useFormState` pattern — use it for server action state and pending indicators.
- `useOptimistic` for instant UI feedback before server confirms — must be called inside `startTransition`.
- `use(promise)` can read a promise or Context anywhere in a component, including inside loops and conditionals.

### Drizzle ORM

| What                     | URL                                                  |
| ------------------------ | ---------------------------------------------------- |
| Overview                 | https://orm.drizzle.team/docs/overview               |
| Schema declaration       | https://orm.drizzle.team/docs/sql-schema-declaration |
| Queries                  | https://orm.drizzle.team/docs/select                 |
| Insert / Update / Delete | https://orm.drizzle.team/docs/insert                 |
| Migrations               | https://orm.drizzle.team/docs/migrations             |
| Transactions             | https://orm.drizzle.team/docs/transactions           |

### NestJS (currently v12 — ESM only)

| What                  | URL                                            |
| --------------------- | ---------------------------------------------- |
| Modules & providers   | https://docs.nestjs.com/modules                |
| Controllers           | https://docs.nestjs.com/controllers            |
| Guards                | https://docs.nestjs.com/guards                 |
| Exception filters     | https://docs.nestjs.com/exception-filters      |
| Interceptors          | https://docs.nestjs.com/interceptors           |
| Custom pipes          | https://docs.nestjs.com/pipes                  |
| Configuration         | https://docs.nestjs.com/techniques/configuration |
| Health checks         | https://docs.nestjs.com/recipes/terminus       |
| OpenAPI               | https://docs.nestjs.com/openapi/introduction   |
| Testing               | https://docs.nestjs.com/fundamentals/testing   |

### Better Auth

| What                | URL                                                     |
| ------------------- | ------------------------------------------------------- |
| Installation        | https://www.better-auth.com/docs/installation           |
| Email & password    | https://www.better-auth.com/docs/authentication/email-password |
| Drizzle adapter     | https://www.better-auth.com/docs/adapters/drizzle       |
| Session management  | https://www.better-auth.com/docs/concepts/session-management |
| Node/Express handler| https://www.better-auth.com/docs/integrations/node      |
| React client        | https://www.better-auth.com/docs/integrations/react     |

### Neon

| What                    | URL                                                    |
| ----------------------- | ------------------------------------------------------ |
| Connection pooling      | https://neon.com/docs/connect/connection-pooling       |
| Connect from Node.js    | https://neon.com/docs/guides/node                      |
| Drizzle with Neon       | https://neon.com/docs/guides/drizzle                   |

### TypeScript

| What               | URL                                                                      |
| ------------------ | ------------------------------------------------------------------------ |
| tsconfig reference | https://www.typescriptlang.org/tsconfig/                                 |
| Release notes      | https://www.typescriptlang.org/docs/handbook/release-notes/overview.html |

### MDN — JavaScript & Web APIs

| What                 | URL                                                               |
| -------------------- | ----------------------------------------------------------------- |
| JavaScript reference | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference |
| Web APIs             | https://developer.mozilla.org/en-US/docs/Web/API                  |

---

## Documentation

`AGENTS.md` says HOW to work in this workspace. `docs/` says WHAT it exists to build. Never mix the two.

### Vocabulary

Fixed terms — use them consistently in docs, prompts, and conversation:

- **workspace** — this whole repo, created from the template. Matches pnpm's own usage (the monorepo *is* the workspace; `pnpm-workspace.yaml` defines it) and Linear's hierarchy (Workspace → Projects). Disambiguation: npm/yarn/knip config keys named `workspaces` refer to member packages — in prose, "workspace" always means the repo; members are always "apps/packages".
- **product** — the ongoing thing the workspace exists to build (vision, users, roadmap; no end date). Defined in `docs/PRODUCT.md`; the word appears only in that context.
- **project** — one bounded unit of work with its own PRD/PLAN/LOG (`docs/projects/NNN-slug/`). Temporary by definition: born from a roadmap item, done when delivered. Same meaning as a Linear Project. Disambiguation: Neon/Vercel "projects" are infrastructure, not `docs/projects/`.
- **milestone** — one roadmap item (`docs/ROADMAP.md`). Roadmap eras are milestones, **never "phases"** — phase is reserved for the plan unit.
- **phase** — the review/commit unit within a project's plan. One phase = one owner commit.
- **plan** — a project's phased technical execution plan (`PLAN.md`). Deliberately called "plan", not TEP/spec/RFC.
- **task** — work too small for a project (a fix batch, a config sync, a polish round). No folder, no PRD, no plan — but its record still lands somewhere committed: a `LOG.md` entry in the project it serves, or `docs/projects/000-workspace/LOG.md`, the standing log for project-less work.
- **app / package** — members of `apps/` and `packages/` within the workspace (turborepo standard).

Product-domain homonyms recorded for this workspace:

- **plan** — the product's central entity is a 14-day *meal plan*. The doc-model term wins
  in docs and prompts: bare "plan" always means a project's `PLAN.md`. Write **"meal plan"**
  (or `mealPlan` / `meal_plans` in code) whenever the product entity is meant.
- **controller** — `packages/core/controllers/*` are *application services*;
  `apps/api/src/modules/**/*.controller.ts` are *HTTP endpoints*. Say "core controller" or
  "Nest controller" whenever which one matters.

### Map — where to read, where to write

| Path | What it is | Committed | Written by |
| --- | --- | --- | --- |
| `README.md` | What this is, how to run it | yes | owner; agents update |
| `AGENTS.md` (root + per-package) | Working conventions for agents | yes | owner + agents |
| `docs/PRODUCT.md` | Product definition: problem, users, scope | yes | owner decides, agents draft |
| `docs/ARCHITECTURE.md` | System design + invariants | yes | agents draft, owner approves |
| `docs/ROADMAP.md` | Milestone-level direction | yes | owner + agents |
| `docs/decisions/NNNN-*.md` | Decision records (the WHY) — for decisions that constrain future work | yes | agents, right after each decision |
| `docs/decisions/LOG.md` | Dated one-liner decisions below the ADR bar | yes | agents, as decisions land |
| `docs/reference/*.md` | Evergreen reference — the test: *would an agent need this while working on any project, indefinitely?* Domain knowledge, living design contracts, subsystem/functional specs (numbered requirements, data models, API surfaces — PRDs cite their stable IDs instead of restating), verification playbooks, runbooks (incl. owner-only ops steps). Label evidential facts confirmed/hypothesis | yes | agents draft, owner approves |
| `docs/reference/audits/NNNN-<topic>-YYYY-MM-DD.md` | Dated point-in-time audit/review reports (see § Projects, research type) | yes | agents |
| `docs/upstream/*.md` | The outbox: writeups destined for OTHER repos (template bug reports, dependency issues) — a loading dock, not a library, empty almost always. Only if nothing private beyond the destination's name; delete or mark shipped once it lands | yes | agents |
| `docs/projects/NNN-slug/` | One project: `PRD.md` + `PLAN.md` + `LOG.md` (types: see § Projects) | yes | see `docs/projects/TEMPLATE/` |
| `docs/projects/000-workspace/` | Standing `LOG.md` for tasks that serve no project | yes | agents append |
| `docs/local/` | **The only uncommitted docs location** (gitignored) | **never** | anyone, freely |

### Rules

- **Read before working**: `docs/PRODUCT.md` and `docs/ARCHITECTURE.md` before any feature work; the project's `PRD.md` + `PLAN.md` before executing a phase. Check `docs/local/` and read anything relevant there — it may hold session context.
- **Context discipline**: the map above is a lookup table, not a reading list. Read only what the task needs — never bulk-read `docs/` "for context" (project records and logs are history: read them when researching history, not before every task). The docs exist to make context *cheaper* than re-exploring the code; keep it that way.
- **Write scratch ONLY to `docs/local/`** (create it if missing). Session kickoff prompts, machine-specific notes, half-formed plans, strategy (`docs/local/STRATEGY.md`) — any *prose doc* not meant for the repo record. Never create uncommitted `.md` files anywhere else; anything outside `docs/local/` is meant to be committed.
- **Private data is not docs**: gitignored *evidence/data* directories (photos, captures, datasets) are allowed outside `docs/local/` — each must be declared in this file with a committed README describing its schema. Conclusions derived from the data may be published in committed docs; raw contents may not. Warning: gitignored means no backup — the owner arranges private-but-durable storage for anything hard to recreate.
- **Confidentiality — `docs/local/`**: its content is private context, absolutely. Never quote it, reference its paths, or copy from it into committed files, code comments, commit messages, or PR text. Read it for context; write committed outputs fresh.
- **Confidentiality — declared data dirs**: their *existence, paths, and schema* are public by design (the committed README documents them, and committed docs may cite them as evidence); their *contents* are never quoted — conclusions derived from them are committable per the data rule above.
- **Committed docs are repo-relative**: no absolute paths (`/Users/…`, `/home/…`), no real names or paths of other private repos. Two sanctioned exceptions: (1) `docs/upstream/` files may name their destination repo — that is their function; the leak gate skips that folder, and shipped content is re-checked by the destination's own rules. (2) A workspace legitimately *derived from* a private upstream (a port, a recreation, an extraction) refers to it in committed docs by a **stable alias**; the alias→real-identity mapping lives once in `docs/local/`, and the real name goes into `leak-patterns.txt`.
- **Workspaces are independent**: this workspace was kicked off from a template and then stands alone. Committed docs must be fully understandable from this repo only — collaborators and agents may not have access to the template or any sibling repo. The origin template may be *named as historical fact* (e.g. in the migration project's record), but never *depended on*: no URLs to it, no "see the template for X" — every convention this workspace follows is copied into this repo. Cross-repo flows happen through `docs/upstream/` (transient, deleted on shipping) or owner-provided prompts, never through standing references.
- **`pnpm check:leaks` is the gate**: it greps tracked files for absolute home paths (`/Users/`, `/home/`) and every pattern in `docs/local/leak-patterns.txt` (one extended regex per line), and warns on stray uncommitted `.md` files outside `docs/local/` ("commit it or move it" — freshly authored docs awaiting the owner's commit are fine; lingering ones are not). Seeding guidance: write patterns that survive case-insensitive grep against code — word-boundary and context forms (`\bacme\.com`, `acme (repo|stack)`), never bare names that collide with code tokens (an employer named "join" must not match `innerJoin`). For extracted/ported workspaces, include the source repo's name and internal path prefixes; for data-ingesting products (crawlers, OSINT), include real-target identities/PII classes seen during dev. Coverage caveat: the pattern list is local-only, so CI and unseeded clones degrade to the built-in checks — a green `check:leaks` is only full coverage on a seeded machine.
- **Committed third-party content** (test fixtures scraped from external sites, sample data) must carry a provenance note adjacent to it — source URL, capture date, capture method — plus a one-line license/fair-use rationale.
- **Memory is not a docs tier**: durable workspace truth (state, blockers, decisions) belongs in `docs/`, never only in an agent's harness memory — memory is for agent-personal continuity.
- **Every doc opens with a purpose header** stating purpose, audience, committed-or-not, and maintainer — copy the pattern from any file in `docs/`.
- **Docs stay true in the same change**: if a project alters the design, `ARCHITECTURE.md` updates in that project; if implementation diverges from a `PLAN.md`, amend the plan and log the deviation in `LOG.md` — never let a contract rot.
- **Co-located reference docs are allowed**: a reference doc that documents a specific code/data location (a package-scoped playbook like `apps/web/SEO.md`, fixture provenance next to the fixtures) may live beside that location instead of in `docs/reference/`, provided it follows the reference rules (purpose header, confirmed/hypothesis labels) and is linked from `docs/reference/` or the nearest `AGENTS.md`. Locality beats centralization when the doc rots the moment the adjacent code moves.
- **Plans live in the repo**: the workspace's master plan is `docs/ROADMAP.md` + project folders (committed) or `docs/local/` (private) — never only in a file outside the repo tree, where agents can't discover it and the leak gate can't see it.
- The docs app renders `docs/**` at `/workspace` **in dev only** (see `apps/docs`), with a sidebar grouping projects; production builds exclude it. Author docs as plain markdown — the app is a read-only viewer; the `docs/` tree is fully functional without it (if `apps/docs` was pruned from this workspace, skip the viewer). Phase checkboxes in plans render there as visual progress.
- `CLAUDE.md` files are navigation hubs only: the first line imports the adjacent `AGENTS.md` (`@AGENTS.md` — without the import Claude Code does not load it at session start), then links; never add implementation details.

### Projects — PRD → plan → execute

Feature-sized work runs as a **project**: a numbered folder `docs/projects/NNN-slug/` holding the product contract (`PRD.md`), the phased technical plan (`PLAN.md`), and the execution record (`LOG.md`). Templates with the exact format live in `docs/projects/TEMPLATE/`. Use the `/plan-project` skill to create one and the `/execute-project` skill to run it. Phase status lives in the plan and nowhere else. The owner reviews and commits at every phase boundary — agents never commit.

Project types (declared in the plan header):

- **standard** — full PRD + PLAN + LOG.
- **chore** — maintenance work (syncs, upgrades, conformance passes): PLAN + LOG only; a one-line justification in the plan header replaces the PRD.
- **research** — open-ended investigation: PLAN + LOG only; phases are *questions*, not deliverables; acceptance criteria are "question answered with evidence". Point-in-time **audits/reviews** run as research too: phases are finding-groups, and the deliverable is a dated report at `docs/reference/audits/NNNN-<topic>-YYYY-MM-DD.md`. Unfixed vulnerability detail and repro steps stay in `docs/local/` until remediated — only the posture summary commits.
- **recreation** — faithfully porting/recreating an existing external artifact (a live product, a design file): the PRD is replaced by a one-line pointer to the external reference; acceptance criteria are *parity statements* against it, verified per the `human-verify` gate where commands can't judge parity.
- A project may also be **parked**: `PRD.md` at `Status: draft` with no plan yet — a legitimate proposal awaiting its moment.

Standing, demand-driven efforts with no end state (an ongoing design-system adaptation, a rolling conformance effort) run as a **continuing project** whose `LOG.md` accretes an entry per touch — or as recurring tasks in `000-workspace/LOG.md`. Don't force them into a phased plan that can never be done.

Below projects sit **tasks** (see Vocabulary): committed record, zero ceremony. An exploratory round where design emerges during execution runs as a task and may be **promoted to a project retroactively** — the PRD/plan written afterward as record, not contract. Post-ship work on a **delivered** project is a task: it goes to `000-workspace/LOG.md` with a link back to the project — closed project LOGs never reopen. If it's big enough to plan, it's a new project.

### Model routing

**Routing profile: `tiered`** for a project's phases, **`routed`** inside a `/team` run —
where the lead prices every task before spawning anybody, by the rubric in
`.claude/skills/team/SKILL.md`, and says in its report what ran on what and why. The owner's
instruction, 2026-09-21: the orchestrator decides the split and each agent's model, spends
the least that still guarantees the result, and never a strong model on something simple or
on a wait. Amended 2026-09-23: the orchestrator is Opus 5.5 and chooses each agent's effort
too, not only its model; older models are allowed when they are the better fit. Amended again
the same day: **no agent or phase runs on `fable`** — it spends usage credits that run out
mid-phase — so `opus` is the ceiling and the table below has no `fable` in it. Amended
2026-12-21: the advisor that `fable` had returned as on 2026-09-25 is gone — Claude Code
deprecates it and switches it off from January 2027; a stuck agent reports, and the lead
climbs effort or model (`docs/reference/agent-team.md` § Models). The exception
below is a floor under both profiles.

Chosen because this workspace is large and much of what remains is well-specified
mechanical work. The exception: phases touching **allergy validation, authentication, or AI
output validation** run at `quality-max` — a subtle mistake there is a safety or privacy
failure, not a bug. Record that deviation in the plan phase as usual. `/plan-project` assigns each plan phase a model within the active profile; deviations need a one-line justification in the plan.

| Profile | Planning / design / review | Implementation | Mechanical phases | Tooling & formatting |
| --- | --- | --- | --- | --- |
| `quality-max` | opus @ high | opus @ high | opus @ high | haiku |
| `tiered` | opus @ high | opus @ medium | sonnet | haiku |
| `routed` | opus 5.5 at `high` (the lead); opus at `high` for the two reviewers | the cheapest model **and effort** the task's specification allows: sonnet from a complete contract, opus when a decision is still open | haiku, or a script | a script |

Guidance: small or high-stakes workspaces tend toward `quality-max`; larger ones with many well-specified mechanical phases tend toward `tiered`. The built-in rows are conventions, not laws — some workspaces invert them (plan on sonnet, implement on opus); custom profiles are fine, define them as rows in this table. Tasks and exploratory rounds get a single routing decision (one model for the session), not per-phase routing.

### Running unattended — loops, goals and schedules

Claude Code can keep working without a person at the keyboard. Before any such run, five
questions have a written answer — in the prompt, not in somebody's head:

1. **What does done look like?** A condition a check can read: "the gate is green and the
   pull request's required checks pass", never "until it is good".
2. **Can it check itself?** The condition names the command that proves it.
3. **What may it touch?** One branch, the files of one phase. Never `main`, production, a
   host's settings, or anything sent to a person.
4. **What stops it?** A cap, always: turns, iterations, or time. A run with no cap is not
   started.
5. **Who signs off?** The owner. An unattended run ends at a pull request, never at a merge.

| Tool | Use it for | Bound it with |
| --- | --- | --- |
| A background script (`wait-for-ci.sh`, `wait-for-deploy.sh`) | Waiting for something a machine can report. **The first choice**: it spends no turns | its own attempt limit |
| `/goal <condition>` | One long task with a verifiable end, in this session | the condition itself plus "or stop after N turns"; its evaluator is billed on top |
| `/loop [interval] [prompt]` | Re-checking something that changes on its own while the session stays open — a pull request's checks, a long build. Bare `/loop` runs [`.claude/loop.md`](./.claude/loop.md): tend the open pull request, never merge | an iteration cap in the prompt; every run is another turn of the same conversation, so never left on in a long one |
| `/schedule` (cloud) | Something that must happen with the machine off — a weekly dependency pass, a nightly audit. It lives in the owner's account, not in the repository, and pushes only to `claude/` branches | the account's own limits; `main` reachable only through a pull request |
| A workflow ("use a workflow") | Many agents on work that splits cleanly — a review across dimensions, a mechanical change across packages. Saved ones live in `.claude/workflows/` | the owner asked for that scale, in so many words; the lead says what it will roughly cost first |

None of them lifts a rule of this file: guard rails, the gate, one heavy job at a time, and
the owner's acts staying the owner's hold in every mode.

<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": false` in the root `turbo.json` or `turbo.jsonc` to opt out; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->
