# Mikser dosyası (JSON)

Her mikser tek başına bir JSON dosyası olarak kaydedilir, paylaşılır ve açılır (Mert, 29 Aralık 2026). Mikser hem projenin içinde (`.audiovibe.json`, `deviceState`) hem tek dosya olarak dolaşır.

## Üst alanlar (bütün mikserlerde aynı)

| Alan | Değer |
|---|---|
| `app` | `audiovibe.<model>`: `audiovibe.cl5`, `audiovibe.dm7`, `audiovibe.pm7`, `audiovibe.x32` |
| `version` | dosyanın sürümü, şimdi `1`; daha yeni sürümlü dosya açılmaz |
| `saved` | kaydedildiği an (ISO) |

Sonra mikserin ayarları:

- DM7, PM7, X32: `state`, mikserin projede tuttuğu kaydın aynısı (paketin `parse…State` okuyucusundan geçer). `startup: 'plain'` varsa kayıt sade açılışla (sitenin sesleri olmadan) yazılmıştır.
- CL5: `console` ve `frontPanel` (CL5'in kendi kayıt dosyası, `packages/devices/cl5/src/model/saveLoad.ts`). 29 Aralık 2026'dan önceki dosyalarda `app` `cl5-demo-learning` (projenin eski adı); bunlar açılmaya devam eder, yeniden kaydedilince yeni adı alır.

Kod: `packages/device-kit/src/mixerFile.ts` (`writeMixerFile`, `mixerFileModel`, `readMixerState`). Proje sayfası tarafı `apps/web/src/screens/mixerFiles.ts`.

## Nereden iner, nereden açılır

| Mikser | Konsolun içinde | Proje sayfası (Dışa aktar / İçe aktar) |
|---|---|---|
| CL5 | SETUP › SAVE/LOAD: SAVE JSON ve .CLF indirir, LOAD ikisini de açar | JSON ve .CLF (`stateToClf`, `clfToState`) |
| DM7 | UTILITY › SAVE/LOAD › USB1: Save .dm7f ve JSON indirir, Load ikisini de açar | JSON |
| PM7 | SETUP › SAVE/LOAD: SAVE .PM7ALL (ALL) ya da .PM7PART (SCENE) ve JSON indirir, LOAD ikisini de açar (.PM7ALL sitenin kendi biçimi, `packages/devices/pm7/src/model/files.ts`); CSV EXPORT/IMPORT adlar ve giriş patch'i | JSON |
| X32 | yok | JSON ve .scn |

"Mikser dosyasını içe aktar" JSON'u, CL5 .CLF'yi ve X32 .scn'yi tanır, içinde o mikser olan yeni bir proje açar. "Projeyi içe aktar"a verilen bir mikser dosyası da aynı yoldan açılır.

Gerçek konsolun kendi dosya biçimi bu dosyanın konusu değil (CL5 .CLF ve X32 .scn ayrıca var; DM7 .dm7f sitenin kendi biçimi). Dışa aktar menüsü her mikserin satırında biçimleri yazar (`MIXER_FORMATS`).
