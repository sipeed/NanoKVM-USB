#!/usr/bin/env bash
# Build the macOS uncompressed-capture helper.
#
# TARGET_ARCH controls the output architecture:
#   host      (default) try a universal arm64+x86_64 binary, fall back to host
#   universal strictly build arm64+x86_64 (fails if cross-compiling fails)
#   x64       strictly build x86_64 (for the x64 installer)
#   arm64     strictly build arm64
#
# The mac package scripts pass x64/arm64/universal so an installer never ships
# a helper of the wrong architecture; a plain `pnpm build:mac` on the current
# host gets a universal binary when possible.
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v swiftc >/dev/null 2>&1; then
  echo "[capture] swiftc not found; build it on macOS with Xcode command line tools" >&2
  exit 1
fi

OUT_DIR="../resources"
OUT="$OUT_DIR/nanokvm-capture"
mkdir -p "$OUT_DIR"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

SDK="$(xcrun --sdk macosx --show-sdk-path 2>/dev/null || true)"

# swiftc target triple suffix
swift_triple() {
  case "$1" in
    arm64) echo "arm64-apple-macos12" ;;
    x64) echo "x86_64-apple-macos12" ;;
    *) echo "ERROR: unknown arch $1" >&2; exit 1 ;;
  esac
}

compile() {
  local arch="$1" out="$2" triple
  triple="$(swift_triple "$arch")"
  if [ -n "$SDK" ]; then
    swiftc -O -sdk "$SDK" -target "$triple" -o "$out" nanokvm-capture.swift
  else
    swiftc -O -target "$triple" -o "$out" nanokvm-capture.swift
  fi
}

build_universal() {
  compile arm64 "$TMP_DIR/arm64" || return 1
  compile x64 "$TMP_DIR/x64" || return 1
  lipo -create -output "$OUT" "$TMP_DIR/arm64" "$TMP_DIR/x64" || return 1
  echo "[capture] built universal helper: $OUT"
}

build_host() {
  local host
  host="$(uname -m)"
  case "$host" in
    arm64) build_arch=arm64 ;;
    x86_64) build_arch=x64 ;;
    *) echo "[capture] ERROR: unsupported host arch $host" >&2; exit 1 ;;
  esac
  compile "$build_arch" "$OUT"
  echo "[capture] built host ($build_arch) helper: $OUT"
}

TARGET_ARCH="${TARGET_ARCH:-host}"

case "$TARGET_ARCH" in
  universal)
    build_universal
    ;;
  x64 | arm64)
    compile "$TARGET_ARCH" "$OUT"
    echo "[capture] built $TARGET_ARCH helper: $OUT"
    ;;
  host | "")
    # Prefer universal (works in both installers); fall back to the host arch,
    # which matches electron-builder's default arch for `pnpm build:mac`.
    if ! build_universal; then
      echo "[capture] universal build unavailable; building for host architecture" >&2
      build_host
    fi
    ;;
  *)
    echo "[capture] ERROR: TARGET_ARCH must be host|universal|x64|arm64 (got $TARGET_ARCH)" >&2
    exit 1
    ;;
esac

chmod +x "$OUT"
