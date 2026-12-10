# Performans ölçümü

`node scripts/perf/measure.mjs [--no-build] [--uploads=10] [--json=dosya.json]` (depo kökünden).

- Üretim yapısını (`vite preview`, port 5300) Playwright'ın Chromium'unda açar; giriş, CL5 sekmesi, sitenin sesleri, işlemci (iş parçacığı başına, `/proc`), bellek (renderer RSS) ve yüklenen sesleri ölçer.
- Ses adımları `PERF_OPUS` (ya da `E2E_OPUS`) ister: `public/cl5/audio` parçalarının Opus kopyaları (Playwright'ın Chromium'u AAC'yi `decodeAudioData` ile çözemez). Yapımı: `packages/devices/cl5/scripts/e2e/README.md`.
- Yükleme adımı `ffmpeg` ile `/tmp/perf-uploads/` altına 3 dakikalık stereo 24-bit 48 kHz wav dosyaları yapar.
- Linux'a bağlı (iş parçacığı işlemcisi ve RSS `/proc`'tan). Sayılar bulut makinesinde; dizüstünde 1,5-3 kat kötü olabilir.
- Ölçüm sonuçları `docs/perf/` altında.
