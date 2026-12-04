#!/usr/bin/env bash
# Build the optional mouse_hook N-API addon used by macOS side-button forwarding.
#
# The addon is optional: without the .node file the app disables side-button
# forwarding and everything else works. A failed addon build therefore does not
# fail the mac package build unless REQUIRE_MOUSE_HOOK=1 is set.
#
# Requires macOS + Xcode command line tools + network (node-addon-api, node-gyp,
# Electron headers). Target architecture can be selected with TARGET_ARCH=x64
# | arm64 | universal (default: host architecture). universal builds arm64 and
# x64 and lipo's them together for the both-arch installer.
set -euo pipefail

cd "$(dirname "$0")"

ADDON_DIR="$(pwd)"
DESKTOP_DIR="$(cd ../.. && pwd)"
OUT_DIR="$DESKTOP_DIR/resources/native"
OUT="$OUT_DIR/mouse_hook.node"

log() { echo "[mouse-hook] $*"; }
# Optional addon: failing to build must not fail the mac package build.
fail_optional() {
  log "$*"
  if [ "${REQUIRE_MOUSE_HOOK:-0}" = "1" ]; then
    log "ERROR: REQUIRE_MOUSE_HOOK=1 but the addon could not be built"
    exit 1
  fi
  log "continuing without the optional side-button addon"
  exit 0
}
skip() { fail_optional "$*"; }

if [ "$(uname -s)" != "Darwin" ]; then
  skip "skipped: macOS only"
fi

if ! command -v xcodebuild >/dev/null 2>&1; then
  skip "skipped: Xcode command line tools not installed"
fi

# Resolve the Electron version from apps/desktop's own dependency tree (pnpm
# links workspace dependencies there). Do not hardcode a relative path into the
# repo root: apps/desktop/node_modules is the correct resolution root.
ELECTRON_VERSION="$(cd "$DESKTOP_DIR" && node -p "require('electron/package.json').version" 2>/dev/null || true)"
if [ -z "$ELECTRON_VERSION" ]; then
  skip "skipped: cannot resolve electron version (run pnpm install first)"
fi

HOST_ARCH="$(uname -m)"
case "$HOST_ARCH" in
  x86_64) HOST_ARCH=x64 ;;
  arm64) HOST_ARCH=arm64 ;;
esac
TARGET_ARCH="${TARGET_ARCH:-$HOST_ARCH}"

log "electron $ELECTRON_VERSION, target arch: $TARGET_ARCH"

# Install node-addon-api without running package scripts. Use the lockfile when
# possible so the repo's package-lock.json is not modified.
if [ -f package-lock.json ]; then
  npm ci --ignore-scripts --no-audit --no-fund >/dev/null 2>&1 || \
    npm install --ignore-scripts --no-audit --no-fund >/dev/null 2>&1 || \
    fail_optional "dependency install failed"
else
  npm install --ignore-scripts --no-audit --no-fund >/dev/null 2>&1 || \
    fail_optional "dependency install failed"
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

build_for_arch() {
  local arch="$1" out="$2"
  npx --yes node-gyp rebuild \
    --target="$ELECTRON_VERSION" \
    --arch="$arch" \
    --dist-url=https://electronjs.org/headers >/dev/null || return 1
  cp build/Release/mouse_hook.node "$out" || return 1
}

build_all() {
  case "$TARGET_ARCH" in
    universal)
      build_for_arch arm64 "$TMP_DIR/arm64.node" || return 1
      build_for_arch x64 "$TMP_DIR/x64.node" || return 1
      lipo -create -output "$TMP_DIR/mouse_hook.node" "$TMP_DIR/arm64.node" "$TMP_DIR/x64.node" || return 1
      ;;
    *)
      build_for_arch "$TARGET_ARCH" "$TMP_DIR/mouse_hook.node" || return 1
      ;;
  esac

  mkdir -p "$OUT_DIR" || return 1
  cp "$TMP_DIR/mouse_hook.node" "$OUT" || return 1
  log "built: $OUT"
}

build_all || fail_optional "build failed"
