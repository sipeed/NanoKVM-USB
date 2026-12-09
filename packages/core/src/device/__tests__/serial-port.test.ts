import { describe, expect, it } from 'vitest'

import { findSavedPort, toPortFilters, toSerialPortRecord } from '../serial-port'
import type { SerialPortInfo } from '../transport'

const nanoKvm: SerialPortInfo = {
  path: 'web-serial:1',
  label: 'USB 1a86:7523',
  usbVendorId: 0x1a86,
  usbProductId: 0x7523
}

const desktopPort: SerialPortInfo = { path: '/dev/ttyACM0', label: 'ttyACM0' }

describe('findSavedPort', () => {
  it('matches a granted port by USB vendor/product id', () => {
    expect(findSavedPort([nanoKvm], { usbVendorId: 0x1a86, usbProductId: 0x7523 })).toBe(nanoKvm)
  })

  it('returns null when no port matches', () => {
    expect(findSavedPort([nanoKvm], { usbVendorId: 0x1234, usbProductId: 0x5678 })).toBeNull()
  })

  it('returns null when two identical devices are granted', () => {
    const second: SerialPortInfo = { ...nanoKvm, path: 'web-serial:2' }
    expect(
      findSavedPort([nanoKvm, second], { usbVendorId: 0x1a86, usbProductId: 0x7523 })
    ).toBeNull()
  })

  it('matches desktop ports by path', () => {
    expect(findSavedPort([desktopPort], { path: '/dev/ttyACM0' })).toBe(desktopPort)
  })

  it('returns null when the saved path is no longer present', () => {
    expect(findSavedPort([desktopPort], { path: '/dev/ttyACM1' })).toBeNull()
  })

  it('returns null for a record without path or USB ids', () => {
    expect(findSavedPort([nanoKvm, desktopPort], {})).toBeNull()
  })

  it('requires both USB ids to match', () => {
    expect(findSavedPort([nanoKvm], { usbVendorId: 0x1a86 })).toBeNull()
  })
})

describe('toSerialPortRecord', () => {
  it('persists USB ids for Web Serial ports', () => {
    expect(toSerialPortRecord(nanoKvm)).toEqual({ usbVendorId: 0x1a86, usbProductId: 0x7523 })
  })

  it('persists the path for desktop ports', () => {
    expect(toSerialPortRecord(desktopPort)).toEqual({ path: '/dev/ttyACM0' })
  })
})

describe('toPortFilters', () => {
  it('returns undefined without a saved port', () => {
    expect(toPortFilters(null)).toBeUndefined()
  })

  it('filters by vendor and product id', () => {
    expect(toPortFilters({ usbVendorId: 0x1a86, usbProductId: 0x7523 })).toEqual([
      { usbVendorId: 0x1a86, usbProductId: 0x7523 }
    ])
  })

  it('omits the product id when it is unknown', () => {
    expect(toPortFilters({ usbVendorId: 0x1a86 })).toEqual([{ usbVendorId: 0x1a86 }])
  })

  it('returns undefined for a desktop path-only record', () => {
    expect(toPortFilters({ path: '/dev/ttyACM0' })).toBeUndefined()
  })
})
