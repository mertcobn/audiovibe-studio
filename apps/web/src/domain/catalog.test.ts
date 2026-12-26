import { BAND_CHANNELS, CATALOG, deviceType, findDeviceType } from './catalog'

it('catalog jack ids unique per type', () => {
  for (const t of CATALOG) {
    const ids = t.jacks.map((j) => j.id)
    expect(new Set(ids).size, t.type).toBe(ids.length)
  }
})

it('CL5 OMNI IN 1-8, OMNI OUT 1-8 and DIGITAL OUT take cables (OM p16)', () => {
  const cl5 = deviceType('cl5')
  const omni = cl5.jacks.filter((j) => j.kind === 'omni')
  expect(omni.map((j) => j.id)).toEqual([...Array.from({ length: 8 }, (_, i) => `OMNIIN${i + 1}`), ...Array.from({ length: 8 }, (_, i) => `OMNIOUT${i + 1}`)])
  expect(omni.every((j) => j.enabled)).toBe(true)
  expect(cl5.jacks.find((j) => j.id === 'DIGOUT')).toMatchObject({ label: 'DIGITAL OUT', kind: 'aes', direction: 'out', enabled: true })
})

it.each(['rio3224d', 'rio3224d2', 'rio3224d3'])('%s has 32 inputs, 16 analog outs and 4 AES/EBU outs of two channels each', (type) => {
  const rio = deviceType(type)
  expect(rio.jacks.filter((j) => j.direction === 'in')).toHaveLength(32)
  expect(rio.jacks.filter((j) => j.kind === 'analog' && j.direction === 'out')).toHaveLength(16)
  const aes = rio.jacks.filter((j) => j.kind === 'aes')
  expect(aes.map((j) => j.id)).toEqual(['OUT17', 'OUT19', 'OUT21', 'OUT23'])
  expect(aes.every((j) => j.enabled)).toBe(true)
})

it('band is not in the catalog; its 26 channel names stay for the built-in source', () => {
  expect(findDeviceType('band-multitrack')).toBeUndefined()
  expect(BAND_CHANNELS).toHaveLength(26)
  expect(BAND_CHANNELS[0]).toBe('Kick In')
})

it('deviceType throws on unknown type', () => {
  expect(() => deviceType('dm3')).toThrow()
})

it('the stage boxes on the site: three Rio3224 models, the smaller racks of the first generation and the RPio622', () => {
  expect(CATALOG.filter((t) => t.category === 'stagebox').map((t) => t.type)).toEqual(['rio3224d', 'rio3224d2', 'rio3224d3', 'rio1608d', 'ri8d', 'ro8d', 'rpio622'])
  const count = (type: string, dir: string) => deviceType(type).jacks.filter((j) => j.direction === dir).length
  expect(['rio1608d', 'ri8d', 'ro8d'].map((t) => [count(t, 'in'), count(t, 'out')])).toEqual([[16, 8], [8, 0], [0, 8]])
})

it('Rio model names', () => {
  expect(['rio3224d', 'rio3224d2', 'rio3224d3'].map((t) => deviceType(t).model)).toEqual(['Rio3224-D', 'Rio3224-D2', 'Rio3224-D3'])
})

it('analog splitter has 32 inputs and two outputs per channel', () => {
  const sp = deviceType('splitter32')
  expect(sp.category).toBe('splitter')
  expect(sp.jacks.filter((j) => j.direction === 'in')).toHaveLength(32)
  expect(sp.jacks.filter((j) => j.direction === 'out').map((j) => j.id).slice(0, 2)).toEqual(['A1', 'B1'])
  expect(sp.jacks.filter((j) => j.direction === 'out')).toHaveLength(64)
})
