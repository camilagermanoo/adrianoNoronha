import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { tourKey } from '../../data/tours/catalogSettings'
import type { AdminApi } from './adminApi'
import { TourList } from './AdminPage'

function renderList() {
  const api = {
    loadSettings: vi.fn(() =>
      Promise.resolve([
        {
          key: tourKey('rapel'),
          archived: true,
          prices: null,
          photos: null,
          texts: null,
          updatedAt: '2026-12-28T16:19:00Z',
        },
      ]),
    ),
    saveChanges: vi.fn(() => Promise.resolve()),
    uploadPhoto: vi.fn(),
  } as unknown as AdminApi
  const onDirtyChange = vi.fn()
  render(<TourList api={api} onDirtyChange={onDirtyChange} />)
  return { api, onDirtyChange }
}

const visibleTitles = () =>
  screen
    .queryAllByRole('article')
    .filter((article) => !article.closest('[hidden]'))
    .map((article) => article.getAttribute('aria-labelledby'))
    .map((id) => document.getElementById(id!)!.textContent)

describe('TourList', () => {
  it('shows when each tour was last changed', async () => {
    renderList()

    const rapel = (await screen.findByText('Rapel no Morro do Piquinho')).closest('article')!
    expect(within(rapel).getByText('Última alteração em 28/12/2026 às 14:19')).toBeInTheDocument()
    const canoa = screen.getByText('Canoa havaiana').closest('article')!
    expect(within(canoa).getByText('Sem alterações pelo painel')).toBeInTheDocument()
  })

  it('searches tours by name, together with the tabs', async () => {
    renderList()

    await userEvent.type(await screen.findByRole('searchbox'), 'lancha')
    expect(visibleTitles()).toEqual(['Lanchas privativas', 'Lancha Transparente'])
    expect(screen.getByRole('status')).toHaveTextContent('2 passeios encontrados.')

    await userEvent.click(screen.getByRole('tab', { name: /Terra/ }))
    expect(visibleTitles()).toEqual([])
    expect(screen.getByRole('status')).toHaveTextContent('Nenhum passeio encontrado.')
  })

  it('keeps unsaved changes when switching tabs and marks them', async () => {
    const { onDirtyChange } = renderList()

    await userEvent.click(await screen.findByRole('button', { name: /Canoa havaiana/ }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mostrar este passeio no site' }))
    const canoa = screen.getByText('Canoa havaiana').closest('article')!
    expect(within(canoa).getByText('Não salvo')).toBeInTheDocument()
    expect(onDirtyChange).toHaveBeenLastCalledWith('canoa-havaiana', true)

    await userEvent.click(screen.getByRole('tab', { name: /Terra/ }))
    await userEvent.click(screen.getByRole('tab', { name: /Mar/ }))
    expect(within(canoa).getByText('Não salvo')).toBeInTheDocument()
    expect(
      within(canoa).getByRole('checkbox', { name: 'Mostrar este passeio no site' }),
    ).not.toBeChecked()
  })
})
