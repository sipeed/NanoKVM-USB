# NanoKVM-USB Desktop

This is the NanoKVM-USB desktop version project.

## Development

```shell
cd desktop
pnpm install
pnpm start
```

## Compile

```shell
# For Windows
pnpm build:win

# For MacOS (also builds the universal uncompressed-capture helper
# and, when Xcode CLI tools are available, the optional side-button addon)
pnpm build:mac

# Build the capture helper alone (arm64 + x86_64 universal binary)
pnpm build:capture

# For Linux
pnpm build:linux
```

## Uncompressed capture (experimental)

Video → "Uncompressed (exp.)" bypasses `getUserMedia` (which Chromium forces to
MJPEG at 1080p) and captures raw YUY2 frames instead. Requirements:

- **macOS**: the bundled `resources/nanokvm-capture` helper (`pnpm build:capture`)
  and Camera permission for NanoKVM-USB in System Settings → Privacy & Security →
  Camera. Only external USB/HDMI capture devices are offered; the Mac's built-in
  camera is intentionally excluded.
- **Windows x64**: packaged builds include a DirectShow helper for NanoKVM
  (345F:2131) at 1920×1080. No FFmpeg installation is needed for this path.
  Other devices, resolutions and architectures use system FFmpeg with DirectShow.
  Set `FFMPEG_PATH` to a valid FFmpeg executable to use the original backend.
- **Linux**: a system `ffmpeg` with V4L2 support plus read access to
  `/dev/video*`.

For Windows x64 builds, install Visual Studio C++ desktop tools, Windows SDK
and CMake 3.24+ with a Visual Studio generator. From `apps/desktop`, run
`pnpm build:native-yuy2` before `pnpm dev`. Windows x64 packaging builds the
helper automatically. Run `node --test scripts/directshow-reader.test.mjs`
and `ctest --test-dir out/native-yuy2 -C Release` to check frame delivery and packing.

To test, close other capture apps, select 1920×1080, then enable uncompressed
capture in Video. With a matching device, verify YUY2 at 30 fps, select 60 fps
and switch back. The displayed rate comes from the connected DirectShow media
type, not a rendering benchmark. If 60 fps fails to start, the app retries 30.
Check fine colored text at 100%, keyboard and mouse response, and that switching
back releases the device. The helper assumes full-range BT.709 and requires a
unique device name. Use USB 3 for 1080p60. Performance varies with the host.

Troubleshooting when enabling the mode reports "no capture device found":

1. macOS: run `resources/nanokvm-capture list` — a `DIAG {...}` line on stderr
   lists the camera authorization status and every video device the system
   reports (name + transport). If `cameraAuth` is not `authorized`, grant camera
   permission to the app.
2. Windows: run `nanokvm-yuy2.exe --list` (a leading + marks matching hardware), or `ffmpeg -list_devices true -f dshow -i dummy` for FFmpeg.
3. Linux: `ffmpeg -f v4l2 -list_formats all -i /dev/video0` and `ls /dev/video*`.

The error toast/log now includes the capture backend's diagnosis (permission,
missing ffmpeg, empty device list) instead of a bare "no capture device found".

## MacOS w/Logi Options+ Mouse Side-Button Support (optional)

On macOS running Logi Options+, the app can optionally forward mouse side
buttons to the KVM target as `BTN_SIDE`/`BTN_EXTRA` HID reports, driven by a
native CGEventTap addon in `native/macos/`. **This path is specifically for
users running Logitech Options+** with the side buttons mapped to back/forward
navigation — the default rules match the gesture events LO+ emits in that
configuration.

The app runs fine without this — if the addon isn't built, side-button
forwarding is silently disabled and everything else works normally.

### Building the addon

`pnpm build:mac` / `pnpm build:mac-full` build it automatically (skipped with a
warning when Xcode command line tools are missing). To build it alone:

```shell
pnpm build:mouse-hook
```

The script installs `node-addon-api`, rebuilds `native/macos` against Electron's
Node headers and copies the result to `resources/native/mouse_hook.node` (which
is asar-unpacked when packaging). Set `TARGET_ARCH=x64|arm64|universal` to pick
the arch (default: host); the `build:mac-*` scripts set it automatically and
`build:mac-full` builds a universal addon.

The addon is optional: if the build tools or network are unavailable, the
script warns and the mac package is built without side-button forwarding.
Set `REQUIRE_MOUSE_HOOK=1` to make a failed addon build fail the package.

### Customizing the rule set

Which events get mapped is driven by a declarative rule file. The shipped
defaults target Logi Options+ back/forward gestures — see
[`resources/side-button-rules.default.json`](resources/side-button-rules.default.json)
for the schema.

To override, drop a `side-button-rules.json` into the app's `userData`
directory (`~/Library/Application Support/nanokvm-usb/` on macOS):

```json
[
  {
    "name": "My custom rule",
    "eventType": 29,
    "fields": [
      { "field": 132, "equals": 4 },
      { "field": 115, "equals": [4, 8] }
    ],
    "emit": "side"
  }
]
```

Each rule matches a single `CGEventType` plus zero or more field-equality
checks (integer fields only; `equals` accepts a value or array of values).
First matching rule wins; non-matching events pass through untouched.
