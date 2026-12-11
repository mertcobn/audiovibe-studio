# Cihaz sözleşmesi

Kendi görünümü olan her cihaz (`packages/devices/<slug>`) panelle aynı dili konuşur. Dil `@audiovibe/device-kit` paketinde, tiplerle yazılıdır (`packages/device-kit/src/contract.ts`). Tasarım: spec §15 ve `docs/superpowers/specs/2026-12-10-ortak-cihaz-yapisi-design.md`.

## Cihaz iki şey verir
1. **Model** (`src/model.ts`, paket girişi `@audiovibe/<slug>/model`): saf TypeScript, React ve CSS yok. Panelin `domain/` katmanı bunu okur.
   - `type`: katalogdaki tür (`rio3224d2`).
   - `canvas.front`, `canvas.rear`: çizimlerin doğal boyu; katalog bunları buradan alır.
   - `jackName(id)`: jakın cihazdaki adı (`INPUT 5`).
   - `settings` (varsa): `create()` fabrika ayarı, `parse(ham)` kayıtlı veriyi okur; bozuk ya da eksik veri geçerli bir duruma döner. Ayarlar projenin `deviceState[cihazId]`'sinde düz JSON olarak saklanır.
   - `unitId` (varsa): ağ kimliğinin (Rio'da UNIT ID) ham kayıttaki yeri, `get` / `set`.
   - `headAmps: true`: ayarlarında `power` ve girişlerin `ha[]`'sı (gain, +48V, HPF) var; mixer'la paylaşılır.
2. **Görünüm** (`src/device.ts`, paket girişi `@audiovibe/<slug>`): `DeviceViews` = `View` (ön) ve `RearView` (arka). `View`, `DeviceViewProps` alır: `label, jacks, selected, onJack, levels, state, onStateChange`. `RearView` da aynı props'u alır (arkasında jak ya da anahtar yoksa yalnız `label`'ı okur; örnek: splitter32). Kabloları panel tutar; cihaz fişleri çizer ve tıklamayı bildirir. Kendini ölçeklemez; panel sığdırır.

Ortak çizim parçaları (vida, LED, XLR dişi/erkek, fiş, gradyanlar): `@audiovibe/device-kit/ui`. LED eşikleri: `SIG_DBFS`, `PEAK_DBFS`.

## Yeni cihaz eklemek
1. `packages/devices/<slug>` klasörü (bir Rio'yu örnek al: `package.json`'da `exports` `.` ve `./model`, `@audiovibe/device-kit` bağımlılığı).
2. `src/model.ts` ve `src/model.test.ts`: test yalnız şunu çağırır: `deviceModelContract(model, katalogJakKimlikleri)` (`@audiovibe/device-kit/testing`). Ortak testler: tuval var, her jakın adı var, bozuk kayıt fabrika ayarı olur, kaydet-aç aynı kalır, UNIT ID yazılıp okunur, `headAmps` olanın gücü ve head amp'ları var.
3. `src/device.ts`: `View`, `RearView` ve `<slug>Views`.
4. Panel: `apps/web/src/domain/deviceModels.ts`'e model, `apps/web/src/screens/workspace/deviceViews.ts`'e görünüm, `apps/web/src/domain/catalog.ts`'e katalog satırı (jaklar, `view`/`rear` modelden). `apps/web/package.json`'a bağımlılık.

Bu kadar: sekme, arka panel, UNIT ID ve mixer'la head amp eşitleme kartı okur, panelde başka yer değişmez.

## Mikser (X32 örneği)
Mikserin sesi motorun içinde değil, kendi worklet'inde: `packages/devices/x32/src/audio/engine.ts` motorun parçalarını (`engineGraph().tracks`) alır, çıkışını `main`/`sub`'a verir, `routing` (kablolar), `listening` (dinlenen hoparlörler) ve kendi canlı durumunu (`live.ts`) dinler. Panel tarafı: `screens/workspace/X32Host.tsx` (yükle, kaydet, sustur) ve `X32Tab.tsx`. Girişi arkasında olan mikserde `trackFeeds` portu kablo ucunun kendisidir (`x32-1:IN5`), `listeners` mikserin çıkış jakını (`OUT15`) döndürür.

## Henüz sözleşmede olmayanlar
- CL5 (kendi `device.ts`'i farklı; sonra taşınacak), ses (motorda cihaz başına işleme), Dante kanalları, hazır klasör şablonu.
