// DM7 ↔ the Rios of its Dante network (RM p.174-191): mounting, HPF and FREQUENCY both ways, REMOTE ONLY, DEVICE IDENTIFY, OMNI IN HPF.
import { act, waitFor } from '@testing-library/react'
import { RIO_HPF_HZ } from '@audiovibe/device-kit'
import * as engine from '@audiovibe/engine'
import { identifyLeft } from '../../domain/identify'
import { remoteOnly } from '../../domain/remoteOnly'
import { addDevice, removeDevice, setDeviceState, type Workspace } from '../../domain/workspace'
import { idOf, renderApp } from '../../test/renderApp'
import type { RioState } from './rioSync'

vi.mock('@audiovibe/engine', async (orig) => ({ ...(await orig<typeof engine>()), setHeadAmpHpf: vi.fn<typeof engine.setHeadAmpHpf>() }))
beforeAll(async () => { await import('@audiovibe/dm7/host') }, 60_000)

it('the Rios are mounted; HPF, head amps, REMOTE ONLY and IDENTIFY go both ways', async () => {
  const m = await import('@audiovibe/dm7/host')
  const app = await renderApp('/panel')
  const ws = { id: idOf(app, 'Cumartesi provası') }
  const add = (w: Workspace, type: string) => { const r = addDevice(w, type); if (!r.ok) throw new Error(r.error); return r.ws }
  act(() => app.store.getState().update(ws.id, (w) => ['dm7', 'rio3224d2', 'rio3224d3'].reduce(add, w.devices.reduce((x, d) => removeDevice(x, d.id), w))))
  await app.router.navigate(`/w/${ws.id}?tab=dm7-1`)
  await waitFor(() => expect(m.dm7Live.getState().online).toHaveLength(2), { timeout: 5000 })
  const now = () => app.store.getState().workspaces.find((w) => w.id === ws.id)!
  const rio = (id: string) => now().deviceState![id] as RioState & { ha: { hpfFreq: number }[] }
  const state = () => m.dm7Live.getState().state!
  const at = state().dante.rack.findIndex((x) => x.model === 'Rio3224-D2')
  const { unit } = state().dante.rack[at]
  expect(state().dante.rack.filter((x) => x.model).map((x) => x.model).sort()).toEqual(['Rio3224-D2', 'Rio3224-D3'])

  act(() => m.editDm7((d) => { d.dante.rio[`Y${unit}.3`] = { ...d.dante.rio[`Y${unit}.3`], on: true, freq: 100 } }))
  await waitFor(() => expect(rio('rio3224d2-1').ha[2]).toMatchObject({ hpf: true, hpfFreq: RIO_HPF_HZ.indexOf(100) }))
  const cur = rio('rio3224d2-1')
  const ha = cur.ha.map((h, i) => (i === 2 ? { ...h, hpfFreq: RIO_HPF_HZ.indexOf(200), gain: 12 } : h))
  act(() => app.store.getState().update(ws.id, (w) => setDeviceState(w, 'rio3224d2-1', { ...cur, ha })))
  await waitFor(() => expect(state().dante.rio[`Y${unit}.3`]).toMatchObject({ on: true, freq: 200 }))
  expect(rio('rio3224d2-1').ha[2]).toMatchObject({ gain: 12, hpfFreq: RIO_HPF_HZ.indexOf(200) })

  // a cleared DANTE PATCH leaves the head amps to I/O DEVICE: HA
  act(() => m.editDm7((d) => { d.dante.ins.fill('NONE'); d.dante.rio[`Y${unit}.1`] = { on: false, freq: 80, gain: 30, phantom: true } }))
  await waitFor(() => expect(rio('rio3224d2-1').ha[0]).toMatchObject({ gain: 30, phantom: true }))

  expect([remoteOnly('rio3224d2-1'), remoteOnly('rio3224d3-1')]).toEqual([true, false])
  act(() => m.editDm7((d) => { d.dante.rack[at].only = false }))
  expect(remoteOnly('rio3224d2-1')).toBe(false)
  act(() => m.identifyRio(unit))
  expect(identifyLeft('rio3224d2-1')).toBeGreaterThan(0)

  act(() => m.editDm7((d) => { d.io.in[4].hpf = true; d.io.in[4].freq = 120 }))
  expect(vi.mocked(engine.setHeadAmpHpf).mock.lastCall![0]).toMatchObject({ 'dm7-1:IN5': 120 })
  await app.router.navigate('/panel')
  await waitFor(() => expect(remoteOnly('rio3224d2-1')).toBeUndefined())
})
