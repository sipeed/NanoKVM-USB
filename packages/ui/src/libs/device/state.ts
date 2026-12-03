import type { SerialState, VideoState } from '@/types'

/**
 * 视频和串口都已就绪，设备面板可以自动关闭。
 *
 * 浏览器不支持 Web Serial 时只连接视频即可，这属于既有的降级路径。
 */
export function isDeviceReady(videoState: VideoState, serialState: SerialState): boolean {
  return (
    videoState === 'connected' && (serialState === 'connected' || serialState === 'notSupported')
  )
}

/**
 * 只连接了视频、串口尚未连接时，允许用户进入「仅预览」模式。
 *
 * 串口正在连接时不给入口，避免用户误以为连接已经失败。
 */
export function isPreviewAvailable(videoState: VideoState, serialState: SerialState): boolean {
  return videoState === 'connected' && serialState === 'disconnected'
}
