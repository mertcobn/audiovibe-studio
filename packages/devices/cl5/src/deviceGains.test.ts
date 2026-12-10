import { expect, it, vi } from 'vitest'

const gains: Record<string, number>[] = []
vi.mock('./audio/engine', async (orig) => ({
  ...(await orig<object>()),
  setRioGains: (g: Record<string, number>) => gains.push(g),
  initAudio: async () => {},
}))

const { importState, exportState, resetState, setIoDevices, setStartup, startAudio } = await import('./device')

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
