import { Kbd, KbdGroup } from '@/components/ui/kbd.tsx'
import { releaseShortcutLock, tryAcquireShortcutLock } from '@/libs/keyboard/shortcut-lock.ts'
import { sendShortcutSequence } from '@/libs/keyboard/shortcut-sequence.ts'
import { getDevice } from '@/services'

import type { Shortcut as ShortcutInterface } from './types.ts'

type ShortcutProps = {
  shortcut: ShortcutInterface
}

export const Shortcut = ({ shortcut }: ShortcutProps) => {
  async function handleClick(): Promise<void> {
    if (!tryAcquireShortcutLock()) return

    try {
      await sendShortcut()
    } catch (err) {
      console.log(err)
    } finally {
      releaseShortcutLock()
    }
  }

  async function sendShortcut(): Promise<void> {
    await sendShortcutSequence(shortcut.keys, {
      send: (report) => getDevice().sendKeyboardData(report)
    })
  }

  return (
    <div
      className="flex h-[32px] w-full cursor-pointer items-center space-x-1 rounded px-3 hover:bg-neutral-700/30"
      onClick={handleClick}
    >
      {shortcut.keys.map((key, index) => (
        <KbdGroup key={index}>
          <Kbd>{key.label}</Kbd>
        </KbdGroup>
      ))}
    </div>
  )
}
