#include "WsServer.h"

#include "BridgePage.h"
#include "Sha1Base64.h"

#include <algorithm>
#include <cctype>
#include <chrono>
#include <deque>
#include <mutex>
#include <thread>
#include <vector>

#ifdef _WIN32
#include <winsock2.h>
#include <ws2tcpip.h>
using sock_t = SOCKET;
#define AV_BAD INVALID_SOCKET
#define av_close closesocket
#define av_poll WSAPoll
static bool wouldBlock() { return WSAGetLastError() == WSAEWOULDBLOCK; }
static void nonBlocking(sock_t s) { u_long on = 1; ioctlsocket(s, FIONBIO, &on); }
#else
#include <arpa/inet.h>
#include <fcntl.h>
#include <netinet/in.h>
#include <netinet/tcp.h>
#include <poll.h>
#include <sys/socket.h>
#include <unistd.h>
#include <cerrno>
using sock_t = int;
#define AV_BAD (-1)
#define av_close ::close
#define av_poll ::poll
static bool wouldBlock() { return errno == EAGAIN || errno == EWOULDBLOCK; }
static void nonBlocking(sock_t s) { fcntl(s, F_SETFL, fcntl(s, F_GETFL) | O_NONBLOCK); }
#endif
#ifndef MSG_NOSIGNAL
#define MSG_NOSIGNAL 0
#endif

namespace {
const char* kSites[] = {"https://audiovibe.dev", "https://www.audiovibe.dev",
#ifdef AV_DEV_ORIGINS
                        "http://localhost:5173",
#endif
};

std::string sitesJs() {
  std::string s = "[";
  for (const char* o : kSites) s += std::string(s.size() > 1 ? "," : "") + "\"" + o + "\"";
  return s + "]";
}

std::string lower(std::string s) {
  std::transform(s.begin(), s.end(), s.begin(), [](unsigned char c) { return (char)std::tolower(c); });
  return s;
}

std::string header(const std::string& req, const std::string& name) {
  const std::string l = lower(req), key = "\r\n" + lower(name) + ":";
  size_t at = l.find(key);
  if (at == std::string::npos) return "";
  at += key.size();
  size_t end = req.find("\r\n", at);
  std::string v = req.substr(at, end - at);
  v.erase(0, v.find_first_not_of(" \t"));
  v.erase(v.find_last_not_of(" \t") + 1);
  return v;
}

using Clock = std::chrono::steady_clock;
struct Msg {
  std::shared_ptr<const std::vector<uint8_t>> bytes;
  Clock::time_point at;
};

struct Conn {
  sock_t s;
  bool ws = false;
  bool closing = false;  // flush 'out', then half-close and wait for the client to close
  bool shut = false;
  Clock::time_point shutAt{};
  std::string in;
  std::string out;  // bytes being written now
  std::deque<Msg> queue;
};

std::vector<uint8_t> wsFrame(uint8_t opcode, const uint8_t* p, size_t n) {
  std::vector<uint8_t> f;
  f.reserve(n + 10);
  f.push_back(0x80 | opcode);
  if (n < 126) f.push_back((uint8_t)n);
  else if (n < 65536) { f.push_back(126); f.push_back((uint8_t)(n >> 8)); f.push_back((uint8_t)n); }
  else { f.push_back(127); for (int i = 7; i >= 0; --i) f.push_back((uint8_t)((uint64_t)n >> (8 * i))); }
  f.insert(f.end(), p, p + n);
  return f;
}
}  // namespace

bool originAllowed(std::string_view origin) {
  for (const char* o : kSites)
    if (origin == o) return true;
  for (int p = kFirstPort; p <= kLastPort; ++p)
    if (origin == "http://127.0.0.1:" + std::to_string(p)) return true;
  return false;
}

struct WsServer::Impl {
  WsServer& self;
  sock_t listen = AV_BAD;
  int port = 0;
  std::atomic<bool> running{false};
  std::thread io;
  mutable std::mutex mu;  // guards conns' queues and the conns list
  std::vector<Conn> conns;
  std::atomic<size_t> wsCount{0};

  explicit Impl(WsServer& s) : self(s) {}

  void respond(Conn& c, const std::string& status, const std::string& type, const std::string& body,
               const std::string& extra = "") {
    c.out = "HTTP/1.1 " + status + "\r\n" + (type.empty() ? "" : "Content-Type: " + type + "\r\n") +
            "Content-Length: " + std::to_string(body.size()) + "\r\nCache-Control: no-store\r\n" + extra +
            "Connection: close\r\n\r\n" + body;
    c.closing = true;
  }

  void handleRequest(Conn& c) {
    const size_t end = c.in.find("\r\n\r\n");
    const std::string req = c.in.substr(0, end + 2);
    c.in.erase(0, end + 4);
    const std::string line = req.substr(0, req.find("\r\n"));
    const size_t sp = line.find(' ');
    // "METHOD /path ..." or nothing: anything else on this port is not ours
    if (sp == std::string::npos || sp == 0 || sp + 1 >= line.size() || line[sp + 1] != '/')
      return respond(c, "400 Bad Request", "text/plain", "");
    const std::string method = line.substr(0, sp);
    std::string path = line.substr(sp + 1);
    path = path.substr(0, path.find(' '));
    path = path.substr(0, path.find('?'));
    const std::string origin = header(req, "Origin");
    const std::string cors = originAllowed(origin)
        ? "Access-Control-Allow-Origin: " + origin + "\r\nAccess-Control-Allow-Private-Network: true\r\nVary: Origin\r\n"
        : "";

    if (lower(header(req, "Upgrade")) == "websocket") {
      if (!originAllowed(origin)) return respond(c, "403 Forbidden", "text/plain", "forbidden");
      c.out = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " +
              wsAcceptKey(header(req, "Sec-WebSocket-Key")) + "\r\n\r\n";
      c.ws = true;
      return;
    }
    if (method == "OPTIONS") {
      if (cors.empty()) return respond(c, "403 Forbidden", "text/plain", "forbidden");
      return respond(c, "204 No Content", "", "", cors + "Access-Control-Allow-Methods: GET\r\nAccess-Control-Max-Age: 600\r\n");
    }
    if (method != "GET") return respond(c, "405 Method Not Allowed", "text/plain", "");
    if (path == "/hello") {
      if (!origin.empty() && cors.empty()) return respond(c, "403 Forbidden", "text/plain", "forbidden");
      return respond(c, "200 OK", "application/json", self.helloJson ? self.helloJson() : "{}", cors);
    }
    if (path == "/bridge") return respond(c, "200 OK", "text/html; charset=utf-8", bridgePage(sitesJs()));
    respond(c, "404 Not Found", "text/plain", "not found");
  }

  // Client -> server WebSocket frames: answer ping, honour close, ignore the rest.
  void readWs(Conn& c) {
    while (c.in.size() >= 2) {
      const uint8_t b0 = c.in[0], b1 = c.in[1];
      uint64_t len = b1 & 0x7f;
      size_t at = 2;
      if (len == 126) { if (c.in.size() < 4) return; len = (uint8_t)c.in[2] << 8 | (uint8_t)c.in[3]; at = 4; }
      else if (len == 127) { if (c.in.size() < 10) return; len = 0; for (int i = 0; i < 8; ++i) len = len << 8 | (uint8_t)c.in[2 + i]; at = 10; }
      const bool masked = b1 & 0x80;
      if (len > (1u << 20)) { c.closing = true; c.in.clear(); return; }
      if (c.in.size() < at + (masked ? 4 : 0) + len) return;
      std::string payload = c.in.substr(at + (masked ? 4 : 0), len);
      if (masked) for (size_t i = 0; i < payload.size(); ++i) payload[i] ^= c.in[at + (i & 3)];
      c.in.erase(0, at + (masked ? 4 : 0) + len);
      const uint8_t op = b0 & 0x0f;
      if (op == 8) { auto f = wsFrame(8, nullptr, 0); c.out.append(f.begin(), f.end()); c.closing = true; return; }
      if (op == 9) { auto f = wsFrame(10, (const uint8_t*)payload.data(), payload.size()); c.out.append(f.begin(), f.end()); }
    }
  }

  void loop() {
    std::vector<pollfd> fds;
    while (running) {
      {
        std::lock_guard<std::mutex> g(mu);
        fds.clear();
        fds.push_back({listen, POLLIN, 0});
        for (auto& c : conns) {
          // Move queued messages into 'out' (dropping stale ones) when idle.
          const auto now = Clock::now();
          while (c.out.empty() && !c.queue.empty()) {
            Msg m = std::move(c.queue.front());
            c.queue.pop_front();
            if (now - m.at > std::chrono::milliseconds(200) && !c.queue.empty()) continue;
            c.out.assign(m.bytes->begin(), m.bytes->end());
          }
          short ev = POLLIN;
          if (!c.out.empty()) ev |= POLLOUT;
          fds.push_back({c.s, ev, 0});
        }
      }
      av_poll(fds.data(), (unsigned long)fds.size(), 2);
      if (fds[0].revents & POLLIN) accept();
      std::lock_guard<std::mutex> g(mu);
      for (size_t i = 1; i < fds.size() && i - 1 < conns.size(); ++i) {
        Conn& c = conns[i - 1];
        if (fds[i].revents & (POLLIN | POLLHUP | POLLERR)) readFrom(c);
        if (!c.out.empty()) writeTo(c);
      }
      size_t ws = 0;
      const auto now = Clock::now();
      for (auto& c : conns)
        if (c.s != AV_BAD && c.closing && c.out.empty() && !c.shut) {
          // Half-close so the client closes first and TIME_WAIT stays on its side, not on our port.
#ifdef _WIN32
          ::shutdown(c.s, SD_SEND);
#else
          ::shutdown(c.s, SHUT_WR);
#endif
          c.shut = true;
          c.shutAt = now;
        }
      for (auto it = conns.begin(); it != conns.end();) {
        if (it->s == AV_BAD || (it->shut && now - it->shutAt > std::chrono::seconds(2))) {
          if (it->s != AV_BAD) av_close(it->s);
          it = conns.erase(it);
        } else { ws += it->ws; ++it; }
      }
      wsCount = ws;
    }
  }

  void accept() {
    sock_t s = ::accept(listen, nullptr, nullptr);
    if (s == AV_BAD) return;
    nonBlocking(s);
    int one = 1;
    setsockopt(s, IPPROTO_TCP, TCP_NODELAY, (const char*)&one, sizeof one);
    std::lock_guard<std::mutex> g(mu);
    conns.push_back(Conn{s});
  }

  void readFrom(Conn& c) {
    char buf[8192];
    for (;;) {
      const auto n = ::recv(c.s, buf, sizeof buf, 0);
      if (n > 0) { c.in.append(buf, (size_t)n); continue; }
      if (n < 0 && wouldBlock()) break;
      av_close(c.s);  // closed or error
      c.s = AV_BAD;
      return;
    }
    if (c.shut) { c.in.clear(); return; }
    if (c.ws) return readWs(c);
    if (c.in.size() > 16384) { c.closing = true; c.in.clear(); return; }
    if (c.in.find("\r\n\r\n") == std::string::npos) return;
    try {
      handleRequest(c);
    } catch (...) {
      // A request we cannot parse must never take the DAW down.
      c.in.clear();
      c.ws = false;
      respond(c, "400 Bad Request", "text/plain", "");
    }
    if (c.ws && self.onClientOpen) {
      // Let onClientOpen broadcast: release the lock while it runs.
      mu.unlock();
      self.onClientOpen();
      mu.lock();
    }
  }

  void writeTo(Conn& c) {
    if (c.s == AV_BAD) return;
    while (!c.out.empty()) {
      const auto n = ::send(c.s, c.out.data(), c.out.size(), MSG_NOSIGNAL);
      if (n > 0) { c.out.erase(0, (size_t)n); continue; }
      if (n < 0 && wouldBlock()) return;
      av_close(c.s);
      c.s = AV_BAD;
      return;
    }
  }

  void broadcast(std::vector<uint8_t> frame) {
    auto bytes = std::make_shared<const std::vector<uint8_t>>(std::move(frame));
    const auto now = Clock::now();
    std::lock_guard<std::mutex> g(mu);
    for (auto& c : conns)
      if (c.ws && !c.closing) {
        c.queue.push_back({bytes, now});
        // A client that stopped reading must not grow without bound.
        while (c.queue.size() > 1 && now - c.queue.front().at > std::chrono::milliseconds(200)) c.queue.pop_front();
      }
  }
};

WsServer::WsServer() : impl_(std::make_unique<Impl>(*this)) {
#ifdef _WIN32
  WSADATA d;
  WSAStartup(MAKEWORD(2, 2), &d);
#endif
}

WsServer::~WsServer() {
  stop();
#ifdef _WIN32
  WSACleanup();
#endif
}

bool WsServer::start(int firstPort, int lastPort) {
  if (impl_->running) return true;
  for (int p = firstPort; p <= lastPort; ++p) {
    sock_t s = ::socket(AF_INET, SOCK_STREAM, 0);
    if (s == AV_BAD) return false;
#ifdef _WIN32
    BOOL ex = TRUE;
    setsockopt(s, SOL_SOCKET, SO_EXCLUSIVEADDRUSE, (const char*)&ex, sizeof ex);
#else
    // Rebind while old connections sit in TIME_WAIT (DAW reopened). Does not allow a second listener.
    int one = 1;
    setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
#endif
    sockaddr_in a{};
    a.sin_family = AF_INET;
    a.sin_port = htons((uint16_t)p);
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (::bind(s, (sockaddr*)&a, sizeof a) == 0 && ::listen(s, 16) == 0) {
      nonBlocking(s);
      impl_->listen = s;
      impl_->port = p;
      impl_->running = true;
      impl_->io = std::thread([this] { impl_->loop(); });
      return true;
    }
    av_close(s);
  }
  return false;
}

int WsServer::port() const { return impl_->port; }

void WsServer::stop() {
  if (!impl_->running.exchange(false)) return;
  impl_->io.join();
  for (auto& c : impl_->conns)
    if (c.s != AV_BAD) av_close(c.s);
  impl_->conns.clear();
  av_close(impl_->listen);
  impl_->listen = AV_BAD;
  impl_->wsCount = 0;
}

void WsServer::broadcastBinary(const uint8_t* data, size_t n) { impl_->broadcast(wsFrame(2, data, n)); }

void WsServer::broadcastText(const std::string& text) {
  impl_->broadcast(wsFrame(1, (const uint8_t*)text.data(), text.size()));
}

size_t WsServer::clients() const { return impl_->wsCount; }
