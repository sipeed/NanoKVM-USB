import { ReactElement, useEffect } from 'react'
import clsx from 'clsx'
import { useAtom } from 'jotai'
import { CheckIcon, ZapIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { captureModeAtom } from '@/jotai/device'
import * as storage from '@/libs/storage'
import { getPlatform } from '@/services'

// Experimental (macOS): toggle uncompressed native capture.
export const Capture = (): ReactElement | null => {
  const { t } = useTranslation()
  const [captureMode, setCaptureMode] = useAtom(captureModeAtom)

  useEffect(() => {
    setCaptureMode(storage.getCaptureMode())
  }, [setCaptureMode])

  // Uncompressed capture is a desktop-only capability.
  if (!getPlatform().capture) return null

  function toggle(): void {
    const next = !captureMode
    setCaptureMode(next)
    storage.setCaptureMode(next)
  }

  return (
    <div
      className={clsx(
        'flex h-[30px] cursor-pointer items-center justify-between rounded px-3 hover:bg-neutral-700/50',
        captureMode ? 'text-blue-500' : 'text-neutral-300'
      )}
      onClick={toggle}
    >
      <div className="flex items-center space-x-2">
        <ZapIcon size={16} />
        <span className="text-sm select-none">{t('video.capture')}</span>
      </div>
      {captureMode && <CheckIcon size={14} />}
    </div>
  )
}
