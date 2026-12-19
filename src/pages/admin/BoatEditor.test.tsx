import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { privateBoats } from '../../data/tours/boats'
import { BoatEditor } from './BoatEditor'

const victa = privateBoats.find((boat) => boat.option.id === 'victa-maris-50')!
const upload = { url: 'https://exemplo.supabase.co/nova.webp', width: 800, height: 600 }

function renderEditor(props: Partial<Parameters<typeof BoatEditor>[0]> = {}) {
  const handlers = {
    onSave: vi.fn(() => Promise.resolve()),
    onReset: vi.fn(() => Promise.resolve()),
    onUpload: vi.fn(() => Promise.resolve(upload)),
  }
  render(<BoatEditor boat={victa} {...handlers} {...props} />)
  return handlers
}

describe('BoatEditor', () => {
  it('starts with the boat visible and nothing to save', () => {
    renderEditor()

    expect(screen.getByRole('heading', { name: 'Lancha Victa Maris 50' })).toBeInTheDocument()
    expect(screen.getByText('No site')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Mostrar esta lancha no site' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Voltar ao original' })).not.toBeInTheDocument()
  })

  it('archives the boat and saves only what changed', async () => {
    const { onSave } = renderEditor()

    await userEvent.click(screen.getByRole('checkbox', { name: 'Mostrar esta lancha no site' }))
    expect(screen.getByText('Arquivada')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).toHaveBeenCalledWith({ archived: true, prices: null, photos: null }, [])
    expect(await screen.findByRole('status')).toHaveTextContent('Alterações salvas!')
  })

  it('changes a price', async () => {
    const { onSave } = renderEditor()

    const couple = screen.getByRole('spinbutton', { name: /Casal/ })
    await userEvent.clear(couple)
    await userEvent.type(couple, '5500')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).toHaveBeenCalledWith(
      { archived: null, prices: [5500, 10000, 400], photos: null },
      [],
    )
  })

  it('does not save an invalid price', async () => {
    const { onSave } = renderEditor()

    await userEvent.clear(screen.getByRole('spinbutton', { name: /Casal/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Confira os preços')
  })

  it('reorders, removes and adds photos', async () => {
    const { onSave, onUpload } = renderEditor()
    const total = victa.option.photos.length

    await userEvent.click(screen.getByRole('button', { name: 'Mover foto 1 para a direita' }))
    await userEvent.click(screen.getByRole('button', { name: `Remover foto ${total}` }))
    const file = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' })
    await userEvent.upload(screen.getByLabelText('Adicionar fotos'), file)
    expect(onUpload).toHaveBeenCalledWith(file)
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    const middle = Array.from({ length: total - 3 }, (_, index) => ({ builtin: index + 2 }))
    expect(onSave).toHaveBeenCalledWith(
      {
        archived: null,
        prices: null,
        photos: [{ builtin: 1 }, { builtin: 0 }, ...middle, upload],
      },
      [],
    )
  })

  it('restores the original boat and removes its uploaded photos', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { onReset } = renderEditor({
      setting: { boatId: 'victa-maris-50', archived: true, prices: null, photos: [upload] },
    })

    expect(screen.getByText('Arquivada')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(1)
    await userEvent.click(screen.getByRole('button', { name: 'Voltar ao original' }))

    expect(onReset).toHaveBeenCalledWith([upload.url])
    expect(await screen.findByText('No site')).toBeInTheDocument()
    expect(within(screen.getByRole('list')).getAllByRole('listitem')).toHaveLength(
      victa.option.photos.length,
    )
  })

  it('removes from storage the uploaded photos taken out of the boat', async () => {
    const { onSave } = renderEditor({
      setting: {
        boatId: 'victa-maris-50',
        archived: null,
        prices: null,
        photos: [{ builtin: 0 }, upload],
      },
    })

    await userEvent.click(screen.getByRole('button', { name: 'Remover foto 2' }))
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).toHaveBeenCalledWith(
      { archived: null, prices: null, photos: [{ builtin: 0 }] },
      [upload.url],
    )
  })
})
