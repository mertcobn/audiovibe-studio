// The per-process hub (spec §5.3-5.4): every plugin instance in this process attaches a Slot. The audio
// thread only calls Slot::write (lock-free). A hub thread drains the slots every 5 ms, converts to
// 44.1 kHz, lines blocks up by DAW position, cuts 220-sample frames and broadcasts them.
#pragma once
#include <atomic>
#include <cstdint>
#include <memory>
#include <mutex>
#include <string>

#include "SpscRing.h"

constexpr int kFrameSamples = 220;     // ~5 ms at 44.1 kHz
constexpr int kMaxChannel = 143;       // wire value; the plugin shows 1..144
constexpr double kMinRate = 44100, kMaxRate = 96000;

class Hub;

struct Slot {
  /** Wire channel 0..143, -1: off. Set by the editor, or by the hub while autoChannel. */
  std::atomic<int> channel{-1};
  /**
   * The hub picks the channel (Mert, 26 Dec 2026: no clicking through 50 tracks): the DAW's track number
   * when it gives one (hostIndex), else the lowest free number in the order instances open. A channel
   * picked by hand turns this off; both are saved in the DAW project.
   */
  std::atomic<bool> autoChannel{true};
  /** The DAW's track number, 0-based (VST3 channel context), -1: not given (Logic, AU). */
  std::atomic<int> hostIndex{-1};
  /** Another instance (attached earlier) uses the same channel: this one is not sent. */
  std::atomic<bool> inUse{false};
  /** The DAW rate is outside 44.1-96 kHz: nothing is sent. */
  std::atomic<bool> unsupported{false};
  /** The DAW transport is playing (frame flag bit0). */
  std::atomic<bool> playing{false};
  /** Something above digital silence was sent in the last 0.5 s (editor's signal dot). */
  std::atomic<bool> signal{false};

  /** Not the audio thread. */
  void setName(std::string name, uint32_t rgb);
  /** Not the audio thread (prepareToPlay). */
  void prepare(double rate, int maxBlock);
  /** Audio thread: copies n samples; pos = DAW sample position or -1. False: no room, block dropped. */
  bool write(const float* left, int n, int64_t pos);

 private:
  friend class Hub;
  struct Marker {
    int64_t pos;
    uint32_t n;
    float rate;
  };
  SpscRing<float> samples_{1 << 18};
  SpscRing<Marker> markers_{1 << 12};
  std::atomic<double> rate_{44100};
  /** prepare() was called: the DAW has given this instance its saved state by now, so the hub may number it. */
  std::atomic<bool> ready_{false};
  std::mutex nameMu_;
  std::string name_;
  uint32_t rgb_ = 0;
  std::atomic<bool> nameDirty_{false};
  uint64_t order_ = 0;
};

class Hub {
 public:
  /** The process's hub, started on first use and stopped when the last owner lets go. */
  static std::shared_ptr<Hub> acquire();
  ~Hub();

  Slot* attach();
  /** After this returns the hub never touches the slot again (it is deleted). */
  void detach(Slot* s);
  /** 0 if no port in 47410-47419 was free. */
  int port() const;
  bool connected() const;
  /** The hub's thread got its raised priority (above normal programs, below the DAW's audio threads). */
  bool priorityRaised() const;

  struct Impl;

 private:
  Hub();
  std::unique_ptr<Impl> impl_;
};
