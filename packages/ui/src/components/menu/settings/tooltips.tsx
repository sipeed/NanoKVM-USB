import { Checkbox } from 'antd'
import { atom, useAtom } from 'jotai'
import { MessageSquareIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import * as storage from '@/libs/storage'

// Atom for tooltip visibility
export const showTooltipsAtom = atom(storage.getShowTooltips())

export const TooltipsSetting = () => {
  const { t } = useTranslation()
  const [showTooltips, setShowTooltips] = useAtom(showTooltipsAtom)

  function handleChange(checked: boolean): void {
    setShowTooltips(checked)
    storage.setShowTooltips(checked)
  }

  return (
    <div className="flex items-center justify-between pt-6">
      <div className="flex items-center space-x-1">
        <MessageSquareIcon size={16} />
        <span>{t('settings.tooltips.title', 'Show Tooltips')}</span>
      </div>

      <Checkbox checked={showTooltips} onChange={(e) => handleChange(e.target.checked)} />
    </div>
  )
}
