// Structural validation for packages/ui/src/libs/keyboard/layouts.generated.ts
// Run with: pnpm check:layouts  (requires Node >= 24 for TS type stripping)
import { GENERATED_LAYOUTS } from '../../packages/ui/src/libs/keyboard/layouts.generated.ts'

const HID_MIN = 0x04
const HID_MAX = 0x64
const errors = []
const layoutIds = Object.keys(GENERATED_LAYOUTS)

for (const [id, layout] of Object.entries(GENERATED_LAYOUTS)) {
  if (!layout || typeof layout.name !== 'string' || !layout.name) {
    errors.push(`${id}: missing name`)
  }
  if (!layout.map || typeof layout.map !== 'object') {
    errors.push(`${id}: missing map`)
    continue
  }
  for (const [char, mapping] of Object.entries(layout.map)) {
    if (!mapping || typeof mapping.code !== 'number') {
      errors.push(`${id}: ${JSON.stringify(char)} has no numeric HID code`)
      continue
    }
    if (mapping.code < HID_MIN || mapping.code > HID_MAX) {
      errors.push(`${id}: ${JSON.stringify(char)} HID code out of range: ${mapping.code}`)
    }
    for (const flag of ['shift', 'altGr', 'deadKey']) {
      if (mapping[flag] !== undefined && typeof mapping[flag] !== 'boolean') {
        errors.push(`${id}: ${JSON.stringify(char)} ${flag} must be boolean`)
      }
    }
  }
}

// Every printable ASCII character must exist in the US table (legacy behaviour).
const US_PRINTABLE_ASCII = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i))
const usMissing = US_PRINTABLE_ASCII.filter((char) => !GENERATED_LAYOUTS.us?.map?.[char])
if (usMissing.length > 0) {
  errors.push(`us: missing printable ASCII: ${usMissing.join(' ')}`)
}

if (errors.length > 0) {
  console.error(`layout validation failed (${errors.length} issue(s)):`)
  for (const error of errors) console.error('  - ' + error)
  process.exit(1)
}

console.log(`layout validation OK: ${layoutIds.length} layouts, us covers printable ASCII`)
