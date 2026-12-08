import { render, screen } from '@testing-library/react'
import { Led } from './Led'

it('led always shows its text label', () => {
  render(<Led state="warn" label="Wedge 3–4: kablo yok" />)
  expect(screen.getByText('Wedge 3–4: kablo yok')).toBeInTheDocument()
})
