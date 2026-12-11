# Devir notu

## Şu an (10 Aralık 2026, yeni oturum buradan başlar)
- **Durum:** her şey `main`'de ve GitHub'a gönderildi; açık dal yok. Site: https://web-nine-azure-23.vercel.app (Vercel, `main`'e her birleştirmede güncellenir).
- **Bitenler:** Plan 1 (panel), Plan 2 kodu (Google girişi; Supabase/Google anahtarları Mert'te, `docs/supabase-kurulum.md`), Plan 3a/3b (CL5 sekmede, ortak ses motoru `packages/engine`), Plan 4 (`docs/superpowers/plans/2026-12-09-plan4-cl5-birebir.md`: üç Rio D/D2/D3, CL5 birebir görünüm, ön/arka panel, OMNI) ve sonrasındaki kılavuz karşılaştırması + 5 ajanlı kara kutu testi düzeltmeleri (bu dosyanın en altı).
- **Performans (10 Aralık 2026, B1-B7 bitti):** ölçüm `node scripts/perf/measure.mjs` (`PERF_AAC=1` gerçek m4a ile; sonuçlar `docs/perf/`). Sayfalar `routes.tsx`'te `lazy`; Supabase SDK ilk gerektiğinde iner (`supabaseAuth(load)`). Ses: işçi varsa (WebCodecs) kaynağı **yalnız ses işçisi** (`packages/engine/src/stream/worker.ts`) worklet'e yazar (kendi MessagePort'undan: `lengths`/`blocks`/`drop`, `clear`/`reorder`); ana iş parçacığı yalnız dosyaları verir (`streamSource` in `context.ts`). Worklet eksik blokta bekler. Yüklenen sesler Opus paketleri (`PacketTrack`), IndexedDB'de; 16-bit eski kayıtlar da çalar. Duraklatınca `idle.ts` AudioContext'i askıya alır; ses üreten başka şey `setSoundHold(key, on)` ile tutar (CL5 osilatör, talkback, ölçerler). CL5 boyama yalıtımı `console.css` sonunda (`.section`/`.display-frame`/`.main-area`'ya koyma: görünüş bozuluyor). e2e ses adımları: `E2E_AAC=1` gerçek m4a (akış), yoksa Opus kopyaları (bütün çözme yolu); 25 adım.
- **Yayına hazırlık (10 Aralık 2026):** girişsiz ziyaretçi `/` adresinde tanıtım sayfasını görür (`screens/public/Landing.tsx`); `/privacy` KVKK aydınlatma metni (TR/EN, `src/legal/privacy.ts`, hukuki taslak; veri sorumlusu "Audio Vibe", audio.vibe@outlook.com, adres yok: `CONTROLLER.address` doldurulunca görünür). Panel İngilizce de (`i18n/en.json`; anahtarlar `tr.json` ile birebir, test denetler; dil tarayıcıdan, seçim `av.lang`'de; domain metin yazmaz, `Msg` anahtar döndürür). Profilde "Hesabı sil": Supabase'de `delete_my_account()` (`supabase/migrations/0003_delete_account.sql`, Mert SQL Editor'de bir kez çalıştırır, `docs/supabase-kurulum.md` 9. adım); önizlemede bu tarayıcıdaki kayıtları ve sesleri siler. E-postayla giriş yok (Mert: yalnız Google). e2e 19 adım (tarayıcı `tr-TR`).
- **Mert'in yapacağı:** `mertcobn/audiovibe-studio` deposu hâlâ herkese açık; API izni yetmiyor (403). GitHub → Settings → Change visibility → Make private.
- **Sitenin sesleri önbellekte (9 Aralık 2026):** 26 parça ilk girişte indirilir, tarayıcının Cache Storage'ında (`audiovibe-site-sounds-v<channels.json version>`) saklanır; sonraki girişlerde ağdan istenmez, yalnız çözme (decode) süresi kalır. Dosyalar değişirse `apps/web/public/cl5/audio/channels.json` içindeki `version`'ı artır; eski önbellek silinir. Kod: `packages/engine/src/soundCache.ts`.
- **DAW "Yakında" (10 Aralık 2026):** ses kaynağında DAW görünür ama seçilemez (`SOON_SOURCES`); eski projelerde ve dosyalarda DAW düşer, yalnız DAW seçiliyse Sessiz olur (`withoutSoonSources`). DAW gelince `SOON_SOURCES`'tan çıkar.
- **Kayıt küçüldü ve bölündü (10 Aralık 2026):** Supabase canlıda çalışıyor (Mert doğruladı: projeler `workspaces` tablosunda). Cihaz ayarları (`deviceState`, CL5 kaydı ~800 KB) gzip ile sıkıştırılıp `gz1:`+base64 metin olarak yazılır (`data/pack.ts`, ~30 KB): Supabase'de `data.deviceState` (`format_version` 2; 1. sürüm satırları okunmaya devam eder), tarayıcıda da aynı. Tarayıcı deposu artık proje başına anahtar `av.ws.<id>`; eski `av.workspaces.v1` ilk okumada bölünür (okunamayanlar eski anahtarda kalır). Bir kayıt yalnız kendi projesini yazar; aynı projenin yazmaları sırayla gider (`data/queue.ts`). Veritabanında değişiklik gerekmedi. Önizleme projeleri girişte hesaba taşınır (`moveLocalToAccount`); yüklenen sesler bilgisayarda kalır.
- **Yol haritası (10 Aralık 2026):** bütün planlar, açık işler ve önerilen sıra tek yerde: `docs/roadmap.md`. Bir iş bitince oradaki durumu da güncelle.
- **Güncelleme sonrası açılma (10 Aralık 2026):** site açıkken yeni sürüm yayınlanınca eski sayfa artık olmayan parçayı (`Cl5Tab-<hash>.js`) istiyordu → "Unexpected Application Error". Artık sayfa 30 sn'de en çok bir kez kendiliğinden yenilenir (`src/chunkReload.ts`, `vite:preloadError` + rotalardaki `errorElement` = `screens/RouteError.tsx`); olmazsa sade "Site güncellendi / Yenile" ekranı. `vercel.json` `/assets/` adreslerini `index.html`'e çevirmez (eksik parça gerçek 404).
- **Ortak cihaz yapısı (10 Aralık 2026):** `packages/device-kit` (`@audiovibe/device-kit`): cihaz sözleşmesi, ortak rack çizimleri, ortak testler. Rio'lar ona taşındı (görünüş birebir aynı); panel cihazları `domain/deviceModels.ts` (saf model) ve `screens/workspace/deviceViews.ts` (görünüm) listelerinden okur. Yeni cihaz: `docs/device-contract.md`. Rio görünümleri artık sekmeyle yüklenir (ana paket 820 → 709 kB).
- **Rio açık ama ses yok (10 Aralık 2026):** projeye ikinci kez girilince (ya da başka projeye geçince) Rio girişleri sessizdi, Rio'yu kapat/aç düzeltiyordu. Kök: CL5'in ses köprüsü gain'leri yalnız head amp değişince gönderiyordu; konsol yüklenip Rio sonradan bağlanınca (DEVICE MOUNT, head amp aynı) gain hiç gitmedi (`audioBridge.ts`, test `deviceGains.test.ts`). Ayrıca konsol açılırken verilen ayarlar (Yüklediğim seslerin başlangıç gain'i) kaydedilmiyordu; kayıt aboneliği artık önce kurulur (`AudioHost.tsx`).
- **Fader yalnız kafasından (10 Aralık 2026):** CL5 fader'ları (kanal, GEQ) yalnız kafası tutulunca oynar; raya basmak/tıklamak/tekerlek fader'ı oynatmaz, yakınlaştırılmış görüntü oradan kaydırılır (`controls.tsx` `Fader`, test `fader.test.tsx`; CL5'te artık jsdom testleri de var). e2e'deki `clickTrack` kafayı sürükler.
- **CL5 ses işlemcileri çalışıyor (10 Aralık 2026, E8 bitti):** dinamikler (`audio/dynDsp.ts`), GEQ/PEQ/Premium/Automixer rack birimleri (`audio/rackDsp.ts`, `premiumDsp.ts`, `model/rackProc.ts`), gecikmeler (`audio/delayDsp.ts`, `model/delays.ts`), reverb düğmeleri (`reverbDsp.ts`), diğer 46 efekt (`audio/fxTypes.ts` + ortak bloklar `fxBlocks.ts`; rack'in efekti `model/rackEffect.ts` → worklet `rackEffect.ts`), head amp HPF/GC/BAL. Kapalı ya da girişi sessiz işlemci hesap yapmaz. Durum listesi `docs/cl5-ses-isleme-durumu.md`; ölçüm `cd packages/devices/cl5 && BENCH_OUT=… npx vitest run --config scripts/bench/vitest.config.ts`, sonuçlar `docs/perf/2026-12-10-islemciler.txt`. Tarayıcı testleri `scripts/e2e/processors.mjs` (42), `reverb.mjs` (37). `rack2.mjs` 6v'deki 4 adım bu işlerden önce de kırıktı (NOTE/TEMPO betiği eski).
- **Behringer X32 (11 Aralık 2026, E4 ilk sürüm):** `packages/devices/x32` (`@audiovibe/x32`, kendi `CLAUDE.md`'si). Katalogda mikser; Rio yoksa kaynak X32'nin IN 1…'ine kendiliğinden takılır (`workspace.ts` `inputDevices`), motor portu kablo ucunun kendisi (`x32-1:IN5`, `listen.ts` `trackFeeds`); dinlenen hoparlör X32'nin OUT/AUX OUT/MON jakını duyar. Çalan mikser = son açılan mikser sekmesi (CL5 ya da X32, `AudioHost.tsx`); X32 çalıyorsa `X32Host.tsx` yükler/kaydeder, CL5 susar (ikisi birlikte çalmaz). Ses: kendi worklet'i (`x32Worklet.ts`), CL5'in `eqDsp`/`dynDsp`'si (`@audiovibe/cl5/dsp/*`); motorda port gain'leri sahibine göre (`setPortGains(owner, …)`). Tarayıcı turu `E2E_OPUS=… node apps/web/e2e/x32.mjs` (4 adım). Kalanlar roadmap E4'te.
- **Otomatik testler (11 Aralık 2026, G1):** `.github/workflows/ci.yml` her gönderimde iki iş çalıştırır: birim testleri + `tsc -b` + oxlint + build (bütün paketler), ve panel + X32 tarayıcı turları (Playwright 1.63 Chromium'u, sesler ffmpeg ile Opus'a çevrilir). Yeni paket eklenince iş akışındaki paket listesine de ekle. Sonuç: `gh api repos/mertcobn/audiovibe-studio/actions/runs?branch=<dal>`. Panel turu kırılınca `e2e/out/fail-N.png` (CI'da "e2e-ekran" eki).
- **Otomatik kayıt en geç 2 sn (11 Aralık 2026):** `store.ts` `AUTOSAVE_MAX_MS`: art arda gelen değişiklikler (CL5 kaydı 1,5 sn'de bir) 800 ms'lik beklemeyi hep yeniden başlatıyordu; o arada sayfa yenilenirse eklenen cihaz kayboluyordu (panel turu yakaladı).
- **Rio3224-D kendi ayarını tutar (11 Aralık 2026, E2):** `packages/devices/rio3224d/src/state.ts` (POWER, +48V MASTER, UNIT ID, DIP, head amp'ler; `headAmps: true`, CL5 eşitlemesi D2/D3 gibi). Eski kayıtlarda yalnız `unitId` vardı. CL5 hız testleri `audio/timing.ts` `fastest()` ile ölçer.
- **Analog splitter 32 çizildi (11 Aralık 2026, E3):** `packages/devices/splitter32` (`@audiovibe/splitter32`, kendi `CLAUDE.md`'si). Arka paneli olan modelli cihazların arkası artık `RioTab` (`rear`) ile çizilir ve jak alır; sözleşmede `RearView` ön yüzle aynı props'u alır.
- **CL5 denetimi ve düzeltmeleri (11 Aralık 2026):** tam denetim listesi proje dosyalarında (`cl5-denetim/cl5-tam-denetim.md`). Düzeltilenler: KEY IN / EFFECT / PREMIUM CUE artık cue bus'ına gelir (`monitorPath.ts` `otherCue`, rack çıkışı `rackPath.ts` `rackOutRow`; KEY IN FILTER cue'ya uygulanmıyor, TODO(verify)); OMNI IN artık MONITOR SOURCE OMNI/DEFINE'da, INPUT TO TALKBACK'te ve insert dönüşünde duyulur (insert dönüşü sinyalin yerine geçer: `rackProc.ts` `channelInserts` `col`, worklet `runInserts`); iki CL5 aynı Rio çıkışını patch'lerse yalnız FOH (ilk CL5) sürer (`jacks.ts` `yieldedJacks`, `audioBridge.ts` `setOtherClaim`, panel `OtherConsole.foh`; gerçekte son patch'leyen kazanır, TODO(verify)); sahne çağrısında OUTPUT PORT delay/gain/Ø kalır, Rio head amp'ları yalnız REMOTE HA ASSIGN WITH RECALL'da ve yalnız sahnenin bildiği Rio'larda değişir (`scene.ts`); PREVIEW'da proje canlı konsolu kaydeder (`store.ts` `liveConsole`). CL5 tarayıcı betiklerinin hepsi güncel ve geçiyor (tekerlek ±50, ölçerler motorda; `scripts/e2e/README.md`).
- **Tema ve dil hesapta (11 Aralık 2026, A4):** `state/prefs.ts` `startPrefsSync` (`RequireSession` `AccountPanel`'de): girişte hesabın `user_metadata.av_theme`/`av_lang`'i bu tarayıcıya gelir, yoksa bu tarayıcınınki yazılır; sonraki değişiklikler `auth.updateUser` ile. KVKK metnine eklendi.
- **Açık kalanlar (Mert yeni iş vermediyse buradan seç, önce ona sor):**
  - Küçükler: sekmeler arasında ok tuşu, aynı adlı iki cihaz, önizleme yeni sekmeye taşınmaz, 600 px altı düzen (masaüstü hedefli).
  - CL5 denetiminin kalanları: `cl5-denetim/cl5-tam-denetim.md` (proje dosyaları) 1. bölüm 8-12, 2. ve 3. bölümler.
  - `mixWorklet` hız testi ve `nodeGraph` zamanlaması bu bulut makinesinde yük altında ara ara kırılır (eski kodda da); tek başına çalıştırınca geçer.
- **Çalışma düzeni:** her iş ayrı dal `claude/<konu>-<zaman>`, testler geçince main'e `--no-ff` birleşir ve gönderilir (Mert web'den çalışır, "birleştir" dedi; zorla gönderme yasak, yeni dal adı kullan). Commit sonuna Co-Authored-By ve Claude-Session satırları. Mert'e sade Türkçe, "nereye tıklanır" anlat; yerel komut verme; soru sormadan çalışmasını istediğinde sorma.
- **Kontroller:** panel `cd apps/web && npx vitest run && npx tsc -b && pnpm lint && pnpm build`; CL5 `cd packages/devices/cl5 && npx vitest run && npx tsc -b && npx oxlint src` (`tsc -p` hiçbir şey denetlemez; `*.tsbuildinfo` değişikliklerini geri al). Panel e2e: `node apps/web/e2e/panel.mjs` (ses adımları `E2E_OPUS` ister). CL5 kılavuzları bu depoda yok: `mertcobn/CL5_Web` deposunun `docs/manuals/` klasöründe (gerekirse `add_repo` ile ekle, `pdftotext`/`pdftoppm` ile oku; herkese açık yere koyma).

## Eski başlık

**Dal:** `claude/panel-ui` (main'e birleştirildi) · **Plan:** `docs/superpowers/plans/2026-12-08-plan1-panel-arayuzu.md` · **Kararlar:** spec §14 ve §16

## Yapıldı
- Görev 1: monorepo + `apps/web` iskeleti, açık/koyu tema (`tokens.css`, `useTheme`), LED/düğme/kart/etiket/tema düğmesi, Türkçe metin dosyası, Vercel SPA ayarı. Vurgu rengi sade siyah/beyaz.
- Görev 2: katalog (CL5, Rio3224/1608 D/D2/D3, analog splitter, band, hoparlörler, IEM), sınırlar (`limits.ts`), kablo kuralları (jak başına tek kablo), cihaz adlandırma.
- Görev 3: kurulum durumu (yalnızca kablodan bilinenler) ve dosya dışa/içe aktarma. Hazır sahneler kaldırıldı.

- Görev 4: tarayıcıda kayıt (`localRepo`), Zustand mağazası (`panelStore`), 800 ms otomatik kayıt, taslak, kopyala, sil, içe aktar, örnek projeler.
- Görev 5: kabuk + kenar çubuğu (LED'li proje listesi, depolama uyarısı), proje sayfası (ad, ekipman özeti, kurulum durumu, notlar, kopyala/dışa aktar/sil), yeni proje, ekipman düzenleme (sınır açıklamaları, cihaz adı, çıkarırken kablo uyarısı), sağ üstte avatar + menü, `/account` profil sayfası (misafir).
- Mert'in düzeltmesi: örnek projeler kaldırıldı; misafir kullanıcı yok, `/login` giriş sayfası + `RequireSession`. Google bağlanana kadar geçici "Önizlemeyi aç" (Plan 2'de kaldır).
- Görev 6: çalışma alanı (`/w/:id`, `/blank`): cihaz sekmeleri + "+ Cihaz", CL5 sekmesinde `FitFrame` (2546 × 1300 tuval sekmeye sığar, sağ altta tam ekran; CL5 Plan 3'te bu çerçeveye girecek), Rio/splitter jak ızgarası, band/IEM/hoparlör jak listesi, tıkla-tak/çıkar, sekmede yeniden adlandırma, boş sayfa ve kendi çalışmalarım yalnızca "Kaydet" ile (çıkarken uyarı), proje otomatik kayıt.
- Mert'in düzeltmesi (spec §17): Rio ve splitter de CL5 gibi kendi görünümlü cihaz (katalogda `view`), sekme tuvali sığdırır + tam ekran; paneldeki Rio jak ızgarası kaldırıldı. Açıklama metinleri ve gri örnek yazılar kaldırıldı. IEM/hoparlör/kaynak sade jak listesi.

- Görev 7: kenar çubuğunda "İçe aktar" (hata satır içinde), uçtan uca tur `pnpm --filter web e2e` (12 adım; dev sunucusu yoksa kendisi açar; ekran görüntüleri `apps/web/e2e/out/`).

## Vercel (Mert için, tıklayarak)
1. vercel.com → Add New → Project → `mertcobn/audiovibe-studio` → Import.
2. Root Directory: `apps/web` (Edit'e tıkla, klasörü seç). Framework: Vite (kendisi bulur).
3. Diğer ayarlara dokunma → Deploy. Sonrasında main'e her birleştirmede site kendiliğinden güncellenir.
Ayar dosyası `apps/web/vercel.json` (bütün adresler `index.html`'e gider; `/p/...` sayfası yenilenince 404 olmaz).

## Sırada
- Plan 2: Supabase + Google girişi (`useSession` 'signed-in'; "Önizlemeyi aç" kalkar; `WorkspaceRepo`'nun Supabase uygulaması).
- Plan 3: temel + CL5'in taşınması (`docs/superpowers/plans/2026-12-08-plan3-temel-ve-cl5-tasima.md`); CL5 `DeviceViewTab` çerçevesine girer.
- Plan 4: Rio ve diğer cihaz projeleri (kendi görünümleriyle).
- Plan 5: tanıtım sayfası.

## 9 Aralık 2026 eklemeleri
- Son gözden geçirme düzeltmeleri: çalışmadan çalışmaya kaydetmeden geçiş, kapalı tarayıcı deposu, sekmeden cihaz çıkarma, kayıtlı çalışmada Dışa aktar / Sil.
- Spec §18: band yerine Ses kaynağı (3 seçenek), art arda cihaz ekleme, sürüklenip sağ tıkla adlandırılan sekmeler.
- Ertelenen küçükler: içe aktarılan cihaz kimliği denetimi, bozuk yerel kayıtları okuma, depo dolunca yeniden deneme, İçe aktar'da aynı dosyayı tekrar seçme, tam ekran reddi.
- Spec §19: Dışa aktar / İçe aktar menüleri. Mikser dosyası dışa ve içe aktarma girişleri "Yakında"; Plan 3'te CL5 dosyasıyla doldurulacak.

## Plan 2: Google girişi (9 Aralık 2026)
- Plan: `docs/superpowers/plans/2026-12-09-plan2-google-giris.md`. Kurulum (Mert'in tıklama adımları): `docs/supabase-kurulum.md`.
- Kod: `data/supabase.ts` (ortam değişkeni yoksa null → önizleme), `data/supabaseRepo.ts` (`workspaces` tablosu, RLS), `state/auth.ts` (AuthAdapter), `state/session.ts` (loading / signed-out / preview / signed-in), `RequireSession` girişli kullanıcıya kendi mağazasını açar ve önizleme kayıtlarını hesaba taşır.
- SQL: `supabase/migrations/0001_workspaces.sql`.
- Kapandı: çıkışta kaydedilmemiş uyarısı, girişten sonra istenen adrese dönüş.
- Sonra: e-posta ile giriş, hesabı sil (sunucu fonksiyonu gerekir), alan adı.
- Kurulum tamam (9 Aralık 2026): site `https://web-nine-azure-23.vercel.app`, Supabase projesi `vpwqldygqdgxlhbmmgnc`, Google girişi çalışıyor. Vercel yalnızca `apps/web` değişince yayınlar (boş commit yayın başlatmaz).

## Plan 3a: CL5 sekmede (9 Aralık 2026)
- Plan: `docs/superpowers/plans/2026-12-09-plan3a-cl5-sekmede.md`. CL5_Web (main 6c72fd6) `packages/devices/cl5` altına taşındı (`@audiovibe/cl5`). Kılavuz PDF'leri CL5_Web deposunda kaldı; sesler `apps/web/public/cl5/audio/` altında.
- Panel tarafı: `packages/devices/cl5/src/device.ts` (görünüm, durum dışa/içe aktarma, ses başlat/sustur). CL5 sekmesi tembel yüklenir (`screens/workspace/Cl5Tab.tsx`); ayarlar 1,5 sn sonra projenin `deviceState`'ine yazılır. Aynı anda tek CL5 açık (konsolun mağazaları tek kopya); sekme değişince durum değiştirilir, kapalı sekmenin sesi susar.
- Dışa aktar menüsünde "<CL5 adı> dosyasını dışa aktar" CL5_Web kayıt dosyasını (JSON) indirir; "Mikser dosyasını içe aktar" böyle bir dosyadan yeni proje açar.
- CL5 tek başına da çalışır: `pnpm --filter @audiovibe/cl5 dev`.
- e2e 15 adım (CL5 ayarı yenilemeden sonra kalır, mikser dosyası dışa/içe aktarılır).
- Sırada: Plan 3b (sahne, Rio, kaynak ve hoparlörler panele; tek ses motoru). Gerçek Yamaha dosya biçimi için Mert'ten gizli olmayan bir deneme sahnesi lazım.

## Rio3224-D sekmede (10 Aralık 2026)
- Rio3224-D'nin görünümü ayrı bir oturumda yapıldı (`packages/devices/rio3224d`, `@audiovibe/rio3224d`; kuralları kendi `CLAUDE.md`'sinde) ve panele bağlandı.
- Rio3224-D sekmesi Rio'nun kendisini gösterir (`screens/workspace/RioTab.tsx`, tembel yüklenir). Jaka tıklanınca tuvalin sağ üstünde kablo menüsü açılır (`JackMenu`, JackBoard'daki `JackDetail`); Kapat, Escape ya da aynı jaka ikinci tık kapatır. AES/EBU kablo almaz. Menü tam ekranda da görünür (`FitFrame` `overlay`).
- Rio3224-D2 de bağlandı (`packages/devices/rio3224d2`): çalışan ekran ve menüler (kılavuza göre). Ayarları (gain, +48V, HPF, GC, SETUP) `deviceState[cihazId]`'de saklanır (`parseRio3224D2State` bozuk veriyi onarır). Rio3224-D ayar tutmaz.
- D3 ve 1608 modelleri hâlâ yer tutucu.
- e2e 17 adım.

## Sinyal yolu kuralları (Mert, 10 Aralık 2026)
- Kaynak → (splitter →) Rio girişi; Rio girişinden mixere Dante gider (kablo değil); Rio çıkışı → sahne (hoparlör, wedge, IEM). Rio'dan Rio'ya kablo yok. Kural: `catalog.ts` `FEEDS`, `workspace.ts` `feeds` (hata `wrong`). Jak menüleri yalnız uygun hedefleri gösterir.
- "Sitenin sesleri" kablo alan bir kaynak (`SOURCE_TYPES`, uç `builtin:CH1`…`CH26`, `allDevices`). Seçilince 26 kanal ilk Rio'nun IN 1-26'sına takılır (`wireSource`; Rio1608'de ilk 16); kaynak kapanınca kablolar düşer; Rio silinince sonraki Rio'ya geçer. Kullanıcı bir kanalı başka girişe taşıyabilir.
- Eski kayıtlarda ve dosyalarda kurala aykırı kablolar atılır (dosya reddedilmez).
- Sıradaki (Plan 3b): sinyal gelince SIG LED'leri, Rio ayarlarının (gain, +48V, HPF) CL5'e yansıması ve tersi.

## Plan 3b: tek ses motoru (10 Aralık 2026)
- Plan: `docs/superpowers/plans/2026-12-10-plan3b-ortak-ses-motoru.md`.
- `packages/engine` (`@audiovibe/engine`): AudioContext, sitenin sesleri → Rio girişleri (head amp + AD, `rioWorklet.ts`), bilgisayar hoparlörü (0,2 trim, sub 100 Hz alçak geçiren), parça → Rio girişi eşlemesi (`routing`), dinleme (`listening`, saf `listenRows`), ölçer depoları (`rioMeters`, `rioOutMeters`).
- CL5: mix worklet'ini motorun bağlamında kurar; PHONES × PHONES LEVEL ya da panelin dinlediği sahneyi çalar. Sanal sahne, kablolar, VIEW / SPEAKERS PLAY CL5'ten çıktı; kayıt dosyası yalnız ön panel knob'larını tutar (eski dosyanın `stage`'inden yalnız knob'lar okunur). Source player yalnız CL5'in kendi sayfasında.
- Panel: `AudioHost` çalışma alanı açıkken motoru ve çalan CL5'i (son açılan CL5 sekmesi, yoksa ilk) tutar; sekme değişince ses sürer, çıkınca susar. Alt çubuk (`PlayerBar`, yalnız Sitenin sesleri seçiliyken): oynat/duraklat, durdur, başa al, ±10 sn, konum, döngü, **Dinle: PHONES | Sahne**. Hoparlör/IEM sekmesinde **Dinle** anahtarı; PA, Sub, Side fill'de **L | C | R**. Dinleme projeyle saklanır (`Workspace.listen`; açılış: PHONES, PA ve Sub dinlenir).
- Plan 4 adım 2: ağdaki her Rio (açık, tekil UNIT ID; `domain/units.ts` `withUnits`, `networkRios`) CL5'in DANTE SETUP / I/O DEVICE listesinde görünür ve mount edilir (`cl5/src/model/danteSetup.ts` `setOnlineDevices`, `mountOnline`; panel `setIoDevices`). Motor besleme = parça × port (`Y<unit>.<in>`, en çok 64, `engine` `setFeeds`); CL5 her port için HA kazancını verir (`getHeadAmps(unit)`), kanallar port tabanlı kaynak sütunlarından (`cl5/src/model/sourceBasis.ts`). Dinleyiciler ağdaki herhangi bir Rio'nun `Y<unit>.OUT<n>` jakından duyar.
- Rio3224-D2 ↔ CL5: CL5 yüklenince head amp'larını (gain, +48V, HPF) Rio'ya yazar; sonra hangi tarafta değişirse öbürü aynı olur, eşitse yazılmaz. Mikserin Rio'su LED'lerinde sinyali gösterir.
- Seviye: PHONES giriş kısmında tepe −38,8 dBFS (3a'da aynı ölçümle −38,2).
- e2e 21 adım; ses adımları için `E2E_OPUS` (Opus kopyaları) gerekir, yoksa atlanır.
- Plan 4 adım 3: CL5 görünümü (gerçek konsolun fotoğraflarından): sonsuz encoder / sınırlı pot ayrımı, iki kat hızlı knob, renkli SELECTED CHANNEL başlıkları, mavi ad ekranları, turuncu ON, metal fader başlığı, gri ekran çerçevesi ve üstünde YAMAHA, kitap tutacağı, kol dayama ve ön kenar (PHONES, TALKBACK; OM s.16). Site kutusu ve ABOUT kalktı. MONITOR LEVEL çalışıyor (RM s.103). Tuval 2546 × 1438.
- Plan 4 adım 4: tasarımı olan cihazlarda (CL5, üç Rio) sekmenin sağ altında **Arka panel / Ön panel** düğmesi (`catalog` `rear`, `DeviceTab` `FlipButton`, oturum boyunca cihaz başına). CL5'in arkası `cl5/src/ui/RearPanel.tsx` (2546 × 760): OMNI IN/OUT 1-8 kablo alır. OMNI IN n'e takılı parça "OMNI<n>" beslemesidir (`trackFeeds(ws, mixerId)`); CL5'te INPUT PATCH ile bir kanala OMNI n verilirse o kanaldan duyulur (OMNI HA gain'i motorda). OMNI OUT n'e bağlı hoparlör CL5'in OMNI OUT n'ini duyar.
- Plan 4 adım 5 (hata avı): ön/arka seçimi proje + cihaz başına (cihaz kimlikleri projeler arasında tekrar ediyordu); uzun kablo menüsü sağ alttaki düğmelerin üstünde biter ve kayar. OMNI'nin sesi tarayıcıda kulakla denenmedi (her halka birim testli). `mixWorklet` hız testi bu makinede yük altında ara ara kırılır (Plan 4'ten önceki kodda da).
- Açık konular: splitter'ın kendi çizimi yok (ön/arka düğmesi de yok); iki CL5 varsa yalnız çalan CL5 duyulur; Rio3224-D (ilk nesil) yalnız CL5'ten ayarlanır.

## Tam ekranda yakınlaştırma (Mert, 9 Aralık 2026)
- `ui/FitFrame.tsx` + `ui/zoom.ts`: tam ekranda iki parmakla sıkıştırma ya da Ctrl + tekerlek imlecin olduğu yere yakınlaşır (en çok ×4); Ctrl + / − / 0 da çalışır. Yakınken iki parmakla kaydırma / tekerlek görüntüyü gezdirir (knob'lar sürükleyerek döner), sığdırılmışken tekerlek knob'lara kalır; orta tuşla sürükleme de gezdirir. Düğme yok: yakınken tam ekran düğmesinin yanında yalnız "%150" gibi bir yazı, tıklayınca sığdırır. Görüntü `requestAnimationFrame` ile doğrudan DOM'da taşınır, fare tekerleği adımları kayarak gider (Mert: "kasıyor, düğme çok" üzerine). Tam ekrandan çıkınca sığdırılmış görünüme döner.

## Proje kurulumu adım adım (Mert, 9 Aralık 2026)
- Ekipman sayfası (`screens/SetupSteps.tsx`) yukarıdan aşağı: 1 Mikser, 2 Ses kaynağı, 3 Stage box ve splitter, 4 Sahne (IEM, hoparlör). Her cihazın adının hemen yanında "+", eklendiyse "×2" ve "−" (sonuncuyu çıkarır; kablosu varsa sorar). Ad değiştirme sekmelerde (sağ tık). Her "+" her zaman açık (sınır hariç).
- Ses kaynağına "Sessiz" eklendi (`SourceKind 'silent'`): diğerleriyle birlikte seçilmez.
- `isReady(ws)` / `missingSteps(ws)`: en az bir mikser ve seçilmiş bir kaynak. "Çalışma alanını aç →" eksik varken açmaz, "Mikser seçmediniz · Ses kaynağı seçmediniz" der ve eksik adımları kırmızı çerçeveler. Hazır olmayan proje `/w/:id` ile açılınca kuruluma döner; proje sayfasındaki düğme "Kuruluma devam et" olur; boş sayfa hazır olana kadar kurulum adımlarını gösterir. Mikser dosyası içe aktarınca kuruluma gider.
- Oynatıcı: her projenin şarkısı kendi yerinden sürer, yeni proje 0:00'dan başlar (`AudioHost` içinde `placeOf`, yalnız bu ziyaret boyunca). Üst şeritteki 26 kanal ölçer kaldırıldı (Mert).

## Dinle düzeltmesi (Mert, 9 Aralık 2026)
- PHONES dinlenirken bir cihazda "Dinle"ye basmak Sahne'ye geçer ve o cihazı dinletir (önceden PHONES sürüyordu, ses kesilmiyordu). Dinle düğmesi yalnız o cihaz gerçekten duyuluyorsa yanık (`isHeard`).
- IEM kulağa takılır: bir IEM dinlenince diğer her şey kapanır; bir hoparlör açılınca IEM'ler kapanır (`toggleListen`).
- Dinlenen hiçbir şey kalmayınca (son Dinle kapatılınca) kendiliğinden kulaklığa döner. Şeritteki "PHONES" düğmesinin adı "Kulaklık" oldu (panel Türkçe; CL5'in jakı yine PHONES).

## Plan 4 sonrası: kılavuzla karşılaştırma ve kara kutu testi (Mert, 9-10 Aralık 2026)
- RTA'lar gerçek sinyali çözümler (METER, EQ, GEQ, PEQ; 1/6 oktav 61 bant, RM s.121).
- Touchpad iki parmak fader ve knob üstünde onları çevirir, başka yerde kaydırır (ekrandaki knob'lar hariç, gerçekte de dokunulup çevrilir).
- 8ch pencereleri (INPUT DELAY vb.) seçili kanalın grubunu gösterir (`eightGroup.ts`, `procChannels.ts`).
- SETUP: DEVICE SELECT (RM s.231-233), USER LEVEL (s.194), SAVE/LOAD (s.212: sarı başlık, yeşil dosya listesi, WITH DANTE SETUP AND I/O DEVICE `withDanteSetup`), NETWORK ve DATE/TIME (s.225-226) kılavuzdaki gibi.
- Siteyi kodu görmeden gezen ajanların bulduklarından düzeltilenler: iki sekmede veri kaybı (`repo.ts` her işlemde depoyu yeniden okur, `storage` olayı), uzun adlar, içe aktarılan adın 120 karakter sınırı, Kopyala'ya çift tıklama, Esc ile ad geri alma, Rio kapalıyken sekme LED'i, cihaz silinince `?tab=`, konum çubuğunda klavye ve sürükleme, D2/D3 "I/O RACK" yazısı (paylaşılan `.rio-label` kuralı), CL5 arkasında kablo uçları Dante jaklarının üstünde.
- `scripts/e2e/saveload.mjs` sahne kaydetme adımında (SAVE/LOAD'dan önce) kırılıyor: `scenes.scenes[1]` boş; betik eski, bakılacak.
- Zorlama testi (5. ajan) düzeltmeleri: depodaki her kayıt `domain/stored.ts` `readStored` ile denetlenir (bozuk kayıt gizlenir ama depoda kalır; bilinmeyen cihaz kablolarıyla atlanır; geçersiz/çift kablo düşer; hesap satırları da). Depolama dolunca "dolu" denir, çalışma alanında "Kaydedilemiyor". Proje adı yazarken kaydedilir. Kopyalar numaralanır. Adlar `bdi`/`dir=auto` içinde.
- Açık kalanlar: CL5'li proje ~800 KB (tarayıcı depolamasına ~6 tane sığar; Supabase'e geçince kalkar ya da IndexedDB), 600 px altı düzen (masaüstü hedefli), sekmeler arasında ok tuşu, aynı adlı iki cihaz, önizleme yeni sekmeye taşınmaz.

## İki CL5: FOH ve Monitör (Mert, 9 Aralık 2026)
- Projedeki ilk CL5 FOH, ikincisi Monitör (`listen.ts` `mixerRole`; sekme sırası belirler, sekmeyi taşımak rolü değiştirir). Sekmede adın yanında FOH / MON yazar.
- Üst şeritte Dinle: `FOH | Monitör | Sahne` (tek CL5'te `Kulaklık | Sahne`). Kulaklıkta yalnız seçilen konsolun PHONES'u çalar; Sahne'de iki konsol birlikte çalar, her hoparlör kendi jakını sürenden duyulur (aynı Rio çıkışını iki konsol patch'lerse ikisi toplanır). Seçim `listen.phones`.
- Ekranda olan CL5 yüklü konsoldur; öbürü kayıtlı durumundan ikinci bir mixer worklet'inde çalar (`cl5` `setOtherConsole`, `engine.ts` `setOtherMix`, ortak hesap `audioBridge.ts` `mixArgs`). Öbür konsolun osilatörü, talkback mikrofonu ve ölçerleri yok; Rio head amp'leri ekrandaki konsolu izler.

## B tarafındaki Rio'nun LED'leri (Mert, 9 Aralık 2026)
- Sebep: splitter'ın B tarafındaki (ikinci) Rio CL5'e fabrika gain'iyle (−6 dB) bağlanıyordu; line check yalnız Y001'e gain veriyordu. Sinyal A tarafından ~30 dB düşük kalıyor, SIG (−40 dBFS) yanmıyordu.
- CL5 (`danteSetup.ts` `mountOnline`, `lineCheck.ts` `isFactoryHa`/`lineCheckHa`): ağa katılan, head amp'larına hiç dokunulmamış her Rio (Y001 dışında) IN 1-26'da line check gain'lerini alır. Eski projelerde de (head amp'ları tamamen fabrika ise) yüklenince düzelir; kullanıcının ayarladığı gain korunur.
- Panel (`AudioHost.tsx`): CL5 çalarken eklenen D2/D3 konsolun head amp'larını alır (REMOTE HA WITH RECALL, RM s.234); önceden kendi fabrika ayarı konsolunkini eziyordu.

## Yüklediğim sesler (9 Aralık 2026)
- Mert'in kararları: sesler kullanıcının tarayıcısında kalır (Supabase'e sonra); sitenin sesleri ile birlikte seçilmez (biri seçilince öteki kalkar); kanallar ilk Rio'nun IN 1, 2, 3…'üne kendiliğinden takılır (ilk Rio dolunca sonraki Rio).
- Sınırlar (`domain/uploads.ts`): en çok 144 kanal (iki CL5 × 72 giriş), kanal başı 5 dk, toplam 150 "sesli" kanal-dakika (sessiz kısımlar sayılmaz; çalarken bellekte ~800 MB'a kadar). Dosya 400 MB'tan büyükse okunmaz. Stereo dosya L/R iki kanal olur.
- Ekipman sayfasında "Yüklediğim sesler" seçilince "Dosya ekle" (sürükle-bırak da olur) ve kanal listesi çıkar. Dosya tarayıcıda 44.1 kHz mono 16-bit bloklara çevrilip IndexedDB'ye (`data/audioStore.ts`, `audiovibe-audio`) yazılır; projede yalnız liste (`ws.uploads`: ad, süre) durur, Supabase satırında da (`data.uploads`).
- Başka tarayıcıda açılan projede ses yoksa kanal soluk görünür ("bu tarayıcıda yok") ve sessiz çalar.
- Motor (`packages/engine`): `setSource()` çalan parçaları değiştirir; kanal eklenip çıkınca yalnız yeniler yüklenir, şarkı sürer (`reorder`). Sessiz/DAW seçiliyse hiçbir şey yüklenmez. `MAX_FEEDS` 64 → 144.
- Başlangıç gain'i (Mert, 10 Aralık 2026: "sinyal azıcık gözüksün, yüklenen sese göre"): yüklerken her kanalın tepe seviyesi ölçülür (`peak`); takıldığı Rio girişine, tepesi −24 dBFS'e (`START_PEAK_DB`) düşecek head amp gain'i CL5 üzerinden verilir (SIG yanar, kırpmaya uzak). Her girişe bir kez (`gainAt`); kullanıcı değiştirirse dokunulmaz, kablo başka girişe taşınırsa yeni giriş alır. Eski yüklemelerin tepesi ilk açılışta ölçülür.
- CL5'in açılışı (Mert, 10 Aralık 2026): "line check" (CH1-26 sitenin seslerinin adları/ikonları, düşük Rio gain'leri, ikinci Rio'ya da) yalnız sitenin sesleri seçiliyken. Başka kaynakta (yüklediğim sesler, DAW, sessiz) konsol fabrika gibi açılır: ad, ikon, gain fabrika; yalnız CH1-72 ve STEREO fader'ları 0 dB (`lineCheck.ts` `applyPlainStart`, panel `mixerStartup`, CL5 `setStartup`). Bu modda kaydedilmiş konsolda adı/ikonu hâlâ line check'inki olan kanal fabrika adına döner; konsol açıkken kaynak değişirse adlar `convertNames` ile izler (kullanıcının verdiği ada dokunulmaz).
- Proje silinince sesleri de silinir (kopyası kullanmıyorsa). Açık kalan: kaydedilmeden atılan boş sayfa taslağının sesleri tarayıcıda kalır; 144 kanallı gerçek bir multitrack ile hız denemesi yapılmadı; `refGain` yüklenen seslerde sabit 30 dB (tahmin).

