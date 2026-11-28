import { ApiError, isAbortError } from './errors'

export type QueryValue = string | number | boolean | undefined
export type Query = Readonly<Record<string, QueryValue>>

export interface RequestOptions {
  query?: Query
  signal?: AbortSignal
}

export interface ApiClientOptions {
  getToken: () => string | null
  fetch?: typeof fetch
  baseUrl?: string
}

export interface ApiClient {
  get<T>(path: string, options?: RequestOptions): Promise<T>
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>
  postForm<T>(path: string, form: FormData, options?: RequestOptions): Promise<T>
  getBlob(path: string, options?: RequestOptions): Promise<Blob>
}

const API_PREFIX = '/api/'

export function createApiClient({
  getToken,
  fetch: fetchFn = (...args) => globalThis.fetch(...args),
  baseUrl = '',
}: ApiClientOptions): ApiClient {
  async function send(path: string, init: RequestInit, options: RequestOptions = {}) {
    const url = baseUrl + withQuery(assertApiPath(path), options.query)
    const headers = new Headers(init.headers)
    const token = getToken()
    if (token) headers.set('Authorization', `Bearer ${token}`)

    let res: Response
    try {
      res = await fetchFn(url, { ...init, headers, signal: options.signal })
    } catch (err) {
      if (isAbortError(err)) throw err
      throw new ApiError(0, 'Network error')
    }
    if (!res.ok) throw await errorFrom(res)
    return res
  }

  async function json<T>(path: string, init: RequestInit, options?: RequestOptions) {
    return unwrap<T>(await send(path, init, options))
  }

  return {
    get: (path, options) => json(path, { method: 'GET' }, options),
    post: (path, body, options) =>
      json(
        path,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: body === undefined ? undefined : JSON.stringify(body),
        },
        options,
      ),
    // The browser sets the multipart boundary, so no Content-Type here.
    postForm: (path, form, options) => json(path, { method: 'POST', body: form }, options),
    getBlob: async (path, options) => (await send(path, { method: 'GET' }, options)).blob(),
  }
}

// Absolute or protocol-relative URLs would send the bearer token to another origin.
// Dot segments, backslashes, and ? or # would let an unencoded id reach another
// endpoint; query values go through options.query instead.
const UNSAFE_PATH = /(^|\/)\.\.?(\/|$)|[\\?#]/

function assertApiPath(path: string): string {
  if (!path.startsWith(API_PREFIX)) throw new Error('API paths must start with /api/')
  if (UNSAFE_PATH.test(path)) throw new Error('API path is not allowed')
  return path
}

function withQuery(path: string, query: Query = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.append(key, String(value))
  }
  const search = params.toString()
  return search ? `${path}?${search}` : path
}

async function readJson(res: Response): Promise<unknown> {
  try {
    return await res.json()
  } catch (err) {
    if (isAbortError(err)) throw err
    return undefined
  }
}

async function errorFrom(res: Response): Promise<ApiError> {
  const body = await readJson(res)
  if (isFailure(body)) return new ApiError(res.status, body.error, body.details)
  return new ApiError(res.status, 'Request failed')
}

async function unwrap<T>(res: Response): Promise<T> {
  const body = await readJson(res)
  if (isRecord(body) && body.success === true && 'data' in body) return body.data as T
  if (isFailure(body)) throw new ApiError(res.status, body.error, body.details)
  throw new ApiError(res.status, 'Unexpected response')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isFailure(value: unknown): value is { error: string; details?: unknown } {
  return isRecord(value) && value.success === false && typeof value.error === 'string'
}
