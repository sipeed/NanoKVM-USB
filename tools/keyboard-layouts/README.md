# Keyboard layout data

`packages/ui/src/libs/keyboard/layouts.generated.ts` is a data table of 76
keyboard layouts used by the layout-aware paste/login-helper feature. It was
imported from XKB (`xkeyboard-config`) key symbols and mapped to USB HID usage
IDs. The original out-of-tree generator script was **not** committed with the
table, so it cannot currently be regenerated reproducibly from this repository.

## Known limitations (as of the mergeall review)

- Dead keys (`deadKey`) are not emitted by the table. Characters that are
  produced through dead keys on some layouts (e.g. `^`, `` ` ``, `´` on
  `de`/`es`) are therefore missing and the paste/login-helper now **fails fast**
  instead of silently dropping characters.
- Some mappings use XKB logical positions that do not match the same physical
  key under a Windows layout. Verified problem reports: `gb` `@ [ ] { } \ |`,
  `it`/`latam` `@`, `es` `[ ] { } \`. The `us` table matches the legacy table.
- Non-US layouts are marked experimental in Settings → Keyboard.

## Validation

```bash
pnpm check:layouts
```

`validate.mjs` checks structural invariants (HID code ranges, flags, duplicate
layout ids) and reports missing printable-ASCII characters for `us`. Run it
whenever the table is edited.

## Regenerating (TODO)

A proper generator needs to:

1. parse `xkeyboard-config` symbols for each layout/variant, including levels
   (Shift / AltGr) and dead-key entries;
2. convert evdev keycodes to USB HID usage IDs (including the non-alpha keys);
3. prefer Windows-compatible physical positions where XKB and Windows differ;
4. emit the same `GENERATED_LAYOUTS` structure and be checked in as the source
   of truth.

Until then, fix reported mappings by hand and keep the fail-fast behaviour in
`packages/ui/src/libs/keyboard/typing.ts` so wrong/partial input cannot be sent.
