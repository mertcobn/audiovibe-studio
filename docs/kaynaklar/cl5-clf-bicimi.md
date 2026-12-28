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

## Bilinen alanlar (sahne kaydı başına göre)
| Alan | Ofset | Biçim | Durum |
|---|---|---|---|
| ON | 2402 | kanal başına 1 bit, CH1 = ilk baytın en düşük biti, 1 = açık; 12 bayt | CH1 doğrulandı |
| Pan | 2510 | int8, +63 = R63 | CH1 |
| Fader | 2606 | uint16 kanal başına, CH2 +2 | CH1, CH2 |
| EQ 2. bant gain | 7768 | int16, 0,1 dB | CH1 |
| MIX1 send | 10492 | uint16, fader ölçeği | CH1 |
| Kanal adı | 29260 | kanal başına 4 ASCII bayt ("ch 1", "ch 2" …) | CH1 ile CH15 görüldü; 5. harf ve sonrası bilinmiyor |
| Analog gain | 31516 | dB + 6 (36 = +30 dB) | CH1 |
| +48V | 32060 | 1 = açık | CH1 |
| ? | 3221 | gain değişince 0 → 0x56 oldu | bilinmiyor |

Fader değeri: 0 = -∞, -10 dB = 623, -20 dB = 423 (dB başına 20 adım). 823 = 0 dB, 1023 = +10 dB tahmin. Alt bölgenin eğrisi bilinmiyor.

## İkinci dosya listesi (istendi)
13-faderler (fader eğrisi), 14-ch3 (kanal dizilişi, 8 harfli ad), 15-eq (öteki bantlar, frekans, Q), 16-mix (send dizilişi, MIX ve STEREO ana fader), 17-stin (ST IN), 18-gain (gain alt sınırı).
