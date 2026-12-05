---
name: Task
about: One self-contained task that fits in a single sitting
labels: ""
---

## Goal
One or two sentences: what should be true when this is done, and why it matters.

## Context
What you need to know that isn't obvious from the code. Link relevant docs
(e.g. `docs/architecture.md`) and related issues (#n). Keep it short.

## Scope
**In:** what to change.
**Out:** what NOT to touch. Anything tempting but unrelated goes here.

## Acceptance criteria
Each item must be checkable by a command or an observable result, not "works well".
- [ ] `pnpm test` passes, including new tests for ...
- [ ] `pnpm lint` and `pnpm typecheck` pass
- [ ] (task-specific, e.g. `diff(a, a)` returns no added/removed geometry)

## How to verify
Exact commands to run, and what output to expect.

## Where to look
Likely files or folders (`packages/geometry/...`). Starting points, not limits.

## Depends on
Blocked by #n, or "none".

## Size check
If this needs more than one sitting or ~300 changed lines, split it into smaller
issues first.

## Done when
A PR with "Closes #<this issue>" is merged.
