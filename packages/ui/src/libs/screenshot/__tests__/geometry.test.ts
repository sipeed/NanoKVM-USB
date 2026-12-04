import { describe, expect, it } from 'vitest'

import type { VideoElementGeometry } from '../geometry'
import { clientPointToVideoSource, getContentRect } from '../geometry'

function geometry(overrides: Partial<VideoElementGeometry> = {}): VideoElementGeometry {
  return {
    left: 0,
    top: 0,
    width: 640,
    height: 360,
    clientWidth: 640,
    clientHeight: 360,
    transform: null,
    videoWidth: 1920,
    videoHeight: 1080,
    ...overrides
  }
}

describe('clientPointToVideoSource', () => {
  it('maps the center without letterboxing', () => {
    expect(clientPointToVideoSource(geometry(), 320, 180)).toEqual({ x: 960, y: 540 })
  })

  it('accounts for object-fit: contain letterbox bars', () => {
    // 640x640 element, 16:9 source -> content is 640x360, 140px bars top/bottom
    const geom = geometry({ height: 640, clientHeight: 640 })
    expect(clientPointToVideoSource(geom, 320, 320)).toEqual({ x: 960, y: 540 })
    expect(clientPointToVideoSource(geom, 320, 140)).toEqual({ x: 960, y: 0 })
    // clicking a black bar is outside the picture
    expect(clientPointToVideoSource(geom, 320, 20)).toBeNull()
    // selection endpoints clamp into the picture
    expect(clientPointToVideoSource(geom, 320, 20, true)).toEqual({ x: 960, y: 0 })
  })

  it('accounts for object-fit: scale-down (never upscales)', () => {
    // element larger than the source: content stays at source size, centered
    const geom = geometry({ width: 2560, height: 1440, clientWidth: 2560, clientHeight: 1440 })
    const content = getContentRect(geom)
    expect(content.width).toBe(1920)
    expect(content.height).toBe(1080)
    expect(content.left).toBe((2560 - 1920) / 2)
  })

  it('inverts a scale transform', () => {
    // scale(2): clientWidth 640 -> bounding box 1280 wide
    const geom = geometry({
      width: 1280,
      height: 720,
      transform: { a: 2, b: 0, c: 0, d: 2, e: 0, f: 0 }
    })
    // center maps to center; +160px right in screen space = +80px local
    expect(clientPointToVideoSource(geom, 640, 360)).toEqual({ x: 960, y: 540 })
    expect(clientPointToVideoSource(geom, 640 + 160, 360)).toEqual({ x: 1200, y: 540 })
  })

  it('inverts a 90 degree rotation', () => {
    // rotate(90deg) around center: a point 100px below center maps to 100px right
    const geom = geometry({
      width: 360,
      height: 640,
      transform: { a: 0, b: 1, c: -1, d: 0, e: 0, f: 0 }
    })
    expect(clientPointToVideoSource(geom, 180, 320 + 100)).toEqual({ x: 1260, y: 540 })
  })

  it('returns null for an unknown source size', () => {
    expect(clientPointToVideoSource(geometry({ videoWidth: 0, videoHeight: 0 }), 0, 0)).toBeNull()
  })
})
