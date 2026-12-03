import { useEffect, useState } from 'react'
import { Button, Modal, Switch } from 'antd'
import { useAtom, useAtomValue } from 'jotai'
import { EyeIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import {
  autoReconnectAtom,
  deviceModalOpenAtom,
  previewModeAtom,
  serialStateAtom,
  videoStateAtom
} from '@/jotai/device.ts'
import { isDeviceReady, isPreviewAvailable } from '@/libs/device/state.ts'
import * as storage from '@/libs/storage'
import { getPlatform } from '@/services'

import { SerialPort } from './serial-port'
import { Video } from './video'

export const DeviceModal = () => {
  const { t } = useTranslation()

  const videoState = useAtomValue(videoStateAtom)
  const serialState = useAtomValue(serialStateAtom)
  const [autoReconnect, setAutoReconnect] = useAtom(autoReconnectAtom)
  const [isOpen, setIsOpen] = useAtom(deviceModalOpenAtom)
  const [previewMode, setPreviewMode] = useAtom(previewModeAtom)

  const [errMsg, setErrMsg] = useState('')

  const transport = getPlatform().transport
  const supportsEnumeration = transport.supportsEnumeration()

  const isReady = isDeviceReady(videoState, serialState)
  const canPreview = isPreviewAvailable(videoState, serialState)
  const isPreviewing = previewMode && canPreview
  const canClose = isReady || isPreviewing

  useEffect(() => {
    if (isReady) {
      setPreviewMode(false)
      setIsOpen(false)
      return
    }

    // 视频断开或串口开始连接后，本次预览即结束；再次断开会重新要求用户确认。
    if (!canPreview) {
      setPreviewMode(false)
    }
  }, [isReady, canPreview, setIsOpen, setPreviewMode])

  function enterPreviewMode(): void {
    setPreviewMode(true)
    setIsOpen(false)
  }

  return (
    <Modal
      open={isOpen || !canClose}
      title={t('modal.title')}
      footer={null}
      closable={canClose}
      maskClosable={canClose}
      keyboard={canClose}
      destroyOnHidden
      onCancel={() => setIsOpen(false)}
      afterClose={() => setErrMsg('')}
    >
      <div className="flex flex-col items-center justify-center space-y-5 py-10">
        <Video setErrMsg={setErrMsg} />
        <SerialPort setErrMsg={setErrMsg} />

        {supportsEnumeration && (
          <div className="flex w-[280px] items-center justify-between">
            <span className="text-sm text-neutral-400">{t('modal.autoReconnect')}</span>
            <Switch
              value={autoReconnect}
              onChange={(enabled) => {
                setAutoReconnect(enabled)
                storage.setAutoReconnect(enabled)
              }}
            />
          </div>
        )}

        {canPreview && (
          <div className="flex w-[280px] flex-col items-center space-y-2">
            <Button
              className="w-full"
              type="primary"
              ghost
              icon={<EyeIcon size={16} />}
              onClick={enterPreviewMode}
            >
              {t('modal.preview')}
            </Button>
            <span className="text-center text-xs text-neutral-400">{t('modal.previewHint')}</span>
          </div>
        )}

        {errMsg && <span className="text-xs text-red-500">{errMsg}</span>}
      </div>
    </Modal>
  )
}
