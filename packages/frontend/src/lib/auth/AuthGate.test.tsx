// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { AuthUser } from '../api/types'
import { AuthContext } from './auth-context'
import { AuthGate } from './AuthGate'

const Login = () => <p>login screen</p>

function renderGate(user: AuthUser | null | undefined) {
  return render(
    <AuthContext.Provider value={{ user, token: null, logout: () => {} }}>
      <AuthGate loginScreen={Login}>
        <p>the app</p>
      </AuthGate>
    </AuthContext.Provider>,
  )
}

afterEach(cleanup)

describe('AuthGate', () => {
  it('renders nothing while the session loads', () => {
    const { container } = renderGate(undefined)
    expect(container.textContent).toBe('')
  })

  it('shows the login screen when signed out', () => {
    renderGate(null)
    expect(screen.getByText('login screen')).toBeTruthy()
    expect(screen.queryByText('the app')).toBeNull()
  })

  it('shows the app when signed in', () => {
    renderGate({ userId: 'u1', githubUsername: 'ada' })
    expect(screen.getByText('the app')).toBeTruthy()
  })
})
