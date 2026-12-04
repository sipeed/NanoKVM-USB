/**
 * 串口传输层抽象。
 *
 * 浏览器端由 Web Serial（`navigator.serial`）实现，桌面端由主进程的 node-serialport
 * 通过 IPC 实现。上层（协议与 Device 门面）只依赖本接口，不认识任何平台 API。
 */

export interface SerialPortInfo {
  /** 平台用来打开端口的唯一标识：桌面端为串口路径，Web Serial 为本次会话内的编号 */
  path: string
  /** 用于展示的名称 */
  label: string
  /** Web Serial：USB 厂商 ID，用于跨会话识别同一设备 */
  usbVendorId?: number
  /** Web Serial：USB 产品 ID */
  usbProductId?: number
}

/** Web Serial 选择器的筛选条件 */
export interface SerialPortFilter {
  usbVendorId?: number
  usbProductId?: number
}

/**
 * 可持久化的串口选择记录。
 *
 * 桌面端保存串口路径；浏览器保存 USB VID/PID —— SerialPort 对象本身无法跨会话序列化，
 * 只能靠这两个 ID 在 `getPorts()` 的已授权端口里重新定位。
 */
export interface SerialPortRecord {
  path?: string
  usbVendorId?: number
  usbProductId?: number
}

export interface OpenSerialPortOptions {
  /** 要打开的端口标识；省略时打开 request() 最近一次选中的端口 */
  path?: string
  baudRate: number
}

export interface SerialTransport {
  /** 传输实现标识，仅用于日志/调试 */
  readonly kind: 'web-serial' | 'ipc'

  /** 当前运行环境是否具备串口能力 */
  isSupported(): boolean

  /** 是否支持枚举端口。桌面端为 true；Web Serial 为 false（只能列出已授权端口） */
  supportsEnumeration(): boolean

  /** 列出可用端口；不支持枚举时返回空数组 */
  list(): Promise<SerialPortInfo[]>

  /** 列出已授权、无需用户手势即可打开的端口。桌面端等同 list()；Web Serial 用 getPorts() */
  grantedPorts(): Promise<SerialPortInfo[]>

  /**
   * 请求用户选择/授权端口；filters 仅作为筛选建议（Web Serial 传给 requestPort）。
   * allowAny=true 时忽略默认筛选，显示系统全部串口（用于 CH340 之外的适配器）。
   */
  request(filters?: SerialPortFilter[], allowAny?: boolean): Promise<void>

  /** 打开端口，返回实际打开的端口信息 */
  open(options: OpenSerialPortOptions): Promise<SerialPortInfo>

  /** 关闭端口 */
  close(): Promise<void>

  /** 读取至少 minSize 个字节；超时返回已读到的数据（可能为空数组） */
  read(minSize: number, timeoutMs?: number): Promise<number[]>

  /** 写入原始字节 */
  write(data: number[]): Promise<void>

  /** 注册断连回调，返回取消注册函数 */
  onDisconnect(callback: () => void): () => void
}
