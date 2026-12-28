# Rio3224-D3 (audiovibe studio cihazı)

Yamaha Rio3224-D3 Dante I/O rack'in birebir görünümü: ön panel, çalışan LCD ekran, tuşlar ve menüler, arka panel.
Yalnız Rio3224-D3; Rio3224-D `packages/devices/rio3224d`, Rio3224-D2 `packages/devices/rio3224d2` içinde.

## Kurallar
- Görünüm ve davranış gerçek cihazdır: gerçekte olmayan hiçbir şey eklenmez. Emin olunmayan her şey `TODO(verify)` ile işaretlenir.
- Çizim SVG, stil düz CSS (`src/ui/rio.css`). Bütün kurallar `.rio-root` altında; `:root`, `html`, `body` kuralı yazılmaz.
- Kılavuz PDF'i ve fotoğraflar depoya konmaz (telif). Dışarıdan resim, logo dosyası kullanılmaz; logolar fotoğraftan çıkarılmış SVG yoludur.
- Kod ve cihaz üzerindeki yazılar İngilizce, belgeler Türkçe. Fişlere kanal adı yazılmaz (Mert, 8 Aralık 2026).

## Kaynak
- Rio3224-D3 / Rio1608-D3 Reference Manual (İngilizce, 44 sayfa): ön panel s.9-10, arka panel s.11, ekranlar s.13-22, işlemler s.23-31, fabrika ayarları s.32, mesajlar s.36-37, ölçüler s.39.
  İndirme: data.yamaha.com/files/tcm:39-2345707
- Rio3224-D3 Owner's Manual: data.yamaha.com/files/tcm:39-2344697
- Durum/mesaj listesi: manual.yamaha.com/pa/dante/status/
- Renkler ve arka etiket yazıları Yamaha'nın ürün fotoğraflarından.

## Panelin çizimi
Ölçüler Yamaha'nın ürün fotoğrafından (usa.yamaha.com, R Series AD/DA): fotoğraf tuvale oturtulur (0,2 mm = 1 birim), her parçanın yeri, boyu ve rengi ölçülür, sitenin görüntüsüyle bölge bölge karşılaştırılır. Fotoğraf depoda ve sitede yoktur.
- Üç Rio'nun ortak parçaları kit'te: `@audiovibe/device-kit/rio` (gövde, konektörler, lambalar, anahtarlar), `/rio-rear` (arka gövde, etherCON, AC girişi, fanlar, yazılar), `/rio-logos` ve `/rio-marks` (potrace ile çıkarılmış yollar), `/rio.css`. Bu cihazın yerleri `src/layout.ts`, renkleri `src/ui/look.ts`, arkanın ölçüleri `src/ui/RearPanel.tsx`.
- Arka panelin tuvali ön panelinkinden farklıdır: `REAR_CANVAS`.
- Karşılaştırma görselleri proje dosyalarında: `ekipman/yamaha-rio/karsilastirma-rio3224-d3-on.png`, `-arka.png`.
- Arka Dante lambaları temsilidir: PRIMARY yanar, SECONDARY söner. TODO(verify)
- Ekran yazısı VT323; simge yerleri ana ekran fotoğrafından (kilit, papatya zinciri), ötekiler TODO(verify). Ana ekran etiketin `Y001-` sonrasını sığdığı kadar yazar (fotoğrafta: Yamaha-Rio).
- SYNC ve A/B lambaları yanık çizilir. TODO(verify)

## Yapı
- Ortak dil: `docs/device-contract.md` ve `@audiovibe/device-kit` (sözleşme tipleri, vida/LED/XLR/fiş çizimi, LED eşikleri, ortak testler). `src/model.ts` panelin okuduğu saf model.
- `src/layout.ts`: tuval 2400 × 1100 (480 × 220 mm, 5 px/mm), jakların yeri ve adı, LED eşikleri (SIG −40 dBFS, PEAK −3 dBFS), LCD ve renk çubuğu yeri.
- `src/model/state.ts`: kaydedilen ayarlar (`Rio3224D3State`, sürüm 1): güç, +48V ACTIVE, PHONES seviyesi ve kaynakları, panel kilidi, 32 girişin GAIN / +48V / HPF / HPF F / GC değeri, 24 çıkışın GAIN / PHS / DLY / DELAY değeri, SETUP, CONTROL (NW PORT ve DANTE PORT adresleri), FUNCTION LIST. `parseRio3224D3State` bozuk veriyi onarır.
- `src/model/panel.ts`: ekranlar ve menüler, saf `apply(durum, işlem, zaman)`. `src/model/keys.ts`: tuş süreleri (1 sn basılı tutma, MENU/HOME + Back 3 sn kilit).
- `src/ui/Lcd.tsx` LCD (128 × 92 mantıksal nokta), `src/ui/FrontPanel.tsx` ön panel, `src/ui/RearPanel.tsx` arka panel.
- `src/device.ts`: `RIO3224D3_CANVAS`, `RioJack`, `Rio3224D3View`, `Rio3224D3RearView`, `createRio3224D3State`, `parseRio3224D3State`.
- `Rio3224D3View`: `state` verilirse onu gösterir (kontrollü), verilmezse kendi tutar; her değişiklikte `onStateChange` çağrılır. Panel bu JSON'u projeyle saklar. `synced` (varsayılan true): mikser HA ayarlarını gönderdi; START UP "REFRESH with MUTE" iken bu gelene kadar cihaz susturulmuş kalır.
- Ses: çıkış GAIN / PHS / DLY ve PHONES panelde değil, sitenin ses motorunda (`packages/engine/src/rioOut.ts`, `apps/web/src/screens/workspace/rioSync.ts` `rioOutSettings`, `rioPhones`). PHONES alt çubuktaki dinleme listesinden seçilir.
- Jak kimlikleri kataloğunkiler: IN1-32, OUT1-16, OUT17-24 (AES/EBU, bir XLR iki kanal; kablo almaz, `onJack` çağrılmaz).

## Ekranlar (kılavuzdaki gibi)
- Ana ekran: UNIT ID (Y001), cihaz etiketi, durum simgeleri (PANEL LOCK, MUTE, DAISY CHAIN). Düğmeyi çevirip basınca simgenin anlamı çıkar.
- PHONES/METER tuşu: PHONES → METER IN 1-8, 9-16, 17-24, 25-32 → OUT 1-8, 9-16 → AES 1-8 → PHONES. Basılı tutmak tepe tutmayı (peak hold) siler.
- METER ekranında kanal seçip basınca düzenleme ekranı: giriş GAIN / 48V / HPF / HPF F / GC, çıkış GAIN / PHS / DLY / DELAY.
- MENU/HOME: MENU TOP (SETUP, CONTROL, SYSTEM, DANTE). Basılı tutmak: Contrast/Brightness penceresi (açılınca 10 / 20'ye döner).
- FUNCTION: bir ekrandayken basılı tut = listeye ekle; bas = listedekileri sırayla aç; ana ekranda basılı tut = FUNCTION LIST.
- MENU/HOME + Back 3 sn: panel kilidi aç/kapat. FUNCTION + MENU/HOME + Back basılıyken güç açılırsa fabrika ayarları.

## Fare ve klavye
- Tuşlar: tıkla veya basılı tut. Fare aynı anda iki tuşa basamaz: **Shift + tıkla** tuşu basılı bırakır, tekrar tıklayınca bırakır (kilit, fabrika ayarı için).
- Düğme (encoder): fare tekerleği veya yukarı / aşağı sürükle = çevir, tıkla = bas. PHONES düğmesi: tekerlek veya sürükle.
- Klavye (panel seçiliyken): P = PHONES/METER, F = FUNCTION, M = MENU/HOME, Backspace / Esc = Back, Enter / Boşluk = düğmeye bas, ok tuşları = çevir. Tuşlar birlikte basılı tutulabilir.
- Güç anahtarı ve +48V ACTIVE sürgüsü: tıkla.

## Cihaz tek başına (varsayımlar)
Mikser bağlı ve eşleşmiş sayılır (`synced`), iki güç kaynağı bağlı, Dante PRIMARY 1 Gbps bağlı, 48 kHz. +48V ACTIVE kılavuzdaki gibi kapalı başlar (açık +48V'li girişlerin ışığı yanıp söner).

## Komutlar
- `pnpm --filter @audiovibe/rio3224d3 dev` deneme sayfası (`?state=empty|inputs|outputs|selected|leds|phantom|active-off|off`, `&side=rear`)
- `pnpm --filter @audiovibe/rio3224d3 test` · `pnpm --filter @audiovibe/rio3224d3 build`
- `node scripts/screenshots.mjs` ekran görüntüleri ve her LCD ekranı (`scripts/out/`, depoya girmez)
