# Review guide

> **Purpose**: what a review of a change in this workspace looks for — read by Claude
> Code's `/code-review` (from the default branch) and by any human or agent reviewing a
> pull request. **Audience**: reviewers. **Committed**: yes. **Maintained by**: agents
> draft, owner approves. It points at the standards; it does not restate them.

Report what would hurt a user, the owner or the next reader. In this order:

1. **Invariants** — `docs/ARCHITECTURE.md` § Invariants and `apps/api/AGENTS.md`
   § Security invariants and § Allergy safety: whose data a query can reach, the shape of a denial, deny-by-default
   routes, what reaches a log, a model or a third party, secrets. Any breach is blocking.
2. **Correctness** — the behaviour the change claims, its refusals, its edge states; a test
   that would fail if each broke, and no test that passes for the wrong reason
   (`apps/api/test/README.md`).
3. **Data** — every schema change against `packages/database/AGENTS.md` § Migrations: destructive
   statements, the version still serving during the deploy, locks, the way back.
4. **Official conventions and clean code** — the framework's documented way
   (`AGENTS.md` § Official documentation), and `docs/reference/clean-code.md`.
5. **What somebody sees** — tokens only; nothing overflowing, clipped or misaligned at any
   width, theme or language; accessibility; on a public page, SEO and performance
   (`apps/web/AGENTS.md` § Design review and § Adding pages).
6. **The record** — the docs, decisions and `AGENTS.md` rules the change makes untrue.

Do not report: formatting (the formatter decides), a preference with no consequence, or a
problem the change did not introduce — unless it is an invariant, which is always reported.

Every finding has `path:line`, the concrete input or state that goes wrong, and the
smallest change. The repository is written in English; so is the review.
