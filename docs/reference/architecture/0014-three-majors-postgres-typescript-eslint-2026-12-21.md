# 0014 — Three majors: postgres.js 4, TypeScript 7, ESLint 10

> **Purpose**: the owner wants every dependency on its latest major. Three are held back:
> `postgres` (postgres.js) 3.4.9 → 4.3.0, `typescript` 6.0.3 → 7.1.2 and `eslint` 9.39.2 →
> 10.17.0. This report answers, for each, whether NutrIA can take it now, what it really
> takes, and in what order. Nothing here is a plan or a decision.
> **Audience**: the owner and the lead. **Committed**: yes. **Maintained by**: whoever
> revisits the question. Once merged it is not edited; a later review is a new report.
>
> **Base**: checkout at `548285e1` (#418). `main` has since moved to `057802c6` (#419), which
> changes only overrides, the lockfile and a daily audit workflow — none of the files this
> report cites except the lockfile. **Cut-off**: 2026-12-21. "Latest" was resolved with
> `pnpm view <pkg> version` that day.
>
> **How this was done**: code, docs, `node_modules`, `pnpm view`, the failed CI log of #415
> and the log of a green end-to-end run, upstream release notes and issues. **Run** (all read-only, none over a minute): TypeScript
> 6.0.3 type checks of all seven projects with `--stableTypeOrdering --incremental false`;
> a scratch probe that compiled a one-line `import postgres from 'postgres'` against the
> real 4.3.0 package under each `module` mode and loaded the output with and without the
> runtime's module rule. **Not run**: the TypeScript 7 compiler on this repository (executing
> its downloaded native binary was refused in this session and not retried another way),
> ESLint 10 on this repository, any test suite, any database connection. Nothing was read
> from production. Every claim is labelled **measured** (where), **read** (file or URL) or
> **estimated** (on what hypothesis).

## 0. Verdicts

| | Verdict | What changes it |
|---|---|---|
| **postgres 4** | **Not yet.** The blocker is ours, not upstream: v4 is ESM-only, `packages/database` and `packages/core` emit CommonJS (`0002`), and the function runtime refuses `require()` of an ES module. **Yes on conditions** the day the owner supersedes `0002` and moves both packages to ESM. | Either the owner's decision to supersede `0002`; or the platform's loader accepting `require(esm)` (proved by a deployment, not by `preflight`); or a v3 security fix that is not released on the 3.x line, which would force the first. |
| **TypeScript 7** | **Not yet** as the `typescript` package. 7.x exposes no classic compiler API, and four things here need it: typescript-eslint (peer `<6.1.0`), ts-jest (peer `<7`), `nest build` (asserts the classic API) and our own `publicSections.test.ts`. Microsoft documents a side-by-side install (6 under the `typescript` name, 7 beside it); it was not run here, and by the timings in §2.2 it would buy well under a minute per uncached check. | A typescript-eslint release whose `typescript` peer admits 7 (or whose native backend stops being experimental); a ts-jest release for 7 (kulshekhar/ts-jest#5366, open); a `@nestjs/cli` release with the 7.1 API (nestjs/nest-cli#3820, open). All three, not one. |
| **ESLint 10** | **Not yet for the version bump; prepare now.** Of eleven plugins, seven declare 10, three declare nothing (monk, only-warn, the Next plugin — no removed API found in the last two) and one excludes it: `eslint-plugin-react` (peer `^9.7`) crashes under 10 on our `version: 'detect'`, and its maintainer calls it "explicitly not yet compatible". `eslint-plugin-monk` calls `context.getSourceCode()`, which 10 removed, and has not been published since 2022. `@eslint/compat` restores the removed methods; whether that suffices is unproven until a lint run. The owner can take 10 today by shimming react too (§3.3, option 1); I recommend waiting. | An `eslint-plugin-react` release whose peer includes `^10` (jsx-eslint/eslint-plugin-react#4022, open, blocked). No upstream event will fix monk: it needs the shim (or a patch) whatever happens. |

**Order I recommend**: housekeeping now (postgres 3.4.11, `up:latest` stops pulling the
three majors, `stableTypeOrdering`), then the ESLint preparation (monk shim and canaries),
then ESLint 10 when react ships, then postgres 4 only if the owner supersedes `0002`, then
TypeScript 7 when its three upstreams ship. §4 has the phases.

None of the three touches a safety invariant (`0004`), an architectural invariant
(`docs/ARCHITECTURE.md` § Invariants: only the API connects, ownership is a `WHERE`, one
delegated path, deny-by-default) or what reaches the model. What they touch is the gate that protects those invariants — the type checker, the linter, the
build — and the database driver every write goes through. That is why the order puts the
change with no production exposure first.

---

## 1. postgres.js 3.4.9 → 4.3.0

### 1.1 Premises checked

| Premise | Status | Evidence |
|---|---|---|
| #415 fails because v4 is ESM-only and `database` emits CommonJS | **confirmed** (measured) | Both failing jobs stop at `src/client.ts(1,22): error TS1479`: `lint · types · tests` in `ts:check`, `end-to-end` in `database build` (run 50752802902). The e2e job never got past the build. |
| The fix is a TypeScript setting | **wrong** — it fixes the compiler, not the runtime | Measured in a scratch probe on TS 6.0.3: `module node16` and `node18` → TS1479; `node20` and `nodenext` → compile, and emit the same CJS (`__importDefault(require("postgres"))`). The output **loads** on plain Node 25 (`require(esm)` is on by default) and **dies with `ERR_REQUIRE_ESM`** under `--no-experimental-require-module`, which is the rule `preflight` applies on behalf of the function runtime (`apps/api/AGENTS.md:238-248`, `apps/api/package.json:7`). |
| The runtime refuses `require(esm)` | **read, not re-measured** | `apps/api/AGENTS.md:238` records it from a production cold-start failure (`nestjs-pino`). Nobody has re-tested it since; only a deployment can. |
| CI would catch the one-line "fix" before deploy | **confirmed** (read) | CI's e2e job builds `api...` (`.github/workflows/ci.yml:258`), and the API's `build` is `nest build && pnpm run preflight` (`apps/api/package.json:6`). It would fail there, not in production. |
| Fixing `client.ts` alone is enough | **wrong** | Three `require`s of an ES module would remain on the runtime path: `database/dist/client.js` → `postgres`; drizzle's CJS adapter `drizzle-orm/postgres-js/driver.cjs:35` → `postgres` (loaded because a CJS `database` requires drizzle's CJS build); and, once `database` is ESM, CJS `core` → `database` (182 import lines of `database` in core). Both packages must become ESM together. |
| drizzle-orm supports postgres.js 4 | **hypothesis** | Peer `postgres: >=3` (read, `pnpm view`). No release note claims v4. drizzle's adapter writes `client.options.parsers`/`serializers` after construction (`driver.js:17-22`); v4 exposes those as a `Proxy` with no `set` trap over the live table its `parser()`/`serializer()` read (`src/index.js:59-60`, `src/types.js:277-300`), so the writes land where v4 looks — read, not run. One open drizzle issue (#6686) concerns `sql.reserve()`, which NutrIA does not use. |
| `prepare: false` still exists for the pooled endpoint | **confirmed** (read) | v4 `types/index.d.ts:300-301`, `prepare?: boolean`. `client.ts:38` needs no change. |
| Migrations at deploy go through postgres.js | **wrong** — they go through `pg` | drizzle-kit 0.31.11 tries `pg` before `postgres` (`bin.cjs:78876` vs `:78945`), and `pg` is resolvable from it (hoisted via `embedded-postgres`). **Measured in CI**: the e2e job's `database migrate` prints `Using 'pg' driver for database querying` (run 50795709158). The production build installs the same lockfile; its log was not checked. |
| `scripts/local-pg.mjs` is affected | **wrong** | It uses `embedded-postgres` and node-postgres (`scripts/local-pg.mjs:65-69`), never postgres.js. Unaffected by v4. |
| Staying on v3 is unsupported | **wrong** | The `v3-latest` dist-tag is maintained: 3.4.10 (2026-11-30) and 3.4.11 (2026-12-08) shipped after 4.0.0. The lockfile is still on **3.4.9** although both are inside `^3.4.9` (read, `pnpm-lock.yaml:6763`; also on `main` at `057802c6`), and three weekly grouped updates since (#411, #413, #416) did not take them. |
| `up:latest` holds these back | **wrong** | `package.json:22` runs `pnpm up --latest --recursive` and re-pins only eslint. Run today, it would install postgres 4 and TypeScript 7 too, and both break the gate (TS1479 above; §2.3). Dependabot's ignores do not reach the owner's own script. |

### 1.2 What v4 changes that would reach NutrIA (read: [v4.0.0 release](https://github.com/porsager/postgres/releases/tag/v4.0.0), README § Upgrading from v3)

- **Parameter types are decided by the server (`infer: false` by default).** A `Date` sent
  to a `timestamp`/`date` column outside UTC is taken as UTC. Exposure here looks low (read):
  every `timestamp` column is `withTimezone: true` (50 of them), `date()` columns use
  drizzle's string mode, and drizzle maps column-bound Dates to ISO strings before the
  driver sees them. 101 raw `sql\`\`` templates in core and the API were not audited one by
  one. **Note**: the owner's machine runs in CET (measured, `date +%Z`) and
  `scripts/local-pg.mjs` sets no time zone, so the local Postgres presumably inherits it
  (estimated), while Vercel and CI run in UTC (estimated) — a v4 difference would show up
  locally first, and differently. `infer: true` keeps v3's behaviour and is the cheap hedge for the first
  release.
- **Transactions are stricter**: a `COMMIT` answered with `ROLLBACK` now rejects; a query
  that cannot be built inside a transaction aborts it (v3 skipped it and committed the
  rest). Both are improvements; both can surface as new errors in code that catches inside
  a transaction.
- **`channel_binding=require` is now honoured.** Neon URLs end
  `?sslmode=require&channel_binding=require` (read, `docs/projects/021-…/LOG.md:2279`). v4
  will insist on SCRAM-SHA-256-PLUS. Neon issues those URLs, so the pooler presumably offers
  it — **hypothesis**, to be proved on a non-production branch before production.
- Security: the v4.0.0 notes list two fixes "also in v3" (NUL in connection parameters,
  `__proto__` column). No released v3 carries them that I can find: the commits from 3.4.9
  to 3.4.11 are two unrelated fixes (GitHub compare), and the 3.4.11 tarball has neither
  the `NUL_CHARACTER` error nor any `__proto__` handling (string search, weaker evidence). NutrIA's connection
  parameters come from the environment and its column names from code, so neither is
  reachable here (estimated from `client.ts` and drizzle's use). GitHub lists no advisory
  for the package.

### 1.3 What moving to v4 really takes

The packages' module system, not the driver. Measured counts: **555** extensionless relative
specifiers across **325** files in `packages/core` and `packages/database` (386 outside
tests), each of which Node ESM needs as `./x.js` or `./x/index.js` — exactly the cost `0002`
rejected. The work is mechanical: with `"type": "module"` and `module: nodenext` the
compiler lists every one (TS2835).

What the move touches beyond those imports:

- `packages/core/package.json`, `packages/database/package.json` — `"type": "module"`.
- `configurations/typescript/node-library.json:15-16` — `node16` → `nodenext`; its comment
  and `AGENTS.md` § Dependency chain (lines 117-122) and `0002` become wrong and need a
  superseding decision.
- `packages/database/drizzle.config.ts` — drizzle-kit must still load a TS config inside an
  ESM package at deploy time (`apps/api/package.json:8`). **Hypothesis**; CI's e2e job
  runs `database migrate` before anything else (`ci.yml:253,260`), so a failure is caught
  there. If it ever failed at deploy, it fails at config load, before connecting.
- The e2e harness and 30 suites import `database` directly (`apps/api/test/harness.ts:10`,
  `setup-e2e.ts:3`, …), as do four API files (`main.ts`, `database.health.ts`,
  `Env.validation.ts`, `auth.config.ts`). jest runs with `useESM` and a mapper that strips
  `.js` (`apps/api/package.json` jest config) — **hypothesis** that it loads an ESM `dist`
  unchanged.
- `apps/web` reads core in 168 files through Next's bundler; ESM or CJS both bundle. CI's
  web build covers it.
- `apps/api/scripts/*.mjs` (evaluator and friends) import core's `dist` from ESM already.
- `packages/database/scripts/backup.ts` is the one file that uses postgres.js's own API,
  and no type-check, lint or test covers it (`docs/decisions/LOG.md`, 2026-09-22). Read: it
  uses two parameterless tagged templates, `sql.unsafe('select * from "<table>"')` and
  `sql.end()` (`backup.ts:42-43,50-55,64,95`) — nothing touched by 3.4.11's `sql()`-array
  change or by v4's list above. It runs under `tsx`, which loads ESM, so it works on v4
  without the module move. It reads production when the owner runs it: rehearse it on the
  local Postgres after P4b.

### 1.4 Proposal

Do not take v4 now. Take **3.4.11** now (inside the current range), and stop the PR churn:
Dependabot has opened and closed this major four times (#342, #393, #412, #415). Add an
`ignore` for the `postgres` major to `.github/dependabot.yml` with the reason, as `eslint`
already has — which may also be what lets the weekly group take 3.x patches again
(hypothesis). And make `up:latest` stop pulling the held majors: pnpm 11 lists an
`update.ignoreDeps` setting (pnpm.io/settings; its semantics not read here), or the script
can name the exclusions itself.

If the owner wants v4, do it as **two pull requests**: first the ESM move with postgres 3
(so a failure is the module system's, not the driver's), then postgres 4 with
`infer: true`. Alternatives considered:

- **`module: node20` and nothing else** — lost: green in `ts:check`, red in `preflight`.
- **Bundle core and database into the API's `dist`** (Nest's webpack builder) — lost: adds
  a bundler to a serverless deploy whose shape `vercel/index.js` and `preflight` are built
  around, to avoid editing import specifiers.
- **Load postgres with `import()` inside `database()`** — lost: `database()` is synchronous
  and called from 182 places.

---

## 2. TypeScript 6.0.3 → 7.1.2

### 2.1 What 7 is (read: [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/), [7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/))

The native (Go) compiler, ~10× faster. 7.0 shipped **no API**; 7.1 ships a **new and
different** one (`typescript/sync`, `typescript/async`, `typescript/ast`, …). The
`typescript` package's main entry now exports only the version (`exports["."]:
"./lib/version.cjs"`, read via `pnpm view typescript@7.1.2 exports`). Any tool that does
`require('typescript').createProgram(...)` breaks. Microsoft's own migration path is
side-by-side: `"typescript": "npm:@typescript/typescript6"` plus
`"@typescript/native": "npm:typescript@^7"`.

7.0 turns 6.0's deprecations into errors and adopts 6.0's defaults; code that compiles on
6.0 with `stableTypeOrdering` on "should compile identically". 7.1 adds one stricter check
(distributive type parameters).

### 2.2 Premises checked: our `tsconfig` options

| Option in use | Where | In 7 |
|---|---|---|
| `module`/`moduleResolution` `node16` | `node-library.json:15-16` | in 7.1.2's `tsconfig.schema.json` and not marked deprecated (read) — a schema entry is not proof of support: the same schema still lists options 7 rejects |
| `nodenext`, `experimentalDecorators`, `emitDecoratorMetadata` | `apps/api/tsconfig.json:7-10` | in the schema, not marked deprecated (read). Whether 7 **emits** decorator metadata as 6 does is unknown; it only matters if 7 ever emits the API, which `nest build` (6) does today |
| `esnext` + `bundler`, `isolatedModules`, `verbatimModuleSyntax`, `incremental`, `allowJs` | `base.json` | in the schema, not deprecated |
| `esModuleInterop`/`allowSyntheticDefaultImports` | `base.json` | already `true`; 7 only forbids `false` |
| `paths` without `baseUrl` | web, docs, cli | already the 7 shape (`baseUrl` deprecated) |
| `types` default `[]`, `rootDir` default | — | already 6.0's defaults; the repo passes on 6.0.3 |
| `plugins: [{ name: "next" }]` | `nextjs.json`, web, docs | editor-only; **hypothesis** that 7's language server ignores it |

**Measured**: all seven projects type-check clean on 6.0.3 with `--stableTypeOrdering`
(the flag 7 makes permanent): database 3 s, core 11 s, ui 4 s, api 17–19 s, web 16 s, docs
3 s, cli 0 s. The flag cost about 10% (core 9.9 → 10.9 s, api 17.3 → 19.4 s, one run each
on a busy machine). This is a **proxy** for 7.0 only; 7.1's new check and the native
compiler itself were not run.

### 2.3 Premises checked: tools

| Tool | Needs the classic API? | Status with `typescript@7` |
|---|---|---|
| **typescript-eslint 8.76.0** | yes (typed linting, `projectService: true` in `base.js`) | **blocked**: peer `typescript >=4.8.4 <6.1.0` (read). Its native backend (optional peer `@typescript/native`) is **experimental and opt-in** — selected only by `projectService.EXPERIMENTAL_backend` or `TYPESCRIPT_ESLINT_EXPERIMENTAL_BACKEND` (`createParseSettings.js:257-271`), so installing the alias does not switch it on. It has open bugs with 7.1 (#13360, #13375, #13407). |
| **ts-jest 29.4.15** (API unit and e2e tests) | yes | **blocked**: peer `typescript >=4.3 <7`; issue #5366 open. |
| **`nest build`** (`@nestjs/cli` 12.0.15) | yes | **blocked**: resolves `typescript` from the cwd first and throws `UNSUPPORTED_TYPESCRIPT_VERSION` unless `getParsedCommandLineOfConfigFile` exists (`lib/compiler/typescript-loader.js`). Its own dependency is `typescript ~6.0.2`. TS 7.1 support is PR #3820 (open, today); #3779 closed unmerged. |
| **`apps/web/src/i18n/publicSections.test.ts`** | yes (`import ts from 'typescript'`, line 5; `getParsedCommandLineOfConfigFile`, `createSourceFile`, `resolveModuleName`) | **ours**: must move to `typescript/sync` or stay on the 6 alias. It is the check that holds the public-dictionary subset (#388). |
| **Next 16.5.3** type check during `build` | no — `useTypeScriptCli: true` by default (`config-shared.js:266`) spawns `tsc` | works with 7 (it special-cases 7's ESM `tsc` wrapper, `runTypeScriptCli.js:61`) — read |
| knip 6.57, vitest 5.1, tsx 4.23, drizzle-kit 0.31 | no (none imports `typescript`; knip uses `oxc-parser`) | unaffected — read |

The `typescript@7` Dependabot PR (#137) was closed by the owner on 2026-09-30 with
`@dependabot ignore this major version`. That ignore lives in Dependabot's state, not in
`dependabot.yml`; nobody reading the repository can see it.

### 2.4 Proposal

Do not replace `typescript` now. Do **not** adopt the side-by-side recipe either (not run
here; it is Microsoft's documented path, and the typescript-estree code shows installing
the alias does not switch typed linting to the native backend): it would
put 7 on `ts:check` and the package builds and leave 6 behind lint, tests, `nest build`
and Next's check — two compilers that can disagree, to save an estimated 40–50 s of
uncached type-checking per full run (from the timings above and the claimed ~10×), on CI
minutes that cost nothing. Its alias package is also a patch behind (`@typescript/typescript6`
is 6.0.2; we run 6.0.3).

Do now: turn on `stableTypeOrdering` in `configurations/typescript/base.json` — the
preparation Microsoft names, measured green on all seven projects, at ~10% check time. And
move the TS 7 ignore into `dependabot.yml` with its reason, so it is visible.

When typescript-eslint, ts-jest and `@nestjs/cli` have shipped, the move is one pull
request plus porting `publicSections.test.ts` to `typescript/sync`. If `@nestjs/cli` is the
last one waiting, `nest build` can be replaced by `tsc -p tsconfig.build.json` (it only
adds `deleteOutDir`) — an option we control.

---

## 3. ESLint 9.39.2 → 10.17.0

### 3.1 Premises checked

| Premise | Status | Evidence |
|---|---|---|
| eslint is pinned by hand in `up:latest` | **partly wrong** | `package.json:22` runs `pnpm up --latest --recursive` and then re-pins **only** `eslint-configuration`. The seven other manifests carrying `eslint ^9.39.2` (api, web, cli, docs, core, database, ui) would move to 10 — and postgres 4 and TypeScript 7 would come along (§1.1). The Dependabot ignore (`.github/dependabot.yml:51-52`) is what actually holds eslint. |
| 10 turns on three new recommended rules | **already paid** | `@eslint/js` is already **10.0.1** (`configurations/eslint/package.json:20`) — on eslint 9, an unmet peer (`eslint ^10`) today. Its `recommended` already enables `no-unassigned-vars`, `no-useless-assignment`, `preserve-caught-error`, and 9.39.2 has all three rules. |
| Node requirement | **confirmed** | 10 needs ≥20.19 / ≥22.13 / ≥24; `engines` is `>=24`. |
| Config lookup changes | **no effect** | 10 looks up `eslint.config.*` from each file's directory; every package runs `eslint 'src/**/*.ts'` from its own directory with its own config. |

What 10 removes (read: [Migrate to v10](https://eslint.org/docs/latest/use/migrate-to-10.0.0)):
`.eslintrc`, `FlatESLint`/`LegacyESLint`; `context.getSourceCode()`, `getFilename()`,
`getPhysicalFilename()`, `getCwd()`, `parserOptions`, `parserPath`; four `SourceCode`
methods; `nodeType` on messages. It also tracks JSX references (so `react/jsx-uses-vars`
becomes redundant), reports `globalThis` shadowing by default, widens `Program.range`, and
requires string fixer text.

### 3.2 Each plugin (peer ranges from `pnpm view <pkg> peerDependencies`, 2026-12-21)

| Plugin | Installed → latest | Peer | Removed APIs in use | Verdict |
|---|---|---|---|---|
| `typescript-eslint` | 8.76.0 | `^8.57 \|\| ^9 \|\| ^10` | — | ✓ |
| `eslint-plugin-perfectionist` | 5.14.0 | `… \|\| ^10` | none found | ✓ |
| `eslint-plugin-react-hooks` | 7.1.1 | `… \|\| ^10` | guarded fallbacks only | ✓ |
| `@stylistic/eslint-plugin` | 5.10.0 → 6.1.0 (#423) | `^9 \|\| ^10` | `context.parserOptions` only as a `?.` fallback after `languageOptions` (`comma-dangle.js:78-79`) | ✓ |
| `eslint-config-prettier` | 10.2.0 | `>=7` | — | ✓ |
| `eslint-plugin-turbo` | 2.11.17 | `>6.6.0` | none found | ✓ |
| `@eslint/js` | 10.0.1 | `^10` | — | ✓ (and fixes today's unmet peer) |
| `@next/eslint-plugin-next` | 16.5.3 | **declares none** | none found | probably ✓ — declares nothing, so unproven |
| `eslint-plugin-only-warn` | 1.2.1 | **declares none** | patches `Linter.prototype.verify` found through `require.cache` | probably ✓. If it stopped working, errors would stay errors, and `--max-warnings 0` fails on both — **no loss of the gate either way**. |
| **`eslint-plugin-react`** | 7.37.5 (latest) | **`^9.7` — excludes 10** | `lib/util/version.js:31` calls `contextOrFilename.getFilename()` on the `detect` path, and `next.js:68` and `react-internal.js:32` set `version: 'detect'`. Also `sourceCode.getJSDocComment()` (removed in 10) in `componentUtil.js:72`, inside a `try` that turns the error into "no comment" — a silent miss, but only for class components declared through a JSDoc `@extends`, which this codebase does not write. `isSpaceBetweenTokens` in `jsx-space-before-closing.js:68,75`, a rule we do not enable. | **✗** — the crash reported as jsx-eslint/eslint-plugin-react#4018 (closed as duplicate of #3977); the maintainer: *"explicitly not yet compatible with eslint 10"*. Fix PR #4022 open, `blocked`. |
| **`eslint-plugin-monk`** | 0.0.3 (last published 2022-11-20) | **declares none** | `context.getSourceCode()` unguarded in `build/imports.js:39`, `build/utils.js:47`, `build/exports.js:15,67,79` | **✗** — `monk/imports` (`monk.js:56`) throws on every file of web, docs and ui. Abandoned upstream. |

The two blocking failures are **loud**: a `TypeError` that fails `pnpm lint`, not a rule
that quietly stops reporting. The one silent path (react's JSDoc lookup) does not apply to
function components.

How this was searched: every plugin's installed files, for `.getSourceCode`, `.getFilename`,
`.getPhysicalFilename`, `.getCwd`, `.parserPath`, `.parserOptions` and the four removed
`SourceCode` methods, without assuming the variable is called `context`. A grep is not a
run: code reached through another name can still hide.

### 3.3 Proposal

`@eslint/compat` 2.1.1 (peer `^8.40 || 9 || 10`) re-adds `getSourceCode`, `getFilename`,
`getCwd`, `getScope`, `getAncestors` and `markVariableAsUsed` to a wrapped plugin's rule
context, and the removed `SourceCode` methods (`getTokenOrCommentBefore/After`,
`isSpaceBetweenTokens`, `getJSDocComment`) to its source code (read,
`dist/esm/index.js:164-230,293-325`). Wrapping `monk` and `react` with
`fixupPluginRules` in `configurations/eslint` is a **hypothesis** until a lint run shows it.

The owner's choice for react — closed options:

1. **Shim react too, upgrade now.** One pull request; against the maintainer's word, so it
   carries a canary: a fixture per plugin with a known violation, asserting each still
   reports.
2. **Shim monk now on ESLint 9, upgrade when react ships `^10`** (#4022). Nothing is lost
   by waiting; the monk shim is needed either way.
3. **Replace monk** with `perfectionist/sort-imports` custom groups — lost: monk's groups
   encode the CSS cascade (`monk.js:12-43`, `:62-64`), and a new sorter reorders imports across web
   and ui, a large diff for no product change.

I recommend **2**: it costs nothing to wait, and it avoids running the React rules on a
plugin its author says is not compatible. If the owner prefers 1, it is safe for
production — lint has no runtime exposure — and the canary makes it honest. Option 2 is
why the verdict is *not yet*: the bump waits for one upstream release, everything else
ships now.

Either way the upgrade pull request: drops `&& pnpm add -D eslint@9.39.2 …` from
`up:latest`, removes the Dependabot ignore, moves `eslint` to `^10` in all eight manifests,
and may delete `react/jsx-uses-vars`/`jsx-uses-react` (redundant in 10).

---

## 4. Plan

Each phase is one pull request, through `/team` only where it touches more than one area.

| # | Phase | Success metric | Stop signal |
|---|---|---|---|
| **P0** | `postgres` 3.4.9 → 3.4.11 (lockfile only); `dependabot.yml`: ignore the `postgres` and `typescript` majors, each with its reason; `up:latest` stops pulling postgres 4, TypeScript 7 and eslint 10 (§1.4). | Gate and e2e green. | Any e2e failure: 3.4.10 changed how a failed query build treats its connection — read it before retrying. |
| **P1** | `stableTypeOrdering: true` in `configurations/typescript/base.json`. | `pnpm ts:check` green (measured green locally today). | A new error: fix it in code, not by removing the flag. |
| **P2** | ESLint, prep: `@eslint/compat` `fixupPluginRules(monk)` on ESLint 9; a canary fixture per custom-rule plugin (monk, react, perfectionist, stylistic, typescript-eslint) asserting one known violation each. | `pnpm lint` green; every canary reports. | A canary goes silent. |
| **P3** | ESLint 10 — when react ships `^10` (recommended), or now with react shimmed if the owner picks option 1; `up:latest` exclusion and Dependabot ignore for eslint removed. | `pnpm lint` green on the same tree; canaries still report; no new warnings. | Any warning count change not explained by the three rules in §3.1 or by JSX reference tracking. |
| **P4a** | *(only if the owner supersedes `0002`)* core and database to ESM, postgres still 3. `"type": "module"`, `nodenext`, `.js` specifiers; `AGENTS.md` § Dependency chain and a decision superseding `0002`. | Gate, web build, e2e (which runs `migrate` and `preflight`) green; evaluator scripts run. | `preflight` red, or drizzle-kit cannot load its config. |
| **P4b** | postgres 4.3.x with `infer: true`; a read-only connection to a **non-production** Neon branch through the pooled URL with `channel_binding=require`. | Gate and e2e green; the connection authenticates; first production deploy answers `production.yml`'s smoke. | `CHANNEL_BINDING_REQUIRED`, or any new `TRANSACTION_ROLLED_BACK`/`25P02` in tests — read before retrying. |
| **P4c** | Drop `infer: true` after auditing the raw `sql` templates that pass a `Date`. | Same, run once with `TZ=Europe/Madrid` (and the local Postgres in that zone) and once with `TZ=UTC`. | A test that differs between the two. |
| **P5** | TypeScript 7, when typescript-eslint, ts-jest and `@nestjs/cli` have shipped: `typescript@7`, port `publicSections.test.ts` to `typescript/sync`. | Gate, web build, e2e green; emitted `dist` of core and database byte-compared before/after (or diffed). | Any emit difference in `dist` not explained by a release note. |

## 5. Requirements

- **Money**: none. All three are dev-time or library changes on free tiers.
- **Owner's decisions**: (1) supersede `0002` or keep postgres on 3.x; (2) react: shim now
  (option 1) or wait for `^10` (option 2, recommended); (3) move the TypeScript 7 ignore from Dependabot's state into
  `dependabot.yml`.
- **Owner's time**: none for P0–P3 and P5 beyond reading the pull request; for P4b, a
  non-production Neon branch must be reachable (the dev project's quota was blown in
  October and should have reset on 2026-11-01 — unknown whether it holds now).
- **Infrastructure**: none new.

## 6. Risks

Production exposure first.

1. **postgres 4 on production writes** (P4b). Who: every account. Likelihood: low with
   `infer: true` (estimated: drizzle sends column-bound values as strings). How we would
   see it: e2e, then `production.yml`'s smoke, then Sentry. Undo: revert the pull
   request; the driver holds no schema or data of its own.
2. **Deploy-time migration** (P4a). The ESM move changes how `drizzle.config.ts` is loaded
   in the step that runs migrations against production with no staging
   (`apps/api/package.json:8`). Likelihood: unknown. It fails at config load, before
   connecting, and CI's e2e job runs the same command first. Undo: revert.
3. **The type and lint gates going quiet** (P1, P3, P5). The gates are what hold the
   no-`any` rule and the typed safety code. Failure modes found here are loud (TS errors,
   `TypeError`s); the canaries in P2 exist for the one that would not be — a shimmed rule
   that stops reporting.
4. **Two compilers** (only if someone adopts the side-by-side recipe): a `dist` emitted by
   7 while the API is emitted by 6. Not proposed.
5. **Dependabot churn**: without the P0 ignores, the postgres major reopens weekly and the
   TypeScript ignore stays invisible.

## 7. Cost and effort (estimated)

| Phase | Agent effort | Variables |
|---|---|---|
| P0, P1 | under an hour each | none |
| P2 + P3 | half a day | how many warnings JSX reference tracking adds in web/ui |
| P4a | one day | the 555 specifiers are mechanical; jest-on-ESM-`dist` and drizzle-kit's config loader are the unknowns |
| P4b + P4c | half a day + an audit of 101 raw `sql` templates | whether any passes a bare `Date` |
| P5 | half a day once upstream has shipped | whether `nest build` is kept |

The one-heavy-job rule applies: each phase runs the full gate once.

## 8. What I do not know

- Whether the function runtime **still** refuses `require(esm)`. It is recorded, not
  re-measured; only a deployment can show it, and if it no longer does, `module: node20`
  alone would make postgres 4 possible without the ESM move.
- Whether TypeScript 7.1.2 compiles this repository identically: the native compiler was
  not executed here. The `stableTypeOrdering` runs are a proxy for 7.0 only.
- Whether `@eslint/compat` is enough for monk and react under 10 — a lint run decides.
- Whether Neon's pooler completes SCRAM-SHA-256-PLUS for `channel_binding=require` under v4.
- Whether drizzle-kit 0.31 loads its TS config inside a `"type": "module"` package.
- Why Dependabot's weekly group never took postgres 3.4.10/3.4.11 although `^3.4.9`
  admits them, and whether the P0 ignore changes that (P0 takes 3.4.11 by hand either way).
- Whether production's deploy log says "Using 'pg' driver" as CI's does (it installs the
  same lockfile; not checked).

## Sources

- postgres.js: [v4.0.0 release notes](https://github.com/porsager/postgres/releases/tag/v4.0.0), [releases](https://github.com/porsager/postgres/releases); drizzle-orm [#6686](https://github.com/drizzle-team/drizzle-orm/issues/6686)
- TypeScript: [Announcing TypeScript 7.0](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/), [Announcing TypeScript 7.1](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1/); typescript-eslint [#10940](https://github.com/typescript-eslint/typescript-eslint/issues/10940), [#13196](https://github.com/typescript-eslint/typescript-eslint/issues/13196); ts-jest [#5366](https://github.com/kulshekhar/ts-jest/issues/5366); nest-cli [#3820](https://github.com/nestjs/nest-cli/pull/3820), [#3779](https://github.com/nestjs/nest-cli/pull/3779)
- ESLint: [Migrate to v10.x](https://eslint.org/docs/latest/use/migrate-to-10.0.0); eslint-plugin-react [#4018](https://github.com/jsx-eslint/eslint-plugin-react/issues/4018), [#4022](https://github.com/jsx-eslint/eslint-plugin-react/pull/4022)
