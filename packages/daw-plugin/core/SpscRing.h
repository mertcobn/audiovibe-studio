// Lock-free single-producer/single-consumer ring. The audio thread pushes, the hub thread pops.
// Never blocks, never allocates after construction.
#pragma once
#include <atomic>
#include <cstddef>
#include <vector>

template <class T>
class SpscRing {
 public:
  /** capacityPow2: a power of two; the ring holds capacityPow2 - 1 items. */
  explicit SpscRing(size_t capacityPow2) : buf_(capacityPow2), mask_(capacityPow2 - 1) {}

  /** All n or nothing. */
  bool push(const T* src, size_t n) {
    const size_t w = write_.load(std::memory_order_relaxed);
    const size_t r = read_.load(std::memory_order_acquire);
    if (n > mask_ - ((w - r) & mask_)) return false;
    for (size_t i = 0; i < n; ++i) buf_[(w + i) & mask_] = src[i];
    write_.store((w + n) & mask_, std::memory_order_release);
    return true;
  }

  size_t pop(T* dst, size_t max) {
    const size_t r = read_.load(std::memory_order_relaxed);
    const size_t w = write_.load(std::memory_order_acquire);
    size_t n = (w - r) & mask_;
    if (n > max) n = max;
    for (size_t i = 0; i < n; ++i) dst[i] = buf_[(r + i) & mask_];
    read_.store((r + n) & mask_, std::memory_order_release);
    return n;
  }

  size_t available() const {
    return (write_.load(std::memory_order_acquire) - read_.load(std::memory_order_acquire)) & mask_;
  }

  /** Producer side: room for at least this many items (the consumer can only make more). */
  size_t freeSpace() const {
    return mask_ - ((write_.load(std::memory_order_relaxed) - read_.load(std::memory_order_acquire)) & mask_);
  }

  /** Consumer side only. */
  void clear() { read_.store(write_.load(std::memory_order_acquire), std::memory_order_release); }

 private:
  std::vector<T> buf_;
  const size_t mask_;
  std::atomic<size_t> write_{0}, read_{0};
};
