# @audiovibe/pm7: Yamaha RIVAGE PM7 (CSD-R7)

Tasarım `docs/superpowers/specs/2026-12-25-pm7-rpio622-design.md`, plan ve durum `docs/superpowers/plans/2026-12-25-pm7-rpio622.md`. Kılavuz ve fotoğraflar yalnız proje dosyalarında (`50923541.pdf`, `pm7/`, `ekipman/yamaha-pm7/`); depoya koyma.

- `src/layout.ts`: tuvaller fotoğraf pikselinde (köken `PM7_ORIGIN`, `PM7_REAR_ORIGIN`), 24 kablolu jak ve arkadaki yerleri.
- `src/model/state.ts`: saf, sürüm 1; `parsePm7State` bozuk kaydı onarır, aralıkları kırpar. Send'ler sütun dizileri: MIX 1-60, sonra MATRIX 1-24.
- Ön görünüm (`ui/Front.tsx`): `ui/geo.ts` fotoğrafın perspektifi (`X(u, y)`: şeridin yeri yüksekliğe göre), `ui/Body.tsx` değişmeyen çizim, `ui/parts.tsx` tuş, knob, LCD, ışık halkası, `ui/Screens.tsx` iki dokunmatik ekran. Hepsi durumdan (`state`) ve sayaçlardan (`meters.ts`) çizilir.
- Arka (`ui/Rear.tsx`, `ui/rearParts.tsx`, kartlar `ui/RearCards.tsx`): jaklar tıklanır, fiş çizilir.
- Fotoğraf yok; logolar ve SILK imzası `ui/logos.ts` (potrace).
- Karşılaştırma: `pnpm dev` + `?photo` (her ışık fotoğraftaki gibi, `photo.ts`) ya da `?side=rear`; ekran görüntüsü 1:1 fotoğraf kırpıntısıyla aynı tuvaldedir. Görseller `ekipman/yamaha-pm7/karsilastirma-*.png`.
- Bilerek farklı: `?photo`'da INPUT A yanar (bir kanal hep A ya da B'yi çalar); ekrandaki değerler panelin LCD'leriyle aynıdır (Yamaha'nın fotoğrafında ekran ile LCD'ler birbirini tutmuyor); INSERT yuvaları plug-in aşamasına (7) kadar BLANK.
- Demo `pnpm dev` (`?side=rear`). Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
