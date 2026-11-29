// Response shapes from the backend, as JSON carries them (dates are ISO strings).
// Mirrors packages/backend/src/features/{projects,commits}/*.types.ts.

export interface AuthUser {
  userId: string
  githubUsername: string
}

export interface Project {
  id: string
  owner_id: string
  name: string
  description: string | null
  github_repo_owner: string | null
  github_repo_name: string | null
  created_at: string
}

export interface ProjectSummary extends Project {
  commit_count: number
}

export interface CreateProjectInput {
  name: string
  description?: string | null
}

export interface CommitSummary {
  id: string
  parent_id: string | null
  message: string
  created_at: string
  vertex_count: number | null
  face_count: number | null
  file_size: number | null
  author: string
}

export interface CreatedCommit {
  id: string
  project_id: string
  parent_id: string | null
  mesh_id: string
  author_id: string
  message: string
  created_at: string
  vertex_count: number
  face_count: number
  file_size: number
}

export interface CreateCommitInput {
  projectId: string
  file: Blob
  fileName: string
  message: string
}

export interface GitHubLink {
  github_repo_owner: string
  github_repo_name: string
  github_url: string
}
