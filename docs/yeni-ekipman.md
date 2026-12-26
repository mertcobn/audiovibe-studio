# Yeni ekipman ekleme rehberi

Siteye yeni bir mikser, stage box, splitter ya da başka bir cihaz eklemenin kalıcı yolu. X32 (11 Aralık 2026) ve Analog splitter 32 böyle eklendi; bu rehber o işlerin gerçek adımlarından çıkarıldı.

Bu rehberle birlikte `.claude/skills/ekipman-ekle/SKILL.md` okunur: "bitti" ölçütleri, Mert'in değişmez kuralları (birebir çizim, fotoğraf yok, karşıdan bakış, her kontrol çalışır, Rio/Dante kuralı, tahmin yerine kaynak) ve yaşanmış hatalar orada. Çelişirse skill kazanır.

## Tetik

Mert "**<model> ekle, yap**" (ya da "<model> için veriler hazır, yap") dediğinde bu rehber baştan sona uygulanır. "Yap" onaydır: tasarım ve plan için ayrıca onay beklenmez. Yalnız Mert'in hedefini değiştiren bir seçim çıkarsa (ör. "ilk sürümde ses de olsun mu") tek bir karar kartıyla sorulur ve önerilen seçenekle çalışmaya devam edilir.

Mert yalnız "<model> eklemek istiyorum" derse: bu rehberin "Mert'ten istenenler" bölümünü sade Türkçe kısa liste olarak gönder, `docs/ekipman-bilgi-sablonu.md`'yi doldurulacak dosya olarak ver ve "yap" demesini bekle.

## Mert'ten istenenler

### Nereye

Proje dosyalarında tek klasör: **`ekipman/<marka-model>/`**, küçük harf, boşluk yerine tire.
Örnek: `ekipman/behringer-x32/`, `ekipman/yamaha-rio3224-d2/`, `ekipman/midas-dl32/`.

Klasör açılamıyorsa dosyalar sohbete yüklenir; Claude onları bu klasöre taşır (sohbete yüklenen dosyalar `uploads/hearth/` altına adsız düşer).

Kılavuzlar ve fotoğraflar telifli olabilir: depoya ve herkese açık bir yere konmaz, yalnız proje dosyalarında kalır.

### Hangi dosyalar

| Dosya | Zorunlu mu | Ad |
|---|---|---|
| Doldurulmuş bilgi şablonu | Evet | `bilgi.md` |
| Kullanım kılavuzu (PDF, en güncel sürüm) | Evet | `kilavuz.pdf` (birden çoksa `kilavuz-referans.pdf`, `kilavuz-hizli.pdf`) |
| Üstten / önden fotoğraf (düz açı, yüksek çözünürlük) | Evet | `foto-on.png` (mikserde `foto-ust.png`) |
| Arka panel fotoğrafı | Evet | `foto-arka.png` |
| Yan fotoğraflar | Mikserde evet | `foto-sol.png`, `foto-sag.png` |
| Ekran görüntüleri (cihazın ya da editör yazılımının menüleri) | Mikserde evet | `ekran-<sayfa>.png` (ör. `ekran-home.png`, `ekran-routing.png`) |
| Firmware sürüm notları | Varsa | `firmware-<sürüm>.pdf` |
| Gerçek cihazdan kaydedilmiş sahne/şov dosyası | Mikserde çok istenir | `ornek-<ne>.<uzantı>` (ör. `ornek-fabrika.scn`, `ornek-konser.scn`) |
| Editör yazılımının ekran görüntüleri | Varsa | `editor-<sayfa>.png` |

Fotoğraf kuralı: üreticinin sitesindeki düz açılı, arka planı temiz, en büyük görsel. Telefonla çekilecekse cihazın tam karşısından, eğik değil. Görünüm bu fotoğraflarla birebir çizilir.

### Bilgi şablonu

Şablon: [`docs/ekipman-bilgi-sablonu.md`](ekipman-bilgi-sablonu.md). Mert kopyasını `ekipman/<marka-model>/bilgi.md` olarak doldurur. Bilinmeyen satır boş kalabilir; Claude onu kılavuzdan doldurur ve raporda söyler.

## Adım adım süreç

Her aşamanın sonunda Mert'e kısa rapor (aşağıda "Aşama raporu"). Her şey `superpowers` becerileriyle yapılır (Mert'in isteği).

### 0. Hazırlık (okuma sırası, başka bir şey okuma)
1. `CLAUDE.md`, `docs/handoff.md` en üstteki "Şu an", `docs/roadmap.md` E bölümü.
2. `docs/device-contract.md` ve en yakın örnek paketin `CLAUDE.md`'si:
   - mikser → `packages/devices/x32` (tasarım `docs/superpowers/specs/2026-12-11-x32-design.md`, plan `docs/superpowers/plans/2026-12-11-x32.md`)
   - stage box (head amp'li) → `packages/devices/rio3224d2` (eski nesil için `rio3224d`)
   - splitter / jaklı pasif cihaz → `packages/devices/splitter32`
3. Proje hafızası (`devices-status`, `studio`) ve `ekipman/<marka-model>/bilgi.md`.

### 1. Veriyi denetle
- Klasörde zorunlu dosyalar var mı, fotoğraflar düz açılı mı, kılavuz doğru model mi?
- Eksik varsa **tek mesajda** hepsini iste; eksik yalnız isteğe bağlıysa onsuz devam et ve raporda söyle.
- Kılavuzun içindekiler sayfasından jak listesi, blok diyagramı, menü bölümleri, teknik özellikler sayfalarını not et (sayfa numaralarıyla). Bu liste tasarım belgesine girer, sonra yalnız o sayfalar okunur.

### 2. Tasarım (`superpowers:brainstorming`)
- `docs/superpowers/specs/<tarih>-<slug>-design.md`. İçerik: kapsam (ilk sürüm / sonraki tur), jak listesi ve kimlikleri, panel bağlantısı (kaynak nereye takılır, Rio ile birlikte nasıl durur, splitter gerekir mi), ses (var mı, hangi CL5 DSP'si yeniden kullanılır), kayıt alanları, dosya dışa/içe aktarma, açık sorular (TODO(verify)).
- Kapsam her zaman iki tur: **ilk sürüm** (görünüm + jaklar + temel ses/ayar) ve **iç yapı / kılavuz karşılaştırması**. X32 böyle gitti (`2026-12-11-x32.md`, sonra `2026-12-11-x32-ic-yapi.md`).

### 3. Plan (`superpowers:writing-plans`)
- `docs/superpowers/plans/<tarih>-<slug>.md`. X32 planının görev sırası örnektir:
  1. Model paketi (saf) 2. Saf iş kuralları (kazanç, routing) 3. Ses (worklet + motor köprüsü) 4. Görünümler 5. Panel bağlantısı 6. Tarayıcı turu, belgeler, birleştirme.
- Plan yürütme: `superpowers:executing-plans` (ya da Mert isterse `subagent-driven-development`), her görevde önce test (`superpowers:test-driven-development`).

### 4. Paket iskeleti
- `packages/devices/<slug>/`: örnek paketten `package.json` (`exports` `.` → `src/device.ts`, `./model` → `src/model.ts`; `@audiovibe/device-kit` bağımlılığı), `tsconfig*.json`, `vite.config.ts`, `index.html`, demo `src/main.tsx` (`?side=rear`).
- `src/layout.ts`: tuval boyutları (fotoğrafın piksel koordinatları) ve jak listesi; jak adları cihazda yazdığı gibi İngilizce.
- `src/model/state.ts`: ayarlar, sürüm numaralı; `parse` bozuk/eksik kaydı fabrika ayarına onarır, aralık dışı sayıyı kırpar.
- `src/model.ts` + `src/model.test.ts`: `deviceModelContract(model, jakKimlikleri)` (`@audiovibe/device-kit/testing`).
- Paketin kendi `CLAUDE.md`'si: kaynak (proje dosyalarındaki klasör), tasarım/plan yolu, klasör düzeni, kontrol komutu.

### 5. Görünüm, fotoğraflarla birebir
- `src/ui/Front.tsx`, `Rear.tsx`, renkler cihazın kendi css'inde (paneldeki `tokens.css`'e cihaz rengi girmez); vida, LED, XLR, fiş `@audiovibe/device-kit/ui`'dan.
- Koordinatlar fotoğraftan ölçülür; logolar fotoğraftan çizilir (görsel kopyalanmaz).
- Karşılaştırma: Playwright ile çizimin ekran görüntüsü alınır, fotoğrafla yan yana tek görsel yapılır (`ekipman/<marka-model>/karsilastirma-on.png`, `-arka.png`), fark listesi çıkar, kapanana kadar düzeltilir. Mert'e bu görsel gösterilir; "fark kalmadı" onayı hafızaya yazılır.
- `src/device.ts`: `View`, `RearView`, `<slug>Views`. Kontrolde fare tutma `useHold` kalıbı (X32 `ui/controls.tsx`).
- jsdom testleri: bir düğme durumu değiştirir, arka jak tıklaması `onJack('<id>')` çağırır.

### 6. Panel bağlantısı
- `apps/web/src/domain/catalog.ts` satırı (tür, marka, model, kategori, `view`/`rear` modelden, jaklar), `domain/deviceModels.ts`, `screens/workspace/deviceViews.ts`, `apps/web/package.json` bağımlılığı.
- Çizim `ui/DeviceIcon.tsx` `DRAWINGS`: cihazın kendi yerleşimi, ön görünümünün ekran görüntüsünden ölçülerek (genel çizimle bırakma); yeni kategori varsa `Home.tsx` `DEVICE_GROUPS` ve `equipment.category.*` metinleri.
- Mikserse: `domain/workspace.ts` (`wireSource`, `plugInOrder`, `inputDevices`, splitter kuralları `needsSplitter`/`shareSource`), `domain/listen.ts` (`trackFeeds`, `listeners`, `mixerRole`), `screens/workspace/<Ad>Host.tsx` + `<Ad>Tab.tsx`, `AudioHost.tsx` (çalan mikser), `DeviceTab.tsx`, Sahne'de MON yerleşimi (`stageLayout.ts`).
- Panel metinleri i18n anahtarlarıyla, `tr.json` ve `en.json` birebir.
- Testler: katalogda jak sayısı, kaynak doğru jaklara takılıyor, Rio'lu projede eski davranış değişmiyor, eski kayıt açılınca çökme yok.

### 7. İç işleyiş ve ses
- Mikser: kendi worklet'i (`src/audio/<slug>Worklet.ts`), CL5'in DSP'si yeniden kullanılır (`@audiovibe/cl5/dsp/eqDsp`, `dynDsp`, `reverbDsp`, `fxTypes`), motora `setPortGains(owner, …)` ile bağlanır. Başka mikserle birlikte çalmaz; çalan mikser son açılan sekmedir.
- Stage box: `headAmps: true` ve `unitId` ile mikserle head amp eşitlemesi kendiliğinden gelir.
- Saf kurallar (`src/model/`) testli; worklet dosyası testler dışında import edilmez.

### 8. Kılavuzla karşılaştırma
- Menü menü, tuş tuş: kılavuzun ilgili bölümü (yalnız o sayfalar) ile çizim ve davranış karşılaştırılır. Fark listesi proje dosyalarına: `ekipman/<marka-model>/kilavuz-farklari.md` (✅ kapandı / ⬜ açık / bilerek farklı).
- Menüler tek yerden tanımlanır (X32 `ui/screen/specs.ts` gibi) ve test edilir (`src/menus.test.ts`).
- Doğrulanamayan her davranış kodda `TODO(verify)` ve roadmap'te "gerçek cihazda denenmeli".

### 9. Mikser dosyası (projenin asıl amacı)
- Gerçek konsolun dosyası dışa/içe aktarılır (`ExportMenu.tsx`, `ImportButton.tsx`, paket içinde `model/<format>.ts` + test). Mert'in `ornek-*` dosyalarıyla gidiş-dönüş testi; dosya yoksa `TODO(verify)`.

### 10. Otomatik testler (CI)
- `.github/workflows/ci.yml`: yeni paket **Birim testleri** ve **Tip denetimi** listelerine; React/arayüz kodu varsa **Lint** listesine.
- Tarayıcı turu: `apps/web/e2e/<slug>.mjs` (`x32.mjs` örneği: önizleme projesi, cihaz + hoparlör, sitenin sesleri, ön/arka ekran görüntüsü, ölçer hareket ediyor mu) ve CI'nin `tarayici` işine bir adım.

### 11. Belgeler ve hafıza
- `docs/roadmap.md` E4'e madde (✅ biten, kalanlar listesi), `docs/handoff.md` "Şu an"a kısa paragraf, sözleşme değiştiyse `docs/device-contract.md`, paket `CLAUDE.md`.
- Proje hafızası `devices-status.md`: biten / açık ve Mert'in kararları.

### 12. Birleştirme
- Kendi `claude/<konu>` dalında; kontroller geçince (`superpowers:verification-before-completion`) main'e `--no-ff` birleştir ve gönder. PR yalnız Mert isterse. CI sonucu: `gh api repos/mertcobn/audiovibe-studio/actions/runs?branch=<dal>`.
- Kontroller: paket `npx vitest run && npx tsc -b && npx oxlint src`; panel `cd apps/web && npx vitest run && npx tsc -b && pnpm lint && pnpm build`; e2e `node apps/web/e2e/<slug>.mjs` (ses adımları `E2E_OPUS` ister). `*.tsbuildinfo` değişikliklerini geri al.

### Aşama raporu (her aşama sonunda, Mert'e)

Kısa, sade Türkçe, en çok 5 satır:
- Ne bitti (bir cümle) ve nerede görülür (site, hangi sekme, hangi düğme).
- Görsel varsa ek (karşılaştırma görseli).
- Açık kalanlar ve "gerçek cihazda denenmeli" olanlar.
- Mert'ten gereken bir şey varsa en başta.

Aşamalar: (1) veri denetimi, (2) tasarım + plan, (3) görünüm birebir, (4) panelde çalışıyor (ses dahil), (5) kılavuz karşılaştırması, (6) birleştirildi ve sitede.

## Token ve performans kuralları

- **Tek başlık:** bir ekipmanın bütün işi tek konuşma başlığında yürür; paralel başlık açılmaz (çakışma ve tekrar okuma olur).
- **Başlangıç okuması yalnız:** `CLAUDE.md` + handoff "Şu an" + roadmap E bölümü + bu rehber + örnek paketin `CLAUDE.md`'si. handoff'un geri kalanı ve eski planlar yalnız gerekince, `grep` ile.
- **PDF'ler:** önce içindekiler (ilk 2-4 sayfa, `pdftotext -f 1 -l 4`), sayfa listesini tasarım belgesine yaz, sonra yalnız o sayfaları oku (`pdftotext -f N -l M`; görsel gerekirse `pdftoppm -f N -l N -r 100`). Bütün PDF'i okuma.
- **Fotoğraflar:** karşılaştırma görselleri küçük ölçekte (genişlik ≤ 2000 px), aynı görseli tekrar tekrar açma.
- **Testler:** kırılan testi tek başına yeniden çalıştır; bütün takımı yalnız aşama sonunda.
- **Alt ajan yok:** Mert ya da bu rehber istemedikçe ajan açılmaz.
- **Hafıza:** her karar (kapsam, Mert'in onayı, bilerek farklı bırakılan şey) öğrenildiği anda proje hafızasına (`devices-status.md`) yazılır; uzun bilgiler repoya (tasarım, roadmap), hafızaya yalnız kısa işaret.
- **Kullanım biterse:** iş durursa 30 dakikada bir yeniden dene (Mert'in kuralı); kaldığın yer plan dosyasındaki işaretli kutulardır.
