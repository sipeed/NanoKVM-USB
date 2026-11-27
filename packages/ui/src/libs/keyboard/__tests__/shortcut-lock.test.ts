import { afterEach, describe, expect, it } from 'vitest'

import { releaseShortcutLock, tryAcquireShortcutLock } from '../shortcut-lock'

afterEach(() => {
  releaseShortcutLock()
})

describe('shortcut lock', () => {
  it('同一时刻只允许一个持有者', () => {
    expect(tryAcquireShortcutLock()).toBe(true)
    expect(tryAcquireShortcutLock()).toBe(false)
  })

  it('释放后可以再次占用', () => {
    expect(tryAcquireShortcutLock()).toBe(true)
    releaseShortcutLock()
    expect(tryAcquireShortcutLock()).toBe(true)
  })

  it('重复释放不会破坏后续占用', () => {
    releaseShortcutLock()
    expect(tryAcquireShortcutLock()).toBe(true)

    releaseShortcutLock()
    releaseShortcutLock()
    expect(tryAcquireShortcutLock()).toBe(true)
  })
})
