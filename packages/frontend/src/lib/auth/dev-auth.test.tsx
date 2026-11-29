// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from './auth-context'
import { DevAuthProvider, DevLogin } from './dev-auth'

const devUser = { userId: 'u1', githubUsername: 'dev' }

function stubFetch(...replies: Array<{ status: number; body: unknown } | Error>) {
  const fetchFn = vi.fn<typeof fetch>()
  for (const reply of replies) {
    if (reply instanceof Error) fetchFn.mockRejectedValueOnce(reply)
    else fetchFn.mockResolvedValueOnce(new Response(JSON.stringify(reply.body), reply))
  }
  vi.stubGlobal('fetch', fetchFn)
  return fetchFn
}

const signedIn = { status: 200, body: { success: true, data: devUser } }

function Probe() {
  const { user, token, logout } = useAuth()
  const label = user === undefined ? 'loading' : user === null ? 'signed out' : user.githubUsername
  return (
    <>
      <p>user: {label}</p>
      <p>token: {String(token)}</p>
      <button onClick={() => void logout()}>Log out</button>
    </>
  )
}

function renderDev() {
  return render(
    <DevAuthProvider>
      <Probe />
      <DevLogin />
    </DevAuthProvider>,
  )
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('DevAuthProvider', () => {
  it('starts loading, then signs in as the dev user without a token', async () => {
    const fetchFn = stubFetch(signedIn)
    renderDev()

    expect(screen.getByText('user: loading')).toBeTruthy()
    expect(await screen.findByText('user: dev')).toBeTruthy()
    expect(screen.getByText('token: null')).toBeTruthy()
    const [url, init] = fetchFn.mock.calls[0] ?? []
    expect(url).toBe('/api/auth/me')
    expect(new Headers(init?.headers).has('Authorization')).toBe(false)
  })

  it('signs out on logout and back in from the dev login screen', async () => {
    const fetchFn = stubFetch(signedIn, signedIn)
    renderDev()
    await screen.findByText('user: dev')

    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))
    expect(screen.getByText('user: signed out')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Continue as the dev user' }))
    expect(await screen.findByText('user: dev')).toBeTruthy()
    expect(fetchFn).toHaveBeenCalledTimes(2)
  })

  it('explains how to fix it when the backend refuses the dev login', async () => {
    stubFetch({ status: 401, body: { success: false, error: 'Missing token' } })
    renderDev()

    expect(await screen.findByText('user: signed out')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toMatch(/Missing token.*AUTH_MODE=dev/)
  })

  it('reports a network failure', async () => {
    stubFetch(new TypeError('Failed to fetch'))
    renderDev()

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toMatch(/Network error/)
  })

  it('ignores a reply that arrives after unmount', async () => {
    let reply: (res: Response) => void = () => {}
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(() => new Promise((resolve) => (reply = resolve))),
    )
    const { unmount } = renderDev()
    unmount()

    await act(async () => reply(new Response(JSON.stringify(signedIn.body), { status: 200 })))
    expect(screen.queryByText(/user:/)).toBeNull()
  })
})
