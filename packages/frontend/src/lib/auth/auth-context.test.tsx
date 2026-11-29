// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext, useAuth, type AuthState } from './auth-context'

describe('useAuth', () => {
  it('returns the value from the nearest provider', () => {
    const value: AuthState = {
      user: { userId: 'u1', githubUsername: 'ada' },
      token: 'tok',
      logout: () => {},
    }
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    )

    const { result } = renderHook(() => useAuth(), { wrapper })

    expect(result.current).toBe(value)
  })

  it('throws when used outside an auth provider', () => {
    // React logs the render error; keep the test output clean.
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => renderHook(() => useAuth())).toThrow(/inside an auth provider/)
    logged.mockRestore()
  })
})
