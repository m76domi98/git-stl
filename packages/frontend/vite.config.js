import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { parseAuthMode } from './src/lib/auth/auth-mode'

const repoRoot = fileURLToPath(new URL('../..', import.meta.url))
const privateAuthDir = fileURLToPath(new URL('./src/features/auth', import.meta.url))
const privateEntries = ['index.js', 'index.jsx', 'index.ts', 'index.tsx']

export default defineConfig(({ mode }) => {
  // One AUTH_MODE for the backend and the frontend: from the environment, else the
  // repo's .env. The prefix loads only AUTH_MODE, so no secret from .env is in reach.
  const authMode = parseAuthMode(loadEnv(mode, repoRoot, 'AUTH_MODE').AUTH_MODE)
  const hasPrivateAuth = privateEntries.some((f) => existsSync(`${privateAuthDir}/${f}`))
  if (authMode === 'github' && !hasPrivateAuth) {
    throw new Error(
      'AUTH_MODE=github needs the auth module in src/features/auth. Set AUTH_MODE=dev for local development.',
    )
  }

  return {
    plugins: [react()],
    define: { 'import.meta.env.VITE_AUTH_MODE': JSON.stringify(authMode) },
    server: {
      host: '0.0.0.0',
      port: 5173,
      proxy: {
        '/api': {
          target: process.env.API_PROXY_TARGET || 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },
  }
})
