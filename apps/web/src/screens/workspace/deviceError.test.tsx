// Güvenlik taraması (13 Aralık 2026): bir cihazın bozuk kaydı bütün sayfayı "Bir hata oldu"ya
// düşürüyordu. Artık yalnız o cihazın sekmesi uyarı gösterir; fabrika ayarına dönülebilir.
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DeviceErrorBoundary } from './DeviceErrorBoundary'

function Boom(): never {
  throw new Error('broken save')
}

afterEach(() => vi.restoreAllMocks())

it('a crashing device shows a notice in its own tab, with a way back to the factory state', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const onReset = vi.fn()
  render(<DeviceErrorBoundary onReset={onReset}><Boom /></DeviceErrorBoundary>)
  expect(screen.getByRole('alert')).toHaveTextContent('Bu cihazın kaydı okunamadı')
  await userEvent.click(screen.getByRole('button', { name: 'Fabrika ayarına dön' }))
  expect(onReset).toHaveBeenCalledTimes(1)
})

it('a working device shows itself', () => {
  render(<DeviceErrorBoundary onReset={() => {}}><p>CL5</p></DeviceErrorBoundary>)
  expect(screen.getByText('CL5')).toBeInTheDocument()
})
