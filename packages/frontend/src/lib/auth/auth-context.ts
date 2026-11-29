import { createContext, useContext } from 'react'
import type { AuthUser } from '../api/types'

// What every auth module (the dev stub or the private GitHub one) provides.
// user is undefined while the session is still loading and null when signed out.
export interface AuthState {
  user: AuthUser | null | undefined
  token: string | null
  logout: () => void | Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const state = useContext(AuthContext)
  if (!state) throw new Error('useAuth must be used inside an auth provider')
  return state
}
