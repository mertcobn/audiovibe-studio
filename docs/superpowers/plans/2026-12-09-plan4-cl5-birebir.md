# Plan 4: CL5 birebir görünüm, Rio'lar Dante listesinde, ön/arka panel

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Adımlar `- [ ]` ile izlenir.

**Amaç:** CL5 gerçek konsolla birebir aynı görünsün, projedeki her Rio CL5'in Dante cihaz listesinde görünsün ve kullanılsın, görünümü olan her cihazın arkası çevrilebilsin, OMNI jakları gerçekten çalışsın.

**Kaynak:** Mert'in 9 Aralık 2026 isteği ve 8 fotoğrafı (üstten, yandan, arka panel, fader yakın çekimleri). CL5 kılavuzları (`mertcobn/CL5_Web` `docs/manuals/`, OM e0 ve RM d1). Rio3224-D3: `origin/claude/ecstatic-knuth-nv8lnr` dalı (b21579b).

## Genel kurallar
- Davranışı değiştirmeden görünüm değişir: CL5'in 602 testi ve panelin 192 testi her adımda geçer.
- Konsolda olmayan hiçbir şey eklenmez. Her ölçü ve renk fotoğraftan veya kılavuzdan gelir; emin olunmayan değer `TODO(verify)`.
- Fotoğraflar ve kılavuz depoya girmez. Çizim SVG/CSS, kendi çizimimiz.
- Her adım ayrı dal (`claude/<konu>-<zaman>`), testler geçince main'e birleşir.

## Adım 1: Yalnız üç Rio (D, D2, D3)
- [ ] Katalogdan Rio1608-D, D2 ve D3 çıkar. Kayıtlı projede 1608 varsa cihaz ve kabloları sessizce düşer (`fileFormat` testi).
- [ ] D3 dalını (b21579b) al, `packages/devices/rio3224d3` olarak birleştir; panelde D2 gibi açılsın: görünüm, `onJack`, CL5 ile gain/+48V/HPF eşitlemesi, SIG LED'leri.
- [ ] D2'nin üstündeki üst üste binen yazıyı düzelt (ekran görüntüsüyle önce/sonra).
- Test: katalog testi üç Rio; rioTab testi D3 için; e2e'de D3 eklenip LED yanıyor.

## Adım 2: Projedeki Rio'lar CL5'in Dante listesinde
- [ ] CL5'e projenin Rio listesi verilir (`device.ts`: `setDanteDevices([{ id, model, unitId }])`). Her Rio, UNIT ID sırasıyla (Y001, Y002…) çevrimiçi bir Dante cihazı olur. Model başına en fazla 3, toplam 9.
- [ ] DANTE INPUT PATCH, OUTPUT PATCH, I/O DEVICE sayfası ve DANTE SETUP listesi bu cihazları gösterir; her birinin modele göre ikonu/görseli olur (RM s.154-156, 232).
- [ ] Fabrika patch'i: ilk Rio'nun 1-32 girişi DANTE 1-32'ye (bugünkü gibi). Diğer Rio'lar kullanıcı patch'leyince ses verir.
- [ ] Motor: her Rio'nun girişi kendi kablosundan beslenir; CL5 hangi Rio'nun hangi girişini patch'lediyse onu duyar. CL5'in Dante çıkışları her Rio'nun OUTPUT PATCH'iyle o Rio'nun jaklarına gider.
- [ ] Rio ↔ CL5 gain/+48V/HPF eşitlemesi ve SIG LED'leri her Rio için çalışır (bugün yalnız ilk Rio).
- Test: model testi (iki Rio, ikinci Rio'nun girişi patch'lenince kanal sesi); panel testi (2+2+2 Rio → CL5 listesinde 6 cihaz); e2e: ikinci Rio'dan ses ve LED.

## Adım 3: CL5 üst panelinin birebir görünümü
Konsolun düzeni, oranları ve davranışı aynı kalır; çizim gerçek konsola benzetilir (Rio'larda yaptığımız gibi).
- [ ] Gövde: koyu antrasit yüzey, sol ızgara (yatay çizgili hoparlör ızgarası, kabartma CL5 yazısı, metal kitap tutacağı), Selected Channel ve ekranın arkasındaki açık gri bölüm, ekranın üstünde YAMAHA logosu, Centralogic bölümünün açık gri şeridi, önde parlak siyah kol dayama.
- [ ] Selected Channel: renkli knob başlıkları (fotoğraftaki gibi MIX 1-4 pembe, 5-8 mavi, 9-12 turkuaz, 13-16 mor; EQ yeşil; GAIN, PAN, DYNAMICS, HPF gri/kırmızı), bölüm çizgileri ve yazıları.
- [ ] Kanal şeritleri: SEL ve CUE tuşları, OVER…−60 LED merdiveni, turuncu yanan ON tuşu, mavi arka ışıklı kanal adı ekranı ve altındaki renk çubuğu, metal fader başlığı, fader skalası ve numaralar.
- [ ] Meter köprüsü: MIX 1-24, MATRIX 1-8, STEREO, MONO, CUE LED sütunları (kırmızı/turuncu/sarı/yeşil), USB yuvası, DIGITAL MIXING CONSOLE CL5 yazısı.
- [ ] Knob türleri (her biri fotoğraf ve kılavuza göre): sonsuz dönen encoder'lar (kanal şeridi, Selected Channel, USER DEFINED KNOBS) sınırsız döner ve üzerinde gösterge çizgisi vardır; sınırlı potlar (MONITOR LEVEL; önde PHONES LEVEL ve TALKBACK GAIN) −135°…+135° arasında durur ve çevrelerinde skala vardır. Çentikli/tırtıklı olanlar ve düz olanlar fotoğraftaki gibi.
- [ ] Knob hızı: sürüklemede bir adım 4 px yerine 2 px; tekerlekte hızlı çevirmede birden çok adım. Shift ile ince ayar kalır.
- [ ] Dokunmatik ekran ("menü"): gerçek ekranın renkleri ve yazı tipleriyle karşılaştırılır, farklı görünen yerler düzeltilir; işleyişine dokunulmaz.
- [ ] ABOUT ve site kutusu (info, PHONES LEVEL, TALKBACK LEVEL) üst panelden kalkar.
- Test: CL5'in mevcut testleri; ekran görüntüleri fotoğraflarla yan yana karşılaştırılır.

## Adım 4: Ön/arka çevirme ve CL5 arka paneli
- [ ] Görünümü olan her sekmede (CL5, üç Rio, splitter) sağ altta, tam ekran düğmesinin yanında ön/arka çevirme düğmesi. Basınca cihazın arkası görünür; seçim sekmeye göre hatırlanır.
- [ ] CL5 arka paneli (fotoğraftaki gibi): LAMP ×3, MIDI IN/OUT, WORD CLOCK IN/OUT, GPI, DIGITAL OUT (AES/EBU), OMNI IN 1-8, OMNI OUT 1-8, Dante PRIMARY/SECONDARY, NETWORK, SLOT 1-3, fan, güç anahtarı, DC POWER INPUT, AC IN, etiket.
- [ ] CL5'in ön kenarı (kol dayamanın altı, OM s.16): PHONES jakı ve PHONES LEVEL, TALKBACK jakı ve GAIN. Arka görünümün altında ön kenar şeridi olarak çizilir.
- [ ] OMNI IN 1-8 ve OMNI OUT 1-8 açılır: kaynak veya splitter'dan OMNI IN'e kablo takılır, kablo arka panelde görünür; INPUT PATCH'te OMNI IN'e patch'lenen kanal o sesi duyar (CL5'in kendi head amp'i: GAIN, +48V). OMNI OUT'a OUTPUT PORT ile gönderilen sinyal oradaki hoparlöre gider.
- [ ] Rio'ların arka paneline takılan kablolar da arka görünümde görünür.
- Test: OMNI IN kablosu + patch → kanal sesi; patch yoksa sessiz; OMNI OUT → wedge sesi; panel testi çevirme düğmesi.

## Adım 5: Tam test ve hata avı
- [ ] Bütün testler, lint, build; e2e tam tur yeni adımlarla (D3, ikinci Rio, OMNI IN/OUT, arka panel).
- [ ] Görsel tur: her cihazın önü ve arkası, tam ekran, yakınlaştırma.
- [ ] Bulunan her hata düzeltilir ve nedeniyle birlikte listelenir.
- [ ] `docs/handoff.md` ve `packages/devices/cl5/docs/handoff.md` güncellenir.

## Riskler
- Adım 3 en büyük iş: çizim değişirken bir kontrolün tıklanma alanı kayabilir. Her bölümden sonra CL5'in testleri ve e2e çalıştırılır.
- Adım 2 ve 4 ses motorunu değiştirir: seviyeler önceki sürümle ölçülerek karşılaştırılır.
