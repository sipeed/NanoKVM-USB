import { useState } from 'react'
import { message } from 'antd'
import { useAtomValue } from 'jotai'
import { ClipboardIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { pasteSpeedAtom, targetKeyboardLayoutAtom } from '@/jotai/keyboard'
import { ModifierBits } from '@/libs/keyboard/keymap.ts'
import { getLayoutById, initLayoutDetection, type LayoutMap } from '@/libs/keyboard/layouts.ts'
import { assertLayoutCanType, LayoutMissingError } from '@/libs/keyboard/typing'
import { getDevice } from '@/services'

// Initialize layout detection early
initLayoutDetection()

// Paste text as keystrokes using the specified keyboard layout.
// speedMs is the key-down delay; 0/undefined keeps the legacy 50ms timing.
export async function pasteText(
  text: string,
  layoutId: string = 'auto',
  speedMs?: number
): Promise<void> {
  const layout: LayoutMap = getLayoutById(layoutId)
  // 先整体校验：缺字符时一个键都不发，避免发出错误内容（如被截断的口令）
  assertLayoutCanType(text, layoutId)

  const keyDownDelay = speedMs && speedMs > 0 ? speedMs : 50
  const keyUpDelay = Math.ceil(keyDownDelay / 2)

  // Release all keys first to ensure clean state
  await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
  await new Promise((r) => setTimeout(r, 50))

  for (const char of text) {
    const mapping = layout[char]

    let modifier = 0
    if (mapping.shift) {
      modifier |= ModifierBits.LeftShift
    }
    if (mapping.altGr) {
      // AltGr is typically Right Alt
      modifier |= ModifierBits.RightAlt
    }

    // For modified keys (Shift/AltGr), press modifier first, then key
    // This is more compatible with Windows login screen
    if (modifier !== 0) {
      await getDevice().sendKeyboardData([modifier, 0, 0, 0, 0, 0, 0, 0])
      await new Promise((r) => setTimeout(r, Math.max(keyDownDelay, 20)))
    }

    // Press key (with modifier held)
    await getDevice().sendKeyboardData([modifier, 0, mapping.code, 0, 0, 0, 0, 0])
    await new Promise((r) => setTimeout(r, keyDownDelay))

    // Release key (modifier still held)
    if (modifier !== 0) {
      await getDevice().sendKeyboardData([modifier, 0, 0, 0, 0, 0, 0, 0])
      await new Promise((r) => setTimeout(r, Math.max(keyUpDelay, 15)))
    }

    // Release modifier
    await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
    if (mapping.altGr) {
      await new Promise((r) => setTimeout(r, 20))
      await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
    }
    await new Promise((r) => setTimeout(r, keyUpDelay))
  }
}

export const Paste = () => {
  const { t } = useTranslation()
  const targetLayout = useAtomValue(targetKeyboardLayoutAtom)
  const pasteSpeed = useAtomValue(pasteSpeedAtom)
  const [isLoading, setIsLoading] = useState(false)

  async function paste(): Promise<void> {
    if (isLoading) return
    setIsLoading(true)

    try {
      const text = await navigator.clipboard.readText()
      if (!text) return
      await pasteText(text, targetLayout, pasteSpeed)
    } catch (e) {
      console.error(e)
      if (e instanceof LayoutMissingError) {
        message.error(t('keyboard.layoutMissing', { count: e.count }))
      } else {
        message.error(t('keyboard.pasteFailed', 'Paste failed'))
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div
      className="flex h-[32px] cursor-pointer items-center space-x-2 rounded px-3 text-neutral-300 hover:bg-neutral-700/50"
      onClick={paste}
    >
      <ClipboardIcon size={16} />
      <span>{t('keyboard.paste')}</span>
    </div>
  )
}
