import type { SerialPortFilter, SerialPortInfo, SerialPortRecord } from './transport'

/**
 * 在可用/已授权端口里找到唯一匹配项。
 *
 * 返回 null 表示没有匹配，或者存在多个同型号设备（VID/PID 相同）——此时调用方应退回
 * 让用户手动选择，避免连到错误的设备。
 */
export function findSavedPort(
  ports: SerialPortInfo[],
  saved: SerialPortRecord
): SerialPortInfo | null {
  if (saved.path) {
    const byPath = ports.filter((port) => port.path === saved.path)
    return byPath.length === 1 ? byPath[0] : null
  }

  if (saved.usbVendorId == null || saved.usbProductId == null) return null

  const byUsbId = ports.filter(
    (port) => port.usbVendorId === saved.usbVendorId && port.usbProductId === saved.usbProductId
  )

  return byUsbId.length === 1 ? byUsbId[0] : null
}

/** 把打开成功的端口转成可持久化的记录：有 VID/PID 时存 VID/PID，否则存路径。 */
export function toSerialPortRecord(port: SerialPortInfo): SerialPortRecord {
  if (port.usbVendorId != null && port.usbProductId != null) {
    return { usbVendorId: port.usbVendorId, usbProductId: port.usbProductId }
  }

  return { path: port.path }
}

/** 由已保存记录生成 Web Serial 选择器筛选条件；没有 VID 时返回 undefined（不筛选）。 */
export function toPortFilters(saved: SerialPortRecord | null): SerialPortFilter[] | undefined {
  if (!saved || saved.usbVendorId == null) return undefined

  const filter: SerialPortFilter = { usbVendorId: saved.usbVendorId }
  if (saved.usbProductId != null) {
    filter.usbProductId = saved.usbProductId
  }

  return [filter]
}
