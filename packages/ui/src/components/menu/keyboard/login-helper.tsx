import { useEffect, useRef, useState } from 'react'
import { Button, Input, message, Modal } from 'antd'
import { useAtomValue, useSetAtom } from 'jotai'
import { EyeIcon, EyeOffIcon, KeyRoundIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { isKeyboardEnableAtom } from '@/jotai/keyboard'
import { KeycodeMap, ModifierBits } from '@/libs/keyboard/keymap'
import { getLayoutById } from '@/libs/keyboard/layouts'
import { assertLayoutCanType, LayoutMissingError } from '@/libs/keyboard/typing'
import { getPasteSpeed, getTargetKeyboardLayout } from '@/libs/storage'
import { getDevice } from '@/services'

async function typeText(text: string): Promise<void> {
  const layoutId = getTargetKeyboardLayout()
  // 先校验：缺字符时一个键都不发，避免提交错误口令（可能触发锁号）
  assertLayoutCanType(text, layoutId)

  const delay = getPasteSpeed()
  const layout = getLayoutById(layoutId)
  const keyUpDelay = Math.ceil(delay / 2)

  for (const char of text) {
    const mapping = layout[char]

    let modifier = 0
    if (mapping.shift) modifier |= ModifierBits.LeftShift
    if (mapping.altGr) modifier |= ModifierBits.RightAlt

    // For modified keys (Shift/AltGr), press modifier first, then key
    // This is more compatible with Windows login screen
    if (modifier !== 0) {
      // Press modifier first
      await getDevice().sendKeyboardData([modifier, 0, 0, 0, 0, 0, 0, 0])
      await new Promise((r) => setTimeout(r, Math.max(delay, 20)))
    }

    // Press key (with modifier held)
    await getDevice().sendKeyboardData([modifier, 0, mapping.code, 0, 0, 0, 0, 0])
    await new Promise((r) => setTimeout(r, delay))

    // Release key (modifier still held)
    if (modifier !== 0) {
      await getDevice().sendKeyboardData([modifier, 0, 0, 0, 0, 0, 0, 0])
      await new Promise((r) => setTimeout(r, Math.max(keyUpDelay, 15)))
    }

    // Release modifier
    await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
    if (mapping.altGr) {
      await new Promise((r) => setTimeout(r, keyUpDelay))
      await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
    }
    await new Promise((r) => setTimeout(r, keyUpDelay))

    // For dead keys, send space
    if (mapping.deadKey) {
      await getDevice().sendKeyboardData([0, 0, 0x2c, 0, 0, 0, 0, 0])
      await new Promise((r) => setTimeout(r, delay))
      await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
      await new Promise((r) => setTimeout(r, keyUpDelay))
    }
  }
}

async function pressKey(code: string): Promise<void> {
  const hidCode = KeycodeMap[code]
  if (!hidCode) return

  // Key down
  await getDevice().sendKeyboardData([0, 0, hidCode, 0, 0, 0, 0, 0])
  await new Promise((r) => setTimeout(r, 20))
  // Key up
  await getDevice().sendKeyboardData([0, 0, 0, 0, 0, 0, 0, 0])
  await new Promise((r) => setTimeout(r, 20))
}

interface LoginHelperProps {
  externalOpen?: boolean
  onExternalClose?: () => void
}

export const LoginHelper = ({ externalOpen, onExternalClose }: LoginHelperProps = {}) => {
  const { t } = useTranslation()
  const [internalOpen, setInternalOpen] = useState(false)

  // Use external control if provided, otherwise internal
  const isOpen = externalOpen !== undefined ? externalOpen : internalOpen
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSending, setIsSending] = useState(false)

  // 物理键盘捕获会把按键转发给被控机并 preventDefault，导致本机输入框无法输入。
  // 登录助手打开时暂停物理键盘转发（与快捷键录制一致），关闭后恢复原状态。
  const isKeyboardEnabled = useAtomValue(isKeyboardEnableAtom)
  const setIsKeyboardEnable = useSetAtom(isKeyboardEnableAtom)
  const wasKeyboardEnabled = useRef(true)

  useEffect(() => {
    if (!isOpen) return

    wasKeyboardEnabled.current = isKeyboardEnabled
    setIsKeyboardEnable(false)

    return () => {
      setIsKeyboardEnable(wasKeyboardEnabled.current)
    }
    // 只在打开/关闭切换时处理捕获状态
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  async function sendSafely(action: () => Promise<void>): Promise<void> {
    if (isSending) return
    setIsSending(true)
    try {
      await action()
    } catch (err) {
      // 串口未连接/断开时写入会失败；不要产生 unhandled rejection
      console.error(err)
      if (err instanceof LayoutMissingError) {
        message.error(t('keyboard.layoutMissing', { count: err.count }))
      } else {
        message.error(t('keyboard.loginHelper.sendFailed', 'Send failed'))
      }
    } finally {
      setIsSending(false)
    }
  }

  const handleSendUsername = () => {
    if (!username) return
    return sendSafely(() => typeText(username))
  }

  const handleSendPassword = () => {
    if (!password) return
    return sendSafely(async () => {
      await typeText(password)
    })
  }

  const handleSendTab = () => sendSafely(() => pressKey('Tab'))

  const handleSendEnter = () => sendSafely(() => pressKey('Enter'))

  const handleSendAll = () => {
    if (!username && !password) return
    return sendSafely(async () => {
      if (username) {
        await typeText(username)
        await pressKey('Tab')
        await new Promise((resolve) => setTimeout(resolve, 100))
      }
      if (password) {
        await typeText(password)
        await pressKey('Enter')
        // 发送后立即清理内存里的明文口令
        setPassword('')
      }
    })
  }

  const handleClose = () => {
    if (externalOpen !== undefined && onExternalClose) {
      onExternalClose()
    } else {
      setInternalOpen(false)
    }
    setUsername('')
    setPassword('')
    setShowPassword(false)
  }

  // If externally controlled, don't render the button
  if (externalOpen !== undefined) {
    return (
      <Modal
        title={t('keyboard.loginHelper.title', 'Login Helper')}
        open={isOpen}
        onCancel={handleClose}
        footer={null}
        width={400}
      >
        <p className="mb-4 text-sm text-neutral-400">
          {t(
            'keyboard.loginHelper.description',
            'Use your password manager to auto-fill these fields, then send to the remote system.'
          )}
        </p>

        <div className="space-y-4">
          {/* Username field */}
          <div className="space-y-2">
            <label className="text-sm text-neutral-300">
              {t('keyboard.loginHelper.username', 'Username')}
            </label>
            <div className="flex space-x-2">
              <Input
                type="text"
                name="username"
                autoComplete="username"
                placeholder={t('keyboard.loginHelper.usernamePlaceholder', 'Enter username')}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="flex-1"
              />
              <Button onClick={handleSendUsername} disabled={!username || isSending}>
                {t('keyboard.loginHelper.send', 'Send')}
              </Button>
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-2">
            <label className="text-sm text-neutral-300">
              {t('keyboard.loginHelper.password', 'Password')}
            </label>
            <div className="flex space-x-2">
              <Input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder={t('keyboard.loginHelper.passwordPlaceholder', 'Enter password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1"
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-neutral-400 hover:text-neutral-200"
                  >
                    {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                }
              />
              <Button onClick={handleSendPassword} disabled={!password || isSending}>
                {t('keyboard.loginHelper.send', 'Send')}
              </Button>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-between pt-2">
            <div className="space-x-2">
              <Button size="small" onClick={handleSendTab} disabled={isSending}>
                Tab ↹
              </Button>
              <Button size="small" onClick={handleSendEnter} disabled={isSending}>
                Enter ↵
              </Button>
            </div>
            <Button
              type="primary"
              onClick={handleSendAll}
              disabled={(!username && !password) || isSending}
            >
              {t('keyboard.loginHelper.sendAll', 'Send All + Login')}
            </Button>
          </div>
        </div>
      </Modal>
    )
  }

  return (
    <>
      <div
        className="flex h-[32px] cursor-pointer items-center space-x-2 rounded px-3 text-neutral-300 hover:bg-neutral-700/50"
        onClick={() => setInternalOpen(true)}
      >
        <KeyRoundIcon size={16} />
        <span>{t('keyboard.loginHelper.title', 'Login Helper')}</span>
      </div>

      <Modal
        title={t('keyboard.loginHelper.title', 'Login Helper')}
        open={isOpen}
        onCancel={handleClose}
        footer={null}
        width={400}
      >
        <p className="mb-4 text-sm text-neutral-400">
          {t(
            'keyboard.loginHelper.description',
            'Use your password manager to auto-fill these fields, then send to the remote system.'
          )}
        </p>

        <div className="space-y-4">
          {/* Username field */}
          <div className="space-y-2">
            <label className="text-sm text-neutral-300">
              {t('keyboard.loginHelper.username', 'Username')}
            </label>
            <div className="flex space-x-2">
              <Input
                type="text"
                name="username"
                autoComplete="username"
                placeholder={t('keyboard.loginHelper.usernamePlaceholder', 'Enter username')}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="flex-1"
              />
              <Button onClick={handleSendUsername} disabled={!username || isSending}>
                {t('keyboard.loginHelper.send', 'Send')}
              </Button>
            </div>
          </div>

          {/* Password field */}
          <div className="space-y-2">
            <label className="text-sm text-neutral-300">
              {t('keyboard.loginHelper.password', 'Password')}
            </label>
            <div className="flex space-x-2">
              <Input
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                placeholder={t('keyboard.loginHelper.passwordPlaceholder', 'Enter password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="flex-1"
                suffix={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-neutral-400 hover:text-neutral-200"
                  >
                    {showPassword ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                  </button>
                }
              />
              <Button onClick={handleSendPassword} disabled={!password || isSending}>
                {t('keyboard.loginHelper.send', 'Send')}
              </Button>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-between pt-2">
            <div className="space-x-2">
              <Button size="small" onClick={handleSendTab} disabled={isSending}>
                Tab ↹
              </Button>
              <Button size="small" onClick={handleSendEnter} disabled={isSending}>
                Enter ↵
              </Button>
            </div>
            <Button
              type="primary"
              onClick={handleSendAll}
              disabled={(!username && !password) || isSending}
            >
              {t('keyboard.loginHelper.sendAll', 'Send All + Login')}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  )
}
