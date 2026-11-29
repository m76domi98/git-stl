import type { ComponentType, ReactNode } from 'react'
import { useAuth } from './auth-context'

interface AuthGateProps {
  loginScreen: ComponentType
  children: ReactNode
}

// Shows nothing while the session loads, the login screen when signed out, and
// the app once a user is signed in.
export function AuthGate({ loginScreen: LoginScreen, children }: AuthGateProps) {
  const { user } = useAuth()
  if (user === undefined) return null
  if (user === null) return <LoginScreen />
  return <>{children}</>
}
