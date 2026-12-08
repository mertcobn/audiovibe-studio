import { CATALOG, deviceType } from './catalog'

it('catalog jack ids unique per type', () => {
  for (const t of CATALOG) {
    const ids = t.jacks.map((j) => j.id)
    expect(new Set(ids).size, t.type).toBe(ids.length)
  }
})

it('CL5 omni jacks disabled', () => {
  const cl5 = deviceType('cl5')
  const omni = cl5.jacks.filter((j) => j.kind === 'omni')
  expect(omni).toHaveLength(16)
  expect(omni.every((j) => !j.enabled)).toBe(true)
})

it.each(['rio3224d', 'rio3224d2', 'rio3224d3'])('%s has 32 inputs, 16 analog outs and disabled AES outs', (type) => {
  const rio = deviceType(type)
  expect(rio.jacks.filter((j) => j.direction === 'in')).toHaveLength(32)
  expect(rio.jacks.filter((j) => j.kind === 'analog' && j.direction === 'out')).toHaveLength(16)
  const aes = rio.jacks.filter((j) => j.kind === 'aes')
  expect(aes.map((j) => j.id)).toEqual(['OUT17', 'OUT18', 'OUT19', 'OUT20', 'OUT21', 'OUT22', 'OUT23', 'OUT24'])
  expect(aes.every((j) => !j.enabled)).toBe(true)
})

it('band outputs carry multitrack channel names', () => {
  const band = deviceType('band-multitrack')
  expect(band.jacks).toHaveLength(26)
  expect(band.jacks[0]).toMatchObject({ id: 'OUT1', label: 'Kick In', direction: 'out' })
  expect(band.jacks[25].label).toBe('Lead Vox Harm')
})

it('deviceType throws on unknown type', () => {
  expect(() => deviceType('dm3')).toThrow()
})

it.each(['rio1608d', 'rio1608d2', 'rio1608d3'])('%s has 16 inputs and 8 outputs', (type) => {
  const rio = deviceType(type)
  expect(rio.category).toBe('stagebox')
  expect(rio.jacks.filter((j) => j.direction === 'in')).toHaveLength(16)
  expect(rio.jacks.filter((j) => j.direction === 'out')).toHaveLength(8)
})

it('Rio model names', () => {
  expect(['rio3224d', 'rio3224d2', 'rio3224d3', 'rio1608d', 'rio1608d2', 'rio1608d3'].map((t) => deviceType(t).model))
    .toEqual(['Rio3224-D', 'Rio3224-D2', 'Rio3224-D3', 'Rio1608-D', 'Rio1608-D2', 'Rio1608-D3'])
})

it('analog splitter has 32 inputs and two outputs per channel', () => {
  const sp = deviceType('splitter32')
  expect(sp.category).toBe('splitter')
  expect(sp.jacks.filter((j) => j.direction === 'in')).toHaveLength(32)
  expect(sp.jacks.filter((j) => j.direction === 'out').map((j) => j.id).slice(0, 2)).toEqual(['A1', 'B1'])
  expect(sp.jacks.filter((j) => j.direction === 'out')).toHaveLength(64)
})
