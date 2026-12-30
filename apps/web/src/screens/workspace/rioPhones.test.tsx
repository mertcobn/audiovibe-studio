// A Rio3224-D3's PHONES picked on the player bar (Mert, 30 Aralık 2026: "ekran siyah olmasın, en son hangi mixerdeyse
// o kalsın"): the mixer on screen stays loaded and drawn, on every kind of mixer; the Rio stays the one heard.
import { act, screen, waitFor, within } from '@testing-library/react'
import { addDevice, removeDevice, toggleSource, type Workspace } from '../../domain/workspace'
import { idOf, renderApp } from '../../test/renderApp'
import { isLiveCl5 } from './cl5Live'

const NAME = 'Cumartesi provası'
beforeAll(async () => { await Promise.all([import('@audiovibe/dm7/host'), import('@audiovibe/pm7/host'), import('@audiovibe/x32'), import('@audiovibe/cl5'), import('./deviceViews')]) }, 60_000)

type MixerType = 'cl5' | 'x32' | 'dm7' | 'pm7'

/** A project of FOH `foh`, MON `mon` and a Rio3224-D3 with the site's sounds, opened on the MON tab. */
async function open(foh: MixerType, mon: MixerType) {
  const [{ dm7Live }, { pm7Live }, { x32Live }] = await Promise.all([import('@audiovibe/dm7/host'), import('@audiovibe/pm7/host'), import('@audiovibe/x32')])
  const app = await renderApp('/panel')
  const id = idOf(app, NAME)
  act(() => app.store.getState().update(id, (w) => {
    let ws: Workspace = w
    for (const d of w.devices) ws = removeDevice(ws, d.id)
    for (const type of [foh, mon, 'rio3224d3']) {
      const r = addDevice(ws, type)
      if (!r.ok) throw new Error(r.error)
      ws = r.ws
    }
    return toggleSource(ws, 'builtin')
  }))
  /** The one mixer that is loaded: the only one its tab can draw. */
  const loaded = () => [
    ...(isLiveCl5(id, 'cl5-1') ? ['cl5-1'] : []),
    ...[dm7Live, pm7Live, x32Live].flatMap((l) => { const s = l.getState(); return s.deviceId && s.state ? [s.deviceId] : [] }),
  ]
  const tab = (device: string) => act(() => app.router.navigate(`/w/${id}?tab=${device}`))
  await tab(`${mon}-1`)
  await waitFor(() => expect(loaded()).toEqual([`${mon}-1`]))
  const bar = within(screen.getByRole('region', { name: 'Hazır kayıtlar' }))
  const heard = () => bar.getAllByRole('button', { pressed: true }).map((b) => b.textContent).filter((t) => t !== 'Döngü')
  const pick = (name: string) => app.user.click(bar.getByRole('button', { name }))
  const leave = async () => { await act(() => app.router.navigate('/panel')); await waitFor(() => expect(loaded()).toEqual([])) }
  return { app, id, loaded, tab, heard, pick, leave }
}
const RIO = 'Rio3224-D3 1 PHONES'

it.each([['pm7', 'cl5'], ['cl5', 'x32'], ['cl5', 'dm7'], ['cl5', 'pm7']] as const)('FOH %s, MON %s on screen: the Rio picked, it stays', async (foh, mon) => {
  const t = await open(foh, mon)
  await t.pick(RIO)
  expect(t.heard()).toEqual([RIO])
  expect(t.loaded()).toEqual([`${mon}-1`])
  // the other mixer's tab: it is loaded and drawn, the Rio is still the one heard
  await t.tab(`${foh}-1`)
  await waitFor(() => expect(t.loaded()).toEqual([`${foh}-1`]))
  expect(t.heard()).toEqual([RIO])
  // the Rio's own tab: the mixer last opened goes on playing
  await t.tab('rio3224d3-1')
  expect(t.loaded()).toEqual([`${foh}-1`])
  // MON picked there: it plays, the Rio's tab stays open
  await t.pick('MON')
  await waitFor(() => expect(t.loaded()).toEqual([`${mon}-1`]))
  expect(t.heard()).toEqual(['MON'])
  // the Rio again on the mixer's tab, then FOH: its console comes on screen
  await t.tab(`${mon}-1`)
  await t.pick(RIO)
  await t.pick('FOH')
  await waitFor(() => expect(t.loaded()).toEqual([`${foh}-1`]))
  expect(t.heard()).toEqual(['FOH'])
  await waitFor(() => expect(t.app.router.state.location.search).toContain(`tab=${foh}-1`))
  await t.leave()
})

it('the Rio picked on its own tab: the mixer last opened plays on, also when the project is opened again on that tab', async () => {
  const t = await open('cl5', 'dm7')
  await t.tab('rio3224d3-1')
  await t.pick(RIO)
  expect(t.loaded()).toEqual(['dm7-1'])
  await t.leave()
  await t.tab('rio3224d3-1')
  await waitFor(() => expect(t.loaded()).toEqual(['dm7-1']))
  await t.leave()
})
