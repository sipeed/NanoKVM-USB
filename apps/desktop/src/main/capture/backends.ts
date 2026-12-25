// Platform backends for the uncompressed-capture engine. Each backend
// enumerates devices/modes and provides the command for a capture process
// that writes raw yuyv422 (YUY2) frames to stdout.
//
//  - macOS: bundled nanokvm-capture Swift helper (native AVFoundation —
//    ffmpeg's avfoundation input silently freezes on >=1080p uncompressed
//    frames). Reports the actually-delivered dimensions via a stderr META
//    line (awaitMeta).
//  - Windows: bundled DirectShow helper for NanoKVM 1080p, otherwise FFmpeg.
//  - Linux: system ffmpeg with V4L2 (devices are addressed by /dev/videoN).
import { execFile } from 'child_process'
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'

import type { Backend, Mode, ResolvedCapture, StreamSpec } from './engine'

function ffmpegPath(): string {
  const candidates = [
    process.env.FFMPEG_PATH,
    '/opt/homebrew/bin/ffmpeg',
    '/usr/local/bin/ffmpeg',
    '/usr/bin/ffmpeg',
    '/snap/bin/ffmpeg'
  ].filter(Boolean) as string[]
  return candidates.find((p) => existsSync(p)) || 'ffmpeg'
}

type ExecResult = { stdout: string; stderr: string; error?: Error }

function execStderrResult(command: string, args: string[]): Promise<ExecResult> {
  return new Promise((resolve) => {
    execFile(command, args, { timeout: 15000, windowsHide: true }, (error, stdout, stderr) => {
      resolve({ stdout: stdout || '', stderr: stderr || '', error: error ?? undefined })
    })
  })
}

function execStderr(command: string, args: string[]): Promise<string> {
  return execStderrResult(command, args).then((result) => result.stderr)
}

function tail(text: string, lines = 4): string {
  return text.trim().split('\n').slice(-lines).join(' | ')
}

const LOW_LATENCY_ARGS = [
  '-hide_banner',
  '-loglevel',
  'error',
  '-fflags',
  'nobuffer',
  '-flags',
  'low_delay'
]
const RAW_OUT_ARGS = ['-pix_fmt', 'yuyv422', '-f', 'rawvideo', '-']

// ---------------------------------------------------------------- macOS ----

const HELPER_CANDIDATES = [
  process.env.NANOKVM_CAPTURE_PATH,
  // packaged: resources/ is asarUnpacked (binaries can't execute from asar)
  join(__dirname, '../../resources/nanokvm-capture').replace('app.asar', 'app.asar.unpacked')
].filter(Boolean) as string[]

function helperPath(): string {
  const p = HELPER_CANDIDATES.find((c) => existsSync(c))
  if (!p) throw new Error('nanokvm-capture helper not found (build it with pnpm build:capture)')
  return p
}

type HelperFormat = { pixfmt: string; width: number; height: number; fps: number[] }
type HelperDevice = { name: string; formats: HelperFormat[] }

type HelperList = { devices: HelperDevice[]; diagnostics: string }

/**
 * List devices through the native helper. Helper failures are surfaced instead
 * of being silently turned into "no capture device found": the helper writes a
 * DIAG line to stderr (camera permission / raw device list) when no external
 * device is found, and that is the fastest way to tell permission from cabling.
 */
function helperList(): Promise<HelperList> {
  return new Promise((resolve, reject) => {
    let command: string
    try {
      command = helperPath()
    } catch (err) {
      reject(err)
      return
    }

    execFile(command, ['list'], { timeout: 15000 }, (err, stdout, stderr) => {
      const diagnostics = (stderr || '')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('DIAG ') || line.startsWith('ERROR '))
        .join(' | ')

      if (err) {
        reject(
          new Error(`nanokvm-capture helper failed (${command}): ${diagnostics || err.message}`)
        )
        return
      }

      try {
        const parsed = JSON.parse(stdout) as { devices?: HelperDevice[] }
        resolve({ devices: parsed.devices ?? [], diagnostics })
      } catch {
        reject(
          new Error(
            `nanokvm-capture helper returned invalid JSON (${command}): ${(stdout || '').slice(0, 200)}`
          )
        )
      }
    })
  })
}

const darwin: Backend = {
  async listDevices() {
    const { devices, diagnostics } = await helperList()
    if (devices.length === 0) {
      const hint = diagnostics.includes('"cameraAuth":"denied"')
        ? 'Camera permission is denied: allow NanoKVM-USB in System Settings > Privacy & Security > Camera'
        : 'no external USB/HDMI capture device was reported (is the capture card plugged in?)'
      throw new Error(
        `no capture device found on macOS: ${hint}${diagnostics ? ` [${diagnostics}]` : ''}`
      )
    }
    return devices.map((d) => ({ id: d.name, name: d.name }))
  },

  async listModes(id: string) {
    const device = (await helperList()).devices.find((d) => d.name === id)
    const modes = new Map<string, Mode>()
    for (const f of device?.formats ?? []) {
      if (f.pixfmt !== 'yuvs') continue
      const key = `${f.width}x${f.height}`
      const mode = modes.get(key) || { width: f.width, height: f.height, fps: [] }
      for (const v of f.fps) if (v && !mode.fps.includes(v)) mode.fps.push(v)
      modes.set(key, mode)
    }
    return [...modes.values()]
  },

  streamSpec(r: ResolvedCapture): StreamSpec {
    return {
      command: helperPath(),
      args: [
        'stream',
        '--device',
        r.device,
        '--width',
        String(r.width),
        '--height',
        String(r.height),
        '--fps',
        String(r.fps)
      ],
      awaitMeta: true
    }
  }
}

// -------------------------------------------------------------- Windows ----

function directShowHelper(): string | undefined {
  if (process.arch !== 'x64' || process.env.FFMPEG_PATH) return
  const path = __dirname.includes('app.asar')
    ? join(process.resourcesPath, 'app.asar.unpacked', 'native', 'nanokvm-yuy2.exe')
    : join(__dirname, '../native-yuy2/Release/nanokvm-yuy2.exe')
  return existsSync(path) ? path : undefined
}

const dshow: Backend = {
  async listDevices() {
    const helper = directShowHelper()
    if (helper) {
      // Only devices matching the NanoKVM VID/PID can use the native path.
      const { stdout, error } = await execStderrResult(helper, ['--list'])
      if (error) throw new Error('Could not enumerate DirectShow devices')
      return stdout
        .split(/\r?\n/)
        .filter((line) => line.length > 1)
        .map((line) => ({
          id: line.slice(1),
          name: line.slice(1),
          native: line.startsWith('+')
        }))
    }
    const command = ffmpegPath()
    const result = await execStderrResult(command, [
      '-hide_banner',
      '-list_devices',
      'true',
      '-f',
      'dshow',
      '-i',
      'dummy'
    ])
    if (result.error) {
      throw new Error(
        `cannot run ffmpeg (${command}): ${result.error.message}. Install ffmpeg or set FFMPEG_PATH.`
      )
    }
    const devices: { id: string; name: string }[] = []
    for (const m of result.stderr.matchAll(/"(.+?)"\s+\(video\)/g)) {
      devices.push({ id: m[1], name: m[1] })
    }
    if (devices.length === 0) {
      throw new Error(
        `no DirectShow video device found (ffmpeg: ${command}). Connect the capture card. ${tail(result.stderr)}`
      )
    }
    return devices
  },

  async listModes(id: string) {
    const stderr = await execStderr(ffmpegPath(), [
      '-hide_banner',
      '-list_options',
      'true',
      '-f',
      'dshow',
      '-i',
      `video=${id}`
    ])
    const modes = new Map<string, Mode>()
    for (const m of stderr.matchAll(/pixel_format=yuyv422.*?max s=(\d+)x(\d+) fps=([\d.]+)/g)) {
      const width = Number(m[1])
      const height = Number(m[2])
      const fps = Number(m[3])
      const key = `${width}x${height}`
      const mode = modes.get(key) || { width, height, fps: [] }
      if (fps && !mode.fps.includes(fps)) mode.fps.push(fps)
      modes.set(key, mode)
    }
    return [...modes.values()]
  },

  streamSpec(r: ResolvedCapture): StreamSpec {
    if (r.native) {
      const command = directShowHelper()
      if (!command) throw new Error('DirectShow helper unavailable')
      return { command, args: ['--pipe', r.device, String(r.fps)], awaitMeta: false, pull: true }
    }
    return {
      command: ffmpegPath(),
      args: [
        ...LOW_LATENCY_ARGS,
        '-f',
        'dshow',
        '-rtbufsize',
        '128M',
        '-pixel_format',
        'yuyv422',
        '-video_size',
        `${r.width}x${r.height}`,
        '-framerate',
        String(r.fps),
        '-i',
        `video=${r.device}`,
        // DirectShow may ignore an unsupported -video_size and keep the
        // device's current format, so the raw frames would not match the
        // dimensions the engine was told to expect (the frame splitter then
        // reinterprets rows and the picture turns into wrapped strips).
        // Force the output size to the resolved one; ffmpeg only inserts a
        // scale filter when the negotiated input differs.
        '-s',
        `${r.width}x${r.height}`,
        ...RAW_OUT_ARGS
      ],
      awaitMeta: false
    }
  }
}

// ---------------------------------------------------------------- Linux ----

const v4l2: Backend = {
  async listDevices() {
    let nodes: string[] = []
    try {
      nodes = readdirSync('/dev').filter((f) => /^video\d+$/.test(f))
    } catch {
      /* no /dev access */
    }
    nodes.sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)))
    if (nodes.length === 0) {
      throw new Error(
        'no /dev/video* device found (V4L2). Connect the USB capture card and check `ls /dev/video*`.'
      )
    }
    return nodes.map((node) => {
      let name = node
      try {
        name = readFileSync(`/sys/class/video4linux/${node}/name`, 'utf8').trim()
      } catch {
        /* sysfs name unavailable */
      }
      return { id: `/dev/${node}`, name: `${name} (/dev/${node})` }
    })
  },

  async listModes(id: string) {
    // "[video4linux2 ...] Raw : yuyv422 : YUYV 4:2:2 : 640x480 1280x720 ..."
    const stderr = await execStderr(ffmpegPath(), [
      '-hide_banner',
      '-f',
      'v4l2',
      '-list_formats',
      'all',
      '-i',
      id
    ])
    const modes: Mode[] = []
    const line = stderr.split('\n').find((l) => l.includes('yuyv422'))
    if (line) {
      for (const m of line.matchAll(/(\d+)x(\d+)/g)) {
        // fps per size isn't listed here; the driver clamps to what it supports
        modes.push({ width: Number(m[1]), height: Number(m[2]), fps: [] })
      }
    }
    return modes
  },

  streamSpec(r: ResolvedCapture): StreamSpec {
    return {
      command: ffmpegPath(),
      args: [
        ...LOW_LATENCY_ARGS,
        '-f',
        'v4l2',
        '-input_format',
        'yuyv422',
        '-video_size',
        `${r.width}x${r.height}`,
        '-framerate',
        String(r.fps),
        '-i',
        r.device,
        // See the DirectShow note: V4L2 drivers can clamp/negotiate a
        // different size than -video_size, so guarantee the raw frame size.
        '-s',
        `${r.width}x${r.height}`,
        ...RAW_OUT_ARGS
      ],
      awaitMeta: false
    }
  }
}

export function pickBackend(): Backend {
  if (process.platform === 'darwin') return darwin
  if (process.platform === 'win32') return dshow
  return v4l2
}
