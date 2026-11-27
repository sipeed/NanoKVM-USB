import { KeyboardReport } from './keyboard'

/**
 * 快捷键发送时序。
 *
 * 物理键盘按下 `Ctrl+Alt+Del` 时，宿主收到的是「修饰键先到、主键随后、按住一小段时间、
 * 再逆序松开」的多帧报告；一次连发三帧并立即 `reset()` 会让 Windows Kiosk 的
 * Breakout Sequence 校验把这次输入当成抖动丢掉。这里按物理节奏分帧发送。
 *
 * 发送与等待通过参数注入，便于单测覆盖帧序列、时序以及失败兜底，组件只负责传入
 * `getDevice().sendKeyboardData` 和真实的 `setTimeout`。
 */

/** 相邻两帧之间（按下/松开）的间隔 */
export const KEY_INTERVAL_MS = 40

/** 所有键按下后保持的时长 */
export const KEY_HOLD_MS = 100

export interface ShortcutSequenceKey {
  code: string
}

export type SendReport = (report: number[]) => Promise<void>

export type Sleep = (ms: number) => Promise<void>

export interface ShortcutSequenceOptions {
  /** 发送一帧 8 字节 HID 报告 */
  send: SendReport
  /** 等待指定毫秒，默认使用真实 `setTimeout` */
  sleep?: Sleep
  /** 覆盖帧间隔，默认 `KEY_INTERVAL_MS` */
  intervalMs?: number
  /** 覆盖按住时长，默认 `KEY_HOLD_MS` */
  holdMs?: number
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/**
 * 按下所有键 → 保持 → 逆序松开。
 *
 * 任一步发送失败时，会在 `finally` 里尽力补发一次全零报告（`KeyboardReport.reset()`）
 * 避免目标机留下卡住的按键；重置失败会被忽略，保证原始错误继续向上抛出。
 * 空快捷键直接返回，不产生任何帧。
 */
export async function sendShortcutSequence(
  keys: readonly ShortcutSequenceKey[],
  {
    send,
    sleep = defaultSleep,
    intervalMs = KEY_INTERVAL_MS,
    holdMs = KEY_HOLD_MS
  }: ShortcutSequenceOptions
): Promise<void> {
  if (keys.length === 0) return

  const keyboard = new KeyboardReport()
  let released = false

  try {
    for (let i = 0; i < keys.length; i++) {
      await send(keyboard.keyDown(keys[i].code))
      if (i < keys.length - 1) {
        await sleep(intervalMs)
      }
    }

    await sleep(holdMs)

    for (let i = keys.length - 1; i >= 0; i--) {
      await send(keyboard.keyUp(keys[i].code))
      if (i > 0) {
        await sleep(intervalMs)
      }
    }

    released = true
  } finally {
    if (!released) {
      try {
        await send(keyboard.reset())
      } catch {
        // 尽力而为：重置失败不能掩盖原始错误
      }
    }
  }
}
