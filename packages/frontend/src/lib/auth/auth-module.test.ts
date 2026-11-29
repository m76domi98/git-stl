import { describe, expect, it, vi } from 'vitest'
import { loadAuthModule } from './auth-module'
import { parseAuthMode } from './auth-mode'
import { devAuthModule } from './dev-auth'

const Provider = () => null
const Login = () => null

describe('parseAuthMode', () => {
  it('defaults to github, like the backend', () => {
    expect(parseAuthMode(undefined)).toBe('github')
    expect(parseAuthMode('')).toBe('github')
  })

  it('accepts dev and github', () => {
    expect(parseAuthMode('dev')).toBe('dev')
    expect(parseAuthMode('github')).toBe('github')
  })

  it('rejects anything else', () => {
    expect(() => parseAuthMode('none')).toThrow(/AUTH_MODE must be dev or github/)
  })
})

describe('loadAuthModule', () => {
  it('uses the dev module without touching the private one', async () => {
    const load = vi.fn()
    await expect(loadAuthModule('dev', { '/src/features/auth/index.jsx': load })).resolves.toBe(
      devAuthModule,
    )
    expect(load).not.toHaveBeenCalled()
  })

  it('loads the private module in github mode', async () => {
    const mod = { AuthProvider: Provider, LoginScreen: Login }
    const loaded = await loadAuthModule('github', {
      '/src/features/auth/index.jsx': async () => mod,
    })
    expect(loaded).toEqual(mod)
  })

  it('explains how to run without the private module', async () => {
    await expect(loadAuthModule('github', {})).rejects.toThrow(/AUTH_MODE=dev/)
  })

  it('refuses more than one private entry file', async () => {
    const mod = async () => ({ AuthProvider: Provider, LoginScreen: Login })
    await expect(
      loadAuthModule('github', { '/a/index.js': mod, '/a/index.tsx': mod }),
    ).rejects.toThrow(/one entry/)
  })

  it('refuses a private module without the expected exports', async () => {
    await expect(
      loadAuthModule('github', { '/src/features/auth/index.jsx': async () => ({ Login }) }),
    ).rejects.toThrow(/AuthProvider and LoginScreen/)
  })
})
