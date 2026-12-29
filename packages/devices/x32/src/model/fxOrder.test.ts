import { describe, expect, it } from 'vitest'
import { FX_DEFS, type FxType } from './fx'

// How many parameters each type has on the X32, in the order of its /fx/n/par line (X32 OSC protocol; UM 4 "FX Descriptions").
const X32_COUNTS: Partial<Record<FxType, number>> = {
  HALL: 12, PLAT: 12, AMBI: 10, RPLT: 16, ROOM: 16, CHAM: 16, VREV: 10, VRM: 13, GATE: 10, RVRS: 9, DLY: 12, '3TAP': 15, '4TAP': 15,
  CRS: 11, FLNG: 12, PHAS: 12, DIMC: 7, FILT: 14, ROTA: 8, PAN: 9, 'D/RV': 12, 'D/CR': 12, 'D/FL': 12, 'CR/R': 12, 'FL/R': 12,
  MODD: 13, LIM: 8, PIT: 6, DRV2: 10, AMP2: 9,
}

describe('X32 effect parameters', () => {
  it('each type has the X32 count of parameters', () => {
    for (const [t, n] of Object.entries(X32_COUNTS)) expect([t, FX_DEFS[t as FxType].params.length]).toEqual([t, n])
  })
  it('the Stereo Delay and the Mood Filter are in the X32 order (UM p.21, p.25)', () => {
    expect(FX_DEFS.DLY.params.map((p) => p.name)).toEqual(['Mix', 'Time', 'Mode', 'Factor L', 'Factor R', 'Offset L/R', 'Lo Cut', 'Hi Cut', 'Feed Lo Cut', 'Feed L', 'Feed R', 'Feed Hi Cut'])
    expect(FX_DEFS.DLY.params[1].max).toBe(3000)
    expect(FX_DEFS.FILT.params[4].opts).toEqual(['LP', 'HP', 'BP', 'Notch'])
    expect(FX_DEFS.FILT.params[6].opts).toHaveLength(7)
    expect(FX_DEFS.FILT.params.map((p) => p.name)).toContain('4 Pole')
  })
})
