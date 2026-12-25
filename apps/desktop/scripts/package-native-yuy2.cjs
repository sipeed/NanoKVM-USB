const { execFileSync } = require('node:child_process')
const { copyFile, mkdir } = require('node:fs/promises')
const { join } = require('node:path')
const { Arch } = require('electron-builder')

module.exports = async ({ appOutDir, arch, electronPlatformName }) => {
  if (electronPlatformName !== 'win32' || arch !== Arch.x64) return

  execFileSync(process.execPath, [join(__dirname, 'build-native-yuy2.mjs')], { stdio: 'inherit' })
  // The Windows signer checks bundled EXEs in app.asar.unpacked.
  const destination = join(appOutDir, 'resources', 'app.asar.unpacked', 'native')
  await mkdir(destination, { recursive: true })
  await copyFile(
    join(__dirname, '..', 'out', 'native-yuy2', 'Release', 'nanokvm-yuy2.exe'),
    join(destination, 'nanokvm-yuy2.exe')
  )
}
