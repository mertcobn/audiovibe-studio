
# CL5 Demo Learning: Proje Planı

Çalışma adı: CL5 Demo Learning
Hazırlanma tarihi: 2 Ekim 2026
Hazırlayanlar: Mert ve Claude (soru cevap görüşmesi)
Son güncelleme: 6 Aralık 2026 (16. oturum: EQ ve HPF sesi işler, §4.2; önceki 5 Aralık 2026, 15. oturum: efekt rack'lerinde reverb sesi işler, §4.2; önceki 8 Ekim 2026, 14. oturum: yayına alma kararı; önceki: 7 Ekim 2026, 1-7. adım tamamlandı; sıradaki 8. adım; Mert'in 7 Ekim kararları: logo, repo, işleme, şarkı adı, fabrika patch'i, ABOUT, delay ve surround kapsam dışı)

Bu belgede her madde üç etiketten birini taşır:

* **Karar**: Mert'in söylediği ya da onayladığı şey.
* **Öneri**: Claude'un önerdiği, henüz Mert'in tek tek onaylamadığı şey.
* **Açık**: Karara bağlanması gereken konu.

---

## 1. Amaç ve kitle

**Karar.** Site, Yamaha CL5 konsolunun routing mantığını tarayıcıda, gerçek konsolun önündeymiş gibi öğretir. Üretici editör yazılımları routing'i gösterir ama sinyal işlemez ve dinlenemez, bu yüzden yapılan route'un doğru çalışıp çalışmadığı anlaşılamaz. Bu site gerçek ses sinyali akıtır, kullanıcı kurduğu sistemin çalışıp çalışmadığını duyarak test eder.

**Karar.** Kitle: DAW kullanmayı bilen, mixer ve canlı ses işine girmeden önce hazırlık yapmak isteyen kişiler. Hedef, "iş işte öğrenilir ama iş bilmeden iş gelmez" engelini kırmak.

**Karar.** Şimdilik konu yalnızca routing. Site ileride büyüyebilir.

**Karar.** Mixer'ın ne olduğunu bilmek ön koşuldur. Site bunu anlatmaz, hiçbir yönlendirme, ders, ipucu ya da yardım paneli yoktur.

---

## 2. Temel ilkeler

1. **Birebir aynı konsol.** Arayüz tasarımı CL5 ile birebir aynıdır ve konsolun içi de birebir CL5 gibi çalışır. Amaç, CL5'i işlemciler dışında tarayıcıda birebir kullanılabilir hale getirmektir. Fader ve pan dahil her şey gerçekten çalışır. Yanlış patch yapan kişi duymaz, doğru yapan duyar. Konsol gerçek fabrika durumunda açılır. **Karar (3 Ekim 2026):** Davranış kılavuzda ve gerçek konsolda nasılsa birebir öyledir; "mantıklı mı" diye tartışılmaz.
2. **Sandbox (kum havuzu).** Görev, liste, tur, ders yok. Kullanıcının önünde açık bir konsol var, 26 kanal sürekli akıyor, gerisi kullanıcıya ait. Aux'u ana çıkış gibi kullanıp L ve R'yi ayrı işlemek dahil, ne isterse yapar.
3. **Tam konsol.** Arayüz eksiksiz olmalı. Siteye giren kişi "CL5 kullanabiliyorum" diyebilmeli. ~~Konsola eklenen tek ekstra, kanalları dinlemek için bas dinle (basılı tut) butonudur.~~ **Karar (6 Ekim 2026, Mert):** bas-dinle butonu kaldırıldı; konsola hiçbir ekstra eklenmez. Bir kanalı ya da mix'i dinlemek için onu gerçekteki gibi bir hoparlöre ya da FOH'taki TONMEISTER IEM'e gönderirsin (§3.4).
4. **Cihaz.** Yalnızca masaüstü ve dizüstü bilgisayar. Tablet ve telefon desteklenmez.
5. **Dil.** İngilizce. Arayüz gerçek CL5 ile aynı olacağı için metinler konsoldaki gibi İngilizce kalır.
6. **Kaydetme.** Site her açılışta sıfırlanır. Kullanıcı isterse çalışmasını indirilebilir bir dosya olarak kaydeder ve sonra yükler. Hesap ve sunucu yok.

---

## 3. Sistem ve sinyal akışı

### 3.1 Giriş

**Karar.** Sesler konsola yalnızca Dante üzerinden gelir. Tek bir oturum, 26 kanal (Rio3224-D girişleri 1-26), sürekli döngüyle çalar. Kullanıcı oturum seçmez.

**Karar (3 Ekim 2026).** Kanal sayısı 20 değil 26'dır (25 parça, overhead'ler L ve R ayrı). Kaynak Cambridge MT multitrack'leridir, dosyalar m4a (AAC).

**Karar (3 Ekim 2026).** Soldaki ızgaranın altında küçük bir **source player** bulunur. Konsolun parçası değildir, sahnedeki grubun yerini tutar: oynat/duraklat, durdur, başa al, 10 sn ileri/geri, konum çubuğu, loop ve info butonu. Info kutusu seslerin Rio girişlerine sürekli geldiğini, GAIN'in çalıştığını ve giriş listesini gösterir. Açılışta çalar ve loop açıktır.

**Karar (3 Ekim 2026).** Rio girişlerinin head amp GAIN'i gerçekten çalışır. Fabrika gain'inde (−6 dB) sinyal çok düşüktür, kullanıcı gain yapmayı öğrenir. Fazla gain AD dönüştürücüyü kırpar.

**Varsayım (Öneri).** Rio girişleri 1 ila 26 her zaman bu 26 kanalı taşır. Kullanıcıdan Dante Controller benzeri bir ağ ekranında abonelik yapması beklenmez. Bu varsayım Mert'in "sürekli sinyalin geldiği kanallar" ifadesine dayanır.

**Karar.** Omni In ve slot girişleri konsolda görünür ama bu girişlere bağlı bir kaynak yoktur.

### 3.2 Konsol

**Karar.** Konsol CL5'tir. Kılavuza göre 72 mono giriş kanalı, stereo girişler, 24 MIX bus, 8 MATRIX, STEREO L ve R, MONO, DCA grupları, 64 giriş ve 64 çıkışlı Dante, 8 Omni In, 8 Omni Out ve 3 slot içerir.

### 3.3 Çıkış zinciri

**Karar.** Çıkışlar gerçekteki gibi iki aşamalıdır:

1. Konsol çıkış kanalları Output Port ekranında bir porta atanır (Dante, Omni, Slot, Digital Out).
2. Dante çıkışları, sanal Rio3224-D'nin kendi output patch'inde fiziksel çıkışlara bağlanır.

### 3.4 Sanal sahne ve bağlantı paneli

**Karar.** Hoparlörleri çıkışlara kullanıcı kendisi bağlar. Sahne kutusuna kablo takar gibi çalışan sanal bir bağlantı paneli olacaktır. Çıkış listesi ya da stage plan belgesi verilmez.

**Karar.** Başlangıç envanteri:

* Bir adet Rio3224-D
* Ana PA için sol ve sağ hoparlör
* 4 sahne monitörü
* 2 stereo kulaklık mixi (IEM)

**Karar (6 Ekim 2026, Mert).** Envantere FOH'ta, CL5'in yanında stereo bir **TONMEISTER IEM** eklendi (bas-dinle butonunun yerine; §3.5).

**Karar (6 Ekim 2026, Mert).** Envantere sahne için **side fill L/R** ve ana PA için **sub L/R** eklendi, sahne gerçek dünyaya yakın dizilir: PA tepeleri ve sub'lar sahnenin ön köşelerinde, Rio sahnede, CL5 (OMNI OUT) FOH'ta seyirci alanında. Sub'lar yalnızca bası çalar.

**Öneri.** Bağlanabilir çıkışlar: CL5'in Omni Out çıkışları ve Rio3224-D'nin çıkışları (kılavuzdaki ekranda 32 giriş, 24 çıkış görünüyor). *(5.2'de böyle yapıldı: OMNI OUT 1-8 ve Rio'nun 16 analog çıkışı; AES/EBU çıkışları 17-24 hoparlör almaz.)*

**Karar (5 Ekim 2026, 5.2, Mert).** Sahnedeki kablolar ve dinle anahtarları SAVE/LOAD dosyasına girer. Sahne konsol hafızası değildir: scene recall ona dokunmaz.

**Karar.** Zincirde bir halka eksikse (kanal kapalı, çıkış atanmamış, Rio patch'i yok, hoparlör takılı değil) ilgili hoparlör sessiz kalır.

### 3.5 Dinleme

~~**Karar (3 Ekim 2026).** Gerçek sinyal yolu kurulana kadar geçici bir dinleme yolu vardır.~~ 2. adımda kaldırıldı.

~~**Karar (5 Ekim 2026, 2. adım).** Hoparlörler ve sanal sahne gelene kadar STEREO L/R çıkışı doğrudan bilgisayarın hoparlörüne gider.~~ 5. adımda aşağıdaki kararla değişti.

**Karar (5 Ekim 2026, 5. adım, Mert).** Bilgisayarın hoparlörü bir anahtarla seçilen kaynağı çalar: **PHONES** (konsolun kulaklık çıkışı: MONITOR kaynağı, cue açıkken cue; açılışta seçili) ya da **SAHNE** (yalnızca dinle anahtarı açık sahne hoparlörleri). İkisi karışmaz. ~~Dinle butonu basılıyken yalnızca onu duyarsın.~~ (dinle butonu 6 Ekim 2026'da kaldırıldı)

**Karar (5 Ekim 2026, 5. adım, Mert).** Sanal sahne ve bağlantı paneli ayrı bir görünümdedir: sayfanın üstündeki CONSOLE / STAGE geçişiyle açılır, ses akmaya devam eder.

~~**Karar (5 Ekim 2026, 5. adım, Mert).** Dinle butonu üst paneldeki her kanal şeridinde, kanal adı ekranının üstünde küçük, konsoldan farklı renkte bir düğmedir.~~ ~~**Karar.** İki dinleme modu vardır: gerçek konsol modu ve dinle butonu.~~ Mert'in kararıyla değişti (aşağıda).

**Karar (6 Ekim 2026, Mert).** Kanal şeritlerindeki bas-dinle butonu tamamen kaldırıldı. Yerine sanal sahnenin alt kısmında, FOH'ta CL5'in yanında stereo bir **TONMEISTER IEM** (ses masasındaki kişinin kendi kulak içi monitörü) vardır: kim ne dinlemek istiyorsa onu bir mix'e/matrix'e koyar, porta ve jaka patch'ler, kablosunu takar, gerçekteki gibi. Dinleme artık yalnızca gerçek konsol yoluyladır: kulaklık (PHONES, cue dahil) ya da sahnedeki hoparlörler.

---

## 4. Kapsam

### 4.1 Gerçekten çalışacak (sinyal akıtan) parçalar

**Karar.** İşlemciler dışında konsolun her şeyi birebir CL5 gibi çalışır. Önemli olan patch sistemidir. Özellikle şunlar gerçek ses akışıyla çalışır:

* Input patch ve Output patch (Dante, Omni, Slot, Digital Out)
* Kanal ON, fader, pan, stereo ve mono gönderimi
* MIX bus (VARI ve FIXED tipleri), MATRIX, STEREO, MONO
* Gönderim noktaları ve Sends on Fader
* Insert ve Direct Out patch'leri
* Rio3224-D çıkış patch'i
* Cue, monitor ve kulaklık bölümü
* Metreler

**Karar sonucu.** Fader ve pan gerçekten kullanılır. DCA, mute group, channel link, scene ve library dahil, işlemci olmayan her şey çalışır.

**Karar sonucu.** Birebir çalışma ilkesi gereği, insert açıkken dönüş patch'i yoksa gerçek konsoldaki gibi kanalın sinyali kaybolur (kılavuzun sorun giderme bölümü bunu ses kaybı nedeni olarak gösteriyor).

### 4.2 Görünür ama sesi işlemeyen parçalar

**Karar.** EQ, dinamik işlemciler ve diğer işlemciler arayüzde mevcuttur, açılıp kapanır, ayarlanır, ama şimdilik sesi değiştirmez:

* ~~EQ ve HPF~~ (6 Aralık 2026'dan beri sesi işler, aşağıda)
* Dynamics 1 ve 2
* Efekt rack'leri (8 adet), reverb tipleri dışında
* Premium Rack (8 adet)
* GEQ rack'leri (16 adet)

**Karar (7 Ekim 2026, Mert).** İşlemciler şimdilik sesi işlemeyecek ("şimdilik hayır, ileride belki ekleriz"). §12 madde 5 kapandı.

**Karar (5 Aralık 2026, Mert).** Efekt rack'lerindeki **reverb sesi işler** ("şu an reverb çalışsın sadece", "basit olsun, performanslı olsun, sesi hiç bozmasın"). REV-X HALL/ROOM/PLATE, REVERB HALL/ROOM/STAGE/PLATE ve ST REVERB girişinden stereo reverb üretir: tip tonu seçer (HALL, ROOM, PLATE; STAGE hall gibi), REV TIME kuyruğun süresini, INI. DLY başlangıç gecikmesini belirler; MIX BAL kuru/efekt dengesi (RM s.141, fabrikada %100), BYPASS'ta giriş işlenmeden geçer. Gerçek REV-X algoritması ve diğer parametreler modellenmez (handoff karar 64). Diğer efektler, EQ, dinamikler, GEQ/PEQ ve Premium Rack yine sesi işlemez.

**Karar (6 Aralık 2026, Mert).** **EQ ve HPF sesi işler** ("normalde CL5 nasıl çalışıyorsa birebir öyle, test edilip bozmadan ve aynı olduğundan emin olarak. performansı da optimize olacak"). Bütün giriş kanallarında HPF (−12/−6 dB/oct, RM s.59), ATT ve 4 bant EQ; bütün çıkış kanallarında (MIX, MATRIX, STEREO, MONO) ATT ve 4 bant EQ (LOW bandında HPF, HIGH bandında LPF, RM s.58-59). Sıra blok diyagramındaki gibi: digital gain → HPF → PRE EQ → ATT → EQ → (dinamikler) → PRE FADER (OM s.63). TYPE I/II, shelf eğimi ve bant HPF/LPF eğimi kılavuzda yok: tahminler `src/audio/eqDsp.ts` başında `TODO(verify)` (handoff §10). Dinamikler, reverb dışındaki efektler, GEQ/PEQ ve Premium Rack yine sesi işlemez.

**Karar (7 Ekim 2026, Mert).** INPUT DELAY ve OUTPUT PORT DELAY sesi geciktirmez; surround ses yolu yapılmaz (ayarlar ve ekranlar çalışır, ses stereo kalır). İkisi de kapsam dışı.

**Karar.** Sinyal zinciri yine de öğretilecektir. Rack'lerin giriş ve çıkış patch'i, send ve return mantığı (örneğin reverb return) çalışır; reverb dışındaki işlemciler işleme yapmaz.

### 4.3 Donanıma bağlı parçalar

**Karar sonucu.** İşlemciler dışında her şey birebir çalıştığı için USB recorder, talkback, scene, library, user defined keys ve diğer tüm ekranlar da CL5'teki gibi çalışır.

**Açık.** Fiziksel donanıma bağlı parçaların (USB bellek, MIDI, GPI, word clock, ağ ve fader kalibrasyonu) tarayıcıda nasıl karşılanacağı belirlenmeli. (Talkback mikrofonu: **Karar (6 Ekim 2026, Mert)** bilgisayarın mikrofonu.) Bunlar arayüzde birebir bulunur, ama arkalarında gerçek bir cihaz olmadığı için davranışlarının sanal karşılığı tanımlanmalı.

---

## 5. Ses içeriği

**Karar.** Şimdilik sesin önemi yok. Önce mikser tamamen siteye geçecek, sesler sonra eklenecek. Mert bulduğu kanalları ilgili klasöre koyacak. Kanal dağılımı önemli değil.

**Karar.** Kaynaklar: Cambridge MT gibi yerlerden bulunan çoklu kanal kayıtlar. Bulunamazsa Mert kendisi MIDI ile basit, döngülü örnek kayıtlar hazırlayacak.

**Karar (7 Ekim 2026, Mert): olduğu gibi yayınlanır.** Eski öneri: Lisans uyarısı: Cambridge MT gibi kaynakların multitrack'leri genellikle eğitim amaçlıdır. Dosyaları herkese açık bir sitede barındırmak yeniden dağıtım sayılabilir. Yayından önce her kaynağın lisansı kontrol edilmeli, gerekirse izin alınmalı. Kendi MIDI kayıtların en güvenli yoldur.

**Öneri.** Geliştirme sırasında 20 kanala geçici, üretilmiş test sinyalleri konur.

*(3 Ekim 2026: Bu öneri ve aşağıdaki mp3/20 kanal klasör önerisi aşıldı. Mert gerçek Cambridge MT parçalarını yükledi: 26 kanal, m4a, bkz. §3.1.)*

**Öneri.** Klasör düzeni:

* `public/audio/ch01.mp3` gibi, `ch20.mp3`'e kadar
* `public/audio/channels.json`: her kanalın adı ve dosya adı

**Öneri.** Tüm dosyalar aynı uzunlukta ve aynı noktadan başlamalı ki kanallar birbiriyle senkron dönsün. mp3 dosyalarında döngü noktasında çok küçük bir boşluk duyulabilir. Kayıtlar tam ölçülere kesilirse bu sorun neredeyse ortadan kalkar.

**Öneri.** Tarayıcı kuralı: Ses, kullanıcı sayfada ilk kez tıkladığında başlar. Konsol doğrudan açılır, ilk tıklama sesi uyandırır.

---

## 6. Arayüz

**Karar.** Konsol, sitenin açılışında doğrudan kullanıcının önünde açık durur. Fabrika durumundadır, gerisini kullanıcı kendisi belirler.

**Karar.** UI komple ve CL5 ile birebir aynı tasarlanır. Referanslar: Owner's Manual, Reference Manual (Mert gönderdi) ve internetteki Yamaha kaynakları.

**Öneri.** Arayüz iki katmandan oluşur, her ikisi de kılavuzlardaki gibi:

* **Üst panel:** Channel Strip blokları (A ve C), Centralogic bölümü (B), Master bölümü, SELECTED CHANNEL bölümü, SCENE MEMORY ve MONITOR bölümü, USER DEFINED KEYS ve KNOBS, CL5'e özel meter bölümü.
* **Dokunmatik ekran:** Sağda function access area (seçili kanal, SENDS ON FADER, I/O DEVICE, CH JOB, RACK, MONITOR, METER, SETUP, RECORDER, SCENE) ve solda ana alan.

**Öneri.** Yapılacak ana alan ekranları: SELECTED CHANNEL VIEW, OVERVIEW, PATCH/NAME, DANTE SETUP ve INPUT PATCH, OUTPUT PORT, I/O DEVICE (Rio), VIRTUAL RACK (GEQ, Effect, Premium), MONITOR, METER, SETUP, SCENE LIST, CH JOB, CUSTOM FADER, USER SETUP ve RECORDER. Kesin liste Reference Manual içindekiler bölümüyle kontrol edilmeli.

~~**Açık.** Yamaha logosu ve marka işaretlerinin de birebir kullanılıp kullanılmayacağı karara bağlanmalı (Bölüm 11'deki riske bak).~~ **Karar (7 Ekim 2026, Mert): Yamaha logosu kullanılır.** Kendi çizimimiz (diyapazonlu amblem + YAMAHA yazısı) ve "DIGITAL MIXING CONSOLE CL5" çıkış metrelerinin altında; gerçekte logo ekranın üstündedir, sabit tuvalde orada yer yok (karar 5, 8. adımda yeniden bakılabilir). ABOUT sayfasında "bağımsız eğitim projesi, Yamaha ile bağlantısı yok; Yamaha, CL5, Rio3224-D, Centralogic Yamaha'nın markalarıdır" notu var.

**Karar (7 Ekim 2026, Mert).** Site kutusunda bir **ABOUT** düğmesi: projenin ne olduğu, neleri içerdiği, neleri bilerek çalıştırmadığımız (işlemciler, donanım), sesin kaynağı ve gerçek bir konsolun fareyle nasıl kullanıldığı (basılı tutma, knob'lar, fader'lar, dokun-çevir, iki parmaklı işlemler ve yerlerine kullanılacak yollar).

**Öneri.** Ekran düzeni geniş masaüstü ekranı hedefler. Küçük ekranlarda ölçeklenir.

**Karar (3 Ekim 2026).** Gerçek CL5'in üst panelinin kullanıcıya doğru eğimi yalnızca ışık ve gölgeyle hissettirilir; CSS ile 3D eğim uygulanmaz (iki deneme Mert tarafından reddedildi). Dokunmatik ekranda çok hafif bir cam yansıması vardır.

---

## 7. Fabrika durumu

**Karar.** Konsol gerçek CL5'in fabrika durumunda açılır (Scene 000, Initial Data). Gerçek konsoldaki gibi Scene 000 geri çağrılarak varsayılana dönülebilir.

**Karar (3 Ekim 2026).** Açılışta Scene 000'ın üstüne bir line check uygulanır: CH1-26 kaynak parçalarının adlarını (8 karakter) ve ikonlarını taşır (5 Ekim 2026, Mert), Rio head amp gain'leri her parçanın referans gain'inin 12 dB altındadır. Site açılınca ses kısık ama duyulur. **Karar (5 Ekim 2026, 2. adım):** line check STEREO master fader'ını da 0 dB yapar, böylece açılışta STEREO çıkışından ses gelir. Scene 000'ın kendisi fabrika verisidir; sahne "E" gösterir.

**Karar (3 Ekim 2026).** Giriş kanallarının metreleri (şerit LED'leri, OVER ve ΣCLIP lambaları) 2. adımı beklemeden çalışır. Seviye gerçek zinciri izler: Rio girişi → DANTE INPUT PATCH → kanal patch'i → digital gain. Ölçüm noktası PRE FADER (RM s.119, fabrika değeri TODO(verify)).

**Karar (7 Ekim 2026, Mert "tamamdır").** Fabrika patch'i Reference Manual s.16 tablosudur (kod buna göre):

* Girişler: CH 1-64 ← DANTE 1-64, CH 65-72 ← OMNI IN 1-8, ST IN 1L-8R ← FX 1L(A)-8R(B).
* DANTE çıkışları: 1-24 ← MIX 1-24, 25-32 ← MATRIX 1-8, 33/34 ← STEREO L/R, 35 ← MONO, 36/37 ← MONITOR L/R, 38 ← MONITOR C, 39/40 ← CUE L/R.
* OMNI OUT 1-6 ← MIX 1-6, OMNI OUT 7/8 ← STEREO L/R. FX 1L(A)-8L(A) ← MIX 17-24. DIGITAL OUT ve RECORDER IN ← STEREO L/R.
* SLOT çıkışları: SLOT1 1-16 ← MIX 1-16; SLOT2 1-8 ← MIX 17-24, 9-16 ← MATRIX 1-8; SLOT3 1-8 ← ST L/R, MONO, MONITOR L/R/C, CUE L/R.

~~Eski öneri: Dante girişleri 1-64 kanallara sırayla, Omni In patchsiz; MIX 1-24 → Dante 1-24, MATRIX → 25-32, STEREO → 33/34, MONO → 35.~~

---

## 8. Teknik öneriler (Claude)

Teknoloji seçimi Mert'in isteğiyle bu plana göre yapıldı.

### 8.1 Mimari: üç katman

1. **Model katmanı.** Saf TypeScript. Konsolun tüm durumu burada tutulur (patch tabloları, kanal ve bus parametreleri). UI ve sesten bağımsızdır, testleri en çok burada yazılır.
2. **Ses motoru.** Model durumundan Web Audio grafiğini kurar. Esas alınacak belge, Owner's Manual sonundaki Block Diagram: gönderim noktaları (PRE EQ, PRE FADER, POST ON), MIX bus tipleri (VARI ve FIXED), cue (PFL ve AFL), insert ve direct out noktaları, ST, MONO ve LCR yönlendirmesi.
3. **UI katmanı.** Modeli okur ve yazar. Panel ve dokunmatik ekran aynı model üzerinde çalışır.

### 8.2 Seçilen teknolojiler

* **Vite, React, TypeScript:** Çok sayıda etkileşimli bileşenden oluşan karmaşık bir arayüz için bileşen yapısı ve tip güvenliği gerekir.
* **Zustand:** Konsol durumunu tek bir yerde tutmak için hafif bir durum yönetimi.
* **Web Audio API:** Tarayıcıda gerçek zamanlı ses yönlendirme ve karıştırma için doğal çözüm, sunucu gerektirmez. Gerekirse AudioWorklet eklenir.
* **Vitest:** Routing mantığını (patch'in doğru ya da yanlış sonuç vermesi) otomatik test etmek için.
* **GitHub ve Vercel:** Statik site olarak yayın. Hesap ve sunucu olmadığı için ek altyapı yok.

### 8.3 Diğer teknik notlar

* Kaydet ve yükle için konsol durumu, sürüm numaralı bir JSON dosyası olarak indirilir ve geri yüklenir.
* Hedef tarayıcılar: Chrome, Edge, Firefox ve Safari'nin güncel masaüstü sürümleri.
* 20 kaynak ve bu kadar bus Web Audio için ağır bir yük değildir. Asıl yük arayüzün büyüklüğüdür.

---

## 9. Yapım sırası ve kabul ölçütleri

**Karar.** Başlangıç noktası komple UI tasarımıdır, parçalar sırayla eklenir ama hedef eksiksiz konsoldur.

**Öneri.** Sıra ve her adımın bittiğini gösteren ölçütler:

### Adım 1: Komple arayüz kabuğu

Tüm üst panel bölümleri ve dokunmatik ekran ana ekranları çizilir, ekranlar arası geçiş çalışır, tuşlar ve faderlar etkileşimlidir ama ses yoktur. EQ ve dinamikler görsel olarak mevcuttur.
Bitti ölçütü: Bölüm 6'daki ekran listesinin hepsi Reference Manual ile karşılaştırılmış ve eksiksiz.

**Karar (5 Ekim 2026).** 1. adım tamamlandı; Mert onayladı (8. oturum, tam test turundan sonra). Startup Menu kapsam dışı.

### Adım 2: Ses motoru temeli

26 kanal Rio girişleri 1 ila 26'dan DANTE 1 ila 26'ya gelir (source player ve head amp gain'i 3 Ekim 2026'da yapıldı). Fabrika patch'iyle CH 1 ila 26 sinyal alır. Fader, ON, pan, stereo gönderimi ve metreler çalışır.
Bitti ölçütü: CH 5'in ON tuşu açık ve fader'ı 0 dB iken STEREO metresi hareket eder, kapatınca durur.

**Karar (5 Ekim 2026).** 2. adım tamamlandı; Mert onayladı (9. oturum).

### Adım 3: Patch sistemi

Input patch, Output patch (Output Port), Direct Out, Insert, Rio3224-D çıkış patch'i. Patch değişikliğinde gerçek konsoldaki onay pencereleri.
Bitti ölçütü: Dante 3'ü CH 1'e patchlemek CH 1'de Dante 3'ün sinyalini gösterir. Patch'siz kanalda metre sessizdir.

**Karar (5 Ekim 2026).** 3. adım tamamlandı; Mert onayladı (9. oturum).

### Adım 4: Bus, matrix ve gruplar

MIX (VARI ve FIXED), MATRIX, STEREO, MONO, gönderim noktaları, Sends on Fader, channel link, DCA ve mute group.
Bitti ölçütü: 5 davul kanalını MIX 1'e göndermek, MIX 1'i MATRIX 1'e vermek ve bunu bir çıkış portuna atamak mümkün ve metrelerde görünür. MIX bus'ı ana çıkış gibi kullanıp L ve R'yi ayrı bus'lardan göndermek de mümkün.

**Karar (5 Ekim 2026).** 4. adım tamamlandı; Mert onayladı (9. oturum).

### Adım 5: Dinleme ve sanal sahne

Cue, monitor, kulaklık. ~~Dinle butonu.~~ Sanal sahne, bağlantı paneli ve Rio3224-D.
Bitti ölçütü: Zincir doğru kurulunca wedge ses verir. Zincirden bir halka eksik olunca sessiz kalır. ~~Dinle butonu yalnızca basılıyken çalışır, bırakınca eski dinleme durumuna dönülür.~~ (Dinle butonu 6 Ekim 2026'da kaldırıldı, yerine TONMEISTER IEM.)

Durum (10. oturum): 5.1 cue/monitor/PHONES, 5.2 sanal sahne + bağlantı paneli + PHONES/STAGE + PHONES LEVEL, 5.3 dinle butonu yapıldı; bitti ölçütü tarayıcıda geçti (`stage.mjs`, `listen.mjs`).

**Karar (6 Ekim 2026).** 5. adım tamamlandı; Mert onayladı (11. oturum).

### Adım 6: Rack'ler

Effect, Premium ve GEQ rack montajı, rack giriş çıkış patch'leri, send ve return zinciri, insert. İşlem yok.
Bitti ölçütü: Bir kanaldan FX 1'e send verip FX 1 çıkışını bir ST IN kanalına patchleyen zincir kurulabilir ve metrelerde izlenir.

Durum (10. oturum, 6 Ekim 2026): Mert'in isteğiyle 5.3/5.4'ten önce yapıldı. Rack'ler sesi işlemeden geçirir (RM s.138 giriş/çıkış kuralları), efekt send/return ve rack metreleri çalışır; bitti ölçütü tarayıcıda geçti (`fxreturn.mjs`).

**Karar (6 Ekim 2026).** 6. adım tamamlandı; Mert onayladı (11. oturum).

### Adım 7: Kalan fonksiyonlar

Scene store ve recall, library, custom fader bank, user defined keys, oscillator, talkback ekranları, kaydet ve yükle (JSON), Scene 000 ile varsayılana dönüş.

**Durum (12. oturum, 7 Ekim 2026): 7. adım tamamlandı, Mert'in onayını bekliyor.** 7.2 sahne tuşları ve 7.3 CUSTOM FADER BANK'ın sahnede saklanması (RM s.210; FADER BANK SELECT ve MASTER ataması RM s.74) yapıldı. Listedeki her madde bir tarayıcı betiğiyle doğrulandı: scene store/recall `scene.mjs`, `scenekeys.mjs`; library `proc.mjs`, `rack.mjs`; custom fader bank `customfader.mjs`, `usersetup.mjs`; user defined keys `usersetup.mjs`, `scenekeys.mjs`; oscillator `osc.mjs`; talkback `talkback.mjs`; kaydet/yükle `saveload.mjs`; Scene 000 `scene.mjs`, `customfader.mjs`.

Durum (11. oturum): Scene store/recall, library, SAVE/LOAD ve Scene 000 1. adımda yapılmıştı. **Karar (6 Ekim 2026, Mert "devam").** Kalan parçalar: 7.1 oscillator'ın gerçek sinyali (**yapıldı**: kanala girişin yerine, bus'a eklenerek, RM s.114-118; `osc.mjs`), 7.2 USER DEFINED key ile sahne işleri (**yapıldı**, 12. oturum: kılavuzla karşılaştırıldı, [UNDO] tuşu, basılı tutulan INC/DEC, LIST UP/DOWN; `scenekeys.mjs`), 7.3 CUSTOM FADER BANK'ın sahnede saklanması (**yapıldı**, 12. oturum; `customfader.mjs`). **Karar (6 Ekim 2026, Mert).** Talkback: bilgisayarın mikrofonu TALKBACK jakına takılı mikrofon sayılır (**yapıldı**, `talkback.mjs`).

### Adım 8: Cila ve yayın

Performans, tarayıcı testleri, yasal ifadeler, gerçek ses dosyalarının eklenmesi, Vercel'de yayın.

Durum (13. oturum, 7 Ekim 2026): başladı. (a) tarayıcı dayanıklılığı: osilatör yüklenemeyen tarayıcıda ses yine çalar (`resilience.mjs`); Firefox/Safari'de gerçek deneme Mert'te. (b) performans yapıldı: sesler paralel çözülüyor (hazır olma 25 → 10 sn), kütüphaneler ayrı dosya. Mert'in kararları (7 Ekim 2026): ses dosyaları 80 kbps (66 → 40 MB), Cambridge MT parçaları olduğu gibi yayınlanır (risk Mert'te), yasal not yalnızca ABOUT'ta, logo yerinde kalır. Kalan: Firefox/Safari denemesi ve Mert'in onayı.

Durum (14. oturum, 8 Ekim 2026): bozma turu (4 hata düzeltildi) ve EQ denetimi (kılavuzla 7 fark düzeltildi). **Karar (Mert):** dal `main`'e birleşir, site yayına alınır ("maine geçir de artık yayına geçelim komple").

---

## 10. VS Code ve Claude ile çalışma önerisi

**Karar.** Site VS Code'da Claude yardımıyla yapılacak, GitHub'a yüklenip Vercel'de yayınlanacak.

**Öneri.** Repo yapısı:

* `docs/` : bu plan ve referans kılavuzlar
* `src/model/` : konsol durumu ve patch mantığı
* `src/audio/` : Web Audio motoru
* `src/ui/` : React bileşenleri
* `public/audio/` : kanal dosyaları ve `channels.json`

**Öneri.** İki Yamaha kılavuzunu `docs/` içine koy ama repo herkese açıksa kılavuz PDF'lerini yükleme (telifli belgeler). Repo'yu özel tut ya da `.gitignore` ile dışarıda bırak.

**Öneri.** Repo kökünde bir `CLAUDE.md` bulunsun. İçine Bölüm 2'deki temel ilkeleri ve bu planın adım sırasını yaz ki Claude her oturumda aynı çerçevede çalışsın.

**Öneri.** Her adım ayrı bir dal ve commit olsun. GitHub'ı Vercel'e bağlarsan her gönderimde otomatik yayın olur.

**Öneri.** İlk komut örneği: "docs/ içindeki planı ve Owner's Manual'ı oku. Adım 1'i yap: CL5 üst paneli ve dokunmatik ekran ana ekranlarını React ve TypeScript ile çiz, ses ekleme."

---

## 11. Riskler

* **Telif ve marka.** Birebir arayüz kararı, Yamaha adı, logosu ve tasarımı konusunda sorun çıkarma riski taşır. Öneri: sitenin altına "bağımsız bir eğitim projesidir, Yamaha ile bağlantısı yoktur" ifadesi eklenmeli, logo ve marka grafikleri ya kullanılmamalı ya da Yamaha'dan izin alınmalı. Bu hukuki tavsiye değildir.
* **Ses lisansları.** Bölüm 5'teki uyarı.
* **Kapsamın büyüklüğü.** CL5 çok geniş bir konsol. Adımlar sıralı ilerlemezse proje dağılabilir.
* **Döngü boşlukları.** mp3 dosyalarında döngü noktasında küçük kesinti olabilir.
* **Tarayıcı ses kuralı.** Ses ilk tıklamaya kadar başlamaz.

---

## 12. Açık konular

~~1. **İşlemsiz efektler.**~~ (CLAUDE.md kararı: işlenmemiş geçer.) Eski metin: Reverb gibi bir efekt rack'i işlem yapmadığı için reverb return'ünde ne duyulacak? Sessiz mi kalsın, kuru sinyal mi geçsin? Bu, reverb return'ü öğretme hedefini doğrudan etkiliyor.
2. **Donanıma bağlı parçalar.** USB, talkback mikrofonu, MIDI, GPI, word clock, ağ ve fader kalibrasyonunun sanal karşılığı ne olacak? (Bölüm 4.3)
3. ~~**Logo ve marka.**~~ **Karar (7 Ekim 2026, Mert): Yamaha logosu kullanılır** (§6).
4. ~~**Repo görünürlüğü.**~~ **Karar (7 Ekim 2026, Mert): repo özel kalır.**
5. ~~**Ses ve işleme.**~~ **Karar (7 Ekim 2026, Mert): şimdilik işlemiyor**, ileride belki eklenir (§4.2).
6. **Şarkı adı:** **Karar (7 Ekim 2026, Mert):** info kutusuna şarkı adı yazılmaz.
