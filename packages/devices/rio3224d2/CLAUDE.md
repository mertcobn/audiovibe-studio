# Rio3224-D2 (audiovibe studio cihazı)

Yamaha Rio3224-D2 Dante I/O rack'in birebir görünümü: ön panel, çalışan ekran ve menüler, arka panel.
Yalnız Rio3224-D2; Rio3224-D `packages/devices/rio3224d` içinde.

## Kurallar
- Görünüm ve davranış gerçek cihazdır: gerçekte olmayan hiçbir şey eklenmez. Emin olunmayan her şey `TODO(verify)` ile işaretlenir.
- Çizim SVG, stil düz CSS (`src/ui/rio.css`). Bütün kurallar `.rio-root` altında; `:root`, `html`, `body` kuralı yazılmaz.
- Kılavuz PDF'i ve fotoğraflar depoya konmaz (telif). Dışarıdan resim, logo dosyası kullanılmaz; "YAMAHA" düz metin.
- Kod ve cihaz üzerindeki yazılar İngilizce, belgeler Türkçe. Fişlere kanal adı yazılmaz (Mert, 8 Aralık 2026).

## Kaynak
- Rio3224-D2 Owner's Manual (İngilizce): ön panel çizimi s.9, arka panel s.11, ekran ve menüler s.12-21, SETUP / INFORMATION s.18-21, kilit ve parlaklık s.24, ölçüler s.33.
  İndirme: data.yamaha.com/files/download/other_assets/9/1128889/rio3224d2_en_om_e0.pdf
- Renkler Yamaha'nın ürün fotoğraflarından.

## Yapı
- Ortak dil: `docs/device-contract.md` ve `@audiovibe/device-kit` (sözleşme tipleri, vida/LED/XLR/fiş çizimi, LED eşikleri, ortak testler). `src/model.ts` panelin okuduğu saf model, `src/ui/parts.tsx` kit parçalarını bu cihazın ölçeğiyle sarar.
- `src/layout.ts`: tuval 2400 × 1100 (480 × 220 mm, 5 px/mm), jakların yeri ve adı, LED eşikleri (SIG −40 dBFS, PEAK −3 dBFS), ekran penceresi.
- `src/model/state.ts`: cihazın kaydedilen ayarları (`Rio3224D2State`, sürüm 1): güç, +48V MASTER, 32 girişin GAIN / +48V / HPF / HPF F / GC değerleri, SETUP. `parseRio3224D2State` bozuk veriyi onarır.
- `src/model/panel.ts`: menüler ve ekranın durumu, saf `apply(durum, işlem, zaman)`. `src/model/buttons.ts`: tuş süreleri (birlikte basma, 1,5 sn basılı tutma, 3 sn kilit).
- `src/ui/Display.tsx` ekran, `src/ui/FrontPanel.tsx` ön panel, `src/ui/RearPanel.tsx` arka panel, `src/ui/parts.tsx` vida, LED, XLR, fiş.
- `src/device.ts`: `RIO3224D2_CANVAS`, `RioJack`, `Rio3224D2View`, `Rio3224D2RearView`, `createRio3224D2State`, `parseRio3224D2State`.
- `Rio3224D2View`: `state` verilirse onu gösterir (kontrollü), verilmezse kendi tutar; her değişiklikte `onStateChange` çağrılır. Panel bu JSON'u projeyle saklar.
- Jak kimlikleri kataloğunkiler: IN1-32, OUT1-16, OUT17-24 (AES/EBU, bir XLR iki kanal; kablo almaz, `onJack` çağrılmaz).

## Fare ve klavye
Fare aynı anda iki tuşa basamaz, bu yüzden:
- ◄ ► tuşları: tıkla veya basılı tut (uzun basma çalışır).
- Altındaki "MENU" yazısı: iki tuşa birlikte basar (tıkla = sonraki menü, 1,5 sn basılı tut = önceki menü).
- Düğme (encoder): fare tekerleği veya yukarı / aşağı sürükle = çevir, tıkla = bas.
- Klavye (panel seçiliyken): ← DEC, → INC, Enter / Boşluk = düğmeye bas, ↑ ↓ = çevir. Klavyede tuşlar birlikte basılı tutulabilir (← + → birlikte = MENU, üçü 3 sn = panel kilidi).
- Güç anahtarı ve +48V MASTER sürgüsü: tıkla.

## Cihaz tek başına (varsayımlar)
Mikserle eşleşme yok (HA Read Only kapalı, mute yok), iki güç kaynağı bağlı, Dante PRIMARY bağlı. +48V MASTER sürgüsü açık başlar.

## Komutlar
- `pnpm --filter @audiovibe/rio3224d2 dev` deneme sayfası (`?state=empty|inputs|outputs|selected|leds|phantom|master-off|off`, `&side=rear`)
- `pnpm --filter @audiovibe/rio3224d2 test` · `pnpm --filter @audiovibe/rio3224d2 build`
- `node scripts/screenshots.mjs` ekran görüntüleri ve her menünün ekranı (`scripts/out/`, depoya girmez)
