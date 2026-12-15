import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getVideoScale, setVideoScale } from '../index'

const VIDEO_SCALE_KEY = 'nanokvm-usb-video-scale'

function createLocalStorage(): Storage {
  const data = new Map<string, string>()

  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key)
    },
    setItem: (key: string, value: string) => {
      data.set(key, value)
    }
  } as Storage
}

beforeEach(() => {
  vi.stubGlobal('localStorage', createLocalStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getVideoScale', () => {
  it('未保存缩放比例时返回 null', () => {
    expect(getVideoScale()).toBeNull()
  })

  it('保存「自动」（0）后能读回 0', () => {
    setVideoScale(0)

    expect(localStorage.getItem(VIDEO_SCALE_KEY)).toBe('0')
    expect(getVideoScale()).toBe(0)
  })

  it('保存固定比例后能读回对应数字', () => {
    setVideoScale(1.5)

    expect(getVideoScale()).toBe(1.5)
  })

  it('存有非法内容时返回 null', () => {
    localStorage.setItem(VIDEO_SCALE_KEY, 'auto')
    expect(getVideoScale()).toBeNull()

    localStorage.setItem(VIDEO_SCALE_KEY, '-1')
    expect(getVideoScale()).toBeNull()
  })
})
