# CL5 ses işleme araçları: hangisi sesi gerçekten değiştiriyor?

İlk denetim: 10 Aralık 2026 (`main` 3232f0d). **Güncel durum: 10 Aralık 2026 akşamı, bütün işlemciler yapıldıktan sonra (`main` c4fc3c9).**

**İşaretler:** ✅ çalışıyor · 🟡 çalışıyor, küçük bir eksiği var · ⛔ kapsam dışı (Mert'in kararı)

Her satır birim testleriyle (`packages/devices/cl5/src/**/*.test.ts`) ve tarayıcıda gerçek sesle (`scripts/e2e/processors.mjs`, `reverb.mjs`, `rack.mjs`) denendi. Kılavuzda eğrisi verilmeyen yerler kodda `TODO(verify)` ile işaretli.

## 1. Giriş kanalları (CH 1-72, ST IN)

| Araç | Durum | Not |
|---|---|---|
| Rio / OMNI head amp GAIN, Ø, DIGITAL GAIN | ✅ | |
| Head amp **HPF** | ✅ | Rio worklet'inde, yalnız açık girişlerde hesap yapar |
| **GC** (gain compensation) | ✅ | Analog gain değişince Dante'ye giden seviye sabit kalır |
| HPF (kanal), 4 bant EQ, ATT, TYPE I/II | ✅ | |
| **Dynamics 1 ve 2**: GATE, DUCKING, EXPANDER, COMPRESSOR, COMPANDER H/S, DE-ESSER | ✅ | Bütün düğmeler, KEY IN ve key filtresi; GR ölçerleri, SELECTED CHANNEL VIEW ve OVERVIEW'daki canlı göstergeler |
| **INPUT DELAY** | ✅ | PRE FADER ölçümü gecikmeden önce (RM s.119) |
| INSERT 1/2, DIRECT OUT, fader, ON, CUE, pan, send'ler, DCA, mute grupları | ✅ | Araya giren rack artık sesi işler (§4) |
| Surround pan | ⛔ | Surround ses yolu yok |

## 2. Çıkış kanalları (MIX, MATRIX, STEREO, MONO)

| Araç | Durum | Not |
|---|---|---|
| 4 bant EQ, ATT, Dynamics 1 | ✅ | |
| Stereo MIX/MATRIX çiftinin **BAL**'ı | ✅ | |
| **OUTPUT PORT DELAY** | ✅ | CL5'te çıkış kanalının kendi gecikmesi yok, yalnız port gecikmesi var (RM s.56) |
| OUTPUT PORT GAIN, Ø, INSERT, fader, ON, DCA | ✅ | |

## 3. Efekt rack'leri (EFFECT 1-8)

| Araç | Durum | Not |
|---|---|---|
| REV-X, REVERB HALL/ROOM/STAGE/PLATE, ST REVERB | ✅ | Bütün düğmeler çalışıyor; REV-X **DECAY** geç yankının yükselişini (zarfını) değiştirir (11 Aralık 2026) |
| Diğer 46 tip (delay'ler, ECHO, CHORUS, FLANGE, PHASER, pitch'ler, TREMOLO, AUTO PAN, ROTARY, RING MOD., filtreler, ER/gate reverb'ler, kombinasyonlar, DISTORTION, AMP SIMULATE, COMP276/260, EQUALIZER601, OPENDECK, M.BAND, FREEZE) | ✅ | Her düğme adının söylediğini yapar; tip değişince boşluksuz geçiş; 2 IN tipler L ve R'yi ayrı duyar; FREEZE REC/PLAY ile kaydedip çalar |
| Her tipin her düğmesi | ✅ | `fxKnobs.test.ts` hepsini tek tek dener (31 Aralık 2026). Yeni duyulanlar: birleşik delay'lerde HPF/LPF, pitch'lerde MODE, OPENDECK deck türleri, M.BAND DYNA. PRESENCE, Buss Comp 369 STEREO LINK, REVERB STAGE, on ayrı AMP TYPE. REVERSE GATE gerçekten ters. Tınılar kendi hesabımız, TODO(verify) |
| TEMPO, NOTE, SYNC | ✅ | Gecikme ve hız değerlerine yansır |
| MIDI CLK, MIDI tetikleri | ⛔ | Sitede MIDI kaynağı yok |
| M.BAND ve COMP efektlerinin pencere içi GR göstergeleri | ✅ | Ses işleniyor, pencere içindeki GR çubukları gerçek kısmayı gösterir (11 Aralık 2026) |

## 4. GEQ rack'leri, Premium Rack, Automixer

| Araç | Durum | Not |
|---|---|---|
| 31BandGEQ, Flex15GEQ, 8BandPEQ | ✅ | Insert ya da patch ile |
| **Premium Rack**: Portico5033, Portico5043, U76, Opt-2A, EQ-1A, Dynamic EQ, Buss Comp 369 | ✅ | Hepsi sesi işler, BYPASS geçirir, VU/GR/LED göstergeleri hareket eder; STEREO'da iki yan bağlı (LINK), Dynamic EQ SIDECHAIN CUE ve canlı eğri var (11 Aralık 2026). Trafo/lamba rengi yok |
| **Automixer** (8ch / 16ch) | ✅ | Dugan kazanç paylaşımı: tek konuşan 0 dB, iki eşit konuşan -3 dB; man/auto/mute, grup a/b/c, weight, OVERRIDE, PRESET, master MUTE (0,5 sn); gain/input/output göstergeleri ve level ışığı |

## 5. Monitör ve diğerleri

| Araç | Durum | Not |
|---|---|---|
| MONITOR, DIMMER, CUE, PHONES, OSCILLATOR, TALKBACK, RTA | ✅ | |
| **MONITOR DELAY** | ✅ | MONITOR OUT'u geciktirir, cue açıkken AUTO BYPASS (RM s.105) |
| RECORDER | ⛔ | Karar 22 |

## Performans (bulut makinesi, 10 sn ses için mikserin harcadığı süre)

| Durum | Önce | Sonra |
|---|---|---|
| Line check (fabrika) | 306 ms | 301-306 ms (değişmedi) |
| 26 kanal MIX 1-8'e | 485 ms | 469-481 ms |
| Bütün dinamikler açık (52 + 8) | (çalışmıyordu) | 793-810 ms |
| 8 GEQ insert + 8 PEQ | (çalışmıyordu) | 799-804 ms |
| 8 efekt rack'i beslenmiş, karışık tipler | (çalışmıyordu) | 1050-1074 ms |
| 8 Premium rack (16 birim) insert | (çalışmıyordu) | 1173-1224 ms |
| 16ch Automixer insert | (çalışmıyordu) | 572-605 ms |

Kapalı, BYPASS'taki ya da girişi sessiz bir işlemci hiç hesap yapmaz: fabrika durumunun maliyeti değişmedi. Ayrıntılar: `docs/perf/2026-12-10-islemciler.txt`.
