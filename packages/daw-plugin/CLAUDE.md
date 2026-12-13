# audiovibe Send (packages/daw-plugin)

- C++17, CMake. `core/` JUCE'suz ve Linux'ta test edilir (`-DAV_CORE_ONLY=ON`); `plugin/` ince JUCE katmanı.
- Ses iş parçacığında yalnız `SpscRing::push`: ayırma, kilit, soket, log yok.
- Eklenti sesi değiştirmez, yalnız sol kanalı gönderir; seviye/pan/mono-stereo yok (Mert).
- Tel biçimi `core/Frame.h` (v1); sitedeki eşi `packages/engine/src/daw/frame.ts`. Biri değişirse öteki de.
- Hub yalnız 127.0.0.1, port 47410-47419; izinli Origin listesi `core/WsServer.cpp`.
- Metinler İngilizce (eklenti/cihaz adı kuralı).
