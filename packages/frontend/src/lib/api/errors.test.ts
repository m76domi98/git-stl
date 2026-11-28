import { describe, expect, it } from 'vitest'
import { ApiError, describeError } from './errors'

describe('describeError', () => {
  it('adds string details to the message', () => {
    expect(describeError(new ApiError(422, 'Mesh cleaning failed', 'no faces'), 'x')).toBe(
      'Mesh cleaning failed: no faces',
    )
  })

  it('uses the message alone when details are not a string', () => {
    expect(describeError(new ApiError(400, 'Invalid request', [{ path: 'name' }]), 'x')).toBe(
      'Invalid request',
    )
  })

  it('falls back for anything that is not an ApiError', () => {
    expect(describeError(new Error('internal'), 'Commit failed')).toBe('Commit failed')
  })
})
