# Clean code standard

> **Purpose**: what "clean" means here, precisely enough to be reviewed and scored — for
> every language and framework in the workspace. **Audience**: every agent that writes
> code, and `quality-reviewer`, which scores against it. **Committed**: yes.
> **Maintained by**: agents draft, owner approves.

Clean code is code the next reader changes without fear. It is not a style: where this
file and a framework's official guide disagree on *form*, the official guide wins
(`AGENTS.md` § Official documentation); this file is about *substance*, which no formatter checks.

## 1. Names

- A name says what the thing **is** or **does**, in the domain's words, in English. No
  abbreviations a newcomer must decode, no type in the name, no `data`, `info`, `manager`,
  `helper`, `util`, `temp`, `foo`.
- A function is a verb phrase; a boolean reads as a question (`isExpired`, `hasAccess`);
  a collection is plural.
- One word per concept across the workspace: if it is `account` in the schema it is not
  `user` in the route and `member` on the screen. The glossary is `AGENTS.md` § Vocabulary.
- The length of a name follows the size of its scope.

## 2. Functions

- **One thing, at one level of abstraction.** If describing it needs "and", it is two.
- Small enough to read without scrolling; a body that needs section comments wants splitting.
- Few parameters — three is a lot. No boolean flag that selects a behaviour: write two
  functions. No output parameters.
- **Guard clauses first**, the main path un-indented. Nesting deeper than two levels is a
  function waiting to be extracted.
- Pure where it can be: same input, same output, no hidden reads of time, randomness,
  environment or global state — those are passed in.
- No side effect the name does not announce.

## 3. Structure

- **One reason to change per module.** A file is named for the one thing in it.
- Dependencies point inward: interface and I/O depend on rules, never the reverse
  (`packages/core/AGENTS.md`, `apps/api/AGENTS.md`).
- **Duplication is cheaper than the wrong abstraction.** Extract on the third use, when
  the shape is known — not on the second, when it is a coincidence.
- No speculative generality: no parameter, option, layer or interface "for later".
- Composition over inheritance; data that travels together is one type.
- The framework's own primitives before a library, a library before a hand-rolled copy.

## 4. State and errors

- Immutable by default; mutation is local and visible.
- Illegal states are unrepresentable where the type system allows: a union instead of
  three optional fields, a parsed value instead of a validated string.
- Errors are raised where they are detected and handled where something can be done about
  them — never swallowed, never caught to log and rethrow. An empty `catch` is a defect.
- No `null` that means three things; no magic number or string without a name.
- External data is parsed at the edge; inside, types are trusted.

## 5. Comments and dead weight

- A comment says **why** — the constraint, the incident, what would break — never what the
  next line does. A comment that restates code is deleted; a comment that has drifted from
  the code is a defect.
- No commented-out code, no `TODO` without an owner and a reason, no unused export,
  parameter, variable, file or dependency. Deleting is a feature.
- No debug output left behind.

## 6. Tests are code

- A test's name states the behaviour and the condition; its body is arrange, act, assert.
- One reason to fail per test; no logic (loops, conditions) in the assertion path.
- Test behaviour through the public surface, so a refactor does not break the tests
  (`apps/api/test/README.md`).

## 7. What a machine enforces

Everything a tool can check, a tool checks — a reviewer's attention is for what is left.
In this workspace:

| Concern | Enforced by |
| --- | --- |
| Formatting | Prettier, in the gate — never argued in review |
| Lint | the shared ESLint configuration (`configurations/eslint`), zero warnings |
| Types | TypeScript in strict mode; no `any`, no cast to silence an error |
| Complexity and size | not enforced by a rule yet — scored by `quality-reviewer` until one is |
| Dead code | `pnpm deadcode` (knip), blocking |
| Duplication | not enforced by a tool yet — scored by `quality-reviewer` |
| Coverage | thresholds that are ratchets (`pnpm test:coverage`) |

A rule switched off inline carries its reason on the same line. A threshold is never
loosened to pass a change: the change is fixed, or the owner decides.

## 8. Scoring — how `quality-reviewer` reads this

| Score | Meaning |
| --- | --- |
| 9–10 | A newcomer could change it safely today. Nothing to remove. |
| 7–8 | Clean, with named, minor debts. **8 is the pass mark.** |
| 5–6 | Works, and the next change will cost more than it should. Does not ship as is. |
| 0–4 | Hard to follow, or wrong abstractions that others will build on. Rework. |

A score is always accompanied by the two or three findings that most explain it, each with
`path:line` and the smallest change.
