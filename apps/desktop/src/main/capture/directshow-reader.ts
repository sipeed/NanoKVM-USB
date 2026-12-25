// The helper sends a 100 ns frame interval, then exactly one packed YUY2
// frame per 'R'. Pipeline one read alongside one renderer draw. When the
// renderer stalls, stop reading and let the helper drop stale camera frames.
export class DirectShowReader {
  private fps = 0
  private started = false
  private buffer = new ArrayBuffer(4)
  private filled = 0
  private busy = false
  private pending = false
  private readonly size: number
  private readonly request: () => void
  private readonly ready: (fps: number) => void
  private readonly post: (frame: ArrayBuffer) => void

  constructor(
    size: number,
    request: () => void,
    ready: (fps: number) => void,
    post: (frame: ArrayBuffer) => void
  ) {
    this.size = size
    this.request = request
    this.ready = ready
    this.post = post
  }

  receive(chunk: Uint8Array): void {
    if (this.pending || this.filled + chunk.length > this.buffer.byteLength) {
      throw new Error('Unexpected DirectShow pipe data')
    }
    new Uint8Array(this.buffer, this.filled, chunk.length).set(chunk)
    this.filled += chunk.length
    if (this.filled !== this.buffer.byteLength) return
    if (!this.fps) {
      const interval = new DataView(this.buffer).getUint32(0, true)
      const fps = 10_000_000 / interval
      if (![30, 60].some((rate) => Math.abs(fps - rate) < 0.15))
        throw new Error('Unexpected DirectShow frame interval')
      this.fps = fps
      this.next()
    } else if (this.busy) {
      this.pending = true
    } else {
      this.send()
    }
  }

  ack(): void {
    if (!this.busy) return
    this.busy = false
    if (this.pending) this.send()
  }

  private send(): void {
    this.pending = false
    if (!this.started) {
      this.ready(this.fps)
      this.started = true
    }
    this.busy = true
    this.post(this.buffer)
    this.next()
  }

  private next(): void {
    this.filled = 0
    this.buffer = new ArrayBuffer(this.size)
    this.request()
  }
}
