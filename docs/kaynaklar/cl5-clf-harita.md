# CL5 .CLF tam harita (çalışma)

29 Aralık 2026. Şu anki bellek kaydının (blok 0x10, öğe 0xfffe, 44644 bayt) ilk 39472 baytı sabit yerleşimli: her ayar, kanal sırasıyla dizilmiş bir liste (96 giriş, 24 MIX, 8 MATRIX, 3 STEREO/MONO, 16 DCA …). Liste başları boş dosyadaki (01-bos) varsayılan değerlerden otomatik çıkarıldı. "kesin" = örnek dosyalarla görüldü; "tahmin" = varsayılan değer kılavuzdaki varsayılanla tutuyor; boş = henüz bilinmiyor.

Kayıttaki 39472 sonrası (5172 bayt) adlı etiketlerle yazılmış ayrı bir bölüm: "MMSXLIT", "COL0PremiumRack", "COL0Slot", "COL0Plugin", "PluginName", "LibraryName", "Bypass", "COL0Parameter", "Value". Premium Rack verisi; etiketli olduğu için ayrıca çözülebilir.

Kaydın dışındaki 32 blok (patch, kütüphaneler 0x80 … 0x8c, kurulum, Dante, kullanıcılar) henüz haritalanmadı.

Toplam: ana bölümde 777 parça, bunların 234'ü 8 ve daha uzun dizi. 19'u adlandırıldı.

| Ofset | Uzunluk | Varsayılan | Ad | Durum |
|---|---|---|---|---|
| 96 | 12 x 1 bayt | 20 |  |  |
| 133 | 12 x 1 bayt | ff |  |  |
| 944 | 247 x 1 bayt | ff |  |  |
| 1199 | 8 x 1 bayt | 01 |  |  |
| 1286 | 8 x 2 bayt | fc3f |  |  |
| 1308 | 24 x 1 bayt | 01 |  |  |
| 1336 | 8 x 1 bayt | 01 |  |  |
| 1361 | 32 x 1 bayt | 25 |  |  |
| 1429 | 32 x 1 bayt | 1c |  |  |
| 1489 | 96 x 1 bayt | 32 |  |  |
| 2198 | 96 x 2 bayt | 0337 | Direct out seviyesi 0 dB | tahmin |
| 2402 | 12 x 1 bayt | ff | Giriş ON bitleri (96 bit) | kesin |
| 2486 | 16 x 1 bayt | 03 |  |  |
| 2510 | | | Giriş pan | kesin |
| 2606 | | | Giriş fader | kesin |
| 3856 | 96 x 1 bayt | 01 |  |  |
| 4060 | 96 x 1 bayt | 1c | HPF frekansı (28 = 80 Hz) | tahmin |
| 4156 | 96 x 1 bayt | 17 |  |  |
| 4348 | 96 x 1 bayt | c8 |  |  |
| 4444 | 96 x 1 bayt | 3c |  |  |
| 4540 | 96 x 1 bayt | 2c |  |  |
| 4924 | 96 x 2 bayt | fefc | Dynamics 1 gate threshold -26.0 dB | tahmin |
| 5236 | 96 x 1 bayt | 02 |  |  |
| 5356 | 96 x 1 bayt | 01 |  |  |
| 5560 | 96 x 1 bayt | 54 |  |  |
| 5656 | 96 x 1 bayt | 10 |  |  |
| 5752 | 96 x 1 bayt | 1e |  |  |
| 6040 | 96 x 1 bayt | 25 |  |  |
| 6136 | 96 x 1 bayt | 06 |  |  |
| 6328 | 96 x 1 bayt | 02 |  |  |
| 6424 | 96 x 2 bayt | ffb0 | Dynamics 2 comp threshold -8.0 dB | tahmin |
| 6724 | 96 x 1 bayt | 1c |  |  |
| 6820 | 96 x 1 bayt | 01 |  |  |
| 6940 | 12 x 1 bayt | ff |  |  |
| 6952 | 192 x 1 bayt | 01 |  |  |
| 7180 | 96 x 1 bayt | 17 | EQ LOW Q | kesin |
| 7276 | 96 x 1 bayt | 24 | EQ LOW frekans | kesin |
| 7372 | | | EQ LOW gain | kesin |
| 7576 | 96 x 1 bayt | 17 | EQ LOW MID Q | kesin |
| 7672 | 96 x 1 bayt | 48 | EQ LOW MID frekans | kesin |
| 7768 | | | EQ LOW MID gain | kesin |
| 7972 | 96 x 1 bayt | 17 | EQ HIGH MID Q | kesin |
| 8068 | 96 x 1 bayt | 60 | EQ HIGH MID frekans | kesin |
| 8164 | | | EQ HIGH MID gain | kesin |
| 8368 | 96 x 1 bayt | 17 | EQ HIGH Q | kesin |
| 8464 | 96 x 1 bayt | 70 | EQ HIGH frekans | kesin |
| 8560 | | | EQ HIGH gain | kesin |
| 8752 | 96 x 1 bayt | 06 |  |  |
| 9148 | 192 x 1 bayt | 64 |  |  |
| 9532 | 192 x 1 bayt | 3f |  |  |
| 10216 | 12 x 1 bayt | ff |  |  |
| 10240 | 96 x 2 bayt | 0337 |  |  |
| 10468 | 24 x 1 bayt | ff | MIX1 send ON bitleri + ? (her MIX +216) | tahmin |
| 10492 | | | MIX1 send seviyeleri (her MIX +216) | kesin |
| 10684 | 24 x 1 bayt | ff |  |  |
| 10900 | 24 x 1 bayt | ff |  |  |
| 11116 | 24 x 1 bayt | ff |  |  |
| 11332 | 24 x 1 bayt | ff |  |  |
| 11548 | 24 x 1 bayt | ff |  |  |
| 11764 | 24 x 1 bayt | ff |  |  |
| 11980 | 24 x 1 bayt | ff |  |  |
| 12196 | 24 x 1 bayt | ff |  |  |
| 12412 | 24 x 1 bayt | ff |  |  |
| 12628 | 24 x 1 bayt | ff |  |  |
| 12844 | 24 x 1 bayt | ff |  |  |
| 13060 | 24 x 1 bayt | ff |  |  |
| 13276 | 24 x 1 bayt | ff |  |  |
| 13492 | 24 x 1 bayt | ff |  |  |
| 13708 | 24 x 1 bayt | ff |  |  |
| 13924 | 12 x 1 bayt | ff | MATRIX1 send ON bitleri (her MATRIX +216) | tahmin |
| 14140 | 12 x 1 bayt | ff |  |  |
| 14356 | 12 x 1 bayt | ff |  |  |
| 14572 | 12 x 1 bayt | ff |  |  |
| 14788 | 12 x 1 bayt | ff |  |  |
| 15004 | 12 x 1 bayt | ff |  |  |
| 15220 | 12 x 1 bayt | ff |  |  |
| 15436 | 12 x 1 bayt | ff |  |  |
| 16840 | 12 x 1 bayt | ff |  |  |
| 17056 | 12 x 1 bayt | ff |  |  |
| 17272 | 12 x 1 bayt | ff |  |  |
| 17488 | 12 x 1 bayt | ff |  |  |
| 17704 | 12 x 1 bayt | ff |  |  |
| 17920 | 12 x 1 bayt | ff |  |  |
| 18136 | 12 x 1 bayt | ff |  |  |
| 18352 | 12 x 1 bayt | ff |  |  |
| 18961 | 24 x 1 bayt | 32 | MIX kanal bloğu başı (24 öğe) | tahmin |
| 19087 | 24 x 1 bayt | 01 |  |  |
| 19138 | 24 x 2 bayt | 0337 | MIX ana faderleri | kesin |
| 19268 | 24 x 1 bayt | 02 |  |  |
| 19349 | 24 x 1 bayt | 54 |  |  |
| 19397 | 24 x 1 bayt | 1e |  |  |
| 19469 | 24 x 1 bayt | 25 |  |  |
| 19493 | 24 x 1 bayt | 06 |  |  |
| 19541 | 24 x 1 bayt | 02 |  |  |
| 19566 | 24 x 2 bayt | ffb0 |  |  |
| 19704 | 24 x 1 bayt | 17 |  |  |
| 19728 | 24 x 1 bayt | 24 |  |  |
| 19803 | 24 x 1 bayt | 17 |  |  |
| 19827 | 24 x 1 bayt | 48 |  |  |
| 19903 | 24 x 1 bayt | 17 |  |  |
| 19927 | 24 x 1 bayt | 60 |  |  |
| 20003 | 24 x 1 bayt | 17 |  |  |
| 20027 | 24 x 1 bayt | 70 |  |  |
| 20783 | 8 x 1 bayt | 01 | MATRIX kanal bloğu başı (8 öğe) | tahmin |
| 20800 | 8 x 2 bayt | 0337 |  |  |
| 20844 | 8 x 1 bayt | 02 |  |  |
| 20871 | 8 x 1 bayt | 54 |  |  |
| 20887 | 8 x 1 bayt | 1e |  |  |
| 20911 | 8 x 1 bayt | 25 |  |  |
| 20919 | 8 x 1 bayt | 06 |  |  |
| 20935 | 8 x 1 bayt | 02 |  |  |
| 20944 | 8 x 2 bayt | ffb0 |  |  |
| 20990 | 8 x 1 bayt | 17 |  |  |
| 20998 | 8 x 1 bayt | 24 |  |  |
| 21023 | 8 x 1 bayt | 17 |  |  |
| 21031 | 8 x 1 bayt | 48 |  |  |
| 21057 | 8 x 1 bayt | 17 |  |  |
| 21065 | 8 x 1 bayt | 60 |  |  |
| 21091 | 8 x 1 bayt | 17 |  |  |
| 21099 | 8 x 1 bayt | 70 |  |  |
| 21148 | | | STEREO/MONO bloğu (3 öğe) | tahmin |
| 21170 | | | STEREO L/R ana fader | kesin |
| 21478 | 16 x 2 bayt | 0337 | DCA faderleri (16) | tahmin |
| 21544 | | | DCA adları | tahmin |
| 21672 | 16 x 1 bayt | 27 |  |  |
| 21688 | 16 x 1 bayt | 02 |  |  |
| 21704 | 19 x 1 bayt | 01 |  |  |
| 21723 | 8 x 1 bayt | 03 |  |  |
| 21784 | 38 x 1 bayt | 0f |  |  |
| 24199 | 16 x 1 bayt | 0f |  |  |
| 25208 | | | Efekt rafı tip adları | tahmin |
| 25302 | 34 x 1 bayt | 20 |  |  |
| 25337 | 8 x 2 bayt | 7800 |  |  |
| 25361 | 8 x 1 bayt | 01 |  |  |
| 25377 | 8 x 1 bayt | 64 |  |  |
| 26464 | | | GEQ rafları | tahmin |
| 26514 | 19 x 1 bayt | 03 |  |  |
| 26533 | 19 x 1 bayt | 24 |  |  |
| 26593 | 19 x 1 bayt | 03 |  |  |
| 26612 | 19 x 1 bayt | 48 |  |  |
| 26673 | 19 x 1 bayt | 03 |  |  |
| 26692 | 19 x 1 bayt | 60 |  |  |
| 26753 | 19 x 1 bayt | 03 |  |  |
| 26772 | 19 x 1 bayt | 70 |  |  |
| 26877 | 19 x 1 bayt | 03 |  |  |
| 26896 | 19 x 1 bayt | 24 |  |  |
| 26957 | 19 x 1 bayt | 03 |  |  |
| 26976 | 19 x 1 bayt | 48 |  |  |
| 27037 | 19 x 1 bayt | 03 |  |  |
| 27056 | 19 x 1 bayt | 60 |  |  |
| 27117 | 19 x 1 bayt | 03 |  |  |
| 27136 | 19 x 1 bayt | 70 |  |  |
| 27250 | 19 x 1 bayt | 03 |  |  |
| 27269 | 19 x 1 bayt | 24 |  |  |
| 27329 | 19 x 1 bayt | 03 |  |  |
| 27348 | 19 x 1 bayt | 48 |  |  |
| 27409 | 19 x 1 bayt | 03 |  |  |
| 27428 | 19 x 1 bayt | 60 |  |  |
| 27489 | 19 x 1 bayt | 03 |  |  |
| 27508 | 19 x 1 bayt | 70 |  |  |
| 27613 | 19 x 1 bayt | 03 |  |  |
| 27632 | 19 x 1 bayt | 24 |  |  |
| 27693 | 19 x 1 bayt | 03 |  |  |
| 27712 | 19 x 1 bayt | 48 |  |  |
| 27773 | 19 x 1 bayt | 03 |  |  |
| 27792 | 19 x 1 bayt | 60 |  |  |
| 27853 | 19 x 1 bayt | 03 |  |  |
| 27872 | 19 x 1 bayt | 70 |  |  |
| 27968 | 8 x 1 bayt | 03 |  |  |
| 27976 | 8 x 1 bayt | 24 |  |  |
| 28001 | 8 x 1 bayt | 03 |  |  |
| 28009 | 8 x 1 bayt | 48 |  |  |
| 28035 | 8 x 1 bayt | 03 |  |  |
| 28043 | 8 x 1 bayt | 60 |  |  |
| 28069 | 8 x 1 bayt | 03 |  |  |
| 28077 | 8 x 1 bayt | 70 |  |  |
| 28121 | 8 x 1 bayt | 03 |  |  |
| 28129 | 8 x 1 bayt | 24 |  |  |
| 28155 | 8 x 1 bayt | 03 |  |  |
| 28163 | 8 x 1 bayt | 48 |  |  |
| 28189 | 8 x 1 bayt | 03 |  |  |
| 28197 | 8 x 1 bayt | 60 |  |  |
| 28223 | 8 x 1 bayt | 03 |  |  |
| 28231 | 8 x 1 bayt | 70 |  |  |
| 28278 | 8 x 1 bayt | 03 |  |  |
| 28286 | 8 x 1 bayt | 24 |  |  |
| 28311 | 8 x 1 bayt | 03 |  |  |
| 28319 | 8 x 1 bayt | 48 |  |  |
| 28345 | 8 x 1 bayt | 03 |  |  |
| 28353 | 8 x 1 bayt | 60 |  |  |
| 28379 | 8 x 1 bayt | 03 |  |  |
| 28387 | 8 x 1 bayt | 70 |  |  |
| 28431 | 8 x 1 bayt | 03 |  |  |
| 28439 | 8 x 1 bayt | 24 |  |  |
| 28465 | 8 x 1 bayt | 03 |  |  |
| 28473 | 8 x 1 bayt | 48 |  |  |
| 28499 | 8 x 1 bayt | 03 |  |  |
| 28507 | 8 x 1 bayt | 60 |  |  |
| 28533 | 8 x 1 bayt | 03 |  |  |
| 28541 | 8 x 1 bayt | 70 |  |  |
| 28758 | 32 x 2 bayt | 0337 |  |  |
| 29260 | | | Giriş adı 1-4. harf | kesin |
| 29644 | | | Giriş adı 5-8. harf | kesin |
| 30028 | 72 x 1 bayt | 16 |  |  |
| 30100 | 16 x 1 bayt | 1d |  |  |
| 30116 | 8 x 1 bayt | 16 |  |  |
| 30623 | | | MIX adları | tahmin |
| 30816 | | | MATRIX adları | tahmin |
| 30880 | | | ST L, ST R, MONO adları | tahmin |
| 30904 | 16 x 1 bayt | 27 |  |  |
| 30920 | 8 x 1 bayt | 1d |  |  |
| 30928 | 24 x 1 bayt | 01 |  |  |
| 30952 | 8 x 1 bayt | 27 |  |  |
| 30960 | 8 x 1 bayt | 01 |  |  |
| 31053 | 48 x 1 bayt | 1c |  |  |
| 31441 | 8 x 1 bayt | 01 |  |  |
| 31516 | | | HA gain (port) | kısmen |
| 31804 | 256 x 1 bayt | 1c |  |  |
| 32060 | | | +48V (port) | kısmen |
| 32412 | 256 x 1 bayt | 25 |  |  |
| 33849 | 12 x 1 bayt | 96 |  |  |
| 33861 | 12 x 1 bayt | 7a |  |  |
| 34257 | 12 x 1 bayt | 96 |  |  |
| 34269 | 12 x 1 bayt | 7a |  |  |
| 34347 | 32 x 1 bayt | 01 |  |  |
| 34412 | | | Mute grup adları | tahmin |
| 34900 | 96 x 1 bayt | 64 |  |  |
| 34996 | 72 x 1 bayt | ff |  |  |
| 35440 | 54 x 1 bayt | 1c |  |  |
| 35494 | 54 x 1 bayt | 08 |  |  |
| 35664 | 54 x 1 bayt | 28 |  |  |
| 35718 | 54 x 1 bayt | 08 |  |  |
| 35888 | 54 x 1 bayt | 34 |  |  |
| 35942 | 54 x 1 bayt | 08 |  |  |
| 36112 | 54 x 1 bayt | 40 |  |  |
| 36166 | 54 x 1 bayt | 08 |  |  |
| 36336 | 54 x 1 bayt | 4c |  |  |
| 36390 | 54 x 1 bayt | 08 |  |  |
| 36560 | 54 x 1 bayt | 58 |  |  |
| 36614 | 54 x 1 bayt | 08 |  |  |
| 36784 | 54 x 1 bayt | 64 |  |  |
| 36838 | 54 x 1 bayt | 08 |  |  |
| 37008 | 54 x 1 bayt | 70 |  |  |
| 37062 | 54 x 1 bayt | 08 |  |  |
| 37231 | 54 x 1 bayt | 1c |  |  |
| 37285 | 54 x 1 bayt | 01 |  |  |
| 37346 | 54 x 1 bayt | 70 |  |  |
| 37400 | 54 x 1 bayt | 01 |  |  |
| 37463 | 54 x 2 bayt | 8000 |  |  |
| 37632 | 54 x 2 bayt | 0100 |  |  |
| 37802 | 54 x 2 bayt | 0180 |  |  |
| 38400 | 192 x 1 bayt | 1e |  |  |
| 38664 | 48 x 1 bayt | 1e |  |  |
| 38732 | 16 x 1 bayt | 1e |  |  |
| 39468 | | | Sağlama | kesin |