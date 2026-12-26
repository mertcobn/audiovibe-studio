import { screen, within } from '@testing-library/react'
import { idOf, renderApp } from '../test/renderApp'
import { SOURCE_KINDS, type SourceKind } from '../domain/workspace'

const CONCERT = '13 Aralık 2026 · XX grubu konseri'
const NAMES: Record<SourceKind, string> = { builtin: 'Sitenin sesleri', daw: 'DAW', upload: 'Yüklediğim sesler', silent: 'Sessiz' }

/** Mert, 27 Aralık 2026: kaynak kayıtlıydı ve çalıyordu ama proje sayfası onu göstermiyordu. */
it.each(SOURCE_KINDS)('the project page shows the saved sound source (%s)', async (kind) => {
  const app = await renderApp('/panel')
  const id = idOf(app, CONCERT)
  app.store.getState().update(id, (w) => ({ ...w, sources: [kind] }))
  await app.router.navigate(`/p/${id}`)
  const box = await screen.findByRole('group', { name: 'Ses kaynağı' })
  expect(within(box).getByText(NAMES[kind])).toBeInTheDocument()
})

it('a project with no sound source says so', async () => {
  const app = await renderApp('/panel')
  const id = idOf(app, CONCERT)
  app.store.getState().update(id, (w) => ({ ...w, sources: [] }))
  await app.router.navigate(`/p/${id}`)
  expect(within(await screen.findByRole('group', { name: 'Ses kaynağı' })).getByText('Ses kaynağı seçmediniz')).toBeInTheDocument()
})
