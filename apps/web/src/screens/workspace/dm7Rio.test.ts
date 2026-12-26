import { describe, expect, it } from 'vitest'
import { dm7ToRio, rioToDm7 } from './dm7Rio'

const ports = ['Y1.1', 'Y1.2', 'dm7-1:IN3', null]
const rioHa = [
  { gain: 0, phantom: false, hpf: true },
  { gain: 10, phantom: true, hpf: false },
  { gain: 5, phantom: false, hpf: false },
]

describe('DM7 ↔ Rio head amps', () => {
  it('the DM7 channels on Rio Y1 write the Rio gain and +48V, HPF stays the Rio own', () => {
    const ch = [{ gain: 30, phantom: true }, { gain: 10, phantom: true }, { gain: 50, phantom: true }, { gain: 0, phantom: false }]
    const ha = dm7ToRio(ch, ports, 'Y1', rioHa)
    expect(ha[0]).toEqual({ gain: 30, phantom: true, hpf: true })
    expect(ha[1]).toEqual(rioHa[1])
    // Rio input 3 is not patched to the DM7 (CH 3 plays the rear INPUT 3)
    expect(ha[2]).toEqual(rioHa[2])
  })

  it('a gain turned on the Rio panel reaches the DM7 channel that takes that input', () => {
    expect(rioToDm7(ports, 'Y1', rioHa)).toEqual([
      { ch: 0, gain: 0, phantom: false },
      { ch: 1, gain: 10, phantom: true },
    ])
    expect(rioToDm7(ports, 'Y2', rioHa)).toEqual([])
  })
})
