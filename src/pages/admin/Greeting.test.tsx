import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Greeting } from './Greeting'
import { greetingName } from './greetingName'

describe('Greeting', () => {
  it('reads the whole greeting at once and animates each letter', () => {
    const { container } = render(<Greeting name="Adriano" />)

    expect(screen.getByLabelText('Olá, Adriano')).toBeInTheDocument()
    const letters = container.querySelectorAll('[aria-hidden="true"]')
    expect(letters).toHaveLength('Olá, Adriano'.length + 1)
    expect(letters[0]).toHaveTextContent('O')
    expect((letters[1] as HTMLElement).style.getPropertyValue('--i')).toBe('1')
  })
})

describe('greetingName', () => {
  it('uses the first name saved in the account', () => {
    expect(greetingName({ display_name: 'Camila Germano' })).toBe('Camila')
    expect(greetingName({ full_name: ' Adriano Noronha ' })).toBe('Adriano')
    expect(greetingName({ name: 'Ana' })).toBe('Ana')
  })

  it('greets Adriano when the account has no name', () => {
    expect(greetingName(undefined)).toBe('Adriano')
    expect(greetingName({ display_name: '  ' })).toBe('Adriano')
  })
})
