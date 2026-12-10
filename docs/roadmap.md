# audiovibe studio · Yol haritası

10 Aralık 2026. Bu belge, sohbetlere ve belgelere dağılmış bütün planları ve geliştirme ihtimallerini tek yerde toplar. Kaynaklar: tasarım belgesi (`docs/superpowers/specs/2026-12-07-mikser-paneli-design.md`), `docs/handoff.md`, 9-10 Aralık sohbetleri (eksikler listesi, ek geliştirme önerileri, performans ölçümü, dışarıya açılış, ortak cihaz yapısı, DAW, yüklenen sesler).

Bir işe başlanınca bu belgeden seçilir, kendi planı `docs/superpowers/plans/` altında superpowers ile (önce tasarım, sonra plan, önce test) yazılır. İş bitince buradaki durumu güncellenir.

**Durum:** ✅ bitti · 🔄 sürüyor · ⏸ bekliyor (bir karar ya da Mert'ten bir şey) · ⬜ yapılmadı
**Öncelik:** **Ö1** hemen değerli, kimseyi beklemiyor · **Ö2** sırası gelince · **Ö3** ileride / fikir

---

## 1. Kısa özet ve önerilen sıra

| Sıra | İş | Neden şimdi | Mert'ten gereken |
|---|---|---|---|
| 1 | Süren işleri bitir: dışarıya açılış (H1-H4), ortak cihaz yapısı (E1 ✅) | Yarım kalmasın | Yok |
| 2 | Kaydı küçült ve projeleri ayrı sakla (A1, A2) | En büyük performans sorunu; Supabase'i de ucuzlatır | Yok |
| 3 | Küçük performans işleri (B1 giriş sayfası kodu, B2 yükleme donması) | Az iş, hemen hissedilir | Yok |
| 4 | Otomatik testler (G1, G2) | Bundan sonraki her iş güvenle birleşir | Yok |
| 5 | Rio3224-D ayar tutsun (E2), sonra Splitter çizimi (E3) | E1'in üstüne ucuz | Splitter marka/modelleri (isteğe bağlı) |
| 6 | Gerçek CL5 dosyası (C1, C2) | Projenin asıl amacı | CL Editor'dan iki örnek dosya |
| 7 | Yüklenen sesleri sıkıştır, hesaba taşı (D2, D3, A4) | Bellek ve başka bilgisayardan açma | Supabase depolama kararı |
| 8 | Ek özellikler (F1 kanal listesi, F2 virtual soundcheck, E6 kayıt cihazı, F3 sahne haritası, F4 şablonlar) | Siteyi gerçek hazırlık aracına çevirir | Hangileri ve hangi sırayla |
| 9 | Yeni mikser ve cihazlar (E4 X32 ve diğerleri) | E1 bittikten sonra ucuz | Hangi cihazlar |

---

## 2. Bitenler (kayıt için)

- ✅ Plan 1: panel arayüzü (projeler, kendi çalışmalarım, ekipman, çalışma alanı, sekmeler, açık/koyu tema).
- ✅ Plan 2: Google girişi ve Supabase kodu (`docs/supabase-kurulum.md`). Handoff'a göre 9 Aralık'ta kurulum tamamlandı (bkz. A3).
- ✅ Plan 3a / 3b: CL5 sekmede, ortak ses motoru `packages/engine`.
- ✅ Plan 4: Rio3224-D, D2, D3 görünümleri; CL5 birebir görünüm; ön/arka panel; OMNI IN/OUT.
- ✅ Kılavuz karşılaştırması ve 5 ajanlı kara kutu testi düzeltmeleri.
- ✅ İki CL5: FOH ve Monitör, birlikte duyulur.
- ✅ B tarafındaki Rio'nun LED'leri.
- ✅ Sitenin sesleri tarayıcıda önbellekte (bir kez iner).
- ✅ Yüklediğim sesler (144 kanal, kanal başı 5 dk, toplam 150 dk; tarayıcıda), başlangıç gain'i (tepe −24 dBFS).
- ✅ CL5 sitenin sesleri dışında fabrika ayarıyla açılır (fader'lar 0 dB).
- ✅ DAW "Yakında" (seçilemez).
- ✅ Performans ölçümü (sonuçlar B bölümünde).
- ✅ Giriş yalnız Google (Mert, 10 Aralık: e-postayla giriş yapılmayacak).

---

## A. Saklama ve veri

**A1. CL5 kaydını küçült (yalnız fabrikadan farklı olanı sakla)** · ✅ (10 Aralık 2026: fark yerine gzip; ~800 KB → ~30 KB) · Ö1
- Sorun: CL5'li proje ~800 KB; 347 KB'ı fabrika sahnesinin (Scene 000) kopyası, 291 KB'ı dokunulmamış kanallar. Sıkıştırınca 22 KB. Kayıtta aynı veri üç kez metne çevrilip geri okunuyor. Girişli kullanıcıda her değişiklikte bu 800 KB Supabase'e gidiyor.
- Yapılacak: CL5 durumunu "fabrika + farklar" olarak yaz, okurken fabrikayla birleştir; eski kayıtlar açılmaya devam eder. Hedef proje ~20 KB.
- Bağımlılık: yok. A2 ile birlikte yapılabilir.
- Mert'ten: yok.

**A2. Her projeyi ayrı sakla, tarayıcı deposunu IndexedDB'ye taşı** · ✅ (10 Aralık 2026: proje başına localStorage anahtarı; sıkıştırmayla IndexedDB gerekmedi) · Ö1
- Sorun: tarayıcı deposu bütün projeleri tek kutuda tutuyor; her tıklamada hepsi (6 projede 4,7 MB) yeniden yazılıyor, okurken hepsi denetleniyor. 10 sn CL5 kullanımında 28 MB yazıldı. "En çok 6 proje sığar" sınırı buradan.
- Yapılacak: proje başına ayrı kayıt, IndexedDB; eski localStorage kayıtları bir kez taşınır. İki sekme uyarısı (`storage` olayı) korunur.
- Bağımlılık: yok. Önizleme ve girişsiz denemeyi etkiler; girişli kullanıcının asıl kaydı Supabase'de.
- Mert'ten: yok.

**A3. Supabase'in canlıda açık olduğunu doğrula** · ✅ (10 Aralık 2026, Mert doğruladı) · Ö1
- Çelişki: handoff "9 Aralık kurulum tamam, Google girişi çalışıyor" diyor; eksikler listesinde "Supabase açık değil" yazdı. Kod tarafı hazır: girişli kullanıcıda her proje `workspaces` tablosunda tek satır.
- Mert'ten: siteyi aç. "Google ile giriş yap" düğmesi varsa açıktır; yalnız "Önizlemeyi aç" görünüyorsa Vercel'e iki anahtar eklenmeli (adımlar `docs/supabase-kurulum.md`).

**A4. Supabase'e bağlı işler (Mert: "Supabase gerektirenler taşındıktan sonra")** · ⬜ · Ö2
- Yüklenen sesleri hesaba taşıma (başka bilgisayardan açınca sesler gelsin). Önce D3 (sıkıştırma) gerekir; ücretsiz planda 1 GB toplam yer var, sıkıştırmasız taşınamaz. Mert'ten: depolama kararı (ücretsiz plan mı, kullanıcı başına sınır ne).
- Proje geçmişi / anlık görüntü ("dünkü hâline dön").
- Hesap silinince projelerin ve seslerin silinmesi (H3 ile birlikte; tasarım §12 açık konu 6).
- Ayar tercihlerinin (tema, dil) hesaba yazılması (tasarım §5, §14).
- Hesap başına sınırlar sunucuda da uygulansın (tasarım §10).

**A5. Küçük saklama işleri** · ⬜ · Ö3
- Kaydedilmeden atılan boş sayfa taslağının sesleri tarayıcıda kalıyor; temizlensin.
- Ertelenenler (9 Aralık): içe aktarılan cihaz kimliği denetimi, depo dolunca yeniden deneme, İçe aktar'da aynı dosyayı tekrar seçme.

---

## B. Performans

Ölçüm (10 Aralık, bulut makinesi, yayındaki derleme; dizüstünde 1,5-3 kat kötü): CL5 sekmesi 0,6 sn'de açılıyor, görüntü her durumda 60 kare, iki CL5 sorunsuz. Sorunlar:

**B0. Kayıt (A1 + A2)** · en büyük sorun, A bölümünde.

**B1. Giriş sayfası gereğinden fazla kod indiriyor** · ⬜ · Ö1
- Ana paket 820 KB (246 KB sıkıştırılmış); Rio D2/D3 çizimleri `rioSync.ts`'nin kök içe aktarması yüzünden içinde. Düzelt, sayfaları parça parça yükle. Küçük iş.

**B2. Ses dosyası yüklerken ekran donuyor** · ⬜ · Ö1
- Her dosyada 0,2-0,25 sn donma; 30 dosya 13 sn. Çözme ve bloklara çevirmeyi Web Worker'a taşı.

**B3. Yüklenen sesler sıkıştırılmadan saklanıyor** · ⬜ · Ö2 (D3 ile aynı iş)
- 90 kanal-dakika = 455 MB depoda, çalarken ~800 MB bellek; 150 dk sınırında 1,3 GB'a yaklaşır. Opus ile ~10 kat küçülür.

**B4. Sitenin sesleri ağır** · ⬜ · Ö2
- İlk girişte 40 MB, çözme ~6 sn, çalarken +290 MB bellek. Şarkının başı çözülünce çalmaya başla, gerisini çalarken hazırla.

**B5. CL5 sekmesi ekranı sürekli yeniden boyuyor** · ⬜ · Ö2
- Çalarken CL5 sekmesi işlemcinin %39'u (öbür sekmeler %15); yükün çoğu ölçerler yüzünden konsolun yeniden boyanması. Ölçerler yalnız kendi alanını çizsin.

**B6. Ses motoru duraklatınca da çalışıyor** · ⬜ · Ö3
- Duraklatılmışken ~%11 işlemci. Duraklatınca worklet'i boşa al.

**B7. Ölçüm betiğini depoya ekle** · ⬜ · Ö2
- Her büyük değişiklikten sonra aynı ölçüm tekrar alınsın (G1'e bağlanabilir).

**B8. Gerçek çok kanallı kayıtla deneme** · ⏸ · Ö2
- 144 kanallık gerçek bir multitrack hiç denenmedi. Mert'ten: kendi çok kanallı kaydınla "Yüklediğim sesler"i bir dene, yavaşlık/bellek sorununu söyle.

---

## C. Gerçek mikser dosyası (projenin asıl amacı)

Amaç (tasarım §17): kullanıcı burada kurar, mikser dosyasını alır, gerçek konsola yükler. Bugün "dışa aktar" bizim JSON'umuzu indiriyor; gerçek konsol açamaz. Menülerde "Mikser dosyasını dışa/içe aktar" yeri hazır (§19).

**C1. CL5 dosyasını dışa aktar** · ⏸ · Ö1 (değer) / örnek dosya bekliyor
- Yamaha'nın dosya biçimi açık değil. İlk adım küçük: kanal adları, input patch, head amp gain'leri.
- Mert'ten: Yamaha CL Editor'dan (ücretsiz) kaydedilmiş iki dosya: biri boş, biri birkaç kanalı adlandırılmış ve patch'lenmiş. Gizli olmayan, deneme amaçlı.

**C2. CL5 dosyasını içe aktar ("CL5 çıktılarını açacak")** · ⬜ · Ö2
- Gerçek konsoldan alınan dosya yeni proje olarak açılır. C1'den sonra, aynı biçim çözümüyle.
- Mert (9 Aralık): "CL5 kaydetme kısmını ileride yapacağız." Sırası Mert'in.

**C3. CL5'in kendi kaydet/yükle e2e betiği kırık** · ⬜ · Ö2
- `scripts/e2e/saveload.mjs` sahne kaydetme adımında kırılıyor (`scenes.scenes[1]` boş; betik eski). C1'den önce onarılmalı.

---

## D. Ses kaynakları

**D1. DAW (sanal ses kartı)** · ✅ "Yakında" · ⬜ asıl iş · Ö2
- Mert: DAW sesi dışarıdan gelecek, kullanıcının kendi bilgisayarında; sinyal dışarıdan gelir.
- İlk adım deneme: Chrome, BlackHole / Loopback gibi çok kanallı bir girişten kaç kanal okuyabiliyor? (Tasarım riski: denenmeden başlanmamalı.) Sonra kanallar Rio girişlerine takılır, `SOON_SOURCES`'tan çıkar.
- Mert'ten: bir kez kendi bilgisayarında deneme (Claude nereye tıklanacağını yazar).

**D2. Yüklenen seslerde kanal adlarını dosya adından CL5'e ver** · ⬜ · Ö2
- Önerildi, cevap bekliyor. Bugün fabrika adları (ch 1…) geliyor.

**D3. Yüklenen sesleri Opus ile sıkıştır** · ⬜ · Ö2 (B3)
- A4'teki hesaba taşımanın ön şartı.

**D4. Yüklenen seslerde `refGain` tahmini** · ⬜ · Ö3
- Sabit 30 dB; gerçek kayıtlarla doğrulanmalı (B8 ile birlikte).

**D5. Virtual soundcheck** · ⬜ · Ö2 (F2'de)

---

## E. Cihazlar

**E1. Ortak cihaz yapısı (`packages/device-kit`)** · ✅ · Ö1 · 10 Aralık 2026 (sözleşme: `docs/device-contract.md`)
- Bugün üç Rio vida/LED/XLR çizimini, jak tipini, sekme bilgisini üçer kez yazıyor; panel her yerde "D2 mi D3 mü" diye soruyor.
- Yapılacak (tasarım §15): her cihaza bir "kimlik kartı" (ön/arka görünüm, tuval boyu, ayar kaydet/oku, UNIT ID, gain/+48V/HPF), ortak parçalar, ortak testler, yeni cihaz şablonu, `docs/device-contract.md`. Rio'ların görünüşü/davranışı ve kayıtlı projeler değişmez; CL5 bu adımda taşınmaz.
- Kazanç: yeni cihaz = kartı doldur + katalogda bir satır.
- Yapıldı: sözleşme, ortak parçalar, ortak testler, Rio'lar taşındı, panel cihazları listeden okur. Kalan: hazır klasör şablonu ve CL5'in sözleşmeye taşınması (E4'le birlikte).

**E2. Rio3224-D (ilk nesil) ayar tutsun** · ⬜ · Ö2 · E1'den sonra
- Bugün yalnız CL5'ten ayarlanıyor; D2 gibi kendi `deviceState`'i olmalı.

**E3. Analog splitter'ın kendi çizimi** · ⬜ · Ö2 · E1'den sonra
- Mert ertelemişti. Ön/arka düğmesi de yok. Marka/model gelecek (tasarım §18); Mert'ten: istersen modelleri söyle, yoksa genel "Analog splitter 32" çizilir.

**E4. Yeni mikserler ve cihazlar** · ⬜ · Ö3 · E1'den sonra
- Behringer X32 (ikinci mikser; kendi dosya biçimiyle, C'deki gibi).
- Kablosuz mikrofon alıcısı, DI kutusu, Dante Virtual Soundcheck bilgisayarı.
- Marka marka IEM'ler.
- Mert'ten: hangi cihazlar, hangi sırayla.

**E5. Dante ağı sekmesi** · ⬜ · Ö3
- Mikser ↔ Rio bağlantısı şimdilik ağdan kendiliğinden sayılıyor (tasarım §16); ileride Dante ağını görüp ayarlama.

**E6. Kayıt cihazı (2-track recorder)** · ⬜ · Ö2
- Bir Rio çıkışına ya da OMNI OUT'a takılır, o mix'i WAV olarak indirir (ör. IEM mix'ini sanatçıya önceden dinletmek). Gerçekte de var, birebirlik ilkesine uyar.

**E7. Bilinen cihaz kusurları** · ⬜ · Ö3
- OMNI'nin sesi tarayıcıda kulakla denenmedi (her halka birim testli).
- Öbür CL5'in (FOH/MON'dan ekranda olmayan) osilatörü, talkback'i, ölçerleri yok.

---

## F. Panel ve kullanım

**F1. Kanal listesi ve patch çıktısı (yazdır / PDF)** · ⬜ · Ö2
- Input list, Rio patch'i, IEM/wedge listesi tek sayfa. Veri zaten projede; az iş, günlük değer.

**F2. Virtual soundcheck** · ⬜ · Ö2
- Grubun gerçek konser kaydı yüklenir, kanallar adlarına göre doğru Rio girişlerine kendiliğinden takılır. "Yüklediğim sesler"in üstüne kurulur (B2, D3 önce gelirse rahatlar).

**F3. Sahne haritası sekmesi** · ⬜ · Ö2
- Bütün kablolar tek ekranda: kaynak → splitter → Rio → konsol → hoparlör. Ses gelmeyince kopuk halkayı bulmak kolaylaşır (tasarım §12 açık konu 1).

**F4. Kendi şablonlarım** · ⬜ · Ö3
- "Bu kurulumu şablon olarak kaydet". Hazır sahne kararına aykırı değil, şablonu kullanıcı yapıyor.

**F5. Küçükler** · ⬜ · Ö3
- Sekmeler arasında ok tuşuyla geçiş.
- Aynı adlı iki cihaz.
- Önizleme yeni tarayıcı sekmesine taşınmıyor.
- 600 px altı düzen (masaüstü hedefli; tanıtım ve giriş telefonda düzgün olmalı, tasarım §3).
- Tam ekran reddedilince ne olacağı.

---

## G. Kalite ve güvenlik ağı

**G1. GitHub Actions** · ⬜ · Ö1
- Her gönderimde panel + CL5 + engine + Rio testleri, tip denetimi, lint, build. Bugün testler yalnız bir oturum elle çalıştırınca koşuyor.

**G2. Kırık ve kararsız testler** · ⬜ · Ö1
- C3 (CL5 saveload e2e).
- `mixWorklet` hız testi ve `nodeGraph` zamanlaması yük altında ara ara kırılıyor (eski kodda da); CI'da kararlı hâle getir.

**G3. Hata izleme (Sentry)** · ⬜ · Ö2
- Canlıda bir kullanıcının sesi çökerse haber gelsin. Kişisel veri toplamadan. H ile uyumlu (KVKK metnine eklenmeli).

---

## H. Dışarıya açılış

**H1. Tanıtım sayfası** · 🔄 (Plan 5)
**H2. İngilizce (TR/EN)** · 🔄
**H3. Hesap silme** · 🔄 (sunucu fonksiyonu; A4'teki veri silme ile)
**H4. KVKK / gizlilik metni** · 🔄 · veri sorumlusu "Audio Vibe"; adres yer tutucu.
- ~~E-postayla giriş~~ · iptal (Mert, 10 Aralık: yalnız Google).

Sonrası:
**H5. Dil ülkeye göre** · ⬜ · Ö3 · Türkiye'den Türkçe, başka yerden İngilizce (Vercel `x-vercel-ip-country`), elle değiştirilebilir, tercih hesaba yazılır (tasarım §5).
**H6. Alan adı** · ⏸ · Ö3 · Mert'ten: alan adı. Alınınca Vercel'e eklenir; Supabase ve Google girişteki yönlendirme adresleri güncellenir.
**H7. Depoyu gizli yap** · ⏸ · Mert: "sonra yaparız". GitHub → Settings → Change visibility → Make private.
**H8. Güvenlik başlıkları, çerez bandı** · ⬜ · Ö3 · çerez bandı yalnız analitik eklenirse.
**H9. audiovibe.dev/cl5 demosu ne olacak** · ⏸ · Ö3 · Mert'in kararı (tasarım §12).

---

## I. Mert'e açık sorular (tek yerde)

1. ~~E1 ortak cihaz yapısına başlansın mı?~~ Başlandı ve bitti (10 Aralık 2026).
2. A3: sitede "Google ile giriş yap" görünüyor mu?
3. C1: CL Editor örnek dosyalarını ne zaman verebilirsin?
4. D2: yüklenen seslerde CL5 kanal adları dosya adından gelsin mi?
5. A4: yüklenen sesler hesaba taşınınca kullanıcı başına ne kadar yer?
6. E3 / E4: splitter modelleri; hangi yeni mikser ve cihazlar, hangi sırayla?
7. F: ek özelliklerden (kanal listesi, virtual soundcheck, kayıt cihazı, sahne haritası, şablonlar) hangileri?
8. B8 / D1: kendi bilgisayarında çok kanallı kayıt ve DAW girişi denemesi.
9. H6 / H9: alan adı ve eski CL5 demosu.
