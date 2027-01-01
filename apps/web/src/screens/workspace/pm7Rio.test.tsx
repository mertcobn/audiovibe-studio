// PM7 ↔ the Rios on HY SLOT2: HPF and FREQUENCY both ways, REMOTE ONLY, DEVICE IDENTIFY (OM p.135, p.140).
import { act, waitFor } from '@testing-library/react'
import { RIO_HPF_HZ } from '@audiovibe/device-kit'
import { identifyLeft } from '../../domain/identify'
import { remoteOnly } from '../../domain/remoteOnly'
import { addDevice, removeDevice, setDeviceState, type Workspace } from '../../domain/workspace'
import { idOf, renderApp } from '../../test/renderApp'
import { withRioHpf } from './Pm7Host'
import type { RioState } from './rioSync'

beforeAll(async () => { await import('@audiovibe/pm7/host') }, 60_000)

it('HPF, REMOTE ONLY and IDENTIFY reach the Rio; what its own panel turns comes back to the PM7', async () => {
  const m = await import('@audiovibe/pm7/host')
  const app = await renderApp('/panel')
  const ws = { id: idOf(app, 'Cumartesi provası') }
  const add = (w: Workspace, type: string) => { const r = addDevice(w, type); if (!r.ok) throw new Error(r.error); return r.ws }
  act(() => app.store.getState().update(ws.id, (w) => ['pm7', 'rio3224d2', 'rio3224d3'].reduce(add, w.devices.reduce((x, d) => removeDevice(x, d.id), w))))
  await app.router.navigate(`/w/${ws.id}?tab=pm7-1`)
  await waitFor(() => expect(m.pm7Live.getState().state?.online).toHaveLength(2), { timeout: 5000 })
  const now = () => app.store.getState().workspaces.find((w) => w.id === ws.id)!
  const rio = (id: string) => now().deviceState![id] as RioState & { ha: { hpfFreq: number }[] }
  const rack = () => m.pm7Live.getState().state!.dante.rack
  const d2 = rack().findIndex((x) => x.model === 'Rio3224-D2')
  const { unit } = rack()[d2]

  act(() => m.editPm7((d) => { d.io.rio[`Y${unit}.3`] = { on: true, freq: 100 } }))
  await waitFor(() => expect(rio('rio3224d2-1').ha[2]).toMatchObject({ hpf: true, hpfFreq: RIO_HPF_HZ.indexOf(100) }))
  const cur = rio('rio3224d2-1')
  const ha = cur.ha.map((h, i) => (i === 2 ? { ...h, hpfFreq: RIO_HPF_HZ.indexOf(200), gain: 12 } : h))
  act(() => app.store.getState().update(ws.id, (w) => setDeviceState(w, 'rio3224d2-1', { ...cur, ha })))
  await waitFor(() => expect(m.pm7Live.getState().state!.io.rio[`Y${unit}.3`]).toEqual({ on: true, freq: 200 }))
  expect(rio('rio3224d2-1').ha[2]).toMatchObject({ gain: 12, hpfFreq: RIO_HPF_HZ.indexOf(200) })

  expect([remoteOnly('rio3224d2-1'), remoteOnly('rio3224d3-1')]).toEqual([true, false])
  act(() => m.editPm7((d) => { d.dante.rack[d2].only = false }))
  expect(remoteOnly('rio3224d2-1')).toBe(false)

  act(() => m.editPm7((d) => { d.ui.file = `1 identify|${unit}` }))
  expect(identifyLeft('rio3224d2-1')).toBeGreaterThan(0)
  expect(identifyLeft('rio3224d3-1')).toBe(0)
  await app.router.navigate('/panel')
  await waitFor(() => expect(remoteOnly('rio3224d2-1')).toBeUndefined())
})

it('the same HPF leaves the Rio as it is', () => {
  const own = { power: true, ha: [{ gain: 0, phantom: false, hpf: false, hpfFreq: 24 }] } as unknown as RioState
  expect(withRioHpf(own, [{ input: 0, on: false, freq: 80 }])).toBe(own)
})
