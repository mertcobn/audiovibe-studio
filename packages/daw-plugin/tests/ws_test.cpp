#include <doctest/doctest.h>
#include "Sha1Base64.h"
#include "WsServer.h"

#include <arpa/inet.h>
#include <ifaddrs.h>
#include <netinet/in.h>
#include <sys/socket.h>
#include <unistd.h>

#include <chrono>
#include <cstring>
#include <string>
#include <thread>
#include <vector>

namespace {
int dial(int port, const char* ip = "127.0.0.1") {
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
void sendAll(int s, const std::string& x) { ::send(s, x.data(), x.size(), 0); }
std::string readHead(int s) {
  std::string r;
  char c;
  while (r.find("\r\n\r\n") == std::string::npos && recv(s, &c, 1, 0) == 1) r += c;
  return r;
}
std::string readAll(int s) {
  std::string r;
  char b[4096];
  ssize_t n;
  while ((n = recv(s, b, sizeof b, 0)) > 0) r.append(b, n);
  return r;
}
std::string get(int port, const std::string& path, const std::string& origin) {
  int s = dial(port);
  sendAll(s, "GET " + path + " HTTP/1.1\r\nHost: 127.0.0.1\r\n" + (origin.empty() ? "" : "Origin: " + origin + "\r\n") + "Connection: close\r\n\r\n");
  auto r = readAll(s);
  close(s);
  return r;
}
int upgrade(int port, const std::string& origin, std::string* head = nullptr) {
  int s = dial(port);
  sendAll(s, "GET / HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
             "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\nSec-WebSocket-Version: 13\r\nOrigin: " + origin + "\r\n\r\n");
  auto h = readHead(s);
  if (head) *head = h;
  return s;
}
// Reads one unmasked server frame; returns opcode, payload in out.
int readFrame(int s, std::vector<uint8_t>& out) {
  uint8_t h[2];
  if (recv(s, h, 2, MSG_WAITALL) != 2) return -1;
  uint64_t len = h[1] & 0x7f;
  if (len == 126) { uint8_t e[2]; recv(s, e, 2, MSG_WAITALL); len = (e[0] << 8) | e[1]; }
  else if (len == 127) { uint8_t e[8]; recv(s, e, 8, MSG_WAITALL); len = 0; for (int i = 0; i < 8; ++i) len = (len << 8) | e[i]; }
  out.resize(len);
  if (len && recv(s, out.data(), len, MSG_WAITALL) != (ssize_t)len) return -1;
  return h[0] & 0x0f;
}
bool waitFor(std::function<bool()> f) {
  for (int i = 0; i < 200; ++i) { if (f()) return true; std::this_thread::sleep_for(std::chrono::milliseconds(10)); }
  return false;
}
}  // namespace

TEST_CASE("sha1/base64 handshake key matches RFC 6455 example") {
  CHECK(wsAcceptKey("dGhlIHNhbXBsZSBub25jZQ==") == "s3pPLMBiTxaQ9kYGzzhZRbK+xOo=");
}

TEST_CASE("origin list") {
  CHECK(originAllowed("https://audiovibe.dev"));
  CHECK(originAllowed("https://www.audiovibe.dev"));
  CHECK(originAllowed("http://127.0.0.1:47410"));
  CHECK(originAllowed("http://127.0.0.1:47419"));
  CHECK_FALSE(originAllowed("http://127.0.0.1:47420"));
  CHECK_FALSE(originAllowed("https://audiovibe.dev.evil.example"));
  CHECK_FALSE(originAllowed("https://evil.example"));
  CHECK_FALSE(originAllowed(""));
}

TEST_CASE("start takes 47411 when 47410 is busy") {
  WsServer a, b;
  REQUIRE(a.start());
  REQUIRE(b.start());
  CHECK(b.port() == a.port() + 1);
}

TEST_CASE("upgrade from https://audiovibe.dev succeeds and receives a broadcast binary") {
  WsServer srv;
  REQUIRE(srv.start());
  std::string head;
  int s = upgrade(srv.port(), "https://audiovibe.dev", &head);
  CHECK(head.find("101") != std::string::npos);
  CHECK(head.find("s3pPLMBiTxaQ9kYGzzhZRbK+xOo=") != std::string::npos);
  REQUIRE(waitFor([&] { return srv.clients() == 1; }));
  std::vector<uint8_t> big(70000, 7);
  srv.broadcastBinary(big.data(), big.size());
  std::vector<uint8_t> got;
  CHECK(readFrame(s, got) == 2);
  CHECK(got == big);
  srv.broadcastText("{\"t\":\"meta\"}");
  CHECK(readFrame(s, got) == 1);
  CHECK(std::string(got.begin(), got.end()) == "{\"t\":\"meta\"}");
  close(s);
}

TEST_CASE("onClientOpen runs after a client connects") {
  WsServer srv;
  std::atomic<int> opened{0};
  srv.onClientOpen = [&] { ++opened; };
  REQUIRE(srv.start());
  int s = upgrade(srv.port(), "http://127.0.0.1:47410");
  CHECK(waitFor([&] { return opened == 1; }));
  close(s);
}

TEST_CASE("upgrade from https://evil.example gets 403") {
  WsServer srv;
  REQUIRE(srv.start());
  std::string head;
  int s = upgrade(srv.port(), "https://evil.example", &head);
  CHECK(head.find("403") != std::string::npos);
  close(s);
  CHECK(srv.clients() == 0);
}

TEST_CASE("GET /hello returns JSON with port") {
  WsServer srv;
  srv.helloJson = [] { return std::string("{\"app\":\"audiovibe-send\",\"v\":1,\"port\":0,\"instances\":2}"); };
  REQUIRE(srv.start());
  auto r = get(srv.port(), "/hello", "https://audiovibe.dev");
  CHECK(r.find("200") != std::string::npos);
  CHECK(r.find("application/json") != std::string::npos);
  CHECK(r.find("Access-Control-Allow-Origin: https://audiovibe.dev") != std::string::npos);
  CHECK(r.find("\"instances\":2") != std::string::npos);
  CHECK(get(srv.port(), "/hello", "https://evil.example").find("403") != std::string::npos);
}

TEST_CASE("OPTIONS preflight allows private network") {
  WsServer srv;
  REQUIRE(srv.start());
  int s = dial(srv.port());
  sendAll(s, "OPTIONS /hello HTTP/1.1\r\nHost: x\r\nOrigin: https://audiovibe.dev\r\nAccess-Control-Request-Method: GET\r\n"
             "Access-Control-Request-Private-Network: true\r\nConnection: close\r\n\r\n");
  auto r = readAll(s);
  close(s);
  CHECK(r.find("204") != std::string::npos);
  CHECK(r.find("Access-Control-Allow-Private-Network: true") != std::string::npos);
}

TEST_CASE("GET /bridge returns text/html containing opener") {
  WsServer srv;
  REQUIRE(srv.start());
  auto r = get(srv.port(), "/bridge", "");
  CHECK(r.find("200") != std::string::npos);
  CHECK(r.find("text/html") != std::string::npos);
  CHECK(r.find("opener") != std::string::npos);
  CHECK(get(srv.port(), "/nope", "").find("404") != std::string::npos);
}

TEST_CASE("client that never reads does not block broadcast to others") {
  WsServer srv;
  REQUIRE(srv.start());
  int lazy = upgrade(srv.port(), "https://audiovibe.dev");
  int good = upgrade(srv.port(), "https://audiovibe.dev");
  REQUIRE(waitFor([&] { return srv.clients() == 2; }));
  std::vector<uint8_t> frame(16000, 1);
  std::vector<uint8_t> got;
  auto t0 = std::chrono::steady_clock::now();
  for (int i = 0; i < 2000; ++i) {  // ~32 MB, far more than socket buffers
    srv.broadcastBinary(frame.data(), frame.size());
    CHECK(readFrame(good, got) == 2);
  }
  CHECK(std::chrono::steady_clock::now() - t0 < std::chrono::seconds(20));
  close(lazy);
  close(good);
}

TEST_CASE("server binds 127.0.0.1 only") {
  WsServer srv;
  REQUIRE(srv.start());
  ifaddrs* list = nullptr;
  getifaddrs(&list);
  for (ifaddrs* i = list; i; i = i->ifa_next) {
    if (!i->ifa_addr || i->ifa_addr->sa_family != AF_INET) continue;
    char ip[INET_ADDRSTRLEN];
    inet_ntop(AF_INET, &((sockaddr_in*)i->ifa_addr)->sin_addr, ip, sizeof ip);
    if (std::string(ip).rfind("127.", 0) == 0) continue;
    int s = dial(srv.port(), ip);
    CHECK(s < 0);
    if (s >= 0) close(s);
  }
  freeifaddrs(list);
}
