import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { renderWithLanguage } from '../../test/render'
import { Footer } from './Footer'

describe('Footer', () => {
  it('links to the admin area in every language', () => {
    renderWithLanguage(<Footer />)
    const link = screen.getByRole('link', { name: 'Área do administrador' })
    expect(link).toHaveAttribute('href', '/admin')
    expect(link).toHaveAttribute('rel', 'nofollow')
  })

  it('translates the admin link', () => {
    renderWithLanguage(<Footer />, { locale: 'en' })
    expect(screen.getByRole('link', { name: 'Admin area' })).toHaveAttribute('href', '/admin')
  })
})
