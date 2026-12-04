import { describe, expect, it } from 'vitest'

import { assertLayoutCanType, LayoutMissingError } from '../typing'

describe('assertLayoutCanType', () => {
  it('accepts printable ASCII in the us layout', () => {
    const printable = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('')
    expect(() => assertLayoutCanType(printable, 'us')).not.toThrow()
  })

  it('throws before sending when a character has no mapping', () => {
    expect(() => assertLayoutCanType('abc😀', 'us')).toThrow(LayoutMissingError)

    try {
      assertLayoutCanType('😀😀', 'us')
    } catch (err) {
      expect(err).toBeInstanceOf(LayoutMissingError)
      expect((err as LayoutMissingError).count).toBe(2)
    }
  })
})
