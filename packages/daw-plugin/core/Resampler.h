// Sample rate converter to the site's rate (44.1 kHz): Kaiser-windowed sinc, any rate pair, stateful
// across calls (chunk sizes do not change the output). Runs on the hub thread, never the audio thread.
#pragma once
#include <cstddef>
#include <vector>

class Resampler {
 public:
  explicit Resampler(double inRate, double outRate = 44100);
  /** Writes up to maxOut samples; returns how many. Input not yet usable is kept for the next call. */
  size_t process(const float* in, size_t n, float* out, size_t maxOut);
  void reset();

 private:
  float kernel(double u) const;
  double step_, scale_;
  int half_;                 // taps on each side, in input samples
  bool identity_;
  std::vector<float> table_; // windowed sinc over [0, kZeros], kPerUnit points per unit
  std::vector<float> hist_;  // input not consumed yet (with half_ samples of left context)
  double t_ = 0;             // position of the next output in hist_ (general path)
  // Whole-number rates (48000 -> 44100 is 160/147): the next output is at hist_[c_ + p_/L_]; each of the
  // L_ phases has its 2*half_ taps worked out once, so an output is one dot product (~10x cheaper).
  long L_ = 0, M_ = 0;       // 0: general path
  long c_ = 0, p_ = 0;
  std::vector<float> phases_;
};
