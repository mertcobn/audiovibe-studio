#include "Frame.h"

namespace {
template <class T>
void put(std::vector<uint8_t>& b, size_t at, T v) {
  for (size_t i = 0; i < sizeof(T); ++i) b[at + i] = (uint8_t)((uint64_t)v >> (8 * i));
}
template <class T>
T get(const uint8_t* p) {
  uint64_t v = 0;
  for (size_t i = 0; i < sizeof(T); ++i) v |= (uint64_t)p[i] << (8 * i);
  return (T)v;
}
size_t channelBytes(size_t count) { return count + (count & 1); }
}  // namespace

std::vector<uint8_t> encodeFrame(const FrameHeader& h, const std::vector<uint8_t>& channels,
                                 const std::vector<const int16_t*>& data) {
  const size_t count = channels.size();
  const size_t at = kFrameHeaderBytes + channelBytes(count);
  std::vector<uint8_t> b(at + count * h.frames * 2, 0);
  b[0] = kFrameVersion;
  b[1] = h.flags;
  put<uint16_t>(b, 2, (uint16_t)count);
  put<uint32_t>(b, 4, kWireRate);
  put<uint64_t>(b, 8, h.pos);
  put<uint16_t>(b, 16, h.frames);
  put<uint16_t>(b, 18, h.seq);
  for (size_t c = 0; c < count; ++c) b[kFrameHeaderBytes + c] = channels[c];
  for (size_t c = 0; c < count; ++c)
    for (size_t i = 0; i < h.frames; ++i) put<int16_t>(b, at + (c * h.frames + i) * 2, data[c][i]);
  return b;
}

bool decodeFrame(const uint8_t* p, size_t n, FrameHeader& h, std::vector<uint8_t>& channels,
                 std::vector<int16_t>& data) {
  if (n < kFrameHeaderBytes || p[0] != kFrameVersion) return false;
  const size_t count = get<uint16_t>(p + 2);
  h.flags = p[1];
  h.pos = get<uint64_t>(p + 8);
  h.frames = get<uint16_t>(p + 16);
  h.seq = get<uint16_t>(p + 18);
  const size_t at = kFrameHeaderBytes + channelBytes(count);
  if (n != at + count * h.frames * 2) return false;
  channels.assign(p + kFrameHeaderBytes, p + kFrameHeaderBytes + count);
  data.resize(count * h.frames);
  for (size_t i = 0; i < data.size(); ++i) data[i] = get<int16_t>(p + at + i * 2);
  return true;
}
