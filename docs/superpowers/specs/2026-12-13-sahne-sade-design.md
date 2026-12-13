# Sahne, sade sürüm (kısa tasarım)

13 Aralık 2026. İlk Sahne'nin (`2026-12-13-sahne-design.md`) yerini alır. Mert ilk sürümü gördü: "çok karışık".

## Mert'in istediği (13 Aralık 2026, 02:13)
- Eski CL5 sitesindeki (audiovibe.dev, `mertcobn/CL5_Web` `src/ui/StageView.tsx`) dahili sahne gibi **iki boyutlu**.
- Wedge ve IEM sayısı yarıya: **8 wedge, 8 IEM** (Tonmeister dahil).
- Sub dizilimleri yok. **PA L/R ve Sub L/R hazır gelir.**
- 20-30 kanallık bir sahne yeter; amaç yalnız patch'in doğru olup olmadığını görmek.
- PA çizimi ters olmasın.

## Neyi nasıl yapıyoruz
- Üstten sahne planı, eski sitedeki gibi: sahnenin arkasında her stage box'ın (Rio) çıkış jakları bir plaka üstünde, sahnede IEM'ler (arka sıra) ve wedge'ler (ön sıra), köşelerde PA ve Sub, kenarlarda side fill; seyircinin arkasında FOH: mikserlerin çıkış plakaları (CL5 OMNI OUT, X32 çıkışları) ve Tonmeister IEM.
- Her hoparlör bir kart: adı, simgesi, SIGNAL ışığı, dinle düğmesi, altta giriş soketleri (IN ya da L/R).
- Kablo: girişe bas, kablo fareyi izler, jaka bas (ya da girişten jaka sürükle). Dolu jaka basınca kablo çıkar. Esc ya da boş yere basmak kabloyu bırakır. Kablo yerde eğri çizilir, sinyal varsa parlar.
- Sahne sekmesi açılınca PA L/R ve Sub L/R yoksa eklenir (kablosuz). Bunlar çıkarılmaz. Side fill isteğe bağlı çift, wedge/IEM/Tonmeister tek tek eklenir ve çıkarılır.
- Kalkanlar: salondan bakış, plan düğmesi, konuma göre dinleme ("Neredesin", IEM takılı), sub dizilimleri, PA türü, sıra değiştirme, cihaz menüsü. Oynatıcıdaki "Sahne" yine dinle düğmesi açık olanların toplamıdır.
- Konumlar saklanmaz, her seferinde hesaplanır (`domain/stageLayout.ts`); sahnenin ayrı kaydı yok.

## Claude'un kararları
- 8 sınırı Tonmeister IEM'i de sayar (IEM kategorisi).
- Jak plakasında yalnız açık çıkışlar (Rio OUT 1-16; AES 17-24 kablo almaz, eski sitedeki gibi).
- Eski kayıtlardaki `stage` alanı okunmaz; tek sub'lı eski projelere ikinci sub eklenir.
