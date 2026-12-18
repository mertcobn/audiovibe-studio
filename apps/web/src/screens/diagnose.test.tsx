import { act, screen } from '@testing-library/react'
import { logAuth, clearAuthLog } from '../state/authLog'
import { renderApp } from '../test/renderApp'

afterEach(() => clearAuthLog())

it('/tani shows the sign-in log without signing in', async () => {
  const app = await renderApp('/privacy', undefined, { signedIn: false })
  logAuth('auth event', 'SIGNED_OUT')
  await act(() => app.router.navigate('/tani'))
  expect(screen.getByText(/auth event SIGNED_OUT/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Kopyala' })).toBeInTheDocument()
})
