#include "Hub.h"

#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <chrono>
#include <cmath>
#include <deque>
#include <map>
#include <thread>
#include <vector>

#if defined(__APPLE__)
#include <pthread.h>
#include <pthread/qos.h>
#elif defined(_WIN32)
#ifndef NOMINMAX
#define NOMINMAX
#endif
#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#else
#include <pthread.h>
#include <sched.h>
#endif

#include "Dither.h"
#include "Frame.h"
#include "Resampler.h"
#include "WsServer.h"

namespace {
constexpr int64_t kSilenceHold = 22050;   // 0.5 s at 44.1 kHz
constexpr int64_t kSlack = kFrameSamples; // a slot that starts while stopped joins this far after the cursor
// The DAW renders tracks on several threads and ahead of time (Reaper's anticipative FX): one track's block
// can come tens of ms after another's for the same position. A frame is cut only when every live track has
// reached its end, or when the furthest track is this far ahead (a stuck track must not hold the rest).
constexpr int64_t kMaxWait = 6615;         // 150 ms (the browser holds 150 ms: liveBuffer.ts TARGET_MS)
// After a (re)start the first frame waits this long, so tracks whose first block comes a little later are in it.
constexpr int64_t kStartHold = 4410;       // 100 ms
// A track that wrote nothing for 3 of its blocks, and at least this long (transport off, plugin removed, the
// DAW not rendering it), is not waited for.
constexpr auto kStale = std::chrono::milliseconds(60);
constexpr int64_t kJump = 44100;          // further than this from the cursor: start over there
constexpr float kSilent = 1.0f / 65536;   // below one 16-bit step

std::mutex gMu;
std::weak_ptr<Hub> gHub;

std::string jsonEscape(const std::string& s) {
  std::string o;
  for (char c : s) {
    if (c == '"' || c == '\\') { o += '\\'; o += c; }
    else if ((unsigned char)c < 0x20) { char b[8]; snprintf(b, sizeof b, "\\u%04x", c); o += b; }
    else o += c;
  }
  return o;
}
}  // namespace

void Slot::setName(std::string name, uint32_t rgb) {
  std::lock_guard<std::mutex> g(nameMu_);
  name_ = std::move(name);
  rgb_ = rgb;
  nameDirty_ = true;
}

void Slot::prepare(double rate, int) {
  rate_ = rate;
  unsupported = rate < kMinRate || rate > kMaxRate;
  ready_ = true;
}

bool Slot::write(const float* left, int n, int64_t pos) {
  if (n <= 0 || unsupported.load(std::memory_order_relaxed)) return true;
  if (samples_.freeSpace() < (size_t)n || markers_.freeSpace() < 1) return false;
  samples_.push(left, (size_t)n);
  const Marker m{pos, (uint32_t)n, (float)rate_.load(std::memory_order_relaxed)};
  markers_.push(&m, 1);
  return true;
}

struct Hub::Impl {
  // Hub-thread state of one slot.
  struct Track {
    Slot* slot;
    std::unique_ptr<Resampler> rs;
    float rate = 0;
    int64_t lastRaw = INT64_MIN;
    double nextOut = 0;    // expected 44.1 kHz position of the next block
    bool started = false;
    int64_t start = 0;     // 44.1 kHz position of pending[0]
    std::deque<float> pending;
    int64_t lastLoud = INT64_MIN / 2;
    std::chrono::steady_clock::time_point lastIn{};  // when the DAW last wrote a block
    std::chrono::steady_clock::duration block{};      // the DAW's last block, as time
    // After a seek or loop: the new part, kept apart until every track has left the old one (each track
    // jumps on its own render thread, so the others may still be sending the old part's end).
    struct Seg {
      int64_t start;
      std::deque<float> s;
      int64_t lastLoud;
    };
    std::deque<Seg> next;
  };

  bool live(Slot* slot, const Track& t) const {
    return t.started && sends(slot) && now - t.lastIn < std::max<std::chrono::steady_clock::duration>(kStale, 3 * t.block);
  }

  WsServer server;
  std::mutex mu;  // slots/tracks list; held by the hub thread for a whole tick
  std::vector<std::unique_ptr<Slot>> slots;
  /** slots.size(), read by /hello on the server's IO thread without the hub lock (lock order). */
  std::atomic<size_t> instances{0};
  std::map<Slot*, Track> tracks;
  uint64_t nextOrder = 0;
  std::atomic<bool> running{true};
  std::atomic<bool> raised{false};
  std::atomic<bool> metaDirty{true};
  std::thread thread;
  int64_t cursor = 0;
  bool cursorSet = false;
  bool holding = false;  // the cursor was just (re)set: wait kStartHold before the first frame
  uint16_t seq = 0;
  Dither dither;
  std::chrono::steady_clock::time_point now{};
  std::vector<float> in, out;

  void drain(Track& t) {
    Slot& s = *t.slot;
    Slot::Marker m;
    while (s.markers_.pop(&m, 1)) {
      t.lastIn = now;
      t.block = std::chrono::duration_cast<std::chrono::steady_clock::duration>(std::chrono::duration<double>(m.n / (double)m.rate));
      in.resize(m.n);
      s.samples_.pop(in.data(), m.n);
      if (m.rate != t.rate || !t.rs) {
        // New DAW rate: new converter; the timeline continues where it was (see the jump check below).
        t.rs = std::make_unique<Resampler>(m.rate, 44100);
        t.rate = m.rate;
      }
      // Where this block sits on the 44.1 kHz timeline: the DAW position if it moves, else continue.
      const bool moving = m.pos >= 0 && m.pos != t.lastRaw;
      double at = moving ? (double)m.pos * 44100.0 / m.rate : t.nextOut;
      if (t.started && std::fabs(at - t.nextOut) > 64) {  // seek, loop, rate change: a new part
        t.rs->reset();
        t.next.push_back({(int64_t)std::llround(at), {}, INT64_MIN / 2});
        t.nextOut = at;
      } else if (!t.started) {
        // Stopped transport or no position: positions mean nothing, so join the others where the hub
        // is now (a track switched on while stopped is heard at once, not dropped behind the cursor).
        if (cursorSet && (m.pos < 0 || !s.playing.load(std::memory_order_relaxed))) at = (double)(cursor + kSlack);
        t.started = true;
        t.start = (int64_t)std::llround(at);
        t.nextOut = at;
      }
      t.lastRaw = m.pos;
      t.nextOut += m.n * 44100.0 / m.rate;
      out.resize(m.n * 44100 / (size_t)std::max(1.0f, m.rate) + 64);
      const size_t k = t.rs->process(in.data(), m.n, out.data(), out.size());
      auto& dst = t.next.empty() ? t.pending : t.next.back().s;
      int64_t& loud = t.next.empty() ? t.lastLoud : t.next.back().lastLoud;
      const int64_t end = (t.next.empty() ? t.start : t.next.back().start) + (int64_t)dst.size();
      for (size_t i = 0; i < k; ++i) {
        if (std::fabs(out[i]) >= kSilent) loud = end + (int64_t)i;
        dst.push_back(out[i]);
      }
    }
  }

  void resolveChannels() {
    std::map<int, Slot*> owner;
    std::vector<Slot*> byOrder;
    for (auto& s : slots) byOrder.push_back(s.get());
    std::sort(byOrder.begin(), byOrder.end(), [](Slot* a, Slot* b) { return a->order_ < b->order_; });
    numberAuto(byOrder);
    for (Slot* s : byOrder) {
      const int ch = s->channel.load();
      const bool taken = ch >= 0 && owner.count(ch);
      if (ch >= 0 && !taken) owner[ch] = s;
      if (s->inUse.exchange(taken) != taken) metaDirty = true;
    }
  }

  // Auto channels: hand-picked numbers and those of instances not prepared yet (their saved number, the DAW
  // is still loading the project) are kept; each ready auto instance, in the order they opened, takes the
  // DAW's track number if free, else keeps its own if free, else the lowest free. No two share a number.
  void numberAuto(const std::vector<Slot*>& byOrder) {
    std::vector<bool> taken(kMaxChannel + 1, false);
    auto fixed = [](Slot* s) { return !s->autoChannel || !s->ready_; };
    for (Slot* s : byOrder) {
      const int ch = s->channel.load();
      if (fixed(s) && ch >= 0 && ch <= kMaxChannel) taken[(size_t)ch] = true;
    }
    for (Slot* s : byOrder) {
      if (fixed(s)) continue;
      const int host = s->hostIndex.load(), own = s->channel.load();
      auto freeAt = [&](int c) { return c >= 0 && c <= kMaxChannel && !taken[(size_t)c]; };
      int ch = freeAt(host) ? host : freeAt(own) ? own : -1;
      for (int c = 0; ch < 0 && c <= kMaxChannel; ++c)
        if (!taken[(size_t)c]) ch = c;
      if (ch < 0) continue;  // all 144 taken
      taken[(size_t)ch] = true;
      if (s->channel.exchange(ch) != ch) metaDirty = true;
    }
  }

  bool sends(Slot* s) const {
    const int ch = s->channel.load();
    return ch >= 0 && ch <= kMaxChannel && !s->inUse && !s->unsupported;
  }

  void sendMeta() {
    std::string j = "{\"t\":\"meta\",\"channels\":[";
    bool first = true;
    for (auto& s : slots) {
      if (!sends(s.get())) continue;
      std::string name;
      uint32_t rgb;
      {
        std::lock_guard<std::mutex> g(s->nameMu_);
        name = s->name_;
        rgb = s->rgb_;
      }
      char color[8];
      snprintf(color, sizeof color, "#%06x", rgb & 0xffffff);
      j += std::string(first ? "" : ",") + "{\"ch\":" + std::to_string(s->channel.load()) + ",\"name\":\"" + jsonEscape(name) +
           "\",\"color\":\"" + color + "\"}";
      first = false;
    }
    server.broadcastText(j + "]}");
  }

  void tick() {
    std::lock_guard<std::mutex> g(mu);
    resolveChannels();
    now = std::chrono::steady_clock::now();
    int64_t maxEnd = INT64_MIN, minStart = INT64_MAX;
    bool playing = false;
    for (auto& [slot, t] : tracks) {
      drain(t);
      if (slot->nameDirty_.exchange(false)) metaDirty = true;
      playing = playing || slot->playing;
      if (!t.started || t.pending.empty()) continue;
      maxEnd = std::max(maxEnd, t.start + (int64_t)t.pending.size());
      minStart = std::min(minStart, t.start);
    }
    // How far every live, sent track still in this part has reached: frames up to there are whole.
    int64_t liveEnd = INT64_MAX;
    bool switching = false;
    int64_t ahead = 0;
    for (auto& [slot, t] : tracks) {
      if (!t.next.empty()) {
        switching = true;
        for (auto& g : t.next) ahead = std::max(ahead, (int64_t)g.s.size());
      } else if (live(slot, t)) {
        liveEnd = std::min(liveEnd, t.start + (int64_t)t.pending.size());
      }
    }
    if (metaDirty.exchange(false) && server.clients()) sendMeta();
    // A seek or loop: once no live track is left in the old part and it is sent (or the new part has waited
    // kMaxWait), every track starts its new part together, at once (it has been gathering meanwhile).
    if (switching && ((liveEnd == INT64_MAX && (maxEnd == INT64_MIN || !cursorSet || cursor + kFrameSamples > maxEnd)) || ahead > kMaxWait)) {
      int64_t from = INT64_MAX;
      for (auto& [slot, t] : tracks) {
        if (t.next.empty()) {  // gone quiet in the old part: it rejoins when it writes again
          t.pending.clear();
          t.started = false;
          continue;
        }
        t.pending = std::move(t.next.front().s);
        t.start = t.next.front().start;
        t.lastLoud = t.next.front().lastLoud;
        t.next.pop_front();
        from = std::min(from, t.start);
      }
      cursorSet = from != INT64_MAX;
      cursor = from;
      holding = false;
      return;
    }
    if (maxEnd == INT64_MIN) return;
    if (!cursorSet || cursor < minStart - kJump || cursor > maxEnd + kJump) {
      cursor = minStart;
      cursorSet = true;
      holding = true;
    }
    if (holding) {
      if (cursor + kStartHold > maxEnd) return;
      holding = false;
    }
    if (cursor < maxEnd - kMaxWait - kJump) cursor = maxEnd - kMaxWait - kFrameSamples;  // fell far behind
    static std::vector<int16_t> buf;
    while (cursor + kFrameSamples <= std::min(liveEnd, maxEnd) || cursor + kFrameSamples + kMaxWait <= maxEnd) {
      std::vector<uint8_t> chans;
      std::vector<const int16_t*> data;
      buf.assign((size_t)(kMaxChannel + 1) * kFrameSamples, 0);
      for (auto& [slot, t] : tracks) {
        // Drop what lies before the cursor (late or already sent).
        while (!t.pending.empty() && t.start < cursor) { t.pending.pop_front(); ++t.start; }
        const bool loud = cursor - t.lastLoud < kSilenceHold;
        slot->signal = loud;
        if (!sends(slot) || !t.started || !loud) {
          const size_t drop = (size_t)std::min<int64_t>(std::max<int64_t>(0, cursor + kFrameSamples - t.start), (int64_t)t.pending.size());
          t.pending.erase(t.pending.begin(), t.pending.begin() + drop);
          t.start += drop;
          continue;
        }
        const int ch = slot->channel.load();
        int16_t* dst = buf.data() + (size_t)chans.size() * kFrameSamples;
        for (int i = 0; i < kFrameSamples; ++i) {
          const int64_t at = cursor + i;
          float v = 0;
          if (at >= t.start && at - t.start < (int64_t)t.pending.size()) v = t.pending[(size_t)(at - t.start)];
          dst[i] = dither.toInt16(v);
        }
        const size_t drop = (size_t)std::min<int64_t>(std::max<int64_t>(0, cursor + kFrameSamples - t.start), (int64_t)t.pending.size());
        t.pending.erase(t.pending.begin(), t.pending.begin() + drop);
        t.start += drop;
        chans.push_back((uint8_t)ch);
        data.push_back(dst);
      }
      if (!chans.empty() && server.clients()) {
        FrameHeader h{(uint8_t)(playing ? kFlagPlaying : 0), (uint64_t)cursor, (uint16_t)kFrameSamples, seq++};
        const auto bytes = encodeFrame(h, chans, data);
        server.broadcastBinary(bytes.data(), bytes.size());
      }
      cursor += kFrameSamples;
    }
  }

  // Under a busy CPU (the DAW itself, a browser, other programs) a normal thread can wait tens of ms for a
  // core: frames then reach the browser in bursts and its buffer runs dry (crackle). The hub's work is a
  // few ms every 5 ms, so it runs above normal programs but below the DAW's real-time audio threads.
  static bool raisePriority() {
#if defined(__APPLE__)
    return pthread_set_qos_class_self_np(QOS_CLASS_USER_INTERACTIVE, 0) == 0;
#elif defined(_WIN32)
    return SetThreadPriority(GetCurrentThread(), THREAD_PRIORITY_HIGHEST) != 0;
#else
    sched_param sp{};
    sp.sched_priority = sched_get_priority_min(SCHED_FIFO);  // the lowest real-time level
    return pthread_setschedparam(pthread_self(), SCHED_FIFO, &sp) == 0;
#endif
  }

  void loop() {
    raised = raisePriority();
    auto next = std::chrono::steady_clock::now();
    while (running) {
      tick();
      next += std::chrono::milliseconds(5);
      std::this_thread::sleep_until(next);
      if (std::chrono::steady_clock::now() - next > std::chrono::milliseconds(100)) next = std::chrono::steady_clock::now();
    }
  }
};

Hub::Hub() : impl_(std::make_unique<Impl>()) {
  impl_->server.onClientOpen = [this] { impl_->metaDirty = true; };
  impl_->server.helloJson = [this] {
    // Never take the hub lock here: the server holds its own lock while it answers, and the hub
    // thread holds the hub lock while it broadcasts (which takes the server lock).
    const size_t n = impl_->instances.load();
    return "{\"app\":\"audiovibe-send\",\"v\":1,\"port\":" + std::to_string(impl_->server.port()) +
           ",\"instances\":" + std::to_string(n) + "}";
  };
  impl_->server.start();
  impl_->thread = std::thread([this] { impl_->loop(); });
}

Hub::~Hub() {
  impl_->running = false;
  impl_->thread.join();
  if (impl_->server.clients()) {
    const auto bytes = encodeFrame({kFlagClosing, (uint64_t)impl_->cursor, 0, impl_->seq}, {}, {});
    impl_->server.broadcastBinary(bytes.data(), bytes.size());
    std::this_thread::sleep_for(std::chrono::milliseconds(20));  // let the IO thread send it
  }
  impl_->server.stop();
}

std::shared_ptr<Hub> Hub::acquire() {
  std::lock_guard<std::mutex> g(gMu);
  auto h = gHub.lock();
  if (!h) {
    h = std::shared_ptr<Hub>(new Hub());
    gHub = h;
  }
  return h;
}

Slot* Hub::attach() {
  std::lock_guard<std::mutex> g(impl_->mu);
  impl_->slots.push_back(std::make_unique<Slot>());
  Slot* s = impl_->slots.back().get();
  s->order_ = impl_->nextOrder++;
  impl_->tracks[s] = Impl::Track{s};
  impl_->instances = impl_->slots.size();
  impl_->metaDirty = true;
  return s;
}

void Hub::detach(Slot* s) {
  std::lock_guard<std::mutex> g(impl_->mu);
  impl_->tracks.erase(s);
  auto& v = impl_->slots;
  v.erase(std::remove_if(v.begin(), v.end(), [s](auto& p) { return p.get() == s; }), v.end());
  impl_->instances = v.size();
  impl_->metaDirty = true;
}

int Hub::port() const { return impl_->server.port(); }

bool Hub::connected() const { return impl_->server.clients() > 0; }
bool Hub::priorityRaised() const { return impl_->raised; }
