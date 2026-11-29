import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getCurrentUser } from '../api/endpoints'
import { describeError, isAbortError } from '../api/errors'
import type { AuthUser } from '../api/types'
import { useApiClient } from '../api/use-api-client'
import { AuthContext, type AuthState } from './auth-context'
import type { AuthModule } from './auth-module'

// The stand-in for the private GitHub login, for AUTH_MODE=dev. The backend signs
// every request in as one local user, so there is no token: "signing in" just
// reads that user back. Logging out only hides the app until you continue again.

interface DevSignIn {
  signIn: () => void
  error: string | null
}

const DevSignInContext = createContext<DevSignIn>({ signIn: () => {}, error: null })

export function DevAuthProvider({ children }: { children: ReactNode }) {
  const api = useApiClient(null)
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined)
  const [attempt, setAttempt] = useState(1) // 0 = signed out
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (attempt === 0) return
    const controller = new AbortController()
    getCurrentUser(api, controller.signal)
      .then((u) => {
        if (controller.signal.aborted) return
        setUser(u)
        setError(null)
      })
      .catch((err: unknown) => {
        if (isAbortError(err) || controller.signal.aborted) return
        setUser(null)
        setError(describeError(err, 'Dev sign-in failed'))
      })
    return () => controller.abort()
  }, [api, attempt])

  const auth = useMemo<AuthState>(
    () => ({
      user,
      token: null,
      logout: () => {
        setAttempt(0)
        setUser(null)
        setError(null)
      },
    }),
    [user],
  )

  const devSignIn = useMemo<DevSignIn>(
    () => ({
      error,
      signIn: () => {
        setUser(undefined)
        setAttempt((a) => a + 1)
      },
    }),
    [error],
  )

  return (
    <AuthContext.Provider value={auth}>
      <DevSignInContext.Provider value={devSignIn}>{children}</DevSignInContext.Provider>
    </AuthContext.Provider>
  )
}

export const devAuthModule: AuthModule = { AuthProvider: DevAuthProvider, LoginScreen: DevLogin }

export function DevLogin() {
  const { signIn, error } = useContext(DevSignInContext)
  return (
    <div className="login-screen">
      <div className="login-card">
        <div className="login-logo">
          <span className="logo-mark" style={{ width: 28, height: 28, borderRadius: 8 }} />
          Tessera
        </div>
        <p className="login-tagline">Local development login (AUTH_MODE=dev)</p>
        {error && (
          <p className="login-error" role="alert">
            {error}. Start the backend with AUTH_MODE=dev.
          </p>
        )}
        <button type="button" className="github-btn" onClick={signIn}>
          Continue as the dev user
        </button>
      </div>
    </div>
  )
}
