# Rio3224-D (audiovibe studio cihazı)

Yamaha Rio3224-D Dante I/O rack'in birebir görünümü. Yalnız Rio3224-D: D2, D3 ve Rio1608 burada yok.
Bu klasörde çalışırken yalnızca bu klasörü ve `packages/devices/cl5/CLAUDE.md`'deki "birebir konsol" kurallarını oku.

## Kurallar
- Görünüm gerçek cihazdır: gerçekte olmayan hiçbir şey eklenmez. Emin olunmayan her şey `TODO(verify)` ile işaretlenir.
- Çizim SVG, stil düz CSS (`src/ui/rio.css`). Bütün kurallar `.rio-root` altında; `:root`, `html`, `body` kuralı yazılmaz.
- Referans fotoğraflar depoya konmaz (telif). Dışarıdan resim, logo dosyası kullanılmaz; "YAMAHA" düz metin.
- Kod ve cihaz üzerindeki yazılar İngilizce, belgeler Türkçe.

## Yapı
- Ortak dil: `docs/device-contract.md` ve `@audiovibe/device-kit` (sözleşme tipleri, vida/LED/XLR/fiş çizimi, LED eşikleri, ortak testler). `src/model.ts` panelin okuduğu saf model, `src/ui/parts.tsx` kit parçalarını bu cihazın ölçeğiyle sarar.
- `src/layout.ts`: tuval (2400 × 1172; panel 2400 × 1100 = 480 × 220 mm, 5 px/mm, altında ayaklar), jakların yeri ve adı, LED eşikleri. Ölçüler fotoğraf pikseli olarak yazılır, `fx/fy/fs` tuvale çevirir.
- `src/ui/FrontPanel.tsx` ön panel, `src/ui/RearPanel.tsx` arka panel, `src/ui/parts.tsx` vida, LED, XLR, fiş.
- `src/state.ts`: cihazın kaydı (`Rio3224DState`, projeyle saklanır): POWER, +48V MASTER, UNIT ID (döner anahtar 1…F'ye çevirir; kayıtta 1-127), 8 DIP anahtarı ve konsolun verdiği head amp'ler (gain, +48V, HPF). +48V LED'i = konsolun +48V'si ve +48V MASTER açık ve cihaz açık. DIP'lerin ne yaptığı `TODO(verify)`. Eski projelerde yalnız `unitId` vardı; okununca gerisi fabrika.
- `src/device.ts`: panele verilenler: `RIO3224D_CANVAS`, `RioJack`, `RioView` (ve deneme sayfası için `RioRearView`).
- Jak kimlikleri panelin kataloğundakilerdir (`apps/web/src/domain/catalog.ts`): IN1-32, OUT1-16, OUT17-24 (AES/EBU; bir XLR iki kanal: 1/2 = OUT17-18). AES/EBU şimdilik kablo almaz: `onJack` çağrılmaz.
- RioView kendini ölçeklemez; panel sığdırır. Kablo mantığı panelin işidir: Rio yalnız fişi çizer ve tıklamayı bildirir. Fişin üstüne kanal adı yazılmaz (gerçek Rio'da yok; takibi kullanıcı yapar, Mert 8 Aralık 2026). `RioJack.to` alınır ama çizilmez.

## Komutlar
- `pnpm --filter @audiovibe/rio3224d dev` deneme sayfası (`?state=empty|inputs|outputs|selected|leds|phantom`, `&side=rear`)
- `pnpm --filter @audiovibe/rio3224d test` · `pnpm --filter @audiovibe/rio3224d build`
- `node scripts/screenshots.mjs` her durumun ekran görüntüsü (`scripts/out/`, depoya girmez; makinede kurulu Playwright'ı kullanır)
