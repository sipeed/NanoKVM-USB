import type { SerialPortRecord } from '@nanokvm/core'
import type { Resolution, Rotation } from '@/types'

const LANGUAGE_KEY = 'nanokvm-usb-language'
const VIDEO_DEVICE_ID_KEY = 'nanokvm-usb-video-device-id'
const VIDEO_RESOLUTION_KEY = 'nanokvm-usb-video-resolution'
const CUSTOM_RESOLUTION_KEY = 'nanokvm-usb-custom-resolution'
const VIDEO_SCALE_KEY = 'nanokvm-usb-video-scale'
const CAPTURE_MODE_KEY = 'nanokvm-usb-capture-mode'
const CAPTURE_DEVICE_KEY = 'nanokvm-usb-capture-device'
const SHARPNESS_KEY = 'nanokvm-usb-sharpness'
const VIDEO_ROTATION_KEY = 'nanokvm-usb-video-rotation'
const SERIAL_PORT_KEY = 'nanokvm-serial-port'
const IS_MENU_OPEN_KEY = 'nanokvm-is-menu-open'
const MOUSE_STYLE_KEY = 'nanokvm-usb-mouse-style'
const MOUSE_MODE_KEY = 'nanokvm-usb-mouse-mode'
const MOUSE_SCROLL_DIRECTION_KEY = 'nanokvm-usb-mouse-scroll-direction'
const MOUSE_SCROLL_INTERVAL_KEY = 'nanokvm-usb-mouse-scroll-interval'
const MOUSE_JIGGLER_MODE_KEY = 'nanokvm-usb-mouse-jiggler-mode'
const BAUD_RATE_KEY = 'nanokvm-usb-baud-rate'
const AUTO_RECONNECT_KEY = 'nanokvm-usb-auto-reconnect'
const SKIP_UPDATE_KEY = 'nano-kvm-check-update'
const TARGET_KEYBOARD_LAYOUT_KEY = 'nanokvm-usb-target-keyboard-layout'
const PASTE_SPEED_KEY = 'nanokvm-usb-paste-speed'
const SHOW_TOOLTIPS_KEY = 'nanokvm-usb-show-tooltips'
const MENU_ORIENTATION_KEY = 'nanokvm-usb-menu-orientation'
const MENU_CONFIG_KEY = 'nanokvm-usb-menu-config'

/**
 * 桌面端历史 key 为复数形式，浏览器端为单数。读取时两者兼容，写入统一用单数。
 */
const KEYBOARD_SHORTCUT_KEY = 'nanokvm-usb-keyboard-shortcut'
const LEGACY_KEYBOARD_SHORTCUT_KEY = 'nanokvm-usb-keyboard-shortcuts'

type ItemWithExpiry = {
  value: string
  expiry: number
}

export function getLanguage(): string | null {
  return localStorage.getItem(LANGUAGE_KEY)
}

export function setLanguage(language: string): void {
  localStorage.setItem(LANGUAGE_KEY, language)
}

export function getVideoDevice(): string | null {
  return localStorage.getItem(VIDEO_DEVICE_ID_KEY)
}

export function setVideoDevice(id: string): void {
  localStorage.setItem(VIDEO_DEVICE_ID_KEY, id)
}

export function getVideoResolution(): Resolution | undefined {
  const resolution = localStorage.getItem(VIDEO_RESOLUTION_KEY)
  if (!resolution) return
  return window.JSON.parse(resolution) as Resolution
}

export function setVideoResolution(width: number, height: number): void {
  localStorage.setItem(VIDEO_RESOLUTION_KEY, window.JSON.stringify({ width, height }))
}

export function getCustomResolutions(): Resolution[] | undefined {
  const resolution = localStorage.getItem(CUSTOM_RESOLUTION_KEY)
  if (!resolution) return
  return window.JSON.parse(resolution) as Resolution[]
}

export function setCustomResolution(width: number, height: number): void {
  const resolutions = getCustomResolutions()

  if (resolutions?.some((r) => r.width === width && r.height === height)) {
    return
  }

  const data = resolutions ? [...resolutions, { width, height }] : [{ width, height }]
  localStorage.setItem(CUSTOM_RESOLUTION_KEY, window.JSON.stringify(data))
}

export function removeCustomResolutions(): void {
  localStorage.removeItem(CUSTOM_RESOLUTION_KEY)
}

export function getVideoScale(): number | null {
  const scale = localStorage.getItem(VIDEO_SCALE_KEY)
  if (scale === null) return null

  const value = Number(scale)
  // 0 是「自动」的合法取值，不能用真值判断过滤掉。
  return Number.isFinite(value) && value >= 0 ? value : null
}

export function setVideoScale(scale: number): void {
  localStorage.setItem(VIDEO_SCALE_KEY, String(scale))
}

export function getVideoRotation(): Rotation | null {
  const rotation = localStorage.getItem(VIDEO_ROTATION_KEY)
  if (rotation) {
    const value = Number(rotation)
    if (value === 0 || value === 90 || value === 180 || value === 270) {
      return value as Rotation
    }
  }
  return null
}

export function setVideoRotation(rotation: Rotation): void {
  localStorage.setItem(VIDEO_ROTATION_KEY, String(rotation))
}

/**
 * 读取上次使用的串口。
 *
 * 旧版本桌面端直接存裸路径字符串，早期浏览器版本存 `{ vendorId, productId }`；这里统一
 * 迁移成 `SerialPortRecord`，写入端只用新格式。
 */
export function getSerialPort(): SerialPortRecord | null {
  const raw = localStorage.getItem(SERIAL_PORT_KEY)
  if (!raw) return null

  try {
    const parsed = window.JSON.parse(raw) as unknown

    if (typeof parsed === 'string') {
      return parsed ? { path: parsed } : null
    }

    if (parsed && typeof parsed === 'object') {
      const data = parsed as Record<string, unknown>
      const record: SerialPortRecord = {}

      if (typeof data.path === 'string' && data.path) {
        record.path = data.path
      }

      // 兼容早期浏览器版本使用的 vendorId/productId 字段名
      const vendorId = data.usbVendorId ?? data.vendorId
      const productId = data.usbProductId ?? data.productId

      if (typeof vendorId === 'number') {
        record.usbVendorId = vendorId
      }
      if (typeof productId === 'number') {
        record.usbProductId = productId
      }

      if (record.path || record.usbVendorId != null) {
        return record
      }
    }
  } catch {
    // 旧版本桌面端存的是裸路径字符串，落到下面的兼容分支
  }

  return { path: raw }
}

export function setSerialPort(port: SerialPortRecord): void {
  localStorage.setItem(SERIAL_PORT_KEY, window.JSON.stringify(port))
}

/** 用户主动断开串口后清除记录，避免下次启动自动连回同一个端口。 */
export function clearSerialPort(): void {
  localStorage.removeItem(SERIAL_PORT_KEY)
}

export function getCaptureMode(): boolean {
  return localStorage.getItem(CAPTURE_MODE_KEY) === 'true'
}

export function setCaptureMode(enabled: boolean): void {
  localStorage.setItem(CAPTURE_MODE_KEY, enabled ? 'true' : 'false')
}

export function getCaptureDevice(): string {
  return localStorage.getItem(CAPTURE_DEVICE_KEY) || ''
}

export function setCaptureDevice(name: string): void {
  localStorage.setItem(CAPTURE_DEVICE_KEY, name)
}

export function getSharpness(): number {
  const raw = localStorage.getItem(SHARPNESS_KEY)
  const value = Number(raw)
  return raw !== null && Number.isFinite(value) ? value : 0.5
}

export function setSharpness(value: number): void {
  localStorage.setItem(SHARPNESS_KEY, String(value))
}

export function getBaudRate(): number {
  const baudRate = localStorage.getItem(BAUD_RATE_KEY)
  if (!baudRate) return 57600
  return parseInt(baudRate, 10)
}

export function setBaudRate(baudRate: number): void {
  localStorage.setItem(BAUD_RATE_KEY, baudRate.toString())
}

export function getAutoReconnect(): boolean {
  const value = localStorage.getItem(AUTO_RECONNECT_KEY)
  if (value === null) return true
  return value === 'true'
}

export function setAutoReconnect(enabled: boolean): void {
  localStorage.setItem(AUTO_RECONNECT_KEY, enabled ? 'true' : 'false')
}

export function getIsMenuOpen(): boolean {
  const state = localStorage.getItem(IS_MENU_OPEN_KEY)
  if (!state) return true
  return state === 'true'
}

export function setIsMenuOpen(isOpen: boolean): void {
  localStorage.setItem(IS_MENU_OPEN_KEY, isOpen ? 'true' : 'false')
}

export function getMouseStyle(): string | null {
  return localStorage.getItem(MOUSE_STYLE_KEY)
}

export function setMouseStyle(mouse: string): void {
  localStorage.setItem(MOUSE_STYLE_KEY, mouse)
}

export function getMouseMode(): string | null {
  return localStorage.getItem(MOUSE_MODE_KEY)
}

export function setMouseMode(mouse: string): void {
  localStorage.setItem(MOUSE_MODE_KEY, mouse)
}

export function getMouseScrollDirection(): number | null {
  const direction = localStorage.getItem(MOUSE_SCROLL_DIRECTION_KEY)
  if (direction && Number(direction)) {
    return Number(direction)
  }
  return null
}

export function setMouseScrollDirection(direction: number): void {
  localStorage.setItem(MOUSE_SCROLL_DIRECTION_KEY, String(direction))
}

export function getMouseScrollInterval(): number | null {
  const interval = localStorage.getItem(MOUSE_SCROLL_INTERVAL_KEY)
  if (interval && Number(interval)) {
    return Number(interval)
  }
  return null
}

export function setMouseScrollInterval(interval: number): void {
  localStorage.setItem(MOUSE_SCROLL_INTERVAL_KEY, String(interval))
}

export function getMouseJigglerMode(): 'enable' | 'disable' {
  const jiggler = localStorage.getItem(MOUSE_JIGGLER_MODE_KEY)
  return jiggler && jiggler === 'enable' ? 'enable' : 'disable'
}

export function setMouseJigglerMode(jiggler: 'enable' | 'disable'): void {
  localStorage.setItem(MOUSE_JIGGLER_MODE_KEY, jiggler)
}

export function getShortcuts(): string | null {
  return (
    localStorage.getItem(KEYBOARD_SHORTCUT_KEY) ??
    localStorage.getItem(LEGACY_KEYBOARD_SHORTCUT_KEY)
  )
}

export function setShortcuts(shortcuts: string): void {
  localStorage.setItem(KEYBOARD_SHORTCUT_KEY, shortcuts)
}

export function getSkipUpdate(): boolean {
  const skip = getWithExpiry(SKIP_UPDATE_KEY)
  return skip ? Boolean(skip) : false
}

export function setSkipUpdate(skip: boolean): void {
  const expiry = 3 * 24 * 60 * 60 * 1000
  setWithExpiry(SKIP_UPDATE_KEY, String(skip), expiry)
}

export function clearAllSettings(): void {
  localStorage.removeItem(LANGUAGE_KEY)
  localStorage.removeItem(VIDEO_DEVICE_ID_KEY)
  localStorage.removeItem(VIDEO_RESOLUTION_KEY)
  localStorage.removeItem(CUSTOM_RESOLUTION_KEY)
  localStorage.removeItem(VIDEO_SCALE_KEY)
  localStorage.removeItem(CAPTURE_MODE_KEY)
  localStorage.removeItem(CAPTURE_DEVICE_KEY)
  localStorage.removeItem(SHARPNESS_KEY)
  localStorage.removeItem(VIDEO_ROTATION_KEY)
  localStorage.removeItem(SERIAL_PORT_KEY)
  localStorage.removeItem(IS_MENU_OPEN_KEY)
  localStorage.removeItem(MOUSE_STYLE_KEY)
  localStorage.removeItem(MOUSE_MODE_KEY)
  localStorage.removeItem(MOUSE_SCROLL_DIRECTION_KEY)
  localStorage.removeItem(MOUSE_SCROLL_INTERVAL_KEY)
  localStorage.removeItem(MOUSE_JIGGLER_MODE_KEY)
  localStorage.removeItem(BAUD_RATE_KEY)
  localStorage.removeItem(AUTO_RECONNECT_KEY)
  localStorage.removeItem(SKIP_UPDATE_KEY)
  localStorage.removeItem(KEYBOARD_SHORTCUT_KEY)
  localStorage.removeItem(LEGACY_KEYBOARD_SHORTCUT_KEY)
  localStorage.removeItem(TARGET_KEYBOARD_LAYOUT_KEY)
  localStorage.removeItem(PASTE_SPEED_KEY)
  localStorage.removeItem(SHOW_TOOLTIPS_KEY)
  localStorage.removeItem(MENU_ORIENTATION_KEY)
  localStorage.removeItem(MENU_CONFIG_KEY)
}

export function getMenuOrientation(): 'horizontal' | 'vertical' {
  const value = localStorage.getItem(MENU_ORIENTATION_KEY)
  return value === 'vertical' ? 'vertical' : 'horizontal'
}

export function setMenuOrientation(orientation: 'horizontal' | 'vertical'): void {
  localStorage.setItem(MENU_ORIENTATION_KEY, orientation)
}

export function getMenuConfig(): string | null {
  return localStorage.getItem(MENU_CONFIG_KEY)
}

export function setMenuConfig(config: unknown): void {
  localStorage.setItem(MENU_CONFIG_KEY, JSON.stringify(config))
}

export function getShowTooltips(): boolean {
  const value = localStorage.getItem(SHOW_TOOLTIPS_KEY)
  return value !== 'false' // Default to true
}

export function setShowTooltips(show: boolean): void {
  localStorage.setItem(SHOW_TOOLTIPS_KEY, show ? 'true' : 'false')
}

// 带过期时间的存储（用于“跳过本次更新”等短期标记）
export function getTargetKeyboardLayout(): string {
  return localStorage.getItem(TARGET_KEYBOARD_LAYOUT_KEY) ?? 'us'
}

export function setTargetKeyboardLayout(layout: string): void {
  localStorage.setItem(TARGET_KEYBOARD_LAYOUT_KEY, layout)
}

// Paste speed in milliseconds (key down delay)
export function getPasteSpeed(): number {
  const speed = localStorage.getItem(PASTE_SPEED_KEY)
  if (speed) {
    const value = Number(speed)
    if (!isNaN(value) && value >= 1 && value <= 200) {
      return value
    }
  }
  return 50 // 与旧版粘贴行为一致；1ms 在部分被控机上会丢键
}

export function setPasteSpeed(speed: number): void {
  localStorage.setItem(PASTE_SPEED_KEY, String(speed))
}

// 带过期时间的存储（用于“跳过本次更新”等短期标记）
export function setWithExpiry(key: string, value: string, ttl: number): void {
  const item: ItemWithExpiry = { value, expiry: Date.now() + ttl }
  localStorage.setItem(key, JSON.stringify(item))
}

export function getWithExpiry(key: string): string | null {
  const itemStr = localStorage.getItem(key)
  if (!itemStr) return null

  try {
    const item = JSON.parse(itemStr) as ItemWithExpiry
    if (Date.now() > item.expiry) {
      localStorage.removeItem(key)
      return null
    }
    return item.value
  } catch {
    return null
  }
}
