import type { ApiClient } from './client'
import type {
  AuthUser,
  CommitSummary,
  CreateCommitInput,
  CreateProjectInput,
  CreatedCommit,
  GitHubLink,
  Project,
  ProjectSummary,
} from './types'

// Ids go into the path encoded, so a bad id can't change which endpoint is called.
const seg = (id: string): string => encodeURIComponent(id)

export function getCurrentUser(api: ApiClient, signal?: AbortSignal): Promise<AuthUser> {
  return api.get('/api/auth/me', { signal })
}

export function listProjects(api: ApiClient, signal?: AbortSignal): Promise<ProjectSummary[]> {
  return api.get('/api/projects', { signal })
}

export function createProject(api: ApiClient, input: CreateProjectInput): Promise<Project> {
  return api.post('/api/projects', input)
}

export function connectGitHub(
  api: ApiClient,
  projectId: string,
  { isPrivate }: { isPrivate: boolean },
): Promise<GitHubLink> {
  return api.post(`/api/projects/${seg(projectId)}/github`, { is_private: isPrivate })
}

export function listCommits(
  api: ApiClient,
  projectId: string,
  signal?: AbortSignal,
): Promise<CommitSummary[]> {
  return api.get('/api/commits', { query: { project_id: projectId }, signal })
}

export function createCommit(
  api: ApiClient,
  { projectId, file, fileName, message }: CreateCommitInput,
): Promise<CreatedCommit> {
  const form = new FormData()
  form.append('file', file, fileName)
  form.append('project_id', projectId)
  form.append('message', message)
  return api.postForm('/api/commits', form)
}

export function downloadCommitFile(
  api: ApiClient,
  commitId: string,
  signal?: AbortSignal,
): Promise<Blob> {
  return api.getBlob(`/api/commits/${seg(commitId)}/file`, { signal })
}
