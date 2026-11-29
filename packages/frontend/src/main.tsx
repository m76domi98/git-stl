import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/base.css'
import './styles/login.css'
import App from './App.jsx'
import { AuthGate } from './lib/auth/AuthGate'
import { loadAuthModule, type ModuleLoaders } from './lib/auth/auth-module'
import { parseAuthMode } from './lib/auth/auth-mode'

const root = createRoot(document.getElementById('root')!)
const mode = parseAuthMode(import.meta.env.VITE_AUTH_MODE)

// The private GitHub module, if this checkout has it. vite.config.js sets
// VITE_AUTH_MODE, so a dev build drops this branch and never bundles it.
const privateAuth: ModuleLoaders =
  import.meta.env.VITE_AUTH_MODE === 'github'
    ? import.meta.glob('./features/auth/index.{js,jsx,ts,tsx}')
    : {}

loadAuthModule(mode, privateAuth)
  .then(({ AuthProvider, LoginScreen }) =>
    root.render(
      <StrictMode>
        <AuthProvider>
          <AuthGate loginScreen={LoginScreen}>
            <App />
          </AuthGate>
        </AuthProvider>
      </StrictMode>,
    ),
  )
  .catch((err: unknown) =>
    root.render(
      <p className="project-empty" role="alert" style={{ padding: 24 }}>
        {err instanceof Error ? err.message : 'Sign-in failed to load.'}
      </p>,
    ),
  )
