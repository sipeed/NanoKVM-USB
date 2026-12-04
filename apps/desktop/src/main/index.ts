import { join } from 'path'
import { electronApp, is } from '@electron-toolkit/utils'
import { app, BrowserWindow, Menu, session, shell } from 'electron'
import log from 'electron-log/main'

import icon from '../../resources/icon.png?asset'
import * as events from './events'
import { setupSideButtonForwarding } from './side-buttons'

console.error = log.error

// 必须在 app ready / 任何 getPath('userData') 之前调用。
// workspace 包名是 @nanokvm/desktop，而 1.1.4 的包名是 nanokvm-usb；
// 不固定名字会让 Electron 把 userData 切到新目录，老用户设置全部丢失。
app.setName('nanokvm-usb')

let mainWindow: BrowserWindow

// macOS 的菜单是应用级全局菜单，BrowserWindow.removeMenu() 对其无效。
// 正式包沿用 Electron 默认菜单时，View > Reload（Cmd+R）和
// View > Toggle Developer Tools（Alt+Cmd+I）会先在原生菜单层被吃掉，
// 渲染进程收不到这两个组合键，也就无法转发给被控机。
// 这里换成精简菜单：只保留 appMenu（关于 / 隐藏 / 退出）和
// editMenu（输入框的复制粘贴），去掉含上述快捷键的 View 菜单。
function installMacApplicationMenu(): void {
  const template: Electron.MenuItemConstructorOptions[] = [
    { role: 'appMenu' },
    { role: 'editMenu' }
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      // Keep the capture canvas (rAF-driven) updating when the window is not
      // focused — a KVM is often in the background while you use the target.
      backgroundThrottling: false
    }
  })

  // optimizer.watchWindowShortcuts 连同它对 Ctrl+R 的拦截一起被移除了，
  // 但它在开发模式下还顺带提供 F12 开关开发者工具，这里只补回这一条。
  if (is.dev) {
    mainWindow.webContents.on('before-input-event', (_event, input) => {
      if (input.type !== 'keyDown' || input.code !== 'F12') return

      if (mainWindow.webContents.isDevToolsOpened()) {
        mainWindow.webContents.closeDevTools()
      } else {
        mainWindow.webContents.openDevTools({ mode: 'undocked' })
      }
    })
  }

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
    // removeMenu() 只能去掉窗口自带的菜单栏（Windows/Linux），macOS 走应用级菜单，
    // 需要在 whenReady 里用 Menu.setApplicationMenu 换掉。
    if (!is.dev && process.platform !== 'darwin') mainWindow.removeMenu()
    mainWindow.maximize()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Prevent macOS from handling mouse side buttons as browser navigation
  mainWindow.webContents.on('will-navigate', (event) => {
    event.preventDefault()
  })

  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.clearHistory()
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.sipeed.usbkvm')

  session.defaultSession.setPermissionRequestHandler((_, permission, callback) => {
    // fullscreen / keyboardLock 是菜单全屏按钮（含快捷键捕获）所需，
    // 缺省会被 Electron 拒绝，表现为桌面端点全屏没反应。
    const allowedPermissions = [
      'media',
      'clipboard-read',
      'pointerLock',
      'fullscreen',
      'keyboardLock'
    ]
    callback(allowedPermissions.includes(permission))
  })

  events.registerApp()
  events.registerSerialPort()

  // 开发模式保留默认菜单，方便 Cmd+R 重载、Alt+Cmd+I 打开开发者工具。
  if (process.platform === 'darwin' && !is.dev) installMacApplicationMenu()

  createWindow()
  // 必须在 createWindow() 之后注册：registerCapture 需要真实的 mainWindow 做发送方校验
  events.registerCapture(mainWindow)
  setupSideButtonForwarding(mainWindow)

  events.registerUpdater(mainWindow)

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
