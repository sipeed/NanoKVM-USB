import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

if (process.platform !== 'win32' || process.arch !== 'x64') {
  throw new Error('Build the Native YUY2 helper in the Windows x64 Node.js environment.')
}

let cmake = 'cmake.exe'
if (spawnSync(cmake, ['--version'], { stdio: 'ignore' }).status !== 0) {
  const vswhere = join(
    process.env['ProgramFiles(x86)'],
    'Microsoft Visual Studio',
    'Installer',
    'vswhere.exe'
  )
  const result = spawnSync(
    vswhere,
    [
      '-latest',
      '-products',
      '*',
      '-requires',
      'Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
      '-property',
      'installationPath'
    ],
    { encoding: 'utf8' }
  )
  const installation = result.stdout?.trim()
  cmake =
    installation &&
    join(
      installation,
      'Common7',
      'IDE',
      'CommonExtensions',
      'Microsoft',
      'CMake',
      'CMake',
      'bin',
      'cmake.exe'
    )
  if (!cmake || !existsSync(cmake))
    throw new Error('CMake and the MSVC x64 build tools are required.')
}

const source = fileURLToPath(new URL('../native/windows', import.meta.url))
const output = fileURLToPath(new URL('../out/native-yuy2', import.meta.url))
for (const args of [
  ['-S', source, '-B', output, '-A', 'x64'],
  ['--build', output, '--config', 'Release']
]) {
  const { status, error } = spawnSync(cmake, args, { stdio: 'inherit' })
  if (error) throw error
  if (status !== 0) process.exit(status ?? 1)
}
