# Kaynaklar: kılavuzlar ve fark listeleri

Bir mikseri orijinal kılavuzuyla karşılaştırırken buradan başla: hangi PDF ne, neye bakılır, bilinen farklar nerede.

**PDF'ler bu depoda yok.** Kılavuzlar Yamaha'nın ve Behringer'ın telifli yayınları, depo da herkese açık (28 Aralık 2026'da bakıldı). PDF'i ya da kılavuzdan alınmış resmi hiçbir dala koyma. Dosyalar Mert'in audiovibe proje dosyalarında; aşağıdaki "Yer" sütunu oradaki klasördür. Proje dosyalarını göremeyen sohbete Mert PDF’leri kendisi yükler; eksik olanı ondan iste.

## Fark listeleri (depoda)

| Etiket | Liste | Kod |
|---|---|---|
| **CL5** | [cl5-farklar.md](cl5-farklar.md) | `packages/devices/cl5` |
| **DM7** | [dm7-farklar.md](dm7-farklar.md) | `packages/devices/dm7` |
| **PM7** | [pm7-farklar.md](pm7-farklar.md) | `packages/devices/pm7` |
| **X32** | [x32-farklar.md](x32-farklar.md) | `packages/devices/x32` |
| **Rio3224-D2, -D3** | [rio-farklar.md](rio-farklar.md) | `packages/devices/rio3224d2`, `rio3224d3` |

- Listeler yazıldıkları günü anlatır. Bir maddeye başlamadan önce kodda hâlâ geçerli mi bak; cihazın `CLAUDE.md` dosyası daha yenidir.
- Bir farkı kapatınca ya da yeni fark bulunca buradaki listeyi güncelle. Proje dosyalarındaki eski kopyalar artık güncellenmez.

## CL5

| Dosya | Yer | Ne | Sürüm | Sayfa |
|---|---|---|---|---|
| `cl5_3_1_en_rm_d1.pdf` (**RM**) | `CL5_Web-arsiv/docs/manuals/` | CL5/CL3/CL1 Reference Manual: ekranlar ve işlevler, asıl kaynak | V3.1, D1, 04/2015 | 302 |
| `cl5_en_om_e0.pdf` (**OM**) | aynı | CL Owner's Manual: üst ve arka panel, bağlantılar | E0, 01/2015 | 67 |

- **RM:** Function Tree 4 · SELECTED CHANNEL 6 · Centralogic 12 · patch 16-25 · giriş kanalları 26-48 · çıkış kanalları 49-57 · EQ ve dynamics 58-64 · CH JOB (DCA, mute, Recall Safe, link, copy) 65-85 · scene 86-101 · MONITOR ve CUE 102-113 · talkback, oscillator 114-118 · METER 119 · rack, GEQ, efekt, Premium Rack 124-153 · I/O cihazları ve head amp 154-164 · MIDI 165 · recorder 173 · SETUP 186-242 · uyarı mesajları 250
- **OM:** üst panel 10-15 · arka panel 16-17 · dokunmatik ekran 18-27 · temel kullanım 28-30 · bağlantılar 31-34 · kurulum 35-39 · Quick Guide 40-45

## DM7

| Dosya | Yer | Ne | Sürüm | Sayfa |
|---|---|---|---|---|
| `kilavuz.pdf` | `ekipman/yamaha-dm7-control/` | DM7 Control Owner's Manual: panel, menü, bağlantı | | |
| `kilavuz-referans.pdf` (**RM**) | `ekipman/yamaha-dm7/` | DM7 series Reference Manual: ekranlar ve işlevler, asıl kaynak | E0, 09/2026 | 467 |
| `kilavuz.pdf` (**OM**) | aynı | DM7, DM7 Compact Owner's Manual: paneller, kurulum | A0, 03/2023 | 24 |
| `veri-sayfasi.pdf` | aynı | DM7 Data Sheet: sayılar, ölçüler | 09/2023 | 12 |

- **RM:** üst panel 34 · arka 37 · ön 41 · ekran düzeni 48-61 (SELECTED CHANNEL 53, OVERVIEW 59) · EQ 62 · DYNAMICS 66 · AUTOMIXER 69 · SCENE 73-92 · SETUP ekranları 93-158 (BUS SETUP 116, MIDI/GPI 123) · PATCH 159 · I/O DEVICE ve Dante 169-200 · RECORDER 201 · CH JOB 214 · MONITOR 225-244 · RACK 245 · CH PARAMETER 254 · SURROUND 272 · UTILITY 285-311 · ses işlemleri 312 ve sonrası
- **OM:** üst panel 10 · arka 12 · ön 14 · dokunmatik ekran 15 · PY kartı 16 · teknik bilgiler 19

## PM7 (CSD-R7) ve RPio622

| Dosya | Yer | Ne | Sürüm | Sayfa |
|---|---|---|---|---|
| `50923541.pdf` (**OM**) | proje dosyalarının kökü | RIVAGE PM series Operation Manual (Part 1 ve 2): asıl kaynak | E0, 01/2018 | 417 |
| Çevrimiçi kılavuz (**OM26**) | `https://manual.yamaha.com/pa/mixers/RIVAGE_PM_series/en-US/index.html`, PDF'i `https://download.yamaha.com/files/tcm:39-1159867` | En yeni kılavuz, PM10, PM7, PM5, PM3 birlikte ve sonraki yazılımla. Metin ve resimler yalnız tarayıcıyla açılır (`#page=N`) | 11/2026 | 1079 |
| `rivage-pm-data-list.pdf` (**DL**) | `mikser-kaynaklari/pm7/` | RIVAGE PM Data List: MIDI CC listesi s.43-44, CSV s.57-59, değer aralıkları s.63-66 | | 68 |
| `rivage-pm7-block-diagram-mert.pdf` | `mikser-kaynaklari/pm7/` | PM7'nin kendi blok şeması: CH 120, MIX 60, MATRIX 24 | | 11 |
| `RIVAGE_PM_Series_OM_En_L1.pdf` | `pm7/` | **Tam kılavuz değil:** adına rağmen tek sayfa, yalnız CSD-R7'nin parça ve jak listesi | sayfa çıktısı, 25 Aralık 2026 | 1 |
| `YAM-PM7_systemSetupGuide.pdf` | `pm7/` | RIVAGE PM7 System Setup Guide: paneller, UNIT ID, ilk kurulum | A0, 01/2018 | 58 |
| `RIVAGE_PM_BlockDiagram_E0.pdf` | `pm7/` | Bütün PM serisinin sinyal şeması. CH 144 / MIX 72 / MATRIX 36 sonraki yazılımın sayıları, CSD-R7'ninki 120 / 60 / 24 | E0, © 2020 | 13 |
| `CSD_R7_data_sheet.pdf` | `pm7/` | CSD-R7 Data Sheet: sayılar, jaklar | 03/2020 | 15 |
| `rivage_drawing_CSD-R7.pdf` | `pm7/` | Ölçülü çizim | 04/2019 | 1 |
| `rivage_pm10_pm7_brochure.pdf` | `pm7/` | Tanıtım broşürü | 01/2018 | 9 |
| `rpio622_en_om_a0.pdf` | `RPio622/` | RPio622 Owner's Manual | A0, 08/2015 | 25 |

- **OM** (resimlerin çoğu PM10'un; PM7 farkları 8): I/O rack ve kartlar 11-13 · sinyal akışı 16-18 · giriş 25-28 · çıkış 29-33 · monitor/cue 36 · plug-in listesi 41-43 · Function Tree 62 · üst panel 63-71 · arka panel 73 · bay ve layer 77-82 · SELECTED CHANNEL VIEW 99 · OVERVIEW 105 · SETUP 108-141 · PATCH 156-161 · MONITOR 162-189 · METER 190 · CH PARAMETER 193-217 · DCA, mute, CH JOB 230-244 · GEQ, PEQ, Automixer 246-260 · plug-in'ler 261-297 · RECORDER 298 · SCENE 312-339 · SAVE/LOAD 344 · USER SETUP 354-372
- **Setup Guide:** üst panel 14 · ön 26 · arka 27 · dokunmatik ekran 33 · UNIT ID 36 · patch 40-41 · teknik bilgiler 48 · ölçüler 53
- **RPio622:** ön 8 · arka 10 · kartlar 13-15 · mesajlar 17 · teknik bilgiler 18 · ölçüler 20. Açık kalanlar: `packages/devices/rpio622/CLAUDE.md`

## X32

| Dosya | Yer | Ne | Sürüm | Sayfa |
|---|---|---|---|---|
| `8849399545886.pdf` | `Behringer x32/` | X32 "Preliminary User Manual": asıl kaynak | firmware 2.x/3.x dönemi, PDF 05/2016 | 75 |
| `QSG_BE_0603-ACE_X32_WW.pdf` | `Behringer x32/` | X32 Quick Start Guide, çok dilli; İngilizce başlangıç bölümü PDF sayfası 7’den | PDF 08/2023 | 45 |

- **Kılavuz:** genel 5 · paneller 13-18 (arka 17) · bağlantı şemaları 19 · efektler 21-27 · konulara göre rehber 28-36 · **ekran menüleri 43-67** (home 46, meters 50, routing 51, setup 55, libraries 58, effects 59, mute group 59, utility 60, monitor/talkback 60, USB 62, assign 63, scenes 65) · teknik bilgiler 68 · blok şema 70 · MIDI 71
- Firmware 4.x yenilikleri (user in/out, bazı sekmeler) bu kılavuzda yok; fark listesinde ayrıca yazıyor.

## PDF nasıl okunur

Sayfa numaraları basılı sayfadır; CL5, DM7 RM, PM OM ve X32 kılavuzunda PDF sayfasıyla aynıdır. PDF'i bütün okuma: yukarıdan sayfayı bul, yalnız onu aç (`pdftotext -layout -f N -l M dosya.pdf -`), resim gerekiyorsa yalnız o sayfayı resme çevir.
