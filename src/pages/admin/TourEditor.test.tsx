import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { coverKey, optionKey, settingsLookup, tourKey } from '../../data/tours/catalogSettings'
import { adminCatalog } from './catalog'
import { TourEditor } from './TourEditor'

const upload = { url: 'https://exemplo.supabase.co/nova.webp', width: 800, height: 600 }
const ilhaTour = adminCatalog.find((item) => item.tour.id === 'ilha-tour')!
const canoa = adminCatalog.find((item) => item.tour.id === 'canoa-havaiana')!

function renderEditor(item = canoa, settings: Parameters<typeof settingsLookup>[0] = []) {
  const handlers = {
    onSave: vi.fn(() => Promise.resolve()),
    onUpload: vi.fn(() => Promise.resolve(upload)),
  }
  render(<TourEditor item={item} lookup={settingsLookup(settings)} {...handlers} />)
  return handlers
}

const openEditor = (name: string) =>
  userEvent.click(screen.getByRole('button', { expanded: false, name: new RegExp(name) }))

describe('TourEditor', () => {
  it('starts closed and opens on click', async () => {
    renderEditor()

    expect(screen.getByText('Canoa havaiana')).toBeInTheDocument()
    expect(screen.getByText('No site')).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    await openEditor('Canoa havaiana')
    expect(screen.getByRole('checkbox', { name: 'Mostrar este passeio no site' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Salvar alterações' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Voltar ao original' })).not.toBeInTheDocument()
  })

  it('hides a tour', async () => {
    const { onSave } = renderEditor()

    await openEditor('Canoa havaiana')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mostrar este passeio no site' }))
    expect(screen.getByText('Escondido')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).toHaveBeenCalledWith(
      {
        upserts: [
          {
            key: tourKey('canoa-havaiana'),
            values: { archived: true, prices: null, photos: null, texts: null },
          },
        ],
        deletes: [],
      },
      [],
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Alterações salvas!')
  })

  it('hides one option and changes a price of another', async () => {
    const { onSave } = renderEditor(ilhaTour)

    expect(screen.getByText('2 opções')).toBeInTheDocument()
    await openEditor('Ilha Tour')
    const coletivo = screen.getByRole('region', { name: 'Coletivo' })
    await userEvent.click(
      within(coletivo).getByRole('checkbox', { name: 'Mostrar esta opção no site' }),
    )
    expect(screen.getByText('1 de 2 opções no site')).toBeInTheDocument()
    const privativo = screen.getByRole('region', { name: 'Privativo' })
    const firstPrice = within(privativo).getAllByRole('spinbutton')[0]
    await userEvent.clear(firstPrice)
    await userEvent.type(firstPrice, '2000')
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    const [[changes]] = onSave.mock.calls as unknown as [[{ upserts: { key: string }[] }]]
    expect(changes.upserts.map((entry) => entry.key)).toEqual([
      optionKey('ilha-tour', 'privativo'),
      optionKey('ilha-tour', 'coletivo'),
    ])
  })

  it('does not save an invalid price', async () => {
    const { onSave } = renderEditor()

    await openEditor('Canoa havaiana')
    await userEvent.clear(screen.getAllByRole('spinbutton')[0])
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Confira os preços')
  })

  it('changes the cover and adds gallery photos', async () => {
    const { onSave, onUpload } = renderEditor()
    const file = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' })

    await openEditor('Canoa havaiana')
    await userEvent.upload(screen.getByLabelText('Trocar foto de capa de Canoa havaiana'), file)
    expect(onUpload).toHaveBeenCalledWith('canoa-havaiana', file)
    expect(await screen.findByRole('button', { name: 'Usar a foto original' })).toBeInTheDocument()
    await userEvent.upload(
      screen.getByLabelText('Adicionar fotos em galeria de Canoa havaiana'),
      file,
    )
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Mover foto 1 de galeria de Canoa havaiana para a direita',
      }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    const gallery = canoa.gallery.map((_, index) => ({ builtin: index }))
    ;[gallery[0], gallery[1]] = [gallery[1], gallery[0]]
    expect(onSave).toHaveBeenCalledWith(
      {
        upserts: [
          {
            key: tourKey('canoa-havaiana'),
            values: { archived: null, prices: null, photos: [...gallery, upload], texts: null },
          },
          {
            key: coverKey('canoa-havaiana'),
            values: { archived: null, prices: null, photos: [upload], texts: null },
          },
        ],
        deletes: [],
      },
      [],
    )
  })

  it('restores the original tour and removes its uploaded photos', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const { onSave } = renderEditor(canoa, [
      { key: tourKey('canoa-havaiana'), archived: true, prices: null, photos: null },
      { key: coverKey('canoa-havaiana'), archived: null, prices: null, photos: [upload] },
    ])

    expect(screen.getByText('Escondido')).toBeInTheDocument()
    await openEditor('Canoa havaiana')
    await userEvent.click(screen.getByRole('button', { name: 'Voltar ao original' }))

    expect(onSave).toHaveBeenCalledWith(
      { upserts: [], deletes: [tourKey('canoa-havaiana'), coverKey('canoa-havaiana')] },
      [upload.url, upload.url],
    )
    expect(await screen.findByText('No site')).toBeInTheDocument()
  })
})

describe('TourEditor texts and cover', () => {
  it('edits the description in the three languages', async () => {
    const { onSave } = renderEditor()

    await openEditor('Canoa havaiana')
    for (const [language, text] of [
      ['Português', 'Remada ao nascer do sol.'],
      ['English', 'Sunrise paddle.'],
      ['Español', 'Remada al amanecer.'],
    ]) {
      const field = screen.getByLabelText(`Descrição em ${language}`)
      await userEvent.clear(field)
      await userEvent.type(field, text)
    }
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).toHaveBeenCalledWith(
      {
        upserts: [
          {
            key: tourKey('canoa-havaiana'),
            values: {
              archived: null,
              prices: null,
              photos: null,
              texts: {
                description: {
                  pt: 'Remada ao nascer do sol.',
                  en: 'Sunrise paddle.',
                  es: 'Remada al amanecer.',
                },
              },
            },
          },
        ],
        deletes: [],
      },
      [],
    )
  })

  it('asks to fill every language before saving', async () => {
    const { onSave } = renderEditor()

    await openEditor('Canoa havaiana')
    await userEvent.clear(screen.getByLabelText('Resumo em English'))
    expect(screen.getByText(/preencha este idioma/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Preencha os textos nos três idiomas')
  })

  it('uses a gallery photo as the cover', async () => {
    const { onSave } = renderEditor()

    await openEditor('Canoa havaiana')
    await userEvent.click(
      screen.getByRole('button', { name: 'Usar foto 3 de galeria de Canoa havaiana como capa' }),
    )
    expect(
      screen.getByRole('button', { name: 'A foto 3 de galeria de Canoa havaiana é a capa' }),
    ).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Usar a foto original' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(onSave).toHaveBeenCalledWith(
      {
        upserts: [
          {
            key: coverKey('canoa-havaiana'),
            values: {
              archived: null,
              prices: null,
              photos: [{ builtin: 2, source: 'gallery' }],
              texts: null,
            },
          },
        ],
        deletes: [],
      },
      [],
    )
  })
})
