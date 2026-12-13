# DAW eklentisi (audiovibe Send) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A JUCE plugin on each DAW track sends that track's (left-channel) audio over loopback to the site, where it appears as the "DAW" source, auto-wired into the mixer like uploads, and plays through the existing engine. Covers spec phases 0 and 1 (Mac + Windows, unsigned). Signing/distribution (phase 2) and AAX (phase 3) get their own plans.

**Architecture:** C++ in `packages/daw-plugin`: a JUCE-free `core/` (lock-free ring, resampler to 44.1 kHz, frame codec, a tiny HTTP+WebSocket server, the per-process hub) unit-tested on Linux, and a thin JUCE `plugin/` (processor + editor). Browser: a new engine worker (`packages/engine/src/daw/`) owns the sockets (or gets frames relayed from the Safari bridge window), aligns hubs by DAW position, keeps a ~60 ms jitter buffer with drift correction, and pushes 10 ms packets to a new live mode of `rioWorklet`. The panel gets the `daw` source (domain), a status/connect control and CSP changes.

**Tech Stack:** C++17, CMake ≥ 3.22, JUCE 8 (FetchContent, pinned tag), doctest (FetchContent) · TypeScript, Vitest, AudioWorklet, Web Worker, React 19, i18next · Node 22 (`ws` dev dependency for tests and the fake hub) · GitHub Actions (ubuntu, macos-latest, windows-latest).

**Spec:** `docs/superpowers/specs/2026-12-13-daw-eklentisi-design.md`

## Global Constraints

- Plugin name "audiovibe Send"; plugin texts English: `Channel`, `Connected`, `Waiting`, `Channel N in use`. Formats: Mac AU + VST3 (universal arm64+x86_64), Windows VST3 x64. No AAX.
- Plugin passes audio through unchanged; has no level, pan, mute or Mono/Stereo control. It sends only input channel 0 (left).
- Audio thread: copy into the instance's SPSC ring only. No allocation, lock, socket, log.
- Do not send while `isNonRealtime()`.
- Channels 1…144 (wire value 0…143). Same channel in two instances: the later one shows `Channel N in use` and is not sent.
- Hub: listen on `127.0.0.1` only, first free port in **47410–47419**. Each process has one hub (singleton).
- Allowed WebSocket `Origin`s (compiled in): `https://audiovibe.dev`, `https://www.audiovibe.dev`, `http://127.0.0.1:47410` … `http://127.0.0.1:47419`; plus `http://localhost:5173` only when built with `AV_DEV_ORIGINS=ON`. Anything else: HTTP 403.
- Wire format v1 (little-endian), exactly: `u8 version=1 · u8 flags (bit0 playing, bit1 closing) · u16 count · u32 rate=44100 · u64 pos · u16 frames · u16 seq · u8[count] channel · i16[count×frames] planar`. Metadata = text JSON `{"t":"meta","channels":[{"ch":4,"name":"Kick In","color":"#ff0000"}]}` sent on change and on connect.
- Hub sends a frame every ~5 ms (220 frames at 44.1 kHz); a channel silent for 0.5 s is left out of frames.
- Hub resamples DAW rate → 44 100 Hz on its network thread. Supported DAW rates 44 100–96 000; others: send nothing, editor shows `Unsupported rate`.
- Float → int16 with TPDF dither and clipping.
- Browser jitter target **60 ms**; drift correction ±200 ppm, cubic Hermite, PI controller time constant ~10 s; 5 ms fade on underrun/resume.
- No SharedArrayBuffer, no COOP/COEP header (the bridge needs `window.opener`).
- Panel texts only via i18n keys in `tr.json` and `en.json`; no explanation sentences. Colours only from `tokens.css`.
- `daw` is exclusive with `builtin` and `upload`. DAW jacks `DAW 1`…`DAW N` (jack ids `D1`…`DN`), N = auto-wire input count (Rio inputs total, else X32's 32), capped 144; no mixer → 32.
- DAW jacks auto-wire exactly like uploads (`wireSource`/`plugInOrder`/`shareSource`); user-moved cables are never touched.
- Player (play/pause/seek) disabled while the DAW source is selected.
- Checks before merge: `cd apps/web && npx vitest run && npx tsc -b && pnpm lint && pnpm build`; `cd packages/engine && npx vitest run && npx tsc -b`; `cd packages/daw-plugin && cmake -S . -B build -DAV_CORE_ONLY=ON && cmake --build build && ctest --test-dir build`; panel e2e `node apps/web/e2e/panel.mjs`; X32 e2e unchanged.
- Workflow: branch `claude/daw-eklentisi-<zaman>`, merge to main `--no-ff` when all checks pass (site), push. The plugin CI job runs only when `packages/daw-plugin/**` changes.

## Review Focus

- A track is deleted (instance destroyed) while the site is connected and audio is flowing: hub must not touch freed memory; the channel just drops out (Task 3 test `instance removed mid-stream`).
- The DAW changes sample rate or block size (`prepareToPlay` called again) while connected: resampler is rebuilt off the audio thread; no crash, audio continues at the new rate (Task 3 test `rate change rebuilds resampler`).
- The browser tab is hidden for minutes (timer throttling) and comes back: the buffer resets to target instead of playing a backlog burst (Task 5 test `long gap resets instead of bursting`).
- DAW closed then reopened (hub gone, comes back possibly on another port): worker rediscovers within 2 s, status goes `searching` → `connected`, no stuck notes (Task 7 test `hub restart is rediscovered`).
- Two hubs (separate DAW processes) send the same channel number: first wins, the other is reported `inUse` and ignored (Task 7 test `duplicate channel across hubs`).

---

### Task 1: Plugin package skeleton and core primitives

**Files:**
- Create: `packages/daw-plugin/CMakeLists.txt`, `packages/daw-plugin/README.md` (build notes, Turkish), `packages/daw-plugin/CLAUDE.md` (short: what's here, constraints above)
- Create: `packages/daw-plugin/core/SpscRing.h`, `core/Dither.h`, `core/Resampler.h/.cpp`, `core/Frame.h/.cpp`
- Test: `packages/daw-plugin/tests/ring_test.cpp`, `tests/resampler_test.cpp`, `tests/frame_test.cpp`

**Interfaces:**
- Produces:
  - `template<class T> class SpscRing { explicit SpscRing(size_t capacityPow2); bool push(const T* src, size_t n); size_t pop(T* dst, size_t max); size_t available() const; void clear(); }` (push fails whole if not enough room; never blocks).
  - `struct Dither { uint32_t state; int16_t toInt16(float x); }` (TPDF ±1 LSB, clip to ±32767).
  - `class Resampler { Resampler(double inRate, double outRate=44100); size_t process(const float* in, size_t n, float* out, size_t maxOut); void reset(); }` (stateful across calls; when rates equal it copies).
  - `struct FrameHeader { uint8_t flags; uint64_t pos; uint16_t frames; uint16_t seq; }`; `std::vector<uint8_t> encodeFrame(const FrameHeader&, const std::vector<uint8_t>& channels, const std::vector<const int16_t*>& data)`; `bool decodeFrame(const uint8_t*, size_t, FrameHeader&, std::vector<uint8_t>& channels, std::vector<int16_t>& data)`.
- CMake option `AV_CORE_ONLY` (default OFF): ON builds only `core` + tests (no JUCE download) — this is what Linux CI and the cloud container run.

- [ ] **Step 1: Write failing tests**
  - `ring: push/pop keeps order across wrap`, `ring: push larger than free space returns false and changes nothing`, `ring: concurrent producer/consumer 10^6 samples arrive in order` (two std::threads).
  - `resampler: 1 kHz sine 48000→44100 keeps 1 kHz (zero crossings ±0.1%) and level (±0.1 dB)`, `resampler: 96000→44100 alias of 30 kHz tone below -80 dBFS`, `resampler: 44100→44100 is identity`, `resampler: split input in random chunk sizes gives the same output as one call`.
  - `frame: encode→decode round-trip`, `frame: header bytes match the spec layout` (byte 0 = 1, bytes 4..7 = 44100 LE), `frame: truncated buffer is rejected`, `dither: 1.5f clips to 32767, -1.5f to -32767, 0 stays within ±1`.
- [ ] **Step 2: Run, expect FAIL** — `cmake -S packages/daw-plugin -B /tmp/dp -DAV_CORE_ONLY=ON && cmake --build /tmp/dp && ctest --test-dir /tmp/dp` → compile errors / failures.
- [ ] **Step 3: Implement.** Resampler: polyphase windowed-sinc (Kaiser, 32 taps per phase is enough for -80 dB), fractional phase stepping so any rate pair works.
- [ ] **Step 4: Run, expect PASS.**
- [ ] **Step 5: Commit** `DAW eklentisi: paket iskeleti, halka, örnekleme dönüştürücü, çerçeve`.

### Task 2: Tiny HTTP + WebSocket server

**Files:**
- Create: `packages/daw-plugin/core/Net.h/.cpp` (sockets: POSIX + Winsock), `core/WsServer.h/.cpp`, `core/Sha1Base64.h/.cpp`, `core/BridgePage.h` (the `/bridge` HTML+JS as a string literal)
- Test: `packages/daw-plugin/tests/ws_test.cpp` (the test speaks raw HTTP/WebSocket over a socket itself)

**Interfaces:**
- Produces: `class WsServer { bool start(int firstPort=47410, int lastPort=47419); int port() const; void stop(); void broadcastBinary(const uint8_t*, size_t); void broadcastText(const std::string&); std::function<void()> onClientOpen; std::function<std::string()> helloJson; size_t clients() const; }` — one accept/IO thread; `broadcast*` is called from the hub thread and queues per client (drop the oldest queued frames if a client lags > 200 ms).
- `bool originAllowed(std::string_view origin)` implementing the Global Constraints list.
- Routes: `GET /hello` → `200 application/json` `{"app":"audiovibe-send","v":1,"port":P,"instances":N}` with `Access-Control-Allow-Origin` echoing an allowed origin and `Access-Control-Allow-Private-Network: true`; `GET /bridge` → the bridge page; WS upgrade on `/`; anything else 404. Disallowed origin on `/hello` or upgrade → 403.

- [ ] **Step 1: Failing tests:** `sha1/base64 handshake key matches RFC 6455 example`, `start takes 47411 when 47410 is busy`, `upgrade from https://audiovibe.dev succeeds and receives a broadcast binary`, `upgrade from https://evil.example gets 403`, `GET /hello returns JSON with port`, `GET /bridge returns text/html containing "opener"`, `client that never reads does not block broadcast to others`, `server binds 127.0.0.1 only` (connecting via the machine's non-loopback address fails or is skipped if none).
- [ ] **Step 2: Run, expect FAIL.**
- [ ] **Step 3: Implement.** Bridge page JS: scan ports 47410–47419 (`new WebSocket('ws://127.0.0.1:'+p)`), for each open socket `binaryType='arraybuffer'`, forward every message with `opener.postMessage({av:'daw', port:p, data}, SITE, data instanceof ArrayBuffer ? [data] : [])` where `SITE` is the opener's origin checked against the compiled list (read `document.referrer` origin; if not allowed, show nothing and close); `window.close()` when `opener` is null or closed (check every 1 s). No visible text except `audiovibe Send` and a dot.
- [ ] **Step 4: PASS.**
- [ ] **Step 5: Commit** `DAW eklentisi: yerel HTTP/WebSocket sunucusu ve Safari köprü sayfası`.

### Task 3: Hub (per-process singleton, alignment, frames)

**Files:**
- Create: `packages/daw-plugin/core/Hub.h/.cpp`
- Test: `packages/daw-plugin/tests/hub_test.cpp`

**Interfaces:**
- Consumes: Task 1 `SpscRing`, `Resampler`, `Dither`, `encodeFrame`; Task 2 `WsServer`.
- Produces:
  - `class Hub { static std::shared_ptr<Hub> acquire(); /* starts server on first acquire, stops when last shared_ptr drops */ Slot* attach(); void detach(Slot*); int port() const; bool connected() const; }`
  - `struct Slot { std::atomic<int> channel{-1}; std::atomic<bool> inUse{false}; void setName(std::string, uint32_t rgb); void prepare(double rate, int maxBlock); /* NOT audio thread */ bool write(const float* left, int n, int64_t pos); /* audio thread: ring push of samples + pos marker */ }`
  - Hub thread every 5 ms: per slot pop, resample to 44.1 kHz, align by `pos` (converted to 44.1 kHz samples), cut 220-frame frames, encode, `broadcastBinary`. `detach` waits until the hub thread is not reading that slot (slot list swap under a mutex taken only by hub thread and attach/detach, never by audio thread).
  - Channel conflict: two slots with the same `channel` → the one attached later gets `inUse=true` and is skipped.

- [ ] **Step 1: Failing tests:** `two slots write the same pos → one frame contains both channels sample-aligned`, `slot silent 0.5 s is left out of frames`, `same channel twice → second inUse and not sent`, `instance removed mid-stream` (detach while hub thread runs, 1000 iterations under ThreadSanitizer-friendly loop, no crash), `rate change rebuilds resampler` (prepare 48000 then 96000 while connected; output stays 44.1 kHz, 1 kHz sine stays 1 kHz), `pos missing (always 0) uses own counter`, `acquire twice returns same hub; dropping both stops the server`.
- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS** (also run once with `-fsanitize=thread`: `cmake ... -DAV_TSAN=ON`).
- [ ] **Step 5: Commit** `DAW eklentisi: hub (hizalama, çakışan kanal, örnek çıkarma)`.

### Task 4: JUCE plugin + CI builds

**Files:**
- Create: `packages/daw-plugin/plugin/Processor.h/.cpp`, `plugin/Editor.h/.cpp`
- Modify: `packages/daw-plugin/CMakeLists.txt` (JUCE FetchContent `8.0.x` pinned tag; `juce_add_plugin(AudiovibeSend COMPANY_NAME "Audio Vibe" PLUGIN_MANUFACTURER_CODE Avib PLUGIN_CODE AvSd FORMATS AU VST3 PRODUCT_NAME "audiovibe Send" IS_SYNTH FALSE NEEDS_MIDI_INPUT FALSE)`; universal binary on mac)
- Create: `.github/workflows/daw-plugin.yml` (paths `packages/daw-plugin/**`; jobs: `core` ubuntu core-only ctest; `mac` macos-latest build AU+VST3, `auval -v aufx AvSd Avib` after copying to `~/Library/Audio/Plug-Ins/Components`, upload artifact `audiovibe-send-mac`; `win` windows-latest VST3, upload `audiovibe-send-win`)
- Modify: `.github/workflows/ci.yml` — nothing (separate workflow).

**Interfaces:**
- Consumes: Task 3 `Hub`, `Slot`.
- Processor: bus layout accepts mono or stereo in = out; `prepareToPlay` → `slot->prepare(rate, block)`; `processBlock` → `slot->write(buffer.getReadPointer(0), n, playHead pos or -1)` unless `isNonRealtime()`; audio untouched. State: `channel` stored in plugin state (`getStateInformation` XML `<send channel="5"/>`). `updateTrackProperties` → `slot->setName`. Default channel: none (−1) until the user picks one.
- Editor (~260×110 px): `Channel` combo 1–144 (empty = off), status dot + text `Connected` / `Waiting` / `Channel N in use` / `Unsupported rate`, signal dot. Polls at 10 Hz from the message thread.

- [ ] **Step 1:** Push the branch; confirm `core` job green and `mac`/`win` jobs produce artifacts and `auval` passes (`gh api repos/mertcobn/audiovibe-studio/actions/runs?branch=<dal>`).
- [ ] **Step 2: Commit** `DAW eklentisi: JUCE eklentisi ve Mac/Windows derlemesi`.

### Task 5: Engine — frame decoding, live buffer with drift correction

**Files:**
- Create: `packages/engine/src/daw/frame.ts`, `packages/engine/src/daw/liveBuffer.ts`
- Test: `packages/engine/src/daw/frame.test.ts`, `packages/engine/src/daw/liveBuffer.test.ts`

**Interfaces:**
- Produces:
  - `interface DawFrame { playing: boolean; closing: boolean; pos: number; frames: number; seq: number; channels: Uint8Array; data: Int16Array /* planar count×frames */ }`; `decodeFrame(buf: ArrayBuffer): DawFrame | null`; `encodeFrame(f: Omit<DawFrame,'closing'|'playing'> & { flags?: number }): ArrayBuffer` (tests + fake hub).
  - `class LiveBuffer { constructor(o?: { targetMs?: number /*60*/; rate?: number /*44100*/ }); push(f: DawFrame, nowMs: number): void; pull(n: number): { channels: Uint8Array; data: Int16Array } | null; fillMs(): number; ratio(): number; activeChannels(): number[] }` — aligned by `pos` (frames from several hubs share one timeline), Hermite interpolation with `ratio` driven by a PI controller on `fillMs` vs target, clamp ±200 ppm; underrun → silence + 5 ms fade; resume waits until target.
- [ ] **Step 1: Failing tests:** `decode(encode(x)) equals x`, `version ≠ 1 or short buffer → null`, `two hubs' frames with same pos interleave into one aligned pull`, `fill converges to 60±5 ms when producer is 150 ppm fast` (simulate 10 min with a fake clock), `ratio stays within ±200 ppm`, `1 kHz sine through 0 ppm drift is bit-near identical (error < 2 LSB)`, `underrun outputs silence with fade, then waits for target`, `long gap resets instead of bursting` (no push for 5 s then a burst of 5 s worth: buffer keeps only target).
- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS** (`cd packages/engine && npx vitest run src/daw`).
- [ ] **Step 5: Commit** `Motor: DAW çerçevesi ve canlı tampon (saat düzeltme)`.

### Task 6: Engine — rioWorklet live mode

**Files:**
- Modify: `packages/engine/src/rioWorklet.ts`
- Test: `packages/engine/src/rioWorklet.test.ts` (extend)

**Interfaces:**
- Produces: `ToWorklet` adds `{ t: 'live'; on: boolean }` and `{ t: 'liveBlocks'; frames: number; channels: Uint8Array; data: Int16Array }` (accepted on the main port and the stream port). In live mode file tracks are not played; track index = DAW channel (0…143); per channel a ring of 8192 Int16; `process()` reads 128 per output via `map`, then head amp gain, HPF, AD clip, meters exactly as today. Empty ring → silence. `pos` reports stop in live mode.
- [ ] **Step 1: Failing tests:** `live: blocks for channel 4 reach the output mapped to track 4 with head amp gain applied`, `live: unmapped channel is silent`, `live: ring underrun gives zeros, no exception`, `live off: file playback unchanged` (existing tests still green), `live: peaks reported for live channels`.
- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS.**
- [ ] **Step 5: Commit** `Motor: worklet'te canlı mod`.

### Task 7: Engine — DAW worker and engine API

**Files:**
- Create: `packages/engine/src/daw/protocol.ts`, `packages/engine/src/daw/worker.ts`, `packages/engine/src/daw/hubs.ts` (pure: discovery state machine, duplicate-channel rule)
- Modify: `packages/engine/src/context.ts`, `packages/engine/src/index.ts`
- Test: `packages/engine/src/daw/hubs.test.ts`, `packages/engine/src/daw/worker.test.ts` (with `ws` server in Node standing in for hubs; worker logic exported as `createDawLink(deps)` so it runs outside a Worker)

**Interfaces:**
- Consumes: Task 5 `decodeFrame`, `LiveBuffer`; Task 6 messages.
- Produces:
  - `type ToDaw = { t: 'port'; port: MessagePort } | { t: 'start'; direct: boolean } | { t: 'stop' } | { t: 'relay'; hubPort: number; data: ArrayBuffer | string }`
  - `type DawStatus = 'off' | 'searching' | 'connected' | 'denied' | 'needBridge'`; `type FromDaw = { t: 'status'; status: DawStatus; hubs: number; channels: number[] } | { t: 'names'; names: Record<number, string> } | { t: 'inUse'; channels: number[] }`
  - Worker: if `direct`, every 2 s (while < 1 hub) fetch `http://127.0.0.1:P/hello` for P in 47410–47419 and open `ws://127.0.0.1:P`; if every attempt fails with a network error for 6 s in a browser that should allow it → `denied` (Chrome LNA refused) else `needBridge`. Decoded frames → `LiveBuffer`; every 10 ms (`setInterval`) `pull(441)` → `liveBlocks` to the worklet port. Status at most 4/s.
  - context.ts: `startDaw(opts: { direct: boolean }): void`, `stopDaw(): void`, `relayDaw(hubPort: number, data: ArrayBuffer | string): void` (transfers), `onDawStatus(cb: (s: FromDaw) => void): () => void`. `startDaw` sends `{t:'live',on:true}`, stops the file stream worker's writing, `setSoundHold('daw', true)` while `connected`.
- [ ] **Step 1: Failing tests:** `hubs: first hub to claim a channel wins`, `duplicate channel across hubs` (second reported inUse, its samples ignored), `hub restart is rediscovered` (close Node server, reopen on 47412, status searching → connected within 2.5 s fake time), `meta JSON updates names`, `closing flag → that hub removed immediately`, `no hub for 6 s with direct → needBridge` (non-Chrome) / `denied` (when `navigator.permissions.query({name:'loopback-network'})` reports denied).
- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS** (`cd packages/engine && npx vitest run src/daw && npx tsc -b`).
- [ ] **Step 5: Commit** `Motor: DAW bağlantı işçisi`.

### Task 8: Domain — the DAW source

**Files:**
- Modify: `apps/web/src/domain/workspace.ts`, `apps/web/src/domain/catalog.ts` (only if a `daw` device type entry is the cleanest way to give `jacksOf` its jacks; otherwise `jacksOf` handles `type === 'daw'` like `upload`)
- Create: `apps/web/src/domain/daw.ts` (`DAW_DEVICE_ID = 'daw'`, `dawChannelCount(ws: Workspace): number`, `dawJacks(n: number): JackSpec[]` — ids `D1`…, labels `DAW 1`…)
- Test: `apps/web/src/domain/daw.test.ts`, `apps/web/src/domain/workspace.test.ts` (update the `SOON_SOURCES` tests)

**Interfaces:**
- `SOON_SOURCES` becomes `[]`; `EXCLUSIVE = ['builtin','upload','daw']`; `sourceDevices` returns `{ id: 'daw', type: 'daw', label: 'DAW' }`; `isSourceEnd` includes `daw:`; `wireSource`: DAW like upload (`plugInOrder(ws, sourceOutputs(ws))`); `shareSource` works unchanged through `sourceOutputs`. `mixerStartup` stays `plain` for DAW. `withoutSoonSources` keeps working (no-op).
- [ ] **Step 1: Failing tests:** `dawChannelCount: CL5 + 3 Rio3224 = 96`, `X32 only = 32`, `two CL5 with 5 Rio = 144 (cap)`, `no mixer = 32`; `toggleSource daw removes builtin and upload and their cables`; `daw with one Rio: DAW 1..32 → Rio IN 1..32`; `daw with X32 only: DAW n → X32 IN n`; `daw with CL5+Rio+X32: through splitter, A n → Rio, B n → X32`; `moved DAW cable is kept when a device is added`; `old project with sources ['daw'] now keeps daw` (replace the old test expecting `['silent']`).
- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS** (`cd apps/web && npx vitest run src/domain`).
- [ ] **Step 5: Commit** `Panel: DAW kaynağı seçilebilir, kanallar kendiliğinden bağlanır`.

### Task 9: Panel — connection control, Safari bridge, player, CSP

**Files:**
- Create: `apps/web/src/daw/bridge.ts` (`openBridge(): Window | null` — `window.open('http://127.0.0.1:47410/bridge','avbridge','width=280,height=120')`; `listenBridge(relay: (hubPort: number, data: ArrayBuffer|string) => void): () => void` — accepts `message` events only from origins `http://127.0.0.1:47410`…`47419` with `data.av === 'daw'`), `apps/web/src/daw/useDaw.ts` (hook: starts/stops engine DAW link when the `daw` source is selected; `direct` = not Safari (feature test: try direct first, fall back on `needBridge`); exposes `{ status, hubs, channels, names, connect(), openBridge() }`)
- Create: `apps/web/src/screens/workspace/DawStatus.tsx` (dot + `daw.status.*` label + `Bağlan` / `Köprüyü aç` button when needed)
- Modify: `apps/web/src/screens/workspace/AudioHost.tsx` (mount `useDaw`), `PlayerBar.tsx` (disabled when DAW), `apps/web/src/screens/SetupSteps.tsx` (DAW option enabled; `DawStatus` next to it), jack labels (`DAW 5 · Kick In` from `names`) where source jacks are listed (`JackBoard.tsx`), `apps/web/src/i18n/tr.json` + `en.json`, `apps/web/vercel.json` CSP `connect-src` + `ws://127.0.0.1:47410 … ws://127.0.0.1:47419 http://127.0.0.1:47410 … http://127.0.0.1:47419` (each port listed), `apps/web/src/legal/privacy.ts` (one line TR/EN: DAW audio stays on this computer)
- Test: `apps/web/src/daw/bridge.test.ts`, `apps/web/src/screens/workspace/dawStatus.test.tsx`

**Interfaces:**
- i18n keys: `daw.status.off|searching|connected|denied|needBridge` (`Kapalı`, `Eklenti aranıyor`, `Bağlı · {{n}} kanal`, `İzin gerekiyor`, `Köprü kapalı`), `daw.connect` (`Bağlan`), `daw.openBridge` (`Köprüyü aç`); EN equivalents.
- Chrome permission: `connect()` (button click) calls `startDaw({direct:true})` inside the gesture so LNA prompts.
- [ ] **Step 1: Failing tests:** `bridge: message from https://evil.example is ignored`, `bridge: message from 127.0.0.1:47413 with av:'daw' is relayed`, `DawStatus shows Bağlı · 3 kanal`, `needBridge shows Köprüyü aç and clicking opens the bridge window`, `player buttons disabled when daw selected`, `jack label shows DAW name`, `i18n keys identical in tr/en` (existing test).
- [ ] **Step 2: FAIL.** **Step 3: Implement.** **Step 4: PASS** + `npx tsc -b && pnpm lint && pnpm build`.
- [ ] **Step 5: Commit** `Panel: DAW bağlantı durumu, Safari köprüsü, CSP`.

### Task 10: Fake hub, e2e and performance

**Files:**
- Create: `apps/web/e2e/fakeHub.mjs` (Node: speaks the exact hub protocol on 47410; `--channels=N --seconds=S`; sends 1 kHz sines at −18 dBFS with names `Fake N`; serves `/hello` and `/bridge` like Task 2)
- Modify: `apps/web/e2e/panel.mjs` (new steps: select DAW, start fake hub with 8 channels, status shows `Bağlı · 8 kanal`, Rio IN 1 SIG LED lights; stop hub → status `Eklenti aranıyor`), `scripts/perf/measure.mjs` (`--daw=72`: 72-channel fake hub, 60 s, report main-thread %, worker %, dropouts from worklet underrun counter), `.github/workflows/ci.yml` (nothing new needed if panel.mjs starts the fake hub itself)
- Test: the e2e itself.

- [ ] **Step 1:** Run `node apps/web/e2e/panel.mjs` → new steps FAIL before wiring, PASS after (CSP build note from handoff: dev mode for steps that need it).
- [ ] **Step 2:** `node scripts/perf/measure.mjs --daw=72` → budget from spec §6.4: main thread +≤2 %, DAW worker ≤10 % of one core, 0 underruns in 60 s. Save `docs/perf/2026-12-xx-daw.json`.
- [ ] **Step 3:** 10-minute soak `--daw=72 --seconds=600`: 0 underruns, fill stays 60±10 ms.
- [ ] **Step 4: Commit** `DAW: sahte hub, tarayıcı turu ve ölçüm`; merge site parts to main per workflow; update `docs/handoff.md` "Şu an", `docs/roadmap.md` D1, `docs/device-contract.md` untouched.

### Task 11: Real-machine test on Mert's computers (phase 0/1 acceptance)

Not code; done with a Remote Control session on Mert's Mac (and later Windows), never by asking Mert to type commands.
- [ ] **Step 1:** Download the CI artifacts; on the Mac copy `.component` and `.vst3` into `~/Library/Audio/Plug-Ins/…`, remove quarantine (`xattr -dr com.apple.quarantine`), ad-hoc sign (`codesign -s - --force --deep`).
- [ ] **Step 2:** Mert opens Logic and Reaper, puts audiovibe Send on 1 track then 8+ tracks; site open in Chrome, Safari (bridge), Firefox. Record: loads in both DAWs, status per browser, Safari bridge in background ≥ 10 min without dropouts, perceived latency, DAW CPU change.
- [ ] **Step 3:** Windows: same with Reaper (VST3) in Chrome/Edge/Firefox.
- [ ] **Step 4:** Write results to `docs/daw-deneme-sonuclari.md`; if the Safari bridge fails the 10 min test, stop and ask Mert about the WebRTC fallback (spec §4).
