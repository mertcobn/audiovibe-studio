# Yamaha DM7 Control (CTL-DM7) · tasarım

İstek (Mert, 1 Ocak 2027): DM7'nin "hiç olmayanlar" listesinden "DM7 Control ünitesi"; surround yapılmayacak.
Kaynaklar: DM7 Control OM, DM7 Reference Manual s.104-111, 156-158, 225-229, 386-403; fotoğraflar `ekipman/yamaha-dm7-control/` (proje dosyaları).

- **Ne:** DM7'ye ağ kablosuyla bağlanan ikinci kontrol yüzeyi. Sesi yok, tek başına iş yapmaz; DM7'nin aynı durumunu oynatır.
- **Kod:** ayrı paket değil, `packages/devices/dm7` içinde (`model/ctl.ts`, `ui/ctl/`, `ui/screen/ControlPages.tsx`). Ayarları DM7'nin kaydında (`state.ctl`), sahneye girmez.
- **Panelde:** katalog türü `dm7ctl`, kategori `controller` (mikser sayılmaz). Yalnız projede DM7 varken, onun altında görünür; her DM7'ye bir tane, numarası DM7'sininki (`dm7ctl-2` → `dm7-2`). DM7 çıkınca o da çıkar.
- **Görünüm:** kendi sekmesi (ön, arka). DM7 CONTROL SETUP › Controller Mode **Side Car** (açılış) iken DM7'nin sekmesinde sağına takılı çizilir; **Remote**'ta yalnız kendi sekmesinde, sahne seçimi ve ışıkları ayrı.
- **Arka paneldeki güç düğmesi** üniteyi kapatır: DM7 "Offline" der, MONITOR'daki seviye göstergesi geri gelir.
- **Seçenekler:** ayrı paket (DM7'nin durumunu, tuş ve ekran parçalarını kopyalardı) ve yalnız DM7'ye takılı çizim (Remote kullanımını gösteremezdi) elendi.
