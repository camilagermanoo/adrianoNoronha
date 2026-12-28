import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderWithLanguage } from '../../test/render'
import AdminPage from './AdminPage'

vi.mock('../../lib/supabaseConfig', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/supabaseConfig')>()),
  isSupabaseConfigured: false,
}))

describe('AdminPage', () => {
  it('explains that the panel still needs to be set up', () => {
    renderWithLanguage(<AdminPage />, { route: '/admin' })

    expect(screen.getByRole('alert')).toHaveTextContent('O painel ainda não foi configurado')
    expect(screen.getByRole('link', { name: 'Ver o site' })).toHaveAttribute('href', '/')
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    )
  })
})
