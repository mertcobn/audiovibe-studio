# audiovibe studio · Yol haritası

Güncelleme: 10 Aralık 2026. Bu belge sohbetlere ve belgelere dağılmış bütün planları ve geliştirme ihtimallerini tek yerde toplar. Kaynaklar şunlar: tasarım belgesi (`docs/superpowers/specs/2026-12-07-mikser-paneli-design.md`), `docs/handoff.md`, 9-10 Aralık sohbetleri (eksikler, ek öneriler, performans ölçümü, dışarıya açılış, ortak cihaz yapısı, DAW, yüklenen sesler).

Bir işe başlanınca buradan seçilir ve kendi planı `docs/superpowers/plans/` altında superpowers ile yazılır (önce tasarım, sonra plan, önce test). İş bitince buradaki durumu da güncellenir.

**Durum:** ✅ bitti · 🔄 sürüyor · ⏸ bekliyor (bir karar ya da Mert'ten bir şey) · ⬜ yapılmadı
**Öncelik:** **Ö1** hemen değerli, kimseyi beklemiyor · **Ö2** sırası gelince · **Ö3** ileride / fikir

---

## 1. Önerilen sıra

| Sıra | İş | Neden | Mert'ten gereken |
|---|---|---|---|
| 1 | Dışarıya açılışı bitir (H1-H4) | Sürüyor, yarım kalmasın | Yok |
| 2 | Küçük performans işleri (B1 kalan kısım, B2 yükleme donması) | Az iş, hemen hissedilir | Yok |
| 3 | Otomatik testler (G1, G2) | Bundan sonraki her iş güvenle birleşir | Yok |
| 4 | Rio3224-D ayarlarını tutsun (E2), sonra Splitter çizimi (E3) | Ortak cihaz yapısının üstüne artık ucuz | Splitter marka/modelleri (isteğe bağlı) |
| 5 | Gerçek CL5 dosyası (C1, C2) | Projenin asıl amacı | CL Editor'dan iki örnek dosya |
| 6 | Yüklenen sesleri sıkıştır, hesaba taşı (D3, A4) | Bellek ve başka bilgisayardan açma | Supabase depolama kararı |
| 7 | Ek özellikler (F1 kanal listesi, F2 virtual soundcheck, E6 kayıt cihazı, F3 sahne haritası, F4 şablonlar) | Siteyi gerçek bir hazırlık aracına çevirir | Hangileri, hangi sırayla |
| 8 | Yeni mikser ve cihazlar (E4: X32 ve diğerleri) | Ortak yapı hazır | Hangi cihazlar |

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
- ✅ DAW "Yakında" (görünür ama seçilemez).
- ✅ Performans ölçümü (sonuçlar B bölümünde).
- ✅ Giriş yalnız Google (Mert: e-postayla giriş yapılmayacak).
- ✅ Kayıt küçüldü: cihaz ayarları sıkıştırılıyor (CL5'li proje ~800 KB → ~30 KB), tarayıcıda her proje ayrı kayıt, bir kayıt yalnız kendi projesini yazıyor (A1, A2).
- ✅ Site güncellenince çıkan hata ("Unexpected Application Error") düzeldi: sayfa bir kez kendiliğinden yenilenir, olmazsa "Site güncellendi / Yenile" ekranı.
- ✅ Ortak cihaz yapısı (`packages/device-kit`): cihaz sözleşmesi (`docs/device-contract.md`), ortak rack parçaları, ortak testler. Rio'lar taşındı (görünüşleri aynı), panel cihazları ortak listeden okur (E1).

---

## A. Saklama ve veri

**A1. CL5 kaydını küçült** · ✅
- Fark kaydı yerine sıkıştırma (gzip) seçildi: ~800 KB → ~30 KB. Eski kayıtlar okunmaya devam ediyor.

**A2. Her projeyi ayrı sakla** · ✅
- Tarayıcıda proje başına ayrı anahtar. Sıkıştırmayla IndexedDB'ye gerek kalmadı. "En çok 6 proje" sınırı kalktı.

**A3. Supabase canlıda açık mı** · ✅ (Mert doğruladı; projeler `workspaces` tablosunda)

**A4. Supabase'e bağlı işler (Mert: "Supabase gerektirenler taşındıktan sonra")** · ⬜ · Ö2
- Yüklenen sesleri hesaba taşımak, böylece başka bilgisayardan açınca da gelsinler. Önce D3 (sıkıştırma) gerekiyor, çünkü ücretsiz planda toplam 1 GB yer var. Mert'ten: depolama kararı (ücretsiz plan mı, kullanıcı başına sınır ne).
- Proje geçmişi / anlık görüntü ("dünkü hâline dön").
- Hesap silinince projelerin ve seslerin silinmesi (H3 ile birlikte).
- Tema ve dil tercihinin hesaba yazılması.
- Hesap başına sınırların sunucuda da uygulanması.

**A5. Küçük saklama işleri** · ⬜ · Ö3
- Kaydedilmeden atılan boş sayfa taslağının sesleri tarayıcıda kalıyor; temizlenmeli.
- Ertelenenler: içe aktarılan cihaz kimliği denetimi, depo dolunca yeniden deneme, İçe aktar'da aynı dosyayı tekrar seçme.

---

## B. Performans

10 Aralık ölçümü (bulut makinesi; dizüstünde 1,5-3 kat kötü): CL5 sekmesi 0,6 sn'de açılıyor, görüntü her durumda 60 kare, iki CL5 sorunsuz.

**B0. Kayıt** · ✅ (A1 + A2)

**B1. Giriş sayfası gereğinden fazla kod indiriyor** · 🔄 kısmen · Ö1
- Rio görünümleri artık sekme açılınca yükleniyor; ana paket 820 → 709 KB. Kalan: sayfaları parça parça yüklemek.

**B2. Ses dosyası yüklerken ekran donuyor** · ⬜ · Ö1
- Her dosyada 0,2-0,25 sn donma, 30 dosya 13 sn sürüyor. Çözmeyi arka plana (Web Worker) taşımak gerekiyor.

**B3. Yüklenen sesler sıkıştırılmadan saklanıyor** · ⬜ · Ö2 (D3 ile aynı iş)
- 90 kanal-dakika depoda 455 MB, çalarken ~800 MB bellek kullanıyor. Opus ile ~10 kat küçülür.

**B4. Sitenin sesleri ağır** · ⬜ · Ö2
- 40 MB indiriliyor, çözmesi ~6 sn sürüyor, çalarken +290 MB bellek. Şarkının başı hazır olunca çalmaya başlasın, kalanı çalarken hazırlansın.

**B5. CL5 sekmesi ekranı sürekli yeniden boyuyor** · ⬜ · Ö2
- Çalarken işlemcinin %39'unu kullanıyor (öbür sekmeler %15). Ölçerler yalnız kendi alanlarını çizmeli.

**B6. Ses motoru duraklatınca da çalışıyor** · ⬜ · Ö3 (~%11 işlemci)

**B7. Ölçüm betiğini depoya ekle** · ⬜ · Ö2 (G1'e bağlanabilir)

**B8. Gerçek çok kanallı kayıtla deneme** · ⏸ · Ö2
- Mert'ten: kendi çok kanallı kaydınla "Yüklediğim sesler"i bir dene.

---

## C. Gerçek mikser dosyası (projenin asıl amacı)

Bugün "dışa aktar" bizim kendi dosyamızı indiriyor ve gerçek konsol bunu açamıyor. Menülerde "Mikser dosyasını dışa/içe aktar" için yer hazır.

**C1. CL5 dosyasını dışa aktar** · ⏸ · Ö1 (değer) · örnek dosya bekliyor
- İlk adım küçük olacak: kanal adları, input patch, head amp gain'leri.
- Mert'ten: Yamaha CL Editor'dan kaydedilmiş iki dosya. Biri boş olsun, biri birkaç kanalı adlandırılmış ve patch'lenmiş olsun.

**C2. CL5 dosyasını içe aktar ("CL5 çıktılarını açacak")** · ⬜ · Ö2
- C1'den sonra. Mert: "CL5 kaydetme kısmını ileride yapacağız."

**C3. CL5'in kaydet/yükle e2e betiği kırık** · ⬜ · Ö2 (C1'den önce onarılmalı)

---

## D. Ses kaynakları

**D1. DAW (sanal ses kartı)** · ✅ "Yakında" · ⬜ asıl iş · Ö2
- Mert: DAW'ın sesi dışarıdan, kullanıcının kendi bilgisayarından gelecek.
- İlk adım bir deneme: Chrome, BlackHole gibi çok kanallı bir girişten kaç kanal okuyabiliyor? Ardından kanallar Rio girişlerine takılır.
- Mert'ten: kendi bilgisayarında bir kez deneme.

**D2. Yüklenen seslerde CL5 kanal adlarını dosya adlarından vermek** · ⏸ · Ö2 (önerildi, cevap bekliyor)

**D3. Yüklenen sesleri Opus ile sıkıştırmak** · ⬜ · Ö2 (B3; A4'ün ön şartı)

**D4. Yüklenen seslerde başlangıç seviyesi tahmini (`refGain` 30 dB sabit)** · ⬜ · Ö3 (B8 ile birlikte doğrulanmalı)

---

## E. Cihazlar

**E1. Ortak cihaz yapısı (`packages/device-kit`)** · ✅
- Kalan: hazır klasör şablonu ve CL5'in sözleşmeye taşınması (E4 ile birlikte).

**E2. Rio3224-D (ilk nesil) ayarlarını tutsun** · ⬜ · Ö2
- Bugün yalnız CL5'ten ayarlanıyor. D2 gibi kendi kaydı olmalı.

**E3. Analog splitter'ın kendi çizimi** · ⬜ · Ö2
- Ön/arka düğmesi de yok. Mert'ten (isteğe bağlı): marka ve modeller. Vermezsen genel "Analog splitter 32" çizilir.

**E4. Yeni mikserler ve cihazlar** · ⬜ · Ö3
- Behringer X32 (kendi dosya biçimiyle), kablosuz mikrofon alıcısı, DI kutusu, Dante Virtual Soundcheck bilgisayarı, marka marka IEM'ler.
- Mert'ten: hangileri, hangi sırayla.

**E5. Dante ağı sekmesi** · ⬜ · Ö3 (bugün mikser ile Rio arasındaki bağ kendiliğinden kuruluyor)

**E6. Kayıt cihazı (2-track recorder)** · ⬜ · Ö2
- Bir Rio çıkışına ya da OMNI OUT'a takılır, o mix'i WAV olarak indirir.

**E7. Bilinen cihaz kusurları** · ⬜ · Ö3
- OMNI'nin sesi kulakla denenmedi.
- Ekranda olmayan ikinci CL5'in osilatörü, talkback'i ve ölçerleri yok.

---

## F. Panel ve kullanım

**F1. Kanal listesi ve patch çıktısı (yazdır / PDF)** · ⬜ · Ö2. Input list, Rio patch'i, IEM/wedge listesi tek sayfada.
**F2. Virtual soundcheck** · ⬜ · Ö2. Gerçek konser kaydı yüklenir, kanallar adlarına göre doğru Rio girişlerine kendiliğinden takılır.
**F3. Sahne haritası sekmesi** · ⬜ · Ö2. Bütün kablolar tek ekranda görünür: kaynak → splitter → Rio → konsol → hoparlör.
**F4. Kendi şablonlarım** · ⬜ · Ö3. "Bu kurulumu şablon olarak kaydet."
**F5. Küçükler** · ⬜ · Ö3
- Sekmeler arasında ok tuşuyla geçiş.
- Aynı adlı iki cihaz.
- Önizleme yeni tarayıcı sekmesine taşınmıyor.
- 600 px altındaki düzen.
- Tam ekran reddedilince ne olacağı.

---

## G. Kalite ve güvenlik ağı

**G1. GitHub Actions** · ⬜ · Ö1. Her gönderimde testler, tip denetimi, lint ve build çalışsın.
**G2. Kırık ve kararsız testler** · ⬜ · Ö1. C3; `mixWorklet` hız testi ve `nodeGraph` zamanlaması yük altında ara ara kırılıyor.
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
**H6. Alan adı** · ⏸ · Ö3. Mert'ten: alan adı.
**H7. Depoyu gizli yap** · ⏸. Mert: "sonra yaparız."
**H8. Güvenlik başlıkları; çerez bandı yalnız analitik eklenirse** · ⬜ · Ö3
**H9. Eski audiovibe.dev/cl5 demosu ne olacak** · ⏸ · Ö3

---

## I. Mert'e açık sorular

1. C1: CL Editor örnek dosyalarını ne zaman verebilirsin?
2. D2: Yüklenen seslerde CL5 kanal adları dosya adlarından gelsin mi?
3. A4: Yüklenen sesler hesaba taşınınca kullanıcı başına ne kadar yer verilsin?
4. E3 / E4: Splitter modelleri neler? Hangi yeni mikser ve cihazlar, hangi sırayla gelsin?
5. F: Ek özelliklerden hangileri yapılsın?
6. B8 / D1: Kendi bilgisayarında çok kanallı kayıt ve DAW girişi denemesi.
7. H6 / H9: Alan adı ve eski CL5 demosu.
