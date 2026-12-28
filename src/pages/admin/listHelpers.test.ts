import { describe, expect, it } from 'vitest'
import { coverKey, optionKey, settingsLookup, tourKey } from '../../data/tours/catalogSettings'
import { adminCatalog } from './catalog'
import { formatUpdatedAt, lastUpdated, matchesSearch, normalize } from './listHelpers'

const find = (id: string) => adminCatalog.find((item) => item.tour.id === id)!

describe('normalize', () => {
  it('ignores accents and capital letters', () => {
    expect(normalize('  Canoa HAVAIANA à Noite ')).toBe('canoa havaiana a noite')
  })
})

describe('matchesSearch', () => {
  it('finds tours by name, without accents and in any language', () => {
    expect(matchesSearch(find('canoa-havaiana'), 'canoa')).toBe(true)
    expect(matchesSearch(find('canoa-havaiana'), 'outrigger')).toBe(true)
    expect(matchesSearch(find('passeio-a-cavalo'), 'cavalo passeio')).toBe(true)
    expect(matchesSearch(find('canoa-havaiana'), 'cavalo')).toBe(false)
  })

  it('finds a tour by the name of one of its options', () => {
    expect(matchesSearch(find('lanchas-privativas'), 'victa maris')).toBe(true)
    expect(matchesSearch(find('alugueis'), 'buggy')).toBe(true)
  })

  it('shows everything when the search is empty', () => {
    expect(matchesSearch(find('rapel'), '   ')).toBe(true)
  })
})

describe('lastUpdated', () => {
  it('returns the latest change of the tour, its cover and its options', () => {
    const item = find('ilha-tour')
    const lookup = settingsLookup([
      {
        key: tourKey('ilha-tour'),
        archived: true,
        prices: null,
        photos: null,
        updatedAt: '2026-12-20T10:00:00Z',
      },
      {
        key: optionKey('ilha-tour', 'coletivo'),
        archived: true,
        prices: null,
        photos: null,
        updatedAt: '2026-12-27T10:00:00Z',
      },
      {
        key: coverKey('canoa-havaiana'),
        archived: null,
        prices: null,
        photos: null,
        updatedAt: '2026-12-28T10:00:00Z',
      },
    ])
    expect(lastUpdated(item, lookup)).toBe('2026-12-27T10:00:00Z')
    expect(lastUpdated(find('rapel'), lookup)).toBeNull()
  })
})

describe('formatUpdatedAt', () => {
  it('shows the date and time in Fernando de Noronha', () => {
    expect(formatUpdatedAt('2026-12-28T16:19:00Z')).toBe('28/12/2026 às 14:19')
  })
})
