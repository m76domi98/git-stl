// A failed API call. status is 0 when the request never reached the server.
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// Text for the UI. Only ApiError messages come from the server; anything else
// could hold internals, so it gets the fallback. Render the result as text only.
export function describeError(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError)) return fallback
  return typeof err.details === 'string' ? `${err.message}: ${err.details}` : err.message
}

export function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}
