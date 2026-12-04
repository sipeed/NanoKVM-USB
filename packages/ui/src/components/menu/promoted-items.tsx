import { useState, type FC, type ReactNode } from 'react'
import { message, Popover } from 'antd'
import { useSetAtom } from 'jotai'
import {
  ClipboardIcon,
  ClipboardPasteIcon,
  CommandIcon,
  GaugeIcon,
  KeyboardIcon,
  KeyRoundIcon,
  MaximizeIcon,
  MonitorIcon,
  MousePointer2Icon,
  MousePointerClickIcon,
  MousePointerIcon,
  MoveVerticalIcon,
  RotateCwIcon,
  VideoIcon,
  WandSparklesIcon,
  ZapIcon
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { pasteStateAtom } from '@/components/paste-dialog'
import { isKeyboardOpenAtom } from '@/jotai/keyboard'
import { LayoutMissingError } from '@/libs/keyboard/typing'
import type { SubMenuItemId } from '@/libs/menu-config'
import { getSubMenuItemMeta } from '@/libs/menu-config'
import * as storage from '@/libs/storage'

import { LoginHelper } from './keyboard/login-helper'
import { pasteText } from './keyboard/paste'
import { Shortcuts } from './keyboard/shortcuts'
import { Direction } from './mouse/direction'
import { Jiggler } from './mouse/jiggler'
import { Mode } from './mouse/mode'
import { Speed } from './mouse/speed'
import { Style } from './mouse/style'
import { Capture } from './video/capture'
import { CaptureDevice } from './video/capture-device'
import { Device } from './video/device'
import { Resolution } from './video/resolution'
import { Rotation } from './video/rotation'
import { Scale } from './video/scale'
import { Sharpness } from './video/sharpness'

// Icon mapping for each submenu item
const ITEM_ICONS: Record<SubMenuItemId, ReactNode> = {
  'video.resolution': <MonitorIcon size={18} />,
  'video.rotation': <RotateCwIcon size={18} />,
  'video.scale': <MaximizeIcon size={18} />,
  'video.device': <VideoIcon size={18} />,
  'video.capture': <ZapIcon size={18} />,
  'video.captureDevice': <VideoIcon size={18} />,
  'video.sharpness': <WandSparklesIcon size={18} />,
  'keyboard.paste': <ClipboardIcon size={18} />,
  'keyboard.pasteWithDialog': <ClipboardPasteIcon size={18} />,
  'keyboard.loginHelper': <KeyRoundIcon size={18} />,
  'keyboard.virtualKeyboard': <KeyboardIcon size={18} />,
  'keyboard.shortcuts': <CommandIcon size={18} />,
  'mouse.style': <MousePointerIcon size={18} />,
  'mouse.mode': <MousePointer2Icon size={18} />,
  'mouse.direction': <MoveVerticalIcon size={18} />,
  'mouse.speed': <GaugeIcon size={18} />,
  'mouse.jiggler': <MousePointerClickIcon size={18} />
}

// Components for popover items
const POPOVER_COMPONENTS: Partial<Record<SubMenuItemId, FC>> = {
  'video.resolution': Resolution,
  'video.rotation': Rotation,
  'video.scale': Scale,
  'video.device': Device,
  'video.capture': Capture,
  'video.captureDevice': CaptureDevice,
  'video.sharpness': Sharpness,
  'mouse.style': Style,
  'mouse.mode': Mode,
  'mouse.direction': Direction,
  'mouse.speed': Speed,
  'mouse.jiggler': Jiggler
}

const BUTTON_CLASS =
  'flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded text-neutral-300 hover:bg-neutral-700/70 hover:text-white'

// Promoted paste: direct clipboard-to-keyboard action using the target layout
const PromotedPaste: FC<{ label: string }> = ({ label }) => {
  const { t } = useTranslation()
  const [isLoading, setIsLoading] = useState(false)

  async function paste(): Promise<void> {
    if (isLoading) return
    setIsLoading(true)
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return
      await pasteText(text, storage.getTargetKeyboardLayout())
    } catch (e) {
      console.error(e)
      if (e instanceof LayoutMissingError) {
        message.error(t('keyboard.layoutMissing', { count: e.count }))
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className={BUTTON_CLASS} onClick={paste} title={label}>
      <ClipboardIcon size={18} />
    </div>
  )
}

// Promoted paste-with-preview: opens the shared paste dialog
const PromotedPasteDialog: FC<{ label: string }> = ({ label }) => {
  const setPasteState = useSetAtom(pasteStateAtom)

  async function open(): Promise<void> {
    try {
      const text = await navigator.clipboard.readText()
      if (!text) return
      setPasteState({
        isOpen: true,
        text,
        layoutId: storage.getTargetKeyboardLayout(),
        isPasting: false,
        progress: 0,
        currentChar: 0,
        totalChars: text.length
      })
    } catch (e) {
      console.log(e)
    }
  }

  return (
    <div className={BUTTON_CLASS} onClick={open} title={label}>
      <ClipboardPasteIcon size={18} />
    </div>
  )
}

// Promoted login helper: opens its modal with the external-open API
const PromotedLoginHelper: FC<{ label: string }> = ({ label }) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <div className={BUTTON_CLASS} onClick={() => setIsOpen(true)} title={label}>
        <KeyRoundIcon size={18} />
      </div>
      <LoginHelper externalOpen={isOpen} onExternalClose={() => setIsOpen(false)} />
    </>
  )
}

// Promoted virtual keyboard: toggles the on-screen keyboard directly
const PromotedVirtualKeyboard: FC<{ label: string }> = ({ label }) => {
  const setIsKeyboardOpen = useSetAtom(isKeyboardOpenAtom)

  return (
    <div className={BUTTON_CLASS} onClick={() => setIsKeyboardOpen((prev) => !prev)} title={label}>
      <KeyboardIcon size={18} />
    </div>
  )
}

interface PromotedSubMenuItemProps {
  itemId: SubMenuItemId
}

export const PromotedSubMenuItem: FC<PromotedSubMenuItemProps> = ({ itemId }) => {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)

  const meta = getSubMenuItemMeta(itemId)
  if (!meta) return null

  const icon = ITEM_ICONS[itemId]
  const label = t(meta.labelKey, meta.defaultLabel)

  // Special cases with direct actions
  if (itemId === 'keyboard.virtualKeyboard') {
    return <PromotedVirtualKeyboard label={label} />
  }

  if (itemId === 'keyboard.paste') {
    return <PromotedPaste label={label} />
  }

  if (itemId === 'keyboard.pasteWithDialog') {
    return <PromotedPasteDialog label={label} />
  }

  if (itemId === 'keyboard.loginHelper') {
    return <PromotedLoginHelper label={label} />
  }

  if (itemId === 'keyboard.shortcuts') {
    return <Shortcuts />
  }

  // Standard popover items
  const ContentComponent = POPOVER_COMPONENTS[itemId]
  if (!ContentComponent) return null

  return (
    <Popover
      content={<ContentComponent />}
      placement="bottomLeft"
      trigger="click"
      arrow={false}
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <div className={BUTTON_CLASS} title={label}>
        {icon}
      </div>
    </Popover>
  )
}
