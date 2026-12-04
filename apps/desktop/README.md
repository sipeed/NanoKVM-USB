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

# For MacOS
pnpm build:mac

# For Linux
pnpm build:linux
```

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
