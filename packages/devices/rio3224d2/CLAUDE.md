# Rio3224-D2 (audiovibe studio cihazı)

Yamaha Rio3224-D2 Dante I/O rack'in birebir görünümü: ön panel, çalışan ekran ve menüler, arka panel.
Yalnız Rio3224-D2; Rio3224-D `packages/devices/rio3224d` içinde.

## Kurallar
- Görünüm ve davranış gerçek cihazdır: gerçekte olmayan hiçbir şey eklenmez. Emin olunmayan her şey `TODO(verify)` ile işaretlenir.
- Çizim SVG, stil düz CSS (`src/ui/rio.css`). Bütün kurallar `.rio-root` altında; `:root`, `html`, `body` kuralı yazılmaz.
- Kılavuz PDF'i ve fotoğraflar depoya konmaz (telif). Dışarıdan resim, logo dosyası kullanılmaz; logolar fotoğraftan çıkarılmış SVG yoludur.
- Kod ve cihaz üzerindeki yazılar İngilizce, belgeler Türkçe. Fişlere kanal adı yazılmaz (Mert, 8 Aralık 2026).

## Kaynak
- Rio3224-D2 Owner's Manual (İngilizce): ön panel çizimi s.9, arka panel s.11, ekran ve menüler s.12-21, SETUP / INFORMATION s.18-21, kilit ve parlaklık s.24, ölçüler s.33.
  İndirme: data.yamaha.com/files/download/other_assets/9/1128889/rio3224d2_en_om_e0.pdf
- Renkler Yamaha'nın ürün fotoğraflarından.

## Panelin çizimi
Ölçüler Yamaha'nın ürün fotoğrafından (usa.yamaha.com, R Series AD/DA): fotoğraf tuvale oturtulur (0,2 mm = 1 birim), her parçanın yeri, boyu ve rengi ölçülür, sitenin görüntüsüyle bölge bölge karşılaştırılır. Fotoğraf depoda ve sitede yoktur.
- Üç Rio'nun ortak parçaları kit'te: `@audiovibe/device-kit/rio` (gövde, konektörler, lambalar, anahtarlar), `/rio-rear` (arka gövde, etherCON, AC girişi, fanlar, yazılar), `/rio-logos` ve `/rio-marks` (potrace ile çıkarılmış yollar), `/rio.css`. Bu cihazın yerleri `src/layout.ts`, renkleri `src/ui/look.ts`, arkanın ölçüleri `src/ui/RearPanel.tsx`.
- Arka panelin tuvali ön panelinkinden farklıdır: `REAR_CANVAS`.
- Karşılaştırma görselleri proje dosyalarında: `ekipman/yamaha-rio/karsilastirma-rio3224-d2-on.png`, `-arka.png`.
- Arka Dante lambaları temsilidir: PRIMARY yanar, SECONDARY söner. TODO(verify)
- Ekran yazısı Bitcount Single; menü işareti ve kaydırma noktaları GAIN sayfasının fotoğrafından. Öteki menülerin işaret yerleri TODO(verify)

## Yapı
- Ortak dil: `docs/device-contract.md` ve `@audiovibe/device-kit` (sözleşme tipleri, vida/LED/XLR/fiş çizimi, LED eşikleri, ortak testler). `src/model.ts` panelin okuduğu saf model.
- `src/layout.ts`: tuval 2400 × 1100 (480 × 220 mm, 5 px/mm), jakların yeri ve adı, LED eşikleri (SIG −40 dBFS, PEAK −3 dBFS), ekran penceresi.
- `src/model/state.ts`: cihazın kaydedilen ayarları (`Rio3224D2State`, sürüm 1): güç, +48V MASTER, 32 girişin GAIN / +48V / HPF / HPF F / GC değerleri, SETUP. `parseRio3224D2State` bozuk veriyi onarır.
- `src/model/panel.ts`: menüler ve ekranın durumu, saf `apply(durum, işlem, zaman)`. `src/model/buttons.ts`: tuş süreleri (birlikte basma, 1,5 sn basılı tutma, 3 sn kilit).
- `src/ui/Display.tsx` ekran, `src/ui/FrontPanel.tsx` ön panel, `src/ui/RearPanel.tsx` arka panel.
- `src/device.ts`: `RIO3224D2_CANVAS`, `RioJack`, `Rio3224D2View`, `Rio3224D2RearView`, `createRio3224D2State`, `parseRio3224D2State`.
- `Rio3224D2View`: `state` verilirse onu gösterir (kontrollü), verilmezse kendi tutar; her değişiklikte `onStateChange` çağrılır. Panel bu JSON'u projeyle saklar.
- Jak kimlikleri kataloğunkiler: IN1-32, OUT1-16, OUT17-24 (AES/EBU, bir XLR iki kanal; kablo almaz, `onJack` çağrılmaz).

## Fare ve klavye
Fare aynı anda iki tuşa basamaz, bu yüzden:
- ◄ ► tuşları: tıkla veya basılı tut (uzun basma çalışır).
- Altındaki "MENU" yazısı: iki tuşa birlikte basar (tıkla = sonraki menü, 1,5 sn basılı tut = önceki menü).
- Düğme (encoder): fare tekerleği veya yukarı / aşağı sürükle = çevir, tıkla = bas.
- Klavye (panel seçiliyken): ← DEC, → INC, Enter / Boşluk = düğmeye bas, ↑ ↓ = çevir. Klavyede tuşlar birlikte basılı tutulabilir (← + → birlikte = MENU, üçü 3 sn = panel kilidi).
- **Shift + tıkla** ◄, ► ya da düğmeyi basılı bırakır, tekrar tıklayınca bırakır: güç + tuşlar (fabrika ayarı, OM s.24), panel kilidi (üçü 3 sn), parlaklık (◄+► basılıyken tekerlek).
- Güç anahtarı ve +48V MASTER sürgüsü: tıkla.

## Cihaz tek başına (varsayımlar)
Mikserin ağında değilse eşleşme yok: HA Read Only kapalı; START UP MODE REFRESH'te MUTE simgesi yanar (OM s.18, s.20), mikser ayarları gönderince söner ve HA READ ONLY açılır. İki güç kaynağı bağlı, Dante PRIMARY bağlı. +48V MASTER sürgüsü açık başlar.

## Komutlar
- `pnpm --filter @audiovibe/rio3224d2 dev` deneme sayfası (`?state=empty|inputs|outputs|selected|leds|phantom|master-off|off`, `&side=rear`)
- `pnpm --filter @audiovibe/rio3224d2 test` · `pnpm --filter @audiovibe/rio3224d2 build`
- `node scripts/screenshots.mjs` ekran görüntüleri ve her menünün ekranı (`scripts/out/`, depoya girmez)
