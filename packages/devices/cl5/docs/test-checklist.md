# Test listesi

Vercel önizlemesinde (Deployments → en son dal, şu an `claude/friendly-edison-wzyi1f`) sırayla dene. 8. oturumda bu listenin bütün maddeleri Playwright betikleriyle (`scripts/e2e/`, README'deki tablo) otomatik denendi; aşağıda yalnızca **Gözle bak** ve **kulakla** maddeleri sana kalıyor. Her maddede önce ne yapacağın, ok işaretinden (→) sonra ne görmen gerektiği yazıyor. Sayfayı yenilersen konsol fabrika durumuna döner.

Ses kaynağı, GAIN ve giriş metreleri çalışıyor (§12). 2. adımdan beri sesi konsolun **STEREO çıkışından** duyuyorsun: kanal fader'ı, ON, DCA, mute group, pan, TO ST/MONO ve STEREO fader'ı/ON'u sesi etkiler (§2a). MIX/MATRIX bus'ları henüz etkilemez (4. adım). Yalnızca başlığı görünen ekran ve pencereler sonraki işler (en alttaki listeye bak).

**Ekrandaki knob'lar nasıl çevrilir:** Gerçek konsoldaki gibi, ekrandaki bir knob'a dokunursun, sonra onu **multifunction knob** ile çevirirsin. Multifunction knob'lar, ekranın hemen altındaki 8 faderin en üstündeki 8 knob'dur. Dokunduğun knob pembe çerçeve alır. Aynı satırdaki diğer knob'lar beyaz çerçeve alır, çünkü artık hepsi alttaki knob'lara bağlıdır. Her multifunction knob, ekranda tam üstündeki knob'u çevirir: 1. multifunction knob 1. sütunu, 3. knob 3. sütunu değiştirir.

Panel knob'larını çevirmek için fareyle üstüne gelip tekerleği çevir ya da tıklayıp yukarı/aşağı sürükle.

## 1. Açılış
- [ ] Sayfayı aç → Konsolun tamamı görünür. Ekranda SELECTED CHANNEL VIEW açık, sağ altta `SCENE 000 R Initial Data` ve sarı **E** var (açılışta kanal adları ve gain ayarlandığı için sahne "değiştirilmiş" sayılır).
- [ ] Ekranın sağ üstündeki kanal kutusunda `CH1 Kick In` ve davul (Kick) çizimi var: line check kanallarına kaynağın ikonu verildi (Kick, Snare, Hi-Hat, Tom, bas, gitar…; vokaller fabrikadaki mikrofon). Scene 000 çağrılınca hepsi fabrika ikonuna (mikrofon) döner.
- [ ] Sol bloktaki (Block A) kanal ekranları → `Kick In`, `Kick Out` … `BassCab`. CH1-26'nın fader'ları 0 dB'de (ekranın alt satırında `0.00`), diğerleri en altta (`-∞`). Ortadaki 8 fader → `AcGtr DI` … `EGtr 5`. Sağdaki blok → `DCA 1` … `DCA 8`. En sağdaki iki fader → `ST L` ve `MONO`.

- [ ] Konsolun üst yarısı ile fader'ların olduğu alt yarısının birleştiği yerde ince koyu bir şerit ve altında hafif bir gölge vardır (üst panel yükseltilmiş gibi görünür).
- [ ] Ortadaki dokunmatik ekranın üstünde çok hafif bir cam yansıması vardır (sol üstten çapraz inen açık bir bölge). Ekrandaki butonlar normal çalışır.

## 2. Üst panel
- [ ] Bir faderi fareyle yukarı sürükle → Kanal ekranının alt satırındaki dB değeri değişir. Shift'e basılı tutarak sürüklersen fader daha yavaş (ince ayar) hareket eder.
- [ ] Bir kanalın **ON** tuşuna bas → Yeşil ışık söner ve **kulakla:** o enstrüman susar. Tekrar bas → Yanar, ses geri gelir.
- [ ] **CUE** tuşuna bas → Sarı yanar.
- [ ] Bir kanalın **SEL** tuşuna bas → Turuncu yanar, ekranın sağ üstündeki kanal adı o kanala geçer.
- [ ] En sağdaki **STEREO** faderinin SEL tuşuna iki kez bas → Sağ üstte önce `ST L`, sonra `ST R` görünür.
- [ ] Block A'nın sağındaki bank tuşlarından **17-32**'ye bas → Kanal ekranlarının üst satırında `CH17` … `CH32` görünür (CH17-26'da line check adları: `AcGtr DI` …, CH27-32'de `ch27` …). **ST IN**'e bas → `Rt1L`, `Rt1R` … görünür.
- [ ] Block A'nın sağ üstündeki **GAIN/PAN/ASSIGN** tuşuna bas → Işık GAIN, PAN, ASSIGN arasında sırayla dolaşır.
- [ ] GAIN seçiliyken bir kanalın üstteki knob'unu çevir (sürükle ya da fare tekerleği), sonra o kanalı SEL ile seç → Ekrandaki A.GAIN değeri değişmiş olur.

## 3. Centralogic (ekranın altındaki 8 fader)
- [ ] Sağındaki **1-8** tuşuna bas → Faderlerde CH1-8 görünür, ekran OVERVIEW'a geçer.
- [ ] **OUTPUT**'a, sonra **MIX 1-8** satırındaki tuşa bas → Faderlerde `MX 1` … `MX 8` görünür.
- [ ] **INPUT**'a bas, **1-8** tuşunu 2 saniye basılı tut → Işığı yanıp söner (retain). Şimdi **9-16**'ya bas → Faderler CH1-8'de kalır, OVERVIEW CH9-16'yı gösterir. 1-8'i tekrar 2 saniye basılı tut → Retain kalkar.

## 4. SELECTED CHANNEL bölümü (ekranın solundaki knob'lar)
- [ ] Herhangi bir knob'a tıkla → Ekran SELECTED CHANNEL VIEW'a geçer.
- [ ] Bir knob'u çevir → Knob'un ibresi döner.
- [ ] Send knob'u **1**'i çevir → Ekranda MIX1 send değeri `-∞`'dan yukarı çıkar.
- [ ] **MIX17-24/MATRIX** tuşuna bas → Ekrandaki SEND sekmesi de değişir.
- [ ] EQ knob'larını çevir → Ekrandaki EQ değerleri ve EQ grafiği değişir.

## 5. SELECTED CHANNEL VIEW ekranı
- [ ] **ST** ve **MONO**, **EQ ON**, **HPF ON**, büyük fader **ON** butonlarına bas → Her biri açılıp kapanır. Fader ON, paneldeki ON tuşuyla birlikte hareket eder.
- [ ] Sağ alttaki **DCA** sekmesinde **3**'e bas → Seçilir. **MUTE** sekmesine geç, **2**'ye bas → Seçilir.
- [ ] Herhangi bir değişiklikten sonra sağ alttaki SCENE kutusunda sarı **E** belirir.

## 6. OVERVIEW ekranı
- [ ] Centralogic'te **1-8**'e bas, CH1'in bir send knob'una tıkla → O knob pembe, satırdaki diğer 7 knob beyaz çerçeve alır. 3. multifunction knob'u çevir → CH3'ün o send'i değişir.
- [ ] CH1'in en üstteki gain knob'una tıkla, sonra tekrar tıkla → **GAIN/PATCH** penceresi açılır (8ch). CH33-48 gibi DANTE 33-64'e bağlı kanallarda Rio girişi olmadığı için gain knob'u yoktur.

## 6b. MIX SEND / MATRIX SEND penceresi
- [ ] Centralogic'te **1-8**'e bas. OVERVIEW'da CH1'in send knob'larından **1** numaralısına (MIX1) tıkla, sonra aynı knob'a tekrar tıkla → **MIX SEND [to MIX 1]** penceresi açılır. CH1'in LEVEL knob'u pembe, diğerleri beyaz çerçeveli.
- [ ] 3. multifunction knob'u çevir → CH3'ün LEVEL değeri değişir.
- [ ] Bir kanalın **PRE** butonuna bas → Söner (POST olur), knob'un skalası koyulaşır. **ON**'a bas → Söner, knob grileşir.
- [ ] **→** butonuna bas → MIX 2'ye geçer. 24 kez basınca **MATRIX SEND [to MATRIX1]** olur. MATRIX send'lerinde PRE fabrikada sönüktür.
- [ ] **ALL PRE**'ye bas → 8 kanalın PRE'si yanar. **ALL POST** → Hepsi söner. (Ekranda görünmeyen kanallar da değişir: SELECTED CHANNEL VIEW'da kontrol edebilirsin.)
- [ ] Bir kanal kutusuna (ör. CH4) bas → O kanal seçilir, sağ üstte adı görünür.

## 6c. TO STEREO / MONO penceresi
- [ ] Centralogic'te **1-8**'e bas. OVERVIEW'da CH1'in en alttaki kırmızı PAN knob'una tıkla, sonra tekrar tıkla → **TO STEREO / MONO** açılır, 8 kanal yan yana.
- [ ] 1. multifunction knob'u sola çevir → CH1'in PAN'ı `L20` gibi değişir.
- [ ] CH2'nin **MODE** butonuna bas → Yeşil ışık **LCR**'a geçer; ST/MONO yerine **LCR** butonu ve **CSR** knob'u çıkar. CSR knob'una dokun, 2. multifunction knob'u çevir → Yüzde değişir.
- [ ] CH3'ün **MONO** butonuna bas → Yanar.
- [ ] Pencereyi ✕ ile kapat → OVERVIEW'da CH2'nin altında **LCR**, CH3'ün altında **ST** ve **MONO** yanık görünür.
- [ ] Pencereyi tekrar aç, **CH 1-48** sekmesine geç → 48 kanal küçük kutularda. 2. satırda bir knob'a dokun → O satırın 8 knob'u beyaz çerçeve alır; 3. multifunction knob 3. kutuyu (CH11) çevirir.
- [ ] **CH 49-72 ST IN** sekmesi → Altta ST IN 1-8, knob'ların altında **BAL** yazar.

## 6d. INSERT / DIRECT OUT
- [ ] SELECTED CHANNEL VIEW'da (CH1 seçili) **INSERT** kutusunun sağ üstündeki küçük pencere butonuna bas → **INSERT / DIRECT OUT** açılır (1ch). Ortada sinyal akışı: DIGITAL GAIN → HPF → EQ … ON/OFF.
- [ ] Insert kutusundaki **ON**'a bas → CH1'in panel LED'leri söner (insert açık ama dönüş yok: sinyal kaybolur, gerçek konsoldaki gibi).
- [ ] **INSERT 1 OUT** butonuna bas → yeşil PORT SELECT açılır. Listeyi ▼ ile **EFFECT RACK**'e indir, **FX 2L(A)**'ya bas, CLOSE. Aynısını **INSERT 1 IN** için yap (yine FX 2L(A)) → CH1'in LED'leri geri gelir (sinyal efekt rack'inden işlenmeden geçer). Sağ üstte `OUT 1/16  IN 1/16` yazar.
- [ ] Insert kutusunun yanındaki boş kutulardan birine bas → Insert kontrolleri oraya taşınır (PRE FADER ya da POST ON).
- [ ] Alt sıradaki (DIRECT OUT) boş kutulardan birine bas → Direct out kontrolleri oraya taşınır. `----` butonuna bas, **OMNI 1**'i seç → OMNI 1'in altında daha önce `MX 1` yazıyordu, artık direct out'a geçti.
- [ ] **DIRECT OUT LEVEL** knob'u `0.00` gösterir. Dokun ve herhangi bir multifunction knob'u çevir → Değişir.
- [ ] Alttaki **INSERT 8ch** ve **DIRECT OUT 8ch** sekmeleri → 8 kanal yan yana.
- [ ] OVERVIEW'da bir kanalın **INS** ya da **D.OUT** yazısına bas → İlgili 8ch penceresi açılır.

## 6e. SENDS ON FADER
- [ ] Sağdaki **SENDS ON FADER** butonuna bas → Sağ taraf değişir: üstte `Send To MIX1`, bir anahtar (MIX1-16 / MIX17-24/MATRIX), ✕ ve 16 bus butonu (**MX 1** pembe yanar). Ortadaki 8 fader `MX 1` … `MX 8`'e geçer.
- [ ] Block A'nın kanal ekranları beyaz zemine döner (send açık) ve altlarında `⊙MX 1` yazar. Fader'lar en altta (send seviyesi −∞).
- [ ] CH1'in fader'ını yukarı it → Ekranın üst satırındaki değer değişir. SELECTED CHANNEL VIEW'da CH1'in MIX1 send knob'u da aynı değeri gösterir.
- [ ] CH1'in **ON** tuşuna bas → Send kapanır, ekran siyaha döner. Tekrar bas → Açılır.
- [ ] **MX 3**'e bas → Fader'lar MIX3 send'lerini gösterir, ekranlarda `⊙MX 3` yazar. **MX 3**'e tekrar bas → MIX3'ün CUE'su yanar.
- [ ] Anahtara bas, **MT 1**'i seç → `Send To MATRIX1`, ortadaki fader'lar MATRIX'e geçer.
- [ ] ✕'e bas → Normal moda dönülür, CH1 fader'ı yine kanal seviyesini (`0.00`) gösterir.

## 6f. BUS SETUP
- [ ] SETUP → **BUS SETUP** → Renkli satırlar, MIX 1/2 … 15/16; alttaki sekmeyle MIX 17-24 ve MATRIX.
- [ ] MIX 1/2'de **STEREO**'ya bas → SELECTED CHANNEL VIEW'da 1 numaralı send knob'u artık PAN (C, L.., R..), 2 numaralı knob ikisinin ortak seviyesi.
- [ ] MIX 3/4'te **FIXED**'a bas → 3 ve 4 numaralı send'lerin yerinde gri daire çıkar.
- [ ] **Gözle bak:** Pencerenin genel görünümü ve renkler gerçek konsoldaki gibi duruyor mu?

## 6g. DCA ve MUTE GROUP (CH JOB)
- [ ] Sağdaki **CH JOB**'a bas → Yeşil menü açılır. **DCA GROUP**'a bas → **DCA / MUTE GROUP ASSIGN MODE** penceresi, DCA 1 seçili.
- [ ] Block A'da CH1'in **SEL** tuşuna bas → Penceredeki küçük CH 1-16 haritasında ilk çizgi sarı olur, SEL tuşu yanar. **CLOSE**.
- [ ] **Kulakla:** CH1 (kick) susar; çünkü DCA 1'in fader'ı (sağdaki blokta ilk fader) en altta. DCA 1 fader'ını yukarı it → Kick geri gelir.
- [ ] DCA 1'in **ON** tuşuna bas → CH1'in ON tuşu yanıp söner ve kick susar. CH1'in ON'una bas → Kick geri gelir (geçici açma).
- [ ] CH JOB → **MUTE GROUP** → CH3'ün SEL'ine bas (kırmızı), **MUTE GROUP MASTER 1**'e bas → CH3'ün ON'u yanıp söner, snare susar. 1. DIMMER knob'una dokunup 1. multifunction knob'u çevir → Master turuncu olur, snare kısık duyulur.
- [ ] **DCA CUE:** CH1 DCA 1'deyken sağdaki blokta DCA 1'in **CUE** tuşuna bas → DCA'nın CUE'su yanar, CH1'in CUE tuşu yanıp söner (RM s.67). CH1'in CUE'suna bas → sabit yanar, DCA'nınki söner. Tekrar bas → DCA cue'su geri gelir, CH1 yine yanıp söner.
- [ ] **Gözle bak:** Pencere kılavuzdaki (RM s.66 ve s.71) yeşil pencereye benziyor mu?

## 6h. CH LINK
- [ ] CH JOB → **CH LINK** → Yeşil **CH LINK MODE**. Üstteki kanal haritasına bas → **CH LINK SET**.
- [ ] `OH L` ve `OH R` kutularına bas (mavi olur), **LINK**'e bas → İkisinde de **A** harfi çıkar. **CLOSE**.
- [ ] CH8'in (OH L) fader'ını oynat → CH9 (OH R) aynı miktarda hareket eder. CH8'in SEL'ine bas → CH9'un SEL'i yanıp söner.
- [ ] CH LINK MODE'da **FADER** butonunu söndür → Fader'lar artık birlikte hareket etmez.
- [ ] **Gözle bak:** Pencere kılavuzdaki (RM s.77) CH LINK MODE'a benziyor mu?

## 6i. COPY / MOVE / DEFAULT (CH JOB)
- [ ] CH JOB → **COPY** → Yeşil **CH COPY MODE**; COPY butonu gri. CH1'in (Kick In) SEL'ine bas → Sol alanda kanal haritası çıkar, CH1 yeşil. CH3 ve CH4'ün SEL'lerine bas → Sağ alanda ikisi yeşil, SEL'leri yanar. **COPY**'ye bas → CH3 ve CH4'ün adı `Kick In` olur, fader'ları da CH1'inkiyle aynı yere gelir.
- [ ] Sağdaki alana bas → Hedefler temizlenir. Soldaki alana bas → Kaynak da temizlenir.
- [ ] OUTPUT bankından **MIX 1-8**'i aç. COPY penceresinde MX 1'in SEL'ine bas → Altta **COPY TARGET** (MODULE PARAMETERS, WITH MIX SEND) çıkar. Bir giriş kanalının SEL'ine bas → Hiçbir şey olmaz (girişten MIX'e kopyalanmaz).
- [ ] CH JOB → **MOVE** → CH5'in SEL'ine, sonra CH2'nin SEL'ine bas, **MOVE**'a bas → CH5'in kanalı (adı, ayarları, sesi) CH2'ye geçer; eski CH2, CH3 ve CH4 birer sağa kayar. Ses değişmez, yalnızca kanalların yeri değişir.
- [ ] CH JOB → **DEFAULT** → CH1 ve CH2'nin SEL'lerine bas, **DEFAULT**'a bas → İkisi `ch 1` ve `ch 2` adına ve fabrika ayarına (fader −∞) döner, seçim temizlenir.
- [ ] **Gözle bak:** Pencereler kılavuzdakilere (RM s.81-84) benziyor mu?

## 6j. RECALL SAFE (CH JOB)
- [ ] CH JOB → **RECALL SAFE** → **RECALL SAFE MODE**. Altta seçili kanal (CH1, mavi kutu) ve parametre butonları; **ALL** açık (krem rengi).
- [ ] CH5'in SEL'ine bas → Alttaki kutu CH5 olur. Yeşil **SAFE**'e bas → Haritada CH5'in fader'ı yeşil olur (bütün parametreler safe).
- [ ] **FADER** butonuna bas → ALL söner, FADER yanar; CH5'in fader'ı maviye döner (bazı parametreler safe).
- [ ] **SET BY SEL**'e bas, sonra CH7'nin SEL'ine bas → CH7'nin SEL'i yanar, haritada yeşil olur. Tekrar bas → Söner.
- [ ] Sağdaki **GLOBAL RECALL SAFE** kutusuna bas → Büyük pencere açılır. **INPUT PATCH**'i yak, CLOSE → CH5'te INPUT PATCH, INSERT PATCH ve DIRECT OUT butonları yeşil olur.
- [ ] Bir MIX'in SEL'ine bas → Solda **WITH MIX SEND**, butonlar MIX'e göre değişir. Bir DCA'nın SEL'ine bas → Yalnızca ALL, LEVEL ON, NAME kalır.
- [ ] **CLEAR ALL** → Bütün yeşil/mavi fader'lar söner. **SET ALL** → Hepsi yanar.
- [ ] Pencereyi kapat. SELECTED CHANNEL VIEW'da sağ alttaki **RECALL SAFE** alanında **ON**'a bas → Açılır. Parametrelerin yalnızca bir kısmı seçiliyse **PARTIAL** yanar.
- [ ] **Not:** Recall safe sahne çağırınca çalışır (bkz. 6aa).
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.74) benziyor mu?

## 6k. MIX MINUS (CH JOB)
- [ ] CH1 seçiliyken CH JOB → **MIX MINUS** → Haritada CH1 turuncu, SEL'i yanar. **OK** gri (henüz bus seçilmedi).
- [ ] CH5'in SEL'ine bas → O da turuncu olur. **DESTINATION**'da **MX 2**'ye bas → Turuncu olur. MX17-24'te rack ikonu var (efekt rack'ine bağlılar).
- [ ] **OK**'ye bas → Pencere kapanır. CH2'yi seç: SELECTED CHANNEL VIEW'da MX 2 send'i **0.0**, PRE yazısı yok (POST). CH1'i seç: MX 2 send'i **-∞**.
- [ ] BUS SETUP'ta bir MIX'i FIXED yap → MIX MINUS'ta o bus'ın butonu soluk ve seçilemez.
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.85) benziyor mu?

## 6l. DCA ROLL-OUT
- [ ] CH JOB → DCA GROUP → DCA 1 seçiliyken CH1 ve CH3'ün SEL'lerine bas (sarı olur). CLOSE.
- [ ] Block C'deki (en sağdaki 8 şerit) **DCA 1**'in SEL'ine bas → SEL yanar; Block A'da soldan CH1 (Kick In) ve CH3 görünür, kalan 14 şerit boş. Block A'nın bütün bank tuşları yanar ve basınca bank değişmez.
- [ ] DCA 1'in SEL'ine tekrar bas → Block A eski haline döner.
- [ ] CH JOB → DCA GROUP → **DCA ROLL-OUT** → Yeşil **DCA ROLL-OUT** penceresi. **B** bloğunu ve **RIGHT**'ı seç, **DCA 1**'e bas → Centralogic'in son iki fader'ı CH1 ve CH3 olur; Centralogic'in INPUT/OUTPUT tuşları çalışmaz. DCA 1'e tekrar bas → Biter.
- [ ] Roll-out açıkken CH JOB → DCA GROUP penceresini aç → Roll-out kapanır (kılavuz kuralı).
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.69) benziyor mu?

## 6m. INPUT DELAY ve DELAY SCALE
- [ ] SELECTED CHANNEL VIEW'da **DELAY** alanı `0.0 meter` ve altında `0.00ms` gösterir. Alana bas → **INPUT DELAY** penceresi **8ch** sekmesinde açılır; Centralogic'teki 8 kanal (açılışta CH17-24) görünür.
- [ ] 1. sütunun knob'una dokun (pembe çerçeve), 1. multifunction knob'u 3 tık çevir → Üstte `3.00ms`, altta `1.0 meter`. **ON**'a bas → Yanar.
- [ ] Sağ üstteki **DELAY SCALE**'e bas → Pencere: meter (343.59 m/s), feet (1127.26 ft/s), sample (Fs=48kHz), ms, frame. Frame hızları yalnızca **frame** seçiliyken basılabilir. **sample** seç → Değer `144 sample` olur.
- [ ] **CH 1-48** sekmesi → 48 kanal. Bir kanalın knob'una dokunup herhangi bir multifunction knob'u çevir → O kanalın gecikmesi değişir. **CH 49-72 ST IN** → CH49-72 ve ST IN'ler.
- [ ] SETUP → OUTPUT PORT → Sağ üstte aynı DELAY SCALE görünür (ikisi ortak).
- [ ] **Not:** Gecikme şimdilik sesi geciktirmez (ses yolu 2. adımda kurulacak).
- [ ] **Gözle bak:** Pencereler kılavuzdakilere (RM s.41-42) benziyor mu?

## 6n. ST IN LR-MONO SELECT
- [ ] Centralogic'te (ekranın altındaki 8 fader) **OUTPUT**'a, sonra sağdaki bank tuşlarından **ST IN**'e (8. sıra) bas → Fader'lar Rt1L…Rt8L olur. İlk şeridin SEL'ine bas, sonra ekranın solundaki SELECTED CHANNEL bölümünde herhangi bir knob'a bas → SELECTED CHANNEL VIEW açılır.
- [ ] INSERT ve DIRECT OUT alanlarının yerinde **LR-MONO SELECT** alanı var: LR (yanıyor), MONO, LL, RR. **MONO**'ya bas → Yalnızca MONO yanar.
- [ ] Multifunction knob'lardan birine bas → OVERVIEW açılır. Her ST IN sütununda DELAY'in yanında LR-MONO düğmesi var; ST IN 1'inki **MONO** gösterir. Ona her bastığında sırayla değişir: MONO → LR → LL → RR → MONO.
- [ ] CH1-8 bankında OVERVIEW yine INS / D.OUT gösterir (LR-MONO yalnızca ST IN'de).
- [ ] **Not:** ST IN'ler fabrikada efekt rack dönüşlerine bağlı, onlardan henüz ses gelmez. Denemek istersen ST IN 1L ve 1R'ye bir Dante girişi patchle: LL'de iki taraf da L'yi, RR'de R'yi, MONO'da ikisinin toplamını gösterir (metrelerde).
- [ ] **Gözle bak:** Alan ve düğme kılavuzdakilere (RM s.43) benziyor mu?

## 6o. HPF / EQ penceresi
- [ ] SELECTED CHANNEL VIEW'da EQ grafiğine bas → **HPF / EQ** penceresi **1ch** sekmesinde açılır: kanal adı, RTA, FLAT, filtre düğmeleri, ON, TYPE I/II, büyük grafik, IN/OUT metreleri, altta ATT, HPF ve 4 bandın knob'ları. Sağ üstte LIBRARY, DEFAULT, COPY; PASTE ve COMPARE soluk.
- [ ] HIGH bandının **GAIN** knob'una dokun (pembe çerçeve; üst sıradaki diğer knob'lar beyaz). 8. multifunction knob'u 2 tık çevir → `1.0`. Sonra üst paneldeki **USER DEFINED KNOBS**'tan **D**'yi çevir → Aynı knob değişir (TOUCH AND TURN).
- [ ] Alt sıradan LOW'un bir knob'una dokun → Bu kez alt sıra beyaz çerçeve alır, multifunction knob'lar alt sırayı çevirir.
- [ ] Sağdaki iki filtre düğmesi: biri yanıkken diğerine basınca ilki söner. Yanık olana tekrar basınca bant PEAK olur ve **Q** knob'u görünür.
- [ ] **FLAT** → Bütün GAIN'ler `0.0`. **TYPE II**, **-6dB/oct** düğmeleri yanar.
- [ ] Bir GAIN'i değiştir, **COPY**'ye bas (PASTE ve COMPARE açılır). **8ch** sekmesi → başka bir kanalın adına bas → **PASTE** → 1ch'de o kanalın EQ'su aynı olur.
- [ ] 8ch'de bir kanal adına basılı tutup sağa sürükle → Birkaç kanal birlikte seçilir (COPY soluklaşır). **DEFAULT** → onay penceresi → **OK** → Seçilenlerin EQ'su fabrika ayarına döner.
- [ ] **CH 1-48**, **CH 49-72 ST IN**, **OUTPUT** sekmeleri: küçük EQ grafikleri. Bir MIX seçip 1ch'ye dön → LOW bandında **HPF** düğmesi var, solda HPF bölümü yok.
- [ ] OVERVIEW'da bir kanalın EQ grafiğine bas → Pencere **8ch**'de açılır.
- [ ] **Not:** EQ sesi henüz değiştirmez (plan §4.2). RTA düğmeleri yanar ama spektrum çizilmez.
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.58-60) benziyor mu?

## 6p. DYNAMICS 1 / 2 penceresi
- [ ] SELECTED CHANNEL VIEW'da **DYNAMICS 1** alanına bas → **DYNAMICS 1**, 1ch: GATE yanık, grafik, GR/IN/OUT metreleri, ON, KEY IN CUE; altta THRESHOLD `-26`, RANGE `-56`, ATTACK `0`, HOLD `2.33m`, DECAY `304m`; KEY IN'de HPF/BPF/LPF, Q, FREQUENCY ve **SELF POST EQ** düğmesi.
- [ ] THRESHOLD'a dokun, 1. multifunction knob'u çevir → Değer ve grafikteki kırılma noktası değişir.
- [ ] **SELF POST EQ**'ya bas → **KEY IN SOURCE SELECT** (yeşil pencere). **CH3 POST EQ**'yu seç, CLOSE → Düğmede `CH3 POST EQ`.
- [ ] **COMPRESSOR**'a bas → Parametreler: `-8`, `2.5:1`, `30`, `229m`, `0.0`, `2`; KEY IN alanı ve KEY IN CUE kaybolur. RATIO'yu sonuna kadar çevir → `∞:1`.
- [ ] **COPY** → 8ch'de GATE'li başka bir kanal seç → **PASTE** soluk (yalnızca aynı tip yapıştırılır, OM s.26).
- [ ] 8ch'de bir grafiğe bas → O kanalın 1ch sekmesi açılır.
- [ ] **DYNAMICS 2** alanı → Tipler COMPRESSOR, COMPANDER-H, COMPANDER-S, DE-ESSER.
- [ ] **Not:** Dinamikler sesi henüz değiştirmez; GR metresi hep boş. KEY IN CUE yanar ama cue sesi MONITOR bölümüyle gelecek.
- [ ] **Gözle bak:** Pencereler kılavuzdakilere (RM s.61-64) benziyor mu?

## 6q. LIBRARY
- [ ] HPF/EQ penceresinde **LIBRARY**'ye bas → Sarı başlıklı **INPUT EQ LIBRARY**: numaralı liste, 001-040 hazır kayıt (yanlarında **R**). 001 vurgulu; STORE ve CLEAR soluk, RECALL açık.
- [ ] Herhangi bir multifunction knob'u çevir → Vurgu aşağı iner (ör. 041, boş satır). Boş satırda STORE açılır, RECALL soluklaşır.
- [ ] Pencereyi kapat, bir EQ GAIN'ini değiştir, LIBRARY → 041 → **STORE** → klavye açılır, bir ad yaz → **STORE** → onay → **OK** → 041'de adın görünür (R yok).
- [ ] Kapat, **FLAT**'e bas, LIBRARY → 041 → **RECALL** → EQ geri gelir.
- [ ] Vurgulu kendi kaydının adına bas → **LIBRARY TITLE EDIT**; adı değiştir, OK. **CLEAR** → onay → kayıt silinir.
- [ ] DYNAMICS 1 penceresinde LIBRARY → **DYNAMICS LIBRARY**: sağda tip ve hangi işlemciye (1, 2) yüklenebildiği. **De-Esser** kaydında (preset listesinde 041 değil, kendi numarasında; multifunction knob'la bul) RECALL soluk (Dynamics 1'e yüklenemez).
- [ ] SELECTED CHANNEL VIEW'da sol üstteki **LIBRARY** sekmesi → **INPUT CH LIBRARY** (000 Initial Data). Bir kanalı kaydet, başka kanalı seçip RECALL → ayarları gelir, adı değişmez. Bir MIX seçiliyken **OUTPUT CH LIBRARY** ve **CURRENT TYPE MIX** görünür.
- [ ] **Not:** Hazır kayıtların adları ve değerleri kılavuzlarda yok (Yamaha'nın ayrı "CL Data List" belgesinde). Adlar tahmin; değerleri şimdilik fabrika ayarı.
- [ ] **Gözle bak:** Pencere kılavuzdakine (OM s.24-26) benziyor mu?

## 6r. MONITOR ekranı
- [ ] Sağdaki **MONITOR** düğmesi → 4 bölüm: CUE, MONITOR, OSCILLATOR, TALKBACK. STEREO L/R turuncu, OUTPUT ve PHONES LEVEL LINK yanık.
- [ ] Bir kaynak düğmesine (ör. MONO (C)) bas → Yalnızca o yanar. DIMMER knob'una dokunup herhangi bir multifunction knob'u çevir → değer değişir.
- [ ] Panelde CH1 ve CH2'nin **CUE** tuşlarına bas → İkisi yanar (MIX CUE). Sağdaki METER kutusu maviye döner, başında **IN** yazar. Ona basınca bütün cue'lar söner.
- [ ] **LAST CUE**'ya bas → cue'lar temizlenir; şimdi CH1 sonra CH2 → yalnızca CH2 yanar.
- [ ] MIX CUE'ya dön. En sağdaki DCA 1'in CUE'suna, sonra CH1'in CUE'suna bas → DCA söner, CH1 yanar. CH1'i kapat → DCA 1'in cue'su geri gelir (RM s.110 öncelik kuralı).
- [ ] MONITOR bölümünün solundaki düğmeyle **MONITOR** penceresini aç: altta **DANTE 36/37/38**. DANTE 36'ya bas → PORT SELECT; başka bir porta (ör. DANTE 41) bas → iki port birden seçilir.
- [ ] **DEFINE** seç, ASSIGN'da 8 düğmeye bas → 9.'su soluk (en fazla 8).
- [ ] CUE penceresi (CUE bölümünün solundaki düğme): CUE MODE, INPUT/DCA/OUTPUT noktaları, PFL/DCA TRIM, FADER CUE RELEASE, DANTE 39/40, ACTIVE CUE ışıkları.
- [ ] OSCILLATOR penceresi: **SINE WAVE 2CH** → ODD(L) 1.00k, EVEN(R) 400. ASSIGN'da MIX1'e bas → OUTPUT sekmesinde yeşil **ASSIGNED**; MONITOR ekranında MIX 1 noktası yanar.
- [ ] TALKBACK penceresi: INPUT TO TALKBACK düğmesi → DANTE 1'i seç → +48V, A.GAIN ve GC görünür; A.GAIN, CH1'in GAIN'iyle aynı head amp'tir.
- [ ] DYNAMICS 1'de **KEY IN CUE**'ya bas → kanal cue'su söner; pencereyi kapat → geri gelir.
- [ ] **Not:** Monitor ve cue sesi 5. adımda, oscillator ve talkback sesi 7. adımda geldi (aşağıda "Adım 7.1" ve "Adım 7, talkback").
- [ ] **Gözle bak:** Ekran ve pencereler kılavuzdakilere (RM s.104-117) benziyor mu?

## 6s. METER ekranı
- [ ] Sağdaki **METER** kutusuna bas → **METER** ekranı, INPUT sekmesi: CH1-72 ve ST IN metre + fader'ları. Ses çalarken CH1-26 metreleri hareket eder.
- [ ] METERING POINT'te **PRE D.GAIN** yanık. CH1'in ON'unu kapat → CH1'in fader kapağı griye döner, metre hareket etmeye devam eder. **POST ON**'a bas → CH1 metresi durur.
- [ ] **PEAK HOLD** → tepe çizgileri kalır; tekrar bas → silinir.
- [ ] CH33-40 grubunun metrelerine bas → En alttaki şeritte (Centralogic) CH33-40 görünür, ekran değişmez.
- [ ] **OUTPUT** sekmesi: MIX, MATRIX, STEREO/MONO, CUE, MONITOR. Ölçüm noktası PRE EQ / PRE FADER / POST ON (POST ON yanık).
- [ ] **SENDS ON FADER**'ı aç → INPUT sekmesinde fader'lar MIX 1 send'ini bus renginde gösterir; SHOW SEND LEVEL'i kapatınca normal fader'a döner.
- [ ] **RTA** sekmesi: CURSOR **ON** → grafiğe bas → FREQ ve LEVEL görünür. Kaynak düğmelerinden biri turuncu seçilir.
- [ ] **Not:** Çıkış kanallarının metreleri ve RTA grafiği boş: çıkış sinyali 2. adımda (gerçek ses yolu) gelecek.
- [ ] **Gözle bak:** Ekran kılavuzdakine (RM s.119-121) benziyor mu?

## 6t. VIRTUAL RACK ekranı
- [ ] Sağdaki **RACK** düğmesine bas → **VIRTUAL RACK** ekranı, **GEQ 1-8** sekmesi: 8 satırda 31 bantlık GEQ, girişler ve çıkışlar **NO ASSIGN**.
- [ ] **EFFECT** sekmesi → FX1-8'de sırayla REV-X Hall, REV-X Room, REV-X Plate, Reverb Hall, Reverb Room, Reverb Plate, Echo, Mono Delay. Girişlerde MIX17-24, çıkışlarda ST IN 1L-8R (RM s.125).
- [ ] **FX 2 MOUNT**'a bas → sarı **RACK MOUNTER**, EFFECT yanık. **8BandPEQ**'ya bas → üstte önizleme değişir. **CANCEL** → değişmez. Tekrar aç, 8BandPEQ, **OK** → FX2'nin girişi ve çıkışı **NO ASSIGN** olur (modül değişince patch silinir, RM s.128), düğmeler A/B olur.
- [ ] **GEQ 1-8** → **GEQ 1 MOUNT** → **8ch Automixer**, OK → otomikser 1-4. satırları kaplar. Rack 1'e tekrar **BLANK** tak → 1-4 boşalır.
- [ ] **PREMIUM** sekmesi → 8 boş gümüş rack. **PR 2 MOUNT**'ta U76 soluk (2 birimlik işlemci çift numaralı rack'e takılamaz, RM s.145). **PR 1 MOUNT** → U76 **STEREO**, OK → 1. ve 2. satırı kaplar.
- [ ] **GEQ 1-8** → GEQ 5'in girişindeki **NO ASSIGN**'a bas → yeşil **CH SELECT**, üstte "GEQ 5A". Soldaki listeden **INSERT1 OUT MIX/MATRIX**'i seç (oklarla), **MIX 3**'e bas, CLOSE → giriş "INS1 MIX3", çıkış da kendiliğinden "INS1 MIX3" olur (RM s.126 NOTE).
- [ ] OUTPUT bankından MIX 1-8'i aç, MIX3'ü seç, INSERT/DIRECT OUT penceresini aç → INSERT açık, INSERT OUT ve IN GEQ5'te.
- [ ] Aynı pencerede INSERT OUT'u başka bir porta (ör. OMNI 1) taşı → GEQ eşleşmesi kalkar, INSERT kapanır.
- [ ] **SAFE** düğmelerine bas → yanar söner (recall safe; etkisi SCENE LIST ile gelecek).
- [ ] **Not:** Rack'ler sesi işlemez (girişi işlemeden çıkışa verir).
- [ ] **Gözle bak:** Ekran ve RACK MOUNTER kılavuzdakilere (RM s.125, s.128, s.145) benziyor mu?

## 6u. GEQ EDIT ve Centralogic fader'ları
- [ ] VIRTUAL RACK'te GEQ 1'in kutusuna bas → sarı **GEQ EDIT** penceresi: üstte − GEQ 1 +, LIBRARY, COPY, PASTE, COMPARE; sağda **ON** yanık; 31 fader, altta **FADER ASSIGN**.
- [ ] **200-1k**'ya bas → 200 Hz-1 kHz bantlarının fader'ları beyaz olur, üstlerinde 1-8 numaraları çıkar. Ekranın altındaki 8 fader (Centralogic) artık bu bantlar: ad ekranlarında "GEQ 1 / 200Hz".
- [ ] Centralogic'in 3. fader'ını yukarı it → ekranda 315 Hz bandı yükselir, grafikteki yeşil çizgi kalkar, Centralogic'in 3. **ON** tuşu yanar. VIRTUAL RACK'teki kutuda da o bant işareti kalkar.
- [ ] Yanan ON'a bas → bant 0 dB'ye döner, ON söner. Tekrar bas → eski değer geri gelir (V2.0 özelliği, RM s.130). Arada başka bir bandın ON'una basarsan geri gelmez.
- [ ] **FLAT** → bütün bantlar 0. **ON** → GEQ kapanır/açılır.
- [ ] Alttaki **GEQ 2** sekmesine geç → Centralogic normal kanallara döner. **GEQ 1**'e geri dön → 200-1k grubu kendiliğinden geri gelir (RM s.130 NOTE). Pencereyi kapat → Centralogic normale döner.
- [ ] GEQ 1'de birkaç bant değiştir, **COPY**; **+** ile GEQ 2'ye geç, **PASTE** → aynı ayarlar.
- [ ] **LINK** → yeşil **RACK LINK** penceresi: "GEQ 1 ➡ 2", "GEQ 2 ➡ 1", RESET BOTH, CANCEL. "1 ➡ 2"ye bas → LINK yanar; birinde yaptığın değişiklik diğerine de geçer. LINK'e tekrar bas → bağ kalkar.
- [ ] **LIBRARY** → **GEQ LIBRARY**: 000 "Initial Data" (R). Bir multifunction knob'la 001'e gel, STORE, ad yaz, STORE, OK. FLAT yap, LIBRARY'den 001'i RECALL → ayar geri gelir.
- [ ] Bir rack'e **Flex15GEQ** tak, kutusuna bas → "GEQ 3A", altta **AVAILABLE BANDS 15**, sekmeler 3A/3B. 15 bant değiştirince 16.'sı kıpırdamaz (RM s.128).
- [ ] **Not:** GEQ sesi işlemez; RTA ON/HOLD yalnızca yanar.
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.129, s.131) benziyor mu?

## 6v. EFFECT EDIT
- [ ] VIRTUAL RACK → **EFFECT** sekmesi → FX1'in kutusuna bas → sarı **EFFECT EDIT**: üstte "EFFECT 1", TITLE "REV-X Hall", TYPE "REV-X HALL [2IN/2OUT]", INPUT L "MIX17", OUTPUT "ST IN1L/1R", altta knob'lar, en sağ altta **MIX BAL. 100%**.
- [ ] **REV TIME** knob'una dokun → pembe çerçeve, aynı satırdakiler beyaz. Ekranın altındaki 1. multifunction knob'u çevir → REV TIME değişir; 2. knob → INI. DLY değişir.
- [ ] **BYPASS** → turuncu yanar; VIRTUAL RACK'teki kutuda da BYPASS yanar.
- [ ] **CUE** → yanar, sağdaki METER kutusunda "EFFECT" yazar. Pencereyi kapat → cue kapanır.
- [ ] TITLE/TYPE alanına bas → **EFFECT TYPE** penceresi (54 tip, en altta DYNAMICS & EQ). **MONO DELAY**'i seç, ✕ → tip değişir, bağlantılar aynı kalır, sağ üstte **TEMPO** alanı çıkar.
- [ ] **SYNC** knob'unu ON yap, **NOTE**'u çevir → DELAY notaya göre değişir (ör. 120 BPM'de 3/16 = 375.0ms). TEMPO knob'una dokunup 7. multifunction knob'la 121 yap → DELAY 371.9ms olur (RM s.143).
- [ ] **COPY** → **EFFECT 2** sekmesi → **PASTE** → FX2 de Mono Delay olur. FX2'de EFFECT TYPE'ta **FREEZE** ve **HQ.PITCH** soluk (çift numaralı rack, RM s.140).
- [ ] **DEFAULT** → onay → değerler başa döner, TEMPO kalır.
- [ ] **LIBRARY** → **EFFECT LIBRARY**: 1-27 salt okunur (R). 017 Chorus'u RECALL → tip ve başlık Chorus olur. FX2'de 023 HQ. Pitch'in RECALL düğmesi soluk.
- [ ] **M.BAND COMP** seç → knob'lar kılavuzdaki gibi dört satır (LOOKUP 2. satırın sonunda), sağ üstte SOLO HIGH/MID/LOW.
- [ ] **Not:** Efektler sesi işlemez. Parametrelerin başlangıç değerleri kılavuzda olmadığı için tahmindir (M.BAND COMP dışında).
- [ ] **Gözle bak:** Pencereler kılavuzdakilere (RM s.140) benziyor mu?

## 6x. PEQ EDIT
- [ ] VIRTUAL RACK → GEQ 1 MOUNT → **8BandPEQ** → OK → kutuya bas → sarı pencere "GEQ 1A / 8BandPEQ": 8 bant (Q 4.0; 80 … 10.0k; GAIN 0.0), BYPASS düğmeleri, grafikte 1-8 noktaları.
- [ ] BAND1'in GAIN knob'una dokun, 3. multifunction knob'u çevir → kazanç değişir, grafikte eğri kalkar.
- [ ] Sağ alttaki **HPF/LPF NOTCH** → HPF/LPF (ON, FREQUENCY, -6…-24 dB/oct) ve NOTCH A/B/C. HPF ON → grafikte alçaklar kesilir. **◂ 8PEQ** ile geri dön.
- [ ] **FLAT** → bütün kazançlar 0, HPF/LPF/notch kapanır (RM s.133).
- [ ] **COPY**, **1B** sekmesi, **PASTE** → aynı ayarlar. **LINK** → RACK LINK → bağlanınca birinde yapılan diğerine geçer.
- [ ] Alttaki **GEQ 2** sekmesi → GEQ EDIT penceresine geçer.
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.132, s.134) benziyor mu?

## 6w. EQ ve dinamik kütüphane preset'leri
- [ ] Bir kanalın HPF/EQ penceresinde **LIBRARY** → 001 "Bass Drum 1" → RECALL → LOW 100 Hz +3.5 dB Q 1.25, HIGH 5.30k +4.0 dB H.SHELF (RM s.255).
- [ ] DYNAMICS penceresinde **LIBRARY** → sıra: 1 Gate, 2 Ducking, 3 A. Dr. BD, … 41 Total Comp2 (RM s.256-257).

## 6y. PREMIUM RACK
- [ ] VIRTUAL RACK → üstteki **PREMIUM** sekmesi → PR 1'in boş kutusuna bas → **PREMIUM RACK MOUNTER** → Portico5043'ün altındaki **DUAL** → OK. Kutuda "Portico5043 / Portico5043 Dual", girişler A/B.
- [ ] Kutuya bas → sarı pencere **PREMIUM 1A**: üstte − / + ve **ASSIST** (yanık), LIBRARY, DEFAULT, COPY; INPUT/OUTPUT düğmeleri, BYPASS, CUE; ortada mavi-gümüş 5043 paneli; en altta 8 kutuluk şerit (multifunction knob'larının adı ve değeri).
- [ ] ASSIST yanıkken knob'ların yanında numaralar var: THRESHOLD **2** (kırmızı), RATIO 3, ATTACK 4, RELEASE 5, GAIN 6 (RM s.147). Ekranın altındaki 2. multifunction knob'u çevir → THRESHOLD ve alttaki şerit değişir.
- [ ] GAIN knob'una (kırmızı) bas → kırmızı numara 6'ya geçer. **ASSIST**'e bas → numaralar kaybolur; tekrar bas → geri gelir.
- [ ] **+** → PREMIUM 1B (A'dan bağımsız değerler). 1A'da **COPY**, 1B'de **PASTE** → aynı değerler. Başka tipte bir rack'e geçince PASTE soluk.
- [ ] **DEFAULT** → onay → başlangıç değerleri.
- [ ] **LIBRARY** → 000 "Initial Data" (salt okunur). Multifunction knob'u bir tık çevir → 001 → STORE → isim yaz → STORE → onay. Başka bir Portico5043'te 001 RECALL edilebilir; başka tipte RECALL soluk, 000 her tipte RECALL edilir.
- [ ] **BYPASS** → yanar; VIRTUAL RACK kutusunda da BYPASS yanar. **CUE** → yanar, sağdaki METER kutusunda "EFFECT" yazar; **+**/**−** ile ya da pencereyi kapatınca cue kapanır.
- [ ] INPUT düğmesine bas → CH SELECT → INSERT1 OUT CH1-32 → CH 1 → INPUT "INS1 CH1", OUTPUT da kendiliğinden "INS1 CH1" (insert eşleşmesi, RM s.23).
- [ ] Diğer işlemcileri tak ve aç (U76 yalnızca tek numaralı rack'e, iki yer kaplar):
  - **Portico5033:** grafik + 5 bant. TRIM 1, LF 2-3, LMF 4-6. MF/HMF/HF knob'larından birine basınca ikinci gruba geçilir (8 knob).
  - **U76:** RATIO düğmeleri (ALL/20/12/8/4) 4. knob'la da değişir, METER 6.
  - **Opt-2A:** GAIN 1, PEAK REDUCTION 3, RATIO 6, METER SELECT 8.
  - **EQ-1A:** 8 knob, IN anahtarı.
  - **Dynamic EQ:** iki bant (mavi/mor), FILTER TYPE, LISTEN/CUE, ATTACK/RELEASE, MODE; değer kutuları (Q 5.0, 100Hz / 5.00kHz, 1.00:1, -30.0dB). LISTEN açılınca grafik sidechain filtresini gösterir.
  - **Buss Comp 369:** STEREO'da link ve meter (gr/in/out), DUAL'da vu (in/out). input adjust'ı çevirince threshold'ların gösterilen değeri ters yönde kayar (RM s.151).
- [ ] **Not:** İşlemciler sesi işlemez, metreler hareket etmez. Dynamic EQ dışındaki başlangıç değerleri ekran görüntülerindeki knob konumlarından tahmindir.
- [ ] **Gözle bak:** Yedi pencere kılavuzdakilere (RM s.146-152) benziyor mu?

## 6z. AUTOMIXER
- [ ] VIRTUAL RACK → **GEQ 1-8** sekmesi → **GEQ 1 MOUNT** → **16ch Automixer** → OK (rack 1-8'i kaplar).
- [ ] Kutuya bas → **16CH AUTOMIXER**: solda kanal göstergesi (1-8 sarı çerçeveli, 9-16), üstte a/b/c için OVERRIDE, PRESET, MUTE; **meters** (gain) ve **reset**; altta 8 kanal (level, auto mix gain metresi, weight, group, override, preset, man/auto/mute). Başta hepsi **auto** (yeşil).
- [ ] Bir kanalda **man** → sarı yanar. **override** düğmesine bas → "on". Üstteki **a OVERRIDE** → override'ı açık kanal man, diğerleri mute olur; tekrar bas → eski modlar geri gelir (RM s.136).
- [ ] **group** düğmesi a → b → c döner, kanalın rengi değişir; a OVERRIDE artık bu kanalı etkilemez.
- [ ] Bir kanalda **preset**'e bas (yanar), tekrar bas → sağdaki küçük nokta auto → mute → man gezer. Üstteki **a PRESET** → a grubundaki kanallar preset modlarına geçer.
- [ ] **meters** → gain → input → output. **MUTE** → kırmızı yanar.
- [ ] Bir kanalın **weight** kaydırıcısına dokun → pembe çerçeve. Ekranın altındaki multifunction knob'lar sırasıyla 8 kanalın weight'ini çevirir (-100 … 15). Solda **9-16** kutusuna bas → kanallar 9-16 olur.
- [ ] GEQ 1'in çıkışını bir kanalın INSERT IN'ine patchle → automixer kanalının altında o kanalın adı görünür.
- [ ] **reset** → onay → her şey başa döner. **8ch Automixer** takınca yalnızca 1-8 vardır.
- [ ] **Not:** Automixer sesi işlemez (man/auto/mute ve weight sesi değiştirmez), metreler hareket etmez. Dugan logosu marka olduğu için konmadı.
- [ ] **Gözle bak:** Pencere kılavuzdakine (RM s.135) benziyor mu?

## 6aa. SCENE LIST
- [ ] Açılışta sağ alttaki SCENE kutusunda "000 Initial Data", R ve **E** (line check). Kutuya bas → **SCENE LIST**: solda numara/başlık/kilit, sağda COMMENT/STATUS/TIME STAMP, altta knob (seçili numara), MULTI SELECT, STORE, RECALL ve iki UNDO.
- [ ] Ekranın altındaki herhangi bir multifunction knob'u bir tık çevir → 001 seçilir, SCENE kutusundaki numara yanıp söner. **STORE** → yeşil **SCENE STORE** penceresi: başlıkta yüklü sahnenin adı (`Initial Data`) hazır gelir; CLEAR ile silip yeni başlık ve yorum yaz, STORE → onay OK → 001 listede, E kaybolur, tarih/saat yazılır.
- [ ] Bir kanalın fader'ını oynat → E çıkar. Paneldeki **SCENE MEMORY ▼ (DEC)** ile 000'ı seç, **RECALL** tuşu → onay → fabrika durumu: kanal adları "ch 1"… olur, fader'lar iner (line check silinir). 001'i çağır → kanal adları ve fader'lar geri gelir. **RECALL UNDO** → bir önceki duruma döner.
- [ ] 001'in kilit kutusuna bas → kilit; STORE soluk. COPY → OK, 002'yi seç, **MULTI SELECT** aç, knob'u bir tık daha çevir (002-003 seçili) → PASTE → OK → iki sahne de kopya.
- [ ] Başlığa (seçiliyken) bas → SCENE TITLE EDIT. **CUT** → sonraki sahneler bir numara yukarı kayar; **INSERT** → geri yerine; üstteki **UNDO** son liste işlemini geri alır. **CLEAR** siler. NO./TITLE/COMMENT/TIME STAMP başlıkları sıralar.
- [ ] **CH JOB → RECALL SAFE**'te CH1'in SAFE'ini aç → 000'ı çağır → CH1 değişmez, diğerleri değişir.
- [ ] **FOCUS** sekmesi → bir sahnenin SET'i → yeşil **FOCUS RECALL [SCENE #001]** (RECALL SAFE penceresinin aynısı). CH1'in FOCUS'unu kapat, satırdaki FOCUS düğmesini yak → o sahne çağrılınca CH1 değişmez.
- [ ] **FADE TIME** sekmesi → SET → kanalların [SEL] tuşlarıyla seç, multifunction knob'la süreyi 2.0s yap → OK → FADE'i yak. Fader'ı indir, sahneyi çağır → fader 2 saniyede yerine kayar.
- [ ] **GPI OUT** düğmeleri ---- → TRIGGER → TALLY. **PLAYBACK LINK**: PLAY, şarkı kutusu → SONG SELECT (USB yok, yalnızca NO ASSIGN), 8. knob OFFSET. Bunların etkisi yok (donanım).
- [ ] **PREVIEW** (panelde SCENE MEMORY'nin sağındaki tuş ya da listedeki düğme) → yanar. 000'ı çağır: ekran/panel fabrika durumunu gösterir ama **ses değişmez**. Değiştirip başka numaraya STORE edebilirsin. PREVIEW'ı kapat → önceki durum geri gelir, kaydettiğin sahne kalır. PREVIEW'dayken CUE çalışmaz.
- [ ] **GLOBAL PASTE** → SET BY SEL'i yak, CH1'in [SEL]'ine bas, FADER'ı seç, 7. ve 8. knob'larla FROM/TO aralığını seç, PASTE → o sahneleri çağırınca CH1 fader'ı şimdiki konumda.
- [ ] **Not:** Sahneler sayfa yenilenince kaybolur; saklamak için SETUP → SAVE/LOAD (6ac).
- [ ] **Gözle bak:** SCENE LIST ve pencereler kılavuzdakilere (RM s.87-100) benziyor mu?

## 6ab. USER SETUP
- [ ] Ekranın sağındaki **SETUP** → sol üstteki **USER SETUP** → sarı pencere, altta sekmeler: PREFERENCE, USER DEFINED KEYS, USER DEFINED KNOBS, CUSTOM FADER, USER LEVEL, FOR GUEST.
- [ ] **USER DEFINED KEYS**: bank A'da fabrika atamaları (1 SENDS ON FADER, 3 ALTERNATE FUNCTION, 13-14 MUTE MASTER, 15 TALKBACK…). Bir tuşun kutusuna bas → yeşil **USER DEFINED KEY SETUP**: FUNCTION / PARAMETER 1 / PARAMETER 2 sütunları; ▲▼ ya da multifunction knob'larla seç, OK.
- [ ] Panelin sağ altındaki **USER DEFINED KEYS** bölümünde dene: 13 → MUTE GROUP 1 açılır, tuş yanar. 3'ü basılı tut → sağ üstte ADMIN yerine **ALT** yazar. 1 → SENDS ON FADER açılır. Bir tuşa SCENE / DIRECT RECALL / SCENE #001 ata → basınca 001 hemen çağrılır.
- [ ] Bir tuşa **SET NOMINAL VALUE** ata: tuşu basılı tutup bir kanalın [SEL]'ine bas → fader'ı 0 dB'ye gider.
- [ ] **USER DEFINED KNOBS**: A-C BRIGHTNESS, D TOUCH AND TURN. A'ya SCENE / SELECT ata → paneldeki A knob'u sahne numarasını değiştirir. **ASSIGNABLE ENCODER**: SELECTED SEND.
- [ ] Block A'nın GAIN/PAN/ASSIGN tuşuyla **ASSIGN**'ı seç, SENDS ON FADER'ı aç → kanal üstündeki knob'lar MIX'e giden send'i çevirir (fader da hareket eder).
- [ ] **CUSTOM FADER**: A1'de 1'i seç, panelde CH3'ün [SEL]'ine bas → 1 = CH 3. Block A'nın **CUSTOM A1** bank tuşu → ilk fader CH3. **MASTER** → A/B kutusuna bas → listeden MIX1 → master bölümünün ilk fader'ı MIX1 olur.
- [ ] **PREFERENCE**: [CUE]▶[SEL] LINK açık → bir kanalın CUE'su o kanalı seçer. AUTO CHANNEL SELECT INPUT'u aç → [ON]'a basınca kanal seçilir. RECALL CONFIRMATION fabrikada kapalı (sahne onaysız çağrılır); açarsan sorar. STORE CONFIRMATION'ı kapat → STORE onaysız kaydeder. LIST ORDER REVERSE → SCENE LIST ters sırada.
- [ ] **FOR GUEST** → başlık "for Guest", ayrı ayarlar. **USER LEVEL** yalnızca Guest için düzenlenir (yönetici için soluk).
- [ ] **Not:** USER LEVEL kısıtları Guest ya da User olarak oturum açınca uygulanır (6ad). MIDI, GPI, RECORDER, BRIGHTNESS, CL Editor işlevleri atanır ama etkisi yok (donanım).
- [ ] **Gözle bak:** Pencereler kılavuzdakilere (RM s.193-209) benziyor mu?

## 6ac. SAVE/LOAD
- [ ] Bir sahne kaydet, birkaç ayar değiştir. **SETUP → SAVE/LOAD → SAVE** → `CL5_tarih_saat.json` dosyası iner.
- [ ] Sayfayı yenile (her şey fabrika durumuna döner). **SETUP → SAVE/LOAD → LOAD** → indirdiğin dosyayı seç → "Loaded …"; ayarlar, sahne listesi, kütüphaneler ve USER SETUP geri gelir.
- [ ] Başka bir dosya seçersen "Not a CL5 Demo Learning file." yazar. PREVIEW açıkken SAVE/LOAD soluk.
- [ ] **Not:** Gerçek konsol USB belleğe kaydeder; sitede USB yerine dosya indirilir/açılır.

## 6ad. Oturum açma, şifre, kullanıcı anahtarı, USER LEVEL
- [ ] **SETUP** → kullanıcı adının yazdığı siyah kutu ("Administrator") → LOGIN penceresi açılır: ADMINISTRATOR, GUEST, 10 anahtar yeri (boşlar soluk).
- [ ] **PASSWORD CHANGE** → klavyeyle NEW PASSWORD yaz, alttaki RE-ENTER PASSWORD kutusuna tıkla, aynısını yaz → OK. İkisi farklıysa ekranın altında "PASSWORD MISMATCH" çıkar.
- [ ] **USER SETUP → USER LEVEL → FOR GUEST** → CH1 seçiliyken FADER/ON'u söndür → pencereyi kapat.
- [ ] Kullanıcı adına bas → **GUEST → LOGIN**. Ad "Guest" olur, sağ üstteki saatin altında "GUEST" yazar, SETUP'ta "Now, some operations are restricted." yazar.
- [ ] CH1 fader'ını oynat → oynamaz, ekranın altında sarı şeritte "This operation is not allowed." çıkar. CH2 fader'ı oynar.
- [ ] Guest olarak USER LEVEL sayfası yalnızca görüntülenir, düğmeler değişmez. PASSWORD CHANGE soluk.
- [ ] Kullanıcı adına bas → **ADMINISTRATOR → LOGIN** → yanlış şifre yaz → OK → "WRONG PASSWORD". Doğru şifreyle Administrator'a dönülür.
- [ ] **CREATE USER KEY** → USER NAME kutusuna bas, ad yaz, OK → istersen PASSWORD, POWER USER ve izinler → **CREATE** → bir yer seç → **CREATE TO** → OK.
- [ ] LOGIN'de yeni anahtar görünür; seç → LOGIN (şifre koyduysan sorulur). Ad senin yazdığın ad olur, durum "USER". COMMENT EDIT ve SAVE KEY açılır; Power User değilse CREATE USER KEY soluk.
- [ ] User iken bir PREFERENCE değiştir → **SAVE KEY** → yeri seç → SAVE TO → OK. Tekrar o anahtarla girince ayar durur. SAVE KEY'e basmadan çıkarsan değişiklik kaybolur.
- [ ] Kısıtlanabilen diğer şeyler: sahne STORE/RECALL, kütüphane STORE/RECALL, patch, isim, BUS SETUP, mute group, rack'ler, OSCILLATOR/TALKBACK, OUTPUT PORT, DANTE, Rio gain'i (HA), SAVE/LOAD'daki LOAD.

## 6ae. DATE/TIME, NETWORK, CONSOLE LOCK, parlaklık
- [ ] **SETUP → DATE/TIME** → bir knob'a dokun (pembe çerçeve) → ekranın altındaki 8 fader'ın üstündeki knob'larla (multifunction) çevir. MODE düğmeleri tarih ve saat biçimini değiştirir → OK → sağ üstteki saat yeni ayarı gösterir. Sahne kaydedince zaman damgası da bu saattir.
- [ ] **NETWORK** → adres knob'larına dokunup multifunction knob'larla çevir → OK → yeniden açınca değer durur. Guest/User olarak OK'e basınca "This operation is not allowed." (yalnızca Administrator).
- [ ] SETUP'ın altında **BANK A / BANK B** ve parlaklık knob'ları: dokunup multifunction ile çevrilir, her bankın kendi değerleri var. (Parlaklık gerçekte ekranı/LED'leri değiştirmez.)
- [ ] **CONSOLE LOCK** → ekran kararır ("== CONSOLE LOCK =="), fader ve tuşlar çalışmaz; MONITOR LEVEL ve source player çalışır. Ekrana dokununca kilit açılır. Şifre koyduysan kilitlerken ve açarken şifre sorulur; yanlış şifre "WRONG PASSWORD".
- [ ] **WORD CLOCK/SLOT** → üstte "48kHz", DANTE 48k seçili. INT 44.1k'ya bas → "44.1kHz". WORD CLOCK IN ya da bir SLOT düğmesine bas → "UNLOCK" (bağlı cihaz yok). Pencereyi kapatıp açınca seçim durur.
- [ ] **CASCADE** → bir bus'ın düğmesine bas → PORT SELECT → bir slot portu seç → CLOSE: bus'ın altında port adı görünür. IN PATCH'te aynı port birden çok bus'a verilebilir; OUT PATCH'te bir port başka bus'a verilince eskisinden kalkar. LINK MODE ve COMM PORT seçilir.
- [ ] **MIDI/GPI → MIDI SETUP:** Tx/Rx port düğmesine bas → TERMINAL listesinden SLOT1 ve bir port numarası seç → OK (CANCEL değiştirmez). CH düğmesiyle kanal seç. PROGRAM/CONTROL/PARAMETER CHANGE Tx/Rx/ECHO yanar-söner. MODE'da OMNI açıkken PROGRAM CHANGE Tx soluklaşır; MULTI seçilince OMNI ve BANK soluklaşır.
- [ ] **MIDI/GPI → GPI:** IN1'in uzun düğmesine bas → GPI IN SETUP (USER DEFINED key listesi) → bir fonksiyon seç → OK. OUT1 → GPI OUT SETUP → POWER ON vb. TEST'e basınca OUT1'in H/L ışığı L'ye geçer; polariteyi ⊓ yapınca H olur. LATCH ↔ UNLATCH değişir.
- [ ] **MIDI/GPI → FADER START:** GPI OUT 2'yi seç → paneldeki bir kanalın [SEL] tuşuna bas → haritada o fader yeşil olur (tekrar basınca söner). MODE seç. UPSTROKE/DOWNSTROKE knob'una dokunup multifunction knob 1-2 ile çevir. Sağ üstteki CLEAR ALL hepsini temizler.

## 6af. MIDI/GPI → PROGRAM CHANGE ve CONTROL CHANGE
- [ ] **PROGRAM CHANGE** sekmesi: liste BANK 1, NO. 1 → [SCENE] 001 ile başlar. Sol alttaki knob'a dokun, bir multifunction knob'u çevir → vurgulu satır ilerler.
- [ ] Vurgulu satıra bas → MIDI PROGRAM CHANGE penceresi: TYPE (NO ASSIGN / SCENE / EFFECT / PREMIUM RACK), DESTINATION (RACK1-8), LIBRARY TITLE → OK → satır değişir.
- [ ] MULTI seçilince sütun başlığı CH olur, BANK açıkken BANK. CLEAR ALL listeyi boşaltır, INITIALIZE ALL geri getirir.
- [ ] **CONTROL CHANGE** sekmesi: 0 = BANK SELECT MSB (değiştirilemez), 1-5 = FADER H INPUT CH1-CH5. Bir satıra bas → MODE / PARAMETER1 / PARAMETER2 seç → OK. NRPN/TABLE seçimi MIDI SETUP sayfasıyla aynı.

## 6ag. DANTE SETUP
- [ ] **SETUP → DANTE SETUP** (ya da I/O DEVICE'taki DANTE SETUP). SETUP sekmesi: CONSOLE ID'de #2'ye bas → kırmızı olur, CANCEL geri alır; APPLY → OK uygular. BIT, LATENCY, PREFERRED MASTER seçilir.
- [ ] **DANTE PATCH BY → DANTE CONTROLLER** yap → I/O DEVICE → DANTE INPUT PATCH'te bir kanalı değiştirmeye çalış → değişmez, altta "This operation is not allowed.". THIS CONSOLE'a dönünce düzelir. CONSOLE ID OFF da aynı etkiyi yapar.
- [ ] **DEVICE MOUNT**: #1'de Rio3224-D (HA #1 w/RCL). Boş bir yere bas → DEVICE SELECT → SUPPORTED DEVICE → Rio1608-D → OK: listede VIRTUAL yazar (sitede ağda yalnızca sahnedeki Rio var). DEVICE LIST'te bu Rio görünür; DVS/MANUAL'da klavyeyle ad yazılır. Aynı UNIT ID başka modelde kullanılıyorsa uyarı çıkar.
- [ ] **REMOTE HA ASSIGN**: bir yere bas → listeden cihaz seç → WITH RECALL → OK → onay. I/O DEVICE → Rio sayfasının soldaki HA listesi bu atamaları gösterir.

## 6ah. RECORDER ve HELP
- [ ] Sağdaki **RECORDER**: USB sekmesi (liste boş, USB bellek yok; tuşlar bir şey yapmaz). RECORDER INPUT L/R = ST L / ST R. Düğmeye bas → CH SELECT → MIX 3 seç → zaten bağlı olduğu için onay sorulur → OK.
- [ ] PLAYBACK OUT L → CH SELECT → CH5 → onay → OK: CH5 artık PB OUT'tan alır (birden çok kanal seçilebilir).
- [ ] GAIN knob'una dokunup multifunction ile çevir. İki CUE aynı anda yanmaz. REC RATE 96/128/192 arasında döner. SINGLE ve ⟲ (REPEAT) yanar-söner.
- [ ] **NUENDO Live** sekmesi → NUENDO Live SETUP → SPECIFIED IP ADDRESS → knob'larla adres → OK: DEVICE LABEL'da adres görünür.
- [ ] Sağ üstteki **?** (HELP) → HELP penceresi açılır, boştur (sitede yardım dosyası yok, CLAUDE.md ilke 2). ✕ ile kapanır.

## 6ai. I/O DEVICE → AMP, WIRELESS, EXTERNAL HA
- [ ] DANTE SETUP → DEVICE MOUNT'tan bir XMV4280-D ve bir ULXD4Q tak. I/O DEVICE → **AMP**: soldaki listede amfi (VIRTUAL); ortadaki resme basınca OUTPUT PATCH açılır. **WIRELESS**: ULXD4Q görünür.
- [ ] **EXTERNAL HA**: VIEW SB168-ES (3 raf) / AD8HR (6 raf); COMM PORT. Rafın sağındaki SLOT düğmesi → EXTERNAL HA PORT SELECT. Rafa bas → EXTERNAL HA penceresi: +48V, GAIN (dokunup multifunction 1-8), HPF ve FREQ; alttaki sekmeler raf değiştirir.
- [ ] Bir GAIN değiştir → sahneyi kaydet → başka değere çevir → sahneyi çağır: eski değer geri gelir (harici HA sahneyle saklanır).

## 6aj. Patch onayı, DANTE INPUT PATCH LIBRARY, SURROUND SETUP
- [ ] **STEAL PATCH CONFIRMATION** (fabrikada açık): zaten patch'li bir kanalı/portu başka yere bağlarken "… is already patched. Change the patch?" sorulur. CANCEL değiştirmez. Bağlantıyı kaldırmak (aynı porta tekrar basmak) sormaz.
- [ ] USER SETUP → PREFERENCE → **PATCH CONFIRMATION** ON: her patch değişikliğinde sorulur.
- [ ] I/O DEVICE → DANTE INPUT PATCH → **LIBRARY**: 000 Initial Data (salt okunur), 001-010 boş. Bir yere STORE → başlık yaz → OK. Patch'i değiştir → aynı yeri RECALL → patch geri gelir.
- [ ] SETUP → **SURROUND SETUP**: STEREO'da tablo soluk. 5.1 SURROUND → MIX1-6 için L/R/C/LFE/Ls/Rs seç → APPLY → OK. BUS SETUP açınca MIX1-6 yerine SURROUND MODE tablosu görünür, MIX1/2-5/6 MONOx2 olur, STEREO/MONO insert'leri kapanır.

## 6ak. Surround pan (Surround modunda)
- [ ] Önce SETUP → SURROUND SETUP → 5.1 SURROUND → APPLY → OK.
- [ ] SELECTED CHANNEL VIEW'da (bir giriş kanalı seçiliyken) sol üstte MIX1-6 send'lerinin yerine surround paneli: L/R ve F/R knob'ları, kare grafik, L C R / Ls LFE Rs düğmeleri, DIV ve LFE.
- [ ] Paneldeki SELECTED CHANNEL bölümünde SEND knob'ları: MIX 1 → L/R, MIX 3 → F/R, MIX 5 → DIV, MIX 6 → LFE çevirir. Grafikteki top hareket eder; tam sola ya da sağa gelince kırmızı olur (yoksa turuncu).
- [ ] Grafiğe bas → SURROUND PAN penceresi (1ch): büyük grafik ve 4 knob (dokunup multifunction 1-4 ile çevir). DEFAULT sıfırlar; COPY → başka kanalı seç → PASTE.
- [ ] CH 1-48 ve CH 49-72/ST IN sekmeleri her kanalın konumunu gösterir; bir kutuya basınca o kanal seçilir.
- [ ] OVERVIEW'da (multifunction knob'a basınca açılır) her giriş kanalında MIX1-6 knob'larının yerine küçük grafik ve L/F yazısı.

## 7. PATCH/NAME penceresi
- [ ] OVERVIEW'da üstteki `ch 1` kutusuna tıkla → **PATCH / NAME** açılır, DANTE 1 seçili görünür.
- [ ] **DANTE 3**'e bas → CH1 artık DANTE 3'ü kullanır. Butonun altındaki siyah şeritte `CH1 CH3` yazar. Tekrar bas → Patch kalkar ve `----` olur.
- [ ] **–** / **+** butonlarına bas → Pencere önceki ve sonraki kanala geçer.
- [ ] **ICON** sekmesinde her düğmede adın altında bir çizim (pictogram) var; seçili ikonun çizimi üstteki kutuda ve SAMPLE NAME düğmelerinde de görünür. **Gözle bak:** çizimler kılavuzdakilere (RM s.28) benziyor mu? (Kılavuzdaki görüntüler Yamaha'nın telifli çizimleri olduğu için kopyalanmadı, aynı konular yeniden çizildi.)
- [ ] **ICON** sekmesinde bir renk seç → Paneldeki renk şeridi de değişir. Bir ikon ve **SAMPLE NAME** seç → Kanalın adı değişir.
- [ ] **NAME** sekmesinde klavyeyle yaz → Ad hemen değişir, panelde de görünür. **BS**, **CLEAR**, **SPACE** tuşlarını dene.
- [ ] OUTPUT bankından **MIX 1-8**'i aç, `MX 1` kutusuna tıkla → MIX1'in DANTE 1, OMNI 1 ve SLOT1 1'e bağlı olduğu görünür. **DANTE 4**'e bas → MIX1 DANTE 4'e de bağlanır, MIX4 oradan çıkar.

## 8. GAIN/PATCH penceresi
- [ ] **8ch** sekmesinde **+48V**'ye bas → Kırmızı yanar.
- [ ] 3. sütunun A.GAIN knob'una tıkla, 3. multifunction knob'u çevir → CH3'ün gain'i değişir, knob da döner.
- [ ] **CH 49-72 ST IN** sekmesine geç → CH65-72'de gain knob'u görünür (OMNI girişleri). ST IN'lerin altında `FX1L(A)` … yazar.

## 9. SETUP ve OUTPUT PORT
- [ ] Sağdaki **SETUP** butonuna bas → SETUP ekranı açılır. **+48V MASTER**'da OFF ve ON'a bas → Aralarında geçiş yapar.
- [ ] **OUTPUT PORT**'a bas → DANTE1-8 portları açılır, DANTE1'in kaynağı `MX 1`.
- [ ] DANTE1'in kaynak butonuna bas → **CH SELECT** açılır. **MIX 4**'ü seç, **CLOSE**'a bas → DANTE1'in kaynağı `MX 4` olur.
- [ ] **DELAY** ve **ø** butonlarına bas → Yanar. DANTE1'in mavi delay knob'una tıkla, 1. multifunction knob'u çevir → ms değeri değişir. (8. oturumda düzeltildi: 7. oturumdan beri bu düğmeler ve knob'lar hiçbir şey yapmıyordu.)
- [ ] Alttaki **SLOT ▸** butonuna bas → OMNI ve SLOT sayfaları görünür.

## 10. I/O DEVICE
- [ ] Sağdaki **I/O DEVICE** butonuna bas → Listede `#1 Y001 (Rio3224-D 32in/24out)` görünür.
- [ ] **DANTE INPUT PATCH**'e bas → DANTE1-32'de `Y001-001` … `Y001-032`, DANTE33-64'te `----` görünür.
- [ ] DANTE1'e bas → PORT SELECT açılır. **IN 005**'i seç → DANTE1 `Y001-005` olur.
- [ ] **AUTO SETUP**'a bas → Onay kutusu çıkar. **OK**'e bas → DANTE1 tekrar `Y001-001` olur.
- [ ] Rio çıkışı, adım adım:
  1. DANTE INPUT PATCH penceresini sağ üstteki ✕ ile kapat.
  2. Soldaki listede **#1** satırındaki `Y001 (Rio3224-D 32in/24out)` kutusuna tıkla → Sarı çerçeveli **I/O DEVICE #1 [OUTPUT PATCH]** penceresi açılır.
  3. **OUTPUT1** altındaki `----` butonuna bas → Yeşil **PORT SELECT** açılır.
  4. Soldaki listede **DANTE 33-64** satırına tıkla, sonra sağda **DANTE 33** butonuna bas → Buton sarı yanar.
  5. **CLOSE**'a bas → OUTPUT1'de `DANTE33` ve altında `ST L` yazar.
  6. Pencereyi ✕ ile kapat, ekranın üstündeki **Rio** sekmesine bas → En alttaki çıkış jaklarından **1** numaralının altında `ST L` yazar.
- [ ] Rio sekmesinde bir girişin **+48V**'sine bas → Kırmızı yanar.

## 11. Ekran gezinme
- [ ] Function access area'daki bir butona (ör. **RACK**) bas, sonra yine aynı butona bas → Son açık olan SELECTED CHANNEL VIEW ya da OVERVIEW ekranına dönülür.
- [ ] Sağ üstteki kanal kutusunun sol yarısına ve sağ yarısına bas → Önceki ve sonraki kanal seçilir.
- [ ] **INC** ve **DEC** tuşlarına bas → SCENE numarası değişir ve yanıp söner.

## 12. Source player ve ses (kulaklık ya da hoparlör aç)
- [ ] Sayfayı aç → Soldaki CL5 yazısının altındaki **SOURCE PLAYER** kutusunda `LOADING 1/26` … sayacı ilerler (ilk açılışta ~66 MB iner, biraz sürebilir). Bitince yazı kaybolur.
- [ ] Sayfada herhangi bir yere tıkla → Süre (`0:01`, `0:02` …) ilerler. Kısık ama duyulur bir ses gelir: gain'ler düşük bir başlangıç seviyesinde.
- [ ] Kanal şeritlerindeki küçük LED'lere bak (ON tuşunun üstü) → Çalan kanallarda yeşil LED'ler oynar. Sessiz anlarda (ör. Tom'lar) söner. **❚❚**'ye basınca hepsi söner.
- [ ] Block A'nın sağ üstündeki **GAIN / PAN / ASSIGN** yazılarının solundaki turuncu ışık artık daha büyük → GAIN yanıyor.
- [ ] Block A'da **GAIN** ışığı yanarken CH1'in (en soldaki kanal) üstteki knob'unu fare tekerleğiyle 10-15 tık yukarı çevir → Kick yükselir, CH1'in LED'leri yukarı çıkar. 40 tık daha çevir → Ses bozulur, en üstteki kırmızı **OVER** LED'i ve ekrandaki A.GAIN **OVER** lambası vuruşlarda yanar. Geri çevir → Kısılır.
- [ ] Metre patch'i izliyor mu: OVERVIEW'da `Kick In` kutusuna tıkla, PATCH/NAME'de **DANTE 1**'e tekrar basarak patch'i kaldır → CH1'in LED'leri söner ve kick STEREO'dan duyulmaz olur (diğer kanallar çalmaya devam eder). **DANTE 25**'e bas → CH1 artık Lead Vox'un sinyalini gösterir.
- [ ] Aynısını CH25 için dene (Block A'da **17-32** bankını aç, 9. kanal) → Lead vokal yükselir.
- [ ] **▶▶** → 10 saniye ileri. **◀◀** → 10 saniye geri. **|◀** → Başa döner, çalmaya devam eder.
- [ ] **❚❚** → Ses durur, süre donar. **▶** → Kaldığı yerden devam eder.
- [ ] **■** (stop) → Ses durur ve süre `0:00`'a döner.
- [ ] Mavi konum çubuğunun ortasına tıkla → Şarkının ortasına atlar.
- [ ] **LOOP** yeşilken çubuğun en sağına tıkla → Birkaç saniye sonra şarkı başa döner ve çalmaya devam eder. **LOOP**'u kapat, tekrar en sağa tıkla → Şarkı bitince durur, buton ▶'ye döner.
- [ ] **i** butonuna bas → Açıklama ve 26 girişin listesi açılır. ✕ ile kapanır.

- [ ] Bir kanalın fader'ını (ör. CH1 Kick In) en alta çek → O enstrüman duyulmaz olur. Yukarı it → Geri gelir, 0 dB'nin üstünde daha yüksek çalar.
- [ ] Block A'daki 16 fader'ı da en alta çek → Davullar ve bas susar, gitarlar ve vokal çalmaya devam eder.

**Not:** Ses konsolun STEREO çıkışından geliyor (ST L sol hoparlör, ST R sağ hoparlör). Hoparlörler ve sanal sahne 5. adımda gelince bu bağlantının yerini onlar alacak.

## 2a. Ses motoru: STEREO çıkışı (2. adım, kulaklık ya da hoparlör aç)
- [ ] Sayfayı aç ve bir yere tıkla → Grup iki hoparlörden de çalar. Sağ üstteki metre bölümünde **STEREO L/R** LED'leri ve dokunmatik ekranın sağındaki **METER** kutusunun **L/R** çubukları oynar. Sağ alttaki master bölümünde STEREO şeridinin LED'leri de oynar.
- [ ] **Bitti ölçütü:** Block A'da (en soldaki 16 kanal) CH5 (`SnareDn`) dışındaki kanalların **ON** tuşlarını kapat (17-32 bankını da aç, CH17-26'yı kapat) → Yalnızca alt snare çalar, STEREO metreleri vuruşlarla oynar. CH5'in **ON**'unu kapat → Ses kesilir, STEREO metreleri birkaç saniyede tamamen söner. Tekrar aç → Geri gelir.
- [ ] **Pan (kulakla):** CH5 seçiliyken (SEL) sağ üstteki SELECTED CHANNEL bölümünde **PAN** knob'unu en sola çevir → Snare yalnızca sol hoparlörden/kulaklıktan gelir, STEREO **R** metresi söner. En sağa çevir → Yalnızca sağdan.
- [ ] Master bölümünde STEREO'nun **ON** tuşunu kapat → Ses kesilir. Ekranda **METER** kutusuna bas, **OUTPUT** sekmesinde STEREO/MONO grubuna bak → STEREO çubuğu boş. Sağdaki **METERING POINT**'ten **PRE FADER**'a bas → STEREO çubuğu tekrar oynar (fader'dan önceki sinyal), sağ üstteki STEREO LED'leri de. **POST ON**'a geri dön, STEREO **ON**'u aç.
- [ ] STEREO fader'ını en alta çek → Ses kesilir. 0 dB'e geri al → Geri gelir.
- [ ] CH5'in TO STEREO/MONO penceresinde (OVERVIEW'da CH5'in STEREO/MONO alanı) **ST**'yi kapat, **MONO**'yu aç; master bölümünde MONO fader'ını 0 dB'e kaldır → Hoparlörden ses gelmez (MONO şimdilik yalnızca metrede), ama sağ üstteki **MONO** LED'leri ve METER kutusunun **M** çubuğu oynar.

## 3a. Patch sistemi: çıkış tarafı (3. adım)
Kulakla denenecek yeni bir şey yok: konsol çıkışları artık Rio'nun çıkış jaklarına kadar sinyal taşıyor, ama hoparlörler 5. adımda gelecek ve gerçek konsolda da Rio çıkışlarının metresi yok (RM s.156-157). Bunu ben tarayıcıda ölçerek test ettim (`outputs.mjs`). Gözle bakabileceğin kısım zaten 1. adımda vardı:
- [ ] SETUP → OUTPUT PORT'ta DANTE33 `ST L`. I/O DEVICE → `Y001` kutusu → OUTPUT PATCH'te OUTPUT1'e DANTE 33 ver → Rio sekmesinde çıkış 1'in altında `ST L` yazar. 5. adımda bu jaka bir hoparlör bağlayınca STEREO L oradan duyulacak.

## 4a. MIX ve MATRIX (4. adım, kulaklık ya da hoparlör aç)
MIX ve MATRIX artık sinyal taşıyor. Hoparlörler 5. adımda geleceği için onları şimdilik **metrelerden** ve MIX'in STEREO'ya gönderimiyle **kulakla** deneyebilirsin.
- [ ] CH1'i seç (SEL), sağ üstteki SELECTED CHANNEL bölümünde **MIX 1** send knob'unu (SEND sırasının ilki) 0 dB'e çevir. Aynısını CH2-5 için yap. Centralogic'te **OUTPUT** → MIX 1-8 bankını aç, MIX 1 fader'ını 0 dB'e kaldır → Sağ üstteki metre bölümünde **MIX 1** sütunu davul vuruşlarıyla oynar, MIX 2 sönük kalır. MIX 1 şeridinin LED'leri de oynar.
- [ ] CH1-5'in fader'larını indir → MIX 1 oynamaya devam eder (send'ler PRE). CH1'in **ON**'unu kapat → Kick MIX 1'den de çıkar (ON send'leri de keser).
- [ ] MIX 1'in TO STEREO/MONO'sunda (OVERVIEW → MIX 1 → STEREO/MONO alanı) **ST**'yi aç → Davullar STEREO'dan biraz daha yüksek duyulur (MIX 1 de STEREO'ya karıştı). Fabrikada MIX'lerin ST'si kapalıdır (RM s.51); kapat.
- [ ] MIX 1'i seç, MATRIX 1 send'ini 0 dB'e çevir; Centralogic'te MATRIX bankından MATRIX 1 fader'ını 0 dB'e kaldır → Metre bölümünün **MATRIX 1** sütunu oynar (bitti ölçütü). MATRIX 1 fabrikada DANTE 25 çıkışına bağlı (SETUP → OUTPUT PORT).
- [ ] METER ekranının **OUTPUT** sekmesinde MIX 1 ve MATRIX 1 çubukları oynar.

## 5a. CUE ve kulaklık (5. adım, kulaklık ya da hoparlör aç)
Bilgisayardan artık konsolun **PHONES** (kulaklık) çıkışını duyuyorsun: fabrikada MONITOR kaynağı STEREO olduğu için açılışta yine bütün grup gelir; bir kanalın **CUE**'suna basınca yalnızca o kanal duyulur.
- [ ] CH5'in (Block A, 5. şerit) **CUE** tuşuna bas → Sarı yanar, yalnızca alt snare duyulur. Ekranın sağındaki METER kutusu maviye döner, üstünde `IN` yazar ve L/R çubukları snare'le oynar. Sağ üstteki metre bölümünde **CUE L/R** LED'leri de oynar.
- [ ] Cue açıkken CH5'in fader'ını indir ve ON'unu kapat → Snare duyulmaya devam eder (PFL: fader öncesi).
- [ ] METER kutusuna bas → Cue kalkar, bütün grup geri gelir.
- [ ] Ekranda **MONITOR** → MONITOR penceresinde monitör fader'ını en alta çek → Ses kesilir (PHONES LEVEL LINK açık). **PHONES** (LEVEL LINK) düğmesini kapat → Ses geri gelir.
- [ ] Centralogic'te OUTPUT → MIX bankından MIX 1'in **CUE**'suna bas (CH1'in MIX 1 send'i açıksa) → MIX 1'in sinyali duyulur (çıkış PFL).

## 5b. Sanal sahne ve hoparlörler (5. adım, kulaklık ya da hoparlör aç)
Source player'ın altında yeni bir kutu var (konsolun parçası değil, source player gibi): **VIEW** (CONSOLE / STAGE), **SPEAKERS PLAY** (PHONES / STAGE), **PHONES LEVEL** knob'u ve **i** düğmesi. Gerçek konsolda PHONES LEVEL ön paneldedir (OM s.16), yukarıdan görünmediği için buraya kondu.
- [ ] Kutudaki **i**'ye bas → Kutunun ve sahnenin ne için olduğunu anlatan bilgi kutusu açılır; ✕ ile kapanır.
- [ ] **PHONES LEVEL** knob'unu fare tekerleğiyle ya da yukarı/aşağı sürükleyerek kıs → Ses kısılır, 0.0'da kesilir. Geri 10.0'a getir.
- [ ] **VIEW → STAGE** → Sahne açılır: sahnenin arkasında **Rio3224-D · OUTPUT** (1-16); sahnede SIDE FILL L/R, IEM 1-2, WEDGE 1-4; ön köşelerde PA L/R ve SUB L/R; aşağıda seyirci alanında **FOH** ve **CL5 · OMNI OUT** (1-8). Source player ve kutu solda yerinde. Ses kesilmez. Hiç kablo takılı değil.
- [ ] Bir hoparlörün girişine bas, fareyi gezdir → Kablo fareyi izler, ucunda fiş. Bir jaka basınca takılır; Esc ile bırakılır.
- [ ] Girişte fareyi **basılı tutup** bir jaka sürükle ve bırak (yukarı ve aşağı doğru dene) → Kablo takılır. Takılı kablo hoparlörlerin ve plakaların **üstünde** görünür, iki ucunda renkli fiş vardır.
- [ ] **SPEAKERS PLAY → STAGE** → Ses kesilir (hiçbir hoparlör bağlı değil).
- [ ] PA L'nin altındaki yuvarlak **IN** girişine bas (turkuaz halka çıkar), sonra **OMNI OUT 7**'ye bas → Kırmızı kablo takılır, sol hoparlörden grup gelir, PA L'nin **SIGNAL** lambası yanar. Aynısını PA R → OMNI OUT 8 için yap → Sağdan da gelir. (Fabrikada OMNI OUT 7/8 = STEREO L/R, RM s.16.)
- [ ] PA R'nin kulaklık simgeli **dinle** anahtarını kapat → Sağ susar. Aç.
- [ ] **Wedge zinciri:** WEDGE 1'in IN'ine, sonra Rio **OUTPUT 1**'e bas; WEDGE 1'in dinle anahtarını aç, PA'larınkini kapat → Sessiz (zincir eksik). CONSOLE'a dön: CH5'in **MIX 1** send'ini ve MIX 1 fader'ını 0 dB yap. **I/O DEVICE** → Rio'nun **OUTPUT PATCH**'inde OUT 1'e **DANTE 1**'i ata (fabrikada DANTE 1 = MIX 1). STAGE'e dön → Snare ortadan gelir, SIGNAL yanar.
- [ ] Zincirden bir halkayı kopar: MIX 1'in **ON**'unu kapat → Wedge susar. Aç. Sonra Rio OUTPUT 1'deki fişe bas → Kablo çıkar, wedge susar.
- [ ] Dolu bir jaka başka bir hoparlörü tak → Eski kablo çıkar, yenisi takılır. Bir girişe basıp vazgeçmek için **Esc**'e ya da boş zemine bas.
- [ ] **SUB L**'yi OMNI OUT 7'ye tak (PA'ları dinlemeden çıkar) → Yalnızca bas (kick, bas gitar) duyulur. **SIDE FILL R**'yi OMNI OUT 8'e tak ve dinle anahtarını aç → Yalnızca sağdan, tam ses.
- [ ] IEM 1'in yalnızca **L** girişini OMNI OUT 7'ye tak, dinle anahtarını aç → Yalnızca soldan gelir; **R**'yi OMNI OUT 8'e takınca iki taraftan.
- [ ] SCENE'den Scene 000'ı çağır → Kablolar ve anahtarlar yerinde kalır (sahne hafızasında değiller).
- [ ] SETUP → SAVE/LOAD → **SAVE**, sayfayı yenile (sahne boşalır), **LOAD** → Kablolar, anahtarlar ve PHONES/STAGE geri gelir.

## 5c. TONMEISTER IEM (kulaklık ya da hoparlör aç)
Kanal şeritlerindeki turkuaz "bas-dinle" düğmesi kaldırıldı: şeritlerde artık yok, ON tuşu doğrudan ad ekranının üstünde. Yerine sahnede, FOH'ta CL5'in sağında **TONMEISTER IEM** var: ses masasındaki kişinin kendi kulak içi monitörü. Ne dinlemek istiyorsan onu bir mix'e gönderip bu IEM'e bağlarsın, gerçekteki gibi.
- [ ] Panelde hiçbir şeridin üstünde turkuaz düğme yok; fader'lar hizalı.
- [ ] Sol alttaki kutuda VIEW → **STAGE** → Alttaki FOH alanında, CL5'in sağında **TONMEISTER IEM** kartı (L ve R girişi) duruyor; dinle anahtarı kapalı.
- [ ] Örnek, yalnızca snare'i dinlemek: CH5'in **MIX 3** send'ini 0 dB'ye getir, Centralogic'te MIX 3'ün fader'ını 0 dB'ye kaldır (OMNI OUT 3 fabrikada MIX 3'ü taşır, RM s.16). STAGE'de TONMEISTER IEM'in **L** girişine, sonra **OMNI OUT 3** jakına bas.
- [ ] Kutuda SPEAKERS PLAY → **STAGE**. PA ve SUB'ların dinle anahtarlarını kapat, TONMEISTER IEM'inkini aç → Sol kulakta yalnızca snare duyulur (yalnızca L girişi takılı). R girişini de bir jaka takarsan o jakın taşıdığı mix sağdan gelir.
- [ ] Kabloyu çıkarmak için jaktaki fişe bas.

## Adım 6. Rack'ler: efekt send/return (kulaklık ya da hoparlör aç)
Fabrikada her kanal **MIX 17**'ye gönderebilir; MIX 17 **FX 1**'e (REV-X Hall) girer, FX 1'in çıkışı **ST IN 1** kanalına döner (RM s.16, s.137). Efektler sesi işlemez: dönüşte kuru ses gelir.
- [ ] Ekranın sağındaki **RACK** → üstteki **EFFECT** sekmesi → FX 1'in kutusunda IN ve OUT metreleri boş.
- [ ] CH5'in **SEL**'ine bas. Ekranın solundaki SELECTED CHANNEL bölümünde **MIX17-24/MATRIX** tuşuna bas, **1** numaralı send knob'unu (artık MIX 17) sağa çevirip 0 dB'e getir. Centralogic'te OUTPUT → MIX 17-24 bankında **MIX 17** fader'ını 0 dB'e kaldır → RACK ekranında FX 1'in **IN** ve **OUT** metreleri oynar.
- [ ] Block A'da **ST IN** bankını aç → **ST IN 1L** ve **1R** şeritlerinin LED'leri oynar (efekt dönüşü). ST IN 1 fader'larını kaldırınca snare iki kez gelir (kendisi + dönüş).
- [ ] MIX 17'nin **ON**'unu kapat → FX 1 metreleri ve ST IN 1 susar.
- [ ] RACK ekranında FX 1'in sağdaki çıkış düğmesine (ST IN1L yazan) bas → CH SELECT'te **ST IN 3L**'ye bas, CLOSE → ST IN 3L de dönüşü alır (bir rack çıkışı birden fazla yere gidebilir).
- [ ] FX 1'in kutusuna bas → EFFECT EDIT'in sağ üstündeki IN/OUT metreleri de oynar.

## Adım 7.1. Oscillator (kulaklık ya da hoparlör aç)
Oscillator konsolun içindeki sinyal üretecidir: sinüs ya da pembe gürültüyü istediğin kanala veya bus'a gönderir (RM s.114-118). Bir kanala gönderince **kanalın kendi girişinin yerine geçer**, bir bus'a gönderince **bus'a eklenir**.
- [ ] Ekranın sağındaki **MONITOR** → MONITOR bölümündeki L/R/C metreleri artık grupla birlikte oynar (önceden boştu).
- [ ] OSCILLATOR bölümünün sol üstündeki küçük düğmeye bas → OSCILLATOR penceresi. **SINE WAVE**'e bas, sağdaki **OUTPUT**'u aç → Sağdaki metre −40 civarında yanar; ses yok (henüz hiçbir yere atanmadı).
- [ ] Alttaki **OUTPUT** sekmesinde **ST L**'ye bas → Sol kulakta 1 kHz bip sesi (grubun üstüne eklenir). **LEVEL** knob'una dokun, ekranın altındaki 1. multifunction knob'u çevir → Bip yükselir/alçalır, metre de değişir.
- [ ] Centralogic'te STEREO'nun **ON**'unu kapat → Bip de grup da susar (bip STEREO bus'ına eklendiği için STEREO kanalından geçer). Geri aç.
- [ ] **SINE WAVE 2CH**'ye bas, **ST R**'ye de bas → Solda 1 kHz, sağda daha kalın 400 Hz. Sağda iki metre (L, R) görünür.
- [ ] **PINK NOISE**'a bas → İki kulakta "şşş" sesi. **LPF**'nin altındaki düğmeyi aç, LPF knob'unu çevir → Ses boğuklaşır.
- [ ] **BURST NOISE** → Gürültü kesik kesik gelir (WIDTH süre açık, INTERVAL süre kapalı).
- [ ] ST L ve ST R'yi kapat, **SINE WAVE**'e dön. Alttaki **CH1-48** sekmesinde **CH 5**'e bas → Snare'in yerine bip gelir (kanalın girişinin yerine geçer). CH5'in şerit LED'leri bipin seviyesini gösterir; CH5'in fader'ı ve ON'u bipi de etkiler.
- [ ] **OUTPUT**'u kapat → Snare geri gelir.

## Adım 7, talkback (kulaklık tak, hoparlörle mikrofon geri besleme yapar)
Talkback, ses masasındaki kişinin mikrofonla sahnedekilere konuşmasıdır (RM s.114-116). Bilgisayarının mikrofonu konsolun ön panelindeki TALKBACK jakına takılı mikrofon sayılır.
- [ ] Sol alttaki site kutusunda artık iki satır var; alt satırda **PHONES LEVEL**'ın yanında **TALKBACK LEVEL** knob'u (6.0) duruyor.
- [ ] Ekranın sağındaki **MONITOR** → TALKBACK bölümünün sol üstündeki küçük düğme → TALKBACK penceresi. ASSIGN'da **ST L**'ye bas, **TALKBACK ON**'a bas → Tarayıcı mikrofon izni ister, izin ver. Konuş → Sesin sol kulakta grubun üstüne gelir; TALKBACK IN metresi oynar.
- [ ] Site kutusundaki **TALKBACK LEVEL** knob'unu çevir → Sesin yükselir/alçalır. Çok açarsan metre OVER'a çıkar ve ses bozulur (AD kırpar, gerçekteki gibi).
- [ ] **TALKBACK ON**'u kapat → Sesin gider, ama TALKBACK IN metresi konuşunca yine oynar (mikrofon takılı kalır).
- [ ] **INPUT TO TALKBACK** düğmesine bas, DANTE 5'i seç → Talkback açıkken snare da sesine eklenir.
- [ ] Talkback açıkken MONITOR OUT'u bir hoparlöre bağlarsan o hoparlör 20 dB kısılır (TALKBACK DIMMER). Kulaklık (PHONES) kısılmaz.
- [ ] İzin vermezsen talkback açılır ama ses gelmez, hiçbir şey bozulmaz.

## Adım 7.2. Sahne tuşları (SCENE MEMORY ve USER DEFINED keys)
Sahne, konsolun o anki bütün ayarlarının bir fotoğrafıdır; konserde şarkıdan şarkıya geçerken tek tuşla çağrılır (RM s.86-89).
- [ ] Önce birkaç sahne kaydet: panelin sağ altındaki **SCENE MEMORY** bölümünde **INC ▲** ile 001'i seç, **STORE**'a iki kez bas, onayda OK. Bir kanalın adını ya da fader'ını değiştirip 002 ve 005'e de kaydet.
- [ ] **INC ▲**'ı basılı tut → SCENE numarası durmadan artar; bırakınca durur. Kısa basış tek adım.
- [ ] **UNDO** tuşu (RECALL'un solundaki küçük tuş) açılışta sönük. Bir sahne çağır (RECALL) → UNDO yanar; bas → çağırmadan önceki duruma dönülür, söner. UNDO kaydetmeyi geri almaz, yalnızca çağırmayı (OM s.14).
- [ ] SETUP → USER SETUP → USER DEFINED KEYS: bir tuşa SCENE / **INC RECALL**, birine **DEC RECALL**, birine **DIRECT RECALL** / SCENE #002 ata. Panelin sağ altındaki USER DEFINED KEYS'te bas → Sahne **anında** çağrılır (RECALL CONFIRMATION açık olsa bile onay sorulmaz). INC/DEC RECALL boş numaraları atlar (005'ten DEC RECALL → 002).
- [ ] Bir tuşa **STORE UNDO** ata. Dolu bir sahnenin üstüne kaydet, sonra tuşa bas → eski hali geri gelir. Boş bir numaraya kaydettikten sonra basarsan hiçbir şey olmaz.
- [ ] Bir tuşa SCENE / **STORE** ata → panelin STORE tuşu gibi çalışır: ilk basış SCENE STORE penceresi, ikinci basış onay, üçüncü OK.
- [ ] USER SETUP → PREFERENCE'ta **STORE CONFIRMATION**'ı kapat → **STORE**'a hızlıca iki kez bas → Pencere görünmeden kaydedilir (RM s.87).
- [ ] PREFERENCE'ta **SCENE UP/DOWN**'u **LIST UP/DOWN** yap, SCENE LIST'i aç → **INC ▲** listede bir satır yukarı, **DEC ▼** bir satır aşağı gider (TITLE'a göre sıralıysa o sıraya göre). SCENE LIST kapalıyken INC/DEC yine numarayı ±1 değiştirir.

## 6al. 8. oturumda düzeltilenler (yeniden dene)
- [ ] **Klavye (10. oturum):** Bir kanalın adına bas (OVERVIEW'da ad kutusu → PATCH/NAME → NAME). **BS** tuşu sağ üstte, INS ve DEL'in yanında durur; basınca imlecin solundaki harfi siler. (Önceden sol üste, isim kutusunun altına kayıyordu.)
- [ ] **OUTPUT PORT:** SETUP → OUTPUT PORT → DANTE1'in **DELAY** ve **ø** düğmelerine bas → Yanar. Delay knob'una dokunup 1. multifunction knob'u çevir → ms değişir. GAIN knob'u da çevrilir. (Önceden hiçbiri tepki vermiyordu.)
- [ ] **PATCH/NAME → HA INFO:** OVERVIEW'da `Kick In` kutusuna bas → HA INFO'da **TAKE FROM CHANNEL**'a bas → Yanar; **TAKE FROM PORT**'a basınca o yanar. (Önceden değişmiyordu.)
- [ ] **SCENE LIST:** Birkaç sahne kaydet, COMMENT sekmesinde liste kaydırılırken satırlar karışmadan, tekrarlanmadan görünür.

## Adım 7.3. Custom fader bank sahnede (RM s.210)
Custom fader bank, panelin bloklarına kendi seçtiğin kanalları dizdiğin banktır (SETUP → USER SETUP → CUSTOM FADER). V2.0'dan beri bu düzen sahneyle birlikte saklanır.
- [ ] USER SETUP → CUSTOM FADER: A1'in 1. fader'ına CH5'i ata. Block A'nın sağındaki **CUSTOM A1** bank tuşuna bas → ilk şeritte CH5.
- [ ] Sahneyi kaydet (STORE iki kez, OK). Sonra CUSTOM FADER'da A1'in 1. fader'ını CH9 yap → şerit CH9 gösterir.
- [ ] Kaydettiğin sahneyi çağır → şerit yine CH5 gösterir. RECALL UNDO → CH9'a döner.
- [ ] RECALL SAFE penceresinde (CH JOB → RECALL SAFE) GLOBAL'deki **CUSTOM BANK**'ı yak → sahne çağırınca custom bank değişmez.
- [ ] Aynı penceredeki **FADER BANK SELECT A B C** fabrikada yanık: sahne çağırınca seçili banklar değişmez. Söndürürsen sahnedeki bank seçimi geri gelir (C sönükken MASTER fader ataması da).
- [ ] Scene 000'ı çağır → custom fader bankları boşalır (Initial Data).

## 12. oturum: küçük arayüz eksikleri, ABOUT ve logo
- [ ] **SENDS ON FADER**'ı aç (ekranın sağındaki düğme). Panelin SELECTED CHANNEL bölümündeki SEND knob'larından birine **bas** → O bus'ın MIX SEND penceresi açılır ve SENDS ON FADER o bus'a geçer. Penceredeki ◀ ▶ okları bus'ı değiştirir, fader'lar da onu izler.
- [ ] Bir ST IN'i PAN moduna al (TO STEREO/MONO penceresinde MODE). Block A'da ST IN bankında L şeridinin SEL'ine bas, SELECTED CHANNEL'daki PAN knob'unu çevir → Yalnızca L döner. R'nin SEL'ine bas → R kendi başına döner. BALANCE modunda knob ikisini birlikte çevirir (RM s.33).
- [ ] RACK → EFFECT sekmesi: her efektin yanında tipine göre bir resim var (reverb mavi/turkuaz, delay yeşil, modülasyon sarı, kombinasyonlar gri). EFFECT EDIT'te TYPE alanına bas → EFFECT TYPE penceresinde 54 tipin hepsinin resmi var.
- [ ] Sağ üstte, çıkış metrelerinin altında **YAMAHA** logosu ve **DIGITAL MIXING CONSOLE CL5** yazısı.
- [ ] Sol alttaki site kutusunda **ABOUT** → Sitenin ne olduğu, neyin bilerek çalışmadığı, sesin kaynağı ve konsolun fareyle nasıl kullanıldığı yazan sayfa açılır. ✕ ya da dışarıya tıklamak kapatır.
- [ ] **Gözle bak:** Efekt resimleri ve logo hoşuna gidiyor mu? ABOUT'taki metin anlaşılır mı?

## 12. oturum: basılı tutulan USER DEFINED tuşları
Bazı USER DEFINED tuşları, onları basılı tutarken bir [SEL] tuşuna ya da bir knob'a basınca çalışır. Fareyle: USER DEFINED tuşuna bas, fare tuşunu bırakmadan [SEL]'in ya da knob'un üstüne git, orada bırak.
- [ ] USER SETUP → USER DEFINED KEYS: bir tuşa **SET BY SEL / Ø** ata. Tuşa bas, CH3'ün SEL'ine kaydır, bırak → CH3'ün Ø'si açılır. Sonra başka bir SEL'e normal bas → yalnızca kanal seçilir (tuş takılı kalmaz).
- [ ] Bir tuşa **OSCILLATOR / SELECTED CH ASSIGN** ata. Tuşu tutup CH1'in SEL'ine kaydır → oscillator CH1'e atanır (MONITOR ekranındaki OSCILLATOR ASSIGN'da görünür). Tuşa tek başına basınca bu ayar geri gelir. Tuşu basılı tutarken atanmış kanalların SEL'i yanar.
- [ ] **MONITOR / SELECTED CH ASSIGN**: bir MIX'in SEL'ine kaydır → MONITOR'ın DEFINE listesine girer. **TALKBACK / SELECTED CH ASSIGN**: bir MIX'e kaydır → talkback o MIX'e atanır.
- [ ] **SET DEFAULT VALUE**: bir kanalın pan'ını çevir, sonra tuşu tutup SELECTED CHANNEL'daki PAN knob'una kaydır → pan ortaya döner. OVERVIEW'da bir satıra dokunduktan sonra multifunction knob'a kaydırınca o sütunun değeri sıfırlanır.
- [ ] **SET NOMINAL VALUE**: bir kanalın SEL'ine kaydır → fader 0 dB. SELECTED CHANNEL VIEW'daki bir SEND knob'una kaydır → send 0 dB.
- [ ] **DANTE INPUT PATCH LIB / DIRECT RECALL / LIBRARY #000** → DANTE INPUT PATCH fabrika haline döner.
- [ ] **SURROUND PAN** (yalnızca BUS SETUP'ta Surround modundayken): PANNING tuşları kanalı köşelere/yanlara yerleştirir, "L ON" … tuşları bus atamasını açar/kapar.
- [ ] USER DEFINED KNOBS'a **EXTERNAL HA / GAIN1 / # 1** ata → knob harici head amp'in gain'ini değiştirir (I/O DEVICE → EXTERNAL HA'da görünür).

## 13. oturum: PAGE CHANGE PREVIOUS/NEXT PAGE
Kılavuzda "sayfa" bir sekmedir (OM s.19), tuş "önceki/sonraki sayfayı gösterir" (RM s.201).
- [ ] USER SETUP → USER DEFINED KEYS: bir tuşa **PAGE CHANGE / NEXT PAGE**, başka birine **PREVIOUS PAGE** ata.
- [ ] METER ekranını aç (INPUT sekmesi yanık). NEXT PAGE → OUTPUT, bir daha → RTA, bir daha → RTA'da kalır (başa dönmez). PREVIOUS PAGE → OUTPUT.
- [ ] RACK ekranında bir efekte bas, EFFECT EDIT penceresi açılır. NEXT PAGE → pencerenin altındaki sekmede bir sonraki rack; arkadaki RACK ekranının sekmesi değişmez.
- [ ] Sekmesi olmayan bir pencere açıkken (ör. CH JOB menüsü) tuş bir şey yapmaz.

## Adım 8 (a): başka tarayıcılar (kulaklık ya da hoparlör aç)
Elinde hangi tarayıcı varsa (Firefox, Safari, Edge) Vercel önizlemesini onunla aç.
- [ ] Sayfaya bir kez tıkla. Soldaki source player'ın başlığında önce **LOADING n/26** yazar, sonra yazı kaybolur ve süre ilerler. Grup duyulur.
- [ ] Başlıkta **AUDIO FAILED TO LOAD** yazarsa: tarayıcının adını ve sürümünü, işletim sistemini bana yaz.
- [ ] Ses geliyorsa: MONITOR ekranı → OSCILLATOR'da OUTPUT'u aç, ST L'ye ata → Sol kulakta osilatör duyulur. Duyulmuyorsa yine tarayıcı adını yaz (bu tarayıcıda osilatör yüklenememiş demektir; grup çalmaya devam etmeli).
- [ ] **Kulakla:** Ses takılıyor ya da cızırdıyor mu? Hangi tarayıcıda?

## 14. oturum: bozma turunda düzeltilenler (yeniden dene)
- [ ] **Tuştan tuşa kaydırma:** Bir kanalın [ON] tuşunun üstünde fare tuşuna bas, basılı tutarken fareyi yandaki kanalın [ON] tuşuna götür ve orada bırak → İki kanalın da ON durumu değişmez. (Eskiden ikinci kanal kapanıyordu.) Aynısını [SEL] ile dene: bıraktığın kanal seçilmez. Basılı tutulan bir USER DEFINED tuşundan [SEL]'e kaydırıp bırakmak eskisi gibi çalışır.
- [ ] **FADE sırasında UNDO:** SCENE LIST'te bir sahneye FADE TIME ver (ör. CH1, 5 sn, FADE açık), CH1'in fader'ı farklı olan başka bir sahneden bu sahneyi recall et. Fader kayarken SCENE MEMORY'deki [UNDO]'ya bas → fader recall'dan önceki yerine döner ve orada kalır. (Eskiden kaymaya devam edip yeni sahnenin değerinde duruyordu.)
- [ ] **Aynı dosyayı iki kez yükleme:** SETUP → SAVE/LOAD → SAVE ile dosyayı indir. Bir kanalın adını değiştir, LOAD ile dosyayı seç → ad geri gelir. Adı yine değiştir, LOAD ile **aynı** dosyayı yine seç → ad yine geri gelir. (Eskiden ikinci seferde hiçbir şey olmuyordu.)
- [ ] **Bozuk dosya:** (İsteğe bağlı) İndirdiğin dosyanın bir kopyasını bir metin düzenleyiciyle (Windows: Not Defteri, Mac: TextEdit) aç, içinden rastgele bir parça sil ya da `"fader":` sonrasındaki sayıyı `"abc"` yap, kaydet, LOAD ile yükle → "Not a valid file." yazar, konsol olduğu gibi kalır. (Eskiden sayfa beyaza dönüp her şey kayboluyordu.)

## 14. oturum: EQ denetimi (kılavuzla karşılaştırıldı, 7 fark düzeltildi)
- [ ] Ekranın altındaki fader'lardan CH1'e bas ([SEL]). Paneldeki SELECTED CHANNEL bölümünde EQUALIZER'ın HIGH MID FREQUENCY knob'unu bir tık çevir → 4.00k'dan **4.25k**'ya geçer (eskiden 4.32k gibi kılavuzda olmayan değerlere gidiyordu). Q bir tık → 0.70'ten **0.80**'e. HPF FREQUENCY bir tık → 80.0'dan **85.0**'e.
- [ ] HIGH bandının Q knob'unu **Shift basılıyken** (gerçek konsolda knob'a basılı tutup çevirmek) saat yönünün tersine sonuna kadar çevir → HIGH bandı **LPF** olur, ekranda Q yerine "LPF", GAIN'de **ON** yazar. HIGH GAIN knob'unu ters çevir → **OFF**, düz çevir → **ON**. Q'yu yine Shift'le saat yönüne çevir → bant normal (PEAKING) olur. Saat yönünde sonuna kadar Shift'le çevirmek H.SHELF yapar.
- [ ] HPF/EQ penceresini aç (SELECTED CHANNEL VIEW'da EQ grafiğine bas). Grafikte bantların **sarı noktaları** (LOW, L-MID, H-MID, HIGH) ve altında 20-50-100-200-500-1k-2k-5k-10k-20k yazar. Kanalın adı renk kutusunun hemen yanında, ikon adın üstüne binmiyor.
- [ ] I/O DEVICE ekranında Rio'nun 1. girişinin HPF'sini aç → CH1'in HPF/EQ penceresinde soldaki **HA HPF ON** yanar.
- [ ] Pencerenin altında **8ch** sekmesi: pencere kısalır, her kanalda HPF kısmı ON tuşunun hemen altında.

## 15. oturum: işlemci ve cihaz resimleri (gözle bak)

Yayındaki sitede:
1. Ekranın sağındaki **RACK** → üstte **PREMIUM** sekmesi → soldaki **PR 1 MOUNT**. Açılan PREMIUM RACK MOUNTER'da her işlemcinin (Portico5033, Portico5043, U76, Opt-2A, EQ-1A, Dynamic EQ, Buss Comp 369) adının üstünde küçük bir ön panel resmi görmelisin. Birini seç (ör. U76 → DUAL) → OK: rack'te işlemcinin adının solunda aynı resim çıkar.
2. Ekranın sağındaki **I/O DEVICE** → **DANTE PATCH**: #1'de Rio3224 resmi (üstte "Rio3224" yazısı, altında gri rack), sağında Y001 ve "(Rio3224-D 32in/24out)".
3. **SETUP** → **DANTE SETUP** → altta **DEVICE MOUNT** → boş bir satıra bas → SUPPORTED DEVICE → bir cihaz (ör. XMV4280-D) → OK: satırda cihazın resmi, altında sarı VIRTUAL. **REMOTE HA ASSIGN** sekmesinde de Rio'nun resmi var.
4. Pencereyi kapat → **I/O DEVICE** → **AMP** (amfi taktıysan) ya da **WIRELESS** (ULXD taktıysan): sayfanın ortasında cihazın ön paneli. Basınca OUTPUT PATCH penceresi açılır.

5. Ekranın sağındaki düğmeler: SENDS ON FADER'da solda fader ikonu, I/O DEVICE'ta rack cihazı, RACK'te üst üste iki rack, MONITOR'da kulaklık. Düğmeler eskisiyle aynı boyda.

Beklenen: satırlar eskisinden büyük ya da küçük değil, yazılar resmin üstüne binmiyor. Resimler bizim çizimimiz; kılavuzdakilere benzer ama birebir kopya değil.

## 15. oturum: reverb (kulaklık takıp dinle)

Yayındaki sitede. Fabrikada CH1-26'nın hiçbiri reverb'e gitmez; FX 1 REV-X HALL, dönüşü ST IN 1 L/R (RM s.137).
1. **Reverb'ü aç:** Bir kanalı seç (ör. CH5 vokal ya da trampet: [SEL]). SELECTED CHANNEL VIEW'da **MIX 17** send'ini 0 dB'ye getir (send ON). Ekranın altındaki bank'tan **MIX** master'larına geç, **MIX 17** fader'ını 0 dB yap. **ST IN** bank'ında **ST IN 1** fader'ını 0 dB yap → kanalın arkasında reverb duyulur.
2. **Yalnız reverb:** O kanalın **TO STEREO**'sunu kapat (ya da fader'ını indir; send PRE ise reverb'e gitmeye devam eder) → yalnız reverb duyulur, iki kulakta farklı (stereo).
3. **Kuyruk:** Source player'da duraklat → reverb yaklaşık 3 saniye daha çalar ve tamamen susar. Oynat → geri gelir.
4. **RACK → EFFECT → FX 1** (EFFECT EDIT): **REV TIME**'ı dokunup multifunction knob'la kıs (ör. 0.5 s) → duraklatınca kuyruk kısa; uzat (ör. 8 s) → uzun. **INI. DLY**'ı artır → reverb sesten biraz sonra başlar.
5. **MIX BAL.**: %100 (fabrika) yalnız reverb; %0'a indir → reverb kaybolur, dönüşten kuru ses gelir; %50 → ikisi birden.
6. **BYPASS** → reverb kesilir, kuru ses geçer. Tekrar bas → reverb geri gelir.
7. **Tonlar:** Aynı kanalı **MIX 19**'a (FX 3 = REV-X PLATE, dönüşü ST IN 3) gönder → PLATE, HALL'dan daha parlak (tiz). **MIX 18** (FX 2 = REV-X ROOM, ST IN 2) → daha küçük bir oda. EFFECT TYPE'tan FX 1'in tipini değiştirmek de tonu değiştirir; değişim sırasında ses kesilmemeli, çıtırdamamalı.
8. **Başka efekt:** FX 7 (ECHO) ve FX 8 (MONO DELAY) yine sesi işlemez: MIX 23'e gönderirsen ST IN 7'den kuru ses döner (normal).
9. **Sahnede:** STAGE görünümünde PA L/R'yi OMNI OUT 7/8'e tak, SPEAKERS PLAY → STAGE → PA'dan reverb'lü mix duyulur. Wedge'e ya da IEM'e reverb göndermek için dönüş kanalının (ST IN 1) o MIX'e send'ini aç.
10. **Kulakla:** Uzun süre (birkaç dakika) reverb'lü dinle: cızırtı, takılma, kesilme olmamalı. Bir dönüşü kendi reverb'üne gönder (ST IN 1'in MIX 17 send'i): ses yükselip uğuldar ama bozuk sayılar/sessizlik olmaz; send'i kapatınca birkaç saniyede normale döner (gerçek konsolda da böyle, RM s.138 uyarısı).

Beklenen: Reverb gerçek REV-X'in birebir sesi değil (algoritma modellenmedi); tip tonu, REV TIME ve INI. DLY çalışır, diğer parametreler ekranda değişir ama sese etki etmez.

## 16. oturum: EQ ve HPF sesi işler (kulaklık takıp dinle)

Önizlemede ya da yayında. Dinlerken tek bir kanalı öne çıkarmak kolaylaştırır: diğer kanalların fader'larını indir ya da o kanalı CUE'la (PHONES cue'yu çalar).
1. **Kanal EQ'su:** CH5'i seç ([SEL]). Panelin sağ üstündeki SELECTED CHANNEL bölümünde EQ knob'ları var (4 satır: HIGH, HIGH MID, LOW MID, LOW; her satırda Q, FREQUENCY, GAIN). **LOW MID GAIN**'i sağa çevir (+12 dB) → ses belirgin şekilde "burunlu/orta" olur; sola çevir (−12 dB) → oyuk. FREQUENCY'yi çevirince değişen bölge kayar; Q'yu artırınca etki daralır.
2. **HIGH ve LOW shelf:** HIGH GAIN +10 → ses parlaklaşır; LOW GAIN +10 → bas kalınlaşır.
3. **Ekrandaki eğri:** OVERVIEW'daki ya da HPF/EQ penceresindeki eğri duyduğunla aynı filtreden çizilir; eğri neredeyse sesin kendisidir.
4. **EQ ON:** HPF/EQ penceresinde **EQ ON**'a bas (söner) → EQ ayarları kaybolur, düz ses; tekrar bas → geri gelir. EQ penceresindeki **IN/OUT** metreleri EQ'dan önceki ve sonraki seviyeyi gösterir: boost'ta OUT daha yüksek.
5. **ATT:** Aynı pencerede ATT'yi dokunup multifunction knob'la −20'ye indir → ses 20 dB kısılır (EQ'dan önce kısar ki boost kırpmasın).
6. **HPF:** Pencerede ya da panelde **HPF ON** → bas kısılır (fabrika 80 Hz). Frekansı 300-600 Hz'e çıkar → ses incelir. **-6 dB/oct**'a geçince kesim daha yumuşak. HPF, EQ OFF iken de çalışır (EQ'dan bağımsız, RM s.59).
7. **TYPE I / II:** İki komşu bandı (ör. HIGH MID 2k ve LOW MID 1k) +9 yap. TYPE I'de üst üste binip daha çok yükseltir, TYPE II'de toplam her bandın kendi ayarına yakın kalır (fark ince).
8. **Çıkış EQ'su:** STEREO master'ını seç (MASTER bölümündeki STEREO [SEL]) → EQ knob'ları artık STEREO'nun EQ'su: bütün mix değişir. HIGH bandının Q knob'unu Shift basılıyken tekerlekle sonuna kadar sola çevir (gerçekte knob'a basıp çevirmek, RM s.9) → **LPF** olur (tizler kesilir); LOW bandında aynı şekilde sola → **HPF**.
9. **MIX EQ'su:** Bir kanalı MIX 1'e gönder, MIX 1'i bir wedge'e ya da TONMEISTER IEM'e patchle, MIX 1'in EQ'sunu değiştir → yalnızca o çıkışın sesi değişir, STEREO değişmez.
10. **PRE EQ send:** SETUP → BUS SETUP'ta MIX 1/2'yi **VARI [PRE EQ]** yap, kanalın MIX 1 send'ini PRE yap → kanalın EQ'su MIX 1'de duyulmaz (EQ'dan önce alınır); [PRE FADER]'da duyulur.
11. **Metreler:** METER ekranında giriş ölçüm noktası **PRE FADER** ya da **POST ON** iken kanal metresi EQ'dan sonrasını gösterir (boost'ta yükselir); PRE D.GAIN / POST D.GAIN EQ'dan öncesini.
12. **Kulakla:** Birkaç dakika EQ'ları oynatarak dinle: cızırtı, tık sesi, kesilme olmamalı. Çok yüksek boost'larda (+18 dB) sesin bozulması yerine yükselmesi beklenir; 0 dBFS'ü aşarsa hoparlörde kırpabilir (gerçekte de ATT bunun için var).

Beklenen: Filtre şekilleri kılavuzda yazmadığı için standart tasarımlar (TYPE II, shelf eğimi, LPF/HPF eğimi tahmin, `eqDsp.ts` TODO(verify)). Dinamikler, GEQ/PEQ, Premium Rack ve reverb dışındaki efektler hâlâ sesi işlemez.

## Henüz yapılmayanlar (çalışmaması normal)
- **Ses yolu:** Rio'nun AES/EBU çıkışlarına (17-24) hoparlör takılmaz. INPUT DELAY ve OUTPUT PORT DELAY sesi geciktirmez.
- **PREMIUM RACK:** Dynamic EQ'nun SIDECHAIN CUE düğmesi yanar ama cue sistemine bağlı değil. DUAL kutunun B satırına basmak da A'yı açar (B'ye − / + ile geçilir).
- **Donanım yok (karar 22):** MIDI, GPI, word clock, cascade, USB bellek, Nuendo Live, amfi ve kablosuz cihazlar ayarları tutar ama gerçek cihaz yoktur; RECORDER kaydetmez/çalmaz.
- **USB:** LOGIN'deki (LOAD .CLU FILE) ve anahtarın USB'ye kaydı yok (sitede USB bellek yok).
- **MIX MINUS:** Gerçek konsoldaki SEL'i basılı tutup SELECTED CHANNEL'daki bus tuşuna basma yolu fareyle yapılamıyor; CH JOB'dan açılır.
- **SCENE:** [SEL] basılıyken recall (geçici recall safe) ve INC+DEC'e aynı anda basma yok (fareyle iki tuşa aynı anda basılamaz).
- **USER DEFINED KEYS:** SURROUND PAN PANNING TOGGLE bir şey yapmaz (kılavuzda tarifi yok). MIDI, NUENDO LIVE, RECORDER, EDITOR CONTROL ve surround monitör tuşları donanım/yazılım olmadığı için boş. Sahneleri saklamak için SETUP → SAVE/LOAD kullan.
- **INSERT:** Sınır aşılınca geçersiz portların üstü çizilmez.
- **CH LINK:** Bir SEL basılı tutulurken link'i geçici kaldırma ve iki SEL'e aynı anda basarak bağlama fareyle yapılamaz (bağlamayı CH LINK SET'ten yap).
- **DYNAMICS:** Sesi işlemez. GR metresi ve EQ penceresindeki RTA spektrumu yok. (EQ ve HPF 16. oturumdan beri sesi işler.)
- **Efektler:** Yalnızca reverb tipleri sesi işler (REV TIME, INI. DLY, MIX BAL, BYPASS ve tip tonu). Reverb'ün diğer parametreleri, delay, echo, chorus, flanger vb. ve Premium Rack sesi işlemez.
- **Firefox ve Safari:** Ses henüz gerçek tarayıcıda denenmedi (yukarıdaki "Adım 8 (a)"). Chrome ya da Edge en güvenlisi.
