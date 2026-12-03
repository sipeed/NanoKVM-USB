import { describe, expect, it } from 'vitest'

import { isDeviceReady, isPreviewAvailable } from '../state'

describe('isDeviceReady', () => {
  it('视频和串口都连接后视为就绪', () => {
    expect(isDeviceReady('connected', 'connected')).toBe(true)
  })

  it('浏览器不支持串口时，只连接视频也视为就绪', () => {
    expect(isDeviceReady('connected', 'notSupported')).toBe(true)
  })

  it('视频未连接时就绪不成立', () => {
    expect(isDeviceReady('disconnected', 'connected')).toBe(false)
    expect(isDeviceReady('connecting', 'connected')).toBe(false)
  })

  it('串口未连接或正在连接时就绪不成立', () => {
    expect(isDeviceReady('connected', 'disconnected')).toBe(false)
    expect(isDeviceReady('connected', 'connecting')).toBe(false)
  })
})

describe('isPreviewAvailable', () => {
  it('视频已连接、串口未连接时可以进入预览', () => {
    expect(isPreviewAvailable('connected', 'disconnected')).toBe(true)
  })

  it('视频未连接时不提供预览', () => {
    expect(isPreviewAvailable('disconnected', 'disconnected')).toBe(false)
    expect(isPreviewAvailable('connecting', 'disconnected')).toBe(false)
  })

  it('串口正在连接、已连接或不受支持时不提供预览入口', () => {
    expect(isPreviewAvailable('connected', 'connecting')).toBe(false)
    expect(isPreviewAvailable('connected', 'connected')).toBe(false)
    expect(isPreviewAvailable('connected', 'notSupported')).toBe(false)
  })
})
