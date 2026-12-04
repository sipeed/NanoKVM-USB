import { ipcMain } from 'electron'
import type { IpcMainInvokeEvent } from 'electron'
import { SerialPort } from 'serialport'

import { CmdEvent, CmdPacket, type SerialPortInfo } from '@nanokvm/core'

import { IpcEvents } from '../../common/ipc-events'
import { SerialPort as SerialPortTransport } from '../device/serial-port'

type OpenSerialPortOptions = {
  path: string
  baudRate: number
}

const serialPort = new SerialPortTransport()

/**
 * 最近一次绝对鼠标上报里的坐标。
 *
 * macOS 侧键转发（side-buttons.ts）在主进程注入 BTN_SIDE/BTN_EXTRA 时必须
 * 复用这个坐标，否则光标会跳到左上角。主进程看不到渲染进程里 Device 的状态，
 * 所以在这里嗅探渲染进程写出的 SEND_MS_ABS_DATA 包。
 */
let lastAbsPosition = { x: 0, y: 0 }

export function getLastAbsPosition(): { x: number; y: number } {
  return { ...lastAbsPosition }
}

/** 主进程直接向设备发送一段绝对鼠标 HID 上报（侧键注入用）。 */
export async function sendAbsoluteMouseReport(report: number[]): Promise<void> {
  const packet = new CmdPacket(0x00, CmdEvent.SEND_MS_ABS_DATA, report).encode()
  await serialPort.write(packet)
}

export function registerSerialPort(): void {
  ipcMain.handle(IpcEvents.SERIAL_LIST, listSerialPorts)
  ipcMain.handle(IpcEvents.SERIAL_OPEN, openSerialPort)
  ipcMain.handle(IpcEvents.SERIAL_CLOSE, closeSerialPort)
  ipcMain.handle(IpcEvents.SERIAL_READ, readSerialPort)
  ipcMain.handle(IpcEvents.SERIAL_WRITE, writeSerialPort)
}

async function listSerialPorts(): Promise<SerialPortInfo[]> {
  try {
    const ports = await SerialPort.list()
    const sorted = [...ports].sort((a, b) => {
      const aHasUSB = a.path.toLowerCase().includes('usb')
      const bHasUSB = b.path.toLowerCase().includes('usb')

      if (aHasUSB && !bHasUSB) return -1
      if (!aHasUSB && bHasUSB) return 1
      return a.path.localeCompare(b.path)
    })

    return sorted.map((port) => ({
      path: port.path,
      label: port.manufacturer ? `${port.path} (${port.manufacturer})` : port.path
    }))
  } catch (error) {
    console.error('Error listing serial ports:', error)
    return []
  }
}

async function openSerialPort(
  e: IpcMainInvokeEvent,
  options: OpenSerialPortOptions
): Promise<void> {
  const onDisconnect = (): void => {
    if (!e.sender.isDestroyed()) {
      e.sender.send(IpcEvents.SERIAL_DISCONNECTED)
    }
  }

  try {
    await serialPort.init({
      path: options.path,
      baudRate: options.baudRate,
      onDisconnect
    })
  } catch (error) {
    console.error('Error opening serial port:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    throw new Error(message, { cause: error })
  }
}

async function closeSerialPort(): Promise<void> {
  await serialPort.close()
}

async function readSerialPort(
  _: IpcMainInvokeEvent,
  minSize: number,
  timeoutMs?: number
): Promise<number[]> {
  return serialPort.read(minSize, timeoutMs)
}

async function writeSerialPort(_: IpcMainInvokeEvent, data: number[]): Promise<void> {
  // CmdPacket: [0x57, 0xab, addr, cmd, len, ...data, sum]
  // 绝对鼠标上报 data[0] 固定是 0x02（绝对接口），后面 6 字节含 12 位坐标。
  if (data.length >= 13 && data[3] === CmdEvent.SEND_MS_ABS_DATA && data[5] === 0x02) {
    lastAbsPosition = {
      x: data[7] | (data[8] << 8),
      y: data[9] | (data[10] << 8)
    }
  }

  await serialPort.write(data)
}
