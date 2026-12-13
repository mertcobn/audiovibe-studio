// Float [-1, 1] -> int16 with TPDF dither (±1 LSB) and clipping at ±32767.
#pragma once
#include <cmath>
#include <cstdint>

struct Dither {
  uint32_t state = 0x9E3779B9u;

  int16_t toInt16(float x) {
    const float d = next() - next();  // triangular, (-1, 1) LSB
    float v = std::nearbyint(x * 32767.0f + d);
    if (v > 32767.0f) v = 32767.0f;
    if (v < -32767.0f) v = -32767.0f;
    return (int16_t)v;
  }

 private:
  float next() {  // xorshift32 -> [0, 1)
    state ^= state << 13;
    state ^= state >> 17;
    state ^= state << 5;
    return (state >> 8) * (1.0f / 16777216.0f);
  }
};
