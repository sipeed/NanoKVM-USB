import {
  app,
  ipcMain,
  IpcMainInvokeEvent,
  MessageChannelMain,
  systemPreferences,
  type BrowserWindow
} from 'electron'

import { IpcEvents } from '../../common/ipc-events'
import {
  CaptureDevice,
  CaptureOptions,
  CaptureSession,
  listDevices,
  resolveCapture
} from '../capture/engine'

const session = new CaptureSession()

let mainWindow: BrowserWindow | null = null

export function registerCapture(window: BrowserWindow): void {
  mainWindow = window

  ipcMain.handle(IpcEvents.GET_CAPTURE_DEVICES, getCaptureDevices)
  ipcMain.handle(IpcEvents.START_CAPTURE, startCapture)
  ipcMain.handle(IpcEvents.STOP_CAPTURE, stopCapture)

  // Never leave a capture child process behind on quit.
  app.on('will-quit', () => {
    void session.stop()
  })
}

/**
 * macOS 上采集走原生 helper，但相机权限属于宿主 App。开始采集前主动请求/检查，
 * 否则 helper 只能拿到空设备列表或打开失败，用户只会看到笼统的 "no capture device"。
 */
async function ensureCameraAccess(): Promise<void> {
  if (process.platform !== 'darwin') return

  const status = systemPreferences.getMediaAccessStatus('camera')
  if (status === 'granted') return

  if (status === 'not-determined') {
    const granted = await systemPreferences.askForMediaAccess('camera')
    if (granted) return
  }

  throw new Error(
    `camera permission is "${status}"; allow NanoKVM-USB in System Settings > Privacy & Security > Camera and retry`
  )
}

/** 采集 IPC 只接受主窗口渲染进程的调用。 */
function assertTrustedSender(e: IpcMainInvokeEvent): void {
  if (!mainWindow || e.sender !== mainWindow.webContents) {
    throw new Error('capture IPC rejected: untrusted sender')
  }
}

async function getCaptureDevices(e: IpcMainInvokeEvent): Promise<CaptureDevice[]> {
  assertTrustedSender(e)
  return listDevices()
}

async function startCapture(e: IpcMainInvokeEvent, opts: CaptureOptions): Promise<boolean> {
  assertTrustedSender(e)
  await ensureCameraAccess()
  // Release any previous capture before opening the same UVC device again.
  await session.stop()

  // Resolve to a device (by name) + an advertised mode; the helper reports the
  // ACTUAL delivered dimensions once the stream starts (the UVC stack may serve
  // the signal-native mode regardless of the request).
  const resolved = await resolveCapture(opts)

  const { port1, port2 } = new MessageChannelMain()
  port1.start()

  const actual = await session.start(port1, resolved, (msg) => {
    if (!e.sender.isDestroyed()) e.sender.send(IpcEvents.CAPTURE_ERROR, msg)
  })

  // Hand the renderer end of the channel to the page (preload forwards it on).
  // requestId lets the renderer ignore ports from superseded start requests.
  e.sender.postMessage(
    IpcEvents.CAPTURE_PORT,
    { width: actual.width, height: actual.height, requestId: opts.requestId },
    [port2]
  )
  return true
}

async function stopCapture(e: IpcMainInvokeEvent): Promise<boolean> {
  assertTrustedSender(e)
  await session.stop()
  return true
}
