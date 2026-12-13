// The Safari bridge page served at GET /bridge (spec §6.2). The site opens it with window.open and
// sends {av:'hello'}; the page checks the sender's origin, answers {av:'ready'}, connects to every hub
// in the port range and forwards each message to the opener as {av:'daw', port, data} (ArrayBuffers
// transferred) and each socket's opening and closing as {av:'daw', port, state:'open'|'close'}. It closes itself when the opener goes away.
#pragma once
#include <string>

std::string bridgePage(const std::string& sitesJsArray);
