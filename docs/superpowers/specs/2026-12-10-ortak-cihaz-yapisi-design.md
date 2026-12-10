# Ortak cihaz yapısı (device-kit) — tasarım

Tarih: 10 Aralık 2026 · İsteyen: Mert ("Cihazlar için ortak bir yapı yok. Yeni mikserler eklemeden önce bunu Rio'lardan çıkaralım.") · Onay: Mert, thread'deki anlatımı onayladı ("Süren işleri bitir!").

## Amaç
Yeni mikser ve cihazlar (spec §17: X32 vb.) eklenmeden önce, üç Rio'da (`rio3224d`, `rio3224d2`, `rio3224d3`) ve panelde tekrar eden cihaz mantığını tek bir ortak pakette toplamak. Yeni cihaz eklemek "kartını doldur, listeye bir satır ekle" olsun; panel kodu cihaz türüne göre `if` zinciri tutmasın. Spec §15'teki "cihaz sözleşmesi + `packages/device-kit`" önerisinin ilk adımı.

## Hedefler
- `packages/device-kit` (`@audiovibe/device-kit`): sözleşme tipleri, ortak donanım çizimleri, ortak testler.
- Her Rio kendi **modelini** (saf TypeScript: tuval, jak adları, ayarların oluşturulması/okunması, UNIT ID'nin yeri, head amp paylaşımı) ve **görünümünü** (React: ön, arka) bu sözleşmeyle dışa verir.
- Panel cihazları bir kayıt listesinden okur: Rio sekmesi, arka sekme, UNIT ID, CL5 ↔ Rio head amp eşitleme, katalogdaki tuval boyları.

## Hedef olmayanlar
- CL5'in taşınması (ayrı ve büyük iş; sonra aynı sözleşmeye girer).
- Ses (motorda cihaz başına işleme), Dante kanalları, cihaz şablonu klasörü: sonraki adımlar.
- Görünüşte ya da davranışta herhangi bir değişiklik.

## İstenmeyenler
- Rio'ların görünüşünün bir pikselinin bile değişmesi, kayıtlı projelerin farklı açılması.
- `domain/` altına React girmesi (CLAUDE.md: iş kuralları arayüzden bağımsız).

## Yaklaşımlar
1. **Model + görünüm ayrı giriş (seçilen).** Her cihaz paketi iki giriş verir: `@audiovibe/<cihaz>/model` (saf) ve `@audiovibe/<cihaz>` (React). Panelin `domain/` katmanı yalnız modelleri, ekranlar görünümleri okur. Domain saf kalır; Rio görünümleri tembel yüklenmeye devam eder.
2. Tek giriş, tek kart. Daha basit ama `domain/units.ts` ve katalog React ve CSS'i içe almak zorunda kalır; CLAUDE.md kuralını bozar.
3. Yalnız ortak çizim parçalarını paylaşmak. Küçük iş ama panel tarafındaki `if` zincirleri kalır; yeni mikser için kazanç az.

## Kararlar
- Sözleşme (`device-kit/src/contract.ts`):
  - `JackState { plugged; to? }` (eski `RioJack`, takma adı korunur).
  - `DeviceViewProps<S>`: `label, jacks, selected?, onJack?, levels?, state?, onStateChange?`.
  - `DeviceModel<S>`: `type`, `canvas { front, rear? }`, `jackName(id)`, `settings? { create(), parse(raw) }`, `unitId? { get(raw), set(raw, n) }` (ham kayıt üstünde), `headAmps?: true` (ayarları `{ power, ha[] }` içerir; mixer'la paylaşılır).
  - `DeviceViews<S>`: `View`, `RearView?`.
- Ortak çizim (`device-kit/src/ui/rack.tsx`): `Defs, Ids, useUrl, Screw, Led, XlrFemale, XlrMale, Plug`. Üç Rio'da birebir aynıydı; tek fark `Screw` ve `Led`'in varsayılan boyu (`fs` her cihazda farklı), bu yüzden kit'te `r` zorunlu, cihazın `parts.tsx`'i kendi varsayılanıyla sarar. CSS sınıf adları (`rio-*`) aynı kalır, CSS cihazda kalır. LED eşikleri (`SIG_DBFS`, `PEAK_DBFS`) kit'e taşınır.
- Ortak testler (`@audiovibe/device-kit/testing`, `deviceModelContract(model, jackIds)`): bozuk/boş kayıt fabrika ayarı olur, kaydet-aç aynı kalır, her jakın adı var, UNIT ID yazılıp okunur, `headAmps` olanın gücü ve 32 head amp'ı var. Her Rio kendi testinde çağırır.
- Panel: `domain/deviceModels.ts` (tür → model), `screens/workspace/deviceViews.ts` (tür → görünüm). `RioTab` → genel `DeviceViewTab` içeriği; `RearTab` genel; `units.ts`'teki `keepsSetup`, `rioSync.ts`'teki `PARSERS` ve `DeviceTab`'taki `startsWith('rio3224d')` kalkar. Katalog Rio tuval boylarını modelden alır.
- Doğrulama: her Rio'nun deneme sayfası ekran görüntüleri önce/sonra piksel piksel aynı; bütün testler, tip denetimi, lint, build ve panel e2e geçer.

## Uygulayıcıya kalanlar
Dosya içi düzen, test adları, ortak test setinin ayrıntıları. `docs/device-contract.md` kısa Türkçe sözleşme belgesi olarak yazılır; Rio `CLAUDE.md`'leri ona işaret eder.
