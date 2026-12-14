// Reaper-like load on the real hub, for the browser measurement (scripts/perf/measure.mjs --hub=sim).
// N tracks at 48 kHz in 1024-sample blocks, rendered up to 200 ms ahead (anticipative FX) by a few render
// threads: each block of each track is written at a random moment of the render-ahead window, in order per
// track, and now and then one track stalls 80 ms (a busy CPU). Each track: 1 kHz −18 dBFS sine.
// The track threads run at real-time priority when allowed (a DAW's audio threads do); the hub's own
// thread is whatever the hub makes it. hubsim --channels=10 --seconds=60
#include "Hub.h"

#include <pthread.h>
#include <sched.h>

#include <atomic>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <random>
#include <thread>
#include <vector>

int main(int argc, char** argv) {
  int channels = 10, seconds = 60;
  for (int i = 1; i < argc; ++i) {
    if (!strncmp(argv[i], "--channels=", 11)) channels = atoi(argv[i] + 11);
    if (!strncmp(argv[i], "--seconds=", 10)) seconds = atoi(argv[i] + 10);
  }
  const double rate = 48000;
  const int block = 1024;
  const double blockMs = block * 1000.0 / rate;
  auto hub = Hub::acquire();
  std::vector<Slot*> slots;
  for (int c = 0; c < channels; ++c) {
    Slot* s = hub->attach();
    s->prepare(rate, block);
    s->setName("Sim " + std::to_string(c + 1), 0x808080);
    s->channel = c;
    s->playing = true;
    slots.push_back(s);
  }
  printf("hubsim port %d, %d channels\n", hub->port(), channels);
  fflush(stdout);
  const float amp = (float)std::pow(10.0, -18 / 20.0);
  std::atomic<bool> run{true};
  const auto t0 = std::chrono::steady_clock::now() + std::chrono::milliseconds(200);
  std::vector<std::thread> threads;
  for (int c = 0; c < channels; ++c) {
    threads.emplace_back([&, c] {
      sched_param sp{};
      sp.sched_priority = 50;
      pthread_setschedparam(pthread_self(), SCHED_FIFO, &sp);  // fails quietly without the right
      std::mt19937 rng(1234 + c);
      std::uniform_real_distribution<double> jitter(0, 200);  // render-ahead window, ms
      std::uniform_int_distribution<int> stall(0, 2000);
      std::vector<float> x(block);
      auto last = std::chrono::steady_clock::now();
      for (int64_t b = 0; run; ++b) {
        // Block b plays at t0 + b*blockMs; the DAW renders it somewhere in the 200 ms before that.
        double due = b * blockMs - jitter(rng);
        if (stall(rng) == 0) due += 80;
        auto at = t0 + std::chrono::microseconds((int64_t)(due * 1000));
        last = std::max(last, at);
        std::this_thread::sleep_until(last);
        const int64_t pos = b * block;
        for (int i = 0; i < block; ++i) x[i] = amp * (float)std::sin(2 * M_PI * 1000 * (pos + i) / rate);
        while (run && !slots[c]->write(x.data(), block, pos)) std::this_thread::sleep_for(std::chrono::milliseconds(1));
        if (std::chrono::steady_clock::now() - t0 > std::chrono::seconds(seconds)) run = false;
      }
    });
  }
  for (auto& t : threads) t.join();
  for (Slot* s : slots) hub->detach(s);
  return 0;
}
