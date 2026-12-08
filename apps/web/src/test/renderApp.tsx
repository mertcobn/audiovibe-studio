import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { localRepo, memoryStorage } from '../data/repo'
import { routes } from '../routes'
import { PanelProvider } from '../state/PanelProvider'
import type { AuthAdapter } from '../state/auth'
import { setAuthAdapter } from '../state/session'
import { createPanelStore } from '../state/store'
import { fixtureWorkspaces } from './fixtures'

let n = 0

/** Uygulamayı bellek içi depoyla açar. Varsayılan: önizleme oturumu açık, depoda test projeleri var. */
export async function renderApp(path: string, storage: Storage = memoryStorage(), opts: { signedIn?: boolean; fixtures?: boolean; auth?: AuthAdapter } = {}) {
  const { signedIn = true, fixtures = true } = opts
  setAuthAdapter(opts.auth ?? null)
  sessionStorage.clear()
  if (signedIn) sessionStorage.setItem('av.preview', '1')
  const repo = localRepo(storage)
  if (fixtures) for (const ws of fixtureWorkspaces(new Date(), () => `f${++n}`)) await repo.save(ws)
  const store = createPanelStore({ repo, newId: () => `t${++n}` })
  await store.getState().load()
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <PanelProvider store={store}>
      <RouterProvider router={router} />
    </PanelProvider>,
  )
  return { store, router, repo, user: userEvent.setup() }
}

export type App = Awaited<ReturnType<typeof renderApp>>

export const idOf = (app: App, name: string) => app.store.getState().workspaces.find((w) => w.name === name)!.id
