import type {
  OpenSerialPortOptions,
  SerialPortFilter,
  SerialPortInfo,
  SerialTransport
} from '@nanokvm/core'

type WebSerialPort = {
  open: (options: { baudRate: number }) => Promise<void>
  close: () => Promise<void>
  getInfo: () => { usbVendorId?: number; usbProductId?: number }
  readable: ReadableStream<Uint8Array> | null
  writable: WritableStream<Uint8Array> | null
}

type SerialApi = {
  requestPort: (options?: { filters?: SerialPortFilter[] }) => Promise<WebSerialPort>
  getPorts: () => Promise<WebSerialPort[]>
  addEventListener: (type: 'disconnect', listener: (event: Event) => void) => void
  removeEventListener: (type: 'disconnect', listener: (event: Event) => void) => void
}

const READ_TIMEOUT = 500
const CLEANUP_TIMEOUT = 1000

function raceWithTimeout<T>(promise: Promise<T>, ms: number): Promise<T | undefined> {
  return Promise.race([
    promise,
    new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), ms))
  ])
}

function isDisconnectError(err: unknown): boolean {
  if (!(err instanceof Error)) return false

  const { name, message = '' } = err
  const msg = message.toLowerCase()

  return (
    name === 'NetworkError' ||
    name === 'InvalidStateError' ||
    name === 'NotFoundError' ||
    msg.includes('disconnected') ||
    msg.includes('device has been lost') ||
    msg.includes('the device has been closed')
  )
}

function getSerialApi(): SerialApi | undefined {
  return (navigator as Navigator & { serial?: SerialApi }).serial
}

// NanoKVM-USB's serial bridge is a CH340 (1a86:7523). Pre-filter the picker to
// it so the chooser does not list every serial device on the system. The
// filter is only a chooser hint; already-granted ports are opened via
// grantedPorts() and still work if they no longer match.
const NANOKVM_SERIAL_FILTER: SerialPortFilter = { usbVendorId: 0x1a86, usbProductId: 0x7523 }

function formatUsbId(value?: number): string {
  return value == null ? '????' : value.toString(16).padStart(4, '0')
}

/**
 * Web Serial 传输层实现。
 *
 * `request()` 必须由用户手势触发（浏览器安全限制）；`grantedPorts()` 返回本页面已授权的
 * 端口，可在页面加载时直接 `open()`，无需再次询问用户。
 */
export class WebSerialTransport implements SerialTransport {
  readonly kind = 'web-serial' as const

  private requestedPort: WebSerialPort | null = null
  private instance: WebSerialPort | null = null
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null
  private disconnectCallbacks = new Set<() => void>()

  /** 最近一次 grantedPorts() 的结果：会话内编号 → 端口对象 */
  private granted = new Map<string, { port: WebSerialPort; info: SerialPortInfo }>()
  private nextGrantedId = 0

  private disconnectHandler = (event: Event) => {
    if (event.target === this.instance) {
      this.handleDisconnect()
    }
  }

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && 'serial' in navigator
  }

  supportsEnumeration(): boolean {
    return false
  }

  async list(): Promise<SerialPortInfo[]> {
    return []
  }

  async grantedPorts(): Promise<SerialPortInfo[]> {
    const serial = getSerialApi()
    if (!serial || typeof serial.getPorts !== 'function') return []

    const ports = await serial.getPorts()
    this.granted.clear()

    return ports.map((port) => {
      const info = this.describePort(port)
      this.granted.set(info.path, { port, info })
      return info
    })
  }

  async request(filters?: SerialPortFilter[], allowAny = false): Promise<void> {
    const serial = getSerialApi()
    if (!serial) {
      throw new Error('Web Serial is not supported')
    }

    // allowAny 用于用户明确选择"显示全部串口"时绕过 CH340 过滤
    const options = allowAny
      ? undefined
      : { filters: filters && filters.length > 0 ? filters : [NANOKVM_SERIAL_FILTER] }
    this.requestedPort = await serial.requestPort(options)
  }

  async open(options: OpenSerialPortOptions): Promise<SerialPortInfo> {
    const serial = getSerialApi()
    if (!serial) {
      throw new Error('Web Serial is not supported')
    }

    if (this.instance) {
      await this.close()
    }

    const granted = options.path ? this.granted.get(options.path) : undefined
    if (options.path && !granted) {
      throw new Error('The selected serial port is no longer available')
    }

    const port = granted?.port ?? this.requestedPort
    if (!port) {
      throw new Error('No serial port has been selected')
    }

    const info = granted?.info ?? this.describePort(port)

    this.instance = port

    try {
      await port.open({ baudRate: options.baudRate })
    } catch (err) {
      this.instance = null
      throw err
    }

    if (!port.readable || !port.writable) {
      this.instance = null
      throw new Error('Serial port streams are not available')
    }

    this.reader = port.readable.getReader()
    this.writer = port.writable.getWriter()

    serial.addEventListener('disconnect', this.disconnectHandler)

    return info
  }

  onDisconnect(callback: () => void): () => void {
    this.disconnectCallbacks.add(callback)
    return () => {
      this.disconnectCallbacks.delete(callback)
    }
  }

  async write(data: number[]): Promise<void> {
    if (!this.writer) {
      throw new Error('Serial port is not open')
    }

    try {
      await this.writer.write(new Uint8Array(data))
    } catch (err) {
      if (isDisconnectError(err)) {
        this.handleDisconnect()
        throw new Error('Device disconnected', { cause: err })
      }
      throw err
    }
  }

  async read(minSize: number, timeoutMs: number = READ_TIMEOUT): Promise<number[]> {
    if (!this.reader) {
      throw new Error('Serial port is not open')
    }

    const result: number[] = []
    const startTime = Date.now()

    try {
      while (result.length < minSize) {
        const remainingTime = timeoutMs - (Date.now() - startTime)
        if (remainingTime <= 0) return result

        const response = await raceWithTimeout(this.reader.read(), remainingTime)
        if (!response || response.done || !response.value) break

        result.push(...Array.from(response.value))
      }

      return result
    } catch (err) {
      if (isDisconnectError(err)) {
        this.handleDisconnect()
        throw new Error('Device disconnected', { cause: err })
      }
      throw err
    }
  }

  async close(): Promise<void> {
    const serial = getSerialApi()

    try {
      if (this.reader) {
        await raceWithTimeout(
          this.reader.cancel().catch(() => {}),
          CLEANUP_TIMEOUT
        )
        this.releaseReader()
      }

      if (this.writer) {
        await raceWithTimeout(
          this.writer.close().catch(() => {}),
          CLEANUP_TIMEOUT
        )
        this.releaseWriter()
      }

      if (this.instance) {
        await this.instance.close().catch(() => {})
        this.instance = null
      }

      serial?.removeEventListener('disconnect', this.disconnectHandler)
    } catch (err) {
      console.error('Error while closing serial port:', err)
    }
  }

  private describePort(port: WebSerialPort): SerialPortInfo {
    const { usbVendorId, usbProductId } = port.getInfo()
    const path = `web-serial:${++this.nextGrantedId}`

    return {
      path,
      label: `USB serial (${formatUsbId(usbVendorId)}:${formatUsbId(usbProductId)})`,
      usbVendorId,
      usbProductId
    }
  }

  private releaseReader(): void {
    if (!this.reader) return
    try {
      this.reader.releaseLock()
    } catch {
      // lock already released
    }
    this.reader = null
  }

  private releaseWriter(): void {
    if (!this.writer) return
    try {
      this.writer.releaseLock()
    } catch {
      // lock already released
    }
    this.writer = null
  }

  private handleDisconnect(): void {
    if (!this.instance) return

    this.releaseReader()
    this.releaseWriter()
    this.instance = null

    const serial = getSerialApi()
    serial?.removeEventListener('disconnect', this.disconnectHandler)

    for (const callback of this.disconnectCallbacks) {
      callback()
    }
  }
}
