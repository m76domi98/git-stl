# Large File Storage & Diffing — Design Notes

Status: **not implemented**. This is the plan for two related gaps in the current system:
1. Large STL files break the GitHub mirror silently.
2. Geometry diffing (`/diff`) is a 501 stub.

Written for whoever picks these up next.

---

## 1. Large file storage

### Current state
- Uploads are accepted up to 500MB (`multer`, `packages/backend/src/features/commits/commits.routes.ts`), with a limit of 10 uploads per minute per user.
- Cleaned STL bytes are written to a **Docker volume** (`packages/backend/src/shared/storage.ts`), keyed by `<project_id>/<mesh_id>.stl`. Ids must be canonical UUIDs, and files are write-once.
- Postgres never stores geometry — the `meshes` table is `(id, file_size, vertex_count, face_count, created_at)`. Storage backend can change without touching the schema.
- If a project is linked to GitHub, each commit is also mirrored to that repo through the after-commit hook (`commit-events.ts`), via `octokit.git.createBlob()` — the raw bytes, base64-encoded, committed directly into the repo's git history.

### The actual problem
`createBlob()` has no size guard. GitHub's Git Data API blob limit is ~100MB. The mirror runs as an after-commit listener, after the response has been sent, and the event bus only logs listener failures:

```ts
.catch((err: unknown) => log('[commit-events] listener failed', err))
```

A large mesh commits fine into Tessera's own storage, then fails to mirror to GitHub — **silently**, logged server-side only. The user gets no signal their GitHub copy is out of sync.

### Target design

**Storage backend**: replace the Docker volume with S3-compatible object storage.
- Add an S3 implementation of the existing `MeshStorage` interface (`store`, `read`, `remove`). The commits service already depends on the interface, not on the volume.
- `store(projectId, meshId, data)` → `s3.putObject({ Bucket, Key: '<project_id>/<mesh_id>.stl', Body })`
- `read(projectId, meshId)` → stream from S3, or better: issue a pre-signed URL and let the client fetch directly, bypassing the Node process for large transfers.
- No schema change — `mesh_id` is already the pointer; it just resolves to an S3 key instead of a volume path.
- Multer should move off `memoryStorage()` (full 500MB buffered in RAM per upload, flagged with a `NOTE:` comment in `commits.routes.ts`) once uploads route to S3 — stream-to-S3 instead of buffer-then-forward. Check project ownership before accepting the upload body.

**GitHub mirror**: stop pretending every commit can go to GitHub.
- Check size before calling `createBlob()`. Under the cap (leave headroom, e.g. 90MB): mirror as today.
- Over the cap: **skip and surface it**. The mirror runs after the response is sent, so record the outcome on the commit (e.g. a `github_sync` column: `synced`, `skipped_too_large`, `failed`) and show it in the history view instead of only logging it.
- If full-history-on-GitHub for large meshes actually becomes a requirement: implement real Git LFS — commit a pointer file (`oid` + `size`) via the same Git Data API calls, upload the real bytes to the repo's LFS storage via the LFS batch API. Don't build this speculatively; only do it if a real use case needs meshes >100MB to have GitHub history, not just a Tessera copy.

**Delta storage** (from the PRD, "planned," not started): storing a full STL per commit is wasteful once diffing exists — a commit that only moves a few vertices doesn't need a full duplicate copy. This depends on §2 being built first (you need vertex-level diffs before you can store just the delta). Not worth designing further until diff is real and its output shape is known.

---

## 2. Diffing

### Current state
`packages/geometry/src/main.py`:
```python
@app.post("/diff")
def diff_meshes(before_id: str, after_id: str):
    raise HTTPException(status_code=501, detail="Not implemented")
```
`packages/backend/src/features/diff/diff.routes.ts` is a matching stub that returns 501. Nothing calls it. An early prototype classified vertices by nearest neighbour. It predates the public history and won't be carried forward, because the diff has to use the MeshGit algorithm (below).

### Target design

**Endpoint contract**
- `GET /api/diff?before=<commit_id>&after=<commit_id>` (backend) — resolves both commits → `mesh_id`s → fetches both files → proxies to geometry service.
- `POST /diff` (geometry service) — takes both mesh files, returns the face matching and a per-face classification.

**Algorithm: MeshGit (required)**

The diff must implement the MeshGit algorithm from Denning & Pellacini, *MeshGit: Diffing and Merging Meshes for Polygonal Modeling* (SIGGRAPH 2013). Don't substitute a simpler per-vertex distance check. That approach can't tell a moved region from a deleted one plus an added one, and merge needs a real correspondence between the two meshes.

MeshGit treats a diff as a **mesh edit distance**: find the partial matching between the elements of the two meshes that minimises a cost. The cost has three parts:

- **Unmatched cost:** a constant for every vertex or face left unmatched. Unmatched elements in "before" are **removed**, and those in "after" are **added**.
- **Geometric cost:** for matched elements, the difference in position and normal, so a match between distant or differently oriented faces is expensive.
- **Adjacency cost:** for matched faces whose neighbours aren't matched to each other, so the matching respects the mesh's connectivity rather than only nearby positions.

Finding the exact minimum is intractable, so MeshGit approximates it with an **iterative greedy** search:

1. Seed candidates by spatial proximity. A KD-tree (`scipy.spatial.cKDTree`, already a dependency) over face centroids finds the nearby faces worth considering, so the search doesn't compare every pair.
2. Greedy step: repeatedly add the match that lowers the total cost the most.
3. Backtracking step: remove matches whose removal lowers the cost (typically ones that broke adjacency).
4. Repeat 2–3 until the cost stops improving.

Matched faces whose geometry changed are **modified** (moved or reshaped), which is distinct from added or removed.

STL-specific prep: STL is a triangle soup with no shared vertices, so the adjacency cost only works after vertices are welded. The cleaning step (`trimesh` `process()`) already merges vertices on upload. The diff should assert that, not redo it.

**Merge builds on the same matching.** MeshGit's merge diffs each branch against the common ancestor, splits each diff into independent edit operations (connected groups of changed elements), and applies the operations that don't overlap. Two operations conflict when they touch the same ancestor elements. This is what Phase 5's "detect overlapping regions" means, so the diff's output has to keep the matching, not only the colours.

**Performance** (target: <5s per PRD)
- The KD-tree candidate pruning in step 1 is what keeps the greedy search tractable. Measure the cost per iteration on real STLs before tuning anything else.
- Most real edits are local: faces that match exactly (same position and same neighbours) can be fixed up front, so the iterations only work on the changed region.
- Cache results keyed by `(before_id, after_id)` — diffs are deterministic and re-requested often (page refresh, multiple viewers).
- Move computation off the request/response cycle for large meshes — background job, frontend polls or gets pushed a "ready" event, rather than holding an HTTP request open.
- Response payload: a compact binary buffer (1 byte per face = status code) plus the matching, not a JSON array — the status buffer feeds straight into a Three.js `BufferAttribute`.

**Frontend**
- `Viewer.jsx` needs to accept diff data alongside mesh data and apply it as a per-face color attribute on the `BufferGeometry` — green = added, red = removed, gray = unchanged. Colors are hardcoded (viewport colors are intentionally not theme-driven), consistent with how mesh/edge colors already work.

### Open questions (not decided yet)
- How to show **modified** faces: a fourth viewport color, or the before/after slider only.
- Rigid moves. MeshGit doesn't align the two models first, so a model that was only rotated or moved shows up as mostly modified. An optional alignment step before matching (for example ICP) could fix that. It is not in V1.
- Whether decimation can still help on very large meshes. Decimating changes the topology that MeshGit matches on, so at most it could give a quick preview that the full diff then replaces.
- Job queue choice for async diff computation, if/when synchronous proves too slow in practice — don't add one speculatively, measure first.
- Whether large-mesh GitHub mirroring becomes real LFS or stays "skip and tell the user."
- Delta-based commit storage — blocked on diff shipping first.
