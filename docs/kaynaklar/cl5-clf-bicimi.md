# CL5 .CLF dosya biçimi

Kaynak: Mert'in CL Editor'dan (CL [OSX, 5.8.1.27]) kaydettiği örnek dosyalar, 28 Aralık 2026. Biçim yayımlanmış değil; yalnız dosyalar karşılaştırılarak çıkarıldı, CL Editor programı incelenmedi. Kod: `packages/devices/cl5/src/model/clf.ts`, örnekler `src/model/clf-fixtures/`.

## Örnek dosyalar
Mert dosyaları birbirinin üstüne kaydetti; her dosya listedeki bir sonraki değişikliği taşıyor (bir adım kayık):

| Dosya | İçindeki değişiklik |
|---|---|
| 01-bos, 02-fader | CH1 fader -10 dB (ikisi bayt bayt aynı) |
| 03-fader2 | CH1 fader -20 dB, CH1 adı ABCD |
| 04-ad | CH1 analog gain +30 dB |
| 05-gain | CH1 +48V açık |
| 06-48v | CH1 ON kapalı |
| 07-on | CH1 EQ 2. bant +6 dB (frekans zaten 1 kHz) |
| 08-eq | CH1 pan R63 |
| 09-pan | CH2 fader -10 dB |
| 10-ch2 | CH1 MIX1 send -10 dB |
| 11-mix, 12-sahne | sahne 1 "TEST" adıyla kaydedildi (ikisi aynı) |
| Untitled 1 | başka tür (başlık 0x1040), 300 boş sahne; kullanılmıyor |

## Genel yapı
Tüm sayılar büyük endian.
- Kayıt: `tip(1) 00 00 00 boy(4) veri(boy)`.
- 0x00: tip 1, boy 0x28: `0170 05c0 <blok sayısı> 0000` ve 32 bayt program adı.
- 0x30: tip 2, blok dizini: blok başına `id(2) 0000 mutlak ofset(4)`. ALL dosyasında 33 blok.
- Blok: tip 1 (`0170 id(2) öğe sayısı(2) 0000`), tip 2 indeks (öğe başına `id(2) 0000 mutlak ofset(4)`), sonra her öğe için bir tip 3 kayıt. Tek öğeli bloklarda indeks tek giriş.
- İndekslerde mutlak ofset var: bir kaydın boyu değişirse arkasındaki bütün ofsetler değişir.

## Blok 0x10: sahneler
- 301 öğe: 1 ile 300 sahne hafızaları, 0xfffe şu anki bellek (konsolun o anki hali).
- Boş sahne: tip 3, boy 0. Kayıtlı sahne ve şu anki bellek: 44644 bayt.
- Sahne kaydı başı: `ff6c0000 14000000 "MEMAPI\0\0" 1c9a0000`, +20'de 16 bayt başlık (şu anki bellekte "Initial Data", boşlukla dolu; kaydedilen sahnede "TEST", sıfırla dolu).
- Sahne kaydedilince blok 0x12'de de 3 bayt değişti (+69 ve +129: 0 → 1, +189 sağlama gibi). Anlamı çözülmedi.

## Sağlama
Sahne kaydının +39468 ofsetindeki 4 bayt. Kayıt başından +39472'ye kadar 32 bitlik kelimelerin toplamı (taşmalar atılarak) her zaman 0xcd944d40. Yazarken öteki kelimelerin toplamı çıkarılarak hesaplanır. +39472 sonrasındaki 5172 baytta hiçbir örnek değişmedi.

## İkinci dosyalar (13 ile 18)
Bunlar da bir adım kayık: 13 = fader listesi + CH3 değişiklikleri, 14 = EQ, 15 = send ve ana faderler, 16 = ST IN 1 fader, 17 = CH1 gain -6 dB (17 ile 18 bayt bayt aynı). 17'de ayrıca +13952'de 0 → 454 değişti; ne olduğu bilinmiyor.

## Bilinen alanlar (sahne kaydı başına göre)
Giriş sırası: 0-71 CH1-72, 72-87 ST IN 1L, 1R … 8L, 8R.

| Alan | Ofset | Biçim | Görülen |
|---|---|---|---|
| ON | 2402 | giriş başına 1 bit, CH1 = ilk baytın en düşük biti, 1 = açık | CH1, CH3 |
| Pan | 2510 | int8 giriş başına, -63 = L63, +63 = R63 | CH1, CH3 |
| Fader | 2606 | uint16 giriş başına | CH1-9, ST IN 1L/1R |
| EQ gain | 7372 | int16 giriş başına, 0,1 dB; LOW, LOW MID, HIGH MID, HIGH her 396 baytta | CH1 dört bant, CH3 LOW MID |
| EQ frekans | gain - 96 | bayt giriş başına, 1/12 oktav, 72 = 1 kHz | CH1 LOW MID; varsayılanlar 36, 72, 96, 112 (125 Hz, 1k, 4k, 10k) |
| EQ Q | gain - 192 | bayt, Q tablosunda yukarıdan sıra: 23 = 0,70, 14 = 2,0 | CH1 LOW MID |
| Send | 10492 | uint16 giriş başına, fader ölçeği; MIX2 +216 | CH1 ve CH3 → MIX1, CH1 → MIX2 |
| MIX ana fader | 19138 | uint16 MIX başına | MIX1; arkasındaki 23 değer 0 dB |
| STEREO ana fader | 21170 | uint16, önce L sonra R | ikisi |
| Ad, ilk 4 harf | 29260 | 4 bayt giriş başına ("ch 1") | CH1, CH3 |
| Ad, 5-8. harf | 29644 | 4 bayt giriş başına, boşsa 0 | CH3 |
| Analog gain | 31516 | dB + 6 | CH1 (port 1), CH3 (port 3) +64'te |
| +48V | 32060 | 1 = açık | CH1, CH3 (+8) |
| ? | 3221 | gain +30 olunca 0 → 0x56 | bilinmiyor |

Fader değeri (0 = -∞): +10 dB 1023, 0 dB 823, -5 723, -10 623, -12 583, -15 523, -20 423, -25 373, -30 323, -40 223, -50 173, -60 123. -20'ye kadar dB başına 20, -40'a kadar 10, -60'a kadar 5 adım. -60 altı tahmin: -138 dB'de 1'e kadar eşit aralık.

## Dış kaynak: show-file-skills (29 Aralık)
Mert'in bulduğu github.com/michaelkeithlewis/show-file-skills (Michael Lewis, MIT lisansı, `ucuncu-taraf/show-file-skills-LICENSE.txt`). CL Editor'ı açmadan, kaydet ve yükle denemeleriyle çıkarılmış; references/FORMAT.md. Ofsetleri MEMAPI verisinin başından sayıyor: bizim kayıt ofsetimiz = onların + 20.
- Bizim bulduklarımızla çelişen yok: ON, fader, adlar, send, MIX ve STEREO fader aynı yerde.
- Sağlama kuralı: sağlama = NOT(MEMAPI verisinin 32 bit kelimelerinin toplamı). Bizim "kayıt başından toplam sabit" kuralımızla aynı sonucu veriyor.
- Fader kuralının -60 dB altı onların tablosundan alındı (bizimki tahmindi).
- Sitede onların kanıtladığı hücreler de taşınıyor: HPF açık ve frekans, insert, direct out, delay, ATT, EQ açık ve LOW/HIGH shelf, Dynamics 1 ve 2 açık ve tip, gate attack, range, hold, decay, comp out gain ve knee, 24 MIX'e send ON, PRE ve seviye, DCA ve mute grup atamaları, MIX/MATRIX/STEREO/MONO ON, fader ve adları, MIX pan, DCA fader, adı ve OFF, mute grup açık ve adları, OMNI 1-8 gain ve +48V.
- 24-kalan.CLF ile eklenenler (Mert, 29 Aralık): Dynamics 1 threshold (kayıt 4924, i16 dB x10), Dynamics 2 threshold (6424), attack (5752, u8 ms), release (6040, zaman merdiveni), ratio (6136, 16 adımlı liste sırası), HIGH bandı LPF (tip 2), giriş rengi (renk kodu = sitenin renk listesi sırası, kırmızı 6). Simge kodu FORMAT.md 3.3'teki sırayla sitenin simge listesi aynı.
- Dante giriş HA tablosu (256 port, p = port - 1): gain u8 dB+6 kayıt 31516 + (p % 8) x 32 + p div 8; +48V kayıt 32060 + (p % 8) x 4 + p div 64 baytının (p div 8) % 8 biti. DANTE 1, 3, 47, 48 ile görüldü. Tablodaki portların Dante port numarası mı, cihaz girişi mi olduğu ayrılamadı (varsayılan patch'te ikisi aynı).
- Hâlâ taşınmayanlar: patch, dynamics key in ve key filter, gate ratio, EQ tipi (TYPE I/II), sahneler, kütüphaneler, efekt ve GEQ rafları, Premium Rack, kurulum blokları. Bilinmeyen iki hücre: kayıt 3221 (gain +30 olunca 0x56) ve 13952 (gain -6 olunca 454).

## Sitede (SAVE/LOAD, `clfConsole.ts`)
- SAVE önce sitenin JSON dosyasını, sonra aynı adla .CLF indirir. .CLF, boş CL Editor dosyasının (01-bos) üstüne yazılır; yalnız şunlar taşınır: 88 girişin ON, pan, fader, adı, dört EQ bandının gain, frekans ve Q'su, MIX1 ve MIX2 send seviyeleri, 24 MIX ana fader, STEREO L/R ana fader. Sağlama yeniden hesaplanır.
- LOAD .CLF tanırsa aynı alanları sitedeki konsola uygular, gerisine dokunmaz.
- Taşınmayanlar: analog gain ve +48V (kanala değil porta bağlı, dizilişi belirsiz), MIX3 ve sonrası send (yalnız iki satır görüldü), send ON ve PRE, EQ tipi, sahneler, kütüphaneler, patch ve diğer her şey. Sahne kaydetmek indeks ofsetlerini kaydırır; yapılmadı.
- Doğrulanmadı: sitenin yazdığı .CLF'yi CL Editor'ın açtığı. Mert'in denemesi gerekiyor.
