import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import log from 'electron-log/main'

import { getLastAbsPosition, sendAbsoluteMouseReport } from './events/serial-port'

type SideButton = 'side' | 'extra'

type FieldMatcher = { field: number; equals: number | number[] }

type SideButtonRule = {
  name?: string
  eventType: number
  fields?: FieldMatcher[]
  emit: SideButton
}

type MouseHookEvent =
  { kind: 'status'; status: 'ok' | 'failed' } | { kind: 'button'; button: SideButton }

type MouseHook = {
  startHook: (rules: SideButtonRule[], cb: (event: MouseHookEvent) => void) => void
  stopHook: () => void
}

// HID button bits, matching the names Linux uses in input event codes.
const requireNative = createRequire(__filename)

const HID_BIT: Record<SideButton, number> = {
  side: 0x08, // BTN_SIDE
  extra: 0x10 // BTN_EXTRA
}

function resourcePath(...segments: string[]): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'app.asar.unpacked', 'resources', ...segments)
    : join(__dirname, '../../resources', ...segments)
}

function loadMouseHook(): MouseHook | null {
  if (process.platform !== 'darwin') return null

  try {
    return requireNative(resourcePath('native', 'mouse_hook.node'))
  } catch (err) {
    console.error('Failed to load mouse hook native addon:', err)
    return null
  }
}

function loadSideButtonRules(): SideButtonRule[] | null {
  // User override takes precedence; file location is logged so users can find it.
  const userPath = join(app.getPath('userData'), 'side-button-rules.json')
  if (existsSync(userPath)) {
    try {
      const parsed = JSON.parse(readFileSync(userPath, 'utf8'))
      if (Array.isArray(parsed) && parsed.length > 0) {
        log.info(`[mouse-hook] loaded ${parsed.length} rule(s) from ${userPath}`)
        return parsed
      }
      console.error(`[mouse-hook] ${userPath} must be a non-empty array; falling back to defaults`)
    } catch (err) {
      console.error(`[mouse-hook] failed to parse ${userPath}; falling back to defaults:`, err)
    }
  }

  const defaultPath = resourcePath('side-button-rules.default.json')
  try {
    const parsed = JSON.parse(readFileSync(defaultPath, 'utf8'))
    if (!Array.isArray(parsed) || parsed.length === 0) {
      console.error(`[mouse-hook] default rules file ${defaultPath} is empty or invalid`)
      return null
    }
    return parsed
  } catch (err) {
    console.error(`[mouse-hook] failed to load default rules from ${defaultPath}:`, err)
    return null
  }
}

/**
 * macOS 侧键转发（可选）。
 *
 * Logi Options+ 会把鼠标侧键改成 back/forward 手势，Chromium 不会把原始
 * 按键事件交给渲染进程，所以用原生 CGEventTap 抓取并转成 BTN_SIDE/BTN_EXTRA
 * 的绝对鼠标上报。原生插件没编译时静默禁用，不影响其它功能。
 */
export function setupSideButtonForwarding(mainWindow: BrowserWindow): void {
  const mouseHook = loadMouseHook()
  if (!mouseHook) return

  const rules = loadSideButtonRules()
  if (!rules) return

  try {
    mouseHook.startHook(rules, (event) => {
      if (event.kind === 'status') {
        if (event.status !== 'ok') console.error(`[mouse-hook] tap status: ${event.status}`)
        return
      }

      if (event.kind !== 'button' || mainWindow.isDestroyed() || !mainWindow.isFocused()) return

      // Side buttons are only declared on the absolute HID interface (0x02).
      // Use last known absolute position so we don't teleport the cursor.
      const hidBit = HID_BIT[event.button]
      const { x, y } = getLastAbsPosition()
      const x1 = x & 0xff
      const x2 = (x >> 8) & 0xff
      const y1 = y & 0xff
      const y2 = (y >> 8) & 0xff
      sendAbsoluteMouseReport([0x02, hidBit, x1, x2, y1, y2, 0])
        .then(() => sendAbsoluteMouseReport([0x02, 0, x1, x2, y1, y2, 0]))
        .catch((err) => console.error('Failed to send side button:', err))
    })
  } catch (err) {
    console.error('[mouse-hook] startHook rejected rules:', err)
    return
  }

  app.on('will-quit', () => mouseHook.stopHook())
}
