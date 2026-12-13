#include <doctest/doctest.h>
#include "SpscRing.h"
#include <thread>
#include <vector>

TEST_CASE("ring: push/pop keeps order across wrap") {
  SpscRing<int> r(8);
  int a[5] = {1, 2, 3, 4, 5}, out[8] = {};
  CHECK(r.push(a, 5));
  CHECK(r.pop(out, 3) == 3);
  CHECK(r.push(a, 5)); // wraps
  CHECK(r.available() == 7);
  CHECK(r.pop(out, 8) == 7);
  int want[7] = {4, 5, 1, 2, 3, 4, 5};
  for (int i = 0; i < 7; ++i) CHECK(out[i] == want[i]);
}

TEST_CASE("ring: push larger than free space returns false and changes nothing") {
  SpscRing<int> r(8);
  int a[6] = {1, 2, 3, 4, 5, 6};
  CHECK(r.push(a, 6));
  CHECK_FALSE(r.push(a, 3));
  CHECK(r.available() == 6);
  r.clear();
  CHECK(r.available() == 0);
}

TEST_CASE("ring: concurrent producer/consumer 10^6 samples arrive in order") {
  SpscRing<int> r(1024);
  const int N = 1000000;
  std::thread prod([&] {
    int next = 0, buf[64];
    while (next < N) {
      int n = std::min(64, N - next);
      for (int i = 0; i < n; ++i) buf[i] = next + i;
      if (r.push(buf, n)) next += n; else std::this_thread::yield();
    }
  });
  int expect = 0, buf[100];
  bool ok = true;
  while (expect < N) {
    size_t n = r.pop(buf, 100);
    for (size_t i = 0; i < n; ++i) ok = ok && buf[i] == expect++;
    if (!n) std::this_thread::yield();
  }
  prod.join();
  CHECK(ok);
}
