#include <doctest/doctest.h>
#include "Dither.h"
#include "Frame.h"
#include <cstring>

TEST_CASE("frame: encode->decode round-trip") {
  FrameHeader h{1, 123456789012ull, 3, 42};
  std::vector<uint8_t> ch{4, 7};
  int16_t a[3] = {1, -2, 3}, b[3] = {-32767, 0, 32767};
  auto buf = encodeFrame(h, ch, {a, b});
  FrameHeader g{};
  std::vector<uint8_t> ch2;
  std::vector<int16_t> data;
  REQUIRE(decodeFrame(buf.data(), buf.size(), g, ch2, data));
  CHECK(g.flags == 1);
  CHECK(g.pos == 123456789012ull);
  CHECK(g.frames == 3);
  CHECK(g.seq == 42);
  CHECK(ch2 == ch);
  std::vector<int16_t> want{1, -2, 3, -32767, 0, 32767};
  CHECK(data == want);
}

TEST_CASE("frame: header bytes match the spec layout") {
  FrameHeader h{2, 0x0102030405060708ull, 1, 0x0A0B};
  int16_t a[1] = {0x1122};
  auto buf = encodeFrame(h, {9}, {a});
  // 20-byte header, 1 channel byte + 1 pad byte (int16 data stays 2-byte aligned for JS), 2 data bytes
  REQUIRE(buf.size() == 20 + 2 + 2);
  CHECK(buf[0] == 1);           // version
  CHECK(buf[1] == 2);           // flags
  CHECK(buf[2] == 1); CHECK(buf[3] == 0); // count
  CHECK(buf[4] == 0x44); CHECK(buf[5] == 0xAC); CHECK(buf[6] == 0); CHECK(buf[7] == 0); // 44100 LE
  CHECK(buf[8] == 0x08); CHECK(buf[15] == 0x01); // pos LE
  CHECK(buf[16] == 1); CHECK(buf[17] == 0); // frames
  CHECK(buf[18] == 0x0B); CHECK(buf[19] == 0x0A); // seq
  CHECK(buf[20] == 9);         // channel
  CHECK(buf[21] == 0);         // pad
  CHECK(buf[22] == 0x22); CHECK(buf[23] == 0x11);
}

TEST_CASE("frame: truncated buffer is rejected") {
  int16_t a[4] = {1, 2, 3, 4};
  auto buf = encodeFrame({0, 0, 4, 0}, {1}, {a});
  FrameHeader g{};
  std::vector<uint8_t> ch;
  std::vector<int16_t> d;
  CHECK_FALSE(decodeFrame(buf.data(), buf.size() - 1, g, ch, d));
  CHECK_FALSE(decodeFrame(buf.data(), 10, g, ch, d));
  buf[0] = 2;
  CHECK_FALSE(decodeFrame(buf.data(), buf.size(), g, ch, d));
}

TEST_CASE("dither: clips and stays near zero") {
  Dither d{12345};
  CHECK(d.toInt16(1.5f) == 32767);
  CHECK(d.toInt16(-1.5f) == -32767);
  for (int i = 0; i < 1000; ++i) {
    int v = d.toInt16(0.0f);
    CHECK((v >= -1 && v <= 1));
  }
}
