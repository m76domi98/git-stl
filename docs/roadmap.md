# Roadmap

Last updated: December 5, 2026

## Where things are

Tessera can take an STL upload, clean it, store it as a commit, show the project's history, and render any version in 3D. Part of the codebase has also gone through a structural cleanup:

- **Backend:** TypeScript, feature folders, zod validation, a consistent response envelope, integration tests against Postgres (91% coverage), and hardening (rate limits, security headers, non-root image). The database keeps each user to their own data with row level security, the server runs on two least-privilege logins, and per-user spending caps guard uploads and mesh cleaning.
- **Tooling:** ESLint, Prettier, ruff, and CI on every push and pull request, split into separate jobs (secrets scan, lint, typecheck, unit tests with an 80% coverage gate, geometry).
- **Docs:** README, architecture, and this roadmap.

What isn't there yet:

- **Visual diff:** not started. It will use the MeshGit algorithm.
- **Branching and merging:** none yet.
- **Frontend:** still plain JSX, with all state in `App.jsx` and the old palette. A few Vitest tests.
- **CLI:** a `login`/`whoami` skeleton only.
- **Geometry service:** one `main.py`, with a pytest suite for mesh cleaning. Cleaning doesn't repair non-manifold edges yet (#56).

## Order of work

The order below puts the visual diff first, because it's the core of the product and branching and merging build on it. Weeks are targets, starting December 7, 2026. Numbers are GitHub issues.

| Week | Focus | Work |
|---|---|---|
| 1 | Finish the CI core | Compose smoke test (#35), build every package and image (#37), protect `main` (#36), Windows test command (#52), dependency audit (#46) |
| 1–2 | Open decisions | Diff output format (#43), repair or reject non-manifold edges (#56), versioned migrations (#40), CLI tests (#41) |
| 2 | Geometry contract | Reject bad count headers (#57), contract test (#38), cleaning property tests (#42), golden-file regression tests (#45) |
| 3 | Diff acceptance tests | Write the diff tests first (#43), split the geometry service into `api`, `cleaning` and `diff` modules |
| 4–5 | Visual diff backend | MeshGit matching in the geometry service, `GET /api/diff`, results cached per commit pair |
| 5–7 | Frontend restructure and diff viewer | Feature folders, `.tsx`, Figma palette, tests at 80%, studio-look viewer with the diff overlay, Playwright smoke test (#48) |
| 7 | Known debt | Streamed uploads with the ownership check first, commit pagination, pinned base image, mesh provenance |
| 8–9 | Branching | Branch refs, compare-and-swap on the ref, migration tests (#39), branch graph screen |
| 10–11 | Merge | Three-way merge with auto-merge for non-overlapping edits, diff and merge property tests (#44) |
| 12–13 | Conflict resolution UI | Keep left, keep right, or manual selection in the viewport |
| Later | Not blocking V1 | Landing and sign-in screens, CLI in TypeScript, MeshFix fallback, CodeQL and Trivy (#47), docs-only CI skip (#49), mutation testing (#50), object storage, sharing |

## Where it's going

**Product (V1):** a browser app where a small team can version STL models, see exactly what changed between two versions in 3D, work on branches, and merge, with non-overlapping edits merged automatically and overlapping ones resolved by hand in the viewport.

**Engineering:**

- Every package is TypeScript (or typed Python) with the same shape: feature folders, a clear layering, and tests at 80% or better.
- A fresh clone builds and runs with `AUTH_MODE=dev`.
- Screens are designed in Figma before they're built, and implemented from shared design tokens.
- Meshes live in object storage, not a Docker volume, and large uploads stream instead of buffering in memory.

Performance targets from the [PRD](prd.md): diff in under 5 s, conflict detection accuracy above 90%, mesh repair success above 95%.

## Phases

### 1. Foundation (done)

- [x] Clean public history, docs moved into `docs/`, env template
- [x] Shared TypeScript config, ESLint, Prettier, ruff
- [x] CI: lint, typecheck, backend tests with Postgres, ruff
- [x] Backend in TypeScript with routes → service → repository per feature
- [x] Pluggable auth (`AUTH_MODE`) and an after-commit hook for GitHub mirroring
- [x] Docker image built from the lockfile, running as non-root

### 2. Design in Figma (done)

The current screens were built from a rough static mockup. Before restructuring the frontend, design the screens properly so the rebuild has a target.

- [x] Figma file with design tokens (warm beige surfaces, dark olive nav, forest green accent)
- [x] Frames: Dashboard, 3D viewer, visual diff, branch graph, merge / conflict, conflict resolution, merge result, commit history
- [x] Viewport colors defined separately from site tokens: added green, removed red, unchanged gray
- [x] `docs/design/README.md` with the Figma link and the frame list
- [x] Landing page and sign-in flow: sign in, create account, reset password, and check your email
- [x] Studio look for every 3D view: a dark stage with a warm key light and glass panels over the model
- [x] Landing hero with a before/after slider, a side-by-side diff section, a display serif, and faint watercolor washes

### 3. Frontend restructure (next)

- [x] Shared typed API client (envelope-aware, auth header, consistent errors)
- [x] Frontend Docker image built from the lockfile, like the backend's
- [ ] Feature folders (`projects`, `commits`, `viewer`, `dashboard`) with hooks that own data fetching
- [ ] Convert to `.tsx`, with `tsc --noEmit` in CI
- [ ] Split `index.css` into tokens, base styles, and per-feature styles, and switch to the Figma palette
- [x] Auth seam like the backend's, so a fresh clone builds with a dev login
- [ ] Build the landing page and sign-in screens from Figma, and the viewer in the studio look
- [ ] Vitest + React Testing Library, at 80% or better
- [x] Frontend build in CI, once the dev login lets it build without the private auth files
- [ ] One Playwright smoke test of the main flow: sign in with the dev login, upload an STL, open it, switch versions

### 4. CLI and geometry service

- [ ] CLI in TypeScript with `commit`, `log`, and `diff` commands against the API
- [x] pytest suite for mesh cleaning, run in CI
- [ ] Geometry service split into modules (`api`, `cleaning`, `diff`)
- [ ] STL fixtures with known edits (a moved region, a hole filled, a face deleted, a bad STL), checked into the geometry tests. They are the regression suite for cleaning and for the MeshGit diff
- [ ] A versioned contract between the backend and the geometry service: an OpenAPI schema from FastAPI, TypeScript types generated from it for the backend's geometry client, and a contract test in CI
- [ ] Stronger mesh repair: when trimesh's cleanup still leaves a mesh that isn't watertight, fall back to MeshFix (`pymeshfix`) to fix non-manifold edges, self-intersections, and holes. Measure the success rate on real STLs against the 95% target

### 5. Product features

These follow the PRD's MVP order.

- [x] Upload, render, and mesh cleaning
- [x] Commit history (linear)
- [ ] **Visual diff:** `GET /api/diff?before&after`, using the **MeshGit algorithm** (Denning & Pellacini, SIGGRAPH 2013) in the geometry service: an iterative greedy match that minimises the mesh edit distance (unmatched, geometric, and adjacency costs), with a KD-tree only to find candidate matches. Results cached per commit pair, colors applied per face in the viewer. Design notes: [large-files-and-diffing.md](large-files-and-diffing.md)
- [ ] **Branching:** branch refs per project that point at a commit (a branch is a ref, not a column on the commit), so a commit's parent is no longer always the latest commit. This drops the one-child-per-parent unique index (`commits_parent_unique`); concurrent commits to the same branch are then guarded by a compare-and-swap on the branch ref instead
- [ ] **Merge:** MeshGit's three-way merge. Diff each branch against the common ancestor, split each diff into edit operations, auto-merge the operations that don't touch the same ancestor elements, and flag the ones that do as conflicts
- [ ] **Conflict resolution UI:** keep left, keep right, or manual selection in the viewport

## Known debt

To be picked up alongside the phases above:

- Uploads up to 500 MB are buffered in memory, and project ownership is checked only after the file is parsed. Stream to disk or object storage, and check ownership first.
- `GET /api/commits` has no pagination.
- Mesh storage is a Docker volume. Move it to S3-compatible storage (see the design notes).
- GitHub mirroring fails silently for meshes over GitHub's blob limit (about 100 MB). Check the size first and tell the user when a mesh is skipped.
- The Docker base image isn't pinned by digest.
- Meshes don't record how they were produced. Store a SHA-256 of the uploaded and cleaned files, the geometry service version, and the cleaning settings with each mesh, so a later change to cleaning or diff can be told apart from a change to the model, and identical uploads can share storage.
