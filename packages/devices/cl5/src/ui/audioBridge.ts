// Connects the console model to the audio engine. The computer's speakers play the console's PHONES
// output × PHONES LEVEL, or, when the panel listens to the stage, the speakers and in-ears plugged
// into the jacks of this console's Rio and its OMNI OUT (@audiovibe/engine listening).

import { listening, listenRows } from '@audiovibe/engine'
import { connectMic, initAudio, setMix, setOscillator, setRioGains, setTalkbackGain } from '../audio/engine'
import type { StageGains } from '../audio/mixWorklet'
import { RIO3224_D } from '../model/dante'
import { BUS_IDS, outputStage } from '../model/signalPath'
import { RACK_METER_PORTS, rackPortRows, reverbFeeds } from '../model/rackPath'
import { consoleGraph } from '../model/nodeGraph'
import { deviceOutputFeeds, portFeeds } from '../model/outputPorts'
import { monitorFeeds } from '../model/monitorPath'
import { oscPortRows, OSC_PORTS } from '../model/oscillator'
import { talkbackJackRow, TB_PORT } from '../model/talkback'
import { OMNI_JACKS, stageJacks } from '../model/jacks'
import { phonesLevelGain, talkbackLevelGain, type FrontPanelState } from '../model/frontPanel'
import type { ConsoleState } from '../model/console'
import { processing, useStore } from './store'
import { useFrontPanel } from './frontPanelStore'

/** Dante device ID of the Rio3224-D the source plays into (dante.ts factory state). */
const SOURCE_RIO = 1

function pushGains(c: ConsoleState) {
  setRioGains((c.dante.ha[SOURCE_RIO] ?? []).map((h) => h.gain))
}

function pushMix(c: ConsoleState, panel: FrontPanelState) {
  const n = RIO3224_D.inputs
  // Every channel and bus is a node with its HPF and EQ (nodeGraph.ts); effect sends and returns
  // through the racks included (rackPath.ts)
  const graph = consoleGraph(c, SOURCE_RIO, n)
  const feeds = graph.feeds
  const mon = monitorFeeds(c, SOURCE_RIO, n, feeds)
  const rioOut = deviceOutputFeeds(c, SOURCE_RIO, SOURCE_RIO, n, feeds)
  const omni = portFeeds(c, SOURCE_RIO, n, OMNI_JACKS, feeds)
  const width = mon.phones[0].length
  const { hear, listeners } = listening.getState()
  const k = phonesLevelGain(panel.phonesLevel)
  const out =
    hear === 'stage'
      ? listenRows(listeners, stageJacks(rioOut, omni, n), width)
      : { main: mon.phones.map((r) => r.map((g) => g * k)), sub: [Array<number>(width).fill(0), Array<number>(width).fill(0)] }
  setMix(
    { rows: graph.rows, order: graph.order, eq: graph.eq },
    BUS_IDS.map((b) => {
      const s = outputStage(c, b)
      return [s.preEq, s.preFader, s.postOn] satisfies StageGains
    }),
    {
      rioOut,
      omniOut: OMNI_JACKS.map((j) => omni[j]),
      cue: mon.cue,
      monitor: mon.monitor,
      // The computer's speakers: the console's PHONES output or the stage (Mert, decision 34)
      speakers: [out.main[0], out.main[1]],
      subs: [out.sub[0], out.sub[1]],
      rackPorts: [...RACK_METER_PORTS, ...OSC_PORTS, TB_PORT],
      rack: [...rackPortRows(c, SOURCE_RIO, n, feeds), ...oscPortRows(c, n), talkbackJackRow(n)],
    },
    // The reverbs of the EFFECT racks (model/reverb.ts)
    reverbFeeds(c, SOURCE_RIO, n, feeds),
  )
}

/** The oscillator's waveform settings (RM p117-118); its LEVEL and ASSIGN are in the mixer gains. */
function pushOsc(c: ConsoleState) {
  const o = c.monitor.oscillator
  setOscillator({ mode: o.mode, freq: o.freq, freqR: o.freqR, hpf: o.hpf, lpf: o.lpf, width: o.width, interval: o.interval, running: o.output })
}

let bridged = false

/** Connects the stores to the engine and starts loading the sound. Safe to call more than once. */
export function startAudio(): void {
  if (bridged) return
  bridged = true
  pushGains(processing(useStore.getState()))
  pushOsc(processing(useStore.getState()))
  setTalkbackGain(talkbackLevelGain(useFrontPanel.getState().panel.talkbackLevel))
  const panel = () => useFrontPanel.getState().panel
  const push = () => pushMix(processing(useStore.getState()), panel())
  push()
  // In PREVIEW mode the sound follows the current scene, not the previewed one (RM p100)
  useStore.subscribe((st, old) => {
    const s = processing(st)
    const prev = processing(old)
    if (s.dante.ha !== prev.dante.ha) pushGains(s)
    if (s.monitor.oscillator !== prev.monitor.oscillator) pushOsc(s)
    // The mic goes into the TALKBACK jack the first time talkback is turned on (decision 45)
    if (s.monitor.talkback.on && !prev.monitor.talkback.on) void connectMic()
    // Faders, pan, patch and inserts change the bus gains.
    if (s !== prev) pushMix(s, panel())
  })
  // PHONES LEVEL and TALKBACK LEVEL
  useFrontPanel.subscribe((st, old) => {
    if (st.panel.talkbackLevel !== old.panel.talkbackLevel) setTalkbackGain(talkbackLevelGain(st.panel.talkbackLevel))
    if (st.panel.phonesLevel !== old.panel.phonesLevel) push()
  })
  // The panel's PHONES / stage switch, its cables and listen switches
  listening.subscribe(push)
  // The engine wakes the sound on the first click (browsers keep it suspended until then)
  void initAudio()
}
