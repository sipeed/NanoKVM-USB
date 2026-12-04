import { useEffect, useRef, useState } from 'react'
import { Button, Select } from 'antd'
import { useAtom, useAtomValue } from 'jotai'
import { useTranslation } from 'react-i18next'

import { findSavedPort, toPortFilters, toSerialPortRecord } from '@nanokvm/core'
import type { SerialPortInfo } from '@nanokvm/core'
import { autoReconnectAtom, baudRateAtom, serialPortAtom, serialStateAtom } from '@/jotai/device.ts'
import * as storage from '@/libs/storage'
import { getPlatform } from '@/services'

const BAUD_RATE_OPTIONS = [
  { value: 1200, label: '1200' },
  { value: 2400, label: '2400' },
  { value: 4800, label: '4800' },
  { value: 9600, label: '9600' },
  { value: 14400, label: '14400' },
  { value: 19200, label: '19200' },
  { value: 38400, label: '38400' },
  { value: 57600, label: '57600' },
  { value: 115200, label: '115200' }
]

type SerialPortProps = {
  setErrMsg: (msg: string) => void
  onUserDisconnect: () => void
}

export const SerialPort = ({ setErrMsg, onUserDisconnect }: SerialPortProps) => {
  const { t } = useTranslation()

  const transport = getPlatform().transport
  const supportsEnumeration = transport.supportsEnumeration()

  const [serialState, setSerialState] = useAtom(serialStateAtom)
  const [serialPort, setSerialPort] = useAtom(serialPortAtom)
  const [baudRate, setBaudRate] = useAtom(baudRateAtom)
  const autoReconnect = useAtomValue(autoReconnectAtom)

  const [ports, setPorts] = useState<SerialPortInfo[]>([])
  const [isReconnecting, setIsReconnecting] = useState(false)

  // StrictMode 下 effect 会跑两次，只允许自动连接尝试一次
  const autoConnectAttempted = useRef(false)

  function errorDetail(err: unknown): string {
    if (err instanceof Error && err.message) return err.message
    return typeof err === 'string' ? err : ''
  }

  function setSerialError(err: unknown): void {
    const detail = errorDetail(err)
    setErrMsg(detail ? `${t('serial.failed')}: ${detail}` : t('serial.failed'))
  }

  function isUserCancelled(err: unknown): boolean {
    if (!(err instanceof Error)) return false
    return err.name === 'NotFoundError' || /no port selected/i.test(err.message)
  }

  useEffect(() => {
    if (serialState === 'connected') return

    if (!transport.isSupported()) {
      setSerialState('notSupported')
      return
    }

    if (!autoReconnect || autoConnectAttempted.current) return
    autoConnectAttempted.current = true

    reconnect().catch((err) => console.log('serial auto reconnect failed:', err))
  }, [])

  /**
   * 页面加载时重连上次使用的串口。
   *
   * 桌面端枚举所有端口；浏览器只能拿到已授权的端口（getPorts）。没有唯一匹配时保持
   * 未连接状态，让用户手动选择，避免同型号设备存在多个时连错。
   */
  async function reconnect(): Promise<void> {
    const savedPort = storage.getSerialPort()
    if (!savedPort) return

    setIsReconnecting(true)

    try {
      const available = supportsEnumeration ? await listPorts() : await transport.grantedPorts()
      const match = findSavedPort(available, savedPort)
      if (!match) return

      await openPort(match.path, storage.getBaudRate())
    } finally {
      setIsReconnecting(false)
    }
  }

  async function listPorts(): Promise<SerialPortInfo[]> {
    const available = await transport.list()
    setPorts(available)
    return available
  }

  async function openPort(path: string, rate: number = baudRate): Promise<void> {
    if (serialState === 'connecting') return

    setSerialState('connecting')
    setErrMsg('')

    try {
      const opened = await transport.open({ path, baudRate: rate })
      setSerialPort(opened.path)
      storage.setSerialPort(toSerialPortRecord(opened))
      setSerialState('connected')
    } catch (err) {
      console.log(err)
      // 打开失败时旧连接已被关闭：清空选中值并复位状态，避免卡在 connecting 无法恢复
      setSerialPort('')
      setSerialState('disconnected')
      setSerialError(err)
    }
  }

  async function selectSerialPort(allowAny = false): Promise<void> {
    if (serialState === 'connecting') return

    const previousState = serialState
    setSerialState('connecting')
    setErrMsg('')

    try {
      // 有历史选择时把选择器预先筛选到同型号设备；allowAny 时显示系统全部串口
      await transport.request(toPortFilters(storage.getSerialPort()), allowAny)
    } catch (err) {
      console.log(err)
      // 用户取消系统端口选择时，原连接仍然有效，不能误判为断开
      setSerialState(previousState === 'connected' ? 'connected' : 'disconnected')
      if (!isUserCancelled(err)) {
        setSerialError(err)
      }
      return
    }

    try {
      const opened = await transport.open({ baudRate })
      setSerialPort(opened.path)
      storage.setSerialPort(toSerialPortRecord(opened))
      setSerialState('connected')
    } catch (err) {
      console.log(err)
      setSerialPort('')
      setSerialState('disconnected')
      setSerialError(err)
    }
  }

  async function changeBaudRate(rate: number): Promise<void> {
    setBaudRate(rate)
    storage.setBaudRate(rate)

    // 桌面端在已连接时切换波特率：重开端口让新速率立即生效
    if (serialState === 'connected' && supportsEnumeration && serialPort) {
      try {
        await transport.close()
        await new Promise((resolve) => setTimeout(resolve, 300))
        await transport.open({ path: serialPort, baudRate: rate })
      } catch (err) {
        console.log(err)
        setSerialPort('')
        setSerialState('disconnected')
        setSerialError(err)
      }
    }
  }

  /**
   * 主动取消当前串口选择。
   *
   * 关闭端口后清空选中值和持久化记录，并通知设备面板回退到预览模式。
   * 关闭失败时也继续复位界面，避免端口已经不可用却卡在“已连接”状态。
   */
  async function disconnectPort(): Promise<void> {
    if (serialState === 'connecting') return

    setSerialState('connecting')
    setErrMsg('')

    try {
      await transport.close()
    } catch (err) {
      console.log('failed to close serial port:', err)
    }

    setSerialPort('')
    storage.clearSerialPort()
    setSerialState('disconnected')
    onUserDisconnect()
  }

  if (serialState === 'notSupported') {
    return null
  }

  const baudRateSelect = (
    <Select
      value={baudRate}
      style={{ width: supportsEnumeration ? 140 : 250 }}
      options={BAUD_RATE_OPTIONS}
      onChange={changeBaudRate}
      title={t('modal.baudRate')}
    />
  )

  if (!supportsEnumeration) {
    const isConnected = serialState === 'connected'

    return (
      <div className="flex w-[280px] flex-col items-center space-y-1">
        <div className="flex w-full items-center justify-center space-x-2">
          <Button
            danger={isConnected}
            className="flex-1"
            loading={serialState === 'connecting' || isReconnecting}
            onClick={isConnected ? disconnectPort : () => selectSerialPort()}
          >
            {isConnected ? t('modal.disconnectSerial') : t('modal.selectSerial')}
          </Button>
          {baudRateSelect}
        </div>

        {/* CH340 过滤之外的硬件需要"显示全部串口"的回退入口 */}
        {!isConnected && (
          <Button type="link" size="small" onClick={() => selectSerialPort(true)}>
            {t('modal.showAllPorts', 'Show all serial ports')}
          </Button>
        )}
      </div>
    )
  }

  return (
    <div className="flex w-[280px] items-center justify-center space-x-2">
      <Select
        value={serialPort || undefined}
        style={{ width: 250 }}
        options={ports.map((port) => ({ value: port.path, label: port.label }))}
        allowClear={true}
        loading={serialState === 'connecting' || isReconnecting}
        placeholder={t('modal.selectSerial')}
        onChange={(path) => (path ? openPort(path) : disconnectPort())}
        onOpenChange={(open) => {
          if (open) {
            listPorts()
          }
        }}
      />
      {baudRateSelect}
    </div>
  )
}
