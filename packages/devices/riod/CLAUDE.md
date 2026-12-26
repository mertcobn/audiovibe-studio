# Rio1608-D, Ri8-D, Ro8-D (audiovibe studio cihazları)

Rio3224-D ile aynı kuşağın küçük Dante rack'leri, birebir görünümleriyle. Üçü tek pakette: çizimin ve ayarların neredeyse tamamı ortak.
Kurallar `packages/devices/rio3224d/CLAUDE.md` ile aynı (gerçekte olmayan eklenmez, fotoğraf depoya konmaz, emin olunmayan `TODO(verify)`).

## Panelin çizimi
- Ölçüler Yamaha'nın ürün fotoğraflarından (usa.yamaha.com, R Series AD/DA): 0,2 mm = 1 birim. Yerler `src/layout.ts`, 1U rack'lerin yazı ve lambaları `src/ui/FrontPanel.tsx`, arkalar `src/ui/RearPanel.tsx`.
- Konektör, baskı ve lambalar kit'ten (`@audiovibe/device-kit/rio`, `/rio-rear`, `/rio-logos`); UNIT ID, DIP, +48V MASTER ve güç düğmesi Rio3224-D'den (`@audiovibe/rio3224d/parts`).
- Karşılaştırma görselleri proje dosyalarında: `ekipman/yamaha-rio/karsilastirma-rio1608-d-ri8-d-on.png`, `-arka.png`, `karsilastirma-ri8-d-ro8-d-on.png`.

## Ayarlar
- Saklanan durum Rio3224-D'ninki (`@audiovibe/rio3224d/state`), giriş sayısı kadar head amp ile (16, 8, 0). Ro8-D'nin head amp'i yoktur (`headAmps` verilmez).

## TODO(verify)
- Kullanım kılavuzları okunamadı (data.yamaha.com kapalı): SIG −34 dBFS, PEAK −3 dBFS ve DIP 1-3 ile 5-6'nın anlamı Rio3224-D'den alındı.
- Ro8-D'de SYSTEM'in ikinci lambası fotoğrafta turuncu; ne zaman yandığı bilinmiyor, hep sönük.
