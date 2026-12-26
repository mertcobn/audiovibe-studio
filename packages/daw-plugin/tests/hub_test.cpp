#include <doctest/doctest.h>
#include "Frame.h"
#include "Hub.h"
#include "net_util.h"

#include <atomic>
#include <cmath>
#include <thread>
#include <map>
#include <unistd.h>

namespace {
std::vector<float> sine(double f, double rate, size_t n, size_t from = 0, float amp = 0.5f) {
  std::vector<float> v(n);
  for (size_t i = 0; i < n; ++i) v[i] = amp * (float)std::sin(2 * M_PI * f * (i + from) / rate);
  return v;
}

// Writes `total` samples in DAW-sized blocks starting at DAW position `pos` (-1: no position).
// rate > 0: paced like a real DAW (one block per block duration).
void feed(Slot* s, const std::vector<float>& x, int64_t pos, int block = 512, double rate = 0) {
  auto next = std::chrono::steady_clock::now();
  for (size_t i = 0; i < x.size(); i += block) {
    const int n = (int)std::min<size_t>(block, x.size() - i);
    while (!s->write(x.data() + i, n, pos < 0 ? -1 : pos + (int64_t)i)) std::this_thread::sleep_for(std::chrono::milliseconds(1));
    if (rate > 0) {
      next += std::chrono::microseconds((int64_t)(n * 1e6 / rate));
      std::this_thread::sleep_until(next);
    }
  }
}

struct Received {
  std::map<int, std::vector<int16_t>> byChannel;  // concatenated samples per channel, from the first frame on
  std::vector<FrameHeader> headers;
  std::vector<std::vector<uint8_t>> channels;
  std::vector<std::string> texts;
  std::vector<std::chrono::steady_clock::time_point> at;  // arrival of each frame
};

// Collects frames for `ms` milliseconds.
Received collect(int sock, int ms) {
  Received r;
  const auto end = std::chrono::steady_clock::now() + std::chrono::milliseconds(ms);
  timeval tv{0, 100000};
  setsockopt(sock, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
  std::vector<uint8_t> buf;
  while (std::chrono::steady_clock::now() < end) {
    const int op = readFrame(sock, buf);
    if (op == 1) r.texts.emplace_back(buf.begin(), buf.end());
    if (op != 2) continue;
    FrameHeader h;
    std::vector<uint8_t> ch;
    std::vector<int16_t> d;
    REQUIRE(decodeFrame(buf.data(), buf.size(), h, ch, d));
    r.headers.push_back(h);
    r.at.push_back(std::chrono::steady_clock::now());
    r.channels.push_back(ch);
    for (size_t c = 0; c < ch.size(); ++c) {
      auto& v = r.byChannel[ch[c]];
      v.insert(v.end(), d.begin() + c * h.frames, d.begin() + (c + 1) * h.frames);
    }
  }
  return r;
}
}  // namespace

TEST_CASE("two slots write the same pos: one frame holds both channels sample-aligned") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 0;
  b->channel = 5;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  auto x = sine(440, 44100, 22050);
  std::thread ta([&] { feed(a, x, 1000); });
  std::thread tb([&] { feed(b, x, 1000); });
  ta.join();
  tb.join();
  auto r = collect(s, 800);
  REQUIRE(r.byChannel.count(0));
  REQUIRE(r.byChannel.count(5));
  bool both = false;
  for (auto& ch : r.channels) both = both || ch.size() == 2;
  CHECK(both);
  const auto& c0 = r.byChannel[0];
  const auto& c5 = r.byChannel[5];
  const size_t n = std::min(c0.size(), c5.size());
  CHECK(n > 10000);
  int maxDiff = 0;
  for (size_t i = 0; i < n; ++i) maxDiff = std::max(maxDiff, std::abs(c0[i] - c5[i]));
  CHECK(maxDiff <= 2);  // dither only
  hub->detach(a);
  hub->detach(b);
  close(s);
}

TEST_CASE("slot silent 0.5 s is left out of frames") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 1;
  b->channel = 2;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  auto x = sine(440, 44100, 44100);
  std::vector<float> zeros(44100, 0.0f);
  std::thread ta([&] { feed(a, x, 0); });
  std::thread tb([&] { feed(b, zeros, 0); });
  ta.join();
  tb.join();
  auto r = collect(s, 800);
  REQUIRE(r.channels.size() > 10);
  // The last frames carry only channel 1.
  CHECK(r.channels.back() == std::vector<uint8_t>{1});
  hub->detach(a);
  hub->detach(b);
  close(s);
}

TEST_CASE("same channel twice: the later one is inUse and not sent") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 3;
  b->channel = 3;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  auto x = sine(440, 44100, 8820);
  std::vector<float> y(8820, 0.25f);
  std::thread ta([&] { feed(a, x, 0); });
  std::thread tb([&] { feed(b, y, 0); });
  ta.join();
  tb.join();
  CHECK(waitFor([&] { return b->inUse.load(); }));
  CHECK_FALSE(a->inUse.load());
  auto r = collect(s, 500);
  for (auto& ch : r.channels) CHECK(ch.size() <= 1);
  hub->detach(a);
  CHECK(waitFor([&] { return !b->inUse.load(); }));  // freed channel goes to the other one
  hub->detach(b);
  close(s);
}

TEST_CASE("instance removed mid-stream") {
  auto hub = Hub::acquire();
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  auto x = sine(440, 48000, 256);
  for (int i = 0; i < 1000; ++i) {
    Slot* a = hub->attach();
    a->channel = i % 144;
    a->write(x.data(), 256, i * 256);
    if (i % 7 == 0) std::this_thread::sleep_for(std::chrono::microseconds(500));
    hub->detach(a);
  }
  CHECK(true);
  close(s);
}

TEST_CASE("rate change rebuilds resampler") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  a->channel = 7;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  Received r;
  std::thread reader([&] { r = collect(s, 2500); });  // read while writing: a client that lags 200 ms loses frames
  a->prepare(48000, 512);
  feed(a, sine(1000, 48000, 24000), -1, 512, 48000);
  a->prepare(96000, 512);
  feed(a, sine(1000, 96000, 96000), -1, 512, 96000);
  reader.join();
  const auto& v = r.byChannel[7];
  REQUIRE(v.size() > 44100);
  // The 96 kHz part, converted to 44.1 kHz, is still 1 kHz.
  const size_t from = v.size() - 30000, n = 26000;
  size_t crossings = 0;
  for (size_t i = from + 1; i < from + n; ++i) if ((v[i - 1] < 0) != (v[i] < 0)) ++crossings;
  CHECK(crossings / 2.0 / (n / 44100.0) == doctest::Approx(1000).epsilon(0.01));
  CHECK_FALSE(a->unsupported.load());
  a->prepare(192000, 512);
  CHECK(a->unsupported.load());
  hub->detach(a);
  close(s);
}

TEST_CASE("pos missing uses own counter, and a stopped transport (same pos) keeps flowing") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  a->channel = 9;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  auto x = sine(1000, 44100, 22050);
  for (size_t i = 0; i < x.size(); i += 441)  // same DAW position every block
    while (!a->write(x.data() + i, 441, 5000)) std::this_thread::sleep_for(std::chrono::milliseconds(1));
  auto r = collect(s, 800);
  const auto& v = r.byChannel[9];
  CHECK(v.size() >= 20000);
  size_t crossings = 0;
  for (size_t i = 1; i < v.size(); ++i) if ((v[i - 1] < 0) != (v[i] < 0)) ++crossings;
  CHECK(crossings / 2.0 / (v.size() / 44100.0) == doctest::Approx(1000).epsilon(0.02));
  hub->detach(a);
  close(s);
}

TEST_CASE("meta text lists channel names; acquire twice returns the same hub; dropping both stops it") {
  int port;
  {
    auto h1 = Hub::acquire();
    auto h2 = Hub::acquire();
    CHECK(h1.get() == h2.get());
    port = h1->port();
    Slot* a = h1->attach();
    a->channel = 4;
    a->setName("Kick In", 0xff0000);
    int s = upgrade(port, "https://audiovibe.dev");
    auto r = collect(s, 400);
    bool found = false;
    for (auto& t : r.texts) found = found || (t.find("\"ch\":4") != std::string::npos && t.find("Kick In") != std::string::npos && t.find("#ff0000") != std::string::npos);
    CHECK(found);
    h1->detach(a);
    close(s);
  }
  int s = dial(port);
  CHECK(s < 0);
  if (s >= 0) close(s);
}

TEST_CASE("/hello while streaming to a client answers (no lock-order deadlock)") {
  auto hub = Hub::acquire();
  std::vector<Slot*> slots;
  for (int c = 0; c < 72; ++c) { slots.push_back(hub->attach()); slots.back()->channel = c; }
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  std::atomic<bool> go{true};
  std::thread daw([&] {
    auto x = sine(1000, 44100, 441);
    int64_t pos = 0;
    while (go) {
      for (Slot* sl : slots) sl->write(x.data(), 441, pos);
      pos += 441;
      std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }
  });
  std::thread reader([&] { collect(s, 1500); });
  for (int i = 0; i < 40; ++i) CHECK(get(hub->port(), "/hello", "https://audiovibe.dev").find("\"instances\":72") != std::string::npos);
  go = false;
  daw.join();
  reader.join();
  for (Slot* sl : slots) hub->detach(sl);
  close(s);
}

TEST_CASE("a slot that starts while the transport is stopped is heard at once") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  a->channel = 1;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  std::atomic<bool> go{true};
  Slot* b = nullptr;
  std::thread daw([&] {
    auto x = sine(1000, 44100, 441);
    const auto t0 = std::chrono::steady_clock::now();
    auto next = t0;
    while (go) {
      a->write(x.data(), 441, 5000);  // stopped: the same position every block
      if (!b && std::chrono::steady_clock::now() - t0 > std::chrono::milliseconds(1000)) { b = hub->attach(); b->channel = 2; }
      if (b) b->write(x.data(), 441, 5000);
      next += std::chrono::milliseconds(10);
      std::this_thread::sleep_until(next);
    }
  });
  std::this_thread::sleep_for(std::chrono::milliseconds(1100));
  auto r = collect(s, 800);
  go = false;
  daw.join();
  CHECK(r.byChannel[2].size() >= 20000);
  hub->detach(a);
  hub->detach(b);
  close(s);
}

TEST_CASE("a track rendered up to 40 ms after the others (Reaper anticipative FX) arrives whole, not with holes") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 0;
  b->channel = 1;
  a->playing = true;  // the DAW plays: positions are real
  b->playing = true;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  const int64_t P = 50000;
  auto x = sine(440, 44100, 44100);  // 1 s
  std::thread ta([&] { feed(a, x, P, 1024, 44100); });
  std::thread tb([&] {
    // Each block of B comes 0-40 ms after A's, in order (another render thread).
    const auto t0 = std::chrono::steady_clock::now();
    auto last = t0;
    for (size_t i = 0; i < x.size(); i += 1024) {
      const int n = (int)std::min<size_t>(1024, x.size() - i);
      const auto due = t0 + std::chrono::microseconds((int64_t)(i * 1e6 / 44100)) +
                       std::chrono::milliseconds(i == 0 ? 40 : (int)((i / 1024 * 37) % 41));
      last = std::max(last, due);
      std::this_thread::sleep_until(last);
      while (!b->write(x.data() + i, n, P + (int64_t)i)) std::this_thread::sleep_for(std::chrono::milliseconds(1));
    }
  });
  auto r = collect(s, 1600);
  ta.join();
  tb.join();
  // A is on time. B went through the same converter, so wherever A has the sine, B must have the same
  // samples at the same positions (dither aside), not zeros where its late blocks were cut away.
  std::map<int64_t, int> av, bv;
  size_t ka = 0, kb = 0;
  for (size_t f = 0; f < r.headers.size(); ++f) {
    const auto& h = r.headers[f];
    for (auto c : r.channels[f]) {
      auto& dst = c == 0 ? av : bv;
      auto& src = r.byChannel[c];
      auto& k = c == 0 ? ka : kb;
      for (int i = 0; i < h.frames; ++i, ++k) dst[(int64_t)h.pos + i] = src[k];
    }
  }
  size_t checked = 0, wrong = 0;
  for (auto [p, v] : av) {
    if (std::abs(v) < 2000) continue;  // A's loud samples only
    ++checked;
    auto it = bv.find(p);
    if (it == bv.end() || std::abs(it->second - v) > 3) ++wrong;
  }
  CHECK(checked > 30000);
  CHECK(wrong == 0);
  hub->detach(a);
  hub->detach(b);
}

TEST_CASE("a track that stops writing (bypassed, DAW stopped rendering it) does not hold the others") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 0;
  b->channel = 1;
  a->playing = true;
  b->playing = true;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  auto x = sine(440, 44100, 44100);  // 1 s
  auto y = sine(440, 44100, 8820);   // 0.2 s, then nothing
  std::thread ta([&] { feed(a, x, 1000, 512, 44100); });
  std::thread tb([&] { feed(b, y, 1000, 512, 44100); });
  auto r = collect(s, 1400);
  ta.join();
  tb.join();
  // A keeps flowing: all but its last ~10 ms are sent within the collection window.
  CHECK(r.byChannel[0].size() > 44100 - 2 * 220 - 4410);
  hub->detach(a);
  hub->detach(b);
}

TEST_CASE("the hub's thread runs above normal programs (a busy computer must not make it late)") {
  auto hub = Hub::acquire();
#if defined(__linux__)
  if (geteuid() == 0) CHECK(waitFor([&] { return hub->priorityRaised(); }));  // Linux needs the right to
#else
  CHECK(waitFor([&] { return hub->priorityRaised(); }));
#endif
}

namespace {
// Writes x at DAW positions from..from+len, paced in 1024-sample blocks starting at t0 + delay.
void feedAt(Slot* s, const std::vector<float>& x, int64_t from, std::chrono::steady_clock::time_point t0) {
  for (size_t i = 0; i < x.size(); i += 1024) {
    const int n = (int)std::min<size_t>(1024, x.size() - i);
    std::this_thread::sleep_until(t0 + std::chrono::microseconds((int64_t)(i * 1e6 / 44100)));
    while (!s->write(x.data() + i, n, from + (int64_t)i)) std::this_thread::sleep_for(std::chrono::milliseconds(1));
  }
}
}  // namespace

TEST_CASE("loop: the end of the region is sent whole on every track, though one renders 80 ms later, and a short loop plays again") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 0;
  b->channel = 1;
  a->playing = true;
  b->playing = true;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  // region 100000..122050 (0.5 s), then the loop wraps to 100000 again
  const int64_t S = 100000;
  auto x = sine(440, 44100, 22050 * 2);
  std::vector<float> first(x.begin(), x.begin() + 22050), again(x.begin(), x.begin() + 22050);
  auto t0 = std::chrono::steady_clock::now();
  auto play = [&](Slot* sl, std::chrono::milliseconds lag) {
    feedAt(sl, first, S, t0 + lag);
    feedAt(sl, again, S, t0 + lag + std::chrono::milliseconds(500));
  };
  std::thread ta([&] { play(a, std::chrono::milliseconds(0)); });
  std::thread tb([&] { play(b, std::chrono::milliseconds(80)); });
  auto r = collect(s, 1700);
  ta.join();
  tb.join();
  // Per channel: the last loud sample before the wrap (the region's end must be whole), and the loud samples
  // after it (a loop shorter than a second must play again, not stall).
  for (int ch : {0, 1}) {
    int64_t lastBeforeWrap = -1, after = 0, prevPos = -1;
    size_t k = 0;
    bool wrapped = false;
    for (size_t f = 0; f < r.headers.size(); ++f) {
      const auto& h = r.headers[f];
      if (prevPos >= 0 && (int64_t)h.pos < prevPos) wrapped = true;
      prevPos = (int64_t)h.pos;
      for (size_t c = 0; c < r.channels[f].size(); ++c) {
        if (r.channels[f][c] != ch) continue;
        for (int i = 0; i < h.frames; ++i, ++k) {
          if (std::abs(r.byChannel[ch][k]) <= 100) continue;
          if (wrapped) ++after;
          else lastBeforeWrap = (int64_t)h.pos + i;
        }
      }
    }
    CHECK_MESSAGE(lastBeforeWrap > S + 22050 - 2 * 220 - 64, "channel ", ch, " ends at ", lastBeforeWrap);
    CHECK_MESSAGE(after > 18000, "channel ", ch, " after the wrap: ", after);
  }
  hub->detach(a);
  hub->detach(b);
}

TEST_CASE("a track that stops writing in mid-play holds the others for at most ~60 ms") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->channel = 0;
  b->channel = 1;
  a->playing = true;
  b->playing = true;
  int s = upgrade(hub->port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return hub->connected(); }));
  auto x = sine(440, 44100, 44100);
  std::vector<float> y(x.begin(), x.begin() + 13230);  // B stops after 0.3 s (bypassed)
  auto t0 = std::chrono::steady_clock::now();
  std::thread ta([&] { feedAt(a, x, 0, t0); });
  std::thread tb([&] { feedAt(b, y, 0, t0); });
  auto r = collect(s, 1300);
  ta.join();
  tb.join();
  REQUIRE(r.at.size() > 100);
  double worst = 0;
  for (size_t i = 1; i < r.at.size(); ++i) worst = std::max(worst, std::chrono::duration<double, std::milli>(r.at[i] - r.at[i - 1]).count());
  CHECK(worst < 75);
  hub->detach(a);
  hub->detach(b);
}

namespace {
// The channel the hub gave a slot, once it settles.
int settled(Slot* s, int want) {
  waitFor([&] { return s->channel.load() == want; });
  return s->channel.load();
}
}  // namespace

TEST_CASE("auto channel: instances number themselves in the order they open (Logic: no track number)") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  Slot* c = hub->attach();
  for (Slot* s : {a, b, c}) s->prepare(48000, 512);
  CHECK(settled(a, 0) == 0);
  CHECK(settled(b, 1) == 1);
  CHECK(settled(c, 2) == 2);
  hub->detach(a);
  hub->detach(b);
  hub->detach(c);
}

TEST_CASE("auto channel: the DAW's track number wins (VST3 channel index), others take the lowest free") {
  auto hub = Hub::acquire();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  a->hostIndex = 4;  // track 5
  for (Slot* s : {a, b}) s->prepare(48000, 512);
  CHECK(settled(a, 4) == 4);
  CHECK(settled(b, 0) == 0);
  // the track is moved to position 2 in the DAW: it follows
  a->hostIndex = 1;
  CHECK(settled(a, 1) == 1);
  CHECK(b->channel.load() == 0);
  hub->detach(a);
  hub->detach(b);
}

TEST_CASE("auto channel: a channel picked by hand is kept and auto ones go around it; no two share a number") {
  auto hub = Hub::acquire();
  Slot* m = hub->attach();
  Slot* a = hub->attach();
  Slot* b = hub->attach();
  m->autoChannel = false;
  m->channel = 0;
  a->hostIndex = 0;  // wants 1, which the hand-picked one has
  b->hostIndex = 0;  // the same DAW number again
  for (Slot* s : {m, a, b}) s->prepare(48000, 512);
  const int ca = settled(a, 1), cb = settled(b, 2);
  CHECK(m->channel.load() == 0);
  CHECK(ca != 0);
  CHECK(cb != 0);
  CHECK(ca != cb);
  CHECK_FALSE(a->inUse.load());
  CHECK_FALSE(b->inUse.load());
  hub->detach(m);
  hub->detach(a);
  hub->detach(b);
}

TEST_CASE("auto channel: a number restored from the DAW project is kept, even before that instance is prepared") {
  auto hub = Hub::acquire();
  Slot* restored = hub->attach();
  restored->channel = 2;  // saved in the project (auto), its prepare comes later
  Slot* b = hub->attach();
  Slot* c = hub->attach();
  Slot* d = hub->attach();
  for (Slot* s : {b, c, d}) s->prepare(48000, 512);
  CHECK(settled(b, 0) == 0);
  CHECK(settled(c, 1) == 1);
  CHECK(settled(d, 3) == 3);  // 2 is the restored one's
  restored->prepare(48000, 512);
  std::this_thread::sleep_for(std::chrono::milliseconds(50));
  CHECK(restored->channel.load() == 2);
  hub->detach(restored);
  hub->detach(b);
  hub->detach(c);
  hub->detach(d);
}
