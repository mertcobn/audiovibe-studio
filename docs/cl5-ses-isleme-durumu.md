# CL5 ses işleme araçları: hangisi sesi gerçekten değiştiriyor?

Tarih: 10 Aralık 2026 · Kod değiştirilmeden yapılan denetim (`main` 3232f0d).

**Nasıl denetlendi:** CL5'in ses motoruna giden her şey tek bir yerden hesaplanır (`src/ui/audioBridge.ts` `mixArgs`). Line check durumunda CH1, MIX1, MTRX1, STEREO, rack'ler, monitör, DCA ve mute grupları için ayarların **her birini tek tek** değiştirip motora giden bilginin değişip değişmediğine bakıldı (yaklaşık 4600 ayar). Değişmiyorsa o ayar sesi etkilemez. Ayrıca mikser motoru (`mixWorklet`) bilgisayarda 1 kHz sinüsle çalıştırılıp PHONES'tan ölçüldü: CH1, STEREO ve MIX1 EQ'su açıkça duyuluyor, kompresör ise hiçbir şey değiştirmiyor.

**İşaretler:** ✅ çalışıyor · 🟡 kısmen · ❌ görsel (ekranda var, sese etkisi yok)
**Zorluk:** Kolay (bir oturumdan az) · Orta (bir iki oturum) · Büyük (birkaç oturum) · Çok büyük

## 1. Giriş kanalları (CH 1-72, ST IN)

| Araç | Durum | Not | Zorluk |
|---|---|---|---|
| Rio / OMNI head amp GAIN | ✅ | Her dB bir dB, 0 dBFS'te kırpar | |
| Rio / OMNI head amp **HPF** | ❌ | Düğme ve frekans var, ses motorunda filtre yok | Kolay |
| **GC** (gain compensation) | ❌ | Düğme var, analog gain değişince seviyeyi sabit tutmuyor | Kolay |
| +48V | (sese etkisi beklenmez) | | |
| Ø (faz) | ✅ | | |
| DIGITAL GAIN | ✅ | | |
| HPF (kanal) | ✅ | Açma, frekans, -6/-12 dB/oct | |
| 4 bant EQ, ATT, TYPE I/II | ✅ | Bant tipleri (peak, shelf, LPF, HPF) dahil | |
| **Dynamics 1** (GATE, DUCKING, EXPANDER, COMPRESSOR…) | ❌ | Bütün tipler ve bütün düğmeler (threshold, range, attack, hold, decay, release, ratio, knee, out gain) yalnız ekranda | Büyük |
| **Dynamics 2** (COMPRESSOR, EXPANDER, COMPANDER H/S, DE-ESSER) | ❌ | Aynı şekilde; KEY IN (sidechain) ve key filtresi de yok | Büyük (yalnız kompresör: Orta) |
| GR (gain reduction) ölçerleri | ❌ | Dinamik çalışmadığı için hep boş | Dinamikle birlikte |
| **INPUT DELAY** | ❌ | Ayarlanıyor ama sesi geciktirmiyor (Mert'in 7 Ekim kararı: kapsam dışı) | Orta |
| INSERT 1/2 (yönlendirme) | ✅ | Bağlantı doğruysa ses geçer, yanlışsa kesilir; araya giren rack sesi işlemez (aşağıda §4) | |
| DIRECT OUT (açma, nokta, seviye) | ✅ | | |
| Fader, [ON], CUE | ✅ | | |
| PAN, TO ST, TO MONO, LCR ve CSR | ✅ | | |
| MIX / MATRIX send'leri (açma, seviye, PRE/POST, PRE EQ/PRE FADER, pan) | ✅ | | |
| DCA (fader ve mute), mute grupları, dimmer, mute safe | ✅ | | |
| Surround pan | ❌ | Kapsam dışı (surround ses yolu yok) | Büyük |

## 2. Çıkış kanalları (MIX 1-24, MATRIX 1-8, STEREO, MONO)

| Araç | Durum | Not | Zorluk |
|---|---|---|---|
| 4 bant EQ, ATT | ✅ | Ölçüldü: MIX1 ve STEREO EQ'su sesi değiştiriyor (aşağıdaki not) | |
| **Dynamics 1** (COMPRESSOR, EXPANDER, COMPANDER, DE-ESSER, GATE…) | ❌ | Bütün tipler yalnız ekranda | Büyük (girişlerle aynı iş) |
| **Çıkış kanalı DELAY** | ❌ | Ayarlanıyor, sesi geciktirmiyor | Orta |
| INSERT (yönlendirme) | ✅ | Araya giren rack sesi işlemez | |
| Fader (LEVEL), [ON], DCA, mute grupları | ✅ | | |
| STEREO BAL | ✅ | | |
| Stereo eşlenmiş MIX / MATRIX çiftinin **BAL**'ı | 🟡 | TO ST pan'ı çalışıyor, ama çiftin kendi çıkışında BAL uygulanmıyor | Kolay |
| MIX → STEREO / MONO, MIX / STEREO → MATRIX send'leri | ✅ | | |
| **OUTPUT PORT DELAY** | ❌ | Kapsam dışı kararı | Orta (kanal gecikmesiyle aynı iş) |
| OUTPUT PORT GAIN ve Ø | ✅ | | |

**MIX EQ notu:** Ses motorunda MIX kanallarının 4 bant EQ'su çalışıyor (dört bandı 1 kHz'e +12 dB verince MIX1 çıkışı 48 dB yükseldi). Mert'in "mix'teki EQ'lar çalışmıyor" gözlemi büyük ihtimalle mix'lere takılan **GEQ / PEQ rack'leri** ile ilgili (§4, onlar gerçekten çalışmıyor). Mix'in kendi EQ'sunu değiştirip fark duyulmuyorsa, hangi mix ve hangi ekranla denendiği bilinirse ayrıca bakılmalı.

## 3. Efekt rack'leri (EFFECT 1-8)

| Araç | Durum | Not | Zorluk |
|---|---|---|---|
| REV-X HALL/ROOM/PLATE, REVERB HALL/ROOM/STAGE/PLATE, ST REVERB | 🟡 | Çalışan: tip (hall/room/plate tonu), REV TIME, INI. DLY, MIX BAL, BYPASS, ST REVERB'de REV TYPE. Çalışmayan: HI. RATIO, LO. RATIO, LO.FREQ, DIFF., ROOM SIZE, DECAY, DENSITY, E/R DLY, E/R BAL., HPF, LPF, GATE LVL, ATTACK, HOLD | Orta |
| Diğer 46 efekt tipi | ❌ | Girişi işlenmeden çıkışa verir: EARLY REF., GATE REVERB, REVERSE GATE, MONO DELAY, STEREO DELAY, MOD.DELAY, DELAY LCR, ECHO, CHORUS, FLANGE, SYMPHONIC, PHASER, DYNA.FLANGE, DYNA.PHASER, HQ.PITCH, DUAL PITCH, TREMOLO, AUTO PAN, ROTARY, RING MOD., MOD.FILTER, DYNA.FILTER, REV+CHORUS, REV->CHORUS, REV+FLANGE, REV->FLANGE, REV+SYMPHO., REV->SYMPHO., REV->PAN, DELAY+ER., DELAY->ER., DELAY+REV, DELAY->REV, DIST->DELAY, MULTI FILTER, FREEZE, DISTORTION, AMP SIMULATE, COMP276, COMP276S, COMP260, COMP260S, EQUALIZER601, OPENDECK, M.BAND DYNA., M.BAND COMP | Çok büyük (önce delay ve chorus: Orta) |
| TEMPO, TAP, MIDI CLK | ❌ | Tempoya bağlı efekt olmadığından etkisiz | Delay ile birlikte |

## 4. GEQ rack'leri, Premium Rack, Automixer

| Araç | Durum | Not | Zorluk |
|---|---|---|---|
| **31BandGEQ** | ❌ | Bantlar, ON, LINK yalnız ekranda; ses değişmeden geçer | Orta |
| **Flex15GEQ** | ❌ | Aynı | Orta (31 bantla birlikte) |
| **8BandPEQ** | ❌ | Bantlar, HPF/LPF, notch yalnız ekranda | Kolay-Orta (kanal EQ filtreleri kullanılabilir) |
| **Premium Rack**: Portico5033, Portico5043, U76, Opt-2A, EQ-1A, Dynamic EQ, Buss Comp 369 | ❌ | Hepsi sesi değiştirmeden geçirir, BYPASS da etkisiz | Büyük (her model ayrı bir taklit) |
| **Automixer** (8ch / 16ch) | ❌ | Mod (man/auto/mute), weight, override, preset ve grup MUTE sesi etkilemez | Orta-Büyük |

## 5. Monitör, osilatör, talkback, diğer

| Araç | Durum | Not | Zorluk |
|---|---|---|---|
| MONITOR kaynak, DEFINE, MONITOR FADER, MONO, OUTPUT | ✅ | | |
| MONITOR DIMMER, TALKBACK DIMMER | ✅ | Kılavuzdaki gibi yalnız MONITOR OUT'ta (PHONES'ta değil) | |
| **MONITOR DELAY** | ❌ | Sesi geciktirmiyor | Orta (diğer gecikmelerle birlikte) |
| CUE (modlar, PFL/AFL, trim, CUE OUT seviyesi) | ✅ | CUE seviyesi kılavuzdaki gibi CUE OUT portunda | |
| PHONES LEVEL, MONITOR LEVEL, TALKBACK LEVEL | ✅ | | |
| OSCILLATOR (sinüs, pink, burst, HPF/LPF, seviye, ASSIGN) | ✅ | | |
| TALKBACK (bilgisayar mikrofonu, ASSIGN) | ✅ | | |
| RTA | ✅ | | |
| RECORDER (USB, Nuendo Live) | ❌ | Kayıt ve çalma yok (karar 22) | Büyük |

## Kısa özet: sese etkisi olmayanlar

1. Bütün dinamikler: giriş Dynamics 1 ve 2, çıkış kanalı Dynamics 1 (gate, ducker, expander, kompresör, compander, de-esser, key-in).
2. Bütün gecikmeler: input delay, çıkış kanalı delay, output port delay, monitor delay.
3. GEQ'ler (31 bant ve Flex15) ve 8 bant PEQ rack'leri.
4. Premium Rack'in yedi modeli.
5. Reverb dışındaki 46 efekt tipi; reverb'lerde de REV TIME, INI. DLY ve MIX BAL dışındaki düğmeler.
6. Automixer.
7. Head amp HPF'si ve GC.
8. Stereo MIX/MATRIX çiftlerinin çıkış BAL'ı (kısmen).
9. Surround pan ve recorder (kapsam dışı kararları).

## Önerilen sıra (Mert'in onayıyla)

1. Kompresör ve gate (giriş ve çıkış kanalları, GR ölçerleriyle): en çok kullanılan, en çok fark edilen.
2. GEQ (31 bant, Flex15) ve 8 bant PEQ: mix'lere takılan EQ'lar, kanal EQ'sunun filtreleri yeniden kullanılır.
3. Head amp HPF, GC, MIX/MATRIX BAL: küçük ve hızlı.
4. Gecikmeler (kapsam dışı kararı geri alınırsa).
5. Reverb'lerin kalan düğmeleri, sonra delay ve chorus gibi en çok kullanılan efektler.
6. Premium Rack ve Automixer.

Not: `packages/devices/cl5/CLAUDE.md` temel ilke 1'e göre "işlemciler (dinamikler, reverb dışındaki efektler, Premium Rack, GEQ/PEQ)" bugüne kadar bilerek ses işlemiyordu. Bunlardan birini çalıştırmak bu ilkeyi değiştirir; her biri için Mert'in kararı gerekir.
