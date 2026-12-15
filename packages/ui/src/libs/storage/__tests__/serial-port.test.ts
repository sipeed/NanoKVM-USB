import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { clearSerialPort, getSerialPort, setSerialPort } from '../index'

const SERIAL_PORT_KEY = 'nanokvm-serial-port'

function createLocalStorage(): Storage {
  const data = new Map<string, string>()

  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key)
    },
    setItem: (key: string, value: string) => {
      data.set(key, value)
    }
  } as Storage
}

beforeEach(() => {
  vi.stubGlobal('localStorage', createLocalStorage())
  vi.stubGlobal('window', { JSON })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('clearSerialPort', () => {
  it('清除用户主动断开的串口记录', () => {
    setSerialPort({ path: '/dev/ttyACM0' })
    expect(getSerialPort()).toEqual({ path: '/dev/ttyACM0' })

    clearSerialPort()

    expect(localStorage.getItem(SERIAL_PORT_KEY)).toBeNull()
    expect(getSerialPort()).toBeNull()
  })

  it('没有记录时重复清除不报错', () => {
    expect(() => clearSerialPort()).not.toThrow()
    expect(getSerialPort()).toBeNull()
  })
})
