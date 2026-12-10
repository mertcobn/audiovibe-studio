// Console states the bench runs. Each processor adds its "all on" state here.
import type { ConsoleState } from '../../src/model/console'
import { mountPremium, mountRack, PREMIUM_TYPES, setEffectType } from '../../src/model/rack'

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

/** CH 1-26 sent at 0 dB to MIX 17-24, which feed EFFECT racks 1-8 (factory patch). */
function feedRacks(c: ConsoleState) {
  for (let i = 1; i <= 26; i++)
    for (let m = 16; m < 24; m++) {
      const s = c.channels[`CH${i}`].sends[m]
      s.on = true
      s.level = c.channels[`CH${i}`].fader
    }
  for (let m = 17; m <= 24; m++) c.channels[`MIX${m}`].fader = c.channels.CH1.fader
  for (const r of c.racks.fx) r.bypass = false
}

export const scenarios: Record<string, (c: ConsoleState) => void> = {
  'line check (factory start)': () => {},
  'line check, 26 ch sent to MIX 1-8': (c) => sendAll(c),
  'all dynamics on (26 ch x 2, MIX 1-8)': (c) => {
    sendAll(c)
    for (let i = 1; i <= 26; i++) for (const d of c.channels[`CH${i}`].dynamics) d.on = true
    for (let m = 1; m <= 8; m++) c.channels[`MIX${m}`].dynamics[0].on = true
  },
  'GEQ on MIX 1-8 (insert, 6 bands each) and 8 PEQ': (c) => {
    sendAll(c)
    for (let m = 1; m <= 8; m++) {
      const id = `MIX${m}`
      c.channels[id].insertOn = true
      c.patch.output[`GEQIN${m}L`] = `INS1:${id}`
      c.channels[id].insertIn[0] = `GEQ${m}L`
      for (const b of [3, 8, 12, 17, 22, 27]) c.racks.geq[m - 1].bands[0][b] = -4
    }
    for (let r = 9; r <= 16; r++) {
      c.racks.geq[r - 1].module = '8BandPEQ'
      c.racks.geq[r - 1].on = [true, true]
      for (const u of [0, 1]) c.racks.geq[r - 1].peq[u].bands.forEach((b) => (b.gain = 3))
      c.patch.output[`GEQIN${r}L`] = 'MIX1'
      c.patch.output[`GEQIN${r}R`] = 'MIX2'
      c.patch.input[`CH${r + 30}`] = `GEQ${r}L`
    }
  },
  'INPUT DELAY 100 ms on CH 1-26, port delay on 16 Rio outs': (c) => {
    sendAll(c)
    for (let i = 1; i <= 26; i++) c.channels[`CH${i}`].delay = { on: true, ms: 100 }
    for (let n = 1; n <= 16; n++) {
      c.patch.output[`DANTE${n}`] = `MIX${((n - 1) % 8) + 1}`
      c.patch.outPort[`DANTE${n}`] = { ...c.patch.outPort[`DANTE${n}`], delayOn: true, delayMs: 50 }
    }
  },
  '8 EFFECT racks fed (factory types: 6 reverbs, ECHO, MONO DELAY)': (c) => feedRacks(c),
  '8 EFFECT racks fed (STEREO DELAY, CHORUS, FLANGE, PHASER, HQ.PITCH, DELAY+REV, M.BAND COMP, AMP SIMULATE)': (c) => {
    feedRacks(c)
    ;['STEREO DELAY', 'CHORUS', 'FLANGE', 'PHASER', 'HQ.PITCH', 'DELAY+REV', 'M.BAND COMP', 'AMP SIMULATE'].forEach((t, k) => setEffectType(c, k + 1, t))
  },
  '8 PREMIUM racks inserted on MIX 1-8 (every type, DUAL, both units)': (c) => {
    sendAll(c)
    const types = PREMIUM_TYPES.filter((t) => t !== 'U76')
    for (let n = 1; n <= 8; n++) {
      mountPremium(c, n, types[(n - 1) % types.length], 'DUAL')
      const id = `MIX${n}`
      c.channels[id].insertOn = true
      c.patch.output[`PRIN${n}L`] = `INS1:${id}`
      c.channels[id].insertIn[0] = `PR${n}L`
      c.patch.output[`PRIN${n}R`] = `INS2:${id}`
      c.channels[id].insertIn[1] = `PR${n}R`
    }
  },
  '16ch Automixer inserted on CH 1-16': (c) => {
    sendAll(c)
    mountRack(c, 'geq', 1, '16chAutomixer')
    for (let k = 0; k < 16; k++) {
      const id = `CH${k + 1}`
      const port = `GEQ${Math.floor(k / 2) + 1}${k % 2 ? 'R' : 'L'}`
      c.channels[id].insertOn = true
      c.channels[id].insertPoint = 'POST ON'
      c.patch.output[`GEQIN${port.slice(3)}`] = `INS1:${id}`
      c.channels[id].insertIn[0] = port
    }
  },
}
