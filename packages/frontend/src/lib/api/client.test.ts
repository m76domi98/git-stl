import { describe, expect, it, vi } from 'vitest'
import { createApiClient } from './client'
import { ApiError } from './errors'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function setup(response: Response | Error, token: string | null = 'tok') {
  const fetchFn = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) throw response
    return response
  })
  const api = createApiClient({ getToken: () => token, fetch: fetchFn })
  const lastCall = () => {
    const [url, init] = fetchFn.mock.calls.at(-1) ?? []
    return { url: String(url), init: init ?? {}, headers: new Headers(init?.headers) }
  }
  return { api, fetchFn, lastCall }
}

async function caught(promise: Promise<unknown>): Promise<ApiError> {
  const err = await promise.then(
    () => undefined,
    (e: unknown) => e,
  )
  expect(err).toBeInstanceOf(ApiError)
  return err as ApiError
}

describe('get', () => {
  it('unwraps the data from a success envelope', async () => {
    const { api } = setup(jsonResponse(200, { success: true, data: [{ id: 'p1' }] }))
    await expect(api.get('/api/projects')).resolves.toEqual([{ id: 'p1' }])
  })

  it('sends the bearer token', async () => {
    const { api, lastCall } = setup(jsonResponse(200, { success: true, data: null }))
    await api.get('/api/projects')
    expect(lastCall().headers.get('Authorization')).toBe('Bearer tok')
  })

  it('leaves the auth header off when signed out', async () => {
    const { api, lastCall } = setup(jsonResponse(200, { success: true, data: null }), null)
    await api.get('/api/health')
    expect(lastCall().headers.has('Authorization')).toBe(false)
  })

  it('encodes query values and skips undefined ones', async () => {
    const { api, lastCall } = setup(jsonResponse(200, { success: true, data: [] }))
    await api.get('/api/commits', { query: { project_id: 'a&b=c', page: 2, skip: undefined } })
    expect(lastCall().url).toBe('/api/commits?project_id=a%26b%3Dc&page=2')
  })

  it('passes an abort signal through', async () => {
    const { api, lastCall } = setup(jsonResponse(200, { success: true, data: null }))
    const controller = new AbortController()
    await api.get('/api/projects', { signal: controller.signal })
    expect(lastCall().init.signal).toBe(controller.signal)
  })
})

describe('post', () => {
  it('sends a JSON body', async () => {
    const { api, lastCall } = setup(jsonResponse(201, { success: true, data: { id: 'p1' } }))
    await expect(api.post('/api/projects', { name: 'Gear' })).resolves.toEqual({ id: 'p1' })
    const { init, headers } = lastCall()
    expect(init.method).toBe('POST')
    expect(headers.get('Content-Type')).toBe('application/json')
    expect(init.body).toBe('{"name":"Gear"}')
  })

  it('sends form data without forcing a content type', async () => {
    const { api, lastCall } = setup(jsonResponse(201, { success: true, data: { id: 'c1' } }))
    const form = new FormData()
    form.append('message', 'first')
    await api.postForm('/api/commits', form)
    const { init, headers } = lastCall()
    expect(init.body).toBe(form)
    expect(headers.has('Content-Type')).toBe(false)
  })
})

describe('getBlob', () => {
  it('returns the raw body', async () => {
    const { api } = setup(new Response(new Uint8Array([1, 2, 3]), { status: 200 }))
    const blob = await api.getBlob('/api/commits/c1/file')
    expect(new Uint8Array(await blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('reads the error envelope when the download fails', async () => {
    const { api } = setup(jsonResponse(404, { success: false, error: 'Commit not found' }))
    const err = await caught(api.getBlob('/api/commits/c1/file'))
    expect(err).toMatchObject({ status: 404, message: 'Commit not found' })
  })
})

describe('errors', () => {
  it('turns an error envelope into an ApiError with details', async () => {
    const { api } = setup(
      jsonResponse(422, { success: false, error: 'Mesh cleaning failed', details: 'no faces' }),
    )
    const err = await caught(api.get('/api/commits'))
    expect(err).toMatchObject({ status: 422, message: 'Mesh cleaning failed', details: 'no faces' })
  })

  it('uses a generic message when the error body is not JSON', async () => {
    const { api } = setup(new Response('<html>Bad gateway</html>', { status: 502 }))
    const err = await caught(api.get('/api/projects'))
    expect(err).toMatchObject({ status: 502, message: 'Request failed' })
  })

  it('rejects a 2xx response that is not an envelope', async () => {
    const { api } = setup(jsonResponse(200, { id: 'p1' }))
    const err = await caught(api.get('/api/projects'))
    expect(err).toMatchObject({ status: 200, message: 'Unexpected response' })
  })

  it('reports a network failure as status 0', async () => {
    const { api } = setup(new TypeError('Failed to fetch'))
    const err = await caught(api.get('/api/projects'))
    expect(err).toMatchObject({ status: 0, message: 'Network error' })
  })

  it('rethrows an abort untouched so callers can ignore it', async () => {
    const abort = new DOMException('Aborted', 'AbortError')
    const { api } = setup(abort)
    await expect(api.get('/api/projects')).rejects.toBe(abort)
  })

  it('rethrows an abort that happens while reading the body', async () => {
    const abort = new DOMException('Aborted', 'AbortError')
    const res = jsonResponse(200, {})
    vi.spyOn(res, 'json').mockRejectedValue(abort)
    const { api } = setup(res)
    await expect(api.get('/api/projects')).rejects.toBe(abort)
  })
})

describe('paths', () => {
  it.each(['https://evil.example/api', '//evil.example/api', 'api/projects'])(
    'refuses %s so the token never leaves the app origin',
    async (path) => {
      const { api, fetchFn } = setup(jsonResponse(200, { success: true, data: null }))
      await expect(api.get(path)).rejects.toThrow('API paths must start with /api/')
      expect(fetchFn).not.toHaveBeenCalled()
    },
  )

  it.each(['/api/projects/../auth/me', '/api/projects/a\\b', '/api/projects/x?y=1', '/api/p#x'])(
    'refuses %s so an unencoded id cannot reach another endpoint',
    async (path) => {
      const { api, fetchFn } = setup(jsonResponse(200, { success: true, data: null }))
      await expect(api.get(path)).rejects.toThrow('API path is not allowed')
      expect(fetchFn).not.toHaveBeenCalled()
    },
  )

  it('prefixes a base URL', async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => jsonResponse(200, { success: true, data: 1 }))
    const api = createApiClient({ getToken: () => null, fetch: fetchFn, baseUrl: 'http://x:3001' })
    await api.get('/api/health')
    expect(String(fetchFn.mock.calls[0]?.[0])).toBe('http://x:3001/api/health')
  })
})
