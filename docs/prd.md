# Product Requirements Document (PRD)

## Product Name

Tessera

Visual version control and collaborative merging for STL/mesh files.

---

# 1. Overview

Tessera enables users to track, compare, branch, and merge 3D models similarly to source control systems, but with geometry-aware operations instead of text diffs.

Users upload STL files, create commits, inspect visual differences, and manage parallel edits using an interactive 3D interface.

Primary value:

*   Understand what changed in a model
*   Collaborate safely
*   Visually identify geometry conflicts

---

# 2. Problem Statement

Traditional Git performs poorly for STL files because:

*   STL files are binary
*   Diffs are unreadable
*   Merge conflicts are impossible to interpret
*   Entire files must often be replaced

Current workflows rely on:

*   Naming conventions
*   Duplicate files
*   Manual communication

Result:
Slow collaboration and lost work.

---

# 3. Goals

### Primary Goals

*   Visual commit history
*   Geometry-aware diffing
*   Branching workflow
*   Interactive conflict identification and resolution (manual or assisted)

### Secondary Goals

*   Storage efficiency (via binary delta compression)
*   Team collaboration features
*   CAD tool interoperability (future consideration)

---

# 4. Non-Goals (V1)

*   Real-time multiplayer editing
*   CAD parametric editing
*   STEP/SolidWorks native editing
*   Automatic semantic understanding
*   Fully automated, robust 3D mesh merging for all conflict types (will be phased in post-MVP)

---

# 5. Target Users

### Student Teams

Robotics
Engineering design teams
Capstone projects

### Makers

3D printing hobbyists

### Professional Teams

Industrial design
Mechanical engineering

---

# 6. User Stories

### Upload Model

As a user,
I want to upload an STL,
so that I can track versions.

Acceptance:

*   STL loads successfully
*   Metadata stored
*   Mesh is automatically cleaned/repaired upon upload to ensure stability for subsequent operations.

---

### Create Commit

As a user,
I want to save a checkpoint,
so I can revert later.

Acceptance:

*   Commit appears in history
*   Preview generated

---

### View Changes

As a user,
I want to compare two versions,
so I understand modifications.

Acceptance:

*   Added geometry highlighted
*   Removed geometry highlighted
*   Unchanged geometry clearly visible

---

### Branch

As a user,
I want isolated experimentation,
without affecting main.

Acceptance:

*   Branch displayed in graph

---

### Merge (V1 - Manual/Assisted)

As a user,
I want to integrate edits from a branch,
and resolve any conflicts visually.

Acceptance:

*   Visual identification of overlapping geometry (conflicts)
*   Options to manually select 
left/right versions for conflicting regions.

---

# 7. Functional Requirements

## FR1 Upload

Input:
STL

Output:
Mesh object

Additional:
Automatic mesh cleaning and repair (e.g., fixing non-manifold edges, closing holes) to ensure robust geometry operations.

---

## FR2 Commit System

Store:

*   commit_id
*   parent_commit
*   mesh_reference
*   timestamp
*   preview

---

## FR3 Visual Diff

Algorithm: MeshGit (Denning & Pellacini, SIGGRAPH 2013), a mesh edit distance found by iterative greedy matching. See [large-files-and-diffing.md](large-files-and-diffing.md).

Modes:

*   Before
*   After
*   Overlay
*   Slider

Color Rules:
Green → Added
Red → Removed
Gray → Unchanged

---

## FR4 Branching

Actions:
Create branch
Switch branch
Merge branch (initiates conflict detection and resolution flow)

---

## FR5 Merge Engine (V1 - Conflict Identification & Manual Resolution)

Input:
Base
Left
Right

Output:
Merged mesh (after user resolution)

Rules:

*   Non-overlapping regions → auto merge (via 3D boolean union, with robust error handling)
*   Overlapping regions → identified as conflict zones for user resolution

---

## FR6 Conflict Resolution

Display:
Conflict region highlighted visually

Actions:

*   Keep left version for region
*   Keep right version for region
*   Manual selection of geometry within conflict region

---

# 8. Technical Architecture

| Layer | Choice |
| :--- | :--- |
| Frontend | React + Three.js (Vite) |
| Backend API | Node.js, Express, TypeScript, zod validation |
| Geometry | Python microservice (FastAPI + trimesh) for cleaning, diffing, and boolean operations |
| Database | PostgreSQL (metadata only) |
| Mesh storage | Docker volume today; S3-compatible object storage planned, with binary delta compression considered once diffing exists |

Geometry work never happens in the Node backend; it calls the geometry service over the internal network. See [architecture.md](architecture.md) for the full picture.

---

# 9. Data Model

Implemented:

*   **User**: id, github_id, github_username, avatar, email
*   **Project**: id, owner_id, name, description, optional linked GitHub repo
*   **Mesh**: id, file_size, vertex_count, face_count (bytes live in storage, keyed by project and mesh id, not in the database)
*   **Commit**: id, project_id, parent_id, mesh_id, author_id, message, created_at. History is a single linear chain per project, enforced by unique indexes.

Planned:

*   **Branch**: id, project_id, name, head_commit_id
*   **Delta / Diff**: cached diff result per (commit_before, commit_after)
*   **Conflict**: id, merge, region, resolution

---

# 10. APIs

All JSON responses use the envelope `{ success, data, error }`.

| Endpoint | Status |
| :--- | :--- |
| `POST /api/projects`, `GET /api/projects`, `GET /api/projects/:id` | Implemented |
| `POST /api/commits` (upload STL, cleaned on the way in) | Implemented |
| `GET /api/commits?project_id=` (history) | Implemented |
| `GET /api/commits/:id/file` (download a version) | Implemented |
| `GET /api/diff?before=&after=` | Not started |
| `POST /api/merge` (initiates a merge, may return conflicts) | Planned |
| Branch endpoints | Planned |

---

# 11. Success Metrics

Technical:

*   Diff generation < 5 sec
*   Conflict identification accuracy > 90%
*   Mesh cleaning/repair success rate > 95%

User:

*   Time to understand changes
*   Merge completion rate (for non-conflicting merges)
*   User satisfaction with conflict resolution UI

---

# 12. MVP Scope (Revised - 10-12 Weeks)

Given the complexity of robust 3D geometry operations, the MVP timeline has been revised to allow for more thorough development and testing of core features, particularly around conflict identification and manual resolution.

| Week | Planned Scope | Notes | Status |
| :--- | :--- | :--- | :--- |
| Week 1-2 | Upload + Render + Basic Mesh Cleaning | Focus on stable ingestion and display of STL files, including initial mesh integrity checks. | Done |
| Week 3-4 | Commit Graph + Version History | Implement core version tracking and display of commit history. | Done (linear history) |
| Week 5-6 | Visual Diffing | Develop robust visual comparison of two mesh versions, highlighting additions, removals, and unchanged areas. | Not started |
| Week 7-8 | Branching Support | Enable creation and switching between branches. | Not started |
| Week 9-10 | Conflict Identification & Basic Merge | Implement detection of overlapping geometry as conflicts. For non-overlapping changes, attempt auto-merge. For conflicts, mark for manual resolution. | Not started |
| Week 11-12 | Manual Conflict Resolution UI | Develop an interactive 3D interface for users to visually resolve identified conflicts (e.g., keep left/right, manual selection). | Not started |

Deliverable:
Working browser application with STL versioning, visual diffing, branching, and interactive manual conflict resolution for 3D models.

Progress and the engineering plan around these milestones are tracked in the [roadmap](roadmap.md).
