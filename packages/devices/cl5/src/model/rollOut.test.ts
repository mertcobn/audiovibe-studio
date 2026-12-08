import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { createRollOut, dcaMemberStrips, pressRollOut, rolledStrips } from './rollOut'
import { createInitialSurface, openPopup } from './surface'

const withDca1 = (ids: string[]) =>
  produce(createInitialConsole(), (d) => {
    for (const id of ids) d.channels[id].dca[0] = true
  })

describe('DCA Roll-out (RM p68-69)', () => {
  it('members in channel order, a stereo pair on one strip', () => {
    const c = withDca1(['CH9', 'CH2', 'STIN1L', 'STIN1R', 'MIX3', 'STL'])
    expect(dcaMemberStrips(c, 0)).toEqual(['CH2', 'CH9', 'STIN1', 'MIX3', 'ST'])
  })

  it('rolls out to the chosen block, left or right aligned', () => {
    const c = withDca1(['CH1', 'CH2', 'CH3'])
    const r = createRollOut()
    expect(rolledStrips(c, r, 'A')).toBeNull()
    pressRollOut(r, 0)
    expect(rolledStrips(c, r, 'A')).toEqual(['CH1', 'CH2', 'CH3', ...Array(13).fill('')])
    expect(rolledStrips(c, r, 'B')).toBeNull()
    r.block = 'B'
    r.align = 'right'
    expect(rolledStrips(c, r, 'B')).toEqual([...Array(5).fill(''), 'CH1', 'CH2', 'CH3'])
  })

  it('channels beyond the block size cannot be reached (RM p68 NOTE)', () => {
    const c = withDca1(Array.from({ length: 12 }, (_, i) => `CH${i + 1}`))
    const r = { ...createRollOut(), block: 'C' as const, dca: 0 }
    expect(rolledStrips(c, r, 'C')).toEqual(['CH1', 'CH2', 'CH3', 'CH4', 'CH5', 'CH6', 'CH7', 'CH8'])
  })

  it('the same [SEL] again ends Roll-out mode; another DCA switches the group', () => {
    const r = createRollOut()
    pressRollOut(r, 2)
    pressRollOut(r, 4)
    expect(r.dca).toBe(4)
    pressRollOut(r, 4)
    expect(r.dca).toBeNull()
  })

  it('opening DCA/MUTE GROUP ASSIGN or RECALL SAFE ends Roll-out mode (RM p68 NOTE)', () => {
    const s = produce(createInitialSurface(), (d) => {
      d.rollOut.dca = 1
      openPopup(d, { kind: 'RECALL_SAFE', unit: 'CH1', setBySel: false, global: false })
    })
    expect(s.rollOut.dca).toBeNull()
  })
})
