import { type FC } from 'react'
import { Popover } from 'antd'
import { useAtomValue } from 'jotai'
import { MonitorIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { menuConfigAtom } from '@/jotai/device.ts'

import { MenuTooltip } from '../menu-tooltip'
import { CaptureDevice } from './capture-device.tsx'
import { Capture } from './capture.tsx'
import { Device } from './device.tsx'
import { Resolution } from './resolution.tsx'
import { Rotation } from './rotation.tsx'
import { Scale } from './scale.tsx'
import { Sharpness } from './sharpness.tsx'

const VIDEO_ITEMS: Record<string, FC> = {
  'video.resolution': Resolution,
  'video.rotation': Rotation,
  'video.scale': Scale,
  'video.device': Device,
  'video.capture': Capture,
  'video.captureDevice': CaptureDevice,
  'video.sharpness': Sharpness
}

export const Video = () => {
  const { t } = useTranslation()
  const menuConfig = useAtomValue(menuConfigAtom)

  const content = (
    <div className="flex flex-col space-y-0.5">
      {menuConfig.subMenus.video.map((itemId) => {
        const Item = VIDEO_ITEMS[itemId]
        return Item ? <Item key={itemId} /> : null
      })}
    </div>
  )

  return (
    <MenuTooltip title={t('menu.video', 'Video')}>
      <Popover content={content} placement="bottomLeft" trigger="click" arrow={false}>
        <div className="flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded text-neutral-300 hover:bg-neutral-700/70 hover:text-white">
          <MonitorIcon size={18} />
        </div>
      </Popover>
    </MenuTooltip>
  )
}
