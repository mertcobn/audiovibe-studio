#include <doctest/doctest.h>
#include "Resampler.h"
#include <chrono>
#include <cmath>
#include <random>
#include <vector>

static std::vector<float> sine(double f, double rate, size_t n, float amp = 0.5f) {
  std::vector<float> v(n);
  for (size_t i = 0; i < n; ++i) v[i] = amp * (float)std::sin(2 * M_PI * f * i / rate);
  return v;
}

static std::vector<float> run(Resampler& r, const std::vector<float>& in) {
  std::vector<float> out(in.size() + 64);
  size_t n = r.process(in.data(), in.size(), out.data(), out.size());
  out.resize(n);
  return out;
}

static double rms(const float* p, size_t n) {
  double s = 0;
  for (size_t i = 0; i < n; ++i) s += (double)p[i] * p[i];
  return std::sqrt(s / n);
}

// Amplitude of frequency f in x (Goertzel-like correlation).
static double amplitudeAt(const float* x, size_t n, double f, double rate) {
  double re = 0, im = 0;
  for (size_t i = 0; i < n; ++i) {
    re += x[i] * std::cos(2 * M_PI * f * i / rate);
    im += x[i] * std::sin(2 * M_PI * f * i / rate);
  }
  return 2 * std::sqrt(re * re + im * im) / n;
}

TEST_CASE("resampler: 1 kHz sine 48000->44100 keeps 1 kHz and level") {
  Resampler r(48000, 44100);
  auto out = run(r, sine(1000, 48000, 48000));
  REQUIRE(out.size() > 44000);
  // skip filter warm-up
  const float* p = out.data() + 1000;
  size_t n = out.size() - 2000;
  size_t crossings = 0;
  for (size_t i = 1; i < n; ++i) if ((p[i - 1] < 0) != (p[i] < 0)) ++crossings;
  double freq = crossings / 2.0 / (n / 44100.0);
  CHECK(freq == doctest::Approx(1000).epsilon(0.001));
  double db = 20 * std::log10(rms(p, n) / (0.5 / std::sqrt(2.0)));
  CHECK(std::fabs(db) < 0.1);
}

TEST_CASE("resampler: 96000->44100 alias of 30 kHz tone below -80 dBFS") {
  Resampler r(96000, 44100);
  auto out = run(r, sine(30000, 96000, 96000, 1.0f));
  const float* p = out.data() + 2000;
  size_t n = out.size() - 4000;
  // 30 kHz folds to 44100-30000 = 14100 Hz
  double a = amplitudeAt(p, n, 14100, 44100);
  CHECK(20 * std::log10(a + 1e-12) < -80);
}

TEST_CASE("resampler: 44100->44100 is identity") {
  Resampler r(44100, 44100);
  auto in = sine(440, 44100, 5000);
  auto out = run(r, in);
  REQUIRE(out.size() == in.size());
  for (size_t i = 0; i < in.size(); ++i) CHECK(out[i] == in[i]);
}

TEST_CASE("resampler: split input in random chunk sizes gives the same output as one call") {
  auto in = sine(1234, 48000, 20000);
  Resampler a(48000, 44100), b(48000, 44100);
  auto whole = run(a, in);
  std::vector<float> parts;
  std::mt19937 rng(7);
  size_t pos = 0;
  std::vector<float> tmp(4096);
  while (pos < in.size()) {
    size_t n = std::min<size_t>(1 + rng() % 700, in.size() - pos);
    size_t m = b.process(in.data() + pos, n, tmp.data(), tmp.size());
    parts.insert(parts.end(), tmp.begin(), tmp.begin() + m);
    pos += n;
  }
  REQUIRE(parts.size() == whole.size());
  bool same = true;
  for (size_t i = 0; i < whole.size(); ++i) same = same && std::fabs(parts[i] - whole[i]) < 1e-6f;
  CHECK(same);
}

TEST_CASE("resampler: whole-number rates (precomputed phases) sound the same as the general converter") {
  for (double rate : {48000.0, 96000.0, 88200.0}) {
    auto in = sine(997, rate, 30000);
    Resampler fast(rate, 44100), general(rate * (1 + 1e-12), 44100);
    auto a = run(fast, in);
    auto b = run(general, in);
    REQUIRE(a.size() > 10000);
    const size_t n = std::min(a.size(), b.size());
    double worst = 0;
    for (size_t i = 0; i < n; ++i) worst = std::max(worst, (double)std::fabs(a[i] - b[i]));
    CHECK(worst < 1e-4);
  }
}

TEST_CASE("resampler: 72 channels of 48 kHz cost well under a quarter of a core (was 0.6 before the phase tables)") {
  std::vector<Resampler> rs;
  for (int c = 0; c < 72; ++c) rs.emplace_back(48000, 44100);
  auto in = sine(440, 48000, 1024);
  std::vector<float> out(2048);
  const auto t0 = std::chrono::steady_clock::now();
  for (int b = 0; b < 47; ++b)  // ~1 s of audio
    for (auto& r : rs) r.process(in.data(), in.size(), out.data(), out.size());
  const double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
  MESSAGE("72 ch, 1 s of 48 kHz audio: ", s * 1000, " ms");
#ifdef NDEBUG
  CHECK(s < 0.25);  // ~0.04 here, ~0.11 on a busy CI machine
#endif
}
