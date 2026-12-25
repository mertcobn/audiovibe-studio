# @audiovibe/rpio622: Yamaha RPio622

PM7'nin I/O rack'i. Tasarım ve plan PM7 ile ortak: `docs/superpowers/specs/2026-12-25-pm7-rpio622-design.md`, `docs/superpowers/plans/2026-12-25-pm7-rpio622.md` (aşama 9). Kartlar fotoğraftaki gibi sabit: RY 1-4 mic/line, RY 5 çıkış, RY 6 AES/EBU.

- `src/layout.ts`: tuvaller fotoğraf pikselinde, 96 jak. `src/model/state.ts`: güç A/B, +48V MASTER, menü, 64 head amp (gain, +48V, GC, Silk).
- Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
