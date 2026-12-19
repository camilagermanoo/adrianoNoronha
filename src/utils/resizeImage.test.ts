import { describe, expect, it } from 'vitest'
import { fitWithin } from './resizeImage'

describe('fitWithin', () => {
  it('shrinks large photos keeping the proportion', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  })

  it('keeps small photos as they are', () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  })
})
