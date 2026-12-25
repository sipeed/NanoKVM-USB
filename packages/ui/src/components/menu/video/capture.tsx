import { ReactElement, useEffect } from 'react'
import clsx from 'clsx'
import { useAtom, useAtomValue } from 'jotai'
import { CheckIcon, ZapIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { captureModeAtom, nativeRateAtom, prefer60Atom } from '@/jotai/device'
import * as storage from '@/libs/storage'
import { getPlatform } from '@/services'

// Experimental: toggle uncompressed native capture.
export const Capture = (): ReactElement | null => {
  const { t } = useTranslation()
  const nativeRate = useAtomValue(nativeRateAtom)
  const [, setPrefer60] = useAtom(prefer60Atom)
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
    <>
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
      {captureMode && nativeRate !== undefined && (
        <div className="flex h-[30px] items-center justify-between gap-2 px-3 text-sm text-neutral-300">
          <span>YUY2 · {Number(nativeRate.toFixed(2))} fps</span>
          {[30, 60].map((rate) => (
            <button
              key={rate}
              type="button"
              aria-pressed={Math.round(nativeRate) === rate}
              className="cursor-pointer rounded px-1 hover:bg-neutral-700 aria-pressed:text-blue-500"
              onClick={() => setPrefer60(rate === 60)}
            >
              {rate} fps
            </button>
          ))}
        </div>
      )}
    </>
  )
}
