import type { ComponentType, ReactNode } from 'react'
import type { AuthMode } from './auth-mode'
import { devAuthModule } from './dev-auth'

// What an auth module exports. The GitHub one lives in src/features/auth, which
// isn't published; dev-auth is the built-in stand-in. AuthProvider must supply
// AuthContext from ./auth-context.
export interface AuthModule {
  AuthProvider: ComponentType<{ children: ReactNode }>
  LoginScreen: ComponentType
}

export type ModuleLoaders = Readonly<Record<string, () => Promise<unknown>>>

// privateLoaders comes from import.meta.glob, so it is empty in a clone without
// the private module and the build still works.
export async function loadAuthModule(
  mode: AuthMode,
  privateLoaders: ModuleLoaders,
): Promise<AuthModule> {
  if (mode === 'dev') return devAuthModule

  const loaders = Object.values(privateLoaders)
  if (loaders.length === 0) {
    throw new Error(
      'AUTH_MODE=github needs the auth module in src/features/auth. Set AUTH_MODE=dev for local development.',
    )
  }
  if (loaders.length > 1) throw new Error('src/features/auth must have one entry file')

  const mod = await loaders[0]!()
  if (!isAuthModule(mod)) {
    throw new Error('src/features/auth must export AuthProvider and LoginScreen')
  }
  return mod
}

function isComponent(value: unknown): boolean {
  return typeof value === 'function' || (typeof value === 'object' && value !== null)
}

function isAuthModule(mod: unknown): mod is AuthModule {
  if (typeof mod !== 'object' || mod === null) return false
  const { AuthProvider, LoginScreen } = mod as Record<string, unknown>
  return isComponent(AuthProvider) && isComponent(LoginScreen)
}
