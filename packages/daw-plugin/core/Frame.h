// Wire format v1 (little-endian): u8 version=1, u8 flags (bit0 playing, bit1 closing), u16 count,
// u32 rate=44100, u64 pos, u16 frames, u16 seq, u8[count] channel (+1 zero pad byte when count is odd,
// so the samples stay 2-byte aligned for JavaScript's Int16Array), i16[count*frames] planar.
#pragma once
#include <cstddef>
#include <cstdint>
#include <vector>

constexpr uint8_t kFrameVersion = 1;
constexpr uint32_t kWireRate = 44100;
constexpr size_t kFrameHeaderBytes = 20;
enum FrameFlags : uint8_t { kFlagPlaying = 1, kFlagClosing = 2 };

struct FrameHeader {
  uint8_t flags = 0;
  uint64_t pos = 0;
  uint16_t frames = 0;
  uint16_t seq = 0;
};

std::vector<uint8_t> encodeFrame(const FrameHeader& h, const std::vector<uint8_t>& channels,
                                 const std::vector<const int16_t*>& data);

bool decodeFrame(const uint8_t* p, size_t n, FrameHeader& h, std::vector<uint8_t>& channels,
                 std::vector<int16_t>& data);
