# Rio3224-D (audiovibe studio cihazı)

Yamaha Rio3224-D Dante I/O rack'in birebir görünümü. Yalnız Rio3224-D: D2 ve D3 kendi paketlerinde; küçükleri (Rio1608-D, Ri8-D, Ro8-D) `packages/devices/riod`, bu paketin parçalarını kullanır.
Bu klasörde çalışırken yalnızca bu klasörü ve `packages/devices/cl5/CLAUDE.md`'deki "birebir konsol" kurallarını oku.

## Kurallar
- Görünüm gerçek cihazdır: gerçekte olmayan hiçbir şey eklenmez. Emin olunmayan her şey `TODO(verify)` ile işaretlenir.
- Çizim SVG, stil düz CSS (`src/ui/rio.css`). Bütün kurallar `.rio-root` altında; `:root`, `html`, `body` kuralı yazılmaz.
- Referans fotoğraflar depoya konmaz (telif). Dışarıdan resim, logo dosyası kullanılmaz; logolar fotoğraftan çıkarılmış SVG yoludur.
- Kod ve cihaz üzerindeki yazılar İngilizce, belgeler Türkçe.

## Panelin çizimi
Ölçüler Yamaha'nın ürün fotoğrafından (usa.yamaha.com, R Series AD/DA): fotoğraf tuvale oturtulur (0,2 mm = 1 birim), her parçanın yeri, boyu ve rengi ölçülür, sitenin görüntüsüyle bölge bölge karşılaştırılır. Fotoğraf depoda ve sitede yoktur.
- Üç Rio'nun ortak parçaları kit'te: `@audiovibe/device-kit/rio` (gövde, konektörler, lambalar, anahtarlar), `/rio-rear` (arka gövde, etherCON, AC girişi, fanlar, yazılar), `/rio-logos` ve `/rio-marks` (potrace ile çıkarılmış yollar), `/rio.css`. Bu cihazın yerleri `src/layout.ts`, renkleri `src/ui/look.ts`, arkanın ölçüleri `src/ui/RearPanel.tsx`.
- Arka panelin tuvali ön panelinkinden farklıdır: `REAR_CANVAS`.
- Karşılaştırma görselleri proje dosyalarında: `ekipman/yamaha-rio/karsilastirma-rio3224-d-on.png`, `-arka.png`.
- Arka Dante lambaları temsilidir: PRIMARY yanar, SECONDARY söner. TODO(verify)
- Durum lambalarının sönük rengi (sütlü yeşil/turuncu) fotoğraftan kestirildi. TODO(verify)

## Yapı
- Ortak dil: `docs/device-contract.md` ve `@audiovibe/device-kit` (sözleşme tipleri, vida/LED/XLR/fiş çizimi, LED eşikleri, ortak testler). `src/model.ts` panelin okuduğu saf model.
- `src/layout.ts`: tuval (2400 × 1155; panel 2400 × 1100 = 480 × 220 mm, 5 px/mm, altında ayaklar), jakların yeri ve adı, LED eşikleri.
- `src/ui/FrontPanel.tsx` ön panel, `src/ui/RearPanel.tsx` arka panel.
- `src/state.ts`: cihazın kaydı (`Rio3224DState`, projeyle saklanır): POWER, +48V MASTER, UNIT ID (döner anahtar 1…F'ye çevirir; kayıtta 1-127), 8 DIP anahtarı ve konsolun verdiği head amp'ler (gain, +48V, HPF). +48V LED'i = konsolun +48V'si ve +48V MASTER açık ve cihaz açık. DIP'lerin ne yaptığı `TODO(verify)`. Eski projelerde yalnız `unitId` vardı; okununca gerisi fabrika.
- `src/device.ts`: panele verilenler: `RIO3224D_CANVAS`, `RioJack`, `RioView` (ve deneme sayfası için `RioRearView`).
- Jak kimlikleri panelin kataloğundakilerdir (`apps/web/src/domain/catalog.ts`): IN1-32, OUT1-16, OUT17-24 (AES/EBU; bir XLR iki kanal: 1/2 = OUT17-18). AES/EBU şimdilik kablo almaz: `onJack` çağrılmaz.
- RioView kendini ölçeklemez; panel sığdırır. Kablo mantığı panelin işidir: Rio yalnız fişi çizer ve tıklamayı bildirir. Fişin üstüne kanal adı yazılmaz (gerçek Rio'da yok; takibi kullanıcı yapar, Mert 8 Aralık 2026). `RioJack.to` alınır ama çizilmez.

## Komutlar
- `pnpm --filter @audiovibe/rio3224d dev` deneme sayfası (`?state=empty|inputs|outputs|selected|leds|phantom`, `&side=rear`)
- `pnpm --filter @audiovibe/rio3224d test` · `pnpm --filter @audiovibe/rio3224d build`
- `node scripts/screenshots.mjs` her durumun ekran görüntüsü (`scripts/out/`, depoya girmez; makinede kurulu Playwright'ı kullanır)
