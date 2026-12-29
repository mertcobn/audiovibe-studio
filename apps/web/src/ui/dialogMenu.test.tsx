import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Dialog } from './Dialog'
import { MenuButton } from './Menu'

function WithDialog() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Sil</button>
      {open && (
        <Dialog title="Silinsin mi?" onClose={() => setOpen(false)}
          actions={<><button type="button" onClick={() => setOpen(false)}>Vazgeç</button><button type="button">Evet</button></>} />
      )}
    </>
  )
}

it('dialog: focus moves in, Tab stays inside, closing gives focus back', async () => {
  const user = userEvent.setup()
  render(<WithDialog />)
  const opener = screen.getByRole('button', { name: 'Sil' })
  await user.click(opener)
  expect(screen.getByRole('button', { name: 'Vazgeç' })).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Evet' })).toHaveFocus()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Vazgeç' })).toHaveFocus()
  await user.tab({ shift: true })
  expect(screen.getByRole('button', { name: 'Evet' })).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(opener).toHaveFocus()
})

it('dialog: an autofocused field keeps the focus', async () => {
  render(<Dialog title="Kaydet" onClose={() => {}} actions={<button type="button">Tamam</button>}><input aria-label="Ad" autoFocus /></Dialog>)
  expect(screen.getByRole('textbox', { name: 'Ad' })).toHaveFocus()
})

it('menu: opens on the first item, arrows move, Escape returns to the button, Tab closes', async () => {
  const user = userEvent.setup()
  const picked: string[] = []
  render(<><MenuButton label="Dışa aktar" items={[{ label: 'Proje', onSelect: () => picked.push('p') }, { label: 'Kapalı', disabled: true }, { label: 'CL5', onSelect: () => picked.push('c') }]} /><button type="button">sonra</button></>)
  const button = screen.getByRole('button', { name: /Dışa aktar/ })
  button.focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('menuitem', { name: 'Proje' })).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('menuitem', { name: 'CL5' })).toHaveFocus()
  await user.keyboard('{ArrowDown}')
  expect(screen.getByRole('menuitem', { name: 'Proje' })).toHaveFocus()
  await user.keyboard('{ArrowUp}')
  expect(screen.getByRole('menuitem', { name: 'CL5' })).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('menu')).toBeNull()
  expect(button).toHaveFocus()
  await user.keyboard('{Enter}')
  await user.tab()
  expect(screen.queryByRole('menu')).toBeNull()
  await user.click(button)
  await user.click(screen.getByRole('menuitem', { name: 'CL5' }))
  expect(picked).toEqual(['c'])
})
