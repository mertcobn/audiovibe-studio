// A tiny HTTP + WebSocket server on 127.0.0.1 for the browser (spec §5.3): GET /hello, GET /bridge,
// WebSocket on "/". Server -> browser only (frames and metadata); what the browser sends is ignored
// except close/ping. One IO thread; broadcast* may be called from any thread and never blocks on a
// slow client (its queue drops the oldest messages once they are older than 200 ms).
#pragma once
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <functional>
#include <memory>
#include <string>
#include <string_view>

constexpr int kFirstPort = 47410;
constexpr int kLastPort = 47419;

/** The site and the bridge page (spec §5.3); localhost:5173 only in AV_DEV_ORIGINS builds. */
bool originAllowed(std::string_view origin);

class WsServer {
 public:
  WsServer();
  ~WsServer();
  WsServer(const WsServer&) = delete;
  WsServer& operator=(const WsServer&) = delete;

  /** Binds the first free port in [firstPort, lastPort] on 127.0.0.1 and starts the IO thread. */
  bool start(int firstPort = kFirstPort, int lastPort = kLastPort);
  int port() const;
  void stop();
  void broadcastBinary(const uint8_t* data, size_t n);
  void broadcastText(const std::string& text);
  size_t clients() const;

  /** Called on the IO thread right after a WebSocket client is accepted. Set before start(). */
  std::function<void()> onClientOpen;
  /** Body of GET /hello. Set before start(). */
  std::function<std::string()> helloJson;

 private:
  struct Impl;
  std::unique_ptr<Impl> impl_;
};
