# Giriş sonrası ana ekran (kısa tasarım)

**Neden:** girişten sonraki ekran (`/`, `screens/Home.tsx`) yalnız bir başlık ve iki düğmeydi; boş görünüyordu (Mert, 12 Aralık 2026).

**Mert'in kararları:** Son projeler + Cihazlar bölümü olur. Hazır kurulum (tek tıkla kurulu proje) şimdilik yok: sitenin amacı kurulumu kullanıcının kendisinin yapması ("biri girip tıklayıp aa oluyormuş dememeli"). İpucu/açıklama yazısı yok (CLAUDE.md "panel az konuşur").

**Yaklaşımlar:** (1) Son projeler + cihaz galerisi, seçilen. (2) Hazır kurulum kartları: Mert istemedi. (3) İpucu/öğretici kutuları: panel kuralına aykırı.

**Ekran:**
- Üst satır: "Merhaba, <ad>" (önizlemede yalnız "Merhaba") ve proje sayısı.
- Son projeler: en son değişen 3 proje kart. Kartta kablolama çizimi (kolonlar: kaynak, splitter, stagebox, mikser, dinleyiciler; kablolar çizgi, Rio↔CL5 Dante kesikli çizgi; aynı türden IEM/hoparlörler tek kutuda "×n"), kurulum ışığı, ad, son değişiklik, cihaz etiketleri. Tıklayınca proje sayfası. Proje yoksa: eski başlık + "Yeni proje"/"Boş sayfa aç".
- Cihazlar: katalogdaki bütün cihazlar küçük çizimle (renkler token'lardan). Tıklayınca boş sayfa o cihaz eklenmiş açılır, kablo takılmaz (kurulum kullanıcıda). Açık kaydedilmemiş boş sayfa varsa cihaz ona eklenir.

**Builder'a kalan (benim kararlarım):** depolama/ses boyutu gösterilmez (ölçmesi pahalı, Mert istemedi); "Tümü" bağlantısı yok (projeler zaten kenar çubuğunda).
