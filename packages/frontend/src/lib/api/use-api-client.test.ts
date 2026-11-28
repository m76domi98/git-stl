// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useApiClient } from './use-api-client'

const fetchFn = vi.fn<typeof fetch>(
  async () => new Response(JSON.stringify({ success: true, data: [] }), { status: 200 }),
)

afterEach(() => {
  fetchFn.mockClear()
  vi.unstubAllGlobals()
})

describe('useApiClient', () => {
  it('keeps the same client while the token is unchanged', () => {
    const { result, rerender } = renderHook(({ token }) => useApiClient(token), {
      initialProps: { token: 'a' },
    })
    const first = result.current
    rerender({ token: 'a' })
    expect(result.current).toBe(first)
  })

  it('sends the current token after it changes', async () => {
    vi.stubGlobal('fetch', fetchFn)
    const { result, rerender } = renderHook(({ token }) => useApiClient(token), {
      initialProps: { token: 'a' as string | null },
    })
    rerender({ token: 'b' })
    await result.current.get('/api/projects')
    const headers = new Headers(fetchFn.mock.calls[0]?.[1]?.headers)
    expect(headers.get('Authorization')).toBe('Bearer b')
  })
})
