import { expect, it, vi } from 'vitest'

const gains: Record<string, number>[] = []
const hpfs: Record<string, number>[] = []
vi.mock('@audiovibe/engine', async (orig) => ({ ...(await orig<object>()), setHeadAmpHpf: (h: Record<string, number>) => hpfs.push(h) }))
vi.mock('./audio/engine', async (orig) => ({
  ...(await orig<object>()),
  setRioGains: (g: Record<string, number>) => gains.push(g),
  initAudio: async () => {},
}))

const { importState, exportState, resetState, setIoDevices, setStartup, startAudio, getHeadAmps, setHeadAmps, setHeadAmpHpfHz, onHeadAmpChange } = await import('./device')

const { useStore } = await import('./ui/store')

const last = () => gains[gains.length - 1]

// Mert, 10 Aralık 2026: "riolar açık başlıyor ama ses gelmiyor, kapat aç yapınca geliyor". The sound
// was already bridged from an earlier visit; a project opened again loads its console while its Rio
// is on the network: the Rio's inputs must get their head amp gains (silent without them).
it('a console loaded again while the bridge runs gives the Rio on the network its head amp gains', () => {
  setStartup('lineCheck')
  setIoDevices([{ unit: 1, model: 'Rio3224-D2' }])
  resetState()
  startAudio('/cl5/audio/')
  expect(last()['Y1.1']).toBeGreaterThan(-Infinity)
  const saved = exportState()
  // the next visit: the factory console (no saved state yet), then a saved one
  resetState()
  expect(last()['Y1.1']).toBeDefined()
  importState(saved)
  expect(last()['Y1.1']).toBeDefined()
})

// Rio3224-D2 OM p.16, p.26: the HPF frequency is set on the Rio; the console only shows it (RM p59 O).
it('the HPF frequency set on the Rio is the one heard, and a scene or a new project state does not reset it', () => {
  const ha = getHeadAmps(1)
  setHeadAmps(ha.map((h, i) => (i === 2 ? { ...h, hpf: true } : h)), 1)
  expect(hpfs.at(-1)!['Y1.3']).toBe(80)
  setHeadAmpHpfHz(1, ha.map((_, i) => (i === 2 ? 200 : 80)))
  expect(hpfs.at(-1)!['Y1.3']).toBe(200)
  importState(exportState())
  expect(hpfs.at(-1)!['Y1.3']).toBe(200)
})

// Rio3224-D2 OM p.7, p.17; CL RM p31: GC belongs to the port, both panels switch it.
it('GC set on the Rio holds the gain the channel hears; GC set on the console reaches the Rio', () => {
  resetState()
  const ha = getHeadAmps(1)
  expect(ha[0].gc).toBe(false)
  setHeadAmps(ha.map((h, i) => (i === 0 ? { ...h, gc: true, gcGain: 20, gain: 35 } : h)), 1)
  expect(last()['Y1.1']).toBe(20)
  expect(useStore.getState().console.channels.CH1).toMatchObject({ gc: true, gcGain: 20 })
  let told = 0
  const off = onHeadAmpChange(() => told++)
  useStore.getState().editConsole((c) => { c.channels.CH2.gc = true; c.channels.CH2.gcGain = 12 })
  off()
  expect(told).toBe(1)
  expect(getHeadAmps(1)[1]).toMatchObject({ gc: true, gcGain: 12 })
})

it('the smaller racks of the Rio family: as many head amps as they have inputs, none on a Ro8-D', () => {
  resetState()
  setIoDevices([{ unit: 1, model: 'Rio1608-D' }, { unit: 2, model: 'Ro8-D' }, { unit: 3, model: 'Ri8-D' }])
  expect([getHeadAmps(1).length, getHeadAmps(2).length, getHeadAmps(3).length]).toEqual([16, 0, 8])
  const d = useStore.getState().console.dante
  expect([d.outputPatch[1].length, d.outputPatch[2].length]).toEqual([8, 8])
  setIoDevices([{ unit: 1, model: 'Rio3224-D2' }])
  expect(getHeadAmps(1)).toHaveLength(32)
})
