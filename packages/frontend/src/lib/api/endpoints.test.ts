import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './client'
import {
  connectGitHub,
  createCommit,
  createProject,
  downloadCommitFile,
  getCurrentUser,
  listCommits,
  listProjects,
} from './endpoints'

function setup(status: number, body: unknown) {
  const fetchFn = vi.fn<typeof fetch>(async () =>
    body instanceof Blob
      ? new Response(body, { status })
      : new Response(JSON.stringify(body), { status }),
  )
  const api = createApiClient({ getToken: () => 'tok', fetch: fetchFn })
  const call = () => {
    const [url, init] = fetchFn.mock.calls[0] ?? []
    return { url: String(url), init: init ?? {} }
  }
  return { api, call }
}

const ok = (data: unknown) => ({ success: true, data })

describe('auth', () => {
  it('reads the signed-in user', async () => {
    const user = { userId: 'u1', githubUsername: 'ada' }
    const { api, call } = setup(200, ok(user))
    const controller = new AbortController()
    await expect(getCurrentUser(api, controller.signal)).resolves.toEqual(user)
    expect(call().url).toBe('/api/auth/me')
    expect(call().init.signal).toBe(controller.signal)
  })
})

describe('projects', () => {
  it('lists projects', async () => {
    const { api, call } = setup(200, ok([{ id: 'p1', commit_count: 2 }]))
    await expect(listProjects(api)).resolves.toEqual([{ id: 'p1', commit_count: 2 }])
    expect(call().url).toBe('/api/projects')
  })

  it('creates a project from a JSON body', async () => {
    const { api, call } = setup(201, ok({ id: 'p1', name: 'Gear' }))
    await expect(createProject(api, { name: 'Gear' })).resolves.toMatchObject({ id: 'p1' })
    expect(call().init.method).toBe('POST')
    expect(call().init.body).toBe('{"name":"Gear"}')
  })

  it('connects a project to GitHub with an encoded id', async () => {
    const link = { github_repo_owner: 'me', github_repo_name: 'gear', github_url: 'u' }
    const { api, call } = setup(201, ok(link))
    await expect(connectGitHub(api, 'a/b', { isPrivate: true })).resolves.toEqual(link)
    expect(call().url).toBe('/api/projects/a%2Fb/github')
    expect(call().init.body).toBe('{"is_private":true}')
  })
})

describe('commits', () => {
  it('lists commits for a project through the query string', async () => {
    const { api, call } = setup(200, ok([]))
    await listCommits(api, 'p&1')
    expect(call().url).toBe('/api/commits?project_id=p%261')
  })

  it('uploads a commit as form data', async () => {
    const { api, call } = setup(201, ok({ id: 'c1' }))
    const file = new Blob(['solid x'])
    await createCommit(api, { projectId: 'p1', file, fileName: 'gear.stl', message: 'first' })
    const form = call().init.body as FormData
    expect(form.get('project_id')).toBe('p1')
    expect(form.get('message')).toBe('first')
    expect((form.get('file') as File).name).toBe('gear.stl')
  })

  it('downloads a commit file as a blob', async () => {
    const { api, call } = setup(200, new Blob([new Uint8Array([7])]))
    const blob = await downloadCommitFile(api, 'c 1')
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([7]))
    expect(call().url).toBe('/api/commits/c%201/file')
  })

  it('passes the abort signal through', async () => {
    const { api, call } = setup(200, ok([]))
    const controller = new AbortController()
    await listCommits(api, 'p1', controller.signal)
    expect(call().init.signal).toBe(controller.signal)
  })
})
