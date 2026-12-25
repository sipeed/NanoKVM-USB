import { atom } from 'jotai'

import { DEFAULT_MENU_CONFIG, validateMenuConfig, type MenuConfig } from '@/libs/menu-config'
import * as storage from '@/libs/storage'
import type { Resolution, Rotation, SerialState, VideoState } from '@/types.ts'

function loadMenuConfig(): MenuConfig {
  const raw = storage.getMenuConfig()
  if (!raw) return DEFAULT_MENU_CONFIG

  try {
    return validateMenuConfig(JSON.parse(raw) as MenuConfig)
  } catch {
    return DEFAULT_MENU_CONFIG
  }
}

export const menuConfigAtom = atom<MenuConfig>(loadMenuConfig())

export const resolutionAtom = atom<Resolution>({
  width: 1920,
  height: 1080
})

// 0 表示「自动缩放」，是默认值；其余为固定百分比。
export const videoScaleAtom = atom<number>(storage.getVideoScale() ?? 0)

export const videoRotationAtom = atom<Rotation>(storage.getVideoRotation() ?? 0)

// Only a native session that reports its connected rate exposes the FPS selector.
export const nativeRateAtom = atom<number | undefined>(undefined)
export const prefer60Atom = atom(false)
export const captureModeAtom = atom<boolean>(false)
export const captureDeviceAtom = atom<string>('')
export const sharpnessAtom = atom<number>(0.5)

export const videoDeviceIdAtom = atom('')
export const videoStateAtom = atom<VideoState>('disconnected')

// 手动选择框的初值必须为空：保存的端口只用于自动重连。
// 若初值直接填保存端口，用户重新插拔后再选同一个端口不会触发 onChange。
export const serialPortAtom = atom('')
export const serialStateAtom = atom<SerialState>('disconnected')
export const baudRateAtom = atom<number>(storage.getBaudRate())
export const autoReconnectAtom = atom<boolean>(storage.getAutoReconnect())
export const deviceModalOpenAtom = atom<boolean>(true)
// 用户明确选择「仅预览画面」后置为 true；串口连上或视频断开时自动复位。
export const previewModeAtom = atom<boolean>(false)
