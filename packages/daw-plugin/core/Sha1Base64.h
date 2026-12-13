#pragma once
#include <cstdint>
#include <string>

std::string sha1(const std::string& data);  // 20 raw bytes
std::string base64(const std::string& raw);
/** Sec-WebSocket-Accept for a Sec-WebSocket-Key (RFC 6455). */
std::string wsAcceptKey(const std::string& key);
