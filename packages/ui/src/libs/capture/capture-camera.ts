// Renderer-side controller for the uncompressed-capture path. Mirrors the
// shape of libs/media/camera.ts (open/close/isOpen) but, instead of a MediaStream
// on a <video>, it drives a WebGL <canvas> fed raw YUY2 frames from the main
// process over a MessagePort.
import { getPlatform } from '@/services'

import { YuvRenderer } from './yuv-renderer'

type OpenOptions = {
  canvas: HTMLCanvasElement
  width: number
  height: number
  fps: number
  prefer60?: boolean
  onNativeRate?: (fps: number | undefined) => void
  deviceName?: string
  sharpness?: number
  onError?: (msg: string) => void
}

type FrameMessage = {
  seq: number
  emitAbs: number
  width: number
  height: number
  buf: ArrayBuffer
}

let nextRequestId = 0

class CaptureCamera {
  private renderer: YuvRenderer | null = null
  private port: MessagePort | null = null
  private canvas: HTMLCanvasElement | null = null
  private onPortMessage: ((e: MessageEvent) => void) | null = null
  private onError?: (msg: string) => void
  private offError: (() => void) | null = null
  private open_ = false
  private latestFrame: Uint8Array | null = null
  private frameDirty = false
  private rafId = 0
  private sharpness = 0.5
  // open()/close() are serialized so a cleanup close and the next open (or a
  // second close from the other effect) never interleave: the main process
  // only releases the capture device once its child process has exited, and a
  // concurrent stop used to resolve immediately and let getUserMedia race it.
  private queue: Promise<void> = Promise.resolve()

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation, operation)
    this.queue = result.then(
      () => undefined,
      () => undefined
    )
    return result
  }

  open(opts: OpenOptions): Promise<void> {
    return this.enqueue(() => this.doOpen(opts))
  }

  close(): Promise<void> {
    return this.enqueue(() => this.doClose())
  }

  private async doOpen(opts: OpenOptions): Promise<void> {
    await this.doClose()
    this.canvas = opts.canvas
    this.onError = opts.onError
    if (opts.sharpness !== undefined) this.sharpness = opts.sharpness
    const requestId = ++nextRequestId

    const capture = getPlatform().capture
    if (!capture) throw new Error('Uncompressed capture is not supported on this platform')
    this.offError = capture.onError(this.handleError)

    // Receive the transferred MessagePort forwarded by the preload. Match on
    // requestId — a port from a superseded start request must not be attached.
    const portReceived = new Promise<void>((resolve) => {
      this.onPortMessage = (e: MessageEvent): void => {
        // Only accept the port forwarded by our own preload into this window.
        if (e.source !== window) return
        if (!e.data || e.data.type !== 'capture-port') return
        if (!e.ports || e.ports.length === 0) return
        if (e.data.meta?.requestId !== requestId) {
          // port from a superseded start request
          e.ports[0]?.close()
          return
        }
        window.removeEventListener('message', this.onPortMessage as EventListener)
        this.onPortMessage = null
        this.attachPort(e.ports[0], e.data.meta.width, e.data.meta.height, !!e.data.meta.nativeFps)
        opts.onNativeRate?.(e.data.meta.nativeFps)
        resolve()
      }
      window.addEventListener('message', this.onPortMessage as EventListener)
    })

    try {
      await capture.start({
        deviceName: opts.deviceName,
        width: opts.width,
        height: opts.height,
        fps: opts.fps,
        prefer60: opts.prefer60,
        requestId
      })
    } catch (err) {
      await this.doClose()
      throw err
    }
    await portReceived

    this.open_ = true
  }

  private attachPort(
    port: MessagePort,
    width: number,
    height: number,
    fullRange709: boolean
  ): void {
    if (!this.canvas) {
      this.handleError('capture canvas not found')
      return
    }
    this.renderer = new YuvRenderer()
    if (!this.renderer.init(this.canvas, width, height, fullRange709)) {
      this.handleError('WebGL2 unavailable')
      return
    }
    this.renderer.setSharpness(this.sharpness)
    this.port = port
    const frameBytes = width * height * 2
    port.onmessage = (e: MessageEvent<FrameMessage>): void => {
      // Never feed the renderer a frame whose size doesn't match the texture
      // it was configured with: interpreting a different resolution's rows
      // as this width produces wrapped/tiled garbage instead of an error.
      if (e.data.width !== width || e.data.height !== height) return
      const frame = new Uint8Array(e.data.buf)
      if (frame.length !== frameBytes) return
      this.latestFrame = frame
      this.frameDirty = true
    }
    port.start()

    // Render in sync with the compositor. Drawing on message arrival (outside
    // requestAnimationFrame) with preserveDrawingBuffer:false shows a black
    // canvas — the buffer is cleared before it's composited. Only draw when a
    // new frame arrived, and ack it afterwards so main sends the next one —
    // this paces delivery to what we can actually render (see backpressure
    // note in main/capture/engine.ts).
    const loop = (): void => {
      if (this.frameDirty && this.latestFrame && this.renderer && this.port) {
        this.renderer.render(this.latestFrame)
        this.frameDirty = false
        this.port.postMessage(1)
      }
      this.rafId = requestAnimationFrame(loop)
    }
    this.rafId = requestAnimationFrame(loop)
  }

  private async doClose(): Promise<void> {
    if (this.offError) {
      this.offError()
      this.offError = null
    }

    // Wait for the main process to stop the capture child process: it keeps the
    // UVC device busy until then, and reopening getUserMedia too early fails.
    try {
      await getPlatform().capture?.stop()
    } catch (err) {
      console.error('capture stop failed:', err)
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId)
      this.rafId = 0
    }
    this.latestFrame = null
    this.frameDirty = false
    if (this.onPortMessage) {
      window.removeEventListener('message', this.onPortMessage as EventListener)
      this.onPortMessage = null
    }
    if (this.port) {
      this.port.onmessage = null
      this.port.close()
      this.port = null
    }
    if (this.renderer) {
      this.renderer.dispose()
      this.renderer = null
    }
    this.canvas = null
    this.open_ = false
  }

  isOpen(): boolean {
    return this.open_
  }

  setSharpness(value: number): void {
    this.sharpness = value
    this.renderer?.setSharpness(value)
  }

  private handleError = (...args: unknown[]): void => {
    const text = args.find((a) => typeof a === 'string') as string | undefined
    this.onError?.(text || 'capture error')
  }
}

export const captureCamera = new CaptureCamera()
