import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithLanguage } from '../../test/render'
import AdminPage from './AdminPage'

describe('AdminPage', () => {
  it('explains that the panel still needs to be set up', () => {
    renderWithLanguage(<AdminPage />, { route: '/admin' })

    expect(screen.getByRole('alert')).toHaveTextContent('O painel ainda não foi configurado')
    expect(screen.getByRole('link', { name: 'Ver lanchas no site' })).toHaveAttribute(
      'href',
      '/passeios/lanchas-privativas',
    )
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
  })
})
