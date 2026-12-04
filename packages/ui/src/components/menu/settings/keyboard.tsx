import { Divider } from 'antd'
import { useTranslation } from 'react-i18next'

import { KeyboardLayout } from './keyboard-layout'
import { PasteSpeedSetting } from './paste-speed'

export const KeyboardSettings = () => {
  const { t } = useTranslation()

  return (
    <>
      <div className="text-base font-bold">{t('settings.keyboard.title', 'Keyboard')}</div>
      <Divider />

      <KeyboardLayout />
      <PasteSpeedSetting />
    </>
  )
}
