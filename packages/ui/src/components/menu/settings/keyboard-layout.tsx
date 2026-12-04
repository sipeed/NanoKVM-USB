import { Select } from 'antd'
import { useAtom } from 'jotai'
import { KeyboardIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { targetKeyboardLayoutAtom } from '@/jotai/keyboard.ts'
import { LAYOUTS } from '@/libs/keyboard/layouts.ts'
import * as storage from '@/libs/storage'

export const KeyboardLayout = () => {
  const { t } = useTranslation()
  const [layout, setLayout] = useAtom(targetKeyboardLayoutAtom)

  const options = Object.entries(LAYOUTS).map(([id, { name }]) => ({
    value: id,
    label: name
  }))

  function handleChange(value: string): void {
    setLayout(value)
    storage.setTargetKeyboardLayout(value)
  }

  return (
    <div className="relative flex items-center justify-between pt-3">
      <div className="flex items-center space-x-1">
        <KeyboardIcon size={16} />
        <span>{t('settings.keyboardLayout.title', 'Keyboard Layout')}</span>
      </div>

      <Select
        value={layout}
        onChange={handleChange}
        options={options}
        size="small"
        className="w-[180px]"
        popupMatchSelectWidth={false}
      />

      {layout !== 'auto' && layout !== 'us' && (
        <div className="absolute right-0 -bottom-4 text-xs text-amber-400">
          {t(
            'settings.keyboardLayout.experimental',
            'Non-US layouts are experimental: some characters may be typed incorrectly on Windows targets.'
          )}
        </div>
      )}
    </div>
  )
}
