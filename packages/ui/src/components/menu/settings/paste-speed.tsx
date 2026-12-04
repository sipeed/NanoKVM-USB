import { useRef } from 'react'
import { InputNumber } from 'antd'
import { useAtom } from 'jotai'
import { ZapIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { pasteSpeedAtom } from '@/jotai/keyboard.ts'
import * as storage from '@/libs/storage'

export const PasteSpeedSetting = () => {
  const { t } = useTranslation()
  const [speed, setSpeed] = useAtom(pasteSpeedAtom)
  const holdStartTime = useRef<number>(0)
  const holdInterval = useRef<ReturnType<typeof setInterval> | null>(null)

  function handleChange(value: number | null): void {
    if (value !== null && value >= 1 && value <= 200) {
      setSpeed(value)
      storage.setPasteSpeed(value)
    }
  }

  function getStep(): number {
    const elapsed = Date.now() - holdStartTime.current
    if (elapsed > 5000) return 15
    if (elapsed > 3000) return 5
    return 1
  }

  function startHold(direction: 'up' | 'down'): void {
    holdStartTime.current = Date.now()

    const update = (): void => {
      const step = getStep()
      setSpeed((prev) => {
        const newValue = direction === 'up' ? Math.min(200, prev + step) : Math.max(1, prev - step)
        storage.setPasteSpeed(newValue)
        return newValue
      })
    }

    update()
    holdInterval.current = setInterval(update, 150)
  }

  function stopHold(): void {
    if (holdInterval.current) {
      clearInterval(holdInterval.current)
      holdInterval.current = null
    }
  }

  return (
    <div className="flex items-center justify-between pt-6">
      <div className="flex items-center space-x-1">
        <ZapIcon size={16} />
        <span>{t('settings.pasteSpeed.title', 'Paste Speed')}</span>
      </div>

      <div
        className="paste-speed-input"
        onMouseDown={(e) => {
          const target = e.target as HTMLElement
          if (target.closest('.ant-input-number-handler-up')) {
            e.preventDefault()
            startHold('up')
          } else if (target.closest('.ant-input-number-handler-down')) {
            e.preventDefault()
            startHold('down')
          }
        }}
        onMouseUp={stopHold}
        onMouseLeave={stopHold}
      >
        <InputNumber
          value={speed}
          onChange={handleChange}
          min={1}
          max={200}
          size="small"
          className="w-[125px]"
          addonAfter="ms"
        />
      </div>
    </div>
  )
}
