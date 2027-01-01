# audiovibe studio · Yol haritası

Güncelleme: 13 Aralık 2026. Bu belge sohbetlere ve belgelere dağılmış bütün planları ve geliştirme ihtimallerini tek yerde toplar. Kaynaklar şunlar: tasarım belgesi (`docs/superpowers/specs/2026-12-07-mikser-paneli-design.md`), `docs/handoff.md`, 9-10 Aralık sohbetleri (eksikler, ek öneriler, performans ölçümü, dışarıya açılış, ortak cihaz yapısı, DAW, yüklenen sesler).

Bir işe başlanınca buradan seçilir ve kendi planı `docs/superpowers/plans/` altında superpowers ile yazılır (önce tasarım, sonra plan, önce test). İş bitince buradaki durumu da güncellenir.

**Durum:** ✅ bitti · 🔄 sürüyor · ⏸ bekliyor (bir karar ya da Mert'ten bir şey) · ⬜ yapılmadı
**Öncelik:** **Ö1** hemen değerli, kimseyi beklemiyor · **Ö2** sırası gelince · **Ö3** ileride / fikir

---

## 1. Önerilen sıra

| Sıra | İş | Neden | Mert'ten gereken |
|---|---|---|---|
| 1 | Dışarıya açılışı bitir (H1-H4) | Sürüyor, yarım kalmasın | Yok |
| 2 | ~~Performans işleri (B1-B7)~~ ✅ bitti | | |
| 3 | ~~Otomatik testler (G1, G2)~~ ✅ bitti (CL5'in eski e2e betikleri hariç) | | |
| 4 | ~~Rio3224-D ayarlarını tutsun (E2), Splitter çizimi (E3)~~ ✅ bitti | | |
| 5 | Gerçek CL5 dosyası (C1, C2) | Projenin asıl amacı | CL Editor'dan iki örnek dosya |
| 6 | Yüklenen sesleri hesaba taşı (A4; sıkıştırma D3 bitti) | Başka bilgisayardan açma | Supabase depolama kararı |
| 7 | Ek özellikler (F1 kanal listesi, F2 virtual soundcheck, E6 kayıt cihazı, ~~F3 sahne haritası~~ F6'ya katıldı, F4 şablonlar; F6 Sahne ✅) | Siteyi gerçek bir hazırlık aracına çevirir | Hangileri, hangi sırayla |
| 8 | Yeni mikser ve cihazlar (E4: X32 ✅ ilk sürüm, diğerleri) | X32 sitede | Hangi cihazlar |

---

## 2. Bitenler

- ✅ Plan 1: panel arayüzü (projeler, kendi çalışmalarım, ekipman, çalışma alanı, sekmeler, açık/koyu tema).
- ✅ Plan 2: Google girişi ve Supabase. Canlıda çalışıyor (Mert doğruladı).
- ✅ Plan 3a / 3b: CL5 sekmede, ortak ses motoru (`packages/engine`).
- ✅ Plan 4: Rio3224-D, D2, D3 görünümleri; CL5 birebir görünüm; ön/arka panel; OMNI IN/OUT.
- ✅ Kılavuz karşılaştırması ve 5 ajanlı kara kutu testi düzeltmeleri.
- ✅ İki CL5: FOH ve Monitör birlikte duyulur.
- ✅ B tarafındaki Rio'nun LED'leri.
- ✅ Sitenin sesleri tarayıcıda önbellekte (bir kez iner).
- ✅ Yüklediğim sesler (144 kanal, kanal başı 5 dk, toplam 150 dk; tarayıcıda) ve başlangıç gain'i (tepe −24 dBFS).
- ✅ Sitenin sesleri dışında CL5 fabrika ayarıyla açılır (fader'lar 0 dB).
- ✅ DAW "Yakında" (görünür ama seçilemez); 13 Aralık 2026'dan beri seçilebilir (D1).
- ✅ Performans ölçümü (sonuçlar B bölümünde).
- ✅ F6 Sahne (13 Aralık 2026): wedge/IEM/hoparlör sekmeleri yerine tek gerçekçi sahne.
- ✅ Giriş yalnız Google (Mert: e-postayla giriş yapılmayacak).
- ✅ Kayıt küçüldü: cihaz ayarları sıkıştırılıyor (CL5'li proje ~800 KB → ~30 KB), tarayıcıda her proje ayrı kayıt, bir kayıt yalnız kendi projesini yazıyor (A1, A2).
- ✅ Site güncellenince çıkan hata ("Unexpected Application Error") düzeldi: sayfa bir kez kendiliğinden yenilenir, olmazsa "Site güncellendi / Yenile" ekranı.
- ✅ Performans (B1-B7): sayfalar parça parça yüklenir, sitenin sesleri akışla çalar, yüklenen sesler Opus ile sıkıştırılır ve arka planda hazırlanır, CL5 ekranı yalnız değişen yeri boyar, duraklatınca ses motoru dinlenir, ölçüm betiği depoda. Sayılar B bölümünde.
- ✅ Ortak cihaz yapısı (`packages/device-kit`): cihaz sözleşmesi (`docs/device-contract.md`), ortak rack parçaları, ortak testler. Rio'lar taşındı (görünüşleri aynı), panel cihazları ortak listeden okur (E1).

---

## A. Saklama ve veri

**A1. CL5 kaydını küçült** · ✅
- Fark kaydı yerine sıkıştırma (gzip) seçildi: ~800 KB → ~30 KB. Eski kayıtlar okunmaya devam ediyor.

**A2. Her projeyi ayrı sakla** · ✅
- Tarayıcıda proje başına ayrı anahtar. Sıkıştırmayla IndexedDB'ye gerek kalmadı. "En çok 6 proje" sınırı kalktı.

**A3. Supabase canlıda açık mı** · ✅ (Mert doğruladı; projeler `workspaces` tablosunda)

**A4. Supabase'e bağlı işler (Mert: "Supabase gerektirenler taşındıktan sonra")** · 🔄 · Ö2
- Yüklenen sesleri hesaba taşımak, böylece başka bilgisayardan açınca da gelsinler. Önce D3 (sıkıştırma) gerekiyor, çünkü ücretsiz planda toplam 1 GB yer var. Mert'ten: depolama kararı (ücretsiz plan mı, kullanıcı başına sınır ne).
- Proje geçmişi / anlık görüntü ("dünkü hâline dön").
- Hesap silinince projelerin ve seslerin silinmesi (H3 ile birlikte).
- ✅ Tema ve dil tercihinin hesaba yazılması (11 Aralık 2026): Supabase kullanıcı verisinde (`user_metadata.av_theme`, `av_lang`), SQL gerekmedi; girişte hesabın seçimi gelir, değişiklik hesaba yazılır (`state/prefs.ts`).
- Hesap başına sınırların sunucuda da uygulanması.

**A5. Küçük saklama işleri** · ⬜ · Ö3
- Kaydedilmeden atılan boş sayfa taslağının sesleri tarayıcıda kalıyor; temizlenmeli.
- Ertelenenler: içe aktarılan cihaz kimliği denetimi, depo dolunca yeniden deneme, İçe aktar'da aynı dosyayı tekrar seçme.

---

## B. Performans

Ölçüm: `node scripts/perf/measure.mjs` (B7; sonuçlar `docs/perf/`). 10 Aralık, bulut makinesi, üretim yapısı; dizüstünde 1,5-3 kat kötü olabilir. "%": bir çekirdeğin yüzdesi.

| Ölçü | Önce | Sonra |
|---|---|---|
| Giriş sayfasının kodu | 696 kB | 460 kB |
| Sitenin sesleri: ilk ses | 7,2 sn | 1,3 sn |
| Sitenin sesleri: bellek | +461 MB | +234 MB |
| CL5 çalarken ana iş parçacığı | %23 | %15 |
| CL5 duraklatılmış | %24,5 | %3,5 |
| 10 × 3 dk stereo yükleme: en uzun donma | 318 ms | 95 ms |
| Aynısı: tarayıcıda kaplanan yer | 156 MB | 24 MB |
| Aynısı: çalarken bellek | +369 MB | +136 MB |

Bedeli: ses artık çalarken çözülüyor. CL5 çalarken toplam işlemci aynı (%49), Rio sekmesinde %35 → %47, 20 yüklenmiş kanalla %49 → %61. Yükleme 7,9 → 12,3 sn sürüyor ama sayfa donmuyor.

**B0. Kayıt** · ✅ (A1 + A2)

**B1. Giriş sayfası gereğinden fazla kod indiriyor** · ✅
- Rio görünümleri sekmeyle, panel sayfaları açılınca yüklenir (`routes.tsx` `lazy`); Supabase ayrı parça, ilk gerektiğinde iner (`data/supabase.ts`, `state/auth.ts`).

**B2. Ses dosyası yüklerken ekran donuyor** · ✅
- Tarayıcı dosyayı ana iş parçacığının dışında çözer; ölçme ve sıkıştırma işçide (`data/uploadWorker.ts`).

**B3. Yüklenen sesler sıkıştırılmadan saklanıyor** · ✅ (D3)
- Opus 64 kbps mono (WebCodecs), IndexedDB'de paket olarak. Opus kodlayıcısı olmayan tarayıcıda eskisi gibi 16-bit; eski kayıtlar çalmaya devam eder.

**B4. Sitenin sesleri ağır** · ✅
- Ses işçisi (`packages/engine/src/stream/`) m4a paketlerini WebCodecs ile çözer, yalnız çalma noktasının 20 sn ilerisini ve 2 sn gerisini worklet'e verir. AAC çözemeyen tarayıcıda dosya bütün çözülür ve yine işçiden akar; WebCodecs hiç yoksa eski yol. Çözülen ses ffmpeg ile örnek örnek aynı.

**B5. CL5 sekmesi ekranı sürekli yeniden boyuyor** · ✅
- Şeritler, ölçer köprüsü, FAA ve SELECTED CHANNEL gövdesi ayrı yığın bağlamı (`console.css` sonu): boyama 505 → 190 ms / 5 sn, görünüş piksel piksel aynı. Kalan: React güncellemeleri (~%6) ve katman birleştirme (~%4).

**B6. Ses motoru duraklatınca da çalışıyor** · ✅
- Duraklatılınca, osilatör/talkback yoksa ve bütün ölçerler sönünce ses 1,5 sn sonra dinlenir (`packages/engine/src/idle.ts`); Oynat'la hemen döner.

**B7. Ölçüm betiğini depoya ekle** · ✅ (`scripts/perf/`; G1'e bağlanabilir)

**B8. Gerçek çok kanallı kayıtla deneme** · ⏸ · Ö2
- Mert'ten: kendi çok kanallı kaydınla "Yüklediğim sesler"i bir dene.

---

## C. Gerçek mikser dosyası (projenin asıl amacı)

Bugün "dışa aktar" bizim kendi dosyamızı indiriyor ve gerçek konsol bunu açamıyor. Menülerde "Mikser dosyasını dışa/içe aktar" için yer hazır.

**C1. CL5 dosyasını dışa aktar** · 🟡 · Ö1 (değer) · .CLF yazılıyor ve CL Editor açıyor (1 Ocak 2027); raflar, Premium Rack ve kütüphaneler örnek kayıt bekliyor (`docs/kaynaklar/cl5-clf-bicimi.md` son bölüm)
- İlk adım küçük olacak: kanal adları, input patch, head amp gain'leri.
- Mert'ten: Yamaha CL Editor'dan kaydedilmiş iki dosya. Biri boş olsun, biri birkaç kanalı adlandırılmış ve patch'lenmiş olsun.

**C2. CL5 dosyasını içe aktar ("CL5 çıktılarını açacak")** · ⬜ · Ö2
- C1'den sonra. Mert: "CL5 kaydetme kısmını ileride yapacağız."

**C3. CL5'in kaydet/yükle e2e betiği kırık** · ✅ (11 Aralık 2026: bütün CL5 tarayıcı betikleri güncellendi ve geçiyor)

---

## D. Ses kaynakları

**D1. DAW eklentisi (audiovibe Send)** · 🟡 faz 0-1 bitti (13 Aralık 2026), Mert'in Mac denemesi bekliyor · Ö2
- Mert seçti: sanal ses kartı değil, kendi DAW eklentimiz (JUCE; Mac AU+VST3, Windows VST3; AAX sonra). Her DAW kanalına takılır, kanal numarası seçilir, sinyal olduğu gibi (yalnız sol kanal) bilgisayarın içinden siteye gider; sitede "DAW" kaynağı, kanallar Rio / X32 / splitter'a kendiliğinden takılır.
- Tasarım `docs/superpowers/specs/2026-12-13-daw-eklentisi-design.md`, plan `docs/superpowers/plans/2026-12-13-daw-eklentisi.md`; eklenti `packages/daw-plugin` (CI "DAW eklentisi" Mac/Windows derler, imzasız).
- Kurulum dosyaları (14 Aralık 2026, imzasız): Mac `.pkg` (AU + VST3), Windows `.exe` (VST3, Inno Setup); `daw-v*` etiketi GitHub Release yapar (`.github/workflows/daw-plugin.yml`), `/plugins` sayfası son sürüme bağlanır. Depo gizli yapılırsa bu bağlantılar çalışmaz (dosyalar başka yere taşınmalı).
- Kalan: Mert'in Logic/Reaper denemesi (Safari köprüsü dahil); imza: Apple Developer (yılda 99 $, Developer ID + notarization), Windows kod imzalama sertifikası (faz 2); Pro Tools/AAX (faz 3).
- Pro Tools (AAX), güncel (26 Ara 2026, developer.avid.com/aax): SDK ve PACE imza araçları ücretsiz ama başvuruyla. Mert'in yapacakları: (1) my.avid.com/cpp/sdk/aax adresinden AAX SDK erişimi iste, tıklamalı lisansı kabul et; (2) indirmelerde Pro Tools Developer sürümü var, onun iLok lisansını sayfadaki formdan iste (Developer sürümü imzasız eklentiyi açar, deneme bununla); (3) dağıtım için "AAX PACE Signing Tools" başvurusu (şirket/yayıncı adına, yeni geliştiricide ~2 iş günü), fiziksel iLok 2+ gerekir; PACE bulut imza ücretli. Bizde: SDK gelince JUCE'ta AAX biçimini aç, CI'da imzasız AAX derle, Mert Developer sürümünde dener; imza araçları gelince wraptool ile imzala.
- 26 Ara 2026 (0.1.2): kanal numarası "Auto": VST3'te DAW'ın kanal sırası (channel context index; Reaper/Cubase bildirilmiş, Studio One doğrulanmadı), Logic AU'da açılış sırası. Elle seçilen ve kayıtlı numara korunur.

**D2. Yüklenen seslerde CL5 kanal adlarını dosya adlarından vermek** · ⏸ · Ö2 (önerildi, cevap bekliyor)

**D3. Yüklenen sesleri Opus ile sıkıştırmak** · ✅ (B3; A4 artık yapılabilir)

**D4. Yüklenen seslerde başlangıç seviyesi tahmini (`refGain` 30 dB sabit)** · ⬜ · Ö3 (B8 ile birlikte doğrulanmalı)

---

## E. Cihazlar

**E1. Ortak cihaz yapısı (`packages/device-kit`)** · ✅
- Kalan: hazır klasör şablonu ve CL5'in sözleşmeye taşınması (E4 ile birlikte).

**E2. Rio3224-D (ilk nesil) ayarlarını tutsun** · ✅ (11 Aralık 2026)
- Kendi kaydı var (`packages/devices/rio3224d/src/state.ts`): POWER, +48V MASTER, UNIT ID döner anahtarı (tıklayınca 1…F), 8 DIP anahtarı ve CL5'in verdiği head amp'ler. +48V LED'leri konsolun +48V'si, +48V MASTER ve güç açıkken yanar. Eski projelerdeki Rio3224-D'ler fabrika ayarıyla açılır (UNIT ID korunur).
- ✅ 19 Aralık 2026 kılavuzla: SIG −34 dBFS, DIP 1 UNIT ID aralığı 10-1F, DIP 5-6 INITIALIZE (açılışta head amp'ler fabrika). Rio3224-D2: mikser senkron olunca HA READ ONLY. Kalan: DIP kollarının hangi yönü hangi ayar (kılavuzda yalnız çizimde).

**E3. Analog splitter'ın kendi çizimi** · ✅ (11 Aralık 2026, genel "Analog splitter 32")
- `packages/devices/splitter32`: ön panelde INPUT 1-32 ve A · DIRECT OUT 1-32, arkada B · ISOLATED OUT 1-32 ve her B'nin GND LIFT anahtarı (projeyle saklanır). Ön/arka düğmesi var, kablolar iki yüzden de takılır.
- ✅ 31 Aralık 2026: gerçekçi görünüm (Mert: marka ve model yok, yalnız görünüş; özellikler aynı).

**E4. Yeni mikserler ve cihazlar** · 🟡 · Ö3
- ✅ Behringer X32 ilk sürüm (11 Aralık 2026, `packages/devices/x32`, tasarım `docs/superpowers/specs/2026-12-11-x32-design.md`): üst yüzey, ekran (HOME/METERS), arka panel; girişler doğrudan X32'nin arkasına (Rio yok); kanal/aux/FX return, gate, 4 bant EQ, kompresör, 16 bus, matrix, main LR + C, DCA, mute grup, solo, monitör/kulaklık; ses CL5'in EQ ve dinamik kodunu kullanır.
- ✅ X32 iç yapısı (11 Aralık 2026, plan `docs/superpowers/plans/2026-12-11-x32-ic-yapi.md`): ekranın 8 menü tuşu + SCENES VIEW sayfaları (HOME 7 sekme, METERS, ROUTING, SETUP, LIBRARY, EFFECTS, MUTE GRP, UTILITY, SCENES), PAGE ◀▶ / LAYER ▲▼ / 6 basılabilir enkoder, bölüm VIEW tuşları; kanal kaynağı ve OUT/AUX OUT routing'i (seste); FX 1-8 (11 tür, CL5'in efekt kodu; 1-4 bus'tan FX RTN'e, 5-8 insert); sahneler (100 yer, GO/PREV/NEXT/UNDO); kanal kütüphanesi; kopyala/yapıştır/sıfırla; ASSIGN A/B/C (sabit atamalar); talkback (mikrofon yok, monitörü DIM eder); özel solo; dışa/içe aktarmada X32 `.scn` sahne dosyası.
- X32'de kalanlar: `.scn` dosyası gerçek konsolda denenmeli (TODO(verify)), AES50/kart/P16 routing sekmeleri, SETUP remote/network/card, RTA ölçer sekmesi, sahnelerde safes/snippets/MIDI, kanal adı ikonları, USB kaydın dokunma noktası seçimi (şimdilik post-fader), GEQ efektleri, low cut eğimi ve gain ölçeği (X32 gain + 7 = motorun ölçeği) gerçek konsolla doğrulansın. CL5 + X32'nin aynı anda çalması gerekmiyor (Mert 11 Aralık, FOH/MON dinleme düğmeleri yeter).
- X32'de 11 Aralık 2026'da bitenler (kılavuz karşılaştırması): USB kaydedici/çalar (aux 7/8, kayıtlar tarayıcıda), kanal adı yazma ekranı (SETUP › scribble strip), preamps, MONITOR sayfası (solo yöntemleri, talkback A/B hedefleri, osilatör), ASSIGN'ı kullanıcının ataması (set A/B/C), efekt ve routing kütüphanesi.
- ✅ X32 menüleri kılavuzla birebir (11 Aralık 2026, fark listesi proje dosyalarında `x32/x32-menu-farklari.md`): bütün sekmeler (ROUTING 8, SETUP 7, EFFECTS home+fx1-8, SCENES 6), her sekmede 6 enkoderin kılavuzdaki sırası ve basınca ne yaptığı, LAYER ile 2. sıra (home, gate, dyn, sends, preamps), UTILITY kısayol, EVET/HAYIR soruları (PAGE ◀▶), param/chan safe sahne çağrısında, kütüphane recall listesi. Seste: kanal delay, insert pre/post, dyn EQ öncesi/sonrası, mix, gate EXP2/3/4, key filtre.
- ✅ X32 motoru baştan gözden geçirildi (26 Aralık 2026, Mert: "çalışmıyor çok fazla şeyi"; görünüme dokunulmadı): DAW sesi gain 0'da olduğu gibi çalar (13 dB fazla açılıyordu) ve kaynak DAW'a dönünce line check gain'leri fabrikaya döner; RTA 100 bant, kaynağı seçilir, HOME'da EQ'nun ve GEQ'nun altında; key kaynağı ve key solo, PEAK/RMS, LIN/LOG, AUTO, kanal ve bus link, send ve çıkış tap noktaları, direct out, OUT ve monitör gecikmesi, monitör kaynağı, FX sağ giriş, FX 1-4 insert, 28 efekt türü, snippets, tercihler sese ve menüye bağlandı.
- ✅ X32'nin eksikleri (26 Aralık 2026, ikinci tur): cue listesi (500 yer, alt numaralar, Show Control), MIDI (cue olayları, ASSIGN, program change ile sahne, DAW REMOTE Mackie/HUI/Generic CC; Web MIDI, Safari'de yok), SETUP system (kapat, yeniden başlat, kilit), user in/out routing, lamba, 32 yeni efekt türü (toplam 60).
- X32'de kalan: kütüphanenin USB içe/dışa aktarımı ve gerçek konsol dosyaları (Mert beklemeye aldı), P16/kart/AES50 çıkışları (sitede donanım yok). Doğrulanacak (TODO(verify)): yeni efektlerin tınısı ve fabrika değerleri, DAW REMOTE'ta banka ve transport tuşlarının sırası. Doğrulanacak (TODO(verify)): mute'lu kanalın pre-fader send'i, tercih adları, fabrika efektleri. Bilerek farklı: USB config E1 tarayıcıdaki dosya işlemleri, SCENES › scenes E3 Delete (gerçekte Edit).
- ✅ Aynı neden öbür mikserlerde (26 Aralık 2026): kaynak sitenin seslerinden DAW'a çevrilince CL5, DM7 ve PM7'de de elle değiştirilmemiş ad ve gain'ler fabrikaya döner, geri dönünce line check gelir (paketlerin `convertStartup`'ı). Hangi kaynakla kaydedildiği mikserin kaydında durur (`startup: 'plain'`), dönüşüm bir kez yapılır; X32 de buna geçti.
- ✅ PM7 yeni projede DAW ve yüklenen seslerle de sitenin seslerindeki gibi patch'li açılır (ad ve gain'ler fabrika; kayıtlı masanın patch'ine dokunulmaz). Kaynak yokken fabrika gibi patch'siz açılır.
- ✅ X32 menüleri ikinci kılavuz kontrolü (19 Aralık 2026, Mert "menü yanlış gibi"): METERS'a rta sekmesi (6 enkoder, 31 bant çubuk/spektrograf; çalınan sesi, yani monitörü ölçer, kaynak seçimi henüz yalnız kayıtlı), METERS channel'da gate/dinamik GR, aux/fx'te aux out, in/out'ta girişler; HOME config kaynak ve gate/dyn key kaynağı "çevir seç, bas bağla"; EQ 2./3. bas RTA; SETUP global 5. enkoder saat/tarih; SETUP config tercihler/link-pan/bus ön ayarı (bus tap listesi kalktı, sends 2. sırada); EFFECTS sağ giriş (kayıtlı, sese geçmiyor); osilatör tür/hedef bas ata. Kalan: sahnelerde cue listesi, snippets (bits), MIDI sekmesinin cue olayları, sahne içe/dışa aktarma.
- ✅ X32'nin görünümü PM7 yöntemiyle yeniden çizildi (26 Aralık 2026): üst ve arka panel fotoğraftan ölçüldü, ışık ve gölge dahil, hepsi SVG.
- ✅ Yamaha DM7 (19 Aralık 2026, `packages/devices/dm7`, plan `docs/superpowers/plans/2026-12-19-dm7.md`): görünüm fotoğraftan ölçülü çizim (26 Aralık 2026, ön ve arka), sol/orta/sağ dokunmatik ekran canlı, menüler (SCENE, METER, CH JOB, MONITOR, RACK, SETUP, I/O, RECORDER), ses (CL5 DSP), Rio ile Dante, STEREO PAIR, EQ TYPE, RTA. Kalan: `.dm7f` dosyası (örnek dosya bekliyor), fabrika patch'leri ve EQ tiplerinin şekli gerçek konsolla doğrulanmalı (TODO(verify)). ✅ 26 Aralık 2026: recorder kaydı kalıcı, SETUP anahtarları, kanal kanal FOCUS, PLAYBACK LINK, talkback +48V/GC/HPF, Premium Rack 64 yuva ve yeni işlemciler, kanal pencereleri. Açık liste `packages/devices/dm7/CLAUDE.md` "Kapanan eksikler".
- ✅ Yamaha DM7 Control (1 Ocak 2027): DM7'nin ek kontrol ünitesi, `packages/devices/dm7/src/ui/ctl`.
- ✅ Yamaha RIVAGE PM7 (CSD-R7) ve RPio622 (RPio622 26 Aralık 2026'da bitti, açık kalanlar `packages/devices/rpio622/CLAUDE.md`; plan `docs/superpowers/plans/2026-12-25-pm7-rpio622.md`): PM7 bitti (aşama 1-8, 26 Aralık 2026): görünüm, kontroller, ses, ekranlar, menüler, plug-in'ler, birebir denetim. Açık kalanlar `ekipman/yamaha-pm7/kilavuz-farklari.md` (SAVE/LOAD, CSV, kaynağı bulunamayan değerler; I/O RACK, MIDI, TC IN, USB girişleri ve gerçek MP3 26 Aralık 2026'da bitti). Sıradaki: CL5, X32, DM7'nin yeniden çizimi, sonra RPio622 (aşama 9).
- Yeni ekipman süreci (19 Aralık 2026): `docs/yeni-ekipman.md` (Mert'ten istenenler, adımlar, token kuralları), bilgi şablonu `docs/ekipman-bilgi-sablonu.md`. Mert "<model> ekle, yap" deyince uygulanır.
- Diğerleri: kablosuz mikrofon alıcısı, DI kutusu, Dante Virtual Soundcheck bilgisayarı, marka marka IEM'ler.
- Mert'ten: hangileri, hangi sırayla.

**E5. Dante ağı sekmesi** · ⬜ · Ö3 (bugün mikser ile Rio arasındaki bağ kendiliğinden kuruluyor)

**E6. Kayıt cihazı (2-track recorder)** · ⬜ · Ö2
- Bir Rio çıkışına ya da OMNI OUT'a takılır, o mix'i WAV olarak indirir.

**E8. CL5 ses işleme araçlarını çalıştır** · ✅ (10 Aralık 2026) · Ö2

- 25 Aralık 2026: görev kitabının bulduğu CL5 eksikleri düzeltildi (liste `docs/handoff.md` "Şu an"). Doğrulanacak: rack insert gecikmesi (0,5 ms), PAD tıkı ve word clock çıtlamasının düzeyi.
- Hepsi sesi işliyor: dinamikler (GR ve canlı göstergelerle), gecikmeler (INPUT, OUTPUT PORT, MONITOR), GEQ/PEQ, head amp HPF, GC, BAL, reverb'lerin bütün düğmeleri, diğer 46 efekt tipi, Premium Rack'in 7 işlemcisi ve Automixer. Güncel liste ve kalan küçük eksikler: `docs/cl5-ses-isleme-durumu.md`; ölçümler `docs/perf/2026-12-10-islemciler.txt`.
- Kalan küçükler ✅ (11 Aralık 2026): REV-X DECAY zarfı, Premium STEREO LINK, Dynamic EQ SIDECHAIN CUE ve canlı grafik, M.BAND/COMP efekt penceresindeki GR çubukları, KEY IN CUE artık KEY IN FILTER'dan geçer. Surround ve recorder kapsam dışı.

**E7. Bilinen cihaz kusurları** · ⬜ · Ö3
- OMNI'nin sesi kulakla denenmedi (MONITOR, talkback ve insert dönüşü 11 Aralık'ta bağlandı, birim testli).
- ✅ CL5 denetiminin kalanları kapandı (26 Aralık 2026): `cl5-denetim/cl5-tam-denetim.md`.
- ✅ MIX SEND ve TO STEREO/MONO 8ch pencereleri seçili kanalın bulunduğu sekizliyi gösterir (OVERVIEW'dan açılınca oranın bank'ını; `popups/windowStrips.ts`). Panel knob'una ikinci basış pencereyi kapatır; OVERVIEW'da FIXED bus düğmesinde bus numarası yazar (27 Aralık 2026, RM s.6, 15, 38).
- ✅ SELECTED CHANNEL VIEW'da ekrandaki SEND ve PAN knob'larına basınca 8ch pencereleri açılır; STEREO çiftte tek ON, FIXED bus'ta ON yok; stereo kanalın ON'u iki yanı birlikte çevirir (27 Aralık 2026, RM s.7-8).
- ✅ Ekranda olmayan CL5'in de osilatörü, talkback'i ve çıkış jakı ölçerleri var (26 Aralık 2026).
- Rio1608-D, Ri8-D, Ro8-D, RMio64-D, XMV ve ULXD sitede yok (konsolun listesinde VIRTUAL); Mert istemeden eklenmez. Kaynağı olmadığı için açık: CASCADE sesi, AES/EBU jakına takılan hoparlör L+R çalar (`TODO(verify)`).
- Gerçek konsol dosyası (`.CLF`) beklemede (Mert, 26 Aralık 2026); 29 Aralık'ta geldi, bkz. C1.
- ✅ 1 Ocak 2027: INSERT'te Dante portları, Dante SECONDARY/BIT/LATENCY'nin etkisi, Rio3224-D3 IMPEDANCE.

---

## F. Panel ve kullanım

**F1. Kanal listesi ve patch çıktısı (yazdır / PDF)** · ⬜ · Ö2. Input list, Rio patch'i, IEM/wedge listesi tek sayfada.
**F2. Virtual soundcheck** · ⬜ · Ö2. Gerçek konser kaydı yüklenir, kanallar adlarına göre doğru Rio girişlerine kendiliğinden takılır.
**F3. Sahne haritası sekmesi** · ✅ F6'ya katıldı. Sahnedeki kablolar Rio/mikser çıkışından hoparlöre ve IEM'e yerde çizilir; kaynak → splitter → Rio kabloları hâlâ cihaz sekmelerinde.
**F6. Sahne** · ✅ 13 Aralık 2026 · Sade tasarım `docs/superpowers/specs/2026-12-13-sahne-sade-design.md` (ilk üç boyutlu tasarımın yerini aldı: Mert "çok karışık"), ölçüm `docs/perf/2026-12-13-sahne.txt`.
- Tek "Sahne" sekmesi, eski CL5 sitesindeki gibi üstten iki boyutlu plan: arkada stage box çıkış plakaları, sahnede IEM ve wedge kartları, köşelerde PA ve Sub, FOH'ta mikser çıkışları ve Tonmeister IEM.
- PA L/R ve Sub L/R hazır gelir (çıkarılmaz); side fill çifti, en çok 8 wedge ve 8 IEM (Tonmeister dahil). Sub dizilimi yok.
- Kablolar kendiliğinden takılmaz: girişe bas, jaka bas (ya da sürükle); dolu jaka basınca çıkar. Sinyal olan kablo ve SIGNAL ışığı yanar (CL5'in Rio çıkış ölçerleri). X32 jakının üstünde bus adı.
- Açık: CL5 çıkışlarında mix adı (yalnız X32'de), OMNI OUT ölçerleri ışık yakmıyor.

**F4. Kendi şablonlarım** · ⬜ · Ö3. "Bu kurulumu şablon olarak kaydet."
**F5. Küçükler** · ⬜ · Ö3
- Sekmeler arasında ok tuşuyla geçiş.
- Aynı adlı iki cihaz.
- Önizleme yeni tarayıcı sekmesine taşınmıyor.
- ~~600 px altındaki düzen.~~ Bitti (13 Aralık 2026): telefonda düzenli görünüm (handoff "Telefon düzeni"); tam mobil mikser deneyimi hedef değil.
- Tam ekran reddedilince ne olacağı.

---

## G. Kalite ve güvenlik ağı

**G1. GitHub Actions** · ✅ (11 Aralık 2026). `.github/workflows/ci.yml` ("Testler"): her gönderimde bütün paketlerin birim testleri, tip denetimi, lint, build; ayrı işte panel ve X32 tarayıcı turları (sesli adımlar dahil). Sonuç GitHub'da depo → Actions sekmesinde; kırılırsa ekran görüntüleri orada indirilebilir.
**G2. Kırık ve kararsız testler** · 🔄. ✅ 19 Aralık 2026: CI'da ara ara kırılan dört test (CL5 hız sınırı artık yarım gerçek zaman, çalışma değiştirme testi, panel turunda Rio3224-D3 kaydı ve D2 arka panel) düzeldi; CL5, X32 ve DM7 için uçtan uca sinyal akışı testleri (`signalFlow.test.ts`). ✅ CL5 hız testleri yavaş ölçümde en çok üç kez ölçer (`audio/timing.ts`), ağır testlere 20 sn, jsdom beklemesi 5 sn; panel turunda bulunan gerçek hata düzeldi (ses çalarken art arda değişiklikte otomatik kayıt hiç yazmayabiliyordu; artık en geç 2 sn'de yazar). ⬜ Kalan: C3 ve CL5'in eski e2e betikleri (ayrı iş).
**G4. Geçiş öncesi düzeltmeler (13 Aralık 2026)** · ✅. Güvenlik taraması ve kullanıcı testindeki veri kaybı/çökme maddeleri: hızlı çıkış, depo dolu, uzun not, bozuk CL5 dosyası, çift tık, veritabanı sınırı (`0004_limits.sql`, Mert SQL Editor'de çalıştırır), güvenlik başlıkları.
**G3. Hata izleme (Sentry)** · ⬜ · Ö2. Kişisel veri toplanmayacak; KVKK metnine eklenecek.

---

## H. Dışarıya açılış

**H1. Tanıtım sayfası** · ✅ (girişsiz `/`)
**H2. İngilizce (TR/EN)** · ✅ (dil tarayıcıdan; TR/EN düğmesi, profilde seçim)
**H3. Hesap silme** · ✅. Mert'ten: Supabase SQL Editor'de `0003_delete_account.sql` bir kez çalıştırılmalı.
**H4. KVKK / gizlilik metni** · ✅ taslak (`/privacy`, TR/EN). Veri sorumlusu "Audio Vibe"; adres verilince `legal/privacy.ts` `CONTROLLER.address`. Hukukçuya okutulmalı.
- ~~E-postayla giriş~~: iptal edildi, giriş yalnız Google ile.

Sonrası:
**H5. Dil ülkeye göre seçilsin** (Türkiye'den Türkçe, başka yerden İngilizce, elle değiştirilebilir) · ⬜ · Ö3
**H6. Alan adı** · ✅ audiovibe.dev (13 Aralık 2026). Mert: Vercel'de domain "web" projesine, Supabase URL ayarları.
**H7. Depoyu gizli yap** · ⏸. Mert: "sonra yaparız."
**H8. Güvenlik başlıkları; çerez bandı yalnız analitik eklenirse** · 🔄 · Ö3. ✅ Güvenlik başlıkları (13 Aralık 2026, `apps/web/vercel.json`: CSP, nosniff, Referrer/Permissions-Policy, HSTS). ⬜ Çerez bandı (analitik gelirse).
**H9. Eski audiovibe.dev/cl5 demosu** · ✅ kaldırıldı, yönlendirme yok (13 Aralık 2026). audiovibe-dev ve cl5_web Vercel projeleri silinebilir.

---

## I. Mert'e açık sorular

1. C1: CL Editor örnek dosyalarını ne zaman verebilirsin?
2. D2: Yüklenen seslerde CL5 kanal adları dosya adlarından gelsin mi?
3. A4: Yüklenen sesler hesaba taşınınca kullanıcı başına ne kadar yer verilsin?
4. E3 / E4: Splitter modelleri neler? Hangi yeni mikser ve cihazlar, hangi sırayla gelsin?
5. F: Ek özelliklerden hangileri yapılsın?
6. B8 / D1: Kendi bilgisayarında çok kanallı kayıt ve DAW girişi denemesi.
7. H6 / H9: Alan adı ve eski CL5 demosu.
