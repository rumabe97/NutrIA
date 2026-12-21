<!-- The default prompt for a bare `/loop` in this workspace (it replaces Claude Code's
     built-in maintenance prompt; a prompt typed after `/loop` is used instead of this).
     AGENTS.md § Running unattended says when a loop is the right tool and what bounds it. -->

Tend the work already in flight in this checkout. Do not start anything new.

1. `git status --short` and `git branch --show-current`. On `main` with a clean tree and no
   open pull request of this session: say there is nothing to tend, and end the loop.
2. If this branch has an open pull request, read its checks once
   (`gh pr checks --json name,state`):
   - all required checks green → say so, with the pull request's number, and **end the
     loop**. Merging is the owner's act; do not merge.
   - a check failed → read why (`gh run view <id> --log-failed`), diagnose before changing
     anything (a regression, an interference between suites, a timing gap, a time limit),
     fix it on the branch through the owner of the file, run the quick gate, push. The same
     check red twice after a fix you believed in: stop the loop and report.
   - still running → do nothing this turn.
3. Never: merge, force-push, skip a check, touch production, send anything to anyone, or
   widen the change beyond what the pull request already is.
4. End the loop after eight iterations whatever the state, and report where things stand.
