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

it('Rio3224-D has 32 inputs, 16 analog outs and disabled AES outs', () => {
  const rio = deviceType('rio3224d')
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
