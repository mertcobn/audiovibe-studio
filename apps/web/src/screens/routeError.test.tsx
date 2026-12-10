import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { pageReload } from '../chunkReload'
import { routes } from '../routes'
import { RouteError } from './RouteError'

const chunkError = new TypeError('Failed to fetch dynamically imported module: https://x/assets/Cl5Tab-b_ktSTrP.js')

function Boom({ error }: { error: Error }): never {
  throw error
}

function renderThrowing(error: Error) {
  const router = createMemoryRouter([{ path: '/', element: <Boom error={error} />, errorElement: <RouteError /> }])
  render(<RouterProvider router={router} />)
}

let reload: ReturnType<typeof vi.fn<() => void>>
beforeEach(() => {
  sessionStorage.clear()
  reload = vi.fn<() => void>()
  pageReload.fn = reload
})
afterEach(() => vi.restoreAllMocks())

it('a missing chunk after an update reloads the page by itself, once', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  renderThrowing(chunkError)
  expect(reload).toHaveBeenCalledTimes(1)
  expect(screen.queryByText(/Unexpected Application Error/)).toBeNull()
})

it('if the reload did not help, it shows a plain "site updated" screen with a reload button', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  sessionStorage.setItem('av.chunkReload', String(Date.now()))
  renderThrowing(chunkError)
  expect(reload).not.toHaveBeenCalled()
  expect(screen.getByText('Site güncellendi')).toBeInTheDocument()
  await userEvent.setup().click(screen.getByRole('button', { name: 'Yenile' }))
  expect(reload).toHaveBeenCalledTimes(1)
})

it('other errors show a plain error screen, without reloading', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  renderThrowing(new Error('boom'))
  expect(reload).not.toHaveBeenCalled()
  expect(screen.getByText('Bir hata oldu')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Yenile' })).toBeInTheDocument()
})

it('every top-level route catches errors', () => {
  for (const r of routes) expect(r.errorElement).toBeTruthy()
})
