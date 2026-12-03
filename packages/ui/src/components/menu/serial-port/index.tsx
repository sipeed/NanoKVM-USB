import { Tooltip } from 'antd'
import clsx from 'clsx'
import { CpuIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

type SerialPortProps = {
  connected?: boolean
  onOpenDeviceModal: () => void
}

/**
 * 已连接时点击图标重新打开设备面板，用于切换串口/波特率。
 * 仅预览模式下串口未连接，图标以警示色提示，点击即可回到设备面板补连串口。
 */
export const SerialPort = ({ connected = true, onOpenDeviceModal }: SerialPortProps) => {
  const { t } = useTranslation()

  return (
    <Tooltip title={connected ? undefined : t('serial.notConnected')} placement="bottom">
      <div
        className="flex items-center justify-center text-neutral-300"
        onClick={onOpenDeviceModal}
      >
        <div
          className={clsx(
            'flex h-[28px] w-[28px] cursor-pointer items-center justify-center rounded hover:bg-neutral-700/70',
            connected ? 'text-neutral-300 hover:text-white' : 'text-amber-400 hover:text-amber-300'
          )}
        >
          <CpuIcon size={18} />
        </div>
      </div>
    </Tooltip>
  )
}
