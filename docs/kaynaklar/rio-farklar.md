# Rio3224-D2 ve Rio3224-D3: menüler ve kılavuz farkları

28 Aralık 2026 denetimi (İŞ 2). Kaynak: Rio3224-D2 Owner's Manual (**OM**, s.12-24), Rio3224-D3 Reference Manual (**RM**, s.13-37). Rio3224-D'nin menüsü yok.
Durum: **çalışıyor** / **kısmen** / **çalışmıyor**; "tahmin" = kılavuzda yazmıyor, kodda `TODO(verify)`.

## Rio3224-D2

| Menü / işlem | Kılavuz | Durum | Not |
|---|---|---|---|
| METER | OM s.14 | çalışıyor | port seçimi, uzun basışla 8'li atlama, düğme seçili girişin gain'i, basınca peak siler |
| GAIN | OM s.15 | çalışıyor | −6…+66 dB, 1 dB. Mikserin ağındayken HA READ ONLY: değer yalnız mikserden değişir (OM s.20) |
| +48V ON, HPF ON, GC ON | OM s.15-17 | çalışıyor | çevirince yanıp söner, basınca kesinleşir; imleç ya da menü değişince vazgeçilir |
| HPF F | OM s.16 | çalışıyor | 20-600 Hz; 60 basamaklık 1/12 oktav dizisi tahmin |
| Durum ayrıntısı (sürüm, mesaj) | OM s.17 | çalışıyor | |
| SETUP | OM s.18-19 | çalışıyor | IP ADDRESS / SUBNET / GW STATIC IP'de düzenlenemiyordu, **düzeltildi**; dört sayının tek tek girilmesi tahmin (D3 gibi) |
| INFORMATION | OM s.21 | çalışıyor | SYSTEM, DANTE, LOG, REPORT |
| Parlaklık (◄+► 1,5 sn + düğme) | OM s.24 | çalışıyor | |
| Panel kilidi (üçü 3 sn) | OM s.24 | çalışıyor | fareyle yapılamıyordu, **Shift + tık eklendi** |
| Güç + tuş (fabrika, HA, Dante) | OM s.24 | çalışıyor | fareyle yapılamıyordu, **Shift + tık eklendi** |
| START UP MODE REFRESH susturma ve MUTE simgesi | OM s.18, s.20 | çalışıyor | yoktu, **eklendi**: mikser ayarları gönderene kadar MUTE; simgenin çizimi tahmin |
| Sayfa yenilenince ayarlar | | çalışıyor | gerçek tarayıcı turu `apps/web/e2e/rio.mjs` |

## Rio3224-D3

| Menü / işlem | Kılavuz | Durum | Not |
|---|---|---|---|
| HOME, simgelerin anlamı | RM s.15 | çalışıyor | |
| PHONES (L/R kaynak, MONO, son iki Dante kanalı) | RM s.16, s.27-28 | çalışıyor | **düzeltildi (28 Aralık akşam)**: alt çubuktaki dinleme listesinde "<Rio adı> PHONES" seçilince duyulur. IN kaynağı Rio girişindeki ses (head amp ve HPF sonrası), OUT ve AES kaynağı mikserden gelen jak (Rio çıkış katından sonra). MONO: L kaynağı iki kulakta. Düğmenin seviye eğrisi tahmin (0 kapalı, 10 = 0 dB, adım başına 4 dB). Mikser ağında değilken REFRESH with MUTE'ta sessiz |
| METER IN / OUT / AES, düzenleme ekranı | RM s.16-17, s.26-27 | çalışıyor | giriş GAIN/48V/HPF/HPF F/GC, çıkış GAIN/PHS/DLY/DELAY |
| Çıkış GAIN ve PHS sese | RM s.27 | çalışıyor | yalnız ekranda kalıyordu, **düzeltildi**: Rio OUT'a takılı hoparlör/IEM duyar |
| Çıkış DLY (gecikme) sese | RM s.27 | çalışıyor | **düzeltildi (28 Aralık akşam)**: Rio çıkış katında (engine `rioOut.ts`), mikserden bağımsız; CL5, DM7 ve PM7 aynı kattan geçer. Mikserin kendi port gecikmesi (CL5 OUTPUT PORT) ayrıca uygulanır. Aralık ve adım (0-1000 ms, 1 ms) tahmin |
| MENU TOP: SETUP, CONTROL, SYSTEM, DANTE | RM s.19-22 | çalışıyor | IMPEDANCE 600Ω seçilince OUT 1-16 +0,96 dB (1 Ocak 2027) |
| FUNCTION LIST | RM s.18 | çalışıyor | |
| Contrast/Brightness (MENU/HOME basılı) | RM s.23 | çalışıyor | |
| Panel kilidi, zorla fabrika ayarı | RM s.24, s.30 | çalışıyor | fareyle Shift + tık |
| REFRESH with MUTE | RM s.29 | çalışıyor | sayfa açılınca susturulmuş değildi ve SYNC turuncu yanmıyordu, **düzeltildi**; "SYNCHRONIZING WITH CONSOLE OR CONTROLLER" yazısı **eklendi (28 Aralık akşam)**: susturulmuşken ana ekranda en çok 45 sn (RM s.36), sonra MUTE simgeli ana ekran. Yerleşim ve konsol yokken ne zaman kalktığı tahmin |
| Hata mesajları (RM s.36-37) | | kısmen | simüle cihazda hata durumu yok (iki güç, Dante bağlı sayılır) |

## Rio ile mikser arasında (ikisi de)

| Ayar | CL5 | DM7, PM7 |
|---|---|---|
| GAIN, +48V | iki yönlü | iki yönlü |
| GC | iki yönlü | **paylaşılmıyordu, düzeltildi**: iki yönlü |
| HPF açık/kapalı ve frekansı | iki yönlü, seste | Rio'nun kendi ayarı (iki kılavuz da Rio HPF'ini mikserden yönetmez); **seste yoktu, düzeltildi** |

Rio çıkış katı (28 Aralık akşam): D3'ün çıkış GAIN, PHS ve DLY'si mikserin içinden Rio'nun kendi katına taşındı. Site sesleri, yüklenen sesler ve DAW aynı Rio girişinden miksere girdiği için üçü de bu kattan geçer. D2 ve Rio3224-D'nin ayarı olmadığı için sesleri değişmez. X32 Rio kullanmaz. Aynı anda en çok 16 dinlenen Rio OUT jakı katta; fazlası ayarsız çalar.

IMPEDANCE (1 Ocak 2027, `rioSync.ts`): 600Ω'da analog OUT 1-16 +0,96 dB çalar, AES etkilenmez. Kılavuz yalnız "çıkış yükünün empedansını belirler" der (RM s.20); miktar, 75 Ω kaynak empedansından (RM s.41) hesaplanan telafi, tahmin `TODO(verify)`.

## Rio3224-D2 ön ve arka panel (OM s.9-11, simgeler s.20; 28 Aralık akşam)
| Öğe | Kılavuz | Durum |
|---|---|---|
| Ön panel: INPUT 1-32 ve +48V / SIG / PEAK, ekran, ◀ ▶, düğme, güç lambası ve anahtarı, A/B, +48V MASTER, AES/EBU OUT 1/2-7/8, OUTPUT +4dBu 1-16 | OM s.9-10 | hepsi var; yerleri Yamaha fotoğrafından (kılavuz resmi çizgi çizimi) |
| Arka panel: PRIMARY / SECONDARY, LINK/ACT, 1G, DIP anahtarları, AC IN A ve B, iki fan | OM s.11 | hepsi var |
| HA READ ONLY simgesi | OM s.20 simge listesi | sitede "HA" yazıyordu, kılavuzda "RO": **düzeltildi** |
| MUTE simgesi | OM s.20 simge listesi | hoparlör ve çarpı: sitedeki çizim kılavuzla aynı, tahmin değil artık |
| DAISY CHAIN simgesi | OM s.20 | yaklaşık çizim (kılavuzda iki kutu ve bağlantı) |
| HPF frekans basamakları (60), IP girişi yöntemi | yazmıyor | tahmin |

## RPio622 (OM s.7-9, mesajlar s.17; PM7 OM s.117-120; 28 Aralık akşam)
| Öğe | Kılavuz | Durum |
|---|---|---|
| Menü: Unit ID, Fan Spd, Brightns, Contrast, FaultOut (Red, Y&R), F/W Ver., Initialz; [MENU], ▲ ▼, [ENTER] | OM s.8-9 | kılavuzla aynı |
| Renk lambası: kırmızı yanıp söner, sarı, yeşil | OM s.8 | aynı (sitede kritik hata yok) |
| +48V MASTER kapalıyken kanal +48V lambası yanıp söner | OM s.9 | aynı |
| Tek güç ünitesi açıkken M1[ERR P01] POWER A OFF, sarı | OM s.9, s.17 | aynı. Birden çok mesajda ▼ basınca ekran boşalıyordu: **düzeltildi** |
| PM7 I/O RACK kart ayarları: RY16-ML-SILK +48V, A.GAIN, GC, PHASE, SILK, HPF, M/S; RY16-DA DELAY, PHASE, GAIN; RY16-AE SRC, PHASE, M/S, örnekleme hızı | PM7 OM s.117-120 | hepsi var ve sese yansıyor (test eklendi: RPio girişinin fazı, çıkışının fazı ve gain'i). SRC aynı örnekleme hızında sesi değiştirmez, yalnız lamba. Aralıklar (gain −96 ile +24, HPF 20 ile 2000 Hz, gecikme 0 ile 1000 ms) kılavuzda yazmıyor: tahmin |
