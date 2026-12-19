import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { TourPage } from '../../pages/TourPage'
import { renderWithLanguage } from '../../test/render'
import { ToursProvider } from './ToursProvider'

function renderBoats(loadSettings: () => Promise<unknown>) {
  return renderWithLanguage(
    <ToursProvider loadSettings={loadSettings}>
      <Routes>
        <Route path="/passeios/:tourId" element={<TourPage />} />
      </Routes>
    </ToursProvider>,
    { route: '/passeios/lanchas-privativas' },
  )
}

const boatHeading = (container: HTMLElement, name: string) =>
  within(container.querySelector('#modalidades') as HTMLElement).queryByRole('heading', {
    level: 3,
    name,
  })

describe('ToursProvider', () => {
  it('applies the settings saved in the panel to the boats page', async () => {
    const { container } = renderBoats(() =>
      Promise.resolve([
        { boat_id: 'victa-maris-50', archived: true, prices: null, photos: null },
        { boat_id: 'leo-23', archived: null, prices: [999, 2100, 2400, 2700, 3000], photos: null },
      ]),
    )

    expect(await screen.findByText('8 opções de lanchas')).toBeInTheDocument()
    expect(boatHeading(container, 'Lancha Victa Maris 50')).not.toBeInTheDocument()
    expect(screen.getByText(/R\$\s999/)).toBeInTheDocument()
    expect(localStorage.getItem('boatSettings')).toContain('victa-maris-50')
  })

  it('keeps the original boats when the database is not available', async () => {
    const loadSettings = vi.fn(() => Promise.reject(new Error('offline')))
    const { container } = renderBoats(loadSettings)

    await vi.waitFor(() => expect(loadSettings).toHaveBeenCalled())
    expect(screen.getByText('9 opções de lanchas')).toBeInTheDocument()
    expect(boatHeading(container, 'Lancha Victa Maris 50')).toBeInTheDocument()
  })

  it('uses the last saved settings while the database answers', () => {
    localStorage.setItem(
      'boatSettings',
      JSON.stringify([{ boat_id: 'leo-23', archived: true, prices: null, photos: null }]),
    )
    const { container } = renderBoats(() => new Promise(() => undefined))

    expect(screen.getByText('8 opções de lanchas')).toBeInTheDocument()
    expect(boatHeading(container, 'Lancha Léo 23')).not.toBeInTheDocument()
  })
})
