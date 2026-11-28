import { useMemo } from 'react'
import { createApiClient, type ApiClient } from './client'

// One client per token. Components use the client in effect dependencies, so its
// identity only changes when the token does. The token comes in as an argument so
// this file doesn't depend on the (private) auth context.
export function useApiClient(token: string | null): ApiClient {
  return useMemo(() => createApiClient({ getToken: () => token }), [token])
}
