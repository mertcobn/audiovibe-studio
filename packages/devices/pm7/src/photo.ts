// The console as it stands on Yamaha's front photo, for the side-by-side comparison (test page `?photo`):
// every lamp lit, every fader at 0 dB.

import { createPm7State, type Pm7State } from './model/state'
import type { Pm7Meters } from './meters'

export function photoState(): Pm7State {
  const s = createPm7State()
  const colors = ['BLUE', 'YELLOW', 'CYAN', 'RED', 'PURPLE', 'GREEN']
  s.channels.forEach((c, i) => {
    c.sends.pre.fill(true)
    c.color = colors[Math.floor(i / 6)] ?? 'OFF'
    c.icon = 'Audience'
    c.fader = 0
    c.recallSafe = c.muteSafe = c.isolate = true
    c.phantom = true
    c.sends.level.fill(0, 0, 60)
    c.dyn[0].threshold = -26
    c.dyn[1].threshold = 0
    if (i < 8) s.patch.inputs[i] = `OMNI ${i + 1}`
  })
  const c = s.channels[0]
  Object.assign(c, { invert: false, dca: c.dca.map(() => true), muteGroups: c.muteGroups.map(() => true), insert: [true, true], toStereo: [true, true] })
  c.silk = { on: true, color: 'BLUE', texture: 5 }
  c.gc = true
  c.hpf = { on: true, freq: 80, slope: 12 }
  c.lpf = { on: true, freq: 10000, slope: 12 }
  c.eq.highShelf = true
  c.eq.bands.forEach((b) => { b.q = 0.7 })
  c.eq.bands[3].freq = 10000
  c.delay.on = false
  Object.assign(c.dyn[0], { on: true, threshold: -50, attack: 0, range: -56 })
  Object.assign(c.dyn[1], { on: true, type: 'COMP260', threshold: -6, attack: 3.148, release: 290.6 })
  s.mixes.forEach((m) => { m.color = 'YELLOW'; m.icon = 'Audience' })
  for (const st of s.stereos) Object.assign(st, { color: 'RED', icon: 'Audience', recallSafe: true, muteSafe: true, isolate: true, fader: 0 })
  s.ui.encoders[0] = 'MIX1 SEND'
  s.ui.touch = 'pan'
  s.monitor.knob = [0, 0.05]
  s.osc.on = true
  s.scene = { ...s.scene, cur: 100, sel: 100, title: 'RIVAGE PM7' }
  s.udk.keys[0].fill('LAMP', 8)
  return s
}

export function photoMeters(): Pm7Meters {
  const ids = [...Array.from({ length: 120 }, (_, i) => `ch ${i + 1}`), 'st a', 'st b']
  const all = (v: number) => Object.fromEntries(ids.map((id) => [id, v]))
  return { strips: all(0), dyn1: { ...all(-20), 'ch 1': 0 }, dyn2: all(-30), cue: [0, 0], rack: {} }
}
