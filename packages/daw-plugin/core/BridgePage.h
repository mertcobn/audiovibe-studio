// The Safari bridge page served at GET /bridge (spec §6.2). The site opens it with window.open and
// sends {av:'hello'}; the page checks the sender's origin, answers {av:'ready'}, connects to every hub
// in the port range and forwards each message to the opener as {av:'daw', port, data} (ArrayBuffers
// transferred). It closes itself when the opener goes away.
#pragma once
#include <string>

std::string bridgePage(const std::string& sitesJsArray);
