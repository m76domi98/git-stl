// No imports, so vite.config.js can use it too.
export type AuthMode = 'dev' | 'github'

// Unset means github, like the backend.
export function parseAuthMode(raw: string | undefined): AuthMode {
  if (!raw) return 'github'
  if (raw === 'dev' || raw === 'github') return raw
  throw new Error('AUTH_MODE must be dev or github')
}
