# @audiovibe/pm7: Yamaha RIVAGE PM7 (CSD-R7)

Tasarım `docs/superpowers/specs/2026-12-25-pm7-rpio622-design.md`, plan ve durum `docs/superpowers/plans/2026-12-25-pm7-rpio622.md`. Kılavuz ve fotoğraflar yalnız proje dosyalarında (`50923541.pdf`, `pm7/`, `ekipman/yamaha-pm7/`); depoya koyma.

- `src/layout.ts`: tuvaller fotoğraf pikselinde (köken `PM7_ORIGIN`, `PM7_REAR_ORIGIN`), 24 kablolu jak ve arkadaki yerleri.
- `src/model/state.ts`: saf, sürüm 1; `parsePm7State` bozuk kaydı onarır, aralıkları kırpar. Send'ler sütun dizileri: MIX 1-60, sonra MATRIX 1-24.
- `src/ui/Placeholder.tsx`: geçici, aşama 2'de silinir.
- Demo `pnpm dev` (`?side=rear`). Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
