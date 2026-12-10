// Console states the bench runs. Each processor adds its "all on" state here.
import type { ConsoleState } from '../../src/model/console'

/** CH 1-26 sent at 0 dB to MIX 1-8, MIX 1-8 up. */
function sendAll(c: ConsoleState) {
  for (let i = 1; i <= 26; i++)
    for (let m = 0; m < 8; m++) {
      const s = c.channels[`CH${i}`].sends[m]
      s.on = true
      s.level = c.channels[`CH${i}`].fader
    }
  for (let m = 1; m <= 8; m++) c.channels[`MIX${m}`].fader = c.channels.CH1.fader
}

export const scenarios: Record<string, (c: ConsoleState) => void> = {
  'line check (factory start)': () => {},
  'line check, 26 ch sent to MIX 1-8': (c) => sendAll(c),
  'all dynamics on (26 ch x 2, MIX 1-8)': (c) => {
    sendAll(c)
    for (let i = 1; i <= 26; i++) for (const d of c.channels[`CH${i}`].dynamics) d.on = true
    for (let m = 1; m <= 8; m++) c.channels[`MIX${m}`].dynamics[0].on = true
  },
}
