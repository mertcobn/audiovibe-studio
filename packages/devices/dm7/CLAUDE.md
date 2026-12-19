# @audiovibe/dm7 — Yamaha DM7

Kaynak: Mert'in proje dosyalarındaki `ekipman/yamaha-dm7/` (OM `kilavuz.pdf`, RM `kilavuz-referans.pdf`, `veri-sayfasi.pdf`, `foto-*.jpg`, `bilgi.md` içinde RM sayfa haritası). Kılavuzu ve fotoğrafları herkese açık yere koyma. Tasarım `docs/superpowers/specs/2026-12-19-dm7-design.md`, plan (aşamalar, her biri ayrı başlık) `docs/superpowers/plans/2026-12-19-dm7.md`.

- Mert: görünüm fotoğraflarla birebir (renkler, logolar, her şey). Kaynak hem INPUT 1-32'ye hem Rio üzerinden Dante ile.
- `src/layout.ts`: tuvaller (üst foto yarı ölçek 1668×1152, arka foto 1668×686; kökenler dosyada) ve 52 kablolu jak (`IN1-32`, `OUT1-16`, `AESIN12/34`, `AESOUT12/34`).
- `src/model/state.ts` saf, sürüm 1: 120 kanal, 48 MIX, 12 MATRIX, 24 DCA, 12 mute grup. `parseDm7State` bozuk kaydı onarır, aralıkları kırpar (`RANGES`).
- HA −6…+66 dB (Rio ölçeği): motor kazancı = DM7 gain.
- Görünüm (aşama 2): `ui/Front.tsx` (üst, SEL kanal seçer, faderler durumdan), `ui/Rear.tsx` (52 kablolu jak + TC/WC/GPI/Dante/USB/güç çizimi), `ui/Screens.tsx` (üç ekran statik resim), `ui/logos.ts` (YAMAHA ve DM7 logoları arka fotoğraftan potrace ile), `ui/dm7.css` (renkler fotoğraftan örneklendi). Koordinatlar doğrudan tuval pikseli (= fotoğraf pikseli). Karşılaştırma: proje dosyaları `ekipman/yamaha-dm7/karsilastirma-on.png`, `-arka.png` (üstte foto, altta çizim).
- Ses (aşama 3): `model/gains.ts` (main thread'de lineer kazançlar), `audio/dm7Worklet.ts` (X32'nin küçük kopyası, CL5 DSP; düğümler CH 0-119, MIX 120-167, ST L/R 168-169, MATRIX 170-181), `audio/engine.ts`, `live.ts`. Panel `@audiovibe/dm7/host`'u kullanır (görünüm `device.ts`'ten ayrı). Fabrika çıkış: OMNI OUT 1-16 = MIX 1-16 (TODO(verify)).
- Kaynak varsayılan Rio'dan (Mert 19 Ara): DM7 INPUT'u elle bağlanır. Dante (aşama 4): `model/patch.ts` CH n = UNIT ID'ye göre Rio girişi (Y1 → CH 1-32, Y2 → 33-64…), o Rio ağda yoksa arkadaki INPUT n; Rio OUTPUT k = OMNI OUT k (ikisi de TODO(verify)). DM7 Rio head amp'ını yönetir (`portGains`), panel D2/D3 ayarını iki yönlü eşitler (`apps/web` `Dm7Host`, `dm7Rio.ts`).
- Menüler (aşama 5): `ui/screen/specs.ts` tek yer (araç çubuğu, menü çubuğu, ekran sekmeleri, PATCH işlemleri; testi `src/menus.test.ts`), `ui/screen/Pages.tsx` orta ekranda çizer. Patch durumda: `state.patch.inputs` (CH Input A: '' = fabrika kuralı, 'OMNI n', 'DANTE n', 'NONE'), `state.patch.outputs` (OMNI OUT 1-16 + AES OUT kaynağı). Kılavuz farkları: proje dosyaları `ekipman/yamaha-dm7/kilavuz-farklari.md`.
- Demo: `pnpm dev` (`?side=rear`). Kontrol: `npx vitest run && npx tsc -b && npx oxlint src`.
- Cihaz/jak adları İngilizce.
