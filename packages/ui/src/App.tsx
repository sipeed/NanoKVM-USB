import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { Alert, message, Result, Spin } from 'antd'
import clsx from 'clsx'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { useTranslation } from 'react-i18next'
import { useMediaQuery } from 'react-responsive'

import { DeviceModal } from '@/components/device-modal'
import { Keyboard } from '@/components/keyboard'
import { Menu } from '@/components/menu'
import { Mouse } from '@/components/mouse'
import { PasteDialog, pasteStateAtom } from '@/components/paste-dialog'
import { VirtualKeyboard } from '@/components/virtual-keyboard'
import {
  captureDeviceAtom,
  captureModeAtom,
  deviceModalOpenAtom,
  nativeRateAtom,
  prefer60Atom,
  previewModeAtom,
  resolutionAtom,
  serialPortAtom,
  serialStateAtom,
  sharpnessAtom,
  videoDeviceIdAtom,
  videoRotationAtom,
  videoScaleAtom,
  videoStateAtom
} from '@/jotai/device.ts'
import { isKeyboardEnableAtom, targetKeyboardLayoutAtom } from '@/jotai/keyboard.ts'
import { mouseModeAtom, mouseStyleAtom } from '@/jotai/mouse.ts'
import { captureCamera } from '@/libs/capture/capture-camera'
import { camera } from '@/libs/media/camera'
import { checkPermission, requestCameraPermission } from '@/libs/media/permission.ts'
import * as storage from '@/libs/storage'
import { getPlatform } from '@/services'
import type { Resolution } from '@/types.ts'

type State = 'loading' | 'success' | 'failed'

export const App = () => {
  const { t } = useTranslation()
  const isBigScreen = useMediaQuery({ minWidth: 850 })

  const mouseStyle = useAtomValue(mouseStyleAtom)
  const mouseMode = useAtomValue(mouseModeAtom)
  const videoScale = useAtomValue(videoScaleAtom)
  const [videoState, setVideoState] = useAtom(videoStateAtom)
  const videoRotation = useAtomValue(videoRotationAtom)
  const serialState = useAtomValue(serialStateAtom)
  const isKeyboardEnable = useAtomValue(isKeyboardEnableAtom)
  const targetLayout = useAtomValue(targetKeyboardLayoutAtom)
  const setPasteState = useSetAtom(pasteStateAtom)

  const [resolution, setResolution] = useAtom(resolutionAtom)
  const [prefer60, setPrefer60] = useAtom(prefer60Atom)
  const [nativeRate, setNativeRate] = useAtom(nativeRateAtom)
  const [captureMode, setCaptureMode] = useAtom(captureModeAtom)
  const [captureDevice, setCaptureDevice] = useAtom(captureDeviceAtom)
  const [sharpness, setSharpness] = useAtom(sharpnessAtom)
  const previewMode = useAtomValue(previewModeAtom)
  const setDeviceModalOpen = useSetAtom(deviceModalOpenAtom)

  const setVideoDeviceId = useSetAtom(videoDeviceIdAtom)
  const setSerialState = useSetAtom(serialStateAtom)
  const setSerialPort = useSetAtom(serialPortAtom)

  const [state, setState] = useState<State>('loading')
  const [captureNonce, setCaptureNonce] = useState(0)
  // True while the uncompressed-capture path owns the video device, so turning
  // it off knows it must reopen the regular camera.
  const wasCaptureRef = useRef(false)
  // Restoring the camera must not restart when the resolution changes; read
  // the latest atom value instead of closing over an outdated one.
  const resolutionRef = useRef<Resolution>(resolution)
  useEffect(() => {
    resolutionRef.current = resolution
  }, [resolution])

  const shouldSwapDimensions = videoRotation === 90 || videoRotation === 270

  // Global Ctrl+Shift+Insert handler for paste with preview
  useEffect(() => {
    if (serialState !== 'connected') return

    const handleKeyDown = async (e: KeyboardEvent): Promise<void> => {
      const isPasteShortcut = e.ctrlKey && e.shiftKey && e.code === 'Insert'

      if (isPasteShortcut) {
        const target = e.target as HTMLElement
        if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
          return
        }

        e.preventDefault()
        e.stopPropagation()
        try {
          const text = await navigator.clipboard.readText()
          if (text) {
            setPasteState({
              isOpen: true,
              text,
              layoutId: targetLayout,
              isPasting: false,
              progress: 0,
              currentChar: 0,
              totalChars: text.length
            })
          }
        } catch (err) {
          console.error('Failed to read clipboard:', err)
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [serialState, targetLayout])

  useEffect(() => {
    const resolution = storage.getVideoResolution()
    if (resolution) {
      setResolution(resolution)
    }

    setCaptureMode(storage.getCaptureMode())
    setCaptureDevice(storage.getCaptureDevice())
    setSharpness(storage.getSharpness())

    const unsubscribe = getPlatform().transport.onDisconnect(() => {
      setVideoState('disconnected')
      setVideoDeviceId('')
      setSerialState('disconnected')
      setSerialPort('')
      camera.close()
    })

    requestMediaPermissions(resolution)

    return () => {
      unsubscribe()
      camera.close()
      void captureCamera.close()
      getPlatform()
        .transport.close()
        .catch(() => {})
    }
  }, [])

  // Drive the uncompressed-capture path while capture mode is on. Depends on
  // `resolution`/`captureDevice` so changing either cleanly restarts the
  // session; the cleanup always releases the native helper first.
  useEffect(() => {
    if (state !== 'success' || !getPlatform().capture || !captureMode) return

    wasCaptureRef.current = true
    camera.close()

    const canvas = document.getElementById('video') as HTMLCanvasElement | null
    if (!canvas) return

    let cancelled = false
    captureCamera
      .open({
        canvas,
        width: resolution.width,
        height: resolution.height,
        fps: fpsFor(resolution.width, resolution.height),
        prefer60,
        onNativeRate: (fps) => {
          if (!cancelled) setNativeRate(fps)
        },
        deviceName: captureDevice || undefined,
        sharpness,
        onError: (msg) => {
          if (cancelled) return
          if (/video mode changed/i.test(msg)) {
            // HDMI source resolution changed — restart at the new mode
            setTimeout(() => {
              if (!cancelled) setCaptureNonce((n) => n + 1)
            }, 500)
          } else {
            failCapture(msg)
          }
        }
      })
      .then(() => {
        if (!cancelled) setVideoState('connected')
      })
      .catch((err) => {
        if (cancelled) return
        if (prefer60 && resolution.width === 1920 && resolution.height === 1080) {
          message.warning(t('video.retry30'))
          setPrefer60(false)
          return
        }
        failCapture(err instanceof Error ? err.message : String(err))
      })

    return (): void => {
      cancelled = true
      setNativeRate(undefined)
      void captureCamera.close()
    }
  }, [captureMode, state, resolution, captureDevice, captureNonce, prefer60])

  // Capture -> normal: the helper keeps the UVC device busy until stop()
  // finishes, so release it first and only then reopen the camera the user had
  // already chosen. This effect deliberately depends only on the mode switch:
  // a resolution/scale change while the camera is being restored must not
  // cancel the recovery and leave the <video> element without a stream.
  useEffect(() => {
    if (state !== 'success' || !getPlatform().capture || captureMode) return
    if (!wasCaptureRef.current) return

    wasCaptureRef.current = false
    let cancelled = false
    void (async () => {
      await captureCamera.close()
      if (cancelled) return

      if (await reopenCamera(() => cancelled)) return
      if (cancelled) return

      // The previously selected device is gone: fall back to any available
      // camera once before surfacing the device modal.
      if (await openFirstAvailableCamera(() => cancelled)) return
      if (cancelled) return

      message.error(t('camera.failed'))
      setVideoState('disconnected')
    })()

    return (): void => {
      cancelled = true
    }
  }, [captureMode, state])

  // Default rate for push backends. A pull backend can opt into 60 fps
  // with a single outstanding renderer frame and one overlapping read.
  // Uncompressed frames are structured-clone copied across processes; past
  // ~150 MB/s the copies crowd out input IPC on both event loops (1080p60 is
  // ~250 MB/s and keyboard/mouse go unresponsive). Highest fps within budget:
  // 720p -> 60, 1080p -> 30. The device only offers 10/20/30/50/60.
  function fpsFor(width: number, height: number): number {
    const budget = 150e6
    return [60, 50, 30, 20, 10].find((fps) => width * height * 2 * fps <= budget) || 10
  }

  // A capture failure must not kill the UI — report it and fall back to the
  // regular camera path; serial (keyboard/mouse) is unaffected.
  function failCapture(msg: string): void {
    console.error('capture error:', msg)
    message.error(`${t('video.captureFailed')}: ${msg.slice(0, 300)}`, 8)
    setCaptureMode(false)
    storage.setCaptureMode(false)
  }

  function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
  }

  /** Reopen the camera that was in use before capture mode was enabled. */
  async function reopenCamera(shouldAbort: () => boolean): Promise<boolean> {
    const videoId = storage.getVideoDevice()
    if (!videoId) return false

    // The capture helper can take a few hundred ms to release the device; retry
    // briefly instead of immediately declaring the video disconnected.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (shouldAbort()) return false
      try {
        const { width, height } = resolutionRef.current
        await camera.open(videoId, width, height, camera.audioId || undefined)
        const video = document.getElementById('video') as HTMLVideoElement | null
        if (shouldAbort()) {
          camera.close()
          return false
        }
        if (!video) return false
        video.srcObject = camera.getStream()
        setVideoState('connected')
        return true
      } catch (err) {
        console.warn(`camera reopen failed (attempt ${attempt + 1}/3):`, err)
        await delay(250 * (attempt + 1))
      }
    }
    return false
  }

  /** Last-resort fallback when the previously used camera no longer exists. */
  async function openFirstAvailableCamera(shouldAbort: () => boolean): Promise<boolean> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const cameraDevice = devices.find((device) => device.kind === 'videoinput' && device.deviceId)
      if (!cameraDevice || shouldAbort()) return false

      const { width, height } = resolutionRef.current
      await camera.open(cameraDevice.deviceId, width, height)
      if (shouldAbort()) {
        camera.close()
        return false
      }

      const video = document.getElementById('video') as HTMLVideoElement | null
      if (!video) return false
      video.srcObject = camera.getStream()
      setVideoDeviceId(cameraDevice.deviceId)
      storage.setVideoDevice(cameraDevice.deviceId)
      setVideoState('connected')
      return true
    } catch (err) {
      console.warn('fallback camera open failed:', err)
      return false
    }
  }

  const videoStyle = useMemo(() => {
    const baseStyle: CSSProperties = {
      transformOrigin: 'center',
      maxWidth: shouldSwapDimensions ? '100vh' : '100%',
      maxHeight: shouldSwapDimensions ? '100vw' : '100%'
    }

    if (nativeRate !== undefined) {
      // Keep the drawing buffer and the mouse hit area at the same aspect.
      // At 100% map one source pixel to one physical pixel, including on HiDPI.
      const fit = shouldSwapDimensions ? 'min(100vh, 100vw * 16 / 9)' : 'min(100vw, 100vh * 16 / 9)'
      return {
        width: videoScale === 0 ? fit : (1920 * videoScale) / window.devicePixelRatio,
        height: 'auto',
        aspectRatio: '16 / 9',
        flexShrink: 0,
        transform: `rotate(${videoRotation}deg)`
      }
    }

    if (videoScale === 0) {
      return {
        ...baseStyle,
        width: shouldSwapDimensions ? '100vh' : '100%',
        height: shouldSwapDimensions ? '100vw' : '100%',
        objectFit: 'contain' as const,
        transform: `rotate(${videoRotation}deg)`
      }
    }

    return {
      ...baseStyle,
      objectFit: 'scale-down' as const,
      transform: `scale(${videoScale}) rotate(${videoRotation}deg)`
    }
  }, [videoScale, videoRotation, shouldSwapDimensions, nativeRate])

  async function requestMediaPermissions(resolution?: Resolution): Promise<void> {
    try {
      const isGranted = await checkPermission('camera')
      if (isGranted) {
        setState('success')
        return
      }

      const isSuccess = await requestCameraPermission(resolution)
      setState(isSuccess ? 'success' : 'failed')
    } catch (err) {
      if (err instanceof Error && ['NotAllowedError', 'PermissionDeniedError'].includes(err.name)) {
        setState('failed')
      } else {
        setState('success')
      }
    }
  }

  if (state === 'loading') {
    return <Spin size="large" spinning={true} description={t('camera.tip')} fullscreen />
  }

  if (state === 'failed') {
    return (
      <Result
        status="info"
        title={t('camera.denied')}
        extra={[<h2 className="text-xl text-white">{t('camera.authorize')}</h2>]}
      />
    )
  }

  const videoClassName = clsx(
    'block select-none',
    shouldSwapDimensions ? 'min-h-[640px] min-w-[360px]' : 'min-h-[360px] min-w-[640px]',
    mouseMode === 'relative' ? 'cursor-none' : mouseStyle,
    videoState === 'connected' ? 'opacity-100' : 'opacity-0'
  )

  return (
    <>
      <DeviceModal />

      {videoState === 'connected' && (
        <>
          <Menu />

          {serialState === 'notSupported' && (
            <Alert title={t('serial.notSupported')} type="warning" banner closable />
          )}

          {serialState === 'connected' && (
            <>
              {/* Remount on capture toggle so listeners re-bind to the swapped
                  <video>/<canvas> element (same id, different DOM node). */}
              <Mouse key={captureMode ? 'mouse-canvas' : 'mouse-video'} />
              {isKeyboardEnable && <Keyboard key={captureMode ? 'kbd-canvas' : 'kbd-video'} />}
            </>
          )}
        </>
      )}

      {captureMode ? (
        <canvas id="video" className={videoClassName} style={videoStyle} />
      ) : (
        <video id="video" className={videoClassName} style={videoStyle} autoPlay playsInline />
      )}

      <VirtualKeyboard isBigScreen={isBigScreen} />
      <PasteDialog />

      {/* 预览模式提示：菜单栏只有一个图标，容易看不见；而且键鼠不可用需要明确告知 */}
      {previewMode && videoState === 'connected' && serialState !== 'connected' && (
        <div className="fixed bottom-4 left-1/2 z-[1001] -translate-x-1/2">
          <Alert
            type="info"
            showIcon
            className="shadow-lg"
            title={t('modal.previewBanner', '预览模式：串口未连接，键盘和鼠标不可用')}
            action={
              <button
                type="button"
                className="cursor-pointer rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-500"
                onClick={() => setDeviceModalOpen(true)}
              >
                {t('modal.connectSerial', '连接串口')}
              </button>
            }
          />
        </div>
      )}
    </>
  )
}
