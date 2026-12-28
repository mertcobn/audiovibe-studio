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

describe('GC between the Rio and a DM7 / PM7 (Rio3224-D3 RM p.26, DM7 RM GC button, PM7 OM p.25)', () => {
  it('a DM7 channel (gcRef) and a PM7 channel (gcGain) put their GC on the Rio', () => {
    const ch = [{ gain: 30, phantom: false, gc: true, gcRef: 12 }, { gain: 10, phantom: false, gc: true, gcGain: 8 }]
    const withGc = rioHa.map((h) => ({ ...h, gc: false, gcGain: -6 }))
    const ha = dm7ToRio(ch, ports, 'Y1', withGc)
    expect(ha[0]).toMatchObject({ gain: 30, gc: true, gcGain: 12 })
    // a Rio3224-D says nothing of GC: none is written
    expect(dm7ToRio(ch, ports, 'Y1', rioHa)[0].gc).toBeUndefined()
    expect(ha[1]).toMatchObject({ gain: 10, gc: true, gcGain: 8 })
  })

  it('GC turned on the Rio panel reaches the channel; a channel without GC is left as it was', () => {
    const ha = [{ gain: 20, phantom: false, hpf: false, gc: true, gcGain: 4 }, { gain: 0, phantom: false, hpf: false, gc: false, gcGain: -6 }]
    expect(rioToDm7(ports, 'Y1', ha)).toEqual([
      { ch: 0, gain: 20, phantom: false, gc: true, gcGain: 4 },
      { ch: 1, gain: 0, phantom: false, gc: false, gcGain: -6 },
    ])
    expect(dm7ToRio([{ gain: 1, phantom: false }], ports, 'Y1', ha)[0]).toEqual({ ...ha[0], gain: 1 })
  })
})

describe('putRioHa', () => {
  it('writes into a DM7 channel (gcRef) and a PM7 channel (gcGain); nothing new is no change', async () => {
    const { putRioHa } = await import('./dm7Rio')
    const dm7 = { gain: 0, phantom: false, gc: false, gcRef: -6 }
    expect(putRioHa(dm7, { gain: 10, phantom: true, gc: true, gcGain: 3 })).toBe(true)
    expect(dm7).toEqual({ gain: 10, phantom: true, gc: true, gcRef: 3 })
    expect(putRioHa(dm7, { gain: 10, phantom: true, gc: true, gcGain: 3 })).toBe(false)
    const pm7 = { gain: 0, phantom: false, gc: false, gcGain: -6 }
    putRioHa(pm7, { gain: 5, phantom: false, gc: true, gcGain: 5 })
    expect(pm7).toEqual({ gain: 5, phantom: false, gc: true, gcGain: 5 })
  })
})
