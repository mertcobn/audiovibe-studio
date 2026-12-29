import 'fake-indexeddb/auto'
import { screen, waitFor, within } from '@testing-library/react'
import { hasTracks } from '../data/audioStore'
import { idOf, renderApp } from '../test/renderApp'

vi.mock('../data/decodeUpload', () => ({
  decodeUpload: async (file: File) => {
    if (file.name.startsWith('long')) return { ok: false, error: 'tooLong' }
    const one = (name: string) => ({ name, seconds: 200, sounding: 100, track: { blocks: [null], length: 1 } })
    return { ok: true, channels: file.name.startsWith('keys') ? [one('Keys L'), one('Keys R')] : [one(file.name.replace(/\..*/, ''))] }
  },
}))

const REHEARSAL = 'Cumartesi provası'

it('Yüklediğim sesler: files become channels in this browser, plugged into the Rio; the site sounds drop them', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, REHEARSAL)
  const ws = () => app.store.getState().workspaces.find((w) => w.id === id)!
  await app.router.navigate(`/p/${id}/equipment`)
  const sources = await screen.findByRole('group', { name: 'Ses kaynağı' })
  await app.user.click(within(sources).getByRole('button', { name: 'Yüklediğim sesler' }))
  const box = screen.getByRole('group', { name: 'Yüklediğim sesler' })
  // sesler hesaba değil bu tarayıcıya kaydedilir: kutu bunu söyler
  expect(within(box).getByText('Yalnız bu tarayıcıda')).toBeInTheDocument()
  const files = [new File(['x'], 'Kick.wav', { type: 'audio/wav' }), new File(['x'], 'keys.mp3', { type: 'audio/mpeg' }), new File(['x'], 'long.wav', { type: 'audio/wav' })]
  await app.user.upload(within(box).getByLabelText('Dosya ekle'), files)
  await waitFor(() => expect(ws().uploads?.map((c) => c.name)).toEqual(['Kick', 'Keys L', 'Keys R']))
  expect(await within(box).findByRole('alert')).toHaveTextContent('long.wav: 5 dakikadan uzun')
  expect(within(box).getByText('3 kanal · 5/150 dk')).toBeInTheDocument()
  const ids = ws().uploads!.map((c) => c.id)
  expect(await hasTracks(ids)).toEqual(new Set(ids))
  expect(ws().cables.filter((c) => c.from.startsWith('upload:')).map((c) => c.to.split(':')[1])).toEqual(['IN1', 'IN2', 'IN3'])

  await app.user.click(within(box).getByRole('button', { name: 'Kick kanalını çıkar' }))
  expect(ws().uploads?.map((c) => c.name)).toEqual(['Keys L', 'Keys R'])
  await waitFor(async () => expect(await hasTracks(ids)).toEqual(new Set(ids.slice(1))))

  await app.user.click(within(sources).getByRole('button', { name: 'Hazır kayıtlar' }))
  expect(ws().sources).toEqual(['builtin'])
  expect(screen.queryByRole('group', { name: 'Yüklediğim sesler' })).toBeNull()
  expect(ws().cables.some((c) => c.from.startsWith('upload:'))).toBe(false)

  // a deleted project takes its sounds out of this browser
  await app.store.getState().remove(id)
  await waitFor(async () => expect(await hasTracks(ids)).toEqual(new Set()))
})
