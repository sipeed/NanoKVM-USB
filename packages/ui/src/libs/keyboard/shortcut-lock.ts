let busy = false

/**
 * 尝试占用快捷键发送锁。
 *
 * 所有快捷键共用一个发送通道，两段序列交错发送会互相覆盖修饰键状态，
 * 因此同一时刻只允许一个序列在发送。
 *
 * @returns 占用成功返回 `true`；已有序列在发送时返回 `false`
 */
export function tryAcquireShortcutLock(): boolean {
  if (busy) return false

  busy = true
  return true
}

/** 释放快捷键发送锁；未占用时调用无副作用 */
export function releaseShortcutLock(): void {
  busy = false
}
