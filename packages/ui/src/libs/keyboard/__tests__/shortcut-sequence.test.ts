import { describe, expect, it, vi } from 'vitest'

import {
  KEY_HOLD_MS,
  KEY_INTERVAL_MS,
  sendShortcutSequence,
  type ShortcutSequenceKey
} from '../shortcut-sequence'

const ctrlAltDel: ShortcutSequenceKey[] = [
  { code: 'ControlLeft' },
  { code: 'AltLeft' },
  { code: 'Delete' }
]

interface Harness {
  frames: number[][]
  waits: number[]
  send: (report: number[]) => Promise<void>
}

/**
 * 记录每一帧报告与每一次等待；`send` 可以按调用序号抛错，用来模拟串口写失败。
 */
function createHarness(sendError?: { call: number; error: Error }): Harness {
  const frames: number[][] = []
  const waits: number[] = []
  let calls = 0

  return {
    frames,
    waits,
    send: async (report: number[]) => {
      calls += 1
      frames.push([...report])

      if (sendError && calls === sendError.call) {
        throw sendError.error
      }
    }
  }
}

describe('sendShortcutSequence', () => {
  it('按下依次累积，保持后逆序松开，共 6 帧', async () => {
    const harness = createHarness()
    const sleep = vi.fn(async (ms: number) => {
      harness.waits.push(ms)
    })

    await sendShortcutSequence(ctrlAltDel, { send: harness.send, sleep })

    expect(harness.frames).toEqual([
      [0x01, 0, 0, 0, 0, 0, 0, 0],
      [0x05, 0, 0, 0, 0, 0, 0, 0],
      [0x05, 0, 0x4c, 0, 0, 0, 0, 0],
      [0x05, 0, 0, 0, 0, 0, 0, 0],
      [0x01, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0]
    ])
    expect(harness.waits).toEqual([
      KEY_INTERVAL_MS,
      KEY_INTERVAL_MS,
      KEY_HOLD_MS,
      KEY_INTERVAL_MS,
      KEY_INTERVAL_MS
    ])
  })

  it('空快捷键不发送任何帧，也不等待', async () => {
    const send = vi.fn(async () => {})
    const sleep = vi.fn(async () => {})

    await sendShortcutSequence([], { send, sleep })

    expect(send).not.toHaveBeenCalled()
    expect(sleep).not.toHaveBeenCalled()
  })

  it('单键快捷键只按下一次、保持后松开', async () => {
    const harness = createHarness()
    const sleep = vi.fn(async (ms: number) => {
      harness.waits.push(ms)
    })

    await sendShortcutSequence([{ code: 'KeyA' }], { send: harness.send, sleep })

    expect(harness.frames).toEqual([
      [0, 0, 0x04, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0]
    ])
    expect(harness.waits).toEqual([KEY_HOLD_MS])
  })

  it('支持自定义帧间隔与按住时长', async () => {
    const harness = createHarness()
    const sleep = vi.fn(async (ms: number) => {
      harness.waits.push(ms)
    })

    await sendShortcutSequence(ctrlAltDel, {
      send: harness.send,
      sleep,
      intervalMs: 5,
      holdMs: 7
    })

    expect(harness.waits).toEqual([5, 5, 7, 5, 5])
  })

  it('按下阶段失败时补发全零报告并抛出原始错误', async () => {
    const error = new Error('write failed')
    const harness = createHarness({ call: 2, error })

    await expect(
      sendShortcutSequence(ctrlAltDel, { send: harness.send, sleep: async () => {} })
    ).rejects.toBe(error)

    expect(harness.frames).toEqual([
      [0x01, 0, 0, 0, 0, 0, 0, 0],
      [0x05, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0]
    ])
  })

  it('松开阶段失败时同样补发全零报告并抛出原始错误', async () => {
    const error = new Error('write failed')
    const harness = createHarness({ call: 5, error })
    const sleep = vi.fn(async (ms: number) => {
      harness.waits.push(ms)
    })

    await expect(sendShortcutSequence(ctrlAltDel, { send: harness.send, sleep })).rejects.toBe(
      error
    )

    expect(harness.frames).toEqual([
      [0x01, 0, 0, 0, 0, 0, 0, 0],
      [0x05, 0, 0, 0, 0, 0, 0, 0],
      [0x05, 0, 0x4c, 0, 0, 0, 0, 0],
      [0x05, 0, 0, 0, 0, 0, 0, 0],
      [0x01, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0]
    ])
  })

  it('重置也失败时不掩盖原始错误（异步与同步抛错）', async () => {
    for (const throwSync of [false, true]) {
      const error = new Error('write failed')
      const frames: number[][] = []
      let calls = 0

      const send = (report: number[]): Promise<void> => {
        calls += 1
        frames.push([...report])

        if (calls === 2) {
          if (throwSync) throw error
          return Promise.reject(error)
        }
        if (calls === 3) {
          if (throwSync) throw new Error('reset failed')
          return Promise.reject(new Error('reset failed'))
        }
        return Promise.resolve()
      }

      await expect(sendShortcutSequence(ctrlAltDel, { send, sleep: async () => {} })).rejects.toBe(
        error
      )

      expect(calls).toBe(3)
      expect(frames.at(-1)).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
    }
  })
})
