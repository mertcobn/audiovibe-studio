// Raw socket helpers for the server and hub tests (POSIX only; tests run on Linux/macOS).
#pragma once
#include <arpa/inet.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>

#include <chrono>
#include <cstdint>
#include <functional>
#include <string>
#include <thread>
#include <vector>

namespace testnet {
inline int dial(int port, const char* ip = "127.0.0.1") {
  int s = socket(AF_INET, SOCK_STREAM, 0);
  sockaddr_in a{};
  a.sin_family = AF_INET;
  a.sin_port = htons(port);
  inet_pton(AF_INET, ip, &a.sin_addr);
  timeval tv{2, 0};
  setsockopt(s, SOL_SOCKET, SO_RCVTIMEO, &tv, sizeof tv);
  if (connect(s, (sockaddr*)&a, sizeof a) != 0) { close(s); return -1; }
  return s;
}
inline void sendAll(int s, const std::string& x) { ::send(s, x.data(), x.size(), 0); }
inline std::string readHead(int s) {
  std::string r;
  char c;
  while (r.find("\r\n\r\n") == std::string::npos && recv(s, &c, 1, 0) == 1) r += c;
  return r;
}
inline std::string readAll(int s) {
  std::string r;
  char b[4096];
  ssize_t n;
  while ((n = recv(s, b, sizeof b, 0)) > 0) r.append(b, n);
  return r;
}
inline std::string get(int port, const std::string& path, const std::string& origin) {
  int s = dial(port);
  sendAll(s, "GET " + path + " HTTP/1.1\r\nHost: 127.0.0.1\r\n" + (origin.empty() ? "" : "Origin: " + origin + "\r\n") + "Connection: close\r\n\r\n");
  auto r = readAll(s);
  close(s);
  return r;
}
inline int upgrade(int port, const std::string& origin, std::string* head = nullptr) {
  int s = dial(port);
  sendAll(s, "GET / HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
             "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\nOrigin: " + origin + "\r\n\r\n");
  auto h = readHead(s);
  if (head) *head = h;
  return s;
}
// Reads one unmasked server frame; returns opcode, payload in out.
inline int readFrame(int s, std::vector<uint8_t>& out) {
  uint8_t h[2];
  if (recv(s, h, 2, MSG_WAITALL) != 2) return -1;
  uint64_t len = h[1] & 0x7f;
  if (len == 126) { uint8_t e[2]; recv(s, e, 2, MSG_WAITALL); len = (e[0] << 8) | e[1]; }
  else if (len == 127) { uint8_t e[8]; recv(s, e, 8, MSG_WAITALL); len = 0; for (int i = 0; i < 8; ++i) len = (len << 8) | e[i]; }
  out.resize(len);
  if (len && recv(s, out.data(), len, MSG_WAITALL) != (ssize_t)len) return -1;
  return h[0] & 0x0f;
}
inline bool waitFor(std::function<bool()> f) {
  for (int i = 0; i < 200; ++i) { if (f()) return true; std::this_thread::sleep_for(std::chrono::milliseconds(10)); }
  return false;
}
}  // namespace testnet
using namespace testnet;
