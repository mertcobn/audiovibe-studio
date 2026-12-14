#include "Resampler.h"

#include <algorithm>
#include <cmath>

namespace {
constexpr double kPi = 3.14159265358979323846;
constexpr int kZeros = 24;      // sinc zero crossings on each side
constexpr int kPerUnit = 1024;  // table points per zero crossing
constexpr double kBeta = 8.6;   // Kaiser, about -85 dB stopband

double besselI0(double x) {
  double sum = 1, term = 1;
  for (int k = 1; k < 50; ++k) {
    term *= (x / (2 * k)) * (x / (2 * k));
    sum += term;
  }
  return sum;
}
}  // namespace

Resampler::Resampler(double inRate, double outRate)
    : step_(inRate / outRate), identity_(inRate == outRate) {
  // Cutoff a little under the lower Nyquist, as a fraction of the input Nyquist.
  scale_ = std::min(1.0, outRate / inRate) * 0.92;
  half_ = (int)std::ceil(kZeros / scale_);
  table_.resize(kZeros * kPerUnit + 2);
  const double i0b = besselI0(kBeta);
  for (size_t i = 0; i < table_.size(); ++i) {
    const double u = (double)i / kPerUnit;
    const double r = u / kZeros;
    const double win = r >= 1 ? 0 : besselI0(kBeta * std::sqrt(1 - r * r)) / i0b;
    const double sinc = u == 0 ? 1 : std::sin(kPi * u) / (kPi * u);
    table_[i] = (float)(sinc * win);
  }
  // Polyphase for whole-number rates with few phases (every DAW rate to 44.1 kHz: 147 at most).
  const double ri = std::round(inRate), ro = std::round(outRate);
  if (!identity_ && ri == inRate && ro == outRate && ri > 0 && ro > 0) {
    long a = (long)ri, b = (long)ro;
    while (b) { const long r = a % b; a = b; b = r; }
    const long L = (long)ro / a, M = (long)ri / a;
    if (L <= 1024) {
      L_ = L;
      M_ = M;
      const int taps = 2 * half_;
      phases_.resize((size_t)L * taps);
      for (long p = 0; p < L; ++p) {
        const double f = (double)p / L;
        for (int j = -half_ + 1; j <= half_; ++j) phases_[(size_t)p * taps + (j + half_ - 1)] = (float)(kernel((f - j) * scale_) * scale_);
      }
    }
  }
  reset();
}

void Resampler::reset() {
  hist_.assign(half_, 0.0f);
  t_ = half_;
  c_ = half_;
  p_ = 0;
}

float Resampler::kernel(double u) const {
  u = std::fabs(u);
  if (u >= kZeros) return 0;
  const double x = u * kPerUnit;
  const size_t i = (size_t)x;
  const float f = (float)(x - i);
  return table_[i] + (table_[i + 1] - table_[i]) * f;
}

size_t Resampler::process(const float* in, size_t n, float* out, size_t maxOut) {
  if (identity_) {
    const size_t m = std::min(n, maxOut);
    std::copy(in, in + m, out);
    return m;
  }
  hist_.insert(hist_.end(), in, in + n);
  size_t produced = 0;
  if (L_) {
    const int taps = 2 * half_;
    const long size = (long)hist_.size();
    while (produced < maxOut && c_ + half_ < size) {
      const float* h = hist_.data() + (c_ - half_ + 1);
      const float* w = phases_.data() + (size_t)p_ * taps;
      // four running sums: the compiler can keep them in one vector register
      float a0 = 0, a1 = 0, a2 = 0, a3 = 0;
      int k = 0;
      for (; k + 4 <= taps; k += 4) {
        a0 += h[k] * w[k];
        a1 += h[k + 1] * w[k + 1];
        a2 += h[k + 2] * w[k + 2];
        a3 += h[k + 3] * w[k + 3];
      }
      for (; k < taps; ++k) a0 += h[k] * w[k];
      out[produced++] = (a0 + a1) + (a2 + a3);
      p_ += M_;
      c_ += p_ / L_;
      p_ %= L_;
    }
    const long keepFrom = std::max(0L, c_ - half_ + 1);
    if (keepFrom > 0) {
      hist_.erase(hist_.begin(), hist_.begin() + keepFrom);
      c_ -= keepFrom;
    }
    return produced;
  }
  while (produced < maxOut) {
    const long c = (long)std::floor(t_);
    if (c + half_ >= (long)hist_.size()) break;
    double acc = 0;
    for (long k = c - half_ + 1; k <= c + half_; ++k) acc += hist_[k] * kernel((t_ - k) * scale_);
    out[produced++] = (float)(acc * scale_);
    t_ += step_;
  }
  // Drop what no future output needs.
  const long keepFrom = std::max(0L, (long)std::floor(t_) - half_ + 1);
  if (keepFrom > 0) {
    hist_.erase(hist_.begin(), hist_.begin() + keepFrom);
    t_ -= keepFrom;
  }
  return produced;
}
