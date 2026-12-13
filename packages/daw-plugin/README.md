# audiovibe Send (DAW eklentisi)

DAW'da her kanala takılan eklenti: kanalın sesini (sol kanal) bilgisayarın içinden siteye gönderir.
Tasarım: `docs/superpowers/specs/2026-12-13-daw-eklentisi-design.md` · Plan: `docs/superpowers/plans/2026-12-13-daw-eklentisi.md`.

## Yapı
- `core/`: JUCE'suz parçalar (halka bellek, 44,1 kHz'e dönüştürücü, çerçeve biçimi, yerel sunucu, hub). Linux'ta test edilir.
- `plugin/`: JUCE eklentisi (VST3 + AU), çekirdeği kullanır.
- `tests/`: doctest birim testleri.

## Derleme
- Yalnız çekirdek + testler: `cmake -S . -B build -DAV_CORE_ONLY=ON && cmake --build build && ctest --test-dir build`
- Eklenti (Mac/Windows): `cmake -S . -B build && cmake --build build --config Release` (JUCE kendisi iner). GitHub Actions `daw-plugin.yml` derler.
- `-DAV_DEV_ORIGINS=ON`: `http://localhost:5173`'e de izin verir (yalnız geliştirme).
